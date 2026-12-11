// Servidor de Vera + HappyRobot: sirve la web compilada (dist/) y emite tokens de corta duración.
// La clave de HappyRobot solo vive aquí; el navegador recibe tokens limitados a un workflow.
//
//   GET  /api/config                       qué modos hay configurados (sin secretos)
//   POST /api/chat/token                   client.chat.createToken  → { token, expires_at, cluster }
//   POST /api/voice/token                  client.voice.createToken → { url, token, room_name, run_id }
//   GET  /api/voice/stream?run_id=…        SSE: reenvía los mensajes de la sesión de esa llamada
//
// Sin dependencias aparte del SDK. Node >= 20.12.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { HappyRobotClient } from "@happyrobot-ai/sdk";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
try { process.loadEnvFile(path.join(ROOT, ".env")); } catch { /* sin .env: solo variables del entorno */ }

const int = (v, d, min, max) => { const n = Number.parseInt(v ?? "", 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
const cfg = {
  port: int(process.env.PORT, 8787, 1, 65535),
  apiKey: process.env.HAPPYROBOT_API_KEY || "",
  chatWorkflow: process.env.HR_CHAT_WORKFLOW_ID || "",
  voiceWorkflow: process.env.HR_VOICE_WORKFLOW_ID || "",
  env: process.env.HR_ENV || "development",
  cluster: (process.env.HR_CLUSTER || "eu").toLowerCase(),
  chatTtl: int(process.env.CHAT_TOKEN_TTL_SECONDS, 900, 60, 86400),       // el chat se renueva solo (getToken)
  voiceTtl: int(process.env.VOICE_TOKEN_TTL_SECONDS, 600, 60, 86400),     // LiveKit no renueva: es la duración máxima de una llamada
  chatPerHour: int(process.env.CHAT_TOKENS_PER_IP_HOUR, 30, 0, 100000),
  voicePerHour: int(process.env.VOICE_TOKENS_PER_IP_HOUR, 6, 0, 100000),
  voiceGlobalPerHour: int(process.env.VOICE_TOKENS_GLOBAL_HOUR, 60, 0, 100000),
};

function problems(kind) {
  const p = [];
  if (!cfg.apiKey) p.push("falta HAPPYROBOT_API_KEY");
  if (kind === "chat" && !cfg.chatWorkflow) p.push("falta HR_CHAT_WORKFLOW_ID");
  if (kind === "voice" && !cfg.voiceWorkflow) p.push("falta HR_VOICE_WORKFLOW_ID");
  if (!["production", "staging", "development"].includes(cfg.env)) p.push("HR_ENV debe ser production, staging o development");
  if (!["eu", "us"].includes(cfg.cluster)) p.push("HR_CLUSTER debe ser eu o us");
  return p;
}
const client = cfg.apiKey && problems("").length === 0 ? new HappyRobotClient({ apiKey: cfg.apiKey, cluster: cfg.cluster }) : null;

/* ---------------------------------------------------------------- límites por IP ---------- */
// Ventana deslizante de una hora en memoria. Suficiente para un prototipo con un solo proceso.
const HOUR = 3600_000;
const hits = new Map();   // clave → [instantes]
function allow(key, limit) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter(t => now - t < HOUR);
  if (arr.length >= limit) { hits.set(key, arr); return Math.ceil((HOUR - (now - arr[0])) / 1000); }
  arr.push(now); hits.set(key, arr);
  return 0;
}
setInterval(() => { const now = Date.now(); for (const [k, a] of hits) if (!a.some(t => now - t < HOUR)) hits.delete(k); }, 600_000).unref();

/**
 * IP del cliente. Detrás del proxy de Railway, X-Forwarded-For trae la cadena; la entrada que añade el proxy es
 * la última, y la primera la puede inventar el cliente. Sin cabecera, la del socket.
 */
function clientIp(req) {
  const real = req.headers["x-real-ip"];
  if (typeof real === "string" && real) return real.trim();
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff) { const parts = xff.split(",").map(s => s.trim()).filter(Boolean); if (parts.length) return parts[parts.length - 1]; }
  return req.socket.remoteAddress || "?";
}

/* ---------------------------------------------------------------- runs emitidos ---------- */
// Solo se abre el SSE de run_id que haya emitido este proceso (y mientras dure el token de voz).
const runs = new Map();   // run_id → { ip, expires, streams }
setInterval(() => { const now = Date.now(); for (const [k, r] of runs) if (r.expires < now) runs.delete(k); }, 60_000).unref();

/* ---------------------------------------------------------------- utilidades HTTP ---------- */
const SEC = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "microphone=(self)",
};
function json(res, status, body, extra = {}) {
  res.writeHead(status, { ...SEC, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra });
  res.end(JSON.stringify(body));
}
/** Mensaje legible del error del SDK, sin filtrar nada sensible. */
function hrError(e) {
  const status = e?.status ?? e?.statusCode;
  const msg = e?.body?.message || e?.body?.error || e?.message || String(e);
  return `HappyRobot respondió${status ? ` ${status}` : ""}: ${String(msg).slice(0, 300)}`;
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".riv": "application/octet-stream", ".wav": "audio/wav", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".wasm": "application/wasm" };
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.join(DIST, path.normalize(rel).replace(/^([/\\])+/, ""));
  if (!file.startsWith(DIST + path.sep)) return json(res, 400, { error: "Ruta no válida" });
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      if (!path.extname(rel)) return serveStatic(req, res, "/index.html");     // rutas de la web → index
      return json(res, 404, { error: "No encontrado" });
    }
    const ext = path.extname(file);
    const cache = rel.startsWith("/assets/") ? "public, max-age=31536000, immutable" : ext === ".html" ? "no-cache" : "public, max-age=300";
    res.writeHead(200, { ...SEC, "Content-Type": TYPES[ext] ?? "application/octet-stream", "Content-Length": st.size, "Cache-Control": cache });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

/* ---------------------------------------------------------------- endpoints ---------- */
async function chatToken(req, res) {
  const p = problems("chat");
  if (p.length) return json(res, 503, { error: `El chat no está configurado en el servidor (${p.join("; ")}).` });
  const wait = allow("chat:" + clientIp(req), cfg.chatPerHour);
  if (wait) return json(res, 429, { error: `Demasiados chats desde esta conexión. Prueba dentro de ${Math.ceil(wait / 60)} min.` }, { "Retry-After": String(wait) });
  try {
    const t = await client.chat.createToken({ workflow_id: cfg.chatWorkflow, env: cfg.env, ttl_seconds: cfg.chatTtl });
    json(res, 200, { token: t.token, expires_at: t.expires_at, cluster: cfg.cluster });
  } catch (e) {
    console.error("[chat/token]", hrError(e));
    json(res, 502, { error: hrError(e) });
  }
}

async function voiceToken(req, res) {
  const p = problems("voice");
  if (p.length) return json(res, 503, { error: `La voz no está configurada en el servidor (${p.join("; ")}).` });
  const ip = clientIp(req);
  const wait = allow("voice:" + ip, cfg.voicePerHour) || allow("voice:*", cfg.voiceGlobalPerHour);
  if (wait) return json(res, 429, { error: `Se ha llegado al límite de llamadas. Prueba dentro de ${Math.ceil(wait / 60)} min.` }, { "Retry-After": String(wait) });
  try {
    const t = await client.voice.createToken({ workflow_id: cfg.voiceWorkflow, env: cfg.env, ttl_seconds: cfg.voiceTtl });
    runs.set(t.run_id, { ip, expires: Date.now() + cfg.voiceTtl * 1000 + 60_000, streams: 0 });
    json(res, 200, { url: t.url, token: t.token, room_name: t.room_name, run_id: t.run_id });
  } catch (e) {
    console.error("[voice/token]", hrError(e));
    json(res, 502, { error: hrError(e) });
  }
}

/** Errores del navegador (fase y mensaje), para saber por qué falla una llamada en un móvil que no vemos. Sin datos del usuario. */
function clientLog(req, res) {
  if (allow("log:" + clientIp(req), 30)) return json(res, 429, { error: "Demasiados avisos" });
  let body = "";
  req.on("data", c => { body += c; if (body.length > 2000) req.destroy(); });
  req.on("end", () => {
    let d = {};
    try { d = JSON.parse(body); } catch { /* se registra vacío */ }
    const clean = v => String(v ?? "").replace(/[\r\n]+/g, " ").slice(0, 300);
    console.warn("[cliente]", JSON.stringify({ fase: clean(d.fase), error: clean(d.error), nombre: clean(d.nombre), ua: clean(req.headers["user-agent"]) }));
    json(res, 200, { ok: true });
  });
}

/** Primer id de sesión de la respuesta de runs.getSessions (la forma exacta no viene en los tipos: se mira con cuidado). */
function firstSessionId(r) {
  const list = Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : [];
  const s = list[0];
  return s ? (s.id ?? s.session_id ?? null) : null;
}

async function voiceStream(req, res, url) {
  const runId = url.searchParams.get("run_id") || "";
  const run = runs.get(runId);
  if (!run || run.expires < Date.now()) return json(res, 404, { error: "run_id desconocido para este servidor" });
  // Sin comprobar la IP: el relay privado de iCloud la cambia entre peticiones y el run_id ya es un secreto de un solo uso.
  if (run.streams >= 1) return json(res, 409, { error: "Ya hay un stream abierto para esta llamada" });
  run.streams++;

  res.writeHead(200, { ...SEC, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", Connection: "keep-alive", "X-Accel-Buffering": "no" });
  let closed = false, iter = null;
  const send = (event, data) => { if (!closed) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); };
  const ping = setInterval(() => { if (!closed) res.write(": ping\n\n"); }, 15000);
  req.on("close", () => { closed = true; clearInterval(ping); run.streams--; iter?.return?.().catch(() => {}); });

  try {
    // La sesión aparece cuando el agente entra en la sala: se pregunta cada segundo durante 30 s como mucho.
    send("estado", { texto: "buscando la sesión del run" });
    let sessionId = null;
    for (let i = 0; i < 30 && !closed && !sessionId; i++) {
      try { sessionId = firstSessionId(await client.runs.getSessions(runId)); } catch (e) { if (i === 0) console.warn("[voice/stream] getSessions", hrError(e)); }
      if (!sessionId) await new Promise(r => setTimeout(r, 1000));
    }
    if (closed) return;
    if (!sessionId) { send("estado", { texto: "sin sesión tras 30 s" }); return res.end(); }
    send("estado", { texto: `sesión ${sessionId}` });
    iter = await client.sessions.stream(sessionId);
    for await (const ev of iter) {
      if (closed) break;
      send("hr", { event: ev.event, data: ev.data });
      if (ev.event === "session_ended") break;
    }
    send("estado", { texto: "stream terminado" });
  } catch (e) {
    console.error("[voice/stream]", hrError(e));
    send("estado", { texto: "error: " + hrError(e) });
  }
  if (!closed) res.end();
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const p = url.pathname;
  try {
    if (p === "/api/config" && req.method === "GET")
      return json(res, 200, { chat: problems("chat").length === 0, voice: problems("voice").length === 0,
        problems: [...new Set([...problems("chat"), ...problems("voice")])], env: cfg.env, cluster: cfg.cluster });
    if (p === "/api/chat/token") return req.method === "POST" ? chatToken(req, res) : json(res, 405, { error: "Usa POST" });
    if (p === "/api/voice/token") return req.method === "POST" ? voiceToken(req, res) : json(res, 405, { error: "Usa POST" });
    if (p === "/api/voice/stream" && req.method === "GET") return voiceStream(req, res, url);
    if (p === "/api/log" && req.method === "POST") return clientLog(req, res);
    if (p.startsWith("/api/")) return json(res, 404, { error: "No existe" });
    if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { error: "Método no permitido" });
    serveStatic(req, res, p);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: "Error interno" });
  }
});
server.listen(cfg.port, () => {
  const c = problems("chat"), v = problems("voice");
  console.log(`Vera · HappyRobot en http://localhost:${cfg.port}  (env ${cfg.env}, cluster ${cfg.cluster})`);
  console.log(`  chat: ${c.length ? "NO — " + c.join("; ") : "sí"} · voz: ${v.length ? "NO — " + v.join("; ") : "sí"}`);
  if (!fs.existsSync(path.join(DIST, "index.html"))) console.log("  aviso: no hay dist/ (ejecuta npm run build o usa npm run dev en 5184)");
});
