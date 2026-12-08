# Voltio: conectar el chat de HappyRobot con el chat de Salesforce (Agentforce)

Fecha: 07/12/2026. Análisis en solo lectura: no se ha cambiado nada en Salesforce ni en HappyRobot.
Org analizada: Voltio (Mutuamad Sharing SL), producción, Enterprise Edition.

Cada afirmación lleva una marca:

- **[C]** comprobado hoy (consulta a la org o página oficial leída hoy).
- **[I]** inferencia mía a partir de lo comprobado.
- **[?]** sin confirmar; hay que preguntarlo.

## Resumen

- **Vía recomendada:** mantener el canal de chat de Salesforce que ya usa la app y enchufar HappyRobot como
  bot externo con **Bring Your Own Bot for Messaging** (BYOB). La app no cambia, el traspaso a personas y los
  casos siguen en Salesforce, y el flow de enrutamiento actual ya tiene un interruptor que permite volver a
  Agentforce en un minuto.
- **Qué hay que construir:** un conector pequeño (un servicio web) entre Salesforce y HappyRobot. Ninguno de
  los dos productos lo trae hecho.
- **Licencia que falta (visto en el contrato el 07/12/2026):** BYOB pide el add-on «Agentforce Contact Center
  Digital» **con «Partner Messaging Bot»**. El contrato de Voltio tiene el SKU antiguo, «Digital Engagement -
  Enterprise Edition», y «Partner Contact Center», y no tiene ninguno de esos dos. Hay que pedírselo a
  Salesforce, y puede obligar a cambiar de SKU (ver 1.2 y 3).
- **Créditos:** 617.034 Flex Credits contratados hasta el 31/01/2029, 596.222 sin gastar (97 %). Agentforce
  no está limitado por saldo.
- **Agente en paralelo:** viable. Recomiendo no montarlo en producción: primero una Developer Edition para
  aprender, después un sandbox Developer de Voltio para la integración real.

## 1. Qué hay hoy en la org de Voltio

### 1.1 Cómo está montado el chat

| Pieza | Qué hay | Marca |
|---|---|---|
| Canal de mensajería | `voltioChat` («Voltio Chat»), tipo Enhanced Chat (antes Messaging for In-App and Web), activo, creado el 06/04/2026. Hay otro, `Chattest`, inactivo | [C] |
| Deployments | `VoltioChatApp` (tipo Mobile, activo) y `VoltioChatForWeb` (tipo Web, activo, con su sitio de Embedded Service) | [C] |
| Enrutamiento | Omni-Flow: el canal llama al flow `OmniChannelVoltioChat` («OmniChannel - Voltio Chat») | [C] |
| Agente | Agentforce Service Agent `VoltioChat` («Voltio Chat»), versión **v5** activa desde el 05/10/2026; v1 a v4 inactivas. Usuario propio con perfil «Einstein Agent User» | [C] |
| Cola de personas | «Chat Agents» (objeto MessagingSession), 2 miembros. Configuración de enrutamiento «Chats» (menos activo, prioridad 2, 50 % de capacidad) | [C] |
| Casos | Flow «Case IA - Chat create case» (lo llama el agente) y flow «MessagingSession RTF AU - Create a case when chat is abandoned», que salta al guardar cualquier sesión de mensajería | [C] |
| Genesys | Paquetes «CX Cloud» de Genesys instalados (voz, campañas salientes y «Digital and AI»), 26 licencias de voz con telefonía de partner (2 usadas), credencial «Genesys Service API». No hay ningún canal Bring Your Own Channel definido | [C] |

**El flow de enrutamiento, paso a paso [C]:**

1. Recibe de la app los datos previos al chat: `ContactId`, `FirstName`, `LastName`, `Email`, `Phone`, `Origin`,
   `Group`.
2. Si llega `ContactId`, enlaza el usuario de mensajería con el contacto y la cuenta; si no, guarda nombre,
   email y teléfono.
3. Apunta en la sesión desde qué sección de la app se abrió el chat (`SectionAppOrigin__c`).
4. Lee el ajuste `LiveChatSupportedBy` (metadato personalizado `VoltioGeneralSetting__mdt`):
   - valor 0: manda la conversación a la cola «Chat Agents» (personas);
   - valor 1: la manda al agente «Voltio Chat» de Agentforce, con «Chat Agents» como cola de reserva.
5. Hoy el valor es **1**: atiende Agentforce.

**Qué hace el agente v5 [C]:** temas Agent Router, Handle Issue (tres acciones de búsqueda de respuestas con
plantillas de prompt), Service Customer Verification (flow que busca el contacto), recogida de nombre y de
datos de contacto, Case Management (crea caso), Create Closed Case (deja un caso cerrado como registro),
Greet, Off Topic y Ambiguous Question.

**Traspaso a personas [I]:** las versiones v1 a v3 tenían un tema «Escalation»; v4 y v5 no lo tienen. El agente
actual, por tanto, no pasa la conversación a una persona: crea un caso para que alguien llame o escriba
después. No he abierto la configuración de conexión del agente para descartar un traspaso por otra vía.

**Genesys [I]:** Genesys lleva la voz y las campañas; el chat lo reparte Omni-Channel de Salesforce. Lo deduzco
de que la cola de chat es una cola de Salesforce y no hay canal de partner; no lo he visto escrito.

**Volumen [C]:** 123 sesiones de mensajería desde abril de 2026, todas en `voltioChat`.

| Mes de 2026 | Sesiones | Atendidas por |
|---|---|---|
| Abril | 2 | personas |
| Mayo | 25 | 12 personas, 4 bot, 9 sistema |
| Junio | 2 | sistema |
| Julio | 22 | 21 bot, 1 sistema |
| Agosto | 15 | bot |
| Septiembre | 41 | bot |
| Octubre | 12 | bot |
| Noviembre | 4 | bot |

En los últimos 30 días se crearon 4 casos con origen Chat, frente a 2.963 por teléfono y 1.596 por email.
El chat tiene muy poco tráfico **[I]**: o no está visible para todos los usuarios de la app o casi nadie lo
usa. Hay que preguntarlo a Voltio antes de dimensionar nada.

### 1.2 Licencias y límites

Licencias de usuario relevantes **[C]** (totales / usadas):

| Licencia | Total | Usadas |
|---|---|---|
| Salesforce | 40 | 22 |
| Einstein Agent (usuarios de agentes de IA) | 801 | 2 |
| External Einstein Agent | 401 | 0 |
| Agentforce Guest User | 1 | 1 |
| Salesforce Integration | 5 | 3 |

Permission Set Licenses relevantes **[C]** (todas caducan el 02/02/2029):

| PSL | Total | Usadas |
|---|---|---|
| Agentforce Service Agent Builder | 10.000 | 1 |
| Agentforce Service Agent User | 200 | 2 |
| Enhanced Chat User | 70 | 1 |
| Messaging User | 30 | 1 |
| **Partner Messaging User** | 30 | 0 |
| Service User | 41 | 1 |
| Einstein Agent | 41 | 1 |
| Einstein Prompt Templates | 100.000 | 2 |
| Data Cloud | 200.000 | 3 |
| Salesforce Voice User (Partner Telephony) | 26 | 2 |
| Salesforce API Integration | 5 | 3 |

Límites de uso que sí expone la org **[C]**:

- Conversaciones de mensajería con agente facturadas: 750 al mes (0 usadas en diciembre).
- Sesiones de chatbot: 750 al mes.
- Llamadas de API: 4.200.000 al mes (307.697 usadas).

Otras comprobaciones **[C]**:

- Las entidades de BYOB (`ExtConvParticipantIntegDef` y `ExternalConversationBotDef`) existen en la org y
  están vacías. La acción «Route Work» del flow ya tiene los parámetros de «External Conversation Bot».
  Esto dice que la plataforma lo soporta, no que esté licenciado.
- Sandboxes: uno vivo, `Dev2` (Developer, creado el 17/02/2026). En el histórico hay un sandbox `PRE` de tipo
  Partial Copy (última copia en mayo de 2025, borrado) y uno Developer llamado `Agentforce` (noviembre de
  2025, borrado).

Contrato y consumo, leídos en la app «Your Account» el 07/12/2026 **[C]**:

- Dos contratos activos, los dos del 01/02/2024 al 31/01/2029, facturación anual, sin renovación automática.
  Uno es solo de Marketing Cloud. El otro, el 03777361, es el de servicio.
- Productos del contrato 03777361: Salesforce Foundations; Data Cloud Provisioning; Data Storage (10GB);
  **Digital Engagement - Enterprise Edition - LP1**; **Help Agent Resolutions**; Knowledge; **Partner Contact
  Center - Enterprise Edition**; Premier Success Plan - Salesforce Platform; Salesforce Foundations -
  Entitlements - Flex Credits (cantidad 1); la misma línea con «- LP» (cantidad 0); Service Cloud - Enterprise
  Edition (Restricted Use) (cantidad 40). Del resto de líneas no anoté la cantidad.
- **No hay «Agentforce Contact Center Digital» ni «Partner Messaging Bot».** Tampoco una línea que se llame
  «Partner Messaging»: la PSL «Partner Messaging User» vendrá con «Partner Contact Center» **[I]**.
- «Help Agent Resolutions» apunta a que parte de Agentforce se contrató por resolución **[I]**; no sé cómo
  convive con los Flex Credits **[?]**.
- Tarjetas de consumo (último cálculo 06/12/2026, 19:50), las tres del contrato 03777361, del 14/10/2025 al
  31/01/2029:

| Tarjeta | Total | Consumido | Queda |
|---|---|---|---|
| Flex Credits | 617.034 | 20.812 (3 %) | 596.222 (97 %) |
| Data Services Credits | 824.375 | 11.332 (1 %) | 813.043 (99 %) |
| Data Storage Allocation (GB) | 1.000 | 0 | 1.000 |

- No hay tarjeta de créditos de mensaje ni de conversaciones.
- Licencias de función de Company Information: Flow, Chat, Marketing, Offline, Service Cloud, Knowledge,
  Salesforce CRM Content y Chatter Answers. Ninguna de BYOB.

### 1.3 Consultas usadas

SOQL de lectura sobre: `Organization`, `MessagingChannel`, `MessagingSession` (solo recuentos), `BotDefinition`,
`BotVersion`, `GenAiPlannerDefinition`, `GenAiPluginDefinition`, `GenAiFunctionDefinition`, `Group`,
`QueueSobject`, `GroupMember` (recuento), `QueueRoutingConfig`, `ServiceChannel`, `ServicePresenceStatus`,
`FlowDefinitionView`, `UserLicense`, `PermissionSetLicense`, `PermissionSetAssignment` (recuentos),
`TenantUsageEntitlement`, `NamedCredential`, `ConversationVendorInfo`, `ConversationChannelDefinition`,
`VoltioGeneralSetting__mdt`, `AgentWork` y `Case` (recuentos).

Tooling API de lectura: `EmbeddedServiceConfig`, `Flow` (metadatos del flow de enrutamiento), `SandboxInfo`,
`SandboxProcess`, `InstalledSubscriberPackage`, `ExtConvParticipantIntegDef`, `ExternalConversationBotDef`.

Los metadatos en crudo del flow y de los deployments están en `crudo/` (sin datos personales).

### 1.4 Lo que no he podido ver

- **El detalle del consumo de Flex Credits** (qué gasta cada cosa, por mes). Vi el saldo en «Your Account»,
  no el desglose de Digital Wallet.
- **Precios y cantidades de casi todas las líneas del contrato.** No los anoté.
- **Cuántos sandboxes quedan libres.** Solo se ven los creados (1 Developer). Enterprise Edition incluye 25
  Developer, así que deberían quedar 24 **[I]**.
- **La configuración de la app móvil:** qué deployment usa, si manda verificación de usuario y si el chat está
  visible para todos.
- **La configuración de conexión del agente** (traspaso saliente) y los parámetros del canal.
- **El contenido de las conversaciones.** No lo he leído a propósito.

## 2. Opciones de integración

Sobre los nombres: Salesforce llama ahora **Enhanced Chat** a Messaging for In-App and Web, y **Agentforce
Contact Center** a lo que era Digital Engagement.

### (a) Bot externo dentro del canal actual: Bring Your Own Bot for Messaging

**Estado [C]:** publicado en Summer '26. La guía no lo marca como beta ni piloto. Es reciente: seis meses.

**Qué es [C]:** «integra bots de terceros con los canales de Enhanced Messaging»; Salesforce se queda con el
enrutamiento y los informes. Sirve para canales Enhanced Chat como el de Voltio: la guía remite a «Create
Your First Enhanced Chat Channel and Deployment» al elegir canal.

**Flujo de un mensaje:**

1. El cliente escribe en la app. El mensaje entra por el canal `voltioChat`, igual que hoy. **[C]**
2. El flow de enrutamiento hace «Route Work» a «External Conversation Bot» (el bot de HappyRobot), con cola
   de reserva. **[C]**
3. Salesforce publica el evento en un platform event personalizado. **[C]**
4. El conector, suscrito a ese evento, acepta el trabajo (API «Update an AgentWork Record», estado Accept) y
   reenvía el texto a HappyRobot. **[C]** para la parte de Salesforce.
5. HappyRobot contesta al conector por `callback_url`. **[C]**
6. El conector publica la respuesta con «Send a Message Through a Chatbot» (`POST v1/conversationEntry`).
   Admite texto, botones, carrusel, formularios e indicador de «escribiendo». **[C]**

**Traspaso a una persona:** el conector llama a «Route a Conversation» (`POST v1/route`) para transferir a una
cola. La persona recibe la conversación en Omni-Channel con todo el historial del bot. **[C]**
Solo se puede transferir a agentes con licencia de Salesforce, no a agentes externos. **[C]**

**Casos:** siguen en Salesforce. O los crea HappyRobot con su integración nativa de Salesforce, o se
reutiliza el flow de casos que ya existe. **[I]**

**Qué hay que hacer en Salesforce [C]:**

1. External Client App con JWT y el permiso «Access Interaction API resources».
2. Platform event personalizado con dos campos (tipo de evento y carga) y permisos para «SCRT2 Integration
   User».
3. Dos registros por Tooling API: `ExtConvParticipantIntegDef` y `ExternalConversationBotDef`.
4. Una rama nueva en el flow de enrutamiento.

**Qué hay que hacer en HappyRobot:** publicar el workflow y crear una clave de API. El chat se puede manejar
de servidor a servidor: `POST /chat/tokens` con `callback_url`, `POST /chat/sessions` y
`POST /chat/sessions/{id}/messages`. **[C]**

**Qué hay que desarrollar:** el conector. Un servicio que se suscribe al platform event, guarda la relación
entre la conversación de Salesforce y la sesión de HappyRobot, y traduce en los dos sentidos. Salesforce
publica uno de ejemplo, pensado solo para pruebas. **[C]**

**Cambios en la app:** ninguno. **[I]**

**Limitaciones:**

- Es bot a cliente; no vale para meter agentes humanos externos. **[C]**
- Que BYOB admita un tipo de mensaje no garantiza que el canal lo muestre. **[C]**
- Requiere API 64.0 o posterior; la org está en la 68. **[C]**
- Hay que alojar y vigilar el conector: si se cae, las conversaciones van a la cola de reserva. **[I]**
- HappyRobot envía cada respuesta al `callback_url` una sola vez y no reintenta si falla. **[C]**
- El traspaso lo decide el bot: hay que darle a HappyRobot una herramienta que avise al conector. **[I]**

### (b) Bring Your Own Channel

Hay dos productos con nombre parecido **[C]**:

- **Bring Your Own Channel for Messaging:** conecta un servicio de mensajería externo a Salesforce.
- **Bring Your Own Channel for CCaaS:** conecta un proveedor de contact center (Genesys, por ejemplo).

**Flujo [C]:** el canal deja de ser de Salesforce. Un sistema externo recibe el mensaje del cliente y lo mete
en Salesforce por la Interaction Service API; lo que escriben los agentes o los bots de Salesforce sale por
un platform event hacia ese sistema.

**Traspaso y casos:** en Salesforce, con Omni-Channel. **[C]**

**Qué hay que desarrollar [C]:** access token, platform event, registro Conversation Channel Definition, canal
nuevo y una connected app. Además, toda la parte del cliente: el chat de la app dejaría de usar el SDK de
Salesforce. **[I]**

**Cambios en la app:** sí, y grandes: hay que sustituir el chat. **[I]**

**Licencia [C]:** «Digital Engagement SKU with the Partner Messaging add-on license».

**Estado:** disponible con carácter general. **[I]** (la guía no lo marca como beta).

**Valoración:** resuelve el problema contrario al de Voltio. Sirve para traer un canal ajeno a Salesforce, no
para poner un bot ajeno en un canal de Salesforce. La variante CCaaS solo tendría sentido si el chat pasara a
Genesys, que es otro proyecto.

### (c) Agentforce por delante, llamando a HappyRobot como acción

**Flujo [I]:** el mensaje llega a Agentforce como hoy. Un tema del agente llama a una acción (Apex invocable
o flow con llamada HTTP) que envía la pregunta a HappyRobot y devuelve la respuesta, que Agentforce reescribe
o repite.

**Traspaso y casos:** Agentforce, como hoy.

**Qué hay que desarrollar [C]:** una acción personalizada (Apex invocable, External Service a partir de una
especificación OpenAPI, o flow) y una credencial con nombre.

**Cambios en la app:** ninguno.

**Limitaciones:**

- La API de chat de HappyRobot es asíncrona: la respuesta llega por WebSocket o por `callback_url`, no en la
  misma llamada. **[C]** Una acción de Agentforce necesita la respuesta en el momento, así que haría falta un
  intermediario que espere, o usar otro tipo de workflow en HappyRobot. **[I]**
- Las acciones de un agente caducan a los 60 segundos y las llamadas de Apex a servicios externos tienen un
  máximo de 120. **[C]**
- Alternativa más nueva: Agentforce trae un cliente MCP (disponible con carácter general desde abril de 2026)
  que convierte herramientas de un servidor externo en acciones. Si HappyRobot expone el chat por MCP, no lo
  he comprobado. **[?]**
- Dos modelos en cadena: más latencia y dos facturas por conversación (créditos de Agentforce y de
  HappyRobot). **[I]**
- Quien conversa sigue siendo Agentforce, que puede reformular lo que diga HappyRobot. No es «el chat de
  HappyRobot en la app». **[I]**

**Valoración:** es la única que no necesita licencia nueva, pero no cumple el objetivo de sustituir al agente.
Sirve como plan C o para usar HappyRobot solo como base de conocimiento.

### (d) Chat de HappyRobot directo en la app

**Flujo [C]:** la app habla con HappyRobot sin pasar por Salesforce. Dos formas: el widget web (script en una
página, solo dominios registrados) o una interfaz propia con el SDK (`@happyrobot-ai/sdk`: token desde el
servidor de Voltio, sesión y WebSocket).

**Casos [C]:** HappyRobot tiene integración nativa con Salesforce (consulta SOQL, crear, leer, actualizar y
borrar registros; OAuth; admite sandboxes desde junio de 2026). Puede crear el caso al terminar.

**Traspaso a una persona [C]:** el agente de texto tiene escalado. El modo genérico avisa por webhook y ofrece
dos endpoints: uno para que una persona conteste dentro de la sesión y otro para devolver el control al bot o
cerrar. No hay integración hecha con Omni-Channel: habría que construir dónde contesta la persona, o renunciar
al traspaso en vivo y crear un caso. **[I]**

**Cambios en la app:** sí. Como mínimo una pantalla web con el widget; lo correcto, una interfaz nativa. Y un
servicio en el backend de Voltio que emita los tokens. **[I]**

**Limitaciones:**

- El widget es solo de entrada y solo carga en dominios registrados. **[C]**
- Las conversaciones dejan de estar en Salesforce como sesiones de mensajería; solo quedaría el caso. **[I]**
- El equipo de atención pierde la consola única si hay traspaso en vivo. **[I]**

**Estado:** disponible con carácter general en HappyRobot. **[C]**

### Comparación

| | (a) BYOB | (b) BYOC | (c) Agentforce + acción | (d) HappyRobot directo |
|---|---|---|---|---|
| Cambia la app | No | Sí, mucho | No | Sí |
| Quién conversa | HappyRobot | Bot de Salesforce o externo | Agentforce | HappyRobot |
| Traspaso a persona | Omni-Channel | Omni-Channel | Omni-Channel | A construir |
| Casos | Salesforce | Salesforce | Salesforce | Por integración |
| Desarrollo | Conector | Canal y cliente | Acción e intermediario | Pantalla y backend |
| Licencia nueva | Por confirmar | Sí | No | No |
| Estado | Summer '26 | General | General | General |

## 3. Licencias

| Opción | Qué pide | Qué tiene la org | Qué falta |
|---|---|---|---|
| (a) BYOB | Edición Enterprise, Unlimited o Developer «with the Agentforce Contact Center Digital add-on with Partner Messaging Bot» **[C]** | Enterprise Edition, Enhanced Chat (70 PSL), Messaging User (30), Partner Messaging User (30, sin usar), Agentforce **[C]**. Ninguna PSL con «Bot» en el nombre **[C]** | El contrato tiene «Digital Engagement - Enterprise Edition», no «Agentforce Contact Center Digital», y no tiene «Partner Messaging Bot» **[C]**. Falta contratarlo; si obliga a cambiar de SKU, **[?]** |
| (b) BYOC | «Digital Engagement add-on with Partner Messaging» o «Agentforce Contact Center Digital add-on with Partner Messaging» **[C]** | PSL «Partner Messaging User» (30) y, en el contrato, «Digital Engagement» y «Partner Contact Center» **[C]**. No hay una línea «Partner Messaging» con ese nombre | Confirmar con Salesforce que «Partner Contact Center» lo cubre **[?]** |
| (c) Acción | Agentforce Service Agent y sus créditos **[I]** | Agentforce activo y en uso; 596.222 Flex Credits sin gastar de 617.034 **[C]** | Nada |
| (d) Directo | Nada de mensajería en Salesforce. Un usuario de integración para crear casos **[I]** | 2 licencias Salesforce Integration libres **[C]** | Nada en Salesforce; contrato y créditos de HappyRobot |

Notas:

- **Dos fuentes para BYOB.** La guía de desarrollo dice solo «Make sure that you have the Agentforce Contact
  Center Digital SKU». La tabla de ediciones de la ayuda es más precisa y añade «with Partner Messaging Bot».
  Me quedo con la tabla. **[C]**
- **«Partner Messaging» no es «Partner Messaging Bot».** El primero es el add-on de Bring Your Own Channel; el
  segundo, el de Bring Your Own Bot. La PSL que tiene la org es del primero. **[C]**
- **Digital Engagement o Agentforce Contact Center Digital.** Enhanced Chat se obtiene con cualquiera de los
  dos; BYOB solo se ofrece con el segundo, que existe desde febrero de 2026 y se factura por créditos de
  mensaje **[?]** (esto último lo vi solo en un extracto de buscador). Voltio sigue en Digital Engagement
  **[C]**, así que BYOB podría obligar a cambiar de SKU **[I]**.
- **Consumo con BYOB.** El bot no es Agentforce, así que no debería gastar Flex Credits **[I]**. Si BYOB tiene
  precio por conversación o por mensaje, no lo he encontrado **[?]**.
- **Consumo de Agentforce (opción c y agente actual).** Por defecto se mide por acción: 20 Flex Credits por
  acción, a 500 USD de lista por cada 100.000 créditos. Los traspasos a una persona y los cambios de tema no
  cuentan como acción. **[C]**
- **Otros precios.** No doy los de Digital Engagement, Agentforce Contact Center Digital ni los add-ons: no los
  he visto en una página oficial abierta.

## 4. Agente en paralelo para probar

### 4.1 Qué significa «en paralelo»

Un segundo recorrido completo que no comparte nada con el actual:

- canal de mensajería nuevo (Enhanced Chat), por ejemplo `voltioChatPruebas`;
- deployment nuevo de tipo **Web**, que se prueba desde el navegador sin tocar la app;
- flow de enrutamiento propio;
- cola de reserva propia, con Jose como único miembro;
- agente nuevo (Agentforce o el bot externo) con su usuario y sus permisos.

### 4.2 Riesgos de hacerlo en producción

- **Casos reales por pruebas [C]:** el flow «Create a case when chat is abandoned» salta con cualquier sesión
  atendida por un bot que termine sin caso. No filtra por canal. Cada prueba que se abandone crearía un caso
  real.
- **Colas compartidas [I]:** si el canal de pruebas usa «Chat Agents» como reserva, un fallo manda la prueba a
  los dos agentes reales.
- **Créditos [C]:** un segundo agente de Agentforce gasta del mismo saldo que el de producción. La vista
  previa en el constructor también se mide; solo las pruebas del Testing Center de Agentforce Studio no
  consumen.
- **Límites [C]:** 750 conversaciones con agente y 750 sesiones de chatbot al mes, compartidas.
- **Datos reales [I]:** las pruebas quedan mezcladas en informes y en Data Cloud.
- **Cambios de configuración [I]:** External Client App, platform event y permisos de «SCRT2 Integration User»
  son cambios en producción que afectan a toda la mensajería.

### 4.3 Alternativas

- **Developer Edition:** org gratuita y aparte. Sirve para aprender Agentforce y montar el recorrido completo
  sin riesgo. No tiene los flows ni los datos de Voltio. Detalle en 4.5.
- **Sandbox Developer de Voltio:** copia la configuración (canal, flow, agente, colas) sin datos. Es donde
  tiene sentido probar la integración real. Ya existe `Dev2`; no sé quién lo usa. Ojo: el sandbox también
  gasta créditos de producción (4.5).

### 4.4 Vía recomendada y pasos

Dos fases: aprender en Developer Edition, integrar en sandbox. Producción, solo al final y con un canal
aparte.

**Fase 1. Developer Edition (aprender, sin riesgo)**

1. Crear la org gratuita con Agentforce desde developer.salesforce.com/signup.
2. Activar Omni-Channel y crear una cola de pruebas con tu usuario.
3. Crear un canal Enhanced Chat y un deployment Web («Create Your First Enhanced Chat Channel and
   Deployment»).
4. Crear un Agentforce Service Agent sencillo y un flow de enrutamiento que le mande las conversaciones.
5. Probar con el botón «Test Messaging» del deployment Web.
6. Comprobar si la org deja crear los registros de BYOB (paso 3 de la fase 2). Si deja, montar ahí el conector
   de ejemplo de Salesforce.

**Fase 2. Sandbox Developer de Voltio (la integración real)**

1. Pedir un sandbox Developer nuevo, o permiso para usar `Dev2`.
2. Reactivar Agentforce en el sandbox, en este orden: Data 360 (hasta 60 minutos; no seguir hasta que
   termine) y después Einstein. Volver a publicar el deployment de chat.
3. Crear el canal `voltioChatPruebas`, su deployment Web, su flow y su cola.
4. Crear la External Client App con JWT.
5. Crear el platform event y dar permisos a «SCRT2 Integration User».
6. Crear `ExtConvParticipantIntegDef` y `ExternalConversationBotDef`. Si falla por licencia, aquí se sabe.
7. Levantar el conector de ejemplo (`byo-demo-connector`) en local y comprobar que el bot acepta el trabajo y
   contesta.
8. Sustituir el ejemplo por el conector propio, que habla con HappyRobot (entorno `development`).
9. Probar el traspaso a la cola de pruebas y la creación de casos.

**Fase 3. Producción (cuando la 2 funcione)**

1. Repetir la configuración con canal, flow y cola de pruebas propios.
2. Antes de nada, pedir que el flow de chats abandonados excluya el canal de pruebas.
3. Añadir al flow actual un tercer valor del ajuste `LiveChatSupportedBy` (por ejemplo 2 = bot externo). El
   cambio de Agentforce a HappyRobot, y la vuelta atrás, es cambiar un número.

### 4.5 Developer Edition, sandboxes y consumo: lo que dice Salesforce

**Developer Edition [C]:**

- Agentforce incluido y gratuito, con un límite de 150 peticiones de generación por hora.
- Enhanced Chat incluido.
- Orden de activación: Data Cloud, Einstein Generative AI y Agentforce.
- Salesforce puede cerrar la org si nadie entra en 45 días.
- BYOB figura para Developer Edition, pero «con el add-on Partner Messaging Bot». Si una org gratuita lo trae,
  no lo he encontrado **[?]**: se comprueba al intentar crear los registros.

**Sandboxes [C]:**

- Enterprise Edition incluye 25 sandboxes Developer y 1 Partial Copy. Un Developer copia solo metadatos y
  tiene 200 MB de datos.
- Salesforce recomienda sandboxes Developer para trabajar con Agentforce.
- Tras crearlo hay que activar a mano Data 360 y Einstein.
- El botón «Test Messaging» no aparece en un sandbox copiado de producción: hay que poner el deployment en una
  página Visualforce. Y tras cada refresco hay que volver a publicarlo.
- **El sandbox consume.** Las pruebas de Agentforce en sandbox se miden, y el uso de Data 360 en un sandbox
  gasta créditos de la org de producción (con multiplicador reducido). Digital Wallet solo se ve desde
  producción.

**Probar sin la app [C]:**

- Deployment Web y botón «Test Messaging» (solo para chat web).
- Aplicaciones de ejemplo de Salesforce: iOS (usa el `config.json` que se descarga del deployment) y una web
  en React para la API de Enhanced Chat.
- Para el lado del bot, el conector de ejemplo `byo-demo-connector`.

**Qué habría que cambiar en la app para apuntar a otro deployment [I]:** el fichero de configuración del SDK
(org, nombre del deployment y URL). No hace falta para probar si se usa un deployment Web.

## 5. Recomendación y preguntas abiertas

### Recomendación

1. **Ir por (a), Bring Your Own Bot.** Es la única que cumple las tres condiciones: la app no cambia,
   HappyRobot es quien conversa y el traspaso y los casos siguen en Salesforce.
2. **Antes de construir, confirmar la licencia** con Salesforce. Es lo único que puede tumbar la vía.
3. **Si la licencia no está o no compensa**, elegir según qué se pueda tocar:
   - si la app puede cambiar: (d), con creación de casos y sin traspaso en vivo, que es lo que hace hoy el
     agente v5;
   - si la app no puede cambiar: (c), sabiendo que quien conversa sigue siendo Agentforce.
4. **Descartar (b).** Resuelve otro problema.
5. **Tener en cuenta el volumen.** Con 4 a 41 conversaciones al mes, el coste fijo de mantener un conector
   pesa más que el consumo. Conviene saber por qué el chat se usa tan poco antes de invertir.

### Diagrama del flujo recomendado

```
 App de Voltio (SDK de Salesforce, sin cambios)
        |
        v
 Canal Enhanced Chat «voltioChat»
        |
        v
 Flow OmniChannelVoltioChat
        |  ajuste LiveChatSupportedBy
        |--- 0 --> cola «Chat Agents» (personas)
        |--- 1 --> Agentforce «Voltio Chat» (hoy)
        '--- 2 --> bot externo (nuevo)
                     |
                     v
              platform event
                     |
                     v
              CONECTOR (a construir)
               |                 ^
   mensaje del cliente           |  respuesta (callback_url)
               v                 |
              HappyRobot «Voltio Chat (prototipo)»
                     |
                     |  el conector publica la respuesta:
                     |  POST v1/conversationEntry
                     v
              el cliente la ve en la app

 Si hace falta una persona:
   HappyRobot avisa al conector --> POST v1/route --> cola «Chat Agents»
   La persona ve el historial completo en Omni-Channel.

 Casos: HappyRobot los crea en Salesforce con su integración nativa,
        o se reutiliza el flow «Case IA - Chat create case».
```

### Preguntas para Salesforce

1. El contrato 03777361 tiene «Digital Engagement - Enterprise Edition» y «Partner Contact Center». ¿Se puede
   añadir «Partner Messaging Bot» sobre eso, o hay que pasar a «Agentforce Contact Center Digital»? ¿Qué
   cuesta y qué cambia en la facturación de la mensajería?
2. ¿BYOB tiene coste por conversación o por mensaje? ¿Cuenta para el límite de 750 conversaciones?
3. ¿BYOB está disponible en sandboxes Developer y en Developer Edition?
4. ¿Qué límites tiene la Interaction Service API (peticiones por minuto, tamaño de mensaje)?
5. ¿El bot externo recibe los datos previos al chat (`ContactId`, origen) o hay que leerlos de la sesión?
6. ¿Las pruebas de BYOB en sandbox consumen créditos de mensajería de producción?

### Preguntas para HappyRobot

1. ¿Hay conector hecho para Salesforce Messaging o BYOB, o está previsto?
2. Con `callback_url`: ¿hay evento de fin de sesión y de escalado, o solo mensajes?
3. ¿Cuánto dura una sesión de chat sin actividad y cómo se reanuda desde el servidor?
4. ¿La API de chat de servidor a servidor tiene límites de peticiones?
5. ¿Dónde se procesan y guardan las conversaciones (región de la UE)?

### Preguntas para Voltio

1. ¿Por qué el chat tiene tan poco uso? ¿Está visible para todos los usuarios?
2. ¿Se quiere traspaso en vivo a una persona, o basta con crear un caso como hace el agente v5?
3. ¿Quién mantiene la org y quién usa el sandbox `Dev2`?
4. ¿Quién alojaría el conector (Voltio, Mutua, un proveedor)?
5. ¿La app envía verificación de usuario al chat? ¿Qué deployment usa?
6. ¿Qué cubre la línea «Help Agent Resolutions» del contrato y cómo convive con los Flex Credits?

## Fuentes

Salesforce (leídas el 07/12/2026):

- BYOB, presentación: https://developer.salesforce.com/docs/service/messaging-byob/overview
- BYOB, requisitos: https://developer.salesforce.com/docs/service/messaging-byob/guide/get-started.html
- BYOB, pasos: https://developer.salesforce.com/docs/service/messaging-byob/guide/integrate-your-bot.html
- BYOB, External Client App: https://developer.salesforce.com/docs/service/messaging-byob/guide/create-external-client-app.html
- BYOB, platform event: https://developer.salesforce.com/docs/service/messaging-byob/guide/create-platform-event.html
- BYOB, registros: https://developer.salesforce.com/docs/service/messaging-byob/guide/create-entity-records.html
- BYOB, flow: https://developer.salesforce.com/docs/service/messaging-byob/guide/configure-flow-routework.html
- BYOB, canal: https://developer.salesforce.com/docs/service/messaging-byob/guide/configure-messaging-channel.html
- BYOB, conector de ejemplo: https://developer.salesforce.com/docs/service/messaging-byob/guide/set-up-byob-demo-connector.html
- BYOB, pruebas: https://developer.salesforce.com/docs/service/messaging-byob/guide/test-byob-apis.html
- BYOB, notas de versión de la guía: https://developer.salesforce.com/docs/service/messaging-byob/guide/release-notes.html
- BYOB, notas de versión Summer '26: https://help.salesforce.com/s/articleView?id=release-notes.rn_messaging_byob.htm&release=262&type=5
- Entidades de BYOB: https://developer.salesforce.com/docs/service/interaction-service-api/references/interaction-service-reference/byob-setup-entities.html
- Enviar mensaje como bot: https://developer.salesforce.com/docs/service/interaction-service-api/references/interaction-service-reference/api-conversationEntry-post.html
- Enrutar o transferir: https://developer.salesforce.com/docs/service/interaction-service-api/references/interaction-service-reference/api-route.html
- Aceptar o cerrar trabajo: https://developer.salesforce.com/docs/service/interaction-service-api/references/interaction-service-reference/api-agentWork-patch.html
- Registrar capacidades: https://developer.salesforce.com/docs/service/interaction-service-api/references/interaction-service-reference/api-capabilities.html
- Interaction Service API: https://developer.salesforce.com/docs/service/interaction-service-api/guide/get-started.html
- BYOC for Messaging: https://developer.salesforce.com/docs/service/messaging-partner/guide/introduction.html
- BYOC, integración propia: https://developer.salesforce.com/docs/service/messaging-partner/guide/create-your-own-integration.html
- BYOC for CCaaS: https://developer.salesforce.com/docs/service/messaging-byoc-ccaas/guide/introduction.html
- Bots de terceros en CCaaS: https://developer.salesforce.com/docs/service/messaging-byoc-ccaas/guide/third-party-bots.html
- API de Enhanced Chat para cliente propio: https://developer.salesforce.com/docs/service/messaging-api/guide/get-started.html
- Ediciones y add-ons de mensajería (Enhanced Chat, BYOC, BYOB): https://help.salesforce.com/s/articleView?id=service.messaging_editions.htm&type=5
- Flex Credits y qué se factura: https://help.salesforce.com/s/articleView?id=ai.usage_flex_credits.htm&type=5
- Precios de Agentforce: https://www.salesforce.com/agentforce/pricing/
- Uso y facturación de IA generativa (pruebas y sandbox): https://help.salesforce.com/s/articleView?id=ai.generative_ai_usage.htm&type=5
- Digital Wallet: https://help.salesforce.com/s/articleView?id=xcloud.wallet_access.htm&type=5
- Acciones personalizadas de agente: https://help.salesforce.com/s/articleView?id=ai.copilot_actions_custom.htm&type=5
- Límites de los agentes (60 s por acción): https://help.salesforce.com/s/articleView?id=ai.copilot_considerations.htm&type=5
- Cliente MCP de Agentforce: https://help.salesforce.com/s/articleView?id=ai.agent_mcp.htm&type=5
- Developer Edition con Agentforce: https://help.salesforce.com/s/articleView?id=xcloud.overview_developer_edition_agentforce_datacloud.htm&type=5
- Agentforce en sandbox (qué reactivar): https://developer.salesforce.com/docs/ai/agentforce/guide/agent-dx-set-up-env.html
- Data 360 en sandbox, facturación: https://help.salesforce.com/s/articleView?id=data.c360_a_data_cloud_sandbox_billing_considerations.htm&type=5
- Tipos de sandbox y cuántos incluye cada edición: https://help.salesforce.com/s/articleView?id=platform.data_sandbox_environments.htm&type=5
- Probar un deployment web: https://help.salesforce.com/s/articleView?id=service.miaw_web_test.htm&type=5
- Limitaciones de Enhanced Chat (sandbox): https://help.salesforce.com/s/articleView?id=service.miaw_considerations_and_limitations.htm&type=5
- App de ejemplo iOS: https://github.com/Salesforce-Async-Messaging/messaging-in-app-ios/tree/master/examples/MessagingUIExample
- Conector de ejemplo: https://github.com/salesforce-misc/byo-demo-connector
- Esquemas de la API: https://github.com/salesforce-misc/interaction-service-apis

HappyRobot (leídas el 07/12/2026):

- Chatbot: https://platform.eu.happyrobot.ai/docs/text-agents/chatbot
- Token de chat y `callback_url`: https://platform.eu.happyrobot.ai/docs/api-reference/endpoints/chat/post-chat-tokens
- Enviar mensaje: https://platform.eu.happyrobot.ai/docs/api-reference/endpoints/chat/post-chat-sessions-id-messages
- Crear sesión: https://platform.eu.happyrobot.ai/docs/api-reference/endpoints/chat/post-chat-sessions
- Tutorial del SDK: https://platform.eu.happyrobot.ai/docs/developer-tools/sdk/chatbot-tutorial
- Escalado en agentes de texto: https://platform.eu.happyrobot.ai/docs/text-agents/overview#escalation
- Integración con Salesforce: https://platform.eu.happyrobot.ai/docs/integrations/data/salesforce
