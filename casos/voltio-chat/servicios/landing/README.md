# Chat de Voltio · landing de pruebas

Página interna para probar el chat de Voltio que vive en HappyRobot (workflow «Voltio Chat
(prototipo)», `01a2518b-2ff7-743e-820a-04bc051f7094`). Protegida con contraseña, con `noindex`,
sin dependencias (solo Node ≥ 20).

```
server.js          servidor: contraseña, clave de HappyRobot, token y sesión del chat
public/index.html  la página del chat
public/app.js      lógica del chat en el navegador (WebSocket con HappyRobot)
public/login.*     pantalla de acceso
.env.example       variables (sin valores reales)
```

## Cómo se conecta a HappyRobot

Se usa la API de chat de HappyRobot (la misma que usa su SDK `@happyrobot-ai/sdk`), no el widget
embebible:

1. El navegador pide `POST /api/chat/start` a este servidor (solo con la contraseña ya puesta).
2. El servidor, con `HAPPYROBOT_API_KEY`, crea un token de chat:
   `POST https://platform.eu.happyrobot.ai/api/v2/chat/tokens`
   `{ workflow_id, env, ttl_seconds }`. El token solo sirve para ese workflow y caduca.
3. Con ese token crea la sesión: `POST /chat/sessions` → `session_id`.
4. Devuelve al navegador el token, el `session_id` y la URL del WebSocket
   `wss://platform.eu.happyrobot.ai/api/v2/chat/sessions/{session_id}/ws?token=…`.
5. El navegador abre el WebSocket, manda `{ type: "message", content }` y recibe
   `response-start`, `response-chunk`, `response-end`, `session-closed`. La conversación se
   mantiene por el `session_id`: todos los turnos van a la misma sesión (un solo run).
6. Cuando HappyRobot avisa `token-refresh-required`, la página pide otro token a
   `POST /api/chat/token` y lo manda por el mismo WebSocket; la conversación no se corta.
7. «Nueva conversación» cierra la sesión (`POST /chat/sessions/{id}/close`) y abre otra.

La clave nunca llega al navegador. El navegador sí ve el token de chat (es su diseño: corta
duración y limitado al workflow).

**Entorno:** `HAPPYROBOT_ENV` (`development`, `staging` o `production`) va en el token y decide
con qué entorno del workflow se habla. Hay que tener algo desplegado en ese entorno (ver abajo).

## Variables

| Variable | Obligatoria | Qué es |
|---|---|---|
| `APP_PASSWORD` | Sí | Contraseña de acceso a la página |
| `SESSION_SECRET` | No | Secreto para firmar la cookie; si falta, se deriva de la contraseña |
| `MOCK_MODE` | No | `1` = respuestas simuladas, sin HappyRobot |
| `HAPPYROBOT_API_KEY` | Sí (salvo simulado) | Clave de API de HappyRobot (`sk_live_…`) |
| `HAPPYROBOT_WORKFLOW_ID` | Sí (salvo simulado) | `01a2518b-2ff7-743e-820a-04bc051f7094` |
| `HAPPYROBOT_ENV` | No | `development` (por defecto), `staging` o `production` |
| `HAPPYROBOT_CLUSTER` | No | `eu` (por defecto) o `us` |
| `HAPPYROBOT_TOKEN_TTL` | No | Segundos de vida del token del navegador (por defecto 1800) |
| `PORT` | No | Puerto; Railway lo pone solo |

El servidor no arranca si falta una variable obligatoria y lo dice en el log.

## En local

```bash
cp .env.example .env     # y rellena APP_PASSWORD (y la clave si no es simulado)
node server.js           # o: npm start
```

Sin clave de HappyRobot: `MOCK_MODE=1` en `.env` (o `npm run mock`). La página lo avisa con un
mensaje «Modo simulado».

Abre http://localhost:3000.

## Despliegue en Railway

**Desplegado el 07/12/2026** en el proyecto `voltio-chat-pruebas` (servicio `chat`, entorno
production): https://chat-production-23733aba.up.railway.app. En modo real contra el entorno
development del workflow (despliegue de HappyRobot activo desde el 07/12/2026). La contraseña está
en la variable `APP_PASSWORD` del servicio. El arranque (`node server.js`), el healthcheck
(`/healthz`) y la política de reinicio están en los ajustes del servicio, no en un fichero. Para redesplegar tras un cambio, desde esta carpeta:

```bash
railway up --project 352e95b2-3456-4464-9a74-274c7437fc97 --service 417bb27e-8512-4887-a8a2-928dba585bc3 --environment 2eff7cc6-2bfe-4545-b0c5-83ce3c4841ba --ci
```

Para volver al modo simulado: `MOCK_MODE=1` en las variables del servicio.

Pasos para montarlo de cero:

1. Subir esta carpeta a un repositorio propio (o desplegar con `railway up` desde la carpeta).
2. Crear un proyecto y un servicio en Railway apuntando a ese código. Railway detecta Node por
   `package.json`. En los ajustes del servicio: arranque `node server.js`, healthcheck `/healthz`.
3. En las variables del servicio: `APP_PASSWORD`, `HAPPYROBOT_API_KEY`,
   `HAPPYROBOT_WORKFLOW_ID`, `HAPPYROBOT_ENV`. No definir `PORT`.
4. Generar un dominio de Railway (`*.up.railway.app`) en la pestaña Networking.
5. Abrir el dominio, poner la contraseña y probar.

## Lo que necesita el workflow (aprendido al conectarlo)

- **Un despliegue en el entorno de `HAPPYROBOT_ENV`** (development-branch → Deploy head).
- **Configuración de ese entorno en el nodo «Inbound Text Agent»**: el nodo tiene configuración
  propia por entorno (Production / Staging / Development). Sin nombre de agente y canal Chatbot en
  development, el despliegue falla en la validación («can't publish to development»). Dominios
  registrados en development: el de Railway y `http://localhost:3417`.
- **Clave de API con rol Editor.** Con el rol por defecto (Viewer), `POST /chat/tokens` responde
  404 «Workflow not found or does not belong to this organization» para cualquier workflow.
- **Esperar al evento `connected`** del WebSocket antes de enviar: lo que se manda antes se pierde
  sin error. La página ya lo hace.
- **Saludo.** La página muestra el saludo «Hola, soy el asistente de Voltio. ¿En qué te puedo
  ayudar?» sin pasar por HappyRobot (en el chat escribe primero el visitante). Si el agente
  también saluda en su primera respuesta, se verá dos veces: quitarlo de `public/app.js`
  (`GREETING`).

## Seguridad

- Contraseña con cookie firmada (HMAC), `HttpOnly`, `SameSite=Strict`, `Secure` detrás de HTTPS;
  12 horas. 10 intentos fallidos por IP bloquean 15 minutos.
- `noindex` en la página, cabecera `X-Robots-Tag` y `robots.txt` que lo prohíbe todo.
- CSP estricta: solo scripts propios y conexión al WebSocket de HappyRobot.
- Aviso visible de que no se metan datos personales.
