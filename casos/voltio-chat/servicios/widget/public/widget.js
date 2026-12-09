/*!
 * Widget de chat de Voltio · v0.1.0
 * Se integra con una sola etiqueta:
 *   <script async src="<URL_DEL_WIDGET>/widget.js"></script>
 * Atributos opcionales (data-…): color, color-acento, logo, posicion, privacidad, saludo, titulo, z-index.
 * API: window.VoltioChat.open() · .close() · .toggle() · .end()   Evento: «voltio-chat:ready» en window.
 * Sin dependencias. Shadow DOM: no hereda el CSS de la web ni lo altera.
 */
(function () {
  "use strict";

  // ── No cargar dos veces ──
  if (window.__voltioChatWidget) return;
  window.__voltioChatWidget = true;

  var VERSION = "0.2.0";
  var VOZ_DISPONIBLE = "__VOZ_DISPONIBLE__";
  var STORAGE_KEY = "voltio-chat:v1";
  var MAX_LEN = 1000;
  var SLOW_MS = 15000;
  var GIVE_UP_MS = 90000;
  var RETRY_DELAYS = [1000, 2000, 4000, 8000];
  var CONNECT_TIMEOUT_MS = 8000;

  // ── Configuración desde la etiqueta ──
  var script =
    document.currentScript ||
    (function () {
      var all = document.querySelectorAll('script[src*="widget.js"]');
      return all[all.length - 1] || null;
    })();
  var ds = (script && script.dataset) || {};
  var apiBase = (ds.api || (script && script.src ? new URL(script.src, location.href).origin : "")).replace(/\/+$/, "");

  function safeColor(value, fallback) {
    return value && window.CSS && CSS.supports && CSS.supports("color", value) ? value : fallback;
  }
  function safeUrl(value) {
    if (!value) return "";
    try {
      var u = new URL(value, location.href);
      return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
    } catch (_) {
      return "";
    }
  }

  var cfg = {
    color: safeColor(ds.color, "#003893"),
    accent: safeColor(ds.colorAcento, "#00A5D1"),
    logo: safeUrl(ds.logo),
    left: (ds.posicion || "").toLowerCase() === "izquierda",
    privacy: safeUrl(ds.privacidad),
    title: (ds.titulo || "Voltio Chat").slice(0, 60),
    greeting: (ds.saludo || "¡Hola! Soy Vera, la asistente de Voltio. ¿En qué puedo ayudarte?").slice(0, 300),
    zIndex: /^\d{1,10}$/.test(ds.zIndex || "") ? ds.zIndex : "2147483000",
    // Voz con Vera: el servidor sustituye la marca al servir el fichero (true si tiene flujo de voz).
    // La web puede quitarla con data-voz="no".
    voz: VOZ_DISPONIBLE === true && (ds.voz || "").toLowerCase() !== "no",
  };

  // ── Utilidades ──
  function readStore() {
    try {
      return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null") || {};
    } catch (_) {
      return {};
    }
  }
  function writeStore(patch) {
    try {
      var next = readStore();
      for (var k in patch) {
        if (patch[k] === null) delete next[k];
        else next[k] = patch[k];
      }
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (_) {
      /* almacenamiento bloqueado: el chat funciona, pero no sobrevive al cambio de página */
    }
  }

  function textOn(bg) {
    // Blanco o casi negro según la luminosidad del color de marca (contraste legible siempre).
    var probe = document.createElement("span");
    probe.style.color = bg;
    probe.style.display = "none";
    document.body.appendChild(probe);
    var rgb = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g) || [0, 0, 0];
    probe.remove();
    var lum = [0, 1, 2]
      .map(function (i) {
        var c = Number(rgb[i]) / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      })
      .reduce(function (acc, c, i) {
        return acc + c * [0.2126, 0.7152, 0.0722][i];
      }, 0);
    return lum > 0.4 ? "#0b1530" : "#ffffff";
  }

  function api(path, body, opts) {
    return fetch(apiBase + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
      credentials: "omit",
      keepalive: Boolean(opts && opts.keepalive),
    }).then(function (res) {
      return res
        .json()
        .catch(function () {
          return {};
        })
        .then(function (data) {
          if (!res.ok) {
            var err = new Error(data.error || "HTTP " + res.status);
            err.status = res.status;
            throw err;
          }
          return data;
        });
    });
  }

  // ── Estilos (dentro del Shadow DOM) ──
  var CSS_TEXT = [
    ":host{all:initial}",
    "*{box-sizing:border-box}",
    ".root{--vc-brand:" + cfg.color + ";--vc-on-brand:#fff;--vc-accent:" + cfg.accent + ";",
    "--vc-bg:#ffffff;--vc-soft:#eaf6fc;--vc-text:#0b1530;--vc-muted:#4f5b73;--vc-line:#d9e1ec;--vc-error:#b3261e;",
    "font:15px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:var(--vc-text);",
    "-webkit-font-smoothing:antialiased}",
    "button,textarea{font:inherit;color:inherit}",
    ".sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;margin:-1px}",
    ":focus-visible{outline:3px solid var(--vc-accent);outline-offset:2px}",
    // Botón flotante
    ".launcher{position:fixed;bottom:20px;" + (cfg.left ? "left" : "right") + ":20px;width:60px;height:60px;border-radius:50%;",
    "border:0;background:var(--vc-brand);color:var(--vc-on-brand);cursor:pointer;display:grid;place-items:center;",
    "box-shadow:0 6px 20px rgba(0,30,80,.28);transition:transform .15s ease}",
    ".launcher:hover{transform:scale(1.05)}",
    ".launcher svg{width:28px;height:28px;display:block}",
    ".icon[hidden],.ic-open[hidden],.ic-close[hidden]{display:none}",
    ".badge{position:absolute;top:4px;right:4px;width:14px;height:14px;border-radius:50%;background:var(--vc-accent);border:2px solid #fff}",
    // Panel
    ".panel{position:fixed;bottom:92px;" + (cfg.left ? "left" : "right") + ":20px;width:380px;height:min(620px,calc(100vh - 116px));",
    "background:var(--vc-bg);border-radius:16px;box-shadow:0 12px 40px rgba(0,30,80,.25);display:flex;flex-direction:column;overflow:hidden}",
    ".panel[hidden]{display:none}",
    "header{background:var(--vc-brand);color:var(--vc-on-brand);padding:12px 8px 12px 14px;display:flex;align-items:center;gap:10px}",
    ".logo{width:36px;height:36px;border-radius:50%;background:#fff;display:grid;place-items:center;flex:none;overflow:hidden}",
    ".logo img{width:100%;height:100%;object-fit:contain}",
    ".logo svg{width:22px;height:22px}",
    ".who{flex:1;min-width:0}",
    ".who h2{margin:0;font-size:16px;font-weight:650;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".who p{margin:2px 0 0;font-size:12.5px;opacity:.85}",
    ".icon{width:40px;height:40px;border:0;background:transparent;color:inherit;border-radius:10px;cursor:pointer;display:grid;place-items:center;flex:none}",
    ".icon:hover{background:rgba(255,255,255,.14)}",
    ".icon svg{width:20px;height:20px}",
    ".notice{margin:0;padding:8px 14px;font-size:12.5px;color:var(--vc-muted);background:var(--vc-soft);border-bottom:1px solid var(--vc-line)}",
    ".notice a{color:var(--vc-brand)}",
    ".confirm{padding:10px 14px;background:#fff6e0;border-bottom:1px solid #e9c46a;font-size:14px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}",
    ".confirm[hidden]{display:none}",
    ".confirm span{flex:1 1 100%}",
    ".btn{border:0;border-radius:999px;padding:8px 14px;cursor:pointer;font-weight:600;font-size:14px}",
    ".btn.primary{background:var(--vc-brand);color:var(--vc-on-brand)}",
    ".btn.ghost{background:transparent;color:var(--vc-brand);box-shadow:inset 0 0 0 1.5px var(--vc-brand)}",
    // Mensajes
    ".messages{flex:1;overflow-y:auto;background:#f2f3f7;padding:14px;display:flex;flex-direction:column;gap:8px;overscroll-behavior:contain;list-style:none;margin:0}",
    ".msg{max-width:85%;padding:9px 12px;border-radius:14px;white-space:pre-wrap;overflow-wrap:anywhere}",
    ".msg.bot{align-self:flex-start;background:#fff;box-shadow:inset 0 0 0 1px #71c4e5;border-bottom-left-radius:4px}",
    ".msg.user{align-self:flex-end;background:var(--vc-brand);color:var(--vc-on-brand);border-bottom-right-radius:4px}",
    ".msg.system{align-self:center;max-width:95%;background:transparent;color:var(--vc-muted);font-size:13px;text-align:center;padding:4px}",
    ".msg.error{color:var(--vc-error)}",
    ".msg a{color:inherit;text-decoration:underline}",
    ".typing{align-self:flex-start;background:#fff;border-radius:14px;padding:12px 14px;display:flex;gap:4px}",
    ".typing i{width:7px;height:7px;border-radius:50%;background:var(--vc-muted);animation:vc-dot 1.2s infinite ease-in-out}",
    ".typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}",
    "@keyframes vc-dot{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}",
    ".status{min-height:0;padding:0 14px;font-size:12.5px;color:var(--vc-muted);text-align:center}",
    ".status:not(:empty){padding:4px 14px}",
    ".actions{display:flex;justify-content:center;padding:6px 14px 10px}",
    ".actions[hidden]{display:none}",
    // Caja de texto
    "form{display:flex;gap:8px;align-items:flex-end;padding:10px;border-top:1px solid var(--vc-line)}",
    "form[hidden]{display:none}",
    "textarea{flex:1;resize:none;border:1px solid var(--vc-line);border-radius:12px;padding:9px 12px;font-size:16px;line-height:1.35;max-height:120px;background:#fff;color:var(--vc-text)}",
    "textarea:focus{outline:2px solid var(--vc-accent);outline-offset:0;border-color:transparent}",
    "textarea:disabled{background:#f3f5f8}",
    ".send{width:42px;height:42px;border-radius:50%;border:0;background:var(--vc-brand);color:var(--vc-on-brand);cursor:pointer;display:grid;place-items:center;flex:none}",
    ".send:disabled{opacity:.4;cursor:default}",
    ".send svg{width:20px;height:20px}",
    // Móvil: pantalla completa
    ".cuerpo{position:relative;flex:1;min-height:0;display:flex;flex-direction:column}",
    ".chatview{flex:1;min-height:0;display:flex;flex-direction:column}",
    ".voz[hidden],.voz [hidden],.intro [hidden]{display:none}",
    // Tarjeta de entrada (como la del chat de la app): Vera, «Hablar con Vera» y temas
    ".intro{align-self:stretch;list-style:none;display:flex;flex-direction:column;gap:8px}",
    ".intro.tarjeta{background:#fff;border-radius:12px;padding:14px;align-items:center;text-align:center}",
    ".intro img{width:96px;height:96px;display:block}",
    ".intro h3{margin:0;color:var(--vc-brand);font-size:18px;font-weight:600}",
    ".intro p{margin:0;color:#787b8b;font-size:14px}",
    ".intro .btn.hablar{display:inline-flex;align-items:center;gap:6px;padding:8px 16px}",
    ".intro .btn.hablar svg{width:18px;height:18px}",
    ".intro .temas-titulo{align-self:stretch;text-align:left;font-size:13px}",
    ".temas{display:flex;flex-wrap:wrap;gap:8px;align-self:stretch}",
    ".tema{border:1.5px solid #71c4e5;background:#fff;color:var(--vc-brand);border-radius:999px;padding:7px 12px;font-size:14px;cursor:pointer}",
    ".tema:hover{background:var(--vc-soft)}",
    // Llamada con Vera: encima del chat, como el panel de voz de la app
    ".voz{position:absolute;inset:0;z-index:2;background:#fff;display:flex;flex-direction:column;align-items:center;padding:16px;overflow-y:auto;animation:vc-sube .22s ease-out}",
    "@keyframes vc-sube{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}",
    ".voz h3{margin:0;color:var(--vc-brand);font-size:17px;font-weight:600}",
    ".voz-aviso{margin:4px 0 0;font-size:12.5px;color:#787b8b;text-align:center}",
    ".hueco{flex:1;min-height:12px}",
    ".halo{position:relative;width:min(264px,70vw);aspect-ratio:1;border-radius:50%;background:#eaf6fc;flex:none}",
    ".halo img,.halo canvas{position:absolute;inset:4.5%;width:91%;height:91%;display:block}",
    ".pill{margin:18px 0 0;background:#eaf6fc;color:var(--vc-brand);border-radius:999px;padding:6px 14px;font-weight:600;font-size:14px}",
    ".pill.error{color:#e01010}",
    ".voz-error{margin-top:14px;background:#f2f3f7;border-radius:12px;padding:12px;display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center}",
    ".voz-error p{margin:0;color:#e01010;font-size:14px}",
    ".voz-error div{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}",
    ".voz-botones{display:flex;gap:8px;width:100%}",
    ".voz-botones .btn{flex:1;padding:12px 14px}",
    ".btn.colgar{background:#e01010;color:#fff}",
    ".btn:disabled{opacity:.45;cursor:default}",
    "@media (max-width:480px){.panel{inset:0;width:auto;height:100%;bottom:0;border-radius:0;padding-bottom:env(safe-area-inset-bottom)}",
    ".root.open .launcher{display:none}}",
    "@media (prefers-reduced-motion:reduce){.launcher,.typing i{transition:none;animation:none}}",
  ].join("");

  var ICONS = {
    chat:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    minimize:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    mic:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z"/></svg>',
    end:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
    send:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6l.1 6.5L15 12l-11.5 1.9z"/></svg>',
    mark:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h3.4L12 15.6 16.6 5H20l-6.6 14h-2.8z" fill="#003893"/><circle cx="18.5" cy="17.5" r="2" fill="#00A5D1"/></svg>',
  };

  function start() {
    // ── DOM ──
    var host = document.createElement("div");
    host.id = "voltio-chat-widget";
    host.setAttribute("data-version", VERSION);
    host.style.cssText = "position:fixed;z-index:" + cfg.zIndex + ";top:0;left:0;width:0;height:0;";
    var shadow = host.attachShadow({ mode: "open" });

    if (shadow.adoptedStyleSheets !== undefined && window.CSSStyleSheet && CSSStyleSheet.prototype.replaceSync) {
      // Hoja construida: no la bloquea un CSP de la web sin 'unsafe-inline' en style-src.
      var sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS_TEXT);
      shadow.adoptedStyleSheets = [sheet];
    } else {
      var style = document.createElement("style");
      style.textContent = CSS_TEXT;
      shadow.appendChild(style);
    }

    var root = document.createElement("div");
    root.className = "root";
    root.style.setProperty("--vc-on-brand", textOn(cfg.color));
    root.innerHTML =
      '<button class="launcher" type="button" aria-expanded="false" aria-controls="vc-panel"><span class="ic-open">' +
      ICONS.chat +
      '</span><span class="ic-close" hidden>' +
      ICONS.close +
      "</span>" +
      '<span class="sr">Abrir el chat con el asistente de Voltio</span><span class="badge" hidden></span></button>' +
      '<section class="panel" id="vc-panel" role="dialog" aria-modal="false" aria-labelledby="vc-title" hidden lang="es">' +
      "<header>" +
      '<div class="logo"></div>' +
      '<div class="who"><h2 id="vc-title"></h2><p>Asistente virtual · responde una IA</p></div>' +
      '<button class="icon llamada" type="button" title="Hablar con Vera por voz" hidden><span class="sr">Hablar con Vera por voz</span>' +
      ICONS.mic +
      "</button>" +
      '<button class="icon end" type="button" title="Terminar la conversación"><span class="sr">Terminar la conversación</span>' +
      ICONS.end +
      "</button>" +
      '<button class="icon min" type="button" title="Minimizar el chat"><span class="sr">Minimizar el chat</span>' +
      ICONS.minimize +
      "</button>" +
      "</header>" +
      '<div class="cuerpo">' +
      '<p class="notice">Te atiende un asistente virtual con inteligencia artificial. No compartas contraseñas ni datos bancarios.<span class="privacy"></span></p>' +
      '<div class="confirm" role="alertdialog" aria-labelledby="vc-confirm-text" hidden><span id="vc-confirm-text">¿Terminar la conversación? El asistente ya no podrá seguir con ella.</span>' +
      '<button class="btn primary yes" type="button">Terminar</button><button class="btn ghost no" type="button">Seguir hablando</button></div>' +
      '<div class="chatview">' +
      '<ol class="messages" aria-label="Conversación"></ol>' +
      '<div class="status" role="status" aria-live="polite"></div>' +
      '<div class="actions" hidden><button class="btn primary restart" type="button">Nueva conversación</button></div>' +
      '<form novalidate><label class="sr" for="vc-input">Escribe tu mensaje</label>' +
      '<textarea id="vc-input" rows="1" maxlength="' +
      MAX_LEN +
      '" placeholder="Escribe tu pregunta…" enterkeyhint="send" autocomplete="off"></textarea>' +
      '<button class="send" type="submit" disabled><span class="sr">Enviar</span>' +
      ICONS.send +
      "</button></form>" +
      "</div>" +
      '<div class="voz" hidden role="region" aria-labelledby="vc-voz-titulo">' +
      '<h3 id="vc-voz-titulo">Vera · Voltio</h3>' +
      '<p class="voz-aviso">Estás hablando con un asistente de IA.</p>' +
      '<div class="hueco"></div>' +
      '<div class="halo"><img class="vera-foto" alt="Vera, la asistente de Voltio"></div>' +
      '<p class="pill" role="status" aria-live="polite">Conectando…</p>' +
      '<div class="voz-error" hidden><p></p><div>' +
      '<button class="btn primary reintentar" type="button">Reintentar</button>' +
      '<button class="btn ghost volver" type="button">Volver al chat</button></div></div>' +
      '<div class="hueco"></div>' +
      '<div class="voz-botones">' +
      '<button class="btn ghost silenciar" type="button" aria-pressed="false">Silenciar</button>' +
      '<button class="btn colgar" type="button">Colgar</button>' +
      "</div></div>" +
      "</div>" +
      '<div class="sr" aria-live="polite" id="vc-announce"></div>' +
      "</section>";
    shadow.appendChild(root);
    document.body.appendChild(host);

    var $ = function (sel) {
      return root.querySelector(sel);
    };
    var el = {
      launcher: $(".launcher"),
      badge: $(".badge"),
      panel: $(".panel"),
      title: $("#vc-title"),
      logo: $(".logo"),
      privacy: $(".privacy"),
      end: $(".end"),
      llamada: $(".llamada"),
      voz: $(".voz"),
      halo: $(".halo"),
      veraFoto: $(".vera-foto"),
      pill: $(".pill"),
      vozError: $(".voz-error"),
      reintentar: $(".reintentar"),
      volver: $(".volver"),
      vozBotones: $(".voz-botones"),
      silenciar: $(".silenciar"),
      colgar: $(".colgar"),
      min: $(".min"),
      confirm: $(".confirm"),
      yes: $(".yes"),
      no: $(".no"),
      list: $(".messages"),
      status: $(".status"),
      actions: $(".actions"),
      restart: $(".restart"),
      form: $("form"),
      input: $("textarea"),
      send: $(".send"),
      announce: $("#vc-announce"),
    };

    el.title.textContent = cfg.title;
    if (cfg.logo) {
      var img = document.createElement("img");
      img.src = cfg.logo;
      img.alt = "";
      img.referrerPolicy = "no-referrer";
      el.logo.appendChild(img);
    } else {
      el.logo.innerHTML = ICONS.mark;
    }
    if (cfg.privacy) {
      var a = document.createElement("a");
      a.href = cfg.privacy;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "Privacidad";
      el.privacy.append(" ", a, ".");
    }

    // ── Estado ──
    var st = {
      phase: "idle", // idle · starting · connecting · ready · reconnecting · closed · error
      sid: null,
      key: null,
      token: null,
      expiresAt: 0,
      wsUrl: null,
      ws: null,
      epoch: 0, // sube al terminar o reiniciar: invalida temporizadores de la conversación anterior
      sockGen: 0, // sube con cada socket: invalida los eventos de sockets viejos
      slowShown: false,
      retries: 0,
      queue: [],
      waiting: false,
      slowTimer: null,
      giveUpTimer: null,
      refreshTimer: null,
      streamEl: null,
      streamText: "",
      rendered: false,
    };

    // ── Pintar ──
    function scrollEnd() {
      el.list.scrollTop = el.list.scrollHeight;
    }

    function renderRich(node, text) {
      // Texto seguro: enlaces http(s) y **negrita**; nada de HTML del modelo.
      node.textContent = "";
      var re = /(\*\*[^*\n]+\*\*)|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?¿¡"'»])/g;
      var last = 0;
      var m;
      while ((m = re.exec(text))) {
        if (m.index > last) node.append(text.slice(last, m.index));
        if (m[1]) {
          var b = document.createElement("strong");
          b.textContent = m[1].slice(2, -2);
          node.append(b);
        } else {
          var link = document.createElement("a");
          link.href = m[2];
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = m[2];
          node.append(link);
        }
        last = re.lastIndex;
      }
      if (last < text.length) node.append(text.slice(last));
    }

    function addMessage(role, text, extra) {
      var li = document.createElement("li");
      li.className = "msg " + role + (extra ? " " + extra : "");
      if (role === "bot" || role === "user") {
        var who = document.createElement("span");
        who.className = "sr";
        who.textContent = role === "bot" ? "Vera: " : "Tú: ";
        li.appendChild(who);
        var body = document.createElement("span");
        if (role === "bot") renderRich(body, text);
        else body.textContent = text;
        li.appendChild(body);
      } else {
        li.textContent = text;
      }
      hideTyping();
      el.list.appendChild(li);
      scrollEnd();
      if (role === "user") refreshMic();
      return li;
    }

    // ── Entrada: con voz, la tarjeta de Vera sustituye al saludo hasta el primer mensaje (como en la app) ──
    var TEMAS = ["No puedo abrir el coche", "Finalizar mi viaje", "Tarifas", "Hablar con alguien"];
    function temas() {
      var box = document.createElement("div");
      box.className = "temas";
      TEMAS.forEach(function (t) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "tema";
        b.textContent = t;
        b.addEventListener("click", function () {
          if (canSend()) sendMessage(t);
        });
        box.appendChild(b);
      });
      return box;
    }
    function showIntro(hayMensajes) {
      if (hayMensajes) {
        addMessage("bot", cfg.greeting);
        return;
      }
      var li = document.createElement("li");
      if (cfg.voz) {
        li.className = "intro tarjeta";
        var img = document.createElement("img");
        img.src = apiBase + "/vera.png";
        img.alt = "";
        var h = document.createElement("h3");
        h.textContent = "Hola, soy Vera";
        var p = document.createElement("p");
        p.textContent = "Soy la asistente de Voltio. Escríbeme o, si lo prefieres, hablamos.";
        var b = document.createElement("button");
        b.type = "button";
        b.className = "btn primary hablar";
        b.innerHTML = ICONS.mic + "<span>Hablar por voz</span>";
        b.addEventListener("click", hablarConVera);
        var t = document.createElement("p");
        t.className = "temas-titulo";
        t.textContent = "O elige un tema";
        li.append(img, h, p, b, t, temas());
        el.list.appendChild(li);
      } else {
        addMessage("bot", cfg.greeting);
        li.className = "intro";
        li.appendChild(temas());
        el.list.appendChild(li);
      }
      scrollEnd();
    }
    // Al primer mensaje la tarjeta (o los temas) se va y queda el saludo arriba.
    function quitarIntro() {
      var intro = el.list.querySelector(".intro");
      if (!intro) return;
      var habiaSaludo = !!el.list.querySelector(".msg.bot");
      intro.remove();
      if (!habiaSaludo) el.list.insertBefore(addMessage("bot", cfg.greeting), el.list.firstChild);
    }

    var typingEl = null;
    function showTyping() {
      if (typingEl) return;
      typingEl = document.createElement("li");
      typingEl.className = "typing";
      typingEl.setAttribute("aria-label", "Vera está escribiendo");
      typingEl.innerHTML = "<i></i><i></i><i></i>";
      el.list.appendChild(typingEl);
      scrollEnd();
    }
    function hideTyping() {
      if (typingEl) typingEl.remove();
      typingEl = null;
    }

    function setStatus(text) {
      el.status.textContent = text || "";
    }
    function announce(text) {
      el.announce.textContent = "";
      setTimeout(function () {
        el.announce.textContent = text;
      }, 50);
    }

    function canType() {
      return st.phase !== "closed" && st.phase !== "error";
    }
    function canSend() {
      return canType() && !st.waiting;
    }
    function refreshComposer() {
      var closed = st.phase === "closed" || st.phase === "error";
      el.form.hidden = closed;
      el.actions.hidden = !closed;
      el.restart.textContent = st.phase === "error" ? "Reintentar" : "Nueva conversación";
      el.input.disabled = !canType();
      el.send.disabled = !canSend() || !el.input.value.trim();
      el.end.hidden = !st.sid || closed || !el.voz.hidden;
      refreshMic();
    }

    function setPhase(phase) {
      st.phase = phase;
      if (phase === "connecting" || phase === "starting") setStatus("Conectando con Voltio…");
      else if (phase === "reconnecting") setStatus("Reconectando…");
      else if (phase === "ready") setStatus(st.slowShown ? "Está tardando un poco más de lo normal…" : "");
      refreshComposer();
    }

    function autosize() {
      el.input.style.height = "auto";
      el.input.style.height = Math.min(el.input.scrollHeight, 120) + "px";
    }

    // ── Abrir y cerrar el panel ──
    function openPanel(focus) {
      el.panel.hidden = false;
      root.classList.add("open");
      el.launcher.setAttribute("aria-expanded", "true");
      el.launcher.querySelector(".sr").textContent = "Cerrar el chat con el asistente de Voltio";
      $(".ic-open").hidden = true;
      $(".ic-close").hidden = false;
      el.badge.hidden = true;
      writeStore({ open: true });
      if (!st.rendered) firstRender();
      if (focus !== false && !el.input.disabled) el.input.focus();
      else if (focus !== false) el.panel.focus();
    }

    function closePanel(returnFocus) {
      if (!el.voz.hidden) cerrarVoz();
      el.panel.hidden = true;
      root.classList.remove("open");
      el.launcher.setAttribute("aria-expanded", "false");
      el.launcher.querySelector(".sr").textContent = "Abrir el chat con el asistente de Voltio";
      $(".ic-open").hidden = false;
      $(".ic-close").hidden = true;
      writeStore({ open: false });
      if (returnFocus !== false) el.launcher.focus();
    }

    function firstRender() {
      st.rendered = true;
      var saved = readStore();
      if (saved.sid && saved.key) {
        st.sid = saved.sid;
        st.key = saved.key;
        resume();
      } else {
        showIntro(false);
        setPhase("idle");
      }
    }

    // ── Conversación ──
    function resetConversation() {
      st.epoch++;
      st.sockGen++;
      clearTimers();
      if (st.ws) {
        try {
          st.ws.close(1000);
        } catch (_) {}
      }
      st.ws = null;
      st.sid = st.key = st.token = st.wsUrl = null;
      st.queue = [];
      st.waiting = false;
      st.retries = 0;
      writeStore({ sid: null, key: null });
      el.list.textContent = "";
      setStatus("");
      showIntro(false);
      setPhase("idle");
      el.input.focus();
    }

    function clearTimers() {
      clearTimeout(st.slowTimer);
      clearTimeout(st.giveUpTimer);
      clearTimeout(st.refreshTimer);
    }

    function startSession() {
      setPhase("starting");
      var ep = st.epoch;
      return api("/v1/chat/iniciar", {}).then(function (data) {
        if (ep !== st.epoch) return;
        st.sid = data.session_id;
        st.key = data.session_key;
        writeStore({ sid: st.sid, key: st.key });
        useToken(data);
        return connect(false);
      });
    }

    function useToken(data) {
      st.token = data.token;
      st.expiresAt = Date.parse(data.expires_at) || Date.now() + 300000;
      if (data.ws_url) st.wsUrl = data.ws_url;
      scheduleRefresh();
    }

    function renewToken() {
      return api("/v1/chat/renovar", { session_id: st.sid, session_key: st.key }).then(function (data) {
        useToken(data);
        return data;
      });
    }

    function scheduleRefresh() {
      // HappyRobot no avisa antes de caducar: se renueva 60 s antes y se manda por el socket abierto.
      clearTimeout(st.refreshTimer);
      var wait = Math.max(st.expiresAt - Date.now() - 60000, 5000);
      var ep = st.epoch;
      st.refreshTimer = setTimeout(function () {
        if (ep !== st.epoch || !st.sid) return;
        renewToken()
          .then(function () {
            if (st.ws && st.ws.readyState === 1) st.ws.send(JSON.stringify({ type: "token-refresh", token: st.token }));
          })
          .catch(handleSessionError);
      }, wait);
    }

    function connect(isRetry) {
      setPhase(isRetry ? "reconnecting" : "connecting");
      var gen = ++st.sockGen;
      return new Promise(function (resolve, reject) {
        var ws;
        try {
          ws = new WebSocket(st.wsUrl + "?token=" + encodeURIComponent(st.token));
        } catch (err) {
          reject(err);
          return;
        }
        st.ws = ws;
        var ready = false;
        // HappyRobot descarta lo que llega antes de «connected»: no se envía nada hasta entonces.
        var timer = setTimeout(function () {
          if (!ready) {
            try {
              ws.close();
            } catch (_) {}
          }
        }, CONNECT_TIMEOUT_MS);

        ws.onmessage = function (ev) {
          if (gen !== st.sockGen) return;
          var data;
          try {
            data = JSON.parse(ev.data);
          } catch (_) {
            return;
          }
          if (data.type === "connected" && !ready) {
            ready = true;
            clearTimeout(timer);
            var wasRetry = st.retries > 0 || isRetry;
            st.retries = 0;
            setPhase("ready");
            if (wasRetry && st.waiting) syncHistory(); // la respuesta pudo llegar durante el corte
            flushQueue();
            resolve();
            return;
          }
          onEvent(data);
        };
        ws.onclose = function (ev) {
          clearTimeout(timer);
          if (gen !== st.sockGen) return;
          st.ws = null;
          if (st.phase === "closed") return;
          if (!ready) reject(new Error("ws_closed_" + ev.code));
          scheduleReconnect();
        };
      });
    }

    function scheduleReconnect() {
      if (st.phase === "closed" || st.phase === "error") return;
      if (st.retries >= RETRY_DELAYS.length) {
        fail("Se ha perdido la conexión con el chat.");
        return;
      }
      var delay = RETRY_DELAYS[st.retries++];
      setPhase("reconnecting");
      var ep = st.epoch;
      setTimeout(function () {
        if (ep !== st.epoch) return;
        renewToken()
          .then(function () {
            return connect(true);
          })
          .catch(function (err) {
            if (ep !== st.epoch) return;
            if (err && (err.status === 410 || err.status === 400)) return handleSessionError(err);
            // connect ya programa el siguiente intento al cerrarse; si falló la renovación, se programa aquí.
            if (!err || !/^ws_closed/.test(err.message)) scheduleReconnect();
          });
      }, delay);
    }

    function handleSessionError(err) {
      if (err && (err.status === 410 || err.status === 400)) {
        endLocally("La conversación anterior ha terminado. Puedes empezar otra cuando quieras.");
      }
    }

    function fail(text) {
      st.epoch++;
      st.sockGen++;
      if (st.ws) {
        try {
          st.ws.close(1000);
        } catch (_) {}
      }
      st.ws = null;
      st.slowShown = false;
      clearTimers();
      st.waiting = false;
      hideTyping();
      setStatus("");
      addMessage("system", text + " Comprueba tu conexión y pulsa «Reintentar».", "error");
      setPhase("error");
      announce(text);
    }

    function endLocally(text) {
      st.epoch++;
      st.sockGen++;
      st.slowShown = false;
      clearTimers();
      if (st.ws) {
        try {
          st.ws.close(1000);
        } catch (_) {}
      }
      st.ws = null;
      st.waiting = false;
      st.queue = [];
      hideTyping();
      setStatus("");
      writeStore({ sid: null, key: null });
      st.sid = st.key = null;
      addMessage("system", text);
      setPhase("closed");
      announce(text);
    }

    function onEvent(data) {
      switch (data.type) {
        case "response-start":
          showTyping();
          break;
        case "response-chunk":
          if (!data.content) break;
          hideTyping();
          if (!st.streamEl) {
            st.streamText = "";
            st.streamEl = addMessage("bot", "");
          }
          st.streamText += data.content;
          renderRich(st.streamEl.lastChild, st.streamText);
          scrollEnd();
          break;
        case "response-end":
          var text = data.content || st.streamText;
          if (isDuplicate(text)) {
            // Ya estaba pintada (llegó por el historial al volver de otra página y el socket nuevo
            // la recibió también en vuelo): se quita la copia.
            if (st.streamEl) st.streamEl.remove();
            st.streamEl = null;
            st.streamText = "";
            hideTyping();
            doneWaiting();
            break;
          }
          if (st.streamEl) renderRich(st.streamEl.lastChild, text);
          else if (text) addMessage("bot", text);
          hideTyping();
          st.streamEl = null;
          st.streamText = "";
          doneWaiting();
          if (text) {
            announce("Asistente: " + text);
            if (el.panel.hidden) el.badge.hidden = false;
          }
          break;
        case "message-error":
          doneWaiting();
          addMessage("system", "No se pudo enviar el mensaje. Inténtalo de nuevo.", "error");
          break;
        case "session-closed":
          endLocally("La conversación ha terminado por inactividad. Si necesitas algo más, empieza una nueva.");
          break;
        case "token-refresh-required":
          renewToken()
            .then(function () {
              if (st.ws && st.ws.readyState === 1) st.ws.send(JSON.stringify({ type: "token-refresh", token: st.token }));
            })
            .catch(handleSessionError);
          break;
        case "token-expired":
          if (st.ws) {
            try {
              st.ws.close();
            } catch (_) {}
          } // onclose reconecta con token nuevo
          break;
        default:
          // connected, message-ack, heartbeat, token-refresh-ack…
          break;
      }
    }

    function isDuplicate(text) {
      // La última burbuja (sin contar la que se está escribiendo) es del asistente y dice lo mismo.
      var items = el.list.querySelectorAll(".msg.bot, .msg.user");
      for (var i = items.length - 1; i >= 0; i--) {
        if (items[i] === st.streamEl) continue;
        return items[i].classList.contains("bot") && items[i].lastChild.textContent === text;
      }
      return false;
    }

    function doneWaiting() {
      st.waiting = false;
      clearTimeout(st.slowTimer);
      clearTimeout(st.giveUpTimer);
      st.slowShown = false;
      if (st.phase === "ready") setStatus("");
      refreshComposer();
    }

    function flushQueue() {
      while (st.queue.length && st.ws && st.ws.readyState === 1) {
        var text = st.queue.shift();
        st.ws.send(JSON.stringify({ type: "message", id: uuid(), content: text }));
      }
    }

    function uuid() {
      if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
      return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
        var r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
      });
    }

    function startWaitTimers() {
      clearTimeout(st.slowTimer);
      clearTimeout(st.giveUpTimer);
      st.slowTimer = setTimeout(function () {
        if (!st.waiting) return;
        st.slowShown = true;
        if (st.phase === "ready") setStatus("Está tardando un poco más de lo normal…");
      }, SLOW_MS);
      st.giveUpTimer = setTimeout(function () {
        if (!st.waiting) return;
        hideTyping();
        doneWaiting();
        addMessage("system", "No ha llegado la respuesta. Vuelve a intentarlo en un momento.", "error");
      }, GIVE_UP_MS);
    }

    function sendMessage(text) {
      quitarIntro();
      addMessage("user", text);
      el.input.value = "";
      autosize();
      st.waiting = true;
      refreshComposer();
      showTyping();
      st.queue.push(text);
      startWaitTimers();

      if (!st.sid) {
        startSession().catch(function (err) {
          if (err && /^ws_closed/.test(err.message)) return; // el socket reintenta solo
          st.queue = [];
          var text429 = err && err.status === 429;
          var text503 = err && err.status === 503;
          writeStore({ sid: null, key: null });
          st.sid = st.key = null;
          fail(
            text429
              ? "Has abierto demasiadas conversaciones en poco tiempo. Espera unos minutos."
              : text503
              ? "El chat está muy ocupado ahora mismo."
              : "No se pudo conectar con el chat.",
          );
        });
      } else if (st.phase === "ready") {
        flushQueue();
      }
      // reconectando: la cola sale al recibir «connected».
    }

    function syncHistory() {
      var ep = st.epoch;
      return api("/v1/chat/historial", { session_id: st.sid, session_key: st.key }).then(function (data) {
        if (ep !== st.epoch) return data;
        var msgs = data.messages || [];
        el.list.textContent = "";
        showIntro(msgs.length > 0);
        msgs.forEach(function (m) {
          addMessage(m.role === "assistant" ? "bot" : "user", m.content);
        });
        var last = msgs[msgs.length - 1];
        if (st.waiting && last && last.role === "assistant") {
          doneWaiting();
        } else if (st.waiting) {
          showTyping();
        }
        return data;
      });
    }

    function resume() {
      // Vuelta tras cambiar de página: historial desde el servidor (el navegador no guarda el texto),
      // token nuevo y reconexión a la misma sesión.
      setPhase("connecting");
      syncHistory()
        .then(function (data) {
          if (/closed|ended|completed/i.test(data.status || "")) {
            endLocally("La conversación anterior ha terminado. Puedes empezar otra cuando quieras.");
            return;
          }
          var msgs = data.messages || [];
          var last = msgs[msgs.length - 1];
          // Si el visitante se fue antes de la respuesta, se sigue esperando.
          if (last && last.role === "user") {
            st.waiting = true;
            showTyping();
            startWaitTimers();
          }
          return renewToken().then(function () {
            return connect(false);
          });
        })
        .catch(function (err) {
          if (err && (err.status === 410 || err.status === 400)) {
            el.list.textContent = "";
            showIntro(false);
            return handleSessionError(err);
          }
          if (/^ws_closed/.test((err && err.message) || "")) return; // ya reconecta
          fail("No se pudo recuperar la conversación.");
        });
    }

    function endConversation() {
      var sid = st.sid;
      var key = st.key;
      if (sid) api("/v1/chat/cerrar", { session_id: sid, session_key: key }, { keepalive: true }).catch(function () {});
      el.confirm.hidden = true;
      endLocally("Has terminado la conversación. Gracias por escribirnos.");
      el.restart.focus();
    }

    // ── Eventos de la interfaz ──
    el.launcher.addEventListener("click", function () {
      if (el.panel.hidden) openPanel();
      else closePanel();
    });
    el.min.addEventListener("click", function () {
      closePanel();
    });
    el.end.addEventListener("click", function () {
      el.confirm.hidden = false;
      el.no.focus();
    });
    el.no.addEventListener("click", function () {
      el.confirm.hidden = true;
      el.input.focus();
    });
    el.yes.addEventListener("click", endConversation);
    el.restart.addEventListener("click", function () {
      if (st.phase === "error" && st.sid) {
        // Tras un corte largo: se retoma la misma conversación (historial + token nuevo).
        st.retries = 0;
        st.waiting = false;
        resume();
        el.input.focus();
      } else {
        resetConversation();
      }
    });
    el.form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var text = el.input.value.trim().slice(0, MAX_LEN);
      if (text && canSend()) sendMessage(text);
    });
    el.input.addEventListener("input", function () {
      autosize();
      refreshComposer();
    });
    el.input.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
        ev.preventDefault();
        if (el.form.requestSubmit) el.form.requestSubmit();
        else el.form.dispatchEvent(new Event("submit", { cancelable: true }));
      }
    });
    el.panel.tabIndex = -1;
    el.panel.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        if (!el.voz.hidden) {
          el.colgar.click();
        } else if (!el.confirm.hidden) {
          el.confirm.hidden = true;
          el.input.focus();
        } else closePanel();
      }
    });

    // ── Voz con Vera (opcional), como el panel de voz de la app ──
    // «Hablar con Vera» (tarjeta de entrada) o el micro de la cabecera (cuando ya hay conversación) abren el panel
    // y llaman en el acto. El módulo pesado (Rive + LiveKit) se descarga solo entonces.
    var voz = null;
    var vozCarga = null;
    var vozMuted = false;
    var vozFase = "";
    var PILL = { conectando: "Conectando…", escuchando: "Te escucho", pensando: "Pensando…", hablando: "Hablando" };

    function refreshMic() {
      el.llamada.hidden = !cfg.voz || !el.voz.hidden || !el.list.querySelector(".msg.user");
    }

    function pintarPill() {
      var error = vozFase === "error";
      el.pill.classList.toggle("error", error);
      el.pill.textContent = error
        ? "Sin conexión"
        : vozMuted && vozFase !== "conectando"
        ? "Micrófono silenciado"
        : PILL[vozFase] || PILL.conectando;
      el.silenciar.disabled = vozFase === "conectando" || error;
    }

    function onVozEstado(estado, texto) {
      if (el.voz.hidden || estado === "fin" || estado === "preparada") return;
      vozFase = estado;
      if (estado === "error") {
        el.vozError.querySelector("p").textContent = texto;
        el.vozError.hidden = false;
        el.vozBotones.hidden = true;
        el.reintentar.focus();
      }
      pintarPill();
    }

    function duracion(seg) {
      if (seg < 60) return seg + " s";
      return Math.floor(seg / 60) + " min " + (seg % 60) + " s";
    }

    function onVozFin(info) {
      if (info.segundos > 0) addMessage("system", "Llamada con Vera · " + duracion(info.segundos));
      cerrarVoz();
    }

    function cargarVoz() {
      if (!vozCarga) {
        vozCarga = import(apiBase + "/voz.js").then(function (m) {
          voz = m.crearVoz({
            contenedor: el.halo,
            base: apiBase,
            pedirToken: function () {
              return api("/v1/voz/iniciar", {});
            },
            onEstado: onVozEstado,
            onFin: onVozFin,
          });
          // Hasta que Rive pinta a Vera se ve su foto; si Rive falla, la llamada sigue con la foto.
          voz.listo.then(
            function () {
              el.veraFoto.hidden = true;
            },
            function () {},
          );
          return voz;
        });
        vozCarga.catch(function () {
          vozCarga = null;
        });
      }
      return vozCarga;
    }

    function hablarConVera() {
      if (!cfg.voz) return;
      el.confirm.hidden = true;
      if (!el.veraFoto.getAttribute("src")) el.veraFoto.src = apiBase + "/vera.png";
      el.voz.hidden = false;
      el.vozError.hidden = true;
      el.vozBotones.hidden = false;
      vozMuted = false;
      el.silenciar.setAttribute("aria-pressed", "false");
      el.silenciar.textContent = "Silenciar";
      vozFase = "conectando";
      pintarPill();
      refreshComposer();
      el.colgar.focus();
      cargarVoz()
        .then(function (v) {
          if (el.voz.hidden || v.enLlamada) return;
          return v.llamar();
        })
        .catch(function (err) {
          if (!el.voz.hidden && vozFase !== "error") {
            console.warn("[Voltio chat] No se pudo cargar la voz:", err);
            onVozEstado("error", "No hemos podido conectar la llamada.");
          }
        });
    }

    function cerrarVoz() {
      if (voz && voz.enLlamada) voz.colgar();
      if (el.voz.hidden) return;
      el.voz.hidden = true;
      vozFase = "";
      refreshComposer();
      scrollEnd();
      if (!el.panel.hidden && !el.input.disabled) el.input.focus();
    }

    el.llamada.addEventListener("click", hablarConVera);
    el.volver.addEventListener("click", cerrarVoz);
    el.reintentar.addEventListener("click", hablarConVera);
    el.colgar.addEventListener("click", function () {
      if (voz && voz.enLlamada) voz.colgar();
      else cerrarVoz();
    });
    el.silenciar.addEventListener("click", function () {
      if (!voz) return;
      voz.silenciar().then(function (muted) {
        vozMuted = muted;
        el.silenciar.setAttribute("aria-pressed", String(muted));
        el.silenciar.textContent = muted ? "Activar micrófono" : "Silenciar";
        pintarPill();
      });
    });

    // ── API pública ──
    window.VoltioChat = {
      version: VERSION,
      open: function () {
        openPanel();
      },
      close: function () {
        closePanel(false);
      },
      toggle: function () {
        if (el.panel.hidden) openPanel();
        else closePanel(false);
      },
      end: function () {
        if (st.sid) endConversation();
      },
      voice: function () {
        openPanel(false);
        hablarConVera();
      },
    };

    // Cualquier botón de la web con data-voltio-chat="abrir" abre el chat (sin JavaScript de la agencia).
    document.addEventListener("click", function (ev) {
      var t = ev.target && ev.target.closest && ev.target.closest('[data-voltio-chat="abrir"]');
      if (t) {
        ev.preventDefault();
        openPanel();
      }
    });

    // Si el visitante tenía el chat abierto en la página anterior, se reabre sin robar el foco.
    var saved = readStore();
    if (saved.open) openPanel(false);
    else if (saved.sid) el.badge.hidden = true;

    try {
      window.dispatchEvent(new CustomEvent("voltio-chat:ready", { detail: { version: VERSION } }));
    } catch (_) {}
  }

  if (!apiBase) {
    console.warn("[Voltio chat] No se pudo deducir la URL del servidor del widget (añade data-api).");
    return;
  }
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start, { once: true });
})();
