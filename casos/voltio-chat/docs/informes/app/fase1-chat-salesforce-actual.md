# Voltio Chat en la app Android: cómo es hoy (fase 1)

Fecha: 08/12/2026. Repo `mutuamad-motor-android`, rama `develop` (`79f3d929`), variante `developmentDebug`
(versión 1.18.5-dev), emulador `Voltio1600` puesto en vertical 720×1560 solo durante la prueba. Backend
`mutua-dev`; Salesforce sandbox `dev2`. No se ha hecho commit ni push, y no se ha tocado nada en Salesforce ni en HappyRobot.

Capturas en `capturas/` (esta carpeta).

## 1. Rama

- El chat de Salesforce está en **`develop`** desde la creación del repo (`5d102ae9`, 12/05/2026). También está en
  `main`, `integration` y `app-voltio/develop-rc-11806`. Ninguna rama lleva «chat» ni «salesforce» en el nombre.
  Cómo se comprobó: tras `git fetch --prune`, se buscaron el módulo `lib-salesforce-messaging` y la dependencia
  `messaging-inapp-ui` en cada rama.
- En toda la historia solo hay tres deployments configurados en `app-voltio/build.gradle.kts`:

| Variante | Org | Deployment | A dónde va (visto el 08/12) |
|---|---|---|---|
| `development` e `internal` | sandbox `dev2` | `voltioChatForApp` | Pasa de Bot a **cola de personas** `00GS800000B3FnN` (posición 4). Nadie atiende: la app se queda en «Conectando con el chat» |
| La misma, comentada (`:43`, «Testing AI Agent») | sandbox `dev2` | `VoltioChatIAAgent` | **Agente de IA** del sandbox; saluda y contesta |
| `production` | producción | `VoltioChatApp` | Agentforce `VoltioChat` v5 (del análisis anterior, no probado aquí) |

Para la conversación se usó `VoltioChatIAAgent` (cambio solo en local, ya deshecho). El APK instalado en el emulador
sigue apuntando a ese deployment hasta que se reinstale.

## 2. Recorrido con capturas

| Captura | Qué se ve |
|---|---|
| `01-menu.png` | Menú lateral: entrada «Ayuda y Voltio Chat» |
| `02-inicio-chat.png` / `02-inicio-chat-continuar.png` | Pantalla de inicio propia: título, icono, texto, botón «Iniciar chat» o «Continuar chat», preguntas frecuentes, teléfono, email y «Consultar web» |
| `03-dev2-cola-conectando.png`, `03b-dev2-cola-llamar.png` | Pantalla de espera «Conectando con el chat»: barra animada, «Estamos contigo, no te muevas», tarjeta «¿Prefieres llamarnos?» y carrusel «Mientras esperas» (Voltio Semana, Voltio Rent…). Con `voltioChatForApp` no pasa de aquí |
| `04-saludo.png` | Conversación: cabecera, botón «Finalizar chat», separador «Hoy · 00:38», saludo fijo de Voltio y saludo del agente |
| `05-escribiendo-teclado.png` | Campo de texto con teclado; placeholder del SDK **en inglés** («Type a message») |
| `06-enviado.png` | Burbuja del cliente (azul oscuro) con hora y doble check |
| `07-respuesta.png` | Respuesta del agente unos 10 s después, con el nombre del cliente («Hola Jose…»). Promete verificar el horario y **no vuelve a escribir** |
| `08-finalizar-sin-efecto-412.png` | Tras pulsar «Finalizar chat», Salesforce responde **412** al `DELETE` y la app no muestra nada: la conversación sigue abierta |

Mensajes enviados al agente del sandbox: uno («Hola, que horario tiene la atencion telefonica?»).

## 3. La interfaz actual

### Qué es de Voltio y qué es del SDK

| Pieza | De quién | Dónde |
|---|---|---|
| Pantalla de inicio (Ayuda y Voltio Chat) | Voltio | `app-voltio/.../features/chatbot/compose/ChatbotScreen.kt:281` (`ChatbotWelcomeScreen`); ruta y estado en `:108` (`ChatbotRoute`) |
| Pantalla de espera con carrusel y teléfono | Voltio | `app-voltio/.../chatbot/compose/ChatbotWaitingScreen.kt:79`, enchufada por `VolioChatbotUI.kt` (`VoltioChatbotUI.WaitingScreen`) |
| Cabecera (flecha, icono, «Voltio Chat») | Voltio (`lib-salesforce-messaging`) | `component/ChatbotTitleBackHeader.kt:32` |
| Contenedor de la conversación | SDK | `screen/ChatbotScreen.kt:214` (`MessagingInAppUI(uiClient)`) con superposición de espera |
| Barra con «Finalizar chat» | Voltio, sustituye a la del SDK | `feature/ui/replacement/OverridableUI.kt:316` (`ButtonBorder`, antirrebote 3 s) |
| Burbujas de texto | Voltio, sustituyen a las del SDK | `feature/ui/replacement/component/TextMessageEntry.kt:87`. Cliente: fondo `Brand80` (#003893), texto blanco, esquina inferior derecha recta. Agente: fondo blanco, borde `Brand30` (#71C4E5), esquina inferior izquierda recta y avatar circular con `ic_chatbot` en `Brand40` (#00A5D1). Hora en `Neutral60`; estado (enviado, leído, error en `ErrorDark`) con icono. Enlaces, emails y teléfonos pulsables; pulsación larga copia |
| Efecto máquina de escribir en mensajes nuevos del bot | Voltio | `TypewriterTextRegular.kt:27` (no es streaming: el mensaje llega entero y se anima) |
| Separador de fecha y saludo fijo | Voltio | `DateBreakHeaderEntry.kt:44`; texto `chatbot_start_welcome_title` |
| «Escribiendo» | Voltio (`TypingStartedEntry.kt:41`, animación lottie) | Solo para `ProgressIndicatorModel`; el `TypingIndicator` del SDK se oculta. **En la prueba no apareció** durante los 10 s de espera |
| Cambio de participante (entra o sale un agente) | Voltio | `ParticipantChangedEntry.kt:78` |
| Chat finalizado + «Iniciar nuevo chat» | Voltio | `OverridableUI.kt:245` |
| Campo de texto y botón de enviar | **SDK** | No se sustituye. Placeholder en inglés |
| Adjuntos, carruseles, respuestas rápidas, formularios | SDK, **desactivados u ocultos** | Adjuntos apagados (`SalesforceMessaging.kt:56`, `endUserToAgent = false`); los formatos ricos caen al componente del SDK o no se pintan (`OverridableUI.kt:204-228, 379-396`) |
| Valoración al cerrar | Voltio | `ChatbotRatingSurveyComposeDialog.kt` (no se vio: el cierre falló) |
| Botón flotante | Voltio | `component/ChatbotFloatingButton.kt`; no apareció en el mapa durante la prueba |

Colores y tipografía: tokens de `core-ui` (`Brand*`, `Neutral*`) y textos `TextRegular`/`TextMedium`. Fondo de la
conversación `Neutral10` (#F2F3F7).

### Problemas vistos

1. Con la configuración por defecto de desarrollo no hay bot: la conversación va a una cola sin personas y la app no
   avisa (espera indefinida; el SDK recibe `QueuePosition` y no se muestra).
2. El placeholder del campo de texto está en inglés.
3. No hay «escribiendo» visible mientras el bot piensa.
4. «Finalizar chat» falla con 412 sin avisar.
5. El agente del sandbox promete una respuesta y no la da (comportamiento del agente, no de la app).

## 4. Propuesta: pantalla nativa en Compose con HappyRobot

Sigue la opción (a1) de `integracion-app.md`, con el protocolo ya probado en la landing.

- **Módulo** `feature-support-chat` (nombre sin proveedor). En `app-voltio`, solo el cableado: DI, el destino de
  navegación y la elección de proveedor en el menú y en el botón flotante.
- **`commonMain`:**
  - modelos `SupportChatMessage` y `SupportChatSession`;
  - máquina de estados: conectando, listo, esperando respuesta, respondiendo, error, cerrado;
  - interfaz `SupportChatTransport` y casos de uso (iniciar, enviar, renovar token, cerrar);
  - `SupportChatUiState` en `presentation/state` y `*Ui` en `presentation/model`;
  - `SupportChatPreviewData`.
- **`androidMain`:**
  - `SupportChatApiRoutes` y `RetrofitSupportChatApi` para el endpoint del token, por `NetworkCallExecutor`;
  - WebSocket con OkHttp, sin la cabecera de Voltio, documentado como excepción del executor;
  - DI de Koin;
  - pantalla `SupportChatScreen → Body(UiStateContent) → SuccessContent`, con previews por estado (vacío,
    escribiendo, respondiendo, error, cerrado).
- **Interfaz:** reutilizar el aspecto actual, que ya es de Voltio: cabecera, burbujas, separador y espera con teléfono.
  Pasar a `core-ui` lo que hoy vive en `lib-salesforce-messaging` si se comparte, y no tocar el módulo de Salesforce.
  Lo que se gana frente a hoy:
  - campo de texto propio en castellano;
  - streaming real con `response-chunk`;
  - «escribiendo» en cuanto se envía, con aviso suave a los 15 s;
  - errores y reconexión visibles;
  - botones de inicio con las dudas más comunes;
  - aviso de que se habla con una IA y de que no se metan datos de pago.
- **Flujo con HappyRobot:**
  1. Al abrir la pantalla, la app pide el token a su backend.
  2. Con el token crea la sesión y abre el WebSocket.
  3. Espera `connected` antes de mandar nada.
  4. Envía `message` y va pintando `response-start`, `response-chunk` y `response-end`.
  5. Si llega `token-refresh-required`, pide un token nuevo al backend.
  6. Con `session-closed` pasa a «chat finalizado» y ofrece la valoración.
- **Qué falta en el backend de Voltio:**
  - `POST /api/v1/support-chat/token`: valida la sesión de la app, comprueba que el usuario está en el piloto y crea
    el token de chat con la clave de HappyRobot (rol Editor, solo en el servidor). Mete en `data` el id de cuenta,
    `chipi_id`, `salesforce_id`, idioma y pantalla, y fija `env` y un TTL corto. Opcionalmente crea la sesión;
  - un campo por usuario que elija el proveedor, junto al `chat_enabled` actual;
  - el proveedor en `/api/v1/chat-rating/*`;
  - documentarlo todo en `docs/backend-api/api_voltio_apps.yaml`.
- **Preguntas para HappyRobot:**
  - si el WebSocket desde una app nativa necesita un dominio registrado;
  - que `data` del token no se puede alterar;
  - cómo llegan por el socket los mensajes de una persona cuando hay traspaso.
- **Para empezar a probar ya, sin backend:** en la variante `development`, la app puede pedir el token al servidor de
  la landing de Railway con un endpoint de pruebas protegido. Solo para el equipo y nunca en `production`; hay que
  decidirlo explícitamente.
