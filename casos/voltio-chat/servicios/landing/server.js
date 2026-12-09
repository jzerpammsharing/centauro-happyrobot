// Servidor de la landing de pruebas del chat de Voltio.
// Sin dependencias: solo módulos de Node (>= 20). Hace tres cosas:
//   1. Protege la página con una contraseña (cookie firmada).
//   2. Guarda la clave de HappyRobot y, con ella, crea el token del chat y la sesión.
//   3. Sirve los ficheros de public/.
// El navegador nunca ve la clave: recibe un token de chat con caducidad corta,
// limitado a este workflow, y abre con él el WebSocket de HappyRobot.

"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

loadDotEnv(path.join(__dirname, ".env"));

const CLUSTERS = {
  eu: "https://platform.eu.happyrobot.ai/api/v2",
  us: "https://platform.happyrobot.ai/api/v2",
};

const config = {
  port: Number(process.env.PORT) || 3000,
  password: process.env.APP_PASSWORD || "",
  sessionSecret: process.env.SESSION_SECRET || "",
  mock: /^(1|true|si|sí|yes)$/i.test(process.env.MOCK_MODE || ""),
  apiKey: process.env.HAPPYROBOT_API_KEY || "",
  workflowId: process.env.HAPPYROBOT_WORKFLOW_ID || "",
  env: process.env.HAPPYROBOT_ENV || "development",
  apiBase: CLUSTERS[(process.env.HAPPYROBOT_CLUSTER || "eu").toLowerCase()] || CLUSTERS.eu,
  tokenTtl: Math.min(Math.max(Number(process.env.HAPPYROBOT_TOKEN_TTL) || 1800, 60), 86400),
};

const COOKIE = "voltio_chat";
const COOKIE_MAX_AGE = 12 * 60 * 60; // 12 h
const PUBLIC_DIR = path.join(__dirname, "public");

checkConfig();

// Si no se da SESSION_SECRET, se deriva uno de la contraseña: las sesiones
// sobreviven a reinicios y cambiar la contraseña cierra todas las sesiones.
const signingKey = crypto
  .createHash("sha256")
  .update(config.sessionSecret || `voltio-chat:${config.password}`)
  .digest();

// ── Utilidades ────────────────────────────────────────────────────────────

function loadDotEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
    if (!(key in process.env)) process.env[key] = value;
  }
}

function checkConfig() {
  const problems = [];
  if (!config.password) problems.push("falta APP_PASSWORD");
  if (!config.mock) {
    if (!config.apiKey) problems.push("falta HAPPYROBOT_API_KEY (o activa MOCK_MODE=1)");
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

function sign(value) {
  return crypto.createHmac("sha256", signingKey).update(value).digest("base64url");
}

function makeSessionCookie() {
  const expires = Math.floor(Date.now() / 1000) + COOKIE_MAX_AGE;
  const payload = `v1.${expires}`;
  return `${payload}.${sign(payload)}`;
}

function isValidSessionCookie(value) {
  if (!value) return false;
  const parts = value.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const payload = `${parts[0]}.${parts[1]}`;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(parts[2]);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return false;
  return Number(parts[1]) > Date.now() / 1000;
}

function passwordMatches(candidate) {
  const a = crypto.createHash("sha256").update(String(candidate)).digest();
  const b = crypto.createHash("sha256").update(config.password).digest();
  return crypto.timingSafeEqual(a, b);
}

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || "").split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0) out[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim());
  }
  return out;
}

function isHttps(req) {
  return (req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https";
}

function clientIp(req) {
  return (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket.remoteAddress || "";
}

function baseHeaders(extra = {}) {
  return {
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "DENY",
    "Cache-Control": "no-store",
    ...extra,
  };
}

function sendJson(res, status, body, extra = {}) {
  res.writeHead(status, baseHeaders({ "Content-Type": "application/json; charset=utf-8", ...extra }));
  res.end(JSON.stringify(body));
}

function redirect(res, location, extra = {}) {
  res.writeHead(303, baseHeaders({ Location: location, ...extra }));
  res.end();
}

function readBody(req, limit = 16 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("too_large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

// Freno sencillo a la fuerza bruta: 10 intentos fallidos por IP cada 15 minutos.
const failedLogins = new Map();
function tooManyAttempts(ip) {
  const now = Date.now();
  const entry = failedLogins.get(ip);
  if (!entry || now - entry.since > 15 * 60 * 1000) return false;
  return entry.count >= 10;
}
function noteFailedLogin(ip) {
  const now = Date.now();
  const entry = failedLogins.get(ip);
  if (!entry || now - entry.since > 15 * 60 * 1000) failedLogins.set(ip, { since: now, count: 1 });
  else entry.count += 1;
}

// ── HappyRobot ────────────────────────────────────────────────────────────

async function happyRobot(method, apiPath, { body, bearer }) {
  const response = await fetch(`${config.apiBase}${apiPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${bearer}`,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text.slice(0, 300) };
  }
  if (!response.ok) {
    const error = new Error(data.error || data.message || `HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function createChatToken() {
  return happyRobot("POST", "/chat/tokens", {
    bearer: config.apiKey,
    body: { workflow_id: config.workflowId, env: config.env, ttl_seconds: config.tokenTtl },
  });
}

async function startChat() {
  const { token, expires_at } = await createChatToken();
  const session = await happyRobot("POST", "/chat/sessions", { bearer: token });
  const wsBase = config.apiBase.replace(/^https:/, "wss:");
  return {
    mode: "live",
    session_id: session.session_id,
    token,
    expires_at,
    ws_url: `${wsBase}/chat/sessions/${encodeURIComponent(session.session_id)}/ws`,
  };
}

// ── Modo simulado ─────────────────────────────────────────────────────────

const MOCK_REPLIES = [
  "[Respuesta simulada] Esto es una prueba de la página: el chat no está conectado a HappyRobot.",
  "[Respuesta simulada] Con MOCK_MODE desactivado, aquí respondería el asistente de Voltio.",
  "[Respuesta simulada] Recibido. La conversación se mantiene en esta sesión hasta que pulses «Nueva conversación».",
];
let mockCounter = 0;

async function mockReply(message) {
  await new Promise((r) => setTimeout(r, 900 + Math.random() * 900));
  const text = MOCK_REPLIES[mockCounter++ % MOCK_REPLIES.length];
  return `${text}\n\nHas escrito: «${message.slice(0, 200)}»`;
}

// ── Rutas ─────────────────────────────────────────────────────────────────

const STATIC_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

function serveFile(res, relative, status = 200) {
  const file = path.join(PUBLIC_DIR, relative);
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return sendJson(res, 404, { error: "not_found" });
  fs.readFile(file, (err, data) => {
    if (err) return sendJson(res, 404, { error: "not_found" });
    const csp =
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; " +
      `connect-src 'self' ${config.apiBase.replace(/^https:/, "wss:").replace(/\/api\/v2$/, "")}; ` +
      "frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
    res.writeHead(
      status,
      baseHeaders({ "Content-Type": STATIC_TYPES[path.extname(file)] || "application/octet-stream", "Content-Security-Policy": csp }),
    );
    res.end(data);
  });
}

async function handle(req, res) {
  const url = new URL(req.url, "http://localhost");
  const route = `${req.method} ${url.pathname}`;
  const authed = isValidSessionCookie(parseCookies(req)[COOKIE]);

  if (route === "GET /healthz") return sendJson(res, 200, { ok: true });
  if (route === "GET /robots.txt") return serveFile(res, "robots.txt");
  if (route === "GET /styles.css") return serveFile(res, "styles.css");
  if (route === "GET /login.js") return serveFile(res, "login.js");

  if (route === "GET /login") {
    if (authed) return redirect(res, "/");
    return serveFile(res, "login.html");
  }

  if (route === "POST /login") {
    const ip = clientIp(req);
    if (tooManyAttempts(ip)) return redirect(res, "/login?e=bloqueado");
    let password = "";
    try {
      password = new URLSearchParams(await readBody(req)).get("password") || "";
    } catch {
      return redirect(res, "/login?e=1");
    }
    if (!passwordMatches(password)) {
      noteFailedLogin(ip);
      return redirect(res, "/login?e=1");
    }
    failedLogins.delete(ip);
    const secure = isHttps(req) ? "; Secure" : "";
    return redirect(res, "/", {
      "Set-Cookie": `${COOKIE}=${makeSessionCookie()}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${COOKIE_MAX_AGE}${secure}`,
    });
  }

  if (route === "POST /logout") {
    return redirect(res, "/login", { "Set-Cookie": `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0` });
  }

  if (!authed) {
    if (url.pathname.startsWith("/api/")) return sendJson(res, 401, { error: "no_autenticado" });
    return redirect(res, "/login");
  }

  // A partir de aquí, solo con sesión iniciada.
  if (route === "GET /" || route === "GET /index.html") return serveFile(res, "index.html");
  if (route === "GET /app.js") return serveFile(res, "app.js");

  if (route === "GET /api/config") {
    return sendJson(res, 200, { mode: config.mock ? "mock" : "live", env: config.mock ? null : config.env });
  }

  if (route === "POST /api/chat/start") {
    if (config.mock) return sendJson(res, 200, { mode: "mock", session_id: `mock-${crypto.randomUUID()}` });
    try {
      return sendJson(res, 200, await startChat());
    } catch (err) {
      console.error(`[chat/start] ${err.status || ""} ${err.message}`);
      return sendJson(res, 502, { error: "No se pudo abrir la conversación con HappyRobot.", detail: err.message, status: err.status || null });
    }
  }

  if (route === "POST /api/chat/token") {
    if (config.mock) return sendJson(res, 400, { error: "modo_simulado" });
    try {
      const { token, expires_at } = await createChatToken();
      return sendJson(res, 200, { token, expires_at });
    } catch (err) {
      console.error(`[chat/token] ${err.status || ""} ${err.message}`);
      return sendJson(res, 502, { error: "No se pudo renovar el token." });
    }
  }

  if (route === "POST /api/chat/close") {
    // Cierra la sesión en HappyRobot para que el run termine en vez de esperar al timeout.
    if (config.mock) return sendJson(res, 200, { ok: true });
    let body = {};
    try {
      body = JSON.parse(await readBody(req));
    } catch {
      return sendJson(res, 400, { error: "cuerpo_invalido" });
    }
    const sessionId = String(body.session_id || "");
    const token = String(body.token || "");
    if (!/^[0-9a-f-]{36}$/i.test(sessionId) || !token) return sendJson(res, 400, { error: "datos_invalidos" });
    try {
      await happyRobot("POST", `/chat/sessions/${sessionId}/close`, { bearer: token });
      return sendJson(res, 200, { ok: true });
    } catch (err) {
      console.error(`[chat/close] ${err.status || ""} ${err.message}`);
      return sendJson(res, 502, { error: "No se pudo cerrar la sesión." });
    }
  }

  if (route === "POST /api/mock/message") {
    if (!config.mock) return sendJson(res, 404, { error: "not_found" });
    let message = "";
    try {
      message = String(JSON.parse(await readBody(req)).content || "").trim();
    } catch {
      return sendJson(res, 400, { error: "cuerpo_invalido" });
    }
    if (!message) return sendJson(res, 400, { error: "mensaje_vacio" });
    return sendJson(res, 200, { content: await mockReply(message) });
  }

  return sendJson(res, 404, { error: "not_found" });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((err) => {
    console.error(err);
    if (!res.headersSent) sendJson(res, 500, { error: "error_interno" });
    else res.end();
  });
});

server.listen(config.port, () => {
  const mode = config.mock ? "SIMULADO (sin HappyRobot)" : `HappyRobot, entorno ${config.env}`;
  console.log(`Chat de Voltio (pruebas) en http://localhost:${config.port} · modo ${mode}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
