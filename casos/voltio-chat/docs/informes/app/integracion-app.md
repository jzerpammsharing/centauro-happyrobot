# Voltio: integrar el chat de HappyRobot en la app sin Agentforce ni Bring Your Own Bot

Fecha: 07/12/2026. Análisis de solo lectura (repo Android en `develop`, commit `79f3d929` del 04/12/2026; documentación
pública de HappyRobot; landing de pruebas en `casos/voltio-chat/servicios/landing/`). No se ha cambiado nada en ningún repo, en
HappyRobot ni en Salesforce.

Marcas: **[C]** comprobado en el código o en la documentación; **[I]** inferencia o propuesta.

## Resumen

- **Hoy [C]:** la app Android abre el chat con el SDK nativo de Salesforce In-App Messaging
  (`com.salesforce.service:messaging-inapp-ui` 1.10.2), envuelto en el módulo `lib-salesforce-messaging` y montado
  desde `app-voltio` (pantalla del menú y botón flotante). Le pasa nombre, apellido, el `ContactId` de Salesforce y la
  pantalla de origen como datos ocultos **sin verificación de identidad** (`isUserVerificationRequired = false`).
- **HappyRobot [C]:** tiene una API de chat pensada para un frontal propio: el servidor crea un token de chat (JWT de
  vida corta, limitado al workflow, con datos del cliente firmados dentro), el cliente crea la sesión y conversa por
  WebSocket con respuestas en trozos (streaming). La landing de pruebas ya lo usa de punta a punta.
- **Recomendación [I]:** opción **(a)**: pantalla nativa en Compose (y SwiftUI en iOS) + un endpoint en el backend de
  Voltio que valida la sesión de la app y emite el token de chat con la identidad del cliente dentro. La app conversa
  por WebSocket directamente con HappyRobot usando ese token; la clave nunca sale del servidor. Se gobierna con una
  decisión de servidor por usuario más un interruptor remoto, y el chat de Salesforce sigue intacto hasta el final.

---

## 1. Cómo está hoy el chat en la app Android

### 1.1 Con qué se abre y dónde vive [C]

| Pieza | Dónde | Qué hace |
|---|---|---|
| SDK | `gradle/libs.versions.toml:82,191` (`salesforceMessaging = "1.10.2"`, `com.salesforce.service:messaging-inapp-ui`); bundle `module-lib-salesforce-messaging` en `:342-353` (incluye también `salesforce-mobile-sdk` 13.2.1). Aparece además en el bundle `other` (`:221-223`) | SDK nativo de Salesforce Messaging for In-App (Enhanced Chat). No es WebView |
| Módulo | `lib-salesforce-messaging/` (Android library con paquetes `commonMain`/`androidMain` dentro de `src/main/java`; no es un módulo KMP real). Incluido en `settings.gradle.kts:17` | Configuración del SDK, interfaz propia en Compose que sustituye componentes del SDK (`feature/ui/replacement/*`), estado de sesión, botón flotante |
| Cliente del SDK | `lib-salesforce-messaging/.../androidMain/config/SalesforceMessaging.kt:45-67` | `CoreConfiguration(serviceAPI, organizationId, developerName, isUserVerificationRequired, remoteLocaleMap)`, `UIClient`, `ConversationClient` por `conversationId` |
| Adjuntos | `SalesforceMessaging.kt:56` | `AttachmentConfiguration(endUserToAgent = false)`: el cliente **no** puede mandar adjuntos |
| Fábrica | `.../androidMain/config/SalesforceMessagingFactory.kt:14-41` | Un cliente por `conversationId` |
| Integración en la app | `app-voltio/build.gradle.kts:236` (`implementation(project(":lib-salesforce-messaging"))`); DI en `app-voltio/.../di/KoinModules.kt:226-251, 263, 330-344` | `DefaultSalesforceMessagingConfig` lee de `BuildConfig`; interfaz propia `VoltioChatbotUI` con el teléfono de soporte |
| Entornos | `app-voltio/build.gradle.kts:40-45` (por defecto: org `00DS800000Evfck`, deployment `voltioChatForApp`, sandbox `dev2`; hay comentada una prueba `VoltioChatIAAgent`) y `:103-105` (flavor `production`: org `00D68000000XlDy`, deployment `VoltioChatApp`) | Los flavors `development` e `internal` (`:85-95`) hablan con el sandbox; `production` con la org de producción |

### 1.2 Qué datos del usuario le pasa [C]

- `app-voltio/.../features/chatbot/config/VoltioSalesforceHiddenPreChatDataProvider.kt:12-36`: nombre
  (`UserSession` o preferencias), apellido (deducido del nombre completo), `contactId` = `prefs.salesforceId` y
  `origin` = `screen:<código>`. Si no hay nombre usa «Usuario» (`:49`).
- Se mandan como campos ocultos `Name`, `FirstName_c`, `LastName_c`, `ContactId_c`, `Origin_c`
  (`SalesforceMessaging.kt:21-25, 85-96`).
- El `salesforce_id` llega en la cuenta del backend (`data/api/models/Account.kt:19`; se guarda en
  `data/security/StorageService.kt:438`).
- Pantalla de origen: `features/chatbot/mapper/ChatbotScreenCodeMapper.kt:10-25` (`home`, `voltio_rent`, `menu`,
  `other`). Hay además un mensaje de contexto `[screen:<código>]` opcional
  (`lib-salesforce-messaging/.../commonMain/screen/ChatbotScreenContextFormatter.kt:6-10`), apagado por defecto.
- Idioma: fijo, `es-ES → es` y por defecto `es` (`KoinModules.kt:342-343`).
- **No hay contexto de viaje ni de reserva**: solo la pantalla.
- **Verificación de identidad apagada**: `isUserVerificationRequired = false` (`KoinModules.kt:339-340`), y el
  proveedor de verificación es un esqueleto que devuelve `"fakeToken"` (`.../feature/core/UserVerification.kt:20-22`).
  Consecuencia **[I]**: hoy el `ContactId` lo pone el cliente y Salesforce se lo cree; cualquiera que manipule la app
  podría presentarse como otro contacto. La alternativa nueva no debe heredar este hueco.

### 1.3 Puntos de entrada en la interfaz [C]

1. **Menú**: entrada «Chat» con contador de no leídos (`features/menu/compose/MenuScreen.kt:71-88, 279-284,
   311-316`) que navega a `chatbotFragment` (`res/navigation/nav_graph.xml:284-285, 543`). Pantalla de inicio propia
   con carrusel de destacados, teléfono y web de soporte (`features/chatbot/compose/ChatbotScreen.kt:85-115, 245,
   290`; carrusel por `api/v1/orders/featured-items`, `data/api/services/ChatbotApi.kt:17-21`).
2. **Botón flotante** global en `MainActivity.kt:709-736` (se oculta dentro del propio chat; puede ocultarse al
   terminar la conversación).
3. **Valoración al cerrar** la sesión: `MainActivity.kt:729-734` → `ChatbotRatingViewModel`
   (`features/chatbot/ChatbotRatingViewModel.kt:48-65`), con el `session_id` de Salesforce
   (`ChatbotFloatingButton.kt:262-270`).
4. **Cierre de sesión de usuario**: se reinicia el chat para que el siguiente usuario no vea la conversación anterior
   (`MainActivity.kt:587-590`).

### 1.4 Qué lo gobierna [C]

| Control | Dónde | Efecto |
|---|---|---|
| `chat_enabled` de la cuenta | `Account.kt:50` → `BaseRepository.kt:84` → `AndroidPreferences.kt:348-350` | El backend decide **por usuario** si ve el chat. Condición de la entrada de menú en `MenuScreen.kt:77-79` (junto con estar logado y el flag). **No está en el contrato** `docs/backend-api/api_voltio_apps.yaml` (no aparece) |
| `CoreFeatureFlags` | `core-feature-flags/src/commonMain/.../model/CoreFeatureFlags.kt:4-19` | `CHATBOT_ENABLED`, `CHATBOT_FLOATING_BUTTON_ENABLED`, `CHATBOT_FLOATING_BUTTON_HIDE_FINISHED`, `CHATBOT_SCREEN_CONTEXT_MESSAGE_ENABLED` |
| Fuentes de los flags | `CompositeCoreFeatureFlagProvider.kt` (gana la de mayor prioridad que dé valor); `LocalCoreFeatureFlagSource.kt:8-17` (prioridad 10, `BuildConfig`); `FirebaseRemoteConfigCoreFeatureFlagSource.kt:10-14` (prioridad 100, solo si el valor viene del servidor) | Firebase Remote Config puede apagar o encender el chat sin publicar versión |
| `BuildConfig` | `app-voltio/build.gradle.kts:46-49, 106-108` | Valores por defecto por flavor |

### 1.5 Contrato de backend relacionado [C]

`docs/backend-api/api_voltio_apps.yaml` (tag «Chat Rating»):

- `POST /api/v1/chat-rating/rate` (`:2403-2433`), cuerpo `ChatRatingScoreInput` {`session_id`, `score` 1–5}
  (`:8189-8201`).
- `POST /api/v1/chat-rating/comment` (`:2338-2369`), `ChatRatingCommentInput` {`session_id`, `comment`, `items`}
  (`:8156-8166`).
- `GET /api/v1/chat-rating/items` (`:2370-2402`), catálogo de motivos.
- `POST /api/v1/orders/featured-items` (`:2677`), carrusel de la pantalla de inicio del chat.
- No hay ningún endpoint de tokens de chat ni de proveedor de chat. El `session_id` de la valoración hoy es el de
  Salesforce **[I]**: el backend tendrá que saber de qué proveedor viene.
- Autenticación de la app: cabecera `Authorization: token <token>` (`core-network/.../interceptor/header/
  AuthHeadersInterceptor.kt:23-26`), más `lang`, `version` y `build`. Por el formato del token y los `operationId`
  el backend parece Django REST Framework **[I]**.

### 1.6 Otras apps [C]

- `app-operadores-voltio`: no tiene nada de chat.
- `app-telematics-sdk`: nada de chat.
- `app-centauro`, que nombra el `CLAUDE.md`, no está en esta copia del repo.
- Push: `commons/WWMMessagingService.kt` es de Marketing Cloud (`:17-18`), no del chat.
- iOS: su código no está en este equipo; no se ha podido comprobar cómo abre el chat.

---

## 2. Qué ofrece HappyRobot para un frontal propio

Base: `https://platform.eu.happyrobot.ai/api/v2` (cluster EU). Fuentes al final.

| Tema | Qué hay | Marca |
|---|---|---|
| Token de chat | `POST /chat/tokens` con la clave de API: `workflow_id`, `env` (`production` por defecto, `staging`, `development`), `ttl_seconds` (60 s a 24 h; 3.600 por defecto), `data` (variables del trigger), `callback_url` y `callback_headers` opcionales. Devuelve `token` y `expires_at` | [C] |
| Datos del cliente | `data` va **dentro del token** y llega al workflow como variables del trigger con el primer mensaje. El token lo firma HappyRobot: el cliente puede leerlo pero no cambiarlo sin invalidarlo | [C] lo primero (doc y notas de versión del 25/03/2026); [I] que no se pueda alterar (es un JWT firmado; confirmar con HappyRobot) |
| Sesión | `POST /chat/sessions` con el token → `session_id`. Toda la conversación va a esa sesión (un run). `POST /chat/sessions/{id}/close` la cierra y no se puede reanudar | [C] |
| Mensajes | WebSocket `wss://…/chat/sessions/{id}/ws?token=…`: el cliente manda `{type:"message", content, artifacts?}` y recibe `message-ack`, `response-start`, `response-chunk`, `response-end`, `session-closed`; renovación del token dentro del mismo socket (`token-refresh-required` → `token-refresh`). Alternativa REST: `POST /chat/sessions/{id}/messages` y la respuesta llega por WebSocket o como POST a `callback_url` (`{type, session_id, message_id, role, content, created_at}`, sin reintentos si no responde 2xx) | [C] |
| Streaming | Sí, por trozos en el WebSocket | [C] |
| Indicador «conectado» | Hay que esperar el evento `connected` antes de mandar: lo anterior se pierde sin error | [C] en la landing (README) |
| Historial | `GET /chat/sessions/{id}/history` (mensajes, estado, `started_at`, `last_activity`, adjuntos). Solo de una sesión; entre sesiones no hay historial por usuario en la API de chat | [C] lo primero; [I] lo segundo |
| Adjuntos | El SDK sube ficheros (`chat.uploadFile`, URL prefirmada + `POST /chat/upload/complete`) y se mandan como `artifacts`. El agente los lee si se activa el procesado de medios (OCR, audio), con coste en créditos | [C] |
| Fin de la conversación | Inactividad configurable (mínimo 1 minuto) con mensaje opcional y duración máxima | [C] |
| Widget | Script para webs en dominios registrados, transporte Pusher. No sirve para una app nativa salvo dentro de un WebView con una página en un dominio registrado | [C] |
| SDK | `@happyrobot-ai/sdk` solo en TypeScript (servidor y navegador). **No hay SDK nativo de Android ni de iOS** | [C] (la documentación solo lista el de TypeScript); confirmar con HappyRobot |
| Límites | 300 peticiones/min por organización en la API pública (ráfaga de 50); en las rutas de chat con token, 300/min por token (o por IP sin token). 429 al pasarse | [C] |
| Escalado a persona | Modo «Generic Webhook» en el agente de texto: avisa al empezar, por cada mensaje del cliente y al terminar; la persona contesta y devuelve el control por dos endpoints de entrada con secreto | [C] |
| Entornos | Development, staging y production por workflow; hace falta un despliegue en el entorno del token y la configuración de ese entorno en el nodo Inbound Text Agent | [C] (landing) |
| Clave | Necesita rol **Editor**; con Viewer, `/chat/tokens` da 404 | [C] (landing) |
| Dominios | El widget exige dominios registrados. Si la API de tokens/WebSocket comprueba el `Origin`, una app nativa no lo manda igual que un navegador | [C] lo primero; **sin comprobar** lo segundo |
| Datos | Cluster EU; residencia completa en la UE bajo petición; retención configurable por espacio y workflow (7 días a 1 año). La organización es responsable del tratamiento | [C] |
| SLA | La página de SLA solo mide voz (entrante y saliente); el chat no tiene disponibilidad publicada | [C] |

Estado actual del prototipo **[C]** (notas del 07/12/2026): desplegado en development; la landing en Railway habla
con él con una clave de rol Editor; respuestas en 4–6 s.

---

## 3. Opciones de integración

Flujo común de identidad para todas **[I]**: la app ya tiene un token de sesión del backend de Voltio
(`Authorization: token …`). Ese token es la única prueba fiable de quién es el cliente. Quien lo valida es un servidor;
de ahí sale el identificador de cliente (id de cuenta, `salesforce_id`, idioma) que entra en `data` del token de chat.
Nunca vale un identificador que mande la app en el cuerpo de una petición.

### (a) Pantalla nativa + intermediario propio

Dos variantes; la diferencia es quién sostiene el WebSocket.

**(a1) Emisor de tokens (recomendada).**

1. La app pide `POST /api/v1/support-chat/token` al backend de Voltio con su token de sesión.
2. El backend valida la sesión, comprueba que el usuario tiene el chat nuevo, y con la clave de HappyRobot crea el
   token de chat con `data` = {id de cuenta, `salesforce_id`, idioma, pantalla de origen y, si hace falta, el viaje
   activo}. TTL corto (15–30 min). Opcional: crea también la sesión y devuelve `session_id`.
3. La app abre el WebSocket con HappyRobot, espera `connected`, manda mensajes y pinta los trozos según llegan.
4. Cuando HappyRobot pide renovar el token, la app vuelve a pedirlo al backend y lo manda por el socket.

- **Clave:** solo en el backend (variable de entorno o gestor de secretos).
- **Identidad:** fiable; la pone el servidor y va firmada en el token.
- **Lo que ve la app:** el token de chat (limitado al workflow, caduca). Con él solo puede conversar como sí mismo.
- **Android:** módulo nuevo `feature-support-chat` (ver 3.1).
- **iOS:** misma pantalla en SwiftUI con `URLSessionWebSocketTask`, mismo endpoint de backend.
- **Servidor:** un endpoint (dos con la renovación), un ajuste por usuario y los secretos. Pequeño.
- **Esfuerzo:** medio (sobre todo la pantalla, que se puede copiar de la actual).

**(a2) Proxy completo.** La app solo habla con el backend de Voltio (REST para enviar y WebSocket o SSE propio para
recibir). El backend manda los mensajes a HappyRobot y recibe las respuestas por WebSocket o `callback_url`.

- Más control: se puede filtrar, guardar la conversación en la base de Voltio, aplicar límites por usuario y cortar
  al momento.
- Más coste: el backend tiene que mantener conexiones en tiempo real y escalar con ellas; con `callback_url` se pierde
  el streaming (llega la respuesta entera) y no hay reintentos.
- **Esfuerzo:** alto en servidor. Útil más adelante si hace falta guardar el historial o el traspaso a persona.

### (b) WebView con la landing evolucionada

1. La app abre un WebView a una página de Voltio (por ejemplo `chat.voltio.com`).
2. Paso de identidad: la app pide al backend un código de un solo uso de vida muy corta y abre la URL con él; la
   página lo canjea en su servidor por una cookie de sesión propia. Nunca el token de sesión de la app en la URL.
3. El servidor de la página emite el token de chat como en (a1) y la página habla con HappyRobot (lo que hace hoy la
   landing).

- **Clave:** en el servidor de la página.
- **Android e iOS:** casi nada (una pantalla con WebView y el canje del código).
- **Servidor:** la landing actual + canje del código + endpoint de códigos en el backend de Voltio.
- **Encaje con el `CLAUDE.md`:** malo para el producto final: la interfaz no usa `core-ui` ni los textos van en
  recursos; los temas, la accesibilidad, el teclado y el botón atrás dentro del WebView dan trabajo y se notan.
- **Esfuerzo:** bajo. Bueno como prueba interna rápida, no como solución.

### (c) Widget o SDK de HappyRobot

- **Widget [C]:** solo web, en dominios registrados, por Pusher. En una app es (b) con el script de HappyRobot en vez
  de la página propia, con menos control de la identidad (el widget no recibe `data` firmada desde un servidor
  propio de forma documentada) **[I]**.
- **SDK [C]:** solo TypeScript. Valdría en el servidor (para emitir tokens en Node) o en una página (b). **No hay SDK
  móvil**: en nativo hay que implementar el protocolo (es pequeño: tres llamadas REST y seis tipos de evento).
- **Conclusión:** no existe una opción (c) nativa; queda absorbida por (a) o (b).

### (d) La app llama directamente a HappyRobot

- Haría falta la clave de API en la app. Cualquiera puede extraerla del APK o del binario de iOS; con rol Editor
  (obligatorio para `/chat/tokens`) daría acceso a crear tokens de cualquier workflow de la organización y a leer o
  cambiar el espacio de HappyRobot. Además la identidad la pondría la propia app (falsificable) y los límites de
  300/min son de toda la organización.
- **Descartada.** Lo único «directo» aceptable es el WebSocket de (a1), con un token emitido por el servidor.

### 3.1 Cómo encaja (a1) con las reglas del repo Android [I]

| Regla del `CLAUDE.md` | Cómo se cumple |
|---|---|
| Taxonomía | `feature-support-chat` (flujo de negocio). No se mete en `lib-salesforce-messaging`, que es de un proveedor concreto. El nombre no debe atarse a HappyRobot: el proveedor es un detalle de `data/` |
| KMP | `commonMain`: modelos (`SupportChatMessage`, `SupportChatSession`), máquina de estados de la conversación, interfaz `SupportChatTransport`, casos de uso, `*UiState` en `presentation/state`, `*Ui` en `presentation/model`. `androidMain`: Retrofit para el token y OkHttp `WebSocket` para el transporte, DI de Koin, pantalla Compose. Igual que `feature-trips`, con paquetes `commonMain`/`androidMain` |
| Red y rutas | El token se pide por `NetworkCallExecutor` (`core-network/.../executor/NetworkCallExecutor.kt:7`), con `SupportChatApiRoutes` y `RetrofitSupportChatApi` en `data/remote/routing`. El WebSocket no es una llamada REST: `NetworkCallExecutor` no lo cubre; hay que documentarlo como excepción en el módulo y reutilizar el mismo `OkHttpClient` de `core-network` (no el `AuthHeadersInterceptor`: HappyRobot no debe recibir el token de Voltio) |
| Contrato | Añadir a `docs/backend-api/api_voltio_apps.yaml` el endpoint del token y el campo de cuenta que decide el proveedor; `chat_enabled` no está hoy en el contrato y conviene documentarlo a la vez |
| Compose | `Screen → Body(UiStateContent) → SuccessContent`, previews por estado (vacío, escribiendo, error, cerrado), componentes de `core-ui`, textos en `strings.xml`, `dimens.xml` |
| Estado | Un `SupportChatUiState` agregado |
| Legacy | En `app-voltio` solo cableado: DI, el destino de navegación y la elección de proveedor en el menú y en el botón flotante. La pantalla de inicio actual (carrusel, teléfono, web) se puede reutilizar si se saca su parte común; no hace falta tocar `lib-salesforce-messaging` |
| Tests | Proponerlos (máquina de estados, mapeo de eventos, renovación de token) y escribirlos solo con confirmación en ese turno |

### 3.2 Historial, notificaciones, adjuntos y sin conexión

| | (a1) | (a2) | (b) |
|---|---|---|---|
| Historial | De la sesión en curso con `GET /history` al volver a la pantalla o reconectar. Entre sesiones no hay (igual que hoy con el bot, que no reabre conversaciones viejas) **[I]** | El backend puede guardarlo todo y enseñarlo | Igual que (a1), dentro de la página |
| Notificaciones | No hacen falta para el bot (responde en segundos con la pantalla abierta). Para el traspaso a persona sí: el backend recibe la respuesta y manda un push por FCM/APNs | Las manda el backend | Difícil: la página no está viva fuera de la app |
| Adjuntos | Posibles con la subida de HappyRobot; hoy el chat actual no los permite (`SalesforceMessaging.kt:56`). Fuera de la primera versión | Pasan por el backend | Los da la página o el widget |
| Sin conexión | Nada que hacer: se muestra el estado, se desactiva el envío, se reintenta la conexión al volver la red y se ofrece teléfono y web de soporte (ya están en la pantalla actual). No hay cola de mensajes | Igual | Página de error del WebView |

### 3.3 Tabla comparativa

| | (a1) Nativa + emisor de tokens | (a2) Nativa + proxy completo | (b) WebView + landing | (c) Widget/SDK HR | (d) Directo con clave |
|---|---|---|---|---|---|
| Dónde está la clave | Backend de Voltio | Backend de Voltio | Servidor de la página | Servidor de la página | En la app (inaceptable) |
| Identidad fiable | Sí (firmada en el token) | Sí | Sí, con código de un solo uso | Sin forma documentada | No |
| Streaming | Sí | Solo con WS propio | Sí | Sí | Sí |
| Encaje con el repo | Bueno | Bueno | Malo | Malo | — |
| Android | Módulo nuevo y pantalla | Módulo nuevo y pantalla | WebView | WebView | — |
| iOS | Pantalla nueva | Pantalla nueva | WebView | WebView | — |
| Servidor | 1–2 endpoints | Conversación entera en tiempo real | Página + canje de código | Página | Ninguno |
| Control (límites, corte, registro) | Medio | Alto | Medio | Bajo | Nulo |
| Esfuerzo relativo | Medio | Alto | Bajo | Bajo | — |
| Uso | **Recomendada** | Evolución si hace falta | Solo prueba interna | No aporta | Descartada |

---

## 4. Convivencia y despliegue

### 4.1 Probar sin tocar el chat actual [I]

1. **Decisión en servidor por usuario.** Un campo nuevo en la cuenta (por ejemplo `support_chat_provider`:
   `salesforce` | `happyrobot`), junto al `chat_enabled` que ya existe (`Account.kt:50`). El mismo backend que emite
   el token lo comprueba: un usuario que no esté en el piloto no puede pedir tokens aunque manipule la app.
   Permite usuarios internos, listas y porcentajes (por ejemplo, hash del id de cuenta).
2. **Interruptor remoto** en `CoreFeatureFlags`: `FEATURE_FLAG_SUPPORT_CHAT_HAPPYROBOT_ENABLED`, por defecto `false`,
   gobernado por Firebase Remote Config (prioridad 100). Sirve para apagarlo para todos en minutos.
3. **Builds de prueba:** en los flavors `development` e `internal` una entrada aparte «Chat (prueba)» en el menú,
   apuntando al entorno development o staging del workflow; el chat de Salesforce sigue en su sitio.
4. La app elige proveedor en el menú y en el botón flotante: si el usuario está en el piloto y el flag está encendido,
   nativo de HappyRobot; si no, Salesforce como hoy.
5. Entorno del workflow por flavor: `development` (builds de desarrollo), `staging` (interna), `production` (tienda).
   Lo fija el backend en `env` del token, no la app.

### 4.2 Volver atrás [I]

- Apagar el flag remoto o cambiar el proveedor del usuario en el backend: la siguiente apertura del chat vuelve a
  Salesforce. Sin publicar versión.
- Para cortar al momento, el backend deja de emitir tokens (los ya emitidos caducan con su TTL; por eso TTL corto).
- La conversación en curso no se migra: el cliente empieza de cero en Salesforce.

### 4.3 Preparado para las herramientas futuras [I]

| Herramienta | Cómo |
|---|---|
| Crear casos en Salesforce | Desde el workflow, con la integración de Salesforce de HappyRobot y un usuario de integración con permisos mínimos sobre `Case` y lectura de `Contact`. El `salesforce_id` llega firmado en `data`, así que el caso se asocia al contacto correcto sin preguntarle. Cuidado con los flows de la org que saltan al crear casos o sesiones (ver `analisis-conexion.md`). Origen nuevo, por ejemplo «Chat HappyRobot», para medirlo aparte |
| Traspaso a persona | Sin canal de Salesforce: modo Generic Webhook. Opción ligera: crear un caso y decirlo en el chat (lo que hace hoy Agentforce v5). Opción completa: el backend de Voltio recibe los eventos de escalado, crea el caso o una tarea en la herramienta del equipo, y la persona contesta por el endpoint de entrada; el cliente recibe la respuesta por el mismo WebSocket y, si cerró la app, por push. Requiere decidir dónde contestan las personas: es la parte más cara y conviene posponerla |
| Cuenta y viajes | Herramientas del workflow que llaman a un API interno nuevo del backend de Voltio (servicio a servicio, con secreto propio), siempre filtrado por el id de cuenta que viene en `data` firmada, nunca por lo que diga el cliente en el chat. Solo lectura al principio |

---

## 5. Riesgos y requisitos no funcionales

### 5.1 Protección de datos [I] salvo lo marcado

- **Qué viaja a HappyRobot:** el texto que escriba el cliente (puede incluir matrícula, dirección, DNI, datos de
  pago aunque se le pida que no), y lo que se ponga en `data`. Recomendación: mínimo imprescindible (id de cuenta,
  `salesforce_id`, nombre de pila, idioma, pantalla); nada de email, teléfono o DNI en `data` mientras no haga falta.
- **Con legal:** HappyRobot como encargado de tratamiento (contrato y subencargados, incluidos los proveedores de
  modelos); residencia en la UE **[C: existe bajo petición]**; retención del workflow (proponer 30–90 días)
  **[C: configurable]**; aviso de que se habla con una IA (Ley de IA de la UE) y texto de privacidad en la pantalla;
  base legal; derecho de supresión (cómo borrar las conversaciones de un cliente); transferencias si algún modelo se
  sirve fuera de la UE.
- **Registro en Voltio:** si se guardan conversaciones en el backend (a2), entran en el mismo análisis.

### 5.2 Seguridad de la clave y del intermediario

- La clave necesita rol Editor **[C]**: es poderosa. Una clave solo para el chat, en el gestor de secretos del
  backend, rotación periódica, nunca en logs. Preguntar a HappyRobot si hay un rol mínimo para emitir tokens.
- El endpoint del token exige la sesión de la app, comprueba el proveedor del usuario, limita (por ejemplo 10 tokens
  por usuario y hora) y registra cada emisión.
- TTL corto (15–30 min) con renovación: limita el uso del token fuera de la app.
- No reenviar a HappyRobot el token de Voltio ni cabeceras de la app.

### 5.3 Abuso y límites

- Límites de HappyRobot **[C]**: 300/min por organización en la API (lo consumen las emisiones de tokens y
  sesiones) y 300/min por token en el chat. Con el volumen actual del chat (123 sesiones desde abril; 4 en noviembre,
  ver `analisis-conexion.md`) no es un problema; sí lo sería un bucle de reconexión mal hecho en la app.
- Coste: cada mensaje gasta créditos. Controles: longitud máxima de mensaje en la app y en el workflow, duración
  máxima de sesión, límite de sesiones por usuario y día en el backend, alerta de consumo en HappyRobot.

### 5.4 Latencia percibida

- 4–6 s por respuesta en la prueba de la landing **[C]**. Con streaming el cliente ve el texto empezar antes **[I]**.
- En la app: indicador de escritura en cuanto se manda (ya hay animación `chatbot_typing.lottie` en
  `lib-salesforce-messaging/src/main/res/raw/`; mover o duplicar en `core-ui` si se reutiliza), texto que va
  apareciendo con `response-chunk`, y aviso suave si pasan más de 15 s.
- Abrir la conexión (token + sesión + WebSocket) mientras el cliente está en la pantalla de inicio del chat, no al
  mandar el primer mensaje.

### 5.5 Disponibilidad

- No hay SLA publicado para el chat **[C]**.
- Si no se puede obtener token o el WebSocket no conecta en unos segundos, o una respuesta no llega en 30–45 s:
  mensaje claro («Ahora mismo no puedo responder»), botones de teléfono y web de soporte, y reintento. Opcional: caer
  al chat de Salesforce para ese cliente si el flag lo permite.
- Reconexión con espera creciente y tope; nunca en bucle.

### 5.6 Medición

Registrar (en analítica de la app y en el backend, sin texto de los mensajes en la analítica):

- aperturas de chat por proveedor, sesiones iniciadas, primer mensaje enviado, sesiones con respuesta;
- tiempo hasta el primer trozo y hasta la respuesta completa; errores de token, de conexión y de tiempo agotado;
- valoración al cerrar (reutilizar `/api/v1/chat-rating/*` añadiendo el proveedor) y comentarios;
- desde HappyRobot: resolución, derivaciones, casos creados, créditos por sesión;
- resultado de negocio: llamadas o correos del mismo cliente en las 48–72 h siguientes (contacto repetido) y casos
  creados por el chat frente a los del chat actual.

---

## 6. Recomendación

**Opción (a1):** pantalla nativa (Compose en Android, SwiftUI en iOS) que conversa por WebSocket con HappyRobot
usando un token de chat que emite el backend de Voltio tras validar la sesión de la app y meter dentro la identidad
del cliente. Es la única que da identidad fiable, mantiene la clave en el servidor, tiene streaming, cumple las reglas
del repo y pide poco al backend. (b) solo para una prueba interna rápida si el backend no puede empezar ya; (a2) más
adelante si hace falta guardar conversaciones o el traspaso a persona en vivo.

### Arquitectura recomendada

```
 App Voltio (Android / iOS)                Backend de Voltio                  HappyRobot (EU)
 ┌──────────────────────────┐   1. POST /support-chat/token    ┌──────────────────────┐
 │ feature-support-chat     │ ──(Authorization: token …)──────▶│ valida sesión        │
 │  pantalla Compose        │                                  │ ¿usuario en piloto?  │  2. POST /chat/tokens
 │  SupportChatTransport    │◀── token de chat + session_id ───│ clave HR (secreto)   │ ────(clave, data firmada,
 │  (OkHttp WebSocket)      │                                  └──────────────────────┘      env, ttl)──────────▶┐
 │                          │                                                                                      │
 │                          │  3. wss /chat/sessions/{id}/ws?token=…                        ┌──────────────────────┴─┐
 │                          │ ◀────────────────────────────────────────────────────────────▶│ Workflow Voltio Chat   │
 │                          │   message → response-start/chunk/end                          │ (Inbound Text Agent)   │
 └──────────────────────────┘                                                               │  herramientas futuras: │
          │ 4. valoración                                                                   │  · casos en Salesforce │
          └──────────▶ /api/v1/chat-rating/* (con proveedor)                                │  · API interno Voltio  │
                                                                                            │    (cuenta y viajes)   │
 Firebase Remote Config: interruptor general                                               └────────────────────────┘
 Cuenta (backend): proveedor de chat por usuario
```

### Plan por fases [I]

| Fase | Quién | Entrega |
|---|---|---|
| **0. Prototipo interno** (2–3 semanas) | Backend, Android, HappyRobot | Endpoint de token en el backend (entorno de pruebas, `env=development`); `feature-support-chat` con texto, streaming, indicador de escritura, errores y reconexión; entrada «Chat (prueba)» solo en flavors `development` e `internal`; workflow desplegado en staging. Sin herramientas. Prueba con el equipo y comprobación de que la API no exige dominio registrado para el WebSocket desde la app |
| **1. Piloto** (4–6 semanas) | + iOS, legal | Pantalla iOS; campo de proveedor por usuario y flag remoto; `env=production` con el workflow publicado; valoración con proveedor; medición del 5.6; aviso de IA y privacidad aprobados; retención configurada. Primero empleados, luego un porcentaje pequeño (5–10 %) de usuarios con `chat_enabled`. Primera herramienta: crear caso en Salesforce con usuario de integración |
| **2. General** | Todos | Subir el porcentaje según los datos; consulta de cuenta y viajes vía API interno; decidir el traspaso a persona (caso o Generic Webhook); retirar `lib-salesforce-messaging` y el SDK cuando el chat de Salesforce deje de usarse, en un PR aparte |

### Preguntas abiertas

**Backend de Voltio**
1. ¿Pueden añadir el endpoint de token y el campo de proveedor por usuario en la cuenta? ¿Dónde guardan secretos?
2. ¿Qué es hoy `chat_enabled` y quién lo enciende? (no está en el contrato).
3. ¿Hay ya un API interno o servicio a servicio para que el workflow consulte cuenta y viajes?
4. ¿La valoración guarda el `session_id` de Salesforce en algún sitio que se cruce con Salesforce?

**iOS**
5. ¿Cómo abre hoy el chat (mismo SDK de Salesforce, misma verificación apagada)? ¿Quién puede hacer la pantalla nativa?

**HappyRobot**
6. ¿El token de chat con `data` es un JWT firmado que el cliente no puede alterar? ¿Se puede emitir con una clave de
   rol menor que Editor?
7. ¿El WebSocket o `/chat/tokens` comprueban el dominio o el `Origin`? ¿Hay algo especial para apps nativas?
8. ¿Hay SDK o ejemplo para Android/iOS en camino? ¿Garantías de disponibilidad del chat?
9. Residencia completa en la UE y lista de subencargados (modelos) para el contrato de encargo.

**Voltio**
10. ¿Por qué el chat actual tiene tan poco uso (4 sesiones en noviembre)? ¿Visible para todos o solo para algunos?
11. ¿Quién valida las respuestas del bot y los puntos sin regla (unos 31 casos de correo según
    `casos/voltio-chat/docs/pruebas/respuestas-correos.md`)?
12. ¿Qué se quiere del traspaso a persona: un caso basta o hace falta conversación en vivo? ¿Con qué equipo y horario?
13. ¿Aprobación de legal para enviar conversaciones de clientes a HappyRobot y texto del aviso de IA?

**Bloquean el prototipo:** 1 (endpoint de token en el backend) y 7 (que la API acepte el WebSocket desde la app). La
6 bloquea el piloto (identidad fiable). La 13 bloquea pasar a clientes reales.

---

## Fuentes

- Repo Android `mutuamad-motor-android`, rama `develop` (ficheros y líneas citados arriba).
- `casos/voltio-chat/docs/informes/agentforce/analisis-conexion.md` (cómo está el chat en Salesforce, volumen, opción d).
- `casos/voltio-chat/servicios/landing/README.md` y `server.js` (protocolo real probado).
- Documentación de HappyRobot (EU): `api-reference/endpoints/chat/post-chat-tokens`,
  `…/post-chat-sessions`, `…/post-chat-sessions-id-messages`, `…/get-chat-sessions-id-history`,
  `…/post-chat-upload-complete`, `api-reference/websockets`, `api-reference/rate-limits`,
  `developer-tools/sdk/chatbot-tutorial`, `developer-tools/sdk/overview`, `text-agents/chatbot`,
  `text-agents/overview` (escalado, inactividad), `settings/organization` y `settings/workflow-settings` (retención),
  `compliance/eu-ai-act-and-gdpr`, `settings/sla`, notas de versión del 25/03/2026 (`data` en el token) y del
  18/05/2026 (Generic Webhook).
