# Voltio: que una persona de Salesforce entre en el chat de HappyRobot desde Omni-Channel

Fecha: 07/12/2026. Continúa `integracion-app.md` (misma carpeta). Análisis de solo lectura: consultas SOQL a la org de
producción de Voltio, documentación de Salesforce (Interaction Service API, Bring Your Own Channel) y de HappyRobot
(escalado «Generic Webhook»). No se ha cambiado nada.

Marcas: **[C]** comprobado; **[I]** inferencia; **[?]** sin confirmar.

## Resumen

- **Sí se puede y está documentado [C].** Salesforce tiene una API pensada justo para esto: la **Interaction Service
  API** de *Bring Your Own Channel* (BYOC). Un servicio intermediario mete los mensajes del cliente en Salesforce como
  una sesión de mensajería (`MessagingSession`). Omni-Channel la reparte a una persona, que contesta desde la consola
  estándar. La respuesta sale por un platform event que el intermediario recoge y reenvía a HappyRobot. Salesforce
  documenta incluso el caso «bot de terceros que escala a una persona con el historial del bot» (BYOC for CCaaS,
  *third-party bots*).
- **La licencia parece estar [I].** BYOC pide «Digital Engagement SKU with the Partner Messaging add-on» **[C]**. La org
  tiene Digital Engagement en el contrato y la licencia «Partner Messaging User» (30, sin usar), además del permission
  set `sfdc_scrt2` que exige la guía **[C]**. Hay que confirmarlo con Salesforce, pero a diferencia de Bring Your Own Bot
  no parece hacer falta comprar nada.
- **Del lado de HappyRobot también está [C]:** el escalado «Generic Webhook» avisa al empezar, por cada mensaje del
  cliente y al terminar, y deja que el sistema externo conteste dentro de la sesión y devuelva el control al bot.
- **Dificultad: media [I].** Unas 4–7 semanas de una persona con experiencia en Salesforce y en integraciones. Hay
  que hacer configuración en Salesforce y un conector (servicio) que traduce entre las dos APIs. La app casi no cambia:
  el cliente sigue en la misma pantalla y en la misma sesión de HappyRobot.
- **El problema no es técnico [C/I]:** hoy en Omni-Channel no trabaja nadie con chats. La presencia de Omni se usó por
  última vez en mayo de 2026 (13 registros en total). Los 96 trabajos de los últimos 180 días son todos del canal de
  mensajería y casi todos del bot. Antes de construir, hay que saber quién atendería, en qué horario y desde qué
  herramienta (la voz va por Genesys).

---

## 1. Lo que hay en la org (consultas del 07/12/2026) [C]

| Pieza | Valor |
|---|---|
| Edición | Enterprise Edition, producción (instancia SWE10) |
| PSL «Partner Messaging User» (`PartnerMessagingUser`) | 30 en total, 0 usadas, activa hasta el 02/02/2029 |
| PSL «Messaging User» | Dos: `LiveMessageUserPsl` (30 / 1) y `EasyServiceMessagingSessionPsl` (40 / 0) |
| PSL «Enhanced Chat User» | 70 / 1 |
| Permission set `sfdc_scrt2` («SCRT2 Integration User») | Existe (requisito de BYOC) |
| `ConversationChannelDefinition` (registro de BYOC) | Ninguno: BYOC no está montado |
| Canales de mensajería | `voltioChat` (Enhanced Chat, activo) y `Chattest` (inactivo) |
| Canales de servicio de Omni | `sfdc_livemessage` (MessagingSession), `caseChannel` (Case), `sfdc_liveagent` (chat antiguo), `sfdc_phone` (VoiceCall) |
| Estados de presencia | 20, entre ellos «Disponible (Chats)» (`availableOnlyDigitalChannels`) |
| Uso real de Omni | `UserServicePresence`: 13 registros en total, el último el 13/05/2026; 0 en los últimos 30 días |
| Trabajo enrutado | `AgentWork` en 180 días: 96, todos en `sfdc_livemessage`, el último el 30/11/2026 |
| Cola de chat | «Chat Agents», 2 miembros; configuración de enrutamiento «Chats» (dato del análisis anterior) |

Contrato de servicio (del análisis anterior): «Digital Engagement - Enterprise Edition», «Partner Contact Center -
Enterprise Edition», Service Cloud Enterprise (40).

---

## 2. Opciones

### Opción 1. Bring Your Own Channel for Messaging (recomendada)

El chat de HappyRobot se da de alta en Salesforce como un canal de mensajería externo. Salesforce solo ve la parte
escalada a una persona.

**Flujo de un traspaso**

1. El bot decide escalar (herramienta «Escalate to human», modo Generic Webhook). HappyRobot manda **Escalation
   Start** al conector con `session_id`, `reason` e `history` **[C]**.
2. El conector llama a la Interaction Service API con `POST v1/interactions`, que manda a Salesforce un mensaje del
   cliente. Si no existe conversación para ese par canal + cliente, Salesforce crea `MessagingSession` y
   `MessagingEndUser` y devuelve `conversationIdentifier` y `workItemId` (el id de la sesión) **[C]**.
3. Con el enrutamiento «propiedad de Salesforce», el canal usa su Omni-Flow: comprueba disponibilidad y lo manda a la
   cola o al agente, con cola de reserva **[C]**.
4. La persona acepta en Omni-Channel y ve la conversación en el componente estándar de mensajería de la consola
   **[C]**.
5. Cada mensaje nuevo del cliente llega de HappyRobot como **User Message** al conector, que lo pasa a Salesforce con
   `v1/interactions` (también hay eventos de «escribiendo») **[C]**.
6. La persona contesta. Salesforce publica un evento de salida (`entryType: "Message"`) en un platform event propio.
   El conector está suscrito por la **Pub/Sub API** (gRPC) **[C]**. El conector llama a `POST
   /generic-escalation/webhook` de HappyRobot con `session_id`, `message_body` e `identity` (el nombre de la persona)
   **[C]**. HappyRobot lo entrega al cliente dentro de la misma sesión del chat **[?: confirmar qué evento recibe el
   WebSocket de la app]**.
7. Al cerrar la persona la conversación, el conector llama a `POST /generic-escalation/control` con `back_to_agent` o
   `close_session` **[C]**.

**El historial del bot.** La API que sube el historial de un bot (`v1/conversationHistory`) solo vale para BYOC for
CCaaS y para Enhanced Chat, **no** para BYOC for Messaging **[C]**. Alternativas **[I]**:

- El conector escribe un resumen y la transcripción en un campo de la `MessagingSession` (con el `workItemId`) o en un
  caso enlazado, visible en la ficha de la consola.
- O se usa la variante CCaaS (opción 2), que sí lo trae de serie.

**Qué hay que construir**

| Dónde | Qué | Marca |
|---|---|---|
| Salesforce | External Client App con OAuth/JWT para la Interaction Service API; platform event propio con campos de tipo y carga, con permisos para el usuario SCRT2; registro `ConversationChannelDefinition` por Tooling API (`connectedAppType = Customer`); canal nuevo de mensajería de tipo BYOC; Omni-Flow y cola (o reutilizar «Chat Agents» y «Chats»); asignar a los agentes la PSL «Partner Messaging User» y los permisos de mensajería; página de consola con la conversación y el resumen del bot | [C] pasos de la guía |
| Conector | Servicio que (a) recibe los tres webhooks de HappyRobot y los traduce a `v1/interactions`; (b) se suscribe por Pub/Sub API al platform event y traduce a `/generic-escalation/*`; (c) guarda la relación sesión de HappyRobot ↔ conversación de Salesforce; (d) renueva el token de Salesforce; (e) reintenta (HappyRobot no reintenta sus webhooks). Puede vivir en el backend de Voltio o ser un servicio aparte. Salesforce publica un conector de ejemplo (`salesforce-misc/byo-demo-connector`), solo de referencia | [C] lo que hay; [I] el reparto |
| HappyRobot | Activar el escalado en el prompt con su descripción (cuándo escalar) y el modo Generic Webhook con las URLs del conector; mensaje al cliente mientras espera; Escalation End activado | [C] |
| App | Casi nada: mostrar los mensajes de la persona (quizá con su nombre) y un aviso de «te atiende una persona». Depende de cómo llegue el mensaje humano por el WebSocket | [?] |

**Esfuerzo [I]:** Salesforce, 1–2 semanas (con pruebas en el sandbox `Dev2`). Conector, 3–4 semanas para algo de
producción (gRPC de Pub/Sub, idempotencia, reintentos, vigilancia). Pruebas de punta a punta, 1 semana. Total, 4–7
semanas de una persona; menos si se parte del conector de ejemplo.

**Puntos delicados**

- Un cliente puede tener una sola conversación activa por canal (`SingleConversation` en canales `Custom`/BYOC)
  **[C]**. El identificador de cliente (`from`/`subject`) debe ser estable y no personal: el id de cuenta o un hash,
  no el teléfono **[I]**.
- Si no hay nadie disponible, el Omni-Flow manda a la cola de reserva y la conversación espera. Hay que decidir qué
  ve el cliente y cuándo se rinde: HappyRobot recupera el control o se crea un caso **[I]**. Mejor que el bot
  compruebe el horario antes de escalar.
- El cliente puede cerrar la app mientras espera. Sin push no se entera de la respuesta: hay que avisar por push
  (el backend de Voltio) o, al menos, mantener la sesión viva y que la vea al volver **[I]**.
- Los flows de la org que saltan con `MessagingSession` («Create a case when chat is abandoned») no filtran por canal
  y también saltarán aquí **[C: análisis anterior]**. Revisarlos antes de probar en producción.
- Créditos: la conversación de la persona también cuenta como sesión de HappyRobot abierta (tiempo y duración máxima)
  **[I]**.

### Opción 2. Bring Your Own Channel for CCaaS con «bot de terceros»

Es el patrón que Salesforce documenta para un bot externo que escala a personas de Salesforce **[C]**:

1. Al escalar, el conector crea la conversación (`POST v1/conversation`).
2. Sube el historial del bot con `v1/conversationHistory` (5 entradas por llamada, la más reciente primero).
3. Enruta con `v1/route` (enrutamiento propiedad del partner; crea el `PendingServiceRouting`).

La persona ve en la consola lo que dijo el bot y lo que dijo el cliente, con el bot identificado.

- **A favor:** el historial nativo en la consola.
- **En contra:**
  - Está pensado para proveedores de contact center: pide un «partner contact center» y SSO con Salesforce como
    proveedor de identidad **[C]**.
  - Voltio ya tiene un contact center de partner para Genesys (voz). Habría que ver si se puede crear otro solo de
    mensajería sin interferir **[?]**.
  - El conector, además, enruta **[I]**.
- **Licencia:** la misma que la opción 1 **[C]**.
- **Esfuerzo:** algo mayor que la opción 1 **[I]**.

### Opción 3. Omni-Channel sobre un objeto propio y un componente de consola (sin BYOC)

Sin licencias de mensajería: Omni-Channel enruta cualquier objeto, propio o estándar **[C:
`PendingServiceRouting.WorkItemId` admite objetos personalizados]**.

1. Al escalar, el conector crea un registro «Escalado de chat» con el resumen del bot y lo enruta a la cola.
2. La persona lo acepta en Omni.
3. Un componente LWC en la ficha muestra la conversación y un campo para contestar. Los mensajes del cliente llegan
   por platform event (`lightning/empApi`); la respuesta sale por Apex a `/generic-escalation/webhook`, con una Named
   Credential **[I]**.

- **A favor:** no depende de la licencia; todo bajo control propio.
- **En contra:** se construye a mano lo que BYOC da hecho (lista de mensajes, indicador de escritura, cierre,
  transferencias, informes de mensajería, capacidad). La experiencia del agente es peor.
- **Esfuerzo:** 5–8 semanas, con más mantenimiento **[I]**.
- **Cuándo usarla:** solo como plan B si Salesforce dice que la licencia de BYOC no está.

### Opción 4. La app cambia al chat de Salesforce que ya tiene

Al escalar, la app cierra el chat de HappyRobot y abre el chat de Salesforce que ya lleva dentro (SDK de Enhanced Chat,
`lib-salesforce-messaging`) hacia la cola de personas. Para eso hace falta un deployment o una rama del flow que no
pase por Agentforce **[I]**.

- **A favor:** no hay conector ni licencia nueva; es lo más rápido (2–3 semanas) **[I]**.
- **En contra:**
  - El cliente cambia de pantalla a mitad de conversación.
  - Hay que mantener los dos chats en la app.
  - El contexto del bot llegaría como campo oculto del prechat, que pone la app (no fiable y corto) **[I]**, o
    subiendo el historial con `conversationHistory`, que sí admite Enhanced Chat **[C]**. Esto segundo necesita la
    misma app OAuth de Interaction Service y no he comprobado si funciona sin BYOC **[?]**.
- **Cuándo usarla:** como puente para el piloto si se quiere traspaso a persona antes de tener el conector.

### Comparación

| | 1. BYOC Messaging | 2. BYOC CCaaS | 3. Objeto propio + LWC | 4. Cambiar al chat de SF |
|---|---|---|---|---|
| Consola del agente | Estándar de mensajería | Estándar, con historial del bot | Hecha a medida | Estándar |
| Historial del bot | Resumen en la ficha | Nativo | Resumen en la ficha | Prechat o `conversationHistory` [?] |
| El cliente cambia de pantalla | No | No | No | Sí |
| Licencia | Partner Messaging (parece estar) | Igual | Ninguna nueva | Ninguna nueva |
| A construir | Configuración SF + conector | Ídem + enrutado + SSO | Apex, LWC, platform events + conector | Rama del flow + cambio en app |
| Esfuerzo | Medio (4–7 sem.) | Medio-alto | Alto (5–8 sem.) | Bajo (2–3 sem.) |
| Encaja a largo plazo | Sí | Sí | Regular | No |

## 3. Arquitectura de la opción 1

```
 App Voltio            HappyRobot (chat)                 Conector                        Salesforce
 ┌───────────┐  WS   ┌──────────────────────┐  Escalation Start / User Message  ┌──────────────────────────────┐
 │ pantalla  │◀─────▶│ sesión de chat       │ ─────────────────▶ ┌──────────┐ ─▶│ Interaction Service API      │
 │ de chat   │       │  bot ⇄ escalado      │                    │ mapeo    │   │  v1/interactions             │
 └───────────┘       │                      │◀── /generic-       │ sesión ↔ │   │ MessagingSession + Omni-Flow │
                     │                      │    escalation/     │ conver-  │   │  → cola → persona (consola)  │
                     └──────────────────────┘    webhook|control │ sación   │◀──│ platform event (respuesta)   │
                                                                 └──────────┘   │  vía Pub/Sub API             │
                                                                                └──────────────────────────────┘
```

## 4. Qué haría y en qué orden [I]

1. **Antes de nada, con Voltio:** quién atendería los chats, en qué horario, desde qué herramienta (¿Salesforce o
   Genesys?) y qué volumen se espera. Sin respuesta a esto, la opción 4 o «crear caso» bastan.
2. **Con Salesforce (una pregunta):** «¿El contrato 03777361, con Digital Engagement y las 30 licencias Partner
   Messaging User, cubre Bring Your Own Channel for Messaging con una integración propia (sin paquete de AppExchange)?
   ¿Y la variante CCaaS con bots de terceros?».
3. **Prueba de concepto en `Dev2`** (1–2 semanas): canal BYOC, el conector de ejemplo de Salesforce apuntando a un
   workflow de HappyRobot en development, y una persona contestando desde la consola. Comprobar:
   - cómo llega el mensaje humano a la app;
   - que el resumen del bot se ve bien;
   - qué pasa si nadie acepta.
4. **Conector de producción** y piloto con usuarios internos, detrás del mismo interruptor que el chat nuevo.

## 5. Preguntas abiertas

**Salesforce**
1. Licencia: ¿cubre BYOC for Messaging en una integración propia? ¿Y BYOC for CCaaS?
2. ¿Puede convivir un segundo contact center de partner (solo mensajería) con el de Genesys?
3. ¿Tiene el sandbox `Dev2` las mismas licencias para probar?

**HappyRobot**
4. En el canal chatbot, ¿cómo llega al WebSocket del cliente la respuesta de `/generic-escalation/webhook`
   (`response-*` o otro evento)? ¿Se puede distinguir humano de bot?
5. Durante el escalado, ¿cuenta la sesión para la inactividad y la duración máxima? ¿Se puede ampliar solo en ese
   tramo?
6. ¿Los webhooks de salida tienen reintentos o firma para verificar el origen?

**Voltio**
7. ¿Quién atiende, en qué horario y con qué herramienta? ¿Cuántos traspasos al día se esperan?
8. ¿Basta con crear un caso fuera de horario?

## Fuentes

- Org de Voltio (producción), SOQL de solo lectura: `PermissionSetLicense`, `PermissionSet`,
  `ConversationChannelDefinition`, `MessagingChannel`, `ServiceChannel`, `ServicePresenceStatus`, `UserServicePresence`,
  `AgentWork`, `Organization`.
- Salesforce Developers, guía de BYOC for Messaging: [Get Started](https://developer.salesforce.com/docs/service/messaging-partner/guide/introduction.html),
  [Create Your Own Messaging Provider Integration](https://developer.salesforce.com/docs/service/messaging-partner/guide/create-your-own-integration.html),
  [Outbound Event Reference](https://developer.salesforce.com/docs/service/messaging-partner/references/outbound-event-reference/outbound-event-reference.html),
  [Test the Interaction Service APIs](https://developer.salesforce.com/docs/service/messaging-partner/guide/test-apis.html).
- Interaction Service API: [Send Inbound Message Interactions](https://developer.salesforce.com/docs/service/interaction-service-api/references/interaction-service-reference/api-interaction-api.html),
  [Establish a Conversation](https://developer.salesforce.com/docs/service/interaction-service-api/references/interaction-service-reference/api-conversation.html),
  [Send Historical Conversation Entries](https://developer.salesforce.com/docs/service/interaction-service-api/references/interaction-service-reference/api-conversationHistory.html),
  [Route a Conversation](https://developer.salesforce.com/docs/service/interaction-service-api/references/interaction-service-reference/api-route.html).
- BYOC for CCaaS: [Get Started](https://developer.salesforce.com/docs/service/messaging-byoc-ccaas/guide/introduction.html),
  [Enable Third-Party Bots for a Partner Contact Center](https://developer.salesforce.com/docs/service/messaging-byoc-ccaas/guide/third-party-bots.html).
- [PendingServiceRouting](https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/api/sforce_api_objects_pendingservicerouting.htm).
- HappyRobot: `text-agents/overview#escalation` (Generic Webhook, endpoints de entrada) y notas de versión del
  18/05/2026.
