// Servidor del widget de chat de Voltio para la web pública.
//
// Hace dos cosas:
//   1. Sirve el widget (GET /widget.js), el fichero que la web carga con una sola etiqueta <script>.
//   2. Emite tokens de chat de HappyRobot para visitantes anónimos, sin enseñar nunca la clave:
//        POST /v1/chat/iniciar    → crea token + sesión; devuelve también una «clave de sesión»
//        POST /v1/chat/renovar    → token nuevo para la misma sesión (con la clave de sesión)
//        POST /v1/chat/historial  → mensajes de la sesión (para seguir tras cambiar de página)
//        POST /v1/chat/cerrar     → cierra la sesión en HappyRobot
//
// Defensas: solo atiende a orígenes de ALLOWED_ORIGINS (CORS y cabecera Origin), límites por IP,
// por sesión y globales, tokens de vida corta y sesiones con edad máxima.
// No guarda nada en disco. Los logs no llevan tokens, IPs completas ni texto de mensajes.
// Node >= 20, sin dependencias.

"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const zlib = require("node:zlib");

loadDotEnv(path.join(__dirname, ".env"));

const CLUSTERS = {
  eu: "https://platform.eu.happyrobot.ai/api/v2",
  us: "https://platform.happyrobot.ai/api/v2",
};
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 2048;

const config = {
  port: Number(process.env.PORT) || 3420,
  mock: /^(1|true|si|sí|yes)$/i.test(process.env.MOCK_HAPPYROBOT || ""),
  apiKey: process.env.HAPPYROBOT_API_KEY || "",
  workflowId: process.env.HAPPYROBOT_WORKFLOW_ID || "",
  env: process.env.HAPPYROBOT_ENV || "development",
  apiBase: CLUSTERS[(process.env.HAPPYROBOT_CLUSTER || "eu").toLowerCase()] || CLUSTERS.eu,
  tokenTtl: clamp(Number(process.env.TOKEN_TTL) || 600, 60, 3600),
  // Voz con Vera (opcional): sin flujo de voz, el widget no enseña el botón «Hablar con Vera».
  voiceWorkflowId: process.env.HAPPYROBOT_VOICE_WORKFLOW_ID || "",
  // LiveKit no renueva el token: es la duración máxima de la llamada (el agente corta a los 300 s).
  voiceTokenTtl: clamp(Number(process.env.VOICE_TOKEN_TTL) || 330, 60, 3600),
  allowedOrigins: new Set(
    (process.env.ALLOWED_ORIGINS || "")
      .split(",")
      .map((o) => o.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  ),
  channelData: parseJsonObject(process.env.CHANNEL_DATA),
  sessionSecret: process.env.SESSION_SECRET || "",
  trustProxy: /^(1|true|si|sí|yes)$/i.test(process.env.TRUST_PROXY || ""),
  limits: {
    sessionsPerIpHour: Number(process.env.LIMIT_SESSIONS_PER_IP_HOUR) || 6,
    requestsPerIpMinute: Number(process.env.LIMIT_REQUESTS_PER_IP_MINUTE) || 30,
    renewalsPerSession: Number(process.env.LIMIT_RENEWALS_PER_SESSION) || 60,
    sessionsPerHourGlobal: Number(process.env.LIMIT_SESSIONS_PER_HOUR_GLOBAL) || 300,
    maxSessionAgeHours: Number(process.env.MAX_SESSION_AGE_HOURS) || 4,
    callsPerIpHour: Number(process.env.LIMIT_CALLS_PER_IP_HOUR) || 3,
    callsPerHourGlobal: Number(process.env.LIMIT_CALLS_PER_HOUR_GLOBAL) || 60,
  },
};

checkConfig();

// Firma de la «clave de sesión». Sin SESSION_SECRET se genera una al arrancar: las sesiones
// abiertas no podrían renovarse tras un reinicio (el visitante vería «Nueva conversación»).
const signingKey = config.sessionSecret
  ? crypto.createHash("sha256").update(`voltio-widget:${config.sessionSecret}`).digest()
  : crypto.randomBytes(32);

const mock = config.mock ? require("./mock-happyrobot.js") : null;

// ── Utilidades ────────────────────────────────────────────────────────────

function clamp(n, min, max) {
  return Math.min(Math.max(n, min), max);
}

function parseJsonObject(raw) {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    console.error("CHANNEL_DATA no es un objeto JSON válido: se ignora.");
    return null;
  }
}

function loadDotEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    const [, key, raw] = match;
    const value = raw.replace(/^(["'])(.*)\1$/, "$2");
    if (!(key in process.env)) process.env[key] = value;
  }
}

function checkConfig() {
  const problems = [];
  if (!config.allowedOrigins.size) problems.push("falta ALLOWED_ORIGINS (orígenes de la web, separados por comas)");
  for (const origin of config.allowedOrigins) {
    if (!/^https?:\/\/[^/]+$/.test(origin)) problems.push(`origen mal escrito en ALLOWED_ORIGINS: ${origin}`);
  }
  if (!config.mock) {
    if (!config.apiKey) problems.push("falta HAPPYROBOT_API_KEY (o MOCK_HAPPYROBOT=1)");
    if (!config.workflowId) problems.push("falta HAPPYROBOT_WORKFLOW_ID");
    if (!["production", "staging", "development"].includes(config.env)) {
      problems.push("HAPPYROBOT_ENV debe ser production, staging o development");
    }
  }
  if (problems.length) {
    console.error(`No arranco: ${problems.join("; ")}.`);
    process.exit(1);
  }
}

function clientIp(req) {
  if (config.trustProxy) {
    // Railway (y la mayoría de proxies) ponen X-Real-IP; X-Forwarded-For lo puede falsear el cliente
    // en su primera posición, así que de esa cabecera se toma la última entrada.
    const real = String(req.headers["x-real-ip"] || "").trim();
    if (real) return real;
    const xff = String(req.headers["x-forwarded-for"] || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (xff.length) return xff[xff.length - 1];
  }
  return req.socket.remoteAddress || "";
}

// Para los logs: nunca la IP entera.
function ipTag(ip) {
  return crypto.createHash("sha256").update(ip).digest("hex").slice(0, 8);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("too_large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function readJson(req) {
  const raw = await readBody(req);
  if (!raw) return {};
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" ? value : {};
  } catch {
    throw Object.assign(new Error("invalid_json"), { status: 400 });
  }
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  res.end(JSON.stringify(body));
}

// ── Clave de sesión ───────────────────────────────────────────────────────
// El navegador guarda session_id + clave. La clave prueba que esa sesión la abrió este servidor
// para ese visitante: sin ella nadie puede pedir tokens ni historial de una sesión ajena.
// Formato: <creada (s)>.<firma HMAC de "session_id.creada">. Sin estado en el servidor.

function sessionKey(sessionId, createdAt) {
  const sig = crypto.createHmac("sha256", signingKey).update(`${sessionId}.${createdAt}`).digest("base64url");
  return `${createdAt}.${sig}`;
}

function checkSessionKey(sessionId, key) {
  if (!UUID_RE.test(sessionId)) return "invalid_session_id";
  const [created, sig] = String(key || "").split(".");
  if (!/^\d{10}$/.test(created || "") || !sig) return "invalid_session_key";
  const expected = Buffer.from(sessionKey(sessionId, created));
  const given = Buffer.from(String(key));
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return "invalid_session_key";
  const ageHours = (Date.now() / 1000 - Number(created)) / 3600;
  if (ageHours > config.limits.maxSessionAgeHours) return "session_expired";
  return null;
}

// ── Límites (en memoria; se pierden al reiniciar) ─────────────────────────

const windows = new Map(); // nombre → [marcas de tiempo]

function hit(name, max, windowMs) {
  const now = Date.now();
  const list = (windows.get(name) || []).filter((t) => now - t < windowMs);
  if (list.length >= max) {
    windows.set(name, list);
    return false;
  }
  list.push(now);
  windows.set(name, list);
  return true;
}

// Limpieza periódica para que el mapa no crezca sin fin.
setInterval(() => {
  const now = Date.now();
  for (const [name, list] of windows) {
    if (!list.length || now - list[list.length - 1] > 6 * 3600 * 1000) windows.delete(name);
  }
}, 10 * 60 * 1000).unref();

// ── HappyRobot ────────────────────────────────────────────────────────────

async function happyRobot(method, apiPath, { body, bearer }) {
  if (mock) return mock.api(method, apiPath, { body, bearer });
  const response = await fetch(`${config.apiBase}${apiPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${bearer}`,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }
  if (!response.ok) {
    throw Object.assign(new Error(data.error || `HTTP ${response.status}`), { upstreamStatus: response.status });
  }
  return data;
}

function createChatToken() {
  return happyRobot("POST", "/chat/tokens", {
    bearer: config.apiKey,
    body: {
      workflow_id: config.workflowId,
      env: config.env,
      ttl_seconds: config.tokenTtl,
      ...(config.channelData ? { data: config.channelData } : {}),
    },
  });
}

function wsUrlFor(sessionId) {
  if (mock) return mock.wsUrl(config.port, sessionId);
  const wsBase = config.apiBase.replace(/^https:/, "wss:");
  return `${wsBase}/chat/sessions/${encodeURIComponent(sessionId)}/ws`;
}

// ── Rutas ─────────────────────────────────────────────────────────────────

const PUBLIC_DIR = path.join(__dirname, "public");
// Lo que se sirve tal cual. Todo con CORS abierto: lo pide la web de la agencia (el widget, y el módulo de voz,
// Vera y el wasm de Rive por fetch/import desde su origen). No hay nada privado aquí.
const STATIC = {
  "/widget.js": { file: "widget.js", type: "text/javascript; charset=utf-8", maxAge: 300 },
  "/vera.png": { file: "vera.png", type: "image/png", maxAge: 86400 },
  "/voz.js": { file: "voz.js", type: "text/javascript; charset=utf-8", maxAge: 3600 },
  "/voz/vera.riv": { file: "voz/vera.riv", type: "application/octet-stream", maxAge: 86400 },
  "/voz/rive.wasm": { file: "voz/rive.wasm", type: "application/wasm", maxAge: 86400 },
  "/voz/rive_fallback.wasm": { file: "voz/rive_fallback.wasm", type: "application/wasm", maxAge: 86400 },
};
const staticCache = new Map(); // ruta → { mtimeMs, body, gz, etag }

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

function loadStatic(route) {
  const entry = STATIC[route];
  const file = path.join(PUBLIC_DIR, entry.file);
  const stat = fs.statSync(file);
  const cached = staticCache.get(route);
  if (cached && cached.mtimeMs === stat.mtimeMs) return cached;
  let body = fs.readFileSync(file);
  if (route === "/widget.js") {
    // El widget sabe sin pedir nada más si este servidor ofrece la voz.
    const voz = Boolean(config.voiceWorkflowId || config.mock);
    body = Buffer.from(body.toString("utf8").replace('"__VOZ_DISPONIBLE__"', voz ? "true" : "false"));
  }
  const gz = entry.type.startsWith("text/") || entry.type === "application/wasm" ? zlib.gzipSync(body, { level: 9 }) : null;
  const etag = `"${crypto.createHash("sha1").update(body).digest("base64url").slice(0, 16)}"`;
  const out = { mtimeMs: stat.mtimeMs, body, gz, etag };
  staticCache.set(route, out);
  return out;
}

function serveStatic(req, res, route) {
  let item;
  try {
    item = loadStatic(route);
  } catch {
    return send(res, 404, { error: "not_found" });
  }
  const entry = STATIC[route];
  const headers = {
    "Content-Type": entry.type,
    // El widget, corto a propósito: un arreglo llega a todas las webs en minutos sin que la agencia toque nada.
    "Cache-Control": `public, max-age=${entry.maxAge}`,
    ETag: item.etag,
    Vary: "Accept-Encoding",
    "Cross-Origin-Resource-Policy": "cross-origin",
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff",
  };
  if (req.headers["if-none-match"] === item.etag) {
    res.writeHead(304, headers);
    return res.end();
  }
  let body = item.body;
  if (item.gz && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
    body = item.gz;
    headers["Content-Encoding"] = "gzip";
  }
  headers["Content-Length"] = body.length;
  res.writeHead(200, headers);
  res.end(req.method === "HEAD" ? undefined : body);
}

async function handleApi(req, res, route, origin, ip) {
  const cors = corsHeaders(origin);
  const tag = ipTag(ip);

  if (!hit(`req:${ip}`, config.limits.requestsPerIpMinute, 60_000)) {
    return send(res, 429, { error: "rate_limited" }, { ...cors, "Retry-After": "60" });
  }

  const body = await readJson(req);

  if (route === "POST /v1/chat/iniciar") {
    if (!hit(`ses:${ip}`, config.limits.sessionsPerIpHour, 3600_000)) {
      console.log(`[iniciar] ip=${tag} 429 por IP`);
      return send(res, 429, { error: "rate_limited" }, { ...cors, "Retry-After": "600" });
    }
    if (!hit("ses:global", config.limits.sessionsPerHourGlobal, 3600_000)) {
      console.warn(`[iniciar] 503 tope global de ${config.limits.sessionsPerHourGlobal} sesiones/h alcanzado`);
      return send(res, 503, { error: "busy" }, { ...cors, "Retry-After": "300" });
    }
    const { token, expires_at } = await createChatToken();
    const session = await happyRobot("POST", "/chat/sessions", { bearer: token });
    const createdAt = Math.floor(Date.now() / 1000);
    console.log(`[iniciar] ip=${tag} origen=${origin} sesión=${session.session_id.slice(0, 8)} 200`);
    return send(
      res,
      200,
      {
        session_id: session.session_id,
        session_key: sessionKey(session.session_id, createdAt),
        token,
        expires_at,
        ws_url: wsUrlFor(session.session_id),
      },
      cors,
    );
  }

  if (route === "POST /v1/voz/iniciar") {
    if (!config.voiceWorkflowId && !mock) return send(res, 503, { error: "voice_not_configured" }, cors);
    if (!hit(`voz:${ip}`, config.limits.callsPerIpHour, 3600_000)) {
      console.log(`[voz] ip=${tag} 429 por IP`);
      return send(res, 429, { error: "rate_limited" }, { ...cors, "Retry-After": "900" });
    }
    if (!hit("voz:global", config.limits.callsPerHourGlobal, 3600_000)) {
      console.warn(`[voz] 503 tope global de ${config.limits.callsPerHourGlobal} llamadas/h alcanzado`);
      return send(res, 503, { error: "busy" }, { ...cors, "Retry-After": "300" });
    }
    if (mock) {
      console.log(`[voz] ip=${tag} simulada 200`);
      return send(res, 200, { mock: true, url: "", token: "", expires_at: new Date(Date.now() + config.voiceTokenTtl * 1000).toISOString() }, cors);
    }
    const voice = await happyRobot("POST", "/voice/tokens", {
      bearer: config.apiKey,
      body: {
        workflow_id: config.voiceWorkflowId,
        env: config.env,
        ttl_seconds: config.voiceTokenTtl,
        ...(config.channelData ? { data: config.channelData } : {}),
      },
    });
    console.log(`[voz] ip=${tag} origen=${origin} run=${String(voice.run_id || "").slice(0, 8)} 200`);
    return send(
      res,
      200,
      {
        url: voice.url,
        token: voice.token,
        run_id: voice.run_id,
        expires_at: new Date(Date.now() + config.voiceTokenTtl * 1000).toISOString(),
      },
      cors,
    );
  }

  // El resto de rutas actúan sobre una sesión ya abierta y piden su clave.
  const sessionId = String(body.session_id || "");
  const problem = checkSessionKey(sessionId, body.session_key);
  if (problem) {
    const status = problem === "session_expired" ? 410 : 400;
    return send(res, status, { error: problem }, cors);
  }

  if (route === "POST /v1/chat/renovar") {
    if (!hit(`ren:${sessionId}`, config.limits.renewalsPerSession, config.limits.maxSessionAgeHours * 3600_000)) {
      console.log(`[renovar] ip=${tag} sesión=${sessionId.slice(0, 8)} 429`);
      return send(res, 429, { error: "rate_limited" }, cors);
    }
    const { token, expires_at } = await createChatToken();
    return send(res, 200, { token, expires_at, ws_url: wsUrlFor(sessionId) }, cors);
  }

  if (route === "POST /v1/chat/historial") {
    if (!hit(`his:${sessionId}`, 60, 3600_000)) return send(res, 429, { error: "rate_limited" }, cors);
    const { token } = await createChatToken();
    const history = await happyRobot("GET", `/chat/sessions/${encodeURIComponent(sessionId)}/history`, { bearer: token });
    // Solo lo que pinta el widget: rol y texto. Nada de metadatos ni enlaces a ficheros.
    const messages = (Array.isArray(history.messages) ? history.messages : [])
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .slice(-100)
      .map((m) => ({ role: m.role, content: m.content }));
    return send(res, 200, { status: String(history.status || ""), messages }, cors);
  }

  if (route === "POST /v1/chat/cerrar") {
    const { token } = await createChatToken();
    await happyRobot("POST", `/chat/sessions/${encodeURIComponent(sessionId)}/close`, { bearer: token });
    console.log(`[cerrar] ip=${tag} sesión=${sessionId.slice(0, 8)} 200`);
    return send(res, 200, { ok: true }, cors);
  }

  return send(res, 404, { error: "not_found" }, cors);
}

async function handle(req, res) {
  const url = new URL(req.url, "http://localhost");
  const route = `${req.method} ${url.pathname}`;

  if (route === "GET /healthz") return send(res, 200, { ok: true, env: config.mock ? "simulado" : config.env });
  if ((req.method === "GET" || req.method === "HEAD") && STATIC[url.pathname]) return serveStatic(req, res, url.pathname);
  if (mock && route === "GET /mock/frase.wav") {
    res.writeHead(200, { "Content-Type": "audio/wav", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" });
    return fs.createReadStream(path.join(__dirname, "voz", "frase-prueba.wav")).pipe(res);
  }
  if (mock && route === "POST /mock/cortar") return send(res, 200, { cortados: mock.dropAll() });

  if (url.pathname.startsWith("/v1/")) {
    const origin = String(req.headers.origin || "").replace(/\/+$/, "");
    // Sin Origin permitido no hay CORS ni respuesta útil. No es una defensa contra scripts
    // (pueden falsear Origin): para eso están los límites. Sí impide que otra web use el chat.
    if (!config.allowedOrigins.has(origin)) {
      console.log(`[cors] origen rechazado: ${origin || "(sin Origin)"}`);
      return send(res, 403, { error: "origin_not_allowed" });
    }
    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders(origin));
      return res.end();
    }
    if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" }, corsHeaders(origin));
    const ip = clientIp(req);
    try {
      return await handleApi(req, res, route, origin, ip);
    } catch (err) {
      if (err.status) return send(res, err.status, { error: err.message }, corsHeaders(origin));
      const upstream = err.upstreamStatus || null;
      console.error(`[${url.pathname}] HappyRobot ${upstream || "sin respuesta"}: ${err.message}`);
      // Sesión que HappyRobot ya no conoce (cerrada o caducada): que el widget empiece otra.
      if (upstream === 404 && url.pathname !== "/v1/chat/iniciar") {
        return send(res, 410, { error: "session_gone" }, corsHeaders(origin));
      }
      return send(res, 502, { error: "upstream_unavailable" }, corsHeaders(origin));
    }
  }

  return send(res, 404, { error: "not_found" });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((err) => {
    console.error(err);
    if (!res.headersSent) send(res, 500, { error: "internal_error" });
    else res.end();
  });
});

if (mock) mock.attach(server);

server.listen(config.port, () => {
  const mode = config.mock ? "SIMULADO (sin HappyRobot)" : `HappyRobot ${config.env}`;
  console.log(`Widget de chat de Voltio en http://localhost:${config.port}/widget.js · ${mode}`);
  console.log(`Orígenes permitidos: ${[...config.allowedOrigins].join(", ")}`);
  console.log(`Voz con Vera: ${config.voiceWorkflowId ? "flujo " + config.voiceWorkflowId : config.mock ? "simulada" : "desactivada (falta HAPPYROBOT_VOICE_WORKFLOW_ID)"}`);
  if (!config.sessionSecret) console.warn("Sin SESSION_SECRET: las sesiones abiertas no se podrán renovar tras un reinicio.");
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
