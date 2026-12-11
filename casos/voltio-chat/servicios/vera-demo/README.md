# Web de demostración de Vera con HappyRobot

> **Origen (11/12/2026):** esta carpeta se copió de `personaje2d/hr`, un proyecto local que no era repositorio git.
> Desde ahora el código vive aquí. Donde este README dice `hr/`, es esta carpeta; donde dice `../web` o `../deploy`,
> se refiere a la versión de ElevenLabs del proyecto `personaje2d`, que no está en este repo (de ahí salen el
> `.riv`, `contract.ts`, `renderer.ts` y `lipsync.ts`). Lo aprendido, resumido para reutilizarlo:
> `docs/aprendizajes-personaje-chat-voz.md` del caso.

Versión de Vera que conversa con **HappyRobot** en vez de ElevenLabs. Mismo `.riv` y mismo contrato de cinco números
(`viseme`, `state`, `emotion`, `lookX`, `lookY`).

Proyecto autónomo: su propio `package.json`, su servidor y su `Dockerfile`.

## Arrancar

```sh
cd hr
npm install
cp .env.example .env        # y rellenar (la clave solo vive en el servidor)

# Opción 1: como en producción
npm run build && npm start  # http://localhost:8787

# Opción 2: desarrollo con recarga
npm run server              # 8787, tokens y SSE
npm run dev                 # http://localhost:5184, /api va al 8787
```

Sin variables también arranca: la web carga, Vera se pinta y chat y voz muestran un error legible
(«El chat no está configurado en el servidor (falta …)»).

Comprobación sin red en Chrome sin ventana (con `npm start` en marcha, sin variables): `npm run check`.
Deja capturas y trazas en `out/`.

## Qué hay

| Ruta | Qué es |
|---|---|
| `web/src/contract.ts`, `renderer.ts` | Copia exacta de `../web/src` |
| `web/src/lipsync.ts` | Copia de `../web/src`; único cambio: `CHAR_VISEME` exportado |
| `web/public/vera.riv` | Copia de `../web/public/vera.riv` |
| `web/public/frase-prueba.wav` | Frase en castellano hecha en local con `say -v Mónica` (macOS), para las pruebas sin red |
| `web/src/main.ts` | Interfaz: Chat/Voz, bucle por fotograma, panel de depuración, pruebas locales |
| `web/src/chat.ts` | Modo chat (`@happyrobot-ai/sdk/chat`) |
| `web/src/voice.ts` | Modo voz (`@happyrobot-ai/sdk/voice` + `livekit-client`), estados y fuentes de texto |
| `web/src/mouth.ts` | Lip sync: medidor de pista, (a) análisis, (b) guiado por texto |
| `web/src/syllables.ts` | Texto → sílabas aproximadas con su forma de boca |
| `web/src/loopback.ts` | WebRTC dentro de la página para probar con una pista remota sin servidor |
| `server/index.mjs` | Servidor Node sin más dependencia que el SDK: estáticos, tokens, SSE, límites |
| `tools/check.mjs` | Comprobación con `playwright-core` |

SDK: `@happyrobot-ai/sdk` 0.3.1 (fijado) y `livekit-client` 2.26.

## Variables de entorno

| Variable | Por defecto | Qué hace |
|---|---|---|
| `HAPPYROBOT_API_KEY` | — | Clave de la API. Solo en el servidor |
| `HR_CHAT_WORKFLOW_ID` | — | Workflow del chat |
| `HR_VOICE_WORKFLOW_ID` | — | Workflow de la voz |
| `HR_ENV` | `development` | `development`, `staging` o `production` |
| `HR_CLUSTER` | `eu` | `eu` o `us`. Se pasa también al cliente de chat del navegador (por defecto el SDK usa `us`) |
| `PORT` | `8787` | Railway lo pone solo |
| `CHAT_TOKEN_TTL_SECONDS` | 900 | El chat lo renueva solo por el WebSocket (`getToken`) |
| `VOICE_TOKEN_TTL_SECONDS` | 600 | LiveKit no renueva: es la duración máxima de una llamada |
| `CHAT_TOKENS_PER_IP_HOUR` | 30 | Incluye las renovaciones |
| `VOICE_TOKENS_PER_IP_HOUR` | 6 | Llamadas por IP y hora |
| `VOICE_TOKENS_GLOBAL_HOUR` | 60 | Tope total de llamadas por hora |

Si falta algo, `GET /api/config` lo dice, y `/api/chat/token` y `/api/voice/token` responden 503 con el motivo.

## Servidor

- `POST /api/chat/token` → `client.chat.createToken({ workflow_id, env, ttl_seconds })` → `{ token, expires_at, cluster }`.
- `POST /api/voice/token` → `client.voice.createToken({ workflow_id, env, ttl_seconds })` → `{ url, token, room_name, run_id }`.
  Apunta el `run_id` con la IP que lo pidió.
- `GET /api/voice/stream?run_id=…` → SSE. Solo para `run_id` emitidos por este proceso, para la misma IP, uno a la vez y
  mientras dure el token. Busca la sesión con `client.runs.getSessions(run_id)` cada segundo durante 30 s como mucho y
  reenvía `client.sessions.stream(session_id)` tal cual: evento `hr` con `{ event, data }`, más eventos `estado` propios.
- Límites en memoria (un solo proceso). La IP sale de `X-Real-IP` o de la última entrada de `X-Forwarded-For`: **sin
  comprobar en Railway** qué cabecera pone su proxy.
- La web es pública y sin contraseña (decisión del usuario): lo único que frena el gasto son los límites y los TTL.

## Chat

`HappyRobotChatClient` con WebSocket. La sesión se crea con el primer mensaje (no antes, para no gastar).
Vera no habla en chat: visema 0 siempre. Estados: **escuchando** mientras se escribe (vuelve a reposo a los 1,8 s sin
teclear), **pensando** desde el envío hasta el primer trozo, **hablando** mientras llega la respuesta (dispara los gestos
del `.riv`) y reposo 0,7 s después del final. Emoción por palabras clave y mirada por estado, como en `../web`.

Los tipos no dicen si `response-chunk` trae el trozo nuevo o el texto acumulado: se aceptan las dos formas y el panel
dice cuál llegó.

## Voz y lip sync

`HappyRobotVoiceClient.connect()`; luego, sobre `connection.room` (LiveKit):

- **Pista del agente** → analizador propio (`TrackMeter`, ventana ~21 ms a 48 kHz, suavizado 0,3) con un `<audio>`
  silenciado propio con la misma pista (remedio al problema de Chrome con audio remoto de WebRTC en WebAudio).
- **Micro** → otro analizador. Solo cuenta si el agente calla.
- **Estados:** hablando si suena el agente; «pensando» deducido: el usuario habló ≥ 250 ms y calla 450 ms → pensando
  hasta el primer audio del agente (máximo 12 s); si no, escuchando. Se mide fin de usuario → audio del agente.

Lip sync en dos capas detrás de una interfaz común (`MouthSource`: visema o `null`):

- **(a) Análisis:** la heurística de formantes de `lipsync.ts` sobre la pista remota. Siempre disponible.
- **(b) Guiado por texto:** si llega el texto de lo que dice el agente, se parte en sílabas (mapa carácter→visema de
  `lipsync.ts`) y cada arranque de energía del audio avanza una sílaba: consonante de arranque 55 ms y luego la vocal;
  silencio → X. Tras una pausa de más de 200 ms, si la siguiente puntuación está a ≤ 3 sílabas, salta a ella
  (resincroniza). Si se acaba el texto y sigue sonando, decide (a).
  Turnos: 700 ms de silencio cierran un turno del agente y se tira lo que sobre del texto.
  Texto tardío: si el primer texto de un turno llega más de 500 ms después de que empiece a sonar, ese turno va con (a).
  Si llega en los 3 s siguientes a un turno que no tuvo texto, se da por texto de ese turno y se descarta.
  Si dos fuentes traen el mismo texto, vale la primera que llegó en ese turno.
  Umbrales en `tuning` (`mouth.ts`), ajustables en caliente desde la consola: `__hr.tuning.RISE = 0.04`.

Fuentes de texto, todas activas a la vez; el panel cuenta cuál llega:

1. `RoomEvent.TranscriptionReceived` de LiveKit (marcado como obsoleto en livekit-client 2.26).
2. Text streams con el tema `lk.transcription` (la forma actual de LiveKit Agents).
3. SSE del servidor (`/api/voice/stream`), mensajes de la sesión con rol distinto de usuario/sistema/herramienta.

Además se cuentan los temas del canal de datos de LiveKit (`RoomEvent.DataReceived`), por si el agente manda algo más.

Al salir del modo Voz se cuelga. El chat sigue abierto al cambiar de modo.

## Qué está verificado (sin red, 08/12/2026)

Con `npm run check`, Chrome sin ventana, este Mac, servidor sin variables:

- Compila (`tsc` sin errores, `vite build` bien). La página carga sin errores de consola (solo los 503 esperados),
  Vera se pinta, 60 fps.
- «Frase de prueba» mueve la boca (visemas 0, 1, 2, 3, 4, 5, 6, 8).
- Chat: escribir → escuchando; enviar sin servidor configurado → burbuja de error legible y vuelta a reposo.
  Con respuesta **simulada** (llamando a los manejadores): pensando → hablando con el primer trozo, boca en 0 todo el
  rato, burbuja en streaming, reposo 0,7 s después del final.
- Voz: el cambio Chat/Voz funciona en los dos sentidos; llamar sin servidor configurado → error legible, el botón vuelve.
- Lip sync con `frase-prueba.wav` (6,5 s, 37 sílabas según `syllables.ts`) enviado por **WebRTC dentro de la página**
  (pista remota, como la del agente):
  - **Problema de Chrome con audio remoto en WebAudio: no se reproduce** en este Chrome: sin el `<audio>` propio el
    analizador también recibe señal (nivel máximo 0,98). El `<audio>` silenciado se deja como seguro.
  - (a) Análisis: abre en todos los fotogramas con voz; cierra en el 60 % de los fotogramas marcados como silencio (los
    huecos cortos entre sílabas no llegan a cerrar, por el suavizado). Las vocales salen casi siempre «F» (u): con esta voz
    la banda de 180–420 Hz domina. Se probó a bajar el nivel de entrada 6, 12 y 18 dB: no cambia. La heurística es la de
    `../web` sin tocar; aquí acierta abrir y cerrar, no las vocales.
  - (b) Texto + ritmo, texto 300 ms antes del audio: 29 arranques para 37 sílabas, 3 resincronizaciones, 5 sílabas
    sobrantes al final; variedad de formas (B, C, D, E, A, H) en vez de casi todo F. Con el texto a +100 ms de empezar
    el audio, salta las sílabas ya sonadas y sigue (28 usadas). Con el texto a +1,4 s, se descarta y decide (a).
  - Se pierden sílabas unidas por consonantes sonoras sin bajada de energía («Ho-la», «zo-na»); la resincronización en
    la puntuación lo compensa. Los umbrales están ajustados con esta única voz sintética.
  - Ráfagas sintéticas por el WebRTC local (n=12): abrir mediana 84 ms (76–89), cerrar 171 ms (160–177), medidos desde
    que el audio entra en el WebRTC. El audio tarda ~60–70 ms en salir del WebRTC local, y el `<audio>` que suena va con ese
    mismo retraso: respecto a lo que se oye, ~20 ms al abrir y ~105 ms al cerrar, como la toma propia de `../web`.
- El servidor sin variables: `/api/config` lo explica, los tokens responden 503, el SSE responde 404 a un `run_id`
  desconocido, rutas con `..` no salen de `dist/`. Instalación de producción (`npm ci --omit=dev`) arranca y sirve la web.
  **El `Dockerfile` no se ha construido**: Docker no estaba en marcha en este Mac.

## Qué NO está verificado (todo lo que necesita un chat o una llamada real)

Mirar en la primera prueba real, con el panel de depuración abierto:

1. **Chat:** que `createToken` + `createSession` + WebSocket funcionen con el cluster `eu`; si `response-chunk` es
   incremental o acumulado (panel: «chat trozos»); si llega `response-start`; la latencia envío → primer trozo;
   la renovación del token (`getToken`) con TTL corto.
2. **Voz:** que la llamada conecte y el agente se oiga; que `TrackSubscribed` dé la pista del agente y el nivel
   («agente») se mueva; el micro real (aquí solo micro falso); la cancelación de eco.
3. **Texto:** cuál de las tres fuentes llega (panel: «llegó») y **cuándo** respecto al audio (panel: «texto», en ms desde el
   inicio del turno; negativo = antes). Si ninguna llega a tiempo, el lip sync es solo (a).
4. **SSE:** la forma real de `runs.getSessions` (se lee `data[0].id` o `data[0].session_id`); si la sesión aparece antes
   de 30 s; los nombres de los eventos y los roles (panel: roles); si los mensajes llegan troceados o enteros; si
   `is_filler` trae relleno que no se dice.
5. Si los turnos (700 ms) y el «pensando» deducido casan con el ritmo real del agente; interrupciones.
6. Cabecera de IP real en Railway (para los límites). Safari, móvil.
7. Coste: cada llamada y cada chat gastan créditos de HappyRobot.

## Desplegar (no hecho)

`hr/Dockerfile` compila la web y arranca el servidor. En Railway, servicio nuevo con raíz `hr/` (o `railway up` desde
`hr/`) y las variables de arriba en el servicio. El `.dockerignore` deja fuera `.env`, `node_modules`, `dist` y `out`.

## Publicado y primera prueba real (08/12/2026)

- **Web:** https://vera-production-686eab00.up.railway.app — Railway, proyecto `voltio-chat-pruebas`, servicio `vera`.
  Abierta, sin contraseña (decisión de la usuaria). La clave de HappyRobot es una referencia a la del servicio `chat`
  del mismo proyecto (`${{chat.HAPPYROBOT_API_KEY}}`); no está en ningún archivo. Republicar desde `hr/`:
  `railway up --ci -p 352e95b2-3456-4464-9a74-274c7437fc97 -e production -s vera`.
- **HappyRobot** (carpeta de Voltio, modo Classic, solo entorno development, rama `main` de cada uno):
  - «Vera · Chat (Voltio, personaje animado)» `01a254e2-0210-740c-b162-154d2834edcd`: reglas del prompt v2 de Voltio Chat
    con la identidad de Vera, `fast-gpt-5.4`, sesión de 30 min como máximo.
  - «Vera · Voz (Voltio, personaje animado)» `01a254e2-2cd1-78d1-83fd-22a1e978eb30`: llamada web, voz «Clara HR»,
    mismas reglas adaptadas a voz (frases cortas, sin listas, teléfono por grupos), 5 min como máximo.
  - Componente de prompt «Conocimiento Voltio» (v1), compartido por los dos: la sección `<conocimiento>` del prompt v2,
    literal salvo 17 espacios duros que quedaron como espacios normales.
  - El prototipo «Voltio Chat» no se ha tocado.
- **Prueba real** (`node tools/real_check.mjs URL [wav]`, gasta créditos; Chrome sin ventana, micro = WAV grabado con `say`):
  - Chat: responde con la base y respeta la regla de no dar precios. ~6 s el primer mensaje, conexión incluida.
    Corregido un fallo: `connect()` vuelve antes de abrir el WebSocket; ahora se espera a `onConnected`.
  - Voz: conecta, saluda, entiende la pregunta y contesta en corto. 1,2 s de fin de habla a respuesta.
  - **HappyRobot no da visemas ni alineación.** La transcripción de LiveKit no llega (0 eventos) y el texto por SSE llega
    3,3–4,6 s tarde, así que el guiado por texto no se usa: la boca va solo por análisis de audio.
  - Con la heurística fija salía casi siempre «o/u». Se añadió `adaptiveClassifier()` (cada banda contra su media
    en esa voz). Reparto en la segunda llamada: u 74, a 43, o 27, e 22 muestras. Reparte formas, no reconoce fonemas.
- **Sin verificar:** nadie ha visto la boca a la vez que suena; micro real, eco, interrupciones, Safari y móvil;
  si el fondo de la llamada queda de verdad en silencio (el medidor del agente no baja de 0,05 entre frases);
  las 54 pruebas del prompt de Voltio Chat no se han pasado sobre estos dos workflows.

### Panel de depuración solo con `?debug` (08/12/2026)

La web publicada sale limpia (personaje, Chat/Voz y la caja de texto). El panel de depuración solo aparece añadiendo
`?debug` a la URL: `https://vera-production-686eab00.up.railway.app/?debug`. Para compartir, la URL sin parámetro.

El agente de voz va sin ruido de fondo (antes sonaba el ambiente de call center).

### Fallo de voz en un iPhone y registro de errores del cliente (08/12/2026)

En la primera prueba del grupo, un iPhone (Safari 27.2, con relay privado de iCloud) pidió token de voz dos veces y la
llamada no llegó a existir en HappyRobot. No es el micrófono denegado: ese caso sí crea la llamada (reproducido). Causa
sin determinar. Cambios:

- El navegador manda los errores de voz a `POST /api/log` (fase, mensaje y tipo de error; nada del usuario). Salen en
  los logs de Railway como `[cliente] {...}`: es donde mirar la próxima vez que a alguien le falle.
- El contexto de audio se crea dentro del gesto, antes de pedir el token, y no se espera a `resume()` sin límite.
- La conexión se corta a los 20 s con un mensaje claro; los errores se muestran en castellano.
- `/api/voice/stream` ya no exige la misma IP que pidió el token: el relay de iCloud la cambia entre peticiones.

### Cambio a los flujos de Voltio (09/12/2026)

La web deja de usar «Vera · Chat» y «Vera · Voz» y usa los dos flujos que se quedan (comparación del 09/12/2026: mismo
conocimiento). **No cambia el código**: el flujo se elige solo con dos variables del servidor.

| Variable | Antes (Vera ·) | Ahora |
|---|---|---|
| `HR_CHAT_WORKFLOW_ID` | `01a254e2-0210-740c-b162-154d2834edcd` «Vera · Chat» | `01a2518b-2ff7-743e-820a-04bc051f7094` «Voltio Chat (prototipo)» |
| `HR_VOICE_WORKFLOW_ID` | `01a254e2-2cd1-78d1-83fd-22a1e978eb30` «Vera · Voz» | `01a25aa7-aec0-751d-94e7-4c6e03476ca7` «Voltio · Voz (prototipo, personaje animado)» |

`HR_ENV=development` y `HR_CLUSTER=eu` siguen igual. Comparado en HappyRobot (lectura, versiones desplegadas en development):

- **Dominios:** «Voltio Chat» solo tiene la landing de pruebas y `localhost:3417`; la web de Vera no está. Da igual: el chat
  por token de API funciona desde un origen no registrado (probado desde `localhost:8788`). No hace falta tocar HappyRobot.
- **Datos al abrir sesión:** la web no manda ninguno (`createSession()` vacío) y ningún prompt usa variables de sesión.
- **Voz:** el nodo de voz es igual en los dos (agente «Vera», voz Ana HR, español, sin ruido de fondo, 300 s máximo).
  El trigger «Web call» pide autenticación en los dos; el token del servidor la cubre.
- **Inactividad del chat:** «Vera · Chat» tenía 10 min de inactividad y 30 de máximo; «Voltio Chat» usa los valores por
  defecto (una sesión se cerró a los 2 min). Si se cierra, la web dice «La conversación se ha cerrado» y el siguiente
  mensaje abre otra sesión, sin el contexto anterior. Cambiarlo afectaría también a la app: decisión aparte.
- **Identidad:** el prompt de «Voltio Chat» habla como «el asistente de Voltio» (sin nombre); el de voz es Vera. Los dos
  dicen que atienden dentro de la app de Voltio: en esta web hablarán como si estuvieran en la app. Es lo esperado.

Prueba local (09/12/2026, `node tools/real_check.mjs`, servidor en 8788 con la clave inyectada por `railway run`):
chat contestó en 7 s (sin precios, explica Voltio Rent); voz conectó, saludó («Hola, soy Vera, de Voltio») y contestó;
la sesión de voz salió en el despliegue `bf3afee` de «Voltio · Voz».

Publicado el 09/12/2026 con el visto bueno de Jose: cambiadas las dos variables del servicio `vera` (Railway redesplegó
solo, sin `railway up`). Prueba contra la web publicada: chat bien (8 s, sin precios, explica Voltio Rent); dos llamadas
al despliegue `bf3afee` de «Voltio · Voz», Vera saluda y en la segunda contesta a la pregunta. En la primera llamada no
llegó ningún mensaje por SSE (en la segunda sí, 4): intermitente, sin causa encontrada; no afecta a la boca, que va por
audio. Al colgar el agente, Chrome anota errores de cierre del canal de datos de LiveKit (`ROOM_DELETED`): inofensivos.
Ya nada de esta web usa «Vera · Chat» ni «Vera · Voz».

Archivados el 09/12/2026 (a petición de Jose): HappyRobot no tiene «archivar flujo», así que se desactivó el despliegue de
development de los dos (`035ab84` del chat y `0fbdc89` de la voz; ya no atienden en ningún entorno) y se renombraron a
«[Archivado] Vera · Chat (Voltio, personaje animado)» y «[Archivado] Vera · Voz (Voltio, personaje animado)». Siguen en la
carpeta «Playground - Jose Zerpa» con su historial y sus prompts; se puede deshacer volviendo a desplegar y quitando el
prefijo. El componente «Conocimiento Voltio» no se ha tocado.
