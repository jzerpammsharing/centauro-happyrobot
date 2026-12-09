// HappyRobot simulado, solo para probar el widget sin clave (MOCK_HAPPYROBOT=1).
// Imita lo que se ha visto del API de chat real (spec del chat nativo, §3):
//   POST /chat/tokens, POST /chat/sessions, GET /chat/sessions/{id}/history, POST /chat/sessions/{id}/close
//   WebSocket /mock/ws/{id}?token=…  con connected, heartbeat, message-ack, response-start/chunk/end,
//   token-refresh → token-refresh-ack, token-expired y session-closed por inactividad.
// A diferencia del real, trocea la respuesta en varios response-chunk para probar el streaming.
// Incluye un servidor WebSocket mínimo (RFC 6455, solo texto) para no tener dependencias.

"use strict";

const crypto = require("node:crypto");

const IDLE_CLOSE_MS = Number(process.env.MOCK_IDLE_CLOSE_SECONDS || 300) * 1000;
const sessions = new Map(); // id → { messages, closed, sockets:Set, idleTimer }
const tokens = new Map(); // token → expiresAt (ms)

function newToken() {
  const ttl = Math.min(Math.max(Number(process.env.TOKEN_TTL) || 600, 60), 3600);
  const token = `mock.${crypto.randomBytes(12).toString("base64url")}`;
  const expiresAt = Date.now() + ttl * 1000;
  tokens.set(token, expiresAt);
  return { token, expires_at: new Date(expiresAt).toISOString() };
}

function validToken(token) {
  const exp = tokens.get(token);
  return Boolean(exp && exp > Date.now());
}

function fail(status, message) {
  return Object.assign(new Error(message), { upstreamStatus: status });
}

async function api(method, apiPath, { bearer }) {
  await new Promise((r) => setTimeout(r, 120));
  if (method === "POST" && apiPath === "/chat/tokens") return newToken();
  if (!validToken(bearer)) throw fail(401, "Invalid token");
  if (method === "POST" && apiPath === "/chat/sessions") {
    const id = crypto.randomUUID();
    sessions.set(id, { messages: [], closed: false, sockets: new Set(), idleTimer: null, startedAt: new Date().toISOString() });
    return { session_id: id };
  }
  let m = apiPath.match(/^\/chat\/sessions\/([^/]+)\/history$/);
  if (method === "GET" && m) {
    const s = sessions.get(decodeURIComponent(m[1]));
    if (!s) throw fail(404, "Session not found");
    return { session_id: m[1], status: s.closed ? "closed" : "active", messages: s.messages };
  }
  m = apiPath.match(/^\/chat\/sessions\/([^/]+)\/close$/);
  if (method === "POST" && m) {
    const s = sessions.get(decodeURIComponent(m[1]));
    if (!s) throw fail(404, "Session not found");
    closeSession(s);
    return { ok: true };
  }
  throw fail(404, "Not found");
}

function wsUrl(port, sessionId) {
  return `ws://localhost:${port}/mock/ws/${sessionId}`;
}

function closeSession(s) {
  if (s.closed) return;
  s.closed = true;
  clearTimeout(s.idleTimer);
  for (const sock of s.sockets) {
    sock.sendJson({ type: "session-closed" });
    sock.close(1000);
  }
}

function touch(s) {
  clearTimeout(s.idleTimer);
  s.idleTimer = setTimeout(() => closeSession(s), IDLE_CLOSE_MS);
}

function replyFor(text) {
  const t = text.toLowerCase();
  if (/tarifa|precio|cu[aá]nto/.test(t)) {
    return "[Simulado] Las tarifas de Voltio dependen del vehículo y del tiempo de uso. Puedes verlas en la app, en la ficha de cada coche, antes de reservar.";
  }
  if (/aparc|zona|dej/.test(t)) {
    return "[Simulado] Puedes terminar el alquiler dentro de la zona de servicio de Madrid que aparece en el mapa de la app, en una plaza legal.";
  }
  return `[Simulado] Recibido: «${text.slice(0, 120)}». Con HappyRobot real aquí respondería el asistente de Voltio.`;
}

// ── WebSocket mínimo ──────────────────────────────────────────────────────

function encodeFrame(opcode, payload) {
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x80 | opcode, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function attach(server) {
  server.on("upgrade", (req, socket) => {
    const url = new URL(req.url, "http://localhost");
    const m = url.pathname.match(/^\/mock\/ws\/([0-9a-f-]{36})$/);
    const s = m && sessions.get(m[1]);
    const token = url.searchParams.get("token") || "";
    if (!s || s.closed || !validToken(token) || !req.headers["sec-websocket-key"]) {
      socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
      return;
    }
    const accept = crypto
      .createHash("sha1")
      .update(req.headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")
      .digest("base64");
    socket.write(
      "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n" +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );

    let currentToken = token;
    let buffer = Buffer.alloc(0);
    let open = true;
    const sock = {
      sendJson(obj) {
        if (open) socket.write(encodeFrame(1, Buffer.from(JSON.stringify(obj))));
      },
      close(code) {
        if (!open) return;
        const p = Buffer.alloc(2);
        p.writeUInt16BE(code || 1000);
        socket.write(encodeFrame(8, p));
        open = false;
        socket.end();
      },
    };
    sock.destroy = () => socket.destroy();
    s.sockets.add(sock);
    const cleanup = () => {
      open = false;
      s.sockets.delete(sock);
      clearInterval(heartbeat);
      clearInterval(expiryCheck);
    };
    socket.on("close", cleanup);
    socket.on("error", cleanup);

    const heartbeat = setInterval(() => sock.sendJson({ type: "heartbeat" }), 15_000);
    // Como el real: si el token caduca y no llega token-refresh, avisa y corta.
    const expiryCheck = setInterval(() => {
      if (!validToken(currentToken)) {
        console.log(`[simulado] token-expired ${m[1].slice(0, 8)}`);
        sock.sendJson({ type: "token-expired" });
        sock.close(4001);
      }
    }, 2_000);
    setTimeout(() => sock.sendJson({ type: "connected", session_id: m[1] }), 300);
    console.log(`[simulado] socket abierto ${m[1].slice(0, 8)}`);
    touch(s);

    function onText(text) {
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        return;
      }
      if (data.type === "token-refresh" && validToken(data.token)) {
        currentToken = data.token;
        sock.sendJson({ type: "token-refresh-ack" });
        console.log(`[simulado] token-refresh ${m[1].slice(0, 8)}`);
        return;
      }
      if (data.type === "message" && typeof data.content === "string") {
        touch(s);
        s.messages.push({ id: data.id || crypto.randomUUID(), role: "user", content: data.content, timestamp: new Date().toISOString() });
        sock.sendJson({ type: "message-ack", id: data.id });
        const reply = replyFor(data.content);
        const delay = /lent[oa]/i.test(data.content) ? 17_000 : 1_200;
        setTimeout(() => {
          if (s.closed) return;
          // La respuesta se guarda aunque no haya socket (el visitante cambió de página): la recupera el historial.
          s.messages.push({ id: crypto.randomUUID(), role: "assistant", content: reply, timestamp: new Date().toISOString() });
          for (const target of s.sockets) target.sendJson({ type: "response-start" });
          const words = reply.split(/(?<= )/);
          let i = 0;
          const tick = setInterval(() => {
            if (i < words.length) {
              const piece = words.slice(i, i + 3).join("");
              i += 3;
              for (const target of s.sockets) target.sendJson({ type: "response-chunk", content: piece });
            } else {
              clearInterval(tick);
              for (const target of s.sockets) target.sendJson({ type: "response-end", content: reply });
            }
          }, 60);
        }, delay);
      }
    }

    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 2) {
        const opcode = buffer[0] & 0x0f;
        const masked = (buffer[1] & 0x80) !== 0;
        let len = buffer[1] & 0x7f;
        let offset = 2;
        if (len === 126) {
          if (buffer.length < 4) return;
          len = buffer.readUInt16BE(2);
          offset = 4;
        } else if (len === 127) {
          if (buffer.length < 10) return;
          len = Number(buffer.readBigUInt64BE(2));
          offset = 10;
        }
        const maskLen = masked ? 4 : 0;
        if (buffer.length < offset + maskLen + len) return;
        const mask = masked ? buffer.subarray(offset, offset + 4) : null;
        const payload = Buffer.from(buffer.subarray(offset + maskLen, offset + maskLen + len));
        if (mask) for (let k = 0; k < payload.length; k++) payload[k] ^= mask[k % 4];
        buffer = buffer.subarray(offset + maskLen + len);
        if (opcode === 1) onText(payload.toString("utf8"));
        else if (opcode === 8) sock.close(1000);
        else if (opcode === 9) socket.write(encodeFrame(10, payload));
      }
    });
  });
}

// Corta todos los sockets sin cierre limpio (como una caída de red), para probar la reconexión.
function dropAll() {
  let n = 0;
  for (const s of sessions.values()) for (const sock of s.sockets) (sock.destroy(), n++);
  return n;
}

module.exports = { api, wsUrl, attach, dropAll };
