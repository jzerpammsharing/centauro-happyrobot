// Puente provisional para el chat nativo de Voltio (feature-support-chat).
//
// Implementa el mismo contrato que tendrá el backend de Voltio:
//   POST /api/v1/support-chat/token        (Authorization: token <token de la app>)
//   POST /api/v1/support-chat/voice-token  (igual, para la llamada de voz con Vera; solo si hay
//                                           HAPPYROBOT_VOICE_WORKFLOW_ID)
// 1. Valida el token de la app contra el backend de Voltio (POST /api/reload).
// 2. Comprueba que el cliente está en la lista de permitidos y no se pasa del límite.
// 3. Con la clave de HappyRobot crea el token de chat (con la identidad en `data`) y, si hace falta, la sesión.
//
// No guarda nada en disco. No registra tokens ni datos personales: solo customer_id y el resultado.
// Node >= 20, sin dependencias.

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
const ORIGIN_SCREENS = new Set(["home", "voltio_rent", "menu", "other"]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Sesiones nuevas por cliente y hora. Las renovaciones de una sesión propia (proactivas antes de
// expires_at y tras cada reconexión) llevan su propio cupo, más amplio.
const RATE_LIMIT_PER_HOUR = 10;
const RENEWAL_LIMIT_PER_HOUR = 120;
// Llamadas de voz por cliente y hora (cada una abre una sala de LiveKit con el agente).
const VOICE_LIMIT_PER_HOUR = 6;
const MAX_BODY_BYTES = 4096;

const config = {
  port: Number(process.env.PORT) || 3418,
  mockHappyRobot: /^(1|true|si|sí|yes)$/i.test(process.env.MOCK_HAPPYROBOT || ""),
  apiKey: process.env.HAPPYROBOT_API_KEY || "",
  workflowId: process.env.HAPPYROBOT_WORKFLOW_ID || "",
  env: process.env.HAPPYROBOT_ENV || "development",
  apiBase: CLUSTERS[(process.env.HAPPYROBOT_CLUSTER || "eu").toLowerCase()] || CLUSTERS.eu,
  tokenTtl: Math.min(Math.max(Number(process.env.TOKEN_TTL) || 900, 60), 3600),
  voiceWorkflowId: process.env.HAPPYROBOT_VOICE_WORKFLOW_ID || "",
  // LiveKit no renueva el token: es la duración máxima de una llamada.
  voiceTokenTtl: Math.min(Math.max(Number(process.env.VOICE_TOKEN_TTL) || 600, 60), 3600),
  voltioApiBase: (process.env.VOLTIO_API_BASE || "").replace(/\/+$/, ""),
  allowedCustomerIds: new Set(
    (process.env.ALLOWED_CUSTOMER_IDS || "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
  ),
};

checkConfig();

// session_id -> customer_id, para que nadie renueve la sesión de otro. Se pierde al reiniciar (aceptable).
const sessionOwners = new Map();
// customer_id -> marcas de tiempo de las emisiones de la última hora.
const issuedTokens = new Map();

// ── Utilidades ────────────────────────────────────────────────────────────

function loadDotEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const [, key, raw] = match;
    const value = raw.replace(/^["']|["']$/g, "");
    if (!(key in process.env)) process.env[key] = value;
  }
}

function checkConfig() {
  const missing = [];
  if (!config.voltioApiBase) missing.push("VOLTIO_API_BASE");
  if (!config.mockHappyRobot) {
    if (!config.apiKey) missing.push("HAPPYROBOT_API_KEY");
    if (!config.workflowId) missing.push("HAPPYROBOT_WORKFLOW_ID");
  }
  if (!["production", "staging", "development"].includes(config.env)) missing.push("HAPPYROBOT_ENV (valor no válido)");
  if (missing.length) {
    console.error(`[config] Faltan variables: ${missing.join(", ")}`);
    process.exit(1);
  }
  if (config.allowedCustomerIds.size === 0) {
    console.warn("[config] ALLOWED_CUSTOMER_IDS está vacío: todas las peticiones recibirán 403.");
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(body));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("body_too_large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8").trim();
      if (!text) return resolve({});
      try {
        const parsed = JSON.parse(text);
        resolve(parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {});
      } catch {
        reject(Object.assign(new Error("invalid_json"), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function appToken(req) {
  const match = String(req.headers.authorization || "").match(/^token\s+(\S+)$/i);
  return match ? match[1] : null;
}

// kind: "session" (chat nuevo), "renewal" (renovación de chat) o "voice" (llamada).
const LIMITS = { session: RATE_LIMIT_PER_HOUR, renewal: RENEWAL_LIMIT_PER_HOUR, voice: VOICE_LIMIT_PER_HOUR };

function rateKey(customerId, kind) {
  return `${customerId}:${kind === true ? "renewal" : kind === false ? "session" : kind}`;
}

function isRateLimited(customerId, kind) {
  const key = rateKey(customerId, kind);
  const hourAgo = Date.now() - 60 * 60 * 1000;
  const recent = (issuedTokens.get(key) || []).filter((t) => t > hourAgo);
  issuedTokens.set(key, recent);
  return recent.length >= LIMITS[key.slice(key.lastIndexOf(":") + 1)];
}

function noteIssued(customerId, renewal) {
  issuedTokens.get(rateKey(customerId, renewal)).push(Date.now());
}

function firstName(fullName) {
  const first = String(fullName || "").trim().split(/\s+/)[0];
  return first || null;
}

function log(event, details) {
  // Solo customer_id y resultado: nunca tokens ni datos del perfil.
  console.log(`[${new Date().toISOString()}] ${event} ${JSON.stringify(details)}`);
}

// ── Backend de Voltio ─────────────────────────────────────────────────────

// /api/reload va cifrado (@json_encryption en el backend): el cliente manda su clave
// pública RSA en `key` y la respuesta llega en AES-128-CBC (IV delante, base64) con la
// clave AES cifrada en RSA PKCS#1 v1.5 en la cabecera `key`. El puente usa su propio par
// de claves, generado en memoria al arrancar.
const voltioKeys = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const voltioPublicKey = voltioKeys.publicKey.export({ type: "spki", format: "der" }).toString("base64");
const voltioPrivateJwk = voltioKeys.privateKey.export({ format: "jwk" });

function bigFromB64url(value) {
  return BigInt(`0x${Buffer.from(value, "base64url").toString("hex")}`);
}

function modPow(base, exponent, modulus) {
  let result = 1n;
  base %= modulus;
  while (exponent > 0n) {
    if (exponent & 1n) result = (result * base) % modulus;
    base = (base * base) % modulus;
    exponent >>= 1n;
  }
  return result;
}

// Node bloquea PKCS#1 v1.5 en privateDecrypt (CVE-2023-46809); se hace a mano.
function rsaPkcs1Decrypt(cipherB64) {
  const n = bigFromB64url(voltioPrivateJwk.n);
  const d = bigFromB64url(voltioPrivateJwk.d);
  const size = Buffer.from(voltioPrivateJwk.n, "base64url").length;
  const c = BigInt(`0x${Buffer.from(cipherB64, "base64").toString("hex")}`);
  const block = Buffer.from(modPow(c, d, n).toString(16).padStart(size * 2, "0"), "hex");
  if (block[0] !== 0 || block[1] !== 2) throw new Error("rsa_padding");
  const separator = block.indexOf(0, 2);
  if (separator < 10) throw new Error("rsa_padding");
  return block.subarray(separator + 1);
}

function decryptVoltioBody(keyHeader, bodyText) {
  const aesKey = rsaPkcs1Decrypt(keyHeader);
  const raw = Buffer.from(bodyText.trim(), "base64");
  const decipher = crypto.createDecipheriv("aes-128-cbc", aesKey, raw.subarray(0, 16));
  return Buffer.concat([decipher.update(raw.subarray(16)), decipher.final()]).toString("utf8");
}

// Valida el token de la app y devuelve la identidad mínima, o null si no es válido.
async function voltioIdentity(token, req) {
  const response = await fetch(`${config.voltioApiBase}/api/reload`, {
    method: "POST",
    headers: {
      Authorization: `token ${token}`,
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
      key: voltioPublicKey,
      lang: String(req.headers.lang || "es"),
      version: String(req.headers.version || "Android support-chat-bridge"),
      build: String(req.headers.build || "0"),
    },
    // `data` vacío: el backend no intenta descifrar la petición.
    body: "data=",
    signal: AbortSignal.timeout(10_000),
  });
  const text = await response.text().catch(() => "");
  if (response.status === 401 || response.status === 403) {
    // Solo el estado y las claves del cuerpo de error: nada secreto ni personal.
    let status = null;
    let keys = null;
    try {
      const body = JSON.parse(text);
      status = body.status ?? null;
      keys = Object.keys(body);
    } catch {}
    log("voltio.rejected", { http: response.status, status, keys });
    return null;
  }
  if (!response.ok) {
    throw Object.assign(new Error(`voltio_http_${response.status}`), { status: 502 });
  }
  let data = {};
  try {
    const keyHeader = response.headers.get("key");
    data = JSON.parse(keyHeader ? decryptVoltioBody(keyHeader, text) : text);
  } catch (error) {
    log("voltio.decrypt_failed", { error: error.message });
    throw Object.assign(new Error("voltio_decrypt_failed"), { status: 502 });
  }
  if (data.status !== "logged" || data.customer_id == null) {
    // Solo el valor de `status` y si llega customer_id: nada personal.
    log("voltio.not_logged", { http: response.status, status: String(data.status ?? null), has_customer_id: data.customer_id != null });
    return null;
  }
  return {
    customerId: String(data.customer_id),
    salesforceId: data.salesforce_id || null,
    firstName: firstName(data.user_full_name),
    lang: String(req.headers.lang || "es").slice(0, 5),
  };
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
    data = {};
  }
  if (!response.ok) {
    throw Object.assign(new Error(`happyrobot_http_${response.status}`), { status: 502 });
  }
  return data;
}

async function issueChatToken(identity, originScreen) {
  if (config.mockHappyRobot) {
    return {
      token: `mock-token-${crypto.randomUUID()}`,
      expires_at: new Date(Date.now() + config.tokenTtl * 1000).toISOString(),
    };
  }
  return happyRobot("POST", "/chat/tokens", {
    bearer: config.apiKey,
    body: {
      workflow_id: config.workflowId,
      env: config.env,
      ttl_seconds: config.tokenTtl,
      data: {
        account_id: identity.customerId,
        salesforce_id: identity.salesforceId,
        first_name: identity.firstName,
        lang: identity.lang,
        origin_screen: originScreen,
      },
    },
  });
}

async function createSession(chatToken) {
  if (config.mockHappyRobot) return { session_id: crypto.randomUUID() };
  return happyRobot("POST", "/chat/sessions", { bearer: chatToken });
}

async function issueVoiceToken(identity, originScreen) {
  if (config.mockHappyRobot) {
    return { url: "wss://mock.livekit.invalid", token: `mock-voice-${crypto.randomUUID()}`, room_name: "mock", run_id: crypto.randomUUID() };
  }
  return happyRobot("POST", "/voice/tokens", {
    bearer: config.apiKey,
    body: {
      workflow_id: config.voiceWorkflowId,
      env: config.env,
      ttl_seconds: config.voiceTokenTtl,
      data: {
        account_id: identity.customerId,
        salesforce_id: identity.salesforceId,
        first_name: identity.firstName,
        lang: identity.lang,
        origin_screen: originScreen,
      },
    },
  });
}

function wsUrl(sessionId) {
  const wsBase = config.apiBase.replace(/^https:/, "wss:");
  return `${wsBase}/chat/sessions/${encodeURIComponent(sessionId)}/ws`;
}

// ── Endpoint ──────────────────────────────────────────────────────────────

async function handleToken(req, res) {
  const token = appToken(req);
  if (!token) return sendJson(res, 401, { error: "unauthorized" });

  const body = await readJsonBody(req);
  const originScreen = body.origin_screen == null ? null : String(body.origin_screen);
  const sessionId = body.session_id == null ? null : String(body.session_id);
  if (originScreen !== null && !ORIGIN_SCREENS.has(originScreen)) {
    return sendJson(res, 400, { error: "invalid_origin_screen" });
  }
  if (sessionId !== null && !UUID_RE.test(sessionId)) {
    return sendJson(res, 400, { error: "invalid_session_id" });
  }

  const identity = await voltioIdentity(token, req);
  if (!identity) {
    log("token.denied", { reason: "unauthorized" });
    return sendJson(res, 401, { error: "unauthorized" });
  }
  if (!config.allowedCustomerIds.has(identity.customerId)) {
    log("token.denied", { customer_id: identity.customerId, reason: "not_allowed" });
    return sendJson(res, 403, { error: "not_allowed" });
  }
  if (sessionId !== null && sessionOwners.get(sessionId) !== identity.customerId) {
    log("token.denied", { customer_id: identity.customerId, reason: "session_not_found" });
    return sendJson(res, 404, { error: "session_not_found" });
  }
  if (isRateLimited(identity.customerId, sessionId !== null)) {
    log("token.denied", { customer_id: identity.customerId, reason: "rate_limited", renewal: sessionId !== null });
    return sendJson(res, 429, { error: "rate_limited" });
  }

  const chat = await issueChatToken(identity, originScreen);
  let resolvedSessionId = sessionId;
  if (resolvedSessionId === null) {
    const session = await createSession(chat.token);
    resolvedSessionId = String(session.session_id);
    sessionOwners.set(resolvedSessionId, identity.customerId);
  }
  noteIssued(identity.customerId, sessionId !== null);
  log("token.issued", {
    customer_id: identity.customerId,
    renewal: sessionId !== null,
    mock: config.mockHappyRobot,
  });

  return sendJson(res, 200, {
    token: chat.token,
    expires_at: chat.expires_at,
    session_id: resolvedSessionId,
    ws_url: wsUrl(resolvedSessionId),
  });
}

// Token de voz: misma validación que el chat, cupo propio, sin sesiones que renovar.
async function handleVoiceToken(req, res) {
  if (!config.voiceWorkflowId && !config.mockHappyRobot) return sendJson(res, 503, { error: "voice_not_configured" });
  const token = appToken(req);
  if (!token) return sendJson(res, 401, { error: "unauthorized" });

  const body = await readJsonBody(req);
  const originScreen = body.origin_screen == null ? null : String(body.origin_screen);
  if (originScreen !== null && !ORIGIN_SCREENS.has(originScreen)) {
    return sendJson(res, 400, { error: "invalid_origin_screen" });
  }

  const identity = await voltioIdentity(token, req);
  if (!identity) {
    log("voice.denied", { reason: "unauthorized" });
    return sendJson(res, 401, { error: "unauthorized" });
  }
  if (!config.allowedCustomerIds.has(identity.customerId)) {
    log("voice.denied", { customer_id: identity.customerId, reason: "not_allowed" });
    return sendJson(res, 403, { error: "not_allowed" });
  }
  if (isRateLimited(identity.customerId, "voice")) {
    log("voice.denied", { customer_id: identity.customerId, reason: "rate_limited" });
    return sendJson(res, 429, { error: "rate_limited" });
  }

  const voice = await issueVoiceToken(identity, originScreen);
  noteIssued(identity.customerId, "voice");
  log("voice.issued", { customer_id: identity.customerId, run_id: voice.run_id ?? null, mock: config.mockHappyRobot });

  return sendJson(res, 200, {
    url: voice.url,
    token: voice.token,
    room_name: voice.room_name,
    run_id: voice.run_id,
    expires_at: new Date(Date.now() + config.voiceTokenTtl * 1000).toISOString(),
  });
}

const server = http.createServer(async (req, res) => {
  const route = `${req.method} ${req.url.split("?")[0]}`;
  try {
    if (route === "GET /healthz") {
      return sendJson(res, 200, { ok: true, env: config.env, mock: config.mockHappyRobot, voice: Boolean(config.voiceWorkflowId) });
    }
    if (route === "POST /api/v1/support-chat/token") {
      return await handleToken(req, res);
    }
    if (route === "POST /api/v1/support-chat/voice-token") {
      return await handleVoiceToken(req, res);
    }
    return sendJson(res, 404, { error: "not_found" });
  } catch (err) {
    const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
    log("error", { route, status, message: err.message });
    if (!res.headersSent) {
      sendJson(res, status, { error: status === 502 ? "upstream_unavailable" : err.message || "internal_error" });
    }
  }
});

server.listen(config.port, () => {
  const mode = config.mockHappyRobot ? "HappyRobot SIMULADO" : `HappyRobot ${config.env}`;
  console.log(`support-chat-bridge en :${config.port} · ${mode} · Voltio ${config.voltioApiBase}`);
});
