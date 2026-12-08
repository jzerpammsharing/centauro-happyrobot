# Voltio Chat: qué se puede aprovechar de Salesforce para que resuelva más (07/12/2026)

Análisis de solo lectura. No he cambiado nada en HappyRobot ni en Salesforce.

- **Workflow:** «Voltio Chat (prototipo)» `01a2518b-2ff7-743e-820a-04bc051f7094`, rama `development-branch`.
- **Org de Salesforce:** la de Voltio, producción, alias `voltio`. Solo SOQL y Tooling API de lectura.

Marcas: **[C]** comprobado (consulta, metadato o documentación), **[I]** inferido, **[?]** no lo he podido ver.

## Resumen

1. **La integración de HappyRobot con Salesforce sirve, pero la credencial que hay no.**
   - La integración nativa trae SOQL, crear, leer, actualizar y borrar registros. Se cuelga como herramienta del agente de texto. **[C]**
   - La única credencial del workspace («SalesforceC») apunta a la org de **Centauro**, no a la de Voltio. **[C]**
   - Para Voltio hace falta un usuario de integración y una External Client App nuevos. Quedan 2 licencias Salesforce Integration libres. **[C]**
2. **En Salesforce hay mucho más de lo que parecía.**
   - Las **cuentas** (505.000 cuentas personales), con estado del cliente, estado de la documentación, caducidad del carnet, suscripción y mutualista. **[C]**
   - Los **viajes** (4 millones), sincronizados casi en tiempo real desde el back-office («Chipi»), con estado, duración, kilómetros, tarifa, importe y vehículo. **[C]**
   - Los **casos**, con su motivo y su viaje enlazado. **[C]**
3. **Lo que no está en Salesforce:**
   - reembolsos (el campo `MM_Refunded__c` está vacío en los 4 millones de viajes);
   - cargos extra y multas (`MM_TripCharges__c`: 0 registros);
   - cupones y promociones (`MM_Coupon__c`: 0 registros);
   - facturas;
   - el estado real de los coches (se dejó de actualizar el 09/03/2026);
   - las reservas de Voltio Rent;
   - cualquier acción sobre el coche.

   Salesforce **no llama** al back-office ni a la telemática: no hay credenciales ni endpoints hacia ellos. Finalizar un viaje o abrir un coche en remoto se hace en Chipi, fuera de Salesforce. **[C]**
4. **Cuánto podría subir la resolución.** Es una estimación; los rangos van al final del apartado 4.

   | Canal | Hoy | Prudente (el bot registra y el equipo decide) | Ambicioso (el bot ejecuta) |
   |---|---|---|---|
   | Correo | 22 % | 53 % | 64 % |
   | Llamadas | 15 % | 26–27 % | 52 % |

   El salto de las llamadas en el escenario ambicioso sale casi todo de las urgencias en viaje. Para eso hace falta una **API del back-office de Voltio** que finalice y abra en remoto: Salesforce no la tiene.
5. **Recomendación, por orden:**
   1. consultar la cuenta y los viajes (solo lectura);
   2. registrar el caso, con el viaje enlazado;
   3. ver los casos recientes del cliente;
   4. pedir ya al back-office las APIs de finalizar y abrir en remoto.

   El traspaso a una persona dentro del chat depende de la vía de integración del chat, no de Salesforce.

---

## 1. Qué ofrece HappyRobot

### 1.1 Integración nativa con Salesforce [C]

Documentación: `docs/integrations/data/salesforce` y notas de versión del 03/03/2026 y del 08/06/2026.

**Acciones:**

| Acción | Qué hace |
|---|---|
| SOQL Query | Cualquier consulta SOQL; devuelve una lista de registros |
| Create Record | Crea un registro de cualquier objeto, estándar o personalizado, con pares campo-valor |
| Get Record | Lee un registro por Id, con los campos que se elijan |
| Update Record | Cambia campos de un registro |
| Delete Record | Borra un registro por Id |

No hay acción específica para adjuntos. Subir un fichero sería un Create Record sobre `ContentVersion` con el contenido en base64 y el enlace al caso (`FirstPublishLocationId`). **[I]** No lo he probado.

**Autenticación:**

- **External Client App con client credentials** (la recomendada para producción). Todas las acciones corren como un usuario de integración dedicado, sin persona detrás. El usuario lleva:
  - licencia «Salesforce Integration» y perfil «Minimum Access - API Only Integrations»;
  - un permission set con licencia «Salesforce API Integration», con permisos solo sobre los objetos y campos necesarios.

  Los registros que cree aparecen con ese usuario como creador.
- **User OAuth:** las acciones corren como la persona que se conecta. Solo vale para pruebas.
- **Sandbox:** se conecta con el My Domain del sandbox (soportado desde el 08/06/2026).
- **Credenciales dinámicas:** el Id de la credencial puede ir en una variable.

**Lo que hay hoy en el workspace [C]:**

- Una credencial Salesforce, «SalesforceC», de tipo client credentials, contra `centauro-rentacar.my.salesforce.com`, con un usuario de integración de Centauro. **No sirve para Voltio.**
- Un workflow de referencia, «Test Salesforce (Client Credentials)» (`wg2atqkk82xa`, sin publicar): webhook → Python que normaliza el teléfono → SOQL Query → Python que da forma al resultado. Es justo el patrón de «identificar al cliente por teléfono», y se puede copiar.
- «Voltio Chat (prototipo)» tiene hoy 3 nodos: Chatbot Request → Inbound Text Agent → Prompt. Ninguna herramienta.

### 1.2 Cómo se exponen como herramientas a un agente de texto [C]

- Una **herramienta** se cuelga del nodo de prompt. Lleva:
  - nombre, descripción y parámetros, que el modelo rellena;
  - nodos hijos que se ejecutan en orden cuando el modelo la llama: Salesforce, Webhook, Custom Code, etc.

  El resultado vuelve al agente.
- **Tool Call Result:**
  - por defecto los campos salen ocultos y se exponen uno a uno;
  - lo que no se expone no entra en el contexto del modelo, pero queda en el registro de la ejecución.

  Sirve para no darle al modelo más datos personales de los necesarios.
- **Ojo:** «Generate/Sync Tool Call Result» ejecuta los nodos de verdad: los webhooks se disparan y las escrituras ocurren. Una herramienta que escribe en Salesforce solo debe montarse con una credencial del sandbox.
- La consulta SOQL la escribe quien construye el workflow. El modelo solo rellena parámetros: un correo, una fecha, un número de viaje. No hay que dejar que el modelo escriba SOQL libre. **[I]**

### 1.3 Alternativas cuando el dato no está en Salesforce [C]

| Vía | Para qué |
|---|---|
| **Webhook** (GET, POST, PUT, PATCH, DELETE; autenticación API key, Bearer, Basic u OAuth2 client credentials) | Llamar a una API REST del back-office de Voltio (Chipi): finalizar o abrir, reembolsos, cupones, facturas |
| **Custom Code** (Python en sandbox, sin red) | Normalizar teléfonos, comprobar límites, formatear importes. No sirve para llamar a APIs |
| **Herramientas MCP** | Si el back-office expone un servidor MCP, sus funciones aparecen como herramientas, con cabeceras propias para pasar el contexto del cliente |

### 1.4 Traspaso a una persona [C]

El agente de texto tiene «Escalation» con estos modos:

- HappyRobot Platform: la persona responde desde HappyRobot.
- CXone.
- Richpanel.
- Email en el hilo.
- **Generic Webhook**: avisa a un endpoint propio al empezar el traspaso, en cada mensaje y al terminar, y recibe las respuestas de la persona por un endpoint con secreto.

**No hay modo Salesforce Omni-Channel.** Para que el traspaso caiga en la cola «Chat Agents» de Salesforce hay dos caminos:

- la vía BYOB que describe `casos/voltio-chat/docs/informes/agentforce/analisis-conexion.md`, con licencia por contratar;
- un conector propio detrás del Generic Webhook. **[I]**

### 1.5 Imágenes en el chat [C]

- El Chatbot acepta ficheros si se activa «media processing».
- Las imágenes JPEG, PNG, GIF y WebP le llegan al modelo por visión. Los documentos pasan por OCR, en tres niveles (Gemini, Reducto o Claude).
- Hay límites por turno configurables: número de ficheros, tamaño y tiempo.

Si el chat va dentro de la app con la API de chat, hay que confirmar que la subida de ficheros funciona igual que en el widget. **[?]** Es parte del análisis de la app.

### 1.6 Identificar al cliente desde el chat [C]

`POST /chat/tokens` acepta un campo `data`: el servidor de la app crea el token del chat y mete ahí las variables. Esas variables llegan al workflow como variables del disparador.

Si la app pasa el identificador del cliente que ya tiene autenticado, el bot sabe quién es sin preguntarlo. Ese identificador es el Id de Chipi, que está en Salesforce como `Account.MM_ChipiId__c`.

---

## 2. Qué hay en la org de Voltio

### 2.1 Modelo de datos [C]

**Cliente = cuenta personal** (`Account`, tipo de registro «Cuenta personal», 505.376 registros, todos de tipo persona). Campos útiles:

| Campo | Qué es | Valores (recuento en cuentas personales) |
|---|---|---|
| `MM_ChipiId__c` | Id del cliente en el back-office | relleno en 505.337 |
| `PersonEmail`, `PersonMobilePhone` | Correo y móvil | 280.505 y 505.012 rellenos |
| `MM_DocumentNumber__c`, `MM_LicenseNumber__c`, `MM_ClientCode__c` | Documento, carnet y código de cliente | — |
| `MM_ClientStage__c` | Estado de la cuenta | Enabled (202.045), Disabled (277.060), Permanent Lock (10.423), Billing issues (3.746), Unsubscribe (11.693), Voluntary resignation (54), Data missing (316) |
| `MM_DocumentState__c` | Estado de la documentación | Validated (218.935), Null (121.321), Data missing (104.121), Refused (33.634), Expired (22.715), Pending validation (4.521), Missing documentation (90) |
| `MM_ExpirationDate__c` | Caducidad del carnet | — |
| `ActiveSubscription__c` | Voltio Plus activo («true» o «false», texto) | true en 48.411 |
| `MM_Mutualista__c`, `MutualistaTag__c` | Mutualista | — |
| `MM_Age__c`, `MM_RegistrationDate__c` | Edad y fecha de alta | — |
| `MM_InternalComment__c`, `MM_Instrucciones__c`, `InJudicialFollowUp__pc` | Comentarios internos y «categoría roja» | Internos: no se le enseñan al cliente |
| `MM_Billing_Name__c`, `MM_Billing_Tax_ID__c`, `MM_Company_type__c` | Facturación | — |

**Viajes** (`MM_Trip__c`, «Viaje», 4.001.388 registros desde el 23/12/2022):

- Los crea y actualiza un usuario de API (perfil «Minimum Access - API Only Integrations»).
- El último se creó a las 20:56 UTC del 07/12/2026.
- Ese día se modificaron 89 viajes en curso: **la sincronización es casi en tiempo real**.

Campos:

| Campo | Qué es |
|---|---|
| `Name` | Número de viaje |
| `MM_Customer__c` | Cliente → Account |
| `MM_Vehicle__c` | Vehículo → MM_Vehicle__c |
| `MM_Status__c` | Booked, in_proccess, Paused, Canceled, Finished, finish_automatically, failed |
| `MM_BookingDate__c`, `MM_StartDate__c`, `MM_EndDate__c` | Reserva, inicio y fin |
| `MM_DurationMin__c`, `DrivingTime__c`, `PausedTime__c`, `MM_DurationKM__c` | Duración, conducción, pausa y kilómetros |
| `InitialBattery__c`, `EndBattery__c` | Batería al inicio y al final |
| `InitialAddress__c`, `FinalAddress__c` y geolocalización | Origen y destino |
| `Product__c` | Tarifa (37 productos: «30 minutos», «1 hora gratis - Voltio Plus», «1h especial mañanas», «24 horas»…) |
| `MM_Subtotal__c`, `MM_VAT__c`, `MM_Total__c` | Importes |
| `MM_CreditsUsed__c` | Saldo usado |
| `MM_Refunded__c` | Reembolsado: **0 viajes con valor > 0 en toda la tabla** |
| `MM_Voltio_a_Casa__c`, `RemovalInsurance__c` | Voltio a Casa y seguro |

Estados de los viajes creados en los últimos 30 días: Finished 116.044, Canceled 16.356, Booked 7.154, finish_automatically 856, failed 558, in_proccess 91, Paused 38.

`Asset` (4.001.400 registros) es una copia de los viajes (`TripToAssetSyncWorker`), con los mismos campos.

**Vehículos** (`MM_Vehicle__c`, 1.053 registros): nombre, modelo, `MM_DeviceId__c`, `MM_ChipiId__c` y `MM_Status__c`.

- El estado de todos los vehículos que no están retirados se actualizó por última vez el **09/03/2026**.
- **No sirve para saber dónde está un coche ni si está libre.**
- Que `Name` sea la matrícula es **[I]**: la etiqueta solo dice «Vehicle Name».

**Vacíos o sin uso:**

- `MM_TripCharges__c` (cargos de viaje: multas, grúa, franquicias, recargos de zona): **0 registros**.
- `MM_Coupon__c` (cupones): **0 registros**.
- `Order`, `Contract` y `Entitlement`: 0 registros.
- No hay objeto de facturas ni de pagos.

**Casos** (`Case`), últimos 30 días: 4.611 en total.

- **Origen:** teléfono 2.973, correo 1.598, Trip 36, Chat 4.
- **Estado:** Closed 4.546, Escalated 42, Cerrado con Ticket 9, New 8, On Hold 6. Casi todos se cierran en el mismo contacto.
- **Tipo de registro:** 03 Trip 1.942, 04 Other 1.597, 02 Registration 710, 07 Spam 111, 09 Voltio rent 86, 01 Accident 67, 10 Mutua Claim 65, 05 Companies 16, 06 Replacement 13, 08 Red Category 4.
- **Datos enlazados:** 4.315 con cuenta; 3.048 con `MM_TripId__c` y 2.931 con `MM_Related_Trip__c`. El flow «Case RTF AIU - Relate trip» enlaza el viaje a partir del número.
- **Otros campos útiles:** `MM_OpeningReason__c`, `MM_DetailsReason__c`, `MM_ActionClaimed__c` (476 casos con valor), `MM_DiscountVoucher__c` (43), `MM_TicketNumberChipi__c` (658: ticket abierto en el back-office), `StatusReason__c` (Level 2, Operations, Marketing, IT, Mutua) y `CloseByAgentforce__c`.
- **Clientes que repiten:** 624 de las 3.422 cuentas con caso en 30 días tienen dos o más (18 %).
- **Colas de casos en esos 30 días:** «Flotas» 397 y «Contact Center» 274. Colas existentes: `chatAgents`, `MM_ContactCenter`, `ContactCenterEmpresas`, `Fleets`, `ProteccionDeDatos` y `VoltioRent`.

**Voltio Rent:** el caso guarda `CentauroReservationNumber__c`, `CentauroOffice__c` y el estado de la reserva, pero la reserva no está en Salesforce. Vive en el sistema de Centauro.

### 2.2 Flows y Apex del chat y de los casos [C]

- **`CaseIAChatCreateCase`** («Case IA - Chat create case»), el que usa el agente Agentforce.
  - Recibe asunto, descripción, contacto (si está verificado) o nombre, correo y teléfono (si no), Id de la sesión y «percepción de la atención».
  - Crea un caso:
    - tipo de registro `MM_OtherRecordType` (04 Other);
    - origen Chat y prioridad alta;
    - propietario la cola `MM_ContactCenter`.
  - Si se le pide, lo deja cerrado con `CloseByAgentforce__c`. Enlaza la sesión de mensajería con el caso.
- **`ContactIAGetContactRecord`**: lee un contacto por Id.
- **`MessagingSessionRTFAUCreateACaseWhenChatIsAbandoned`**: crea un caso cerrado, de baja prioridad, cuando una sesión de mensajería termina sin caso. Solo afecta si el chat sigue pasando por la mensajería de Salesforce.
- **Flows de atención telefónica:** «Voice Call SF - Search Customer», «Voice Call SF - Recent Cases» y «Voice Call SF - Create Case».

  Hay Apex detrás: `VoiceCallCustomerSearchService`, `VoiceCallRecentCasesService`, `VoiceCallCaseCreatorService` y `PhoneNumberNormalizer`. Es lo que usan los agentes para buscar al cliente por teléfono y ver sus casos recientes. Son el modelo de las herramientas 3 y «casos recientes». **[I]** He visto los nombres y las entradas, no el código.
- **Disparadores:** hay triggers activos en `Case`, `MM_Trip__c`, `Account`, `Asset`, `MessagingSession`, `EmailMessage` y `ContentVersion`.

  El de `ContentVersion` pasa un análisis de seguridad a los ficheros (`FileSecurityScan*`, `AttachmentSecurityPolicy__mdt`). Los adjuntos que suba el bot pasarían por él. **[I]**
- **Envío a Mutua:** `CaseSendToMutua*` y el proceso de integración `Case_Insert_Mutua` mandan a Mutua los casos de «Mutua Claim».

  El bot **nunca** debe crear casos de ese tipo de registro. **[I]** No he leído la condición exacta.

### 2.3 Integraciones salientes [C]

- **Named Credentials:** `createMutuaCase`, `getMutuaToken` y `Genesys_Service_API`.
- **External Credentials:** `orgCredentials`, `tokenCredentials` y `Genesys_Service_Credentials`.
- **Remote sites activos:** Marketing Cloud (ExactTarget), `api.mutua.es`, `sso.mutua.es`, New Relic, Genesys Cloud y el propio Salesforce.
- No hay External Services ni platform events propios, salvo `Genesys_Call_Ended__e`.

**No hay nada hacia el back-office de Voltio ni hacia la telemática.**

- Los datos de Chipi **entran** en Salesforce por API: lo hace el usuario de integración que crea los viajes y actualiza las cuentas.
- Salesforce no llama a Chipi.
- Cuando las notas de los agentes dicen «finalizamos desde BO», es el back-office, no Salesforce.

### 2.4 Consultas usadas

Todas de lectura, con el conector `salesforce-voltio` y con `sf` (alias `voltio`):

- `EntityDefinition` (objetos personalizados);
- `sf sobject describe` de Account, Contact, Case, MM_Trip__c, MM_TripCharges__c, MM_Vehicle__c, MM_Coupon__c, IntegrationLog__c y Asset;
- recuentos `COUNT`/`GROUP BY` sobre Account, Case, MM_Trip__c, MM_Vehicle__c, MM_TripCharges__c, MM_Coupon__c, Product2, Asset, EmailMessage y MessagingSession;
- `FlowDefinitionView` (flows activos);
- Tooling API:
  - `ApexClass` y `ApexTrigger` (solo nombres);
  - `Flow.Metadata` de cuatro flows (en vez de `retrieve_metadata`, para no escribir ficheros en el repo);
  - `NamedCredential`, `ExternalCredential`, `RemoteProxy` y `ExternalServiceRegistration`;
- `IntegrationProcess__mdt`, `VoltioGeneralSetting__mdt` (solo nombres) y `Group` de tipo cola.

No he copiado ningún dato personal a este fichero.

### 2.5 Lo que no he podido ver

- El back-office Chipi: qué API tiene y si permite finalizar o abrir, reembolsar, aplicar cupones, cambiar datos o reenviar facturas.
- Por qué se bloquea una cuenta. El estado sí está; el motivo quizá esté en los comentarios internos, que no he leído.
- El código Apex (solo los nombres) y las reglas de compartición: qué vería un usuario de integración con permisos mínimos.
- Si `Name` del vehículo es la matrícula.
- El valor «Chat IA» u otro origen propio para los casos del bot: no existe.
- El sandbox `Dev2`. Lo da por vivo el análisis anterior; no he entrado.

---

## 3. Cruce con las propuestas

### Antes de nada: identificar al cliente

Ninguna herramienta que lea o escriba algo del cliente debe funcionar sin identificarlo antes.

1. **Chat dentro de la app (lo fiable).**
   - El servidor de la app crea el token del chat con `data: {chipi_id}`, del usuario ya autenticado.
   - El workflow busca `Account WHERE MM_ChipiId__c = :chipi_id` y guarda el `Id` en una variable.
   - Las herramientas usan esa variable, **nunca** un dato que escriba el cliente.

   El modelo no ve ni elige el Id de cuenta. **[I]** Depende de lo que decida el análisis de la app.
2. **Chat web o sin sesión.** Aquí no hay identidad fiable.
   - Se puede pedir el correo y mandar un código de un solo uso. La org tiene flows estándar «Send Verification Code» y «Verify Code», pero no sé si están configurados; el código también podría mandarlo HappyRobot por correo. **[?]**
   - Hasta verificar, solo respuestas generales y el registro de un caso con los datos tal como los da el cliente, sin enlazarlo a una cuenta (como hace hoy `CaseIAChatCreateCase` con un contacto no verificado).
3. **Nunca** se identifica solo por el teléfono o el correo que el cliente escribe en el chat. Es suplantable y ese dato no prueba nada.

### Herramienta por herramienta

**(1) Registrar un caso.** **Sí, solo con HappyRobot + Salesforce.**

- Operación: Create Record sobre `Case` con:
  - `AccountId` y `ContactId` (`PersonContactId`), de la identificación;
  - `RecordTypeId`: 03 Trip, 04 Other, 02 Registration o 09 Voltio rent, según el motivo; **nunca** 10 Mutua Claim;
  - `Origin` (mejor un valor propio, «Chat IA»);
  - `Subject` y `Description`, con lo que ocurrió, cuándo y qué pide;
  - `MM_OpeningReason__c` y `MM_DetailsReason__c`, de las listas existentes;
  - `MM_TripId__c` o `MM_Related_Trip__c`, si se identificó el viaje;
  - `OwnerId`: la cola `MM_ContactCenter`, `Fleets` (objetos y limpieza) o `VoltioRent`;
  - `Priority` y `Status` = New, abierto, para que lo trate una persona.
- Hoy **ya lo hace** el agente de Agentforce con `CaseIAChatCreateCase`.
- Permisos mínimos: Create y Read en Case; Read en RecordType y Group; Read en Account y MM_Trip__c para enlazar.
- Falta:
  - el valor de origen propio y, mejor, una casilla «creado por el bot» (ya existe `CloseByAgentforce__c` como precedente);
  - que el equipo acepte casos abiertos del bot en su cola.

**(2) Pasar a una persona.** **No depende de Salesforce.**

- HappyRobot no tiene modo de escalado a Omni-Channel. Opciones:
  - (a) BYOB con licencia, el mismo canal de Salesforce;
  - (b) Generic Webhook hacia un conector propio que abra una sesión en Salesforce;
  - (c) bandeja de HappyRobot: los agentes atienden fuera de Salesforce;
  - (d) lo que hace hoy Agentforce: caso de prioridad alta y el 910 488 617 si es urgente.
- En el escenario prudente, (d) es lo realista.
- No sube la resolución del bot. Cambia «llama al teléfono» por «sigue aquí con una persona».

**(3) Consultar la cuenta y los viajes, en solo lectura.** **Sí, solo con HappyRobot + Salesforce.**

- Operaciones: SOQL Query con consultas fijas, en las que el modelo solo rellena los parámetros:
  - cuenta: `MM_ClientStage__c`, `MM_DocumentState__c`, `MM_ExpirationDate__c`, `ActiveSubscription__c`, `MM_Mutualista__c` y `MM_RegistrationDate__c`;
  - últimos viajes del cliente, por fecha: número, estado, inicio y fin, duración, pausa, kilómetros, batería, tarifa (`Product__r.Name`), subtotal, total, saldo usado y vehículo (nombre y modelo);
  - un viaje por número o por fecha aproximada.
- Permisos mínimos: Read en Account (esos campos), MM_Trip__c, MM_Vehicle__c y Product2. Nada de Edit.
- Falta:
  - **el motivo del bloqueo** (solo está el estado);
  - **los cargos extra y los reembolsos**: no están, así que no puede explicar una multa ni decir si ya se devolvió algo;
  - leer cargos, reembolsos y cupones necesita la API del back-office.

**(4) Ver el viaje en curso y actuar sobre el coche.** **Leer, sí; actuar, no.**

- Con Salesforce se ve el viaje en curso (`MM_Status__c = 'in_proccess'` o `'Paused'`), su inicio y su coche.
- No se ve dónde está el coche ni su estado real: el vehículo no se actualiza desde marzo.
- Finalizar, abrir, cerrar o localizar se hace en **Chipi**, desde un Webhook o una herramienta MCP. Falta **una API del back-office**, con autenticación de servicio y con el `chipi_id` y el número de viaje como parámetros.

**(5) Abonos y reembolsos.** **No, con Salesforce.**

- Los reembolsos no se apuntan en Salesforce (`MM_Refunded__c` vacío) ni hay pagos.
- Prudente: la herramienta 1 registra la reclamación con el viaje enlazado y el equipo decide.
- Ambicioso: una API del back-office que reembolse un viaje o dé saldo, con límites (apartado 5).

**(6) Cambiar datos de la cuenta.** **No conviene escribir en Salesforce.**

- La cuenta la mantiene el back-office por integración: un cambio hecho solo en Salesforce no llegaría a la app y lo pisaría la siguiente sincronización. **[I]**
- Prudente: registrar un caso.
- Ambicioso: una API del back-office.
- Cambiar el correo o el teléfono es la puerta de entrada para robar una cuenta. El bot no debe hacerlo nunca sin verificación fuerte.

**(7) Recibir fotos.** **Sí.**

- HappyRobot procesa las imágenes; para guardarlas, Create Record en `ContentVersion` enlazado al caso. **[I]**
- Permisos mínimos: Create en ContentVersion. Pasaría por el análisis de seguridad de ficheros de la org.
- Aporta poco a la resolución. El bot ya manda los daños a la pestaña de la app.
- Ayuda en limpieza, objetos y documentos ilegibles, porque el caso llega con la prueba.

### Herramientas de valor que no estaban en la lista (la org lo permite)

1. **Explicar un cobro con el viaje real**, parte de la 3. Es lo que más resuelve sin escribir nada.
   - «Tu viaje del martes duró 47 min, con la tarifa de 30 minutos; lo que pasa de 30 se cobra por minuto; total X €.»
   - «Ese viaje figura como cancelado y con 0 € de cargo.»
   - Afecta a «tarifa aplicada» (239 llamadas al mes), duración del viaje, desglose y viaje cancelado.
2. **Casos recientes del cliente.** SOQL sobre `Case` por `AccountId`, de los últimos 30 días.
   - Evita casos duplicados: el 18 % de los clientes con caso en 30 días tiene más de uno.
   - Le dice al cliente «ya tenemos tu reclamación del día X; se ha pasado al equipo».
   - Es lo que hace el flow «Voice Call SF - Recent Cases» para los agentes.
   - Contar el estado detallado aporta poco, porque casi todos los casos se cierran en el momento.
3. **Estado de la documentación y caducidad del carnet**, parte de la 3.
   - «Tu documentación figura como rechazada o caducada (fecha); vuelve a subirla en Perfil > Documentación.»
   - Afecta a carnet caducado, validación pendiente, foto ilegible y error en el documento.
4. **Qué coche tienes reservado**, parte de la 3. Para «no encuentro el coche, matrícula errónea» (19 llamadas al mes): el viaje en estado Booked trae el vehículo. Que sea la matrícula es **[I]**.
5. **Mutualista y Voltio Plus.** `MM_Mutualista__c` y `ActiveSubscription__c` dicen si la cuenta ya tiene las condiciones. Resuelve parte de las dudas de suscripción y de mutualista, junto con el arreglo de la base de conocimiento.
6. **Valoración al cerrar.** `PerceptionOfCare__c` y `MM_Valoracion_NPS__c` ya existen en el caso. El bot podría preguntarla y guardarla.

Lo que **no** se puede, aunque parecía probable:

- **reenviar una factura**: no hay facturas en Salesforce;
- **explicar un cargo extra o una multa**: `MM_TripCharges__c` está vacío;
- **aplicar o consultar un cupón**: `MM_Coupon__c` está vacío.

Las tres necesitan el back-office.

---

## 4. Impacto en la resolución

### Criterio

- **Datos:**
  - `respuestas-correos.json`: 67 preguntas, 303 casos en 90 días;
  - `respuestas-llamadas.json`: 68 mensajes, 2.600 de los 2.635 casos de teléfono con consulta en 30 días. Los otros 35 son detalles menores.
- **Punto de partida:**
  - correo, 67 casos que el bot resuelve (22,1 %);
  - llamadas, 400 casos (15,2 %). El informe de llamadas da 15,6 % porque reparte esos 35 casos.
- **Por cada pregunta que hoy no resuelve,** he anotado qué herramienta la haría pasar a «resuelve» y con qué probabilidad (0,1 a 0,85). La probabilidad depende de si el dato está, de si basta con la respuesta y de si el cliente volvería a escribir igualmente.
  - Si varias herramientas sirven para la misma pregunta, cuenta la mejor; no se suman.
  - La herramienta 2 no cuenta como resolución del bot.
  - Detalle: `impacto.py`, en esta misma carpeta (`python3 -I impacto.py`). Las tablas de abajo son su salida.
- **«Resuelve» en el escenario prudente** quiere decir que el chat cierra el contacto:
  - contesta con los datos reales de la cuenta o del viaje; o
  - deja la reclamación registrada, con el viaje enlazado y todo lo necesario, y le dice al cliente qué pasa ahora.

  El cliente no tiene que llamar ni volver a escribir. La decisión (reembolsar o no) la toma una persona. Por eso a las reclamaciones registradas les he dado entre 0,5 y 0,7, no 1: parte de los clientes volverá a escribir.
- **En el escenario ambicioso** el bot ejecuta con el back-office: finaliza o abre en remoto, reembolsa dentro de límites, cancela Plus y cambia datos.

**Qué preguntas cambian de clase:**

| Pasan a «resuelve» con… | Correo | Llamadas |
|---|---|---|
| **Registrar un caso** (prudente) | Viaje no usado, no cerrado o con avería (C02, C04, C11, C14, C24, C19, C35, C44), cuota de Plus de la promoción (C13), código o descuento no aplicado (C28, C29), cancelar Plus (C07), cambios de datos y baja (C22, C37, C41, C52), objeto perdido (C09) y Voltio Rent (C34, C46, C48, C56) | Tarifa aplicada (la parte de reclamación), objetos perdidos y encontrados, limpieza, duración del viaje, promoción no aplicada, error en el documento, cambios de datos y reservas de Rent |
| **Consultar la cuenta y los viajes** (prudente) | Desglose (C10), viaje cancelado (C50), validación y documentación (C12, C18, C03), cuenta suspendida o bloqueada (C17, C31) y «ya estoy registrado» (C39) | Tarifa aplicada (la parte de explicación), cuenta bloqueada, foto ilegible, «no reconoce un cargo» y matrícula errónea |
| **Back-office** (ambicioso) | Multa de 20 € (C01: hay que ver el cargo), reembolso inmediato de viajes no usados y cancelación de Plus | **Urgencias**: no finaliza por conexión (442), puertas que no abren o no cierran (183), no reanuda tras la pausa (35), ubicación del coche (163). Además, ajuste de tarifa y bloquear el coche por un objeto perdido |

**Qué no cambia con ninguna herramienta:**

- reglas que Voltio tiene que confirmar: permisos de fuera de la UE, resguardo, edad y antigüedad (81 llamadas y 16 correos);
- zonas y parkings: el prompt no deja confirmarlos y el estado de los coches en Salesforce no sirve;
- urgencias de seguridad, que siguen yendo al teléfono: accidentes, neumáticos, testigos, frenos y mecánica (unas 300 llamadas al mes);
- fallos de la base de conocimiento: mutualista (C33), Recoletos y cadenas.

### Resultado

Herramientas acumuladas en el orden recomendado. Entre paréntesis, los puntos que añade cada una.

**Correo** (303 casos, 90 días):

| | Hoy | + Consulta (3) | + Registrar (1) | + Fotos (7) | + Traspaso (2) | + Reembolsos (5) | + Cambiar datos (6) | + Coche (4) |
|---|---|---|---|---|---|---|---|---|
| Prudente | 22,1 % | 29,4 % (+7,3) | **52,8 %** (+23,4) | 52,8 % | 52,8 % | — | — | — |
| Ambicioso | 22,1 % | 36,5 % (+14,4)¹ | 59,9 % (+23,4) | 59,9 % | 59,9 % | 62,5 % (+2,6) | 63,7 % (+1,3) | **64,3 %** (+0,5) |

¹ Incluye leer cargos y multas en el back-office (C01, 27 casos).

**Llamadas** (2.635 casos con consulta, 30 días):

| | Hoy | + Consulta (3) | + Registrar (1) | + Fotos (7) | + Traspaso (2) | + Reembolsos (5) | + Cambiar datos (6) | + Coche (4) |
|---|---|---|---|---|---|---|---|---|
| Prudente | 15,2 % | 20,2 % (+5,0) | 26,3 % (+6,1) | **26,5 %** (+0,1) | 26,5 % | — | — | — |
| Ambicioso | 15,2 % | 20,2 % | 26,3 % | 26,5 % | 26,5 % | 28,5 % (+2,0) | 28,6 % (+0,1) | **52,4 %** (+23,9) |

**Los dos canales juntos, por mes** (correo ≈ 101 casos al mes, llamadas ≈ 2.600; pesan mucho más las llamadas): hoy ~16 %, prudente **~27 %**, ambicioso **~53 %**.

**Rangos:** la incertidumbre está sobre todo en las probabilidades. Con un 30 % menos y un 15 % más de ganancia:

| Canal | Prudente | Ambicioso |
|---|---|---|
| Correo | 44–57 % | 52–70 % |
| Llamadas | 23–28 % | 41–58 % |

Son estimaciones sobre mensajes de prueba redactados, no sobre conversaciones reales con el bot y herramientas.

**Cómo leerlo:**

- En correo, lo que más sube es **registrar el caso**. La mitad del correo que hoy «solo deriva» son reclamaciones de viaje, y un caso bien documentado cierra ese contacto.
- En llamadas, sin actuar sobre el coche el techo es de un ~27 %, porque la mitad de las llamadas son urgencias en viaje.
- El orden importa al atribuir. Si se monta primero la consulta, se lleva 5 puntos de llamadas; si va después de registrar, solo 1,7. Juntas suman lo mismo.

---

## 5. Riesgos y controles

### Lo que el bot nunca debería hacer solo

- Cambiar el correo, el teléfono, el documento o el método de pago.
- Desbloquear una cuenta, validar documentación o cambiar el estado del cliente.
- Reembolsar por encima del límite (abajo), dar saldo sin un viaje concreto o reembolsar dos veces el mismo viaje.
- Actuar sobre el coche si el viaje no es del cliente identificado o no está en curso.
- Abrir un coche que no tiene reservado.
- Crear casos de tipo «Mutua Claim» o «Red Category», o tocar los comentarios internos.
- Usar Update o Delete Record en Salesforce. El usuario de integración no debe tener Edit ni Delete en nada salvo, si acaso, el caso que acaba de crear.

### Confirmaciones al cliente

- Antes de registrar, el bot resume y pregunta. Por ejemplo: «Voy a registrar: viaje del 3/12, 18:05, no se pudo finalizar, pides revisión del cobro. ¿Correcto?».
- Antes de cualquier acción del ambicioso, confirmación explícita con el dato concreto: «¿Finalizo el viaje que empezaste a las 10:12 con el coche X?».
- Después, el bot dice qué ha hecho y qué no: «Lo he registrado; no puedo decidir el reembolso».

### Límites

Las cifras exactas las tiene que fijar Voltio.

- **Por conversación:** como mucho un caso y una acción sobre el coche. A la segunda, a una persona.
- **Reembolsos:**
  - solo del importe del viaje en cuestión, con un tope por viaje (por ejemplo 15 €) y otro por cliente y mes;
  - solo si el viaje cumple una regla objetiva: `failed` o `Canceled` con cargo, 0 km, o duración desproporcionada con un error registrado;
  - fuera de eso, se registra y lo decide el equipo.
- **Sin acciones** si la cuenta está en `Permanent Lock`, `Billing issues` o con `InJudicialFollowUp__pc`.

### Registro

- Cada caso del bot lleva un origen propio («Chat IA») y el Id de la ejecución de HappyRobot en la descripción. Así se puede medir y auditar.
- Las acciones sobre el coche y los reembolsos quedan además en el registro del back-office, con el usuario de servicio del bot.
- En el Tool Call Result, al modelo solo le llegan los campos necesarios. El resto queda en la ejecución.

### Probar sin tocar producción

1. Sandbox `Dev2`: usuario de integración con el permission set mínimo, External Client App local, y la credencial de HappyRobot contra el My Domain del sandbox.
2. Datos de prueba en `Dev2`: una o dos cuentas y viajes inventados. Es un sandbox Developer, sin datos.
3. Rama del workflow con la credencial del sandbox. «Generate Tool Call Result» ejecuta las escrituras, así que nunca se genera con la credencial de producción.
4. Pruebas de HappyRobot (como las CORREO- y LLAMADA- de esta semana), ahora con herramientas: identificación correcta, identificación ausente o falsa, confirmación rechazada, límites y duplicados.
5. En producción, primero solo lectura (herramienta 3) con un permission set sin Create. Después, registrar con `Status = New` en una cola de revisión, durante unas semanas, antes de mandarlos a la cola normal.
6. Las acciones sobre el coche, solo con el entorno de pruebas del back-office. Hay que preguntar si existe.

---

## 6. Recomendación

Ordenadas por resolución ganada frente a esfuerzo y riesgo:

1. **Consultar la cuenta y los viajes.**
   - **Ganancia:** correo +7 puntos, llamadas +5, y hace mucho mejores los casos registrados.
   - **Esfuerzo y riesgo:** bajo y bajo. Solo lectura, dos o tres consultas SOQL fijas y la identificación desde la app.
2. **Registrar un caso, con el viaje enlazado y casos recientes para no duplicar.**
   - **Ganancia:** correo +23 puntos, llamadas +6. Es la que más resuelve en correo.
   - **Esfuerzo y riesgo:** bajo y medio. Escribe en producción, pero solo crea casos abiertos que revisa una persona. Ya lo hace Agentforce.
3. **Fotos en el caso.** Ganancia pequeña, coste pequeño. Se activa el procesamiento en el chat y se guarda el fichero en el caso.
4. **Pedir ya al back-office:**
   - la API de **finalizar y abrir en remoto** (+24 puntos de llamadas, el mayor salto de todo el análisis);
   - la de **reembolso con límites** (+2 a 3 puntos).

   Esfuerzo alto y riesgo alto: es desarrollo en Chipi y acciones con dinero o sobre el coche. Por eso va en cuarto lugar aunque sea lo que más mueve.

El traspaso a una persona (herramienta 2) va con la decisión del canal del chat, no con Salesforce. Cambiar datos (herramienta 6) no compensa el riesgo: mejor registrarlo.

### Qué pedir a quien administra Salesforce

1. Un **usuario de integración** con licencia Salesforce Integration (quedan 2 libres) y un **permission set** con licencia Salesforce API Integration:
   - Read en Account (los campos del apartado 2.1, sin los comentarios internos), MM_Trip__c, MM_Vehicle__c, Product2, RecordType y Group;
   - Read y Create en Case (sin Edit ni Delete);
   - Create en ContentVersion, si se hacen las fotos;
   - acceso a los registros (View All o compartición) para esos objetos.
2. Una **External Client App** local con client credentials y Run As ese usuario, primero en `Dev2` y luego en producción.
3. Un valor de origen **«Chat IA»** en `Case.Origin` y, si lo ven bien, una casilla «Creado por el bot».
4. Que confirmen:
   - qué tipos de registro y colas usar por motivo;
   - que los casos del bot no disparan el envío a Mutua;
   - si el bloqueo de una cuenta tiene un motivo en algún campo que se pueda leer;
   - si `MM_Vehicle__c.Name` es la matrícula.
5. Que el sandbox `Dev2` tenga los flows y los triggers de producción, y algunas cuentas y viajes de prueba.

### Qué pedir a quien lleva el back-office de Voltio (Chipi)

1. **API de servicio**, autenticada con OAuth2 client credentials o API key, para:
   - ver el viaje en curso de un cliente y la posición o el estado del coche;
   - **finalizar** un viaje;
   - **abrir y cerrar** el coche del viaje en curso.
2. **API de reembolso o abono de un viaje**, con tope por operación y por cliente, idempotente (que no reembolse dos veces) y con registro de quién lo pidió.
3. Lectura de **cargos extra, multas, cupones y facturas** de un viaje. Hoy no llegan a Salesforce. O bien que se sincronicen a Salesforce; los objetos ya existen y están vacíos.
4. Que el **token del chat** lleve el `chipi_id` del usuario autenticado. Es parte del trabajo de la app.
5. Un entorno de pruebas con coches simulados, o un coche de pruebas, para probar las acciones remotas.

### Lo que bloquea

- **Para el escenario prudente:** solo el usuario de integración y la External Client App en la org de Voltio, y decidir cómo se identifica al cliente (token de la app).
- **Para el ambicioso:** que exista la API del back-office. Sin ella no hay forma, ni por Salesforce ni por HappyRobot, de finalizar o abrir un coche, que es la mitad de las llamadas.

## Tabla resumen

| Herramienta | Datos y operaciones | Dónde viven | Esfuerzo | Riesgo | Correo (puntos ganados) | Llamadas (puntos ganados) |
|---|---|---|---|---|---|---|
| 1 Registrar un caso | Create `Case` (cuenta, tipo de registro, motivo, viaje, cola); Read `Case` recientes para no duplicar | Salesforce [C] | Bajo | Medio (escribe en producción) | **+23** (P y A) | +6 (P y A) |
| 2 Pasar a una persona | Escalado: HappyRobot Platform, Generic Webhook o BYOB; o caso de prioridad alta | HappyRobot y canal de chat [C]; Omni-Channel solo con BYOB o conector | Medio-alto | Bajo | 0 (no es del bot) | 0 (no es del bot) |
| 3 Consultar la cuenta y los viajes | SOQL sobre `Account` (estado, documentación, carnet, Plus, mutualista) y `MM_Trip__c` (estado, duración, tarifa, importe, vehículo) | Salesforce, casi en tiempo real [C] | Bajo | Bajo | +7 P / +14 A¹ | +5 |
| 4 Viaje en curso y coche | Leer el viaje: Salesforce. Finalizar, abrir y localizar: back-office | Lectura en Salesforce [C]; acciones en Chipi [C], API sin confirmar [?] | Alto | Alto | +0,5 A | **+24 A** |
| 5 Abonos y reembolsos | Prudente: caso (1). Ambicioso: API de reembolso con límites | Back-office; no en Salesforce [C] | Alto | Alto | +3 A | +2 A |
| 6 Cambiar datos | Prudente: caso (1). Ambicioso: API del back-office | Back-office (Salesforce es copia) [I] | Medio | Alto (robo de cuenta) | +1 A | +0,1 A |
| 7 Recibir fotos | Procesamiento de imágenes en HappyRobot; Create `ContentVersion` enlazado al caso | HappyRobot [C] y Salesforce [I] | Bajo | Bajo | 0 | +0,1 |
| Extra: casos recientes | SOQL `Case` por cuenta, 30 días | Salesforce [C] | Bajo | Bajo | Calidad, no clase | Calidad, no clase |

P = prudente, A = ambicioso. ¹ Con lectura de cargos y multas en el back-office.

**Acumulado:**

| Canal | Hoy | Prudente | Ambicioso |
|---|---|---|---|
| Correo | 22 % | 53 % (44–57) | 64 % (52–70) |
| Llamadas | 15 % | 26–27 % (23–28) | 52 % (41–58) |
