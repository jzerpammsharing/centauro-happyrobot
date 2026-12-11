# Aprendizajes: personaje animado con chat y voz sobre HappyRobot

Lo aprendido al montar la web de demostración de Vera (`servicios/vera-demo/`), escrito para quien quiera repetirlo
con otro personaje, otro cliente u otro flujo. El detalle técnico y las medidas están en
`servicios/vera-demo/README.md`; aquí va lo que conviene saber antes de empezar.

Fechas: 08/12/2026 a 11/12/2026. Todo se hizo contra el entorno development.

## 1. Qué se puede reutilizar tal cual

| Pieza | Dónde | Para qué sirve fuera de Vera |
|---|---|---|
| Servidor de tokens | `servicios/vera-demo/server/index.mjs` | Emite tokens de chat y de voz con la clave en el servidor, sirve la web, limita por IP y recoge errores del navegador. Solo depende del SDK de HappyRobot |
| Cliente de chat | `web/src/chat.ts` | Chat por WebSocket con el SDK, con la espera correcta a la conexión |
| Cliente de voz | `web/src/voice.ts` | Llamada web (SDK + LiveKit), estados de la conversación, arranque que funciona en iPhone |
| Boca por audio | `web/src/mouth.ts`, `lipsync.ts` | Mueve la boca de cualquier personaje a partir de la pista de audio del agente |
| Pruebas sin ventana | `tools/check.mjs`, `tools/real_check.mjs` | Comprobación en Chrome sin ventana, sin red y con conversación real |

**Cambiar de flujo no toca código:** el flujo se elige con dos variables del servidor (`HR_CHAT_WORKFLOW_ID` y
`HR_VOICE_WORKFLOW_ID`). Así se pasó de los flujos «Vera ·» a los de Voltio el 09/12/2026 (D-017).

**Cambiar de personaje** es cambiar el `.riv` y respetar el contrato de cinco números (`web/src/contract.ts`):
`viseme` 0–8, `state` 0–3, `emotion` 0–3, `lookX`, `lookY`. La web solo habla con esos cinco valores. El `.riv` de
Vera se genera en otro proyecto (`personaje2d`, fuera de este repo); aquí solo está el archivo compilado.

## 2. Montaje mínimo

1. El navegador nunca ve la clave de HappyRobot. Pide un token al servidor y con él abre el chat o la llamada.
2. El servidor guarda la clave en una variable de entorno (Railway o `.env` local, nunca en el repo).
3. La sesión de chat se crea con el primer mensaje, no al cargar la página, para no gastar.
4. Como la web es pública y sin contraseña, lo único que frena el gasto son los límites por IP y hora y la
   duración de los tokens. Antes de compartir una web así fuera del equipo, ponerle contraseña o lista de permitidos.

## 3. HappyRobot: lo que no es evidente

- **Guardar no es desplegar.** Después de `commit_branch` hay que hacer `create_deployment` contra el entorno.
  Hasta entonces el flujo sigue atendiendo con la versión anterior.
- **Cluster.** El SDK usa `us` por defecto; este espacio es `eu`. Hay que pasarlo también al cliente de chat del
  navegador, no solo al servidor.
- **`connect()` del chat vuelve antes de que el WebSocket esté abierto.** Hay que esperar a `onConnected` antes
  de enviar. Sin eso, el primer mensaje se pierde.
- **El chat por token funciona desde un origen no registrado** en los dominios del flujo (probado desde
  `localhost`). No hizo falta tocar la lista de dominios.
- **La llamada de voz solo existe en HappyRobot cuando el navegador entra en la sala.** Una petición de token sin
  run asociado significa que falló antes de conectar. Con el micrófono denegado, en cambio, sí se crea un run de
  medio segundo.
- **El token de voz no se renueva** (LiveKit): su duración es la duración máxima de la llamada. El de chat sí se
  renueva solo.
- **HappyRobot no da visemas ni alineación de audio y texto.** La transcripción de LiveKit no llegó (0 eventos) y
  el texto de la sesión por SSE llega entre 3 y 5 segundos después del audio. La boca tiene que ir por análisis
  de audio.
- **Para una demo interna sin avisos ni ambiente:** en el nodo de voz, fondo «No background noise», sin grabación
  y sin mensaje de grabación. El aviso de «llamada con inteligencia artificial» sale de esa configuración, no del
  prompt.
- **El modelo se cambia con `suggest_model`**, no editando la configuración del nodo.
- **El modelo importa mucho en voz.** Con `gpt-4.1` se vio un run con unos 22 s entre pregunta y respuesta; el
  flujo que se queda usa `fast-gpt-5.4` (D-018). En chat, `fast-gpt-5.4` respondió en unos 3 s de forma estable.
- **El conocimiento como componente de prompt** («Conocimiento Voltio») permite que chat y voz lean lo mismo.
- **No existe «archivar flujo».** Se desactiva el despliegue y se renombra con el prefijo «[Archivado]».
- **Inactividad de la sesión de chat.** Con los valores por defecto una sesión se cerró a los 2 minutos. Al
  cerrarse, o al recargar la página, el siguiente mensaje abre una sesión nueva sin el contexto anterior. En las
  pruebas un usuario contestó a una oferta de Vera en una sesión nueva y Vera ya no sabía de qué hablaba.

## 4. Voz en el navegador, sobre todo en iPhone

En la primera prueba con el grupo, un iPhone con Safari y relay privado de iCloud pidió token dos veces y la
llamada no llegó a existir. La causa no se determinó. Con estos cambios, una llamada desde el mismo tipo de iPhone
funcionó esa misma noche (no consta que fuera la misma persona):

- Crear el contexto de audio **dentro del gesto del usuario, antes de pedir el token**. Si se crea después de
  una petición de red, Safari puede dejarlo suspendido.
- No esperar a `resume()` sin límite: darle 1,5 s y seguir.
- Cortar la conexión a los 20 s con un mensaje claro, en vez de dejar el botón colgado.
- **No atar nada a la IP del cliente.** El relay privado de iCloud cambia la IP entre peticiones del mismo
  navegador; la comprobación «misma IP que pidió el token» rechazaba a usuarios legítimos.
- **Registrar los errores del navegador en el servidor** (`POST /api/log`: fase, mensaje y tipo de error, nada del
  usuario). Sin eso, un fallo en el móvil de otra persona no deja rastro en ningún sitio.
- Mostrar los errores en castellano y con causa (micrófono denegado, sin micrófono, micrófono ocupado, tiempo
  agotado).
- Al colgar el agente, Chrome anota errores de cierre del canal de datos (`ROOM_DELETED`): son inofensivos.

## 5. Boca (lip sync)

- Con la heurística fija de bandas, casi todo salía como «o/u» con la voz de HappyRobot. Lo que funcionó fue
  comparar cada banda con su propia media en esa voz (`adaptiveClassifier()`): reparte las formas de boca, pero no
  reconoce fonemas.
- El guiado por texto (sílabas que avanzan con cada arranque de energía) está escrito y medido con una frase
  local, pero no se usa en llamadas reales porque el texto llega tarde.
- Se deja un `<audio>` silenciado con la misma pista como seguro ante el fallo conocido de Chrome con audio
  remoto en WebAudio, aunque no se reprodujo.
- Nadie ha validado todavía la boca mirándola a la vez que suena con criterio de animación.

## 6. Cómo comprobar sin engañarse

- **El panel de navegador integrado de la herramienta frena la animación** cuando queda oculto. Para verificar,
  Chrome sin ventana con `playwright-core` (`npm run check`).
- `tools/real_check.mjs` hace un chat y una llamada reales con un WAV como micrófono. **Gasta créditos.**
- El panel de depuración de la web solo aparece con `?debug` en la URL; la URL sin parámetro es la que se comparte.
- Lo que solo se ha medido y nadie ha oído o visto hay que decirlo como tal.

## 7. Cómo revisar las pruebas de otras personas

1. En HappyRobot, listar los runs del flujo desde una fecha y abrir el nodo del agente de cada uno para leer la
   conversación.
2. En Railway, los logs HTTP del servicio filtrados por las rutas de token (`/api/chat/token`,
   `/api/voice/token`) y `/api/log` dan la hora, el navegador y la IP de cada prueba. Sirve para contar personas
   distintas y para ver llamadas que no llegaron a existir.
3. Los errores del navegador salen en los logs de despliegue como `[cliente] {...}`.
4. Cada dato que da el bot se comprueba buscando en el prompt de la versión desplegada. En la primera revisión,
   varias «invenciones» aparentes resultaron estar en la base de conocimiento.
5. Las IP, nombres y teléfonos no se copian al repo.

Resultado del 08/12/2026 (flujos «Vera ·», ya archivados): al menos tres personas, 13 chats y 2 llamadas
completadas; ninguna respuesta incorrecta ni regla rota; chat en torno a 2,8 s por respuesta.

## 8. Pasos para repetirlo con otro flujo o personaje

1. Copiar `servicios/vera-demo/` y poner el `.riv` nuevo en `web/public/` (mismo contrato de cinco números).
2. `cp .env.example .env`, rellenar la clave y los dos identificadores de flujo, `npm install`, `npm run build`,
   `npm start`. Sin variables también arranca y explica qué falta.
3. Comprobar con `npm run check` (sin red) y luego una prueba real.
4. Publicar en Railway como servicio nuevo con raíz en la carpeta y las variables en el servicio. El `Dockerfile`
   compila la web y arranca el servidor.
5. Antes de compartir: límites revisados, y contraseña si sale del equipo.

## 9. Sin resolver

- La causa del fallo de voz del primer iPhone.
- La cabecera con la IP real detrás del proxy de Railway no está comprobada; los límites por IP dependen de ella.
- Micrófono real con eco, interrupciones y Safari de escritorio, sin probar a fondo.
- Los mensajes por SSE no llegaron en una de dos llamadas del 09/12; intermitente, sin causa.
- El `Dockerfile` se construye en Railway; no se ha construido en local.
