# Chat de atención al cliente: Norauto y Sixt (referencia para Voltio)

Fecha: 07/12/2026. Observación pasiva desde el navegador integrado, más búsqueda web.
Cookies no esenciales rechazadas. Un único mensaje neutro de prueba al bot de Sixt (horario de una oficina). Ningún dato personal.

**Niveles de certeza**
- **Comprobado**: lo he visto en la página (código, peticiones de red, almacenamiento del navegador o la propia respuesta del bot).
- **Inferido**: lo deduzco de lo observado, pero no lo he visto directamente.
- **Fuente externa**: sale de webs de terceros (casos de cliente, charlas, ofertas de empleo), no de la página.
- **Sin confirmar**: no he podido comprobarlo.

---

## Resumen

- **Sixt** ha hecho **su propio chat con IA generativa**, llamado **CARA** («Customer AI Rental Assistant»). No es un producto comprado e incrustado: es una pantalla de su web que llama a **su propia API** (`agentic-cx-backend`). El bot responde con datos reales (por ejemplo, horarios de oficinas). Identifica al cliente con un **código de 6 dígitos que envía por email** y puede **pasar la conversación a una persona** dentro del mismo chat, indicando el tiempo de espera. *Comprobado.*
- **Norauto** (norauto.es) **bloquea a los navegadores automatizados** con DataDome: no he podido ver su chat. Según un caso publicado por su integrador, Norauto centraliza la atención (web, chat, teléfono y redes) en **Zendesk**, con un **chatbot** que resuelve las peticiones repetitivas; la telefonía de sus talleres es **RingCentral**. *Fuente externa; no he podido comprobar qué hay en la web española.*
- **Para Voltio**, el patrón de Sixt (pantalla propia + backend propio + traspaso a agente dentro del mismo hilo + verificación por código) es el que más encaja con la idea de «pantalla propia» frente a incrustar un widget de un proveedor.

---

## Tabla comparativa

| | Sixt (sixt.de, centro de ayuda) | Norauto (norauto.es) |
|---|---|---|
| Producto de chat | Desarrollo propio: «CARA» | Zendesk con chatbot (según el integrador) |
| Certeza | Comprobado | Fuente externa; web no accesible |
| Tipo de bot | IA generativa con herramientas (consulta datos reales) | Chatbot para peticiones repetitivas; tipo sin confirmar |
| Modelo de IA | No se ve en la página; sin confirmar | Sin confirmar |
| Integración en la web | Pantalla propia (micro-frontend de su web) que llama a su API por HTTPS con respuestas en streaming | Sin confirmar (lo habitual en Zendesk es un script incrustado) |
| Identificación del cliente | Código de 6 dígitos al email dentro del chat; o sesión de cliente si ya ha iniciado sesión | Sin confirmar |
| Traspaso a persona | Sí, en el mismo chat, con aviso de tiempo de espera y vuelta al bot | Sí, el chat con personas existe (Italia, prensa); en España sin confirmar |
| CRM / centro de contacto detrás | Salesforce Service Cloud + Genesys Cloud (fuente externa); IA presentada con AWS | Zendesk (CRM de atención); RingCentral (teléfono) |
| Anti-bot en la web | No bloqueó | DataDome bloquea (403) |

---

## 1. Sixt

### Qué se ve en la página (comprobado)

**El chat es suyo, no de un proveedor.**
- Todo el código del chat se sirve desde su propio dominio: `https://www.sixt.de/webapp/chat-widget/remoteEntry.js` y `__federation_expose_ChatWidget…js`. Es un *micro-frontend* (Module Federation) de su web, no un script de terceros.
- No carga ningún dominio de proveedores de chat conocidos (Salesforce, Zendesk, Genesys, Intercom, LivePerson, iAdvize…). Los únicos dominios externos son el gestor de cookies (Usercentrics), analítica de rendimiento (Dash0, Cloudflare) y pruebas A/B (Statsig, servido desde `sixt.de/ext/stg`).
- No hay ningún iframe de chat.
- El objeto global del navegador se llama `chatwidget` (funciones `init` y `get`).

**El bot llama a la API propia de Sixt.**
- Al abrir el chat: `POST https://web-api.orange.sixt.com/v1/agentic-cx-backend/conversation` → crea la conversación y devuelve un identificador (`conv-…`) y un token de acceso propio de esa conversación.
- Cada mensaje: `POST …/conversation/{id}/message`, con `Accept: text/event-stream`. La respuesta llega **en streaming** (SSE, se va escribiendo poco a poco). No usa WebSocket.
- Otras rutas en el código: `…/login`, `…/attachments/…`, `…/close` y `…/handover/stream`.
- El nombre del servicio, **«agentic-cx-backend»**, y el interruptor de funcionalidad `aecs_help_center_chat_enabled` indican que lo tratan como un «agente» de atención al cliente.

**Es IA generativa con acceso a datos.**
- La propia pantalla dice «CARA · Customer AI Rental Assistant» y avisa: «Wenn Sie unseren KI-Assistenten nutzen…» (cuando usa nuestro asistente de IA).
- A la pregunta de prueba («¿qué horario tiene la oficina del aeropuerto de Múnich?») respondió en unos 6 segundos con el horario, la planta exacta y un enlace a Google Maps con coordenadas. Eso son **datos de su sistema de oficinas**, no texto fijo: el bot consulta herramientas.
- Acepta adjuntos: hasta 6 ficheros de 2 MB (JPG, PNG, PDF).
- Propuestas de inicio: buscar oficina, cambiar reserva, edad mínima, cancelar reserva.

**Cómo identifica al cliente.**
- Sin sesión iniciada, el chat es anónimo (`sixt_chat_anon_profile_id`).
- Cuando hace falta, el bot abre dentro del chat una ventana «Überprüfen Sie Ihre E-Mail-Adresse» y pide un **código de 6 dígitos** enviado al email (con reenvío, caducidad y límite de intentos).
- Si el cliente ya ha iniciado sesión en la web, el chat recibe su `userId` y existe una ruta para canjear la sesión por un token del agente (`/v1/auth/conversationalagent/exchange`).

**Traspaso a una persona, dentro del mismo chat.**
- El estado de la conversación guarda `handoverState`, `currentAgentName` y `ewtMs` (tiempo estimado de espera).
- Textos de la interfaz: «Ein Kundendienstmitarbeiter wird in {0} Minuten bei Ihnen sein», «Ein Kundenservicemitarbeiter hat den Chat betreten» y «Sie chatten wieder mit CARA» (el cliente vuelve al bot tras hablar con la persona).
- Durante el traspaso, los mensajes de la persona llegan por un canal propio de streaming (`…/handover/stream`). La pantalla es la misma: el cliente no cambia de ventana.
- Hay una pantalla de «Live-Chat aktuell nicht verfügbar» con enlaces a preguntas frecuentes y a gestionar la reserva, para cuando el servicio no está disponible.

### Qué hay detrás (inferido y fuentes externas)

- **Plataforma de los agentes humanos**: la página no lo dice. *Inferido*: el backend de Sixt hace de intermediario y entrega la conversación a su herramienta de agentes; el navegador nunca habla con ella.
- **CRM**: según el resumen de una charla de Sixt (ZenML LLMOps Database), Sixt estaba migrando su atención al cliente a **Salesforce Service Cloud**, y su primer proyecto de IA generativa (respuestas a emails, «Project AIR») se desplegó antes en la plataforma anterior. *Fuente externa.*
- **Nube y modelo de IA**: Sixt presentó su IA generativa de atención al cliente en el AWS Summit Hamburgo (junio de 2025) como trabajo con AWS. *Fuente externa.* El modelo concreto (por ejemplo, Claude en Bedrock u otro) **no está confirmado**: no aparece en la página ni en las fuentes encontradas.
- **Alcance**: una oferta de empleo de Sixt («Agentic AI QA Engineer») habla de agentes virtuales en voz, chat y email, para cambios de reserva, facturación y daños, medidos por resolución, desvío y satisfacción. *Fuente externa.*
- El aviso legal del chat menciona que «nosotros y proveedores terceros» procesan la conversación: hay algún tercero (probablemente el del modelo de IA), pero no se nombra. *Comprobado el texto; el tercero sin confirmar.*

### Pila técnica completa de la web de Sixt (página del chat)

Revisado sin consentir cookies no esenciales: con consentimiento cargarían más etiquetas de marketing.

| Capa | Tecnología | Evidencia | Certeza |
|---|---|---|---|
| Entrega y borde | **Cloudflare** (CDN, HTTP/3) | Cabeceras `server: cloudflare`, `cf-ray`; `/cdn-cgi/rum` | Comprobado |
| Alojamiento de las páginas | **Cloudflare Workers + R2** (páginas estáticas guardadas en R2 y servidas por Workers propios) | Cabeceras `x-sx-worker: website-default` / `webapp-files`, `x-r2-cache-status`, `x-r2-meta-page-version` | Comprobado (cabeceras); detalle inferido |
| Seguridad | Cloudflare **Bot Management, WAF** y Workers | Caso de cliente de Cloudflare (hacia 2021-2022, contra los bots que copian precios) | Fuente externa |
| Generador de páginas | **«sitegen»**, generador estático propio con plantillas en TypeScript, con generación incremental | `__TEMPLATE__ = /libraries/sixt/sitegen-plugin-helpcenter/…/HelpCenterChatTemplate.tsx`, `page-data-….json`, `x-r2-meta-build-type: incremental` | Comprobado |
| Interfaz | **React 19.2.4** + **styled-components** | Versión dentro de los bundles; `__REACT_ROOT__` | Comprobado |
| Arquitectura del front | **Micro-frontends con Module Federation**: el chat (`chat-widget`) y el área de cliente (`customer-settings`) son aplicaciones aparte que la página carga en caliente | `remoteEntry.js`, `mf-manifest.json`, `_FEDERATION_RUNTIME_CORE`; registro `sixt.webapp` con `chatwidget`, `customersettings`, `rentsearch`, `helpcenter`, `hydra`, `chatbot` | Comprobado |
| Comunicación entre micro-frontends | Servicio propio en el navegador | Global `crossAppCommunicationsService`; estado compartido en `sessionStorage` (`…_attributes-observable-state`) | Comprobado |
| APIs | Pasarela propia `web-api.orange.sixt.com` (chat) y APIs de usuarios, login, fidelización y empresas | `sixt.data`: `apiV1Auth`, `apiV2Users`, `apiV1CustomerLoyalty`, `apiV1B2bDataManager`…; cabecera `x-correlation-id` | Comprobado |
| Inicio de sesión | Propio: email + código (OTP), SSO y login social | Rutas `/v1/auth/…` (`requestLoginOTP`, `sso`, `conversationalagent/exchange`); `enableSocialLogin: true` | Comprobado |
| Pruebas A/B e interruptores | **Statsig** (servido desde su propio dominio, `sixt.de/ext/stg`) | `__STATSIG__`, `statsig.*` en localStorage; interruptor `aecs_help_center_chat_enabled` | Comprobado |
| Monitorización | **Dash0** (OpenTelemetry) e **IBM Instana** (medición de usuario real) | `dash0.iife.js`, envíos a `ingress.eu-west-1.aws.dash0.com`; global `ineum` y «Instana» en un bundle | Comprobado |
| Analítica web | **Cloudflare Web Analytics**; `dataLayer` (formato de Google Tag Manager) con eventos propios | `beacon.min.js`, `__cfBeacon`; `dataLayer` con `platform: "zen"` | Comprobado; GTM no llegó a cargarse sin consentimiento |
| Consentimiento de cookies | **Usercentrics** (CMP v4.35) | `web.cmp.usercentrics.eu`, `UC_UI` | Comprobado |
| Imágenes y tipografía | CDN propio `img.sixt.com`; Helvetica Now y Roboto alojadas en su dominio | Etiquetas `og:image` y `preload` | Comprobado |
| Cabeceras de seguridad | HSTS con preload, `X-Frame-Options: DENY` (no se puede incrustar en iframe), `nosniff`; micrófono permitido solo al propio dominio | Cabeceras HTTP | Comprobado |

**Un hallazgo sobre el chat: había (o hay) un bot de Cognigy.**
- La configuración de la página incluye un módulo `chatbot` con `cognigyConfigUrl` a `endpoint-sixt.cognigy.cloud`, con una dirección para producción y otra para pruebas. *Comprobado.*
- En esta página **no se carga**: ningún bundle del chat CARA menciona Cognigy y no hay ninguna llamada a ese dominio. *Comprobado.*
- *Inferido*: Cognigy (plataforma alemana de bots, hoy de NICE) era el bot anterior de Sixt o sigue en otras páginas o canales. CARA, sobre `agentic-cx-backend`, sería su sustituto propio. No he encontrado ninguna fuente pública que relacione Sixt con Cognigy.

**El centro de contacto detrás (fuente externa).**
- Según un caso de **NTT DATA** (el integrador), Sixt usa **Genesys Cloud** como centro de contacto, integrado con **Salesforce Service Cloud** como CRM y con Microsoft Teams. El despliegue duró nueve meses, por fases, con licencias de usuarios concurrentes. No menciona chatbot ni IA concreta.
- *Inferido*: cuando CARA pasa el chat a una persona, el backend de Sixt probablemente lo entrega a Genesys Cloud, y el agente ve al cliente en Salesforce. La página no lo muestra.

---

## 2. Norauto

### Qué se ve en la página (comprobado)

- `https://www.norauto.es/` devuelve **HTTP 403** al navegador integrado: «El acceso está restringido temporalmente».
- La página de bloqueo es de **DataDome** (cookie `datadome`, scripts de `captcha-delivery.com`, iframe titulado «DataDome CAPTCHA» en modo bloqueo). No he intentado saltarlo.
- Por tanto **no he podido ver** el widget de chat, sus scripts ni sus llamadas.

### Fuentes externas

- **Zendesk + chatbot**: caso publicado por **redk** (consultora partner de Zendesk). Norauto unificó en Zendesk los formularios web, el chat, el teléfono y las redes sociales de su sede y sus talleres en Europa, e introdujo automatización e IA, incluido un chatbot que «automates a large share of routine customer requests». No da cifras ni fechas, y no menciona España de forma explícita. Es material comercial del proveedor.
- **Telefonía RingCentral**: caso de RingCentral. Norauto usa RingEX en sus talleres (fase 1 con más de 300 centros en Francia; red también en España, Italia, Bélgica, Portugal, Polonia y Argentina). Pasó de contestar ~30 % a ~90 % de las llamadas. No habla de chat.
- **Chat con personas en Italia**: una noticia de prensa (Industria Italiana) dice que el chat de norauto.it lo atienden personas, el mismo personal de los centros. No he podido leer el artículo completo (de pago).
- **España**: directorios no oficiales se contradicen sobre si norauto.es tiene chatbot. **Sin confirmar.**

### Conclusión sobre Norauto

- Lo más probable es **Zendesk** (mensajería de Zendesk con su bot, que suele incrustarse con un script `static.zdassets.com`) con traspaso a agentes en Zendesk. *Inferido de la fuente externa; no comprobado en norauto.es.*
- Si el chatbot es de árbol de decisión o de IA generativa: **sin confirmar**.

---

## 3. Qué es útil para Voltio

1. **Sixt confirma que la «pantalla propia» es viable a gran escala.** No incrustan un widget de terceros: la app/web dibuja el chat y habla con una API propia, que por detrás orquesta el modelo de IA, las herramientas (reservas, oficinas) y el traspaso a personas. Es el equivalente de construir la pantalla de Voltio y conectarla a HappyRobot o a Agentforce por API, en lugar de usar el widget estándar.
2. **Lo que se puede copiar de Sixt, tal cual:**
   - Respuestas en streaming (el texto aparece poco a poco): la espera se percibe menor.
   - Botones de inicio con las 4 dudas más comunes.
   - **Verificación por código de 6 dígitos** al email (en Voltio podría ser SMS o el propio inicio de sesión de la app) **solo cuando hace falta** consultar datos del cliente; el resto, anónimo.
   - Si el cliente ya ha iniciado sesión en la app, pasar su identidad al bot con un token, sin volver a pedirla.
   - **Traspaso a persona en el mismo hilo**, con tiempo estimado de espera, aviso de «ha entrado un agente» y vuelta al bot al terminar.
   - Pantalla de «chat no disponible» con enlaces a autoservicio.
   - Aviso de privacidad visible bajo el campo de texto y la advertencia de no escribir datos de tarjeta.
   - Adjuntar fotos y PDF (útil para daños del coche).
3. **Lo que enseña Norauto:** la alternativa «todo en una plataforma de atención» (Zendesk: chat, teléfono, formularios y redes en un solo sitio, con bot incluido). Es el equivalente de quedarse con Salesforce/Agentforce como plataforma única y usar su chat estándar.
4. **Dato curioso:** Norauto usa **RingCentral** en telefonía, igual que Centauro.

---

## Lo que no he podido comprobar

- La web de Norauto España: bloqueada por DataDome. Proveedor del chat, tipo de bot e integración solo por fuentes externas.
- El modelo de IA de Sixt (y si es de AWS Bedrock u otro).
- La herramienta que usan los agentes humanos de Sixt al recibir el traspaso (posiblemente Salesforce, sin confirmar).
- No he forzado un traspaso a persona ni la verificación por código en Sixt (habría requerido datos personales).

## Fuentes externas

- [redk: How Norauto unified customer experience operations with redk and Zendesk](https://www.redk.net/clients/how-norauto-unified-customer-experience-operations-with-redk-and-zendesk)
- [RingCentral: caso Norauto](https://www.ringcentral.com/whyringcentral/casestudies/norauto.html)
- [Industria Italiana: Norauto attiva un servizio di chat con operatori](https://www.industriaitaliana.it/norauto-chatbot-ecommerce/) (no leído completo)
- [ZenML LLMOps Database: Sixt, customer service transformation with AI](https://www.zenml.io/llmops-database/customer-service-transformation-with-ai-based-email-automation-and-chatbot-implementation)
- [AWS Summit Hamburg 2025 (presentación con Sixt)](https://pages.awscloud.com/rs/112-TZM-766/images/GAI215-Hamburg-EN.pdf)
- [Hyperight: How Sixt revolutionizes customer support with AI-driven hierarchical classification](https://hyperight.com/how-sixt-revolutionizes-customer-support-with-ai-driven-hierarchical-classification/)
- [Sixt Jobs: Agentic AI QA Engineer](https://www.sixt.jobs/de-en/jobs/b36a4fbc-0fa8-4119-a55e-98701381892a)
- [Sixt Help Center (UK)](https://www.sixt.co.uk/help-center/)
- [NTT DATA: SIXT modernizes its customer service platform](https://www.nttdata.com/en-us/insights/case-studies/sixt-modernizes-its-customer-service-platform)
- [Cloudflare: caso de cliente SIXT](https://www.cloudflare.com/case-studies/sixt/)
