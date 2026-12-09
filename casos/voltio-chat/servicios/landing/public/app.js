"use strict";
// Chat de la landing. Dos modos, que decide el servidor (/api/config):
//  - live: el servidor crea token y sesión en HappyRobot; aquí se abre el WebSocket
//    de la sesión con ese token (scoped, caduca) y se hablan los mensajes.
//  - mock: respuestas simuladas por el propio servidor, sin HappyRobot.

(function () {
  const GREETING = "Hola, soy el asistente de Voltio. ¿En qué te puedo ayudar?";

  const els = {
    messages: document.getElementById("messages"),
    typing: document.getElementById("typing"),
    status: document.getElementById("status"),
    form: document.getElementById("composer"),
    input: document.getElementById("input"),
    send: document.getElementById("send"),
    newChat: document.getElementById("new-chat"),
  };

  let mode = null;
  let conversation = null; // { id, sessionId, token, ws, ready, streamingEl, waiting }
  let counter = 0;

  // ── Interfaz ──

  function setStatus(text, isError) {
    els.status.textContent = text;
    els.status.classList.toggle("error", Boolean(isError));
  }

  function setComposerEnabled(enabled) {
    els.input.disabled = !enabled;
    els.send.disabled = !enabled || !els.input.value.trim();
  }

  function addMessage(role, text, extraClass) {
    const li = document.createElement("li");
    li.className = `msg ${role}${extraClass ? " " + extraClass : ""}`;
    li.textContent = text;
    els.messages.appendChild(li);
    scrollToEnd();
    return li;
  }

  function scrollToEnd() {
    els.messages.scrollTop = els.messages.scrollHeight;
  }

  function showTyping(show) {
    els.typing.hidden = !show;
    if (show) scrollToEnd();
  }

  function autosize() {
    els.input.style.height = "auto";
    els.input.style.height = Math.min(els.input.scrollHeight, 160) + "px";
  }

  // ── Servidor propio ──

  async function api(path, body) {
    const res = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    });
    if (res.status === 401) {
      location.href = "/login";
      throw new Error("no_autenticado");
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `HTTP ${res.status}`);
      err.detail = data.detail;
      throw err;
    }
    return data;
  }

  // ── Conversación ──

  function closeCurrent() {
    const old = conversation;
    conversation = null;
    showTyping(false);
    if (!old) return;
    if (old.ws) {
      old.ws.onclose = null;
      try { old.ws.close(); } catch (_) { /* nada */ }
    }
    if (mode === "live" && old.sessionId && old.token) {
      api("/api/chat/close", { session_id: old.sessionId, token: old.token }).catch(() => {});
    }
  }

  async function startConversation() {
    closeCurrent();
    els.messages.replaceChildren();
    setComposerEnabled(false);
    setStatus("Conectando…");

    const conv = { id: ++counter, ready: false, streamingEl: null, waiting: false };
    conversation = conv;

    try {
      if (!mode) {
        const cfg = await api("/api/config");
        mode = cfg.mode;
        if (mode === "mock") {
          addMessage("system", "Modo simulado: las respuestas no vienen de HappyRobot.");
        }
      } else if (mode === "mock") {
        addMessage("system", "Modo simulado: las respuestas no vienen de HappyRobot.");
      }

      const started = await api("/api/chat/start", {});
      if (conversation !== conv) return;
      conv.sessionId = started.session_id;

      if (mode === "live") {
        conv.token = started.token;
        await openSocket(conv, started.ws_url);
      }
      if (conversation !== conv) return;

      conv.ready = true;
      addMessage("bot", GREETING);
      setStatus(mode === "mock" ? "Conectado (simulado)" : "Conectado");
      setComposerEnabled(true);
      els.input.focus();
    } catch (err) {
      if (conversation !== conv) return;
      console.error(err);
      setStatus("Sin conexión", true);
      addMessage("system", `No se pudo abrir la conversación. ${err.detail || err.message}`, "error");
    }
  }

  function openSocket(conv, wsUrl) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`${wsUrl}?token=${encodeURIComponent(conv.token)}`);
      conv.ws = ws;
      let opened = false;
      let ready = false;
      // HappyRobot ignora los mensajes enviados antes de su evento «connected»:
      // no se deja escribir hasta recibirlo (con un margen por si no llegara).
      const markReady = () => {
        if (ready) return;
        ready = true;
        resolve();
      };

      ws.onopen = () => {
        opened = true;
        setTimeout(markReady, 8000);
      };
      ws.onerror = () => {
        if (!opened) reject(new Error("No se pudo abrir el WebSocket de HappyRobot."));
      };
      ws.onclose = (ev) => {
        if (conversation !== conv) return;
        if (!opened) return reject(new Error(`WebSocket cerrado (${ev.code}).`));
        conv.ready = false;
        showTyping(false);
        setComposerEnabled(false);
        setStatus("Conversación cerrada", true);
        addMessage("system", "La conversación se ha cerrado. Pulsa «Nueva conversación» para empezar otra.");
      };
      ws.onmessage = (ev) => {
        let data;
        try { data = JSON.parse(ev.data); } catch (_) { return; }
        if (data.type === "connected") markReady();
        if (conversation === conv) handleEvent(conv, data);
      };
    });
  }

  function handleEvent(conv, data) {
    switch (data.type) {
      case "response-start":
        showTyping(true);
        break;
      case "response-chunk":
        if (!data.content) break;
        showTyping(false);
        if (!conv.streamingEl) conv.streamingEl = addMessage("bot", "");
        conv.streamingEl.textContent += data.content;
        scrollToEnd();
        break;
      case "response-end":
        showTyping(false);
        if (conv.streamingEl) {
          if (data.content) conv.streamingEl.textContent = data.content;
        } else if (data.content) {
          addMessage("bot", data.content);
        }
        conv.streamingEl = null;
        conv.waiting = false;
        setComposerEnabled(true);
        break;
      case "message-error":
        showTyping(false);
        conv.waiting = false;
        setComposerEnabled(true);
        addMessage("system", `No se pudo enviar el mensaje: ${data.error || "error desconocido"}.`, "error");
        break;
      case "session-closed":
        conv.ready = false;
        showTyping(false);
        setComposerEnabled(false);
        setStatus("Conversación cerrada");
        addMessage("system", "El asistente ha cerrado la conversación. Pulsa «Nueva conversación» para empezar otra.");
        break;
      case "token-refresh-required":
        api("/api/chat/token", {})
          .then(({ token }) => {
            conv.token = token;
            if (conv.ws && conv.ws.readyState === WebSocket.OPEN) {
              conv.ws.send(JSON.stringify({ type: "token-refresh", token }));
            }
          })
          .catch((err) => console.warn("No se pudo renovar el token", err));
        break;
      case "token-expired":
        setStatus("Sesión caducada", true);
        break;
      default:
        // connected, message-ack, heartbeat, token-refresh-ack…: nada que mostrar.
        break;
    }
  }

  async function sendMessage(text) {
    const conv = conversation;
    if (!conv || !conv.ready) return;
    addMessage("user", text);
    els.input.value = "";
    autosize();
    conv.waiting = true;
    setComposerEnabled(false);
    showTyping(true);

    if (mode === "mock") {
      try {
        const { content } = await api("/api/mock/message", { content: text });
        if (conversation !== conv) return;
        addMessage("bot", content);
      } catch (err) {
        if (conversation !== conv) return;
        addMessage("system", `Error en la respuesta simulada: ${err.message}`, "error");
      } finally {
        if (conversation === conv) {
          conv.waiting = false;
          showTyping(false);
          setComposerEnabled(true);
          els.input.focus();
        }
      }
      return;
    }

    if (!conv.ws || conv.ws.readyState !== WebSocket.OPEN) {
      showTyping(false);
      addMessage("system", "La conexión no está abierta. Empieza una nueva conversación.", "error");
      return;
    }
    conv.ws.send(JSON.stringify({ type: "message", id: crypto.randomUUID(), content: text }));
  }

  // ── Eventos ──

  els.form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const text = els.input.value.trim();
    if (text) sendMessage(text);
  });

  els.input.addEventListener("input", () => {
    autosize();
    els.send.disabled = els.input.disabled || !els.input.value.trim();
  });

  els.input.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
      ev.preventDefault();
      els.form.requestSubmit();
    }
  });

  els.newChat.addEventListener("click", () => startConversation());

  startConversation();
})();
