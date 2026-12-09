# Widget de chat de Voltio para la web pública · diseño

Fecha: 09/12/2026. Estado: construido y probado en local con HappyRobot **simulado**, con la **voz opcional con
Vera** (personaje de Rive) incluida (§7); falta la prueba contra el entorno development real (necesita la clave en
`.env`, ver «Qué falta»).

## Decisiones abiertas para Jose

Sigo con la opción recomendada en cada una; nada de esto está publicado ni cambiado en HappyRobot.

| # | Decisión | Recomendación | Alternativas |
|---|---|---|---|
| D1 | **Widget propio o el oficial de HappyRobot** | Propio (este). El oficial cabe en «una etiqueta», pero no deja poner el aviso de IA ni de privacidad, ni los límites por IP, y se ve y se comporta como HappyRobot decida (§1) | Oficial: cero código nuestro, se activa copiando su etiqueta del nodo del chat |
| D2 | **El prompt dice «dentro de la app»** | Mandar `data: {"canal": "web"}` en el token (ya preparado: `CHANNEL_DATA`) y añadir al prompt un bloque corto «si canal = web, el cliente puede no tener la app: …». Un solo prompt, un solo conocimiento | Flujo hermano «Voltio Chat (web)» con su propio prompt (dos sitios que mantener); o un prompt neutro para los dos canales |
| D3 | **Dónde se aloja el servidor del widget** | Servicio nuevo `chat-widget` en el mismo proyecto de Railway que la landing y el puente, para pruebas; en producción, un subdominio de Voltio (p. ej. `chat.<dominio de Voltio>`) apuntando a él | Un modo nuevo del puente o de la landing (descartado, §3) |
| D4 | **Clave de HappyRobot** | Una clave propia para el widget (rol Editor), para poder revocarla sin tocar la landing ni el puente | Reutilizar la del servicio `chat` |
| D5 | **Textos de aviso y privacidad** | Los de §6, revisados por legal antes de producción | — |
| D6 | **Límites y CAPTCHA** | 6 conversaciones/h por IP, 300/h en total, sin CAPTCHA. Turnstile solo si se ve abuso | CAPTCHA invisible desde el principio (añade un tercero y fricción) |
| D7 | **Dominios en HappyRobot** | No registrar nada: con token de API el chat funciona desde un origen no registrado (comprobado el 09/12 con la web de Vera, §4). Confirmarlo en la prueba real del widget | Registrarlos igualmente, por si HappyRobot empieza a comprobarlos |
| D8 | **Voz con Vera en la web** | Activada en pruebas (botón de teléfono en la cabecera); en producción, solo cuando legal apruebe el aviso de micrófono y se vea el coste por llamada. Se apaga sin tocar la web quitando `HAPPYROBOT_VOICE_WORKFLOW_ID` del servidor | Sin voz en la primera versión pública; o voz solo en algunas páginas (`data-voz="no"` en el resto) |
| D10 | **El widget copia el chat de la app** (Vera, «Voltio Chat», tarjeta de entrada y temas) | Sí, mismos textos y temas que la app, para que Voltio suene igual en los dos sitios. Ojo: el prompt del flujo de chat habla como «el asistente de Voltio», sin nombre, y el saludo dice «Soy Vera» (en la app pasa lo mismo) | Temas pensados para la web (p. ej. «¿Cómo funciona Voltio?» en vez de «Finalizar mi viaje»), que es más de quien aún no es cliente |
| D9 | **La voz y el chat son conversaciones distintas** | Aceptarlo para el piloto: Vera no sabe lo que se habló por escrito (son dos flujos). En el chat queda una línea «Llamada con Vera · 1 min 20 s» | Pasar al flujo de voz un resumen del chat en `data` del token (cambio de prompt en el flujo de voz) |

## 1. ¿HappyRobot ya tiene un widget?

Sí. El canal **Chatbot** del nodo «Inbound Text Agent» trae un widget oficial (documentación
`text-agents/chatbot`): una etiqueta `<script>` que se copia del panel del nodo tras publicar, botón flotante,
panel, móvil, sesión que sigue al cambiar de página dentro del mismo dominio, subida de ficheros y parámetros
desde la página con `window.HappyRobotConfig = { payload: {...} }`. Solo arranca en los dominios registrados
en el nodo y usa Pusher como transporte. El flujo «Voltio Chat (prototipo)» ya tiene ese canal configurado en
development, así que el oficial se podría activar sin código.

El SDK `@happyrobot-ai/sdk` no se puede usar desde una etiqueta: es un paquete npm con módulos (`/chat`,
`/voice`) pensado para un empaquetador; tampoco hay build UMD publicado.

| | Widget oficial | Widget propio (este) |
|---|---|---|
| Integración para la agencia | Una etiqueta | Una etiqueta |
| Aspecto | Marca y textos que permita HappyRobot (no documentado al detalle) | Colores de Voltio, logo y textos por atributos |
| Aviso de IA y de privacidad | Solo el nombre del agente en la cabecera | Aviso fijo, enlace a privacidad, saludo propio |
| Abuso y coste | Solo la lista de dominios | Lista de orígenes, límites por IP, por sesión y globales, edad máxima de sesión |
| Clave de HappyRobot | No hace falta | En nuestro servidor; el navegador solo ve tokens de 10 min |
| Qué guarda el navegador | Desconocido (Pusher y HappyRobot) | Solo id de sesión y una clave firmada, en `sessionStorage` |
| Terceros que carga la web | HappyRobot y Pusher | Solo nuestro servidor; el socket va a HappyRobot |
| Accesibilidad | No documentada | Teclado, foco, Escape, lector de pantalla (§5) |
| Contexto del canal | `payload` desde la página (lo puede cambiar cualquiera) | `data` puesta por el servidor en el token |
| Mismo motor que la app | No: otro transporte (Pusher) | Sí: la misma API de chat y las mismas tramas que la app y la landing |
| Mantenimiento | HappyRobot | Nosotros (~1.400 líneas sin dependencias: widget y servidor) |

**Recomendación:** el propio. El oficial sirve para una demo rápida, pero en una web pública de Mutua pesa más
controlar el aviso de IA, los textos, los límites y lo que se guarda en el navegador, y tener un único
protocolo para web y app.

## 2. Arquitectura

```
Web de Voltio (agencia)                        Servidor del widget (nuestro)            HappyRobot
<script async src=".../widget.js">  ── GET ──▶  /widget.js (caché 5 min, gzip)
  botón + panel (Shadow DOM)
  1.ª pregunta ───────────────────── POST ──▶  /v1/chat/iniciar ── clave ──▶  POST /chat/tokens
                                                 (Origin, límites)            POST /chat/sessions
       ◀──── { session_id, session_key, token (10 min), ws_url } ────
  WebSocket ──────────────────────────────────────────────────────────────▶  /chat/sessions/{id}/ws
  60 s antes de caducar ──────────── POST ──▶  /v1/chat/renovar ────────▶  POST /chat/tokens
  token-refresh por el mismo socket ──────────────────────────────────────▶
  cambio de página ───────────────── POST ──▶  /v1/chat/historial ──────▶  GET /chat/sessions/{id}/history
  «Terminar» ─────────────────────── POST ──▶  /v1/chat/cerrar ─────────▶  POST /chat/sessions/{id}/close
```

Ficheros (`datos/voltio-chat-widget/`):

| Fichero | Qué es |
|---|---|
| `public/widget.js` | El widget (37 KB, 11 KB con gzip). Sin dependencias ni build |
| `server.js` | Servidor: sirve el widget y emite los tokens. Node ≥ 20, sin dependencias |
| `mock-happyrobot.js` | HappyRobot simulado (API + WebSocket) para probar sin clave (`MOCK_HAPPYROBOT=1`) |
| `ejemplo/` | Web «de la agencia» en otro origen (puerto 3419) con CSS agresivo y CSP |
| `.env.example` | Variables, sin valores reales. `.env` está en `.gitignore` y `.railwayignore` |
| `integracion-agencia.md` | La guía de una página para la agencia |

### Arrancarlo en local

```bash
cd datos/voltio-chat-widget
cp .env.example .env      # SESSION_SECRET largo; MOCK_HAPPYROBOT=1 sin clave, o la clave y MOCK_HAPPYROBOT=0
node server.js            # widget y tokens en http://localhost:3420
node ejemplo/servir.js    # web de ejemplo en http://localhost:3419 (otro origen)
```

En modo simulado, `curl -X POST localhost:3420/mock/cortar` corta todos los sockets para probar la reconexión,
y una pregunta con «lenta» tarda 17 s en responder.

### Shadow DOM, no iframe

- **Aislamiento suficiente:** el CSS de la web no entra (probado con `* { font-family: Georgia !important }`,
  `button { all: unset }` y listas con márgenes de 40 px) y el del widget no sale. El host lleva
  `all: initial` por si la web estila `div`.
- **Ligero y en un solo fichero:** sin segundo documento, sin `postMessage` entre marcos, sin una segunda carga
  de página al abrir.
- **Móvil y foco más simples:** el panel es parte de la página (pantalla completa por debajo de 480 px, Escape,
  foco devuelto al botón); con iframe hay que puentear todo eso.
- **El estado vive en el origen de la web:** `sessionStorage` sigue la conversación por las páginas de la web,
  sin depender del almacenamiento de terceros que Safari y Chrome particionan o bloquean en iframes.
- **Coste:** el socket sale desde el origen de la web, así que (a) su CSP, si la tiene, debe permitir
  `connect-src` a nuestro servidor y a `wss://platform.eu.happyrobot.ai`, y (b) quizá haya que registrar su
  dominio en HappyRobot (§4). Con iframe bastaría `frame-src`. Lo explica la guía de la agencia.
- Los estilos van en una hoja construida (`adoptedStyleSheets`), que no necesita `'unsafe-inline'` en la CSP.

### Robustez de la etiqueta

- `async`, sin bloquear la página; si el `<body>` aún no existe, espera a `DOMContentLoaded`.
- Cargado dos veces (copia duplicada o en el gestor de etiquetas), solo pinta uno (`window.__voltioChatWidget`).
- La URL del servidor se deduce del propio `src`; `data-api` la sobreescribe si hiciera falta.
- Colores y URL de los atributos se validan (`CSS.supports`, solo `http(s)`); el texto del modelo se pinta con
  `textContent` (enlaces `http(s)` y `**negrita**`, nada de HTML).
- Cualquier botón de la web con `data-voltio-chat="abrir"` abre el chat; también `window.VoltioChat.open()`.

## 3. Visitantes anónimos: el servidor de tokens

**Servicio nuevo, no un modo del puente ni de la landing:**
- El puente valida un usuario de la app y se apagará cuando backend publique su endpoint; la landing es una
  página interna con contraseña. El widget es público y anónimo: otro modelo de amenazas y otra vida.
- Mezclarlos haría que un fallo o un abuso del público tumbase las pruebas internas o la app, y ataría el apagado
  del puente al widget.
- Es pequeño (un fichero) y copia el patrón de los otros dos (Node sin dependencias, `.env`, logs sin datos).

**Defensas** (todas configurables en `.env`):

| Defensa | Valor por defecto | Para qué |
|---|---|---|
| `ALLOWED_ORIGINS` (cabecera `Origin` + CORS) | Lista exacta | Que otra web no pueda usar nuestro chat. No para a un script, que puede falsear `Origin` |
| Conversaciones nuevas por IP | 6/hora | Script que abre sesiones sin parar |
| Peticiones por IP | 30/minuto | Ráfagas |
| Tope global de conversaciones | 300/hora (responde 503) | Freno de coste si todo lo demás falla |
| Vida del token del navegador | 600 s, renovado 60 s antes | Un token robado sirve poco tiempo y solo para este flujo |
| Clave de sesión | HMAC de `session_id` + hora de creación | Sin ella nadie renueva, lee ni cierra una sesión ajena. Sin estado: sobrevive a reinicios si hay `SESSION_SECRET` |
| Renovaciones por sesión | 60 | Una sesión no se alarga para siempre |
| Edad máxima de sesión | 4 h (responde 410) | Idem |
| IP real tras proxy | `TRUST_PROXY=1` → `X-Real-IP` (Railway); si no, la última de `X-Forwarded-For` | Que el cliente no falsee su IP |

Los límites viven en memoria (se pierden al reiniciar, igual que en el puente). Con una sola instancia basta; si
se escala a varias, harían falta en Redis o similar.

**Logs:** solo ruta, resultado, 8 caracteres del `session_id` y un hash corto de la IP. Ni tokens, ni IP, ni texto.

**Rutas:**

| Ruta | Cuerpo | Respuesta |
|---|---|---|
| `GET /widget.js` | — | El widget |
| `POST /v1/chat/iniciar` | `{}` | `{session_id, session_key, token, expires_at, ws_url}` |
| `POST /v1/chat/renovar` | `{session_id, session_key}` | `{token, expires_at, ws_url}` |
| `POST /v1/chat/historial` | `{session_id, session_key}` | `{status, messages:[{role, content}]}` (máx. 100) |
| `POST /v1/chat/cerrar` | `{session_id, session_key}` | `{ok:true}` |
| `GET /healthz` | — | `{ok, env}` |

Errores: 400 (`invalid_session_id`, `invalid_session_key`, `invalid_json`), 403 `origin_not_allowed`, 410
(`session_expired`, `session_gone`), 413, 429 `rate_limited`, 502 `upstream_unavailable`, 503 `busy`.

## 4. Dominios permitidos del flujo en HappyRobot (no cambiado)

Hoy, en la configuración de development del nodo «Receive customer message» (Inbound Text Agent, canal
Chatbot) están el dominio de Railway de la landing y `http://localhost:3417`.

**Lo que ya sabemos (09/12/2026):** la web de Vera (`personaje2d/hr`) usa este mismo flujo con token de API
desde un origen **no registrado** (su dominio de Railway y `localhost:8788`) y el chat funciona: la lista la
comprueba el widget oficial, no la API de tokens ni el WebSocket. La voz no tiene lista de dominios (el trigger
«Web call» pide autenticación y la cubre el token). Así que, en principio, **no hay que añadir nada**; la prueba
real del widget desde `http://localhost:3419` lo confirma.

**Qué añadir si algún día hiciera falta**, en el entorno que toque (cada entorno tiene su lista; todas las variantes, con y
sin `www`):
- development: `http://localhost:3419` (pruebas locales) y el dominio de pruebas de la agencia (p. ej.
  `staging.<dominio de Voltio>`).
- production, cuando se publique: el dominio público de la web (`<dominio>` y `www.<dominio>`).

Cambiarlo es una edición del flujo en HappyRobot: lo hago solo con tu confirmación.

## 5. Experiencia

- **Saludo** propio, sin pasar por HappyRobot (en este canal escribe primero el visitante): «¡Hola! Soy Vera,
  la asistente de Voltio. ¿En qué puedo ayudarte?» (el de la app; con voz, primero la tarjeta de entrada, §7). Configurable con `data-saludo`. Si el agente también
  saluda en su primera respuesta se verán dos saludos (pasa igual en la landing).
- **Sin coste hasta que se escribe:** abrir el panel no crea sesión; la primera pregunta sí.
- **Escritura:** puntos de «escribiendo» desde el envío; `response-chunk` se pinta según llega y `response-end`
  fija el texto. Hoy HappyRobot manda la respuesta en un único trozo (no hay streaming real), así que se verá de
  golpe; el widget ya está listo para trozos. A los 15 s, «Está tardando un poco más de lo normal…»; a los 90 s,
  aviso de que no llegó.
- **Reconexión:** si el socket cae, «Reconectando…» y hasta 4 intentos (1, 2, 4, 8 s) con token nuevo; si llega
  `connected` y había una pregunta pendiente, se recupera el historial. Después, «Reintentar» retoma la misma
  conversación.
- **Token:** se renueva 60 s antes de caducar y se manda por el mismo socket (`token-refresh`), porque HappyRobot
  no avisa con `token-refresh-required` (visto con la app). Si llega `token-expired`, se reconecta.
- **Cambio de página:** al cargar otra página de la web, el widget lee `session_id` y clave de
  `sessionStorage`, pide el historial a nuestro servidor, pide token y reabre el socket. Si el visitante se fue
  antes de la respuesta, sigue esperándola. Si el panel estaba abierto, se reabre sin robar el foco.
- **Cierre:** papelera de la cabecera → confirmación («Terminar» / «Seguir hablando», Escape cancela) → cierra la
  sesión en HappyRobot. Si HappyRobot cierra por inactividad (`session-closed`) se avisa. En ambos casos,
  «Nueva conversación».
- **Móvil:** por debajo de 480 px, pantalla completa con margen seguro; caja de texto a 16 px (iOS no hace zoom).
- **Accesibilidad:** botones con nombre accesible, `aria-expanded` en el botón flotante, panel `role="dialog"`,
  Escape cierra y devuelve el foco, foco visible, respuesta completa anunciada una vez por una región `polite`
  (no cada trozo), estados («Conectando», «Reconectando») en `role="status"`, contraste del texto sobre el color
  de marca calculado, `prefers-reduced-motion` respetado, `lang="es"`. No probado con VoiceOver ni NVDA.
- **Personalización** por atributos: `data-color` (#003893, Brand80 de la app), `data-color-acento` (#00A5D1,
  Brand40), `data-logo`, `data-posicion="izquierda"`, `data-privacidad`, `data-titulo`, `data-saludo`,
  `data-z-index`.
- **Aviso sin leer:** si llega una respuesta con el panel minimizado, punto en el botón flotante.

## 6. Privacidad y consentimiento (revisar con legal)

- **Aviso de IA** permanente bajo la cabecera y en el subtítulo: «Te atiende un asistente virtual con
  inteligencia artificial. No compartas contraseñas ni datos bancarios.» + enlace «Privacidad» (`data-privacidad`).
  Encaja con la opción «Label the widget» de la guía de HappyRobot sobre la Ley de IA de la UE. **⚖ Legal:** texto
  exacto y si hace falta mencionar que la conversación se guarda y quién la trata (HappyRobot como encargado).
- **Cookies:** ninguna, ni propias ni de terceros. Las peticiones a nuestro servidor van con
  `credentials: "omit"`. La web no carga ningún script de terceros por el widget.
- **Almacenamiento en el navegador:** solo `sessionStorage["voltio-chat:v1"] = {sid, key, open}` (id de sesión,
  clave firmada, panel abierto o no). Se borra al cerrar la pestaña. **No se guarda el texto** de la conversación
  en el navegador: al cambiar de página se pide al servidor. **⚖ Legal:** confirmar que `sessionStorage`
  estrictamente necesario para el servicio pedido no requiere consentimiento (criterio habitual de la AEPD para
  almacenamiento técnico), y mencionarlo en la política de cookies.
- **Qué sale hacia HappyRobot:** el texto que escribe el visitante y, si se activa D2, `{"canal":"web"}`. Nada de
  la página (ni URL, ni identificadores). La IP del visitante llega a HappyRobot porque el socket va directo.
  **⚖ Legal:** retención de transcripciones en HappyRobot y contrato de encargo (pendiente común con la app).
- **Nuestro servidor** no guarda nada en disco; los logs no tienen IP completa ni texto.
- **Menores, datos sensibles, derecho de supresión:** sin tratamiento específico. **⚖ Legal.**

## 7. Voz con Vera (opcional, construida, con el diseño del chat de la app)

El widget sigue el diseño de voz del chat nativo de Android (`feature-support-chat`, rama
`app-voltio/prototype-support-chat-voice`), con los mismos textos:

- **Tarjeta de entrada** mientras no hay mensajes, en lugar del saludo: Vera pequeña, «Hola, soy Vera», «Soy la
  asistente de Voltio. Escríbeme o, si lo prefieres, hablamos.», botón «Hablar por voz» (pequeño, con el icono del micro; en la app es «Hablar con Vera» a lo ancho) y «O elige un tema» con
  los cuatro temas de la app («No puedo abrir el coche», «Finalizar mi viaje», «Tarifas», «Hablar con alguien»;
  al pulsar se envían como mensaje). Al primer mensaje la tarjeta se va y queda el saludo «¡Hola! Soy Vera, la
  asistente de Voltio. ¿En qué puedo ayudarte?» arriba. Sin voz: saludo y temas.
- **Micro en la cabecera** cuando ya hay conversación.
- **Panel de voz encima del chat** (la cabecera del widget sigue visible para minimizar): «Vera · Voltio», «Estás
  hablando con un asistente de IA.», Vera grande sobre un halo azul claro, la píldora de estado («Conectando…»,
  «Te escucho», «Pensando…», «Hablando», «Micrófono silenciado», «Sin conexión») y abajo «Silenciar» y «Colgar»
  (rojo) a partes iguales. **Llama nada más abrir**, sin pantalla previa, como la app. Si falla: recuadro con el
  error, «Reintentar» y «Volver al chat».
- **Al colgar** (el visitante, Vera o un corte) el panel se cierra y queda en el chat «Llamada con Vera · 1 min
  20 s» (solo en esa página: no está en el historial del servidor). Escape cuelga (como «atrás» en la app) y
  minimizar el chat también.
- **Colores** de core-ui: lista en `Neutral10`, burbujas de Vera blancas con borde `Brand30`, temas con borde
  `Brand30`, halo y píldora `Brand10`, «Colgar» en `ErrorDark`.
- **Diferencias con la app:** la cabecera sigue azul (es lo que se ve sobre la web de la agencia) y la Vera de la
  tarjeta es una **imagen fija** (`public/vera.png`, 36 KB, sacada del mismo `.riv`), no Rive: animarla obligaría
  a descargar 5 MB al abrir el chat. Rive solo se carga al llamar.
- **Micrófono antes que el token:** se pide el micro antes de pedir la llamada al servidor; si el visitante lo
  deniega, sale «Para hablar con Vera necesitas dar permiso al micrófono…» y no se gasta una llamada del cupo.

**Ligero para la web.** Nada de la voz se descarga con la web: solo `widget.js` (11 KB). Al pulsar el teléfono el
widget importa `voz.js` (374 KB comprimido: Rive, LiveKit y el cliente de voz de HappyRobot), el wasm de Rive
(1,1 MB comprimido) y `vera.riv` (650 KB). Todo sale de **nuestro servidor**, ningún CDN: la web de la agencia
no carga terceros, salvo LiveKit (la llamada) al llamar.

**De dónde sale el código.** `voz/src/` es una copia de `personaje2d/hr/web/src` (sin tocar el original):
`contract.ts`, `lipsync.ts`, `mouth.ts` y `syllables.ts` literales; `index.ts` junta lo de `renderer.ts`,
`voice.ts` y `main.ts` que hace falta. El `.riv` es el mismo (mismo hash), con su contrato de cinco números
(`viseme`, `state`, `emotion`, `lookX`, `lookY`). La boca va **solo por análisis del audio** del agente, como en
la web de Vera publicada (HappyRobot no da visemas y su texto llega 3–4 s tarde). Se recompila con
`cd voz && npm install && npm run build` → `public/voz.js`.

**Servidor.** `POST /v1/voz/iniciar` (mismo filtro de `Origin` que el chat) pide a HappyRobot `/voice/tokens`
para `HAPPYROBOT_VOICE_WORKFLOW_ID` (hoy «Voltio · Voz (prototipo, personaje animado)», development) y devuelve
`{url, token, run_id, expires_at}`. Límites propios: **3 llamadas por IP y hora** (`LIMIT_CALLS_PER_IP_HOUR`) y
**60 por hora en total** (`LIMIT_CALLS_PER_HOUR_GLOBAL`). LiveKit no renueva el token, así que su vida es la
duración máxima de la llamada: `VOICE_TOKEN_TTL` = 330 s (el agente corta a los 300). Si el servidor no tiene
flujo de voz, el widget no enseña el teléfono (el servidor lo dice al servir `widget.js`); la web puede quitarlo
en una página con `data-voz="no"`. `CHANNEL_DATA` también va en el token de voz.

**CSP de la web:** `'wasm-unsafe-eval'` en `script-src` (Rive) y el servidor de LiveKit en `connect-src`. En la
guía de la agencia va `wss://*.livekit.cloud` y `https://*.livekit.cloud`, **sin confirmar**: es el dominio
habitual de LiveKit Cloud, pero no he visto un token de voz real; mirar el campo `url` en la primera prueba real
y corregir la guía si es otro.

**Simulado.** Con `MOCK_HAPPYROBOT=1` no hay LiveKit: la «llamada» reproduce una frase grabada como si fuera el
agente, para ver boca, estados y botones.

**Permisos y legal (⚖).** El micrófono necesita HTTPS y que la web no lo bloquee con `Permissions-Policy`. El
aviso antes de llamar dice que Vera es una IA, que se pedirá el micrófono y que la llamada dura como máximo 5
minutos. **Falta decir si se graba o se transcribe** (HappyRobot guarda la grabación y la transcripción del run):
texto a cerrar con legal antes de producción.

**Lo que trae la web de Vera y aquí no:** panel de depuración, envío de errores del cliente al servidor
(`/api/log`) y el SSE de mensajes. Si hiciera falta diagnosticar móviles, el `reportError` de la web de Vera se
puede traer tal cual.

## 8. Qué se probó y qué no

Probado en el navegador integrado (Chromium), con la web de ejemplo en `http://localhost:3419` y el widget en
`http://localhost:3420`, **HappyRobot simulado**:
- Etiqueta duplicada → un solo widget. CSS hostil de la web → el widget no cambia. CSP de la web sin
  `'unsafe-inline'` en scripts → funciona.
- Abrir con el botón flotante y con un botón de la web (`data-voltio-chat="abrir"`); saludo; dos preguntas con
  respuesta en trozos.
- Cambio de página a «Tarifas» → misma conversación (historial desde el servidor).
- Pregunta lenta y cambio de página antes de la respuesta → la respuesta llega una sola vez (había un duplicado,
  corregido).
- Servidor reiniciado → «La conversación anterior ha terminado» + «Nueva conversación».
- Token de 75 s durante 2,5 min → seis `token-refresh` por el mismo socket, ningún `token-expired`.
- Corte del socket sin cierre limpio → «Reconectando…» y la conversación sigue.
- Terminar con confirmación, Escape cancela, Enter confirma; el servidor cierra la sesión.
- Móvil (375×812): pantalla completa.
- Por `curl`: CORS, origen ajeno y sin `Origin` → 403; clave de sesión falsa → 400; historial y cierre.
- **Voz (simulada), con el diseño de la app:** al cargar la página solo se descarga `widget.js`; tarjeta de
  entrada con Vera y temas; «Hablar con Vera» llama en el acto: «Conectando…» → «Te escucho» → «Hablando»; la boca
  se mueve con el audio; «Silenciar» → «Micrófono silenciado» / «Activar micrófono»; «Colgar» → vuelta al chat con
  «Llamada con Vera · 12 s» y foco en la caja de texto; un tema («Tarifas») se envía, la tarjeta deja paso al
  saludo y aparece el micro en la cabecera; el micro abre la llamada y Escape cuelga; con `data-voz="no"`
  (`ejemplo/sin-voz.html`) solo saludo y temas; móvil a pantalla completa. Sin errores de consola. No probado: el
  micro denegado (el navegador de pruebas lo concede solo).

No probado todavía:
- **Contra HappyRobot development real** (falta la clave en `.env`; ver «Qué falta»). Pendiente de ver ahí: si
  el socket acepta el origen `localhost:3419` (§4) y si `data` en el token llega como variable del run (D2).
- «Reintentar» tras un corte de más de 15 s (el simulado pierde las sesiones al reiniciar).
- Safari, Firefox, iOS y Android reales; lectores de pantalla.
- Varias pestañas a la vez (cada pestaña tiene su `sessionStorage`, así que cada una abre su conversación).
- **Voz real:** LiveKit, micro real, eco, que el agente cuelgue a los 300 s, Safari de iOS (en la web de Vera
  falló un iPhone, causa sin encontrar). Cambiar de página durante una llamada la corta (no hay forma de
  mantenerla viva entre páginas sin un iframe o una ventana aparte).

## 9. Qué falta para publicarlo

1. Prueba real en development: poner la clave en `.env` (`MOCK_HAPPYROBOT=0`) y repetir §8.
2. D1–D7 decididas; si D2 = variable de canal: declarar el parámetro en el trigger y añadir el bloque al prompt
   (versión nueva del flujo, publica una persona).
3. Despliegue (lo decide Jose): servicio nuevo en Railway con `node server.js`, healthcheck `/healthz`, variables
   de `.env.example` (`TRUST_PROXY=1`, `SESSION_SECRET` largo, `ALLOWED_ORIGINS` con el dominio de pruebas de la
   agencia) y un dominio. En producción, subdominio propio de Voltio y entorno `production` del flujo
   (hoy no hay nada desplegado en production).
4. Dominios en HappyRobot si la prueba real dice que hacen falta (§4).
5. Revisión legal de §6 y del aviso de voz (§7).
6. Voz (D8): en el despliegue, `HAPPYROBOT_VOICE_WORKFLOW_ID`; para producción, un despliegue del flujo de voz en
   `production` (hoy solo está en development).
7. Pedir a la agencia su dominio de pruebas y el de producción, y darle `integracion-agencia.md` con la URL real.
