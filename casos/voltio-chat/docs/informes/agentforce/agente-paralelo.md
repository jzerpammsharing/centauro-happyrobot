# Voltio: segundo agente de chat en Agentforce con las mejoras del prototipo de HappyRobot

Fecha: 07/12/2026. Análisis en solo lectura: no se ha cambiado nada en Salesforce ni en HappyRobot. Org de Voltio
(producción). Continúa el apartado 4 de `analisis-conexion.md`, que no se repite aquí.

Marcas: **[C]** comprobado hoy (metadatos o consulta a la org, o página oficial leída hoy, con su URL); **[I]**
inferencia mía; **[?]** sin confirmar.

## Resumen

- **El agente actual** (`VoltioChat` v5) ya está escrito en **Agent Script**, el lenguaje del nuevo constructor: un
  enrutador, nueve subagentes, verificación del cliente por `ContactId`, casos abiertos y un caso cerrado por cada
  conversación. El conocimiento sale de **ficheros de la Agentforce Data Library** (FAQ y condiciones generales) por
  tres plantillas de prompt con Claude Opus 4.8. **No tiene ninguna de las reglas duras del prototipo** (precios,
  zonas, rutas de la app, urgencias, promesas, puntos sin regla) y **no tiene pruebas guardadas**.
- **Viable.** Las reglas tienen sitio y algunas quedan más firmes que en HappyRobot. El conocimiento cabe: una plantilla
  de prompt admite 128.000 caracteres y el prototipo tiene 108.900. Hay que pasar las reglas a **inglés** (Agentforce
  solo admite instrucciones en inglés).
- **Pruebas:** las 189 se pueden cargar en el Testing Center con un script (turnos previos y criterio con juez sí;
  repetición ×3, a mano). Probar en el Testing Center **no gasta créditos** desde Summer '26.
- **Dónde:** Developer Edition para aprender y construir; después un **sandbox Developer nuevo** de Voltio. Producción,
  no, mientras sea una prueba: comparte saldo, límite de 750 conversaciones y un flow que crea casos reales con
  cualquier sesión.
- **Coste:** unos 80 a 100 créditos (0,40 a 0,50 USD de lista) por conversación de tres preguntas; el saldo de 596.222
  créditos da para unas 6.000 a 7.500. No hace falta comprar licencias.

## 1. Cómo está construido el agente actual

Leído el 07/12/2026 con `retrieve_metadata` (API 66, la org rechaza la 64 para este agente) y SOQL de lectura. Los
metadatos en crudo están en `crudo/sfdx/` (fuera de git). Todo lo de esta sección es **[C]** salvo que diga otra cosa.

### 1.1 Piezas

| Pieza | Qué hay |
|---|---|
| Agente | `VoltioChat` («Voltio Chat»), tipo `EinsteinServiceAgent` (plantilla `SvcCopilotTmpl__AgentforceServiceAgent`). Versiones v1 a v5; activa la v5 (05/10/2026). La v1 ya no se puede recuperar («faltan los objetos de unión»). En la org hay un segundo agente, `Agentforce_Employee_Agent` (empleados, noviembre de 2025, planificador antiguo ReAct) |
| Cómo está escrito | **En Agent Script**, el lenguaje del nuevo Agentforce Builder: hay un `AiAuthoringBundle` por versión (`VoltioChat` = v5, `VoltioChat_1`…`_4` = v1…v4) y el `GenAiPlannerBundle` de la v5 lleva el script compilado (`agentScript/…definition.agent`, 44 KB) y un grafo. Planificador `Atlas__ConcurrentMultiAgentOrchestration` |
| Usuario del agente | Propio (`voltiochat@…ext`), perfil «Einstein Agent User» (ya visto en `analisis-conexion.md`) |
| Idioma | Por defecto `es`, adicional `en_GB`; el agente responde en el idioma del cliente («Mirror the language») |
| Mensaje de bienvenida fijo | «Hola, soy un asistente de servicio de IA. ¿En qué puedo ayudarte?» |
| Modelos | El enrutador usa `sfdc_ai__DefaultEinsteinHyperClassifier` (clasificador de Salesforce). El resto de subagentes no fija modelo: usa el del planificador por defecto. Las plantillas de búsqueda usan **Claude Opus 4.8 por Bedrock** (`sfdc_ai__DefaultBedrockAnthropicClaude48Opus`) en sus versiones activas; las anteriores usaban Gemini 2.5 Pro y GPT-5 mini |
| Pruebas | **Ninguna guardada en la org.** El tipo `AiEvaluationDefinition` (pruebas del Testing Center como metadato) da «not available in this organization» y `AiTestSuiteDefinition` no se deja consultar. No he podido ver si alguien ejecutó pruebas sin guardarlas |
| Knowledge (artículos) | Prácticamente sin uso: 1 artículo publicado y 5 borradores, todos en inglés. El agente no los consulta |
| Data Library | La sección `knowledge` del script está vacía (`rag_feature_config_id: ""`, sin citas): **no usa la acción estándar de responder con conocimiento**. El conocimiento entra por tres **plantillas de prompt** que llaman a buscadores de la biblioteca de datos (ver 1.3) |

### 1.2 Subagentes (antes «temas») de la v5 y qué hacen

| Subagente | Qué hace | Acciones |
|---|---|---|
| `agent_router` (inicio) | Reglas deterministas: si hay `ContactId` sin verificar → verificación; si el cliente se despide o da por resuelto y no hay caso → caso cerrado; si no hay nombre → pedir nombre. Luego el modelo elige subagente | Transiciones con condiciones `available when` |
| `ServiceCustomerVerification` | Lee el contacto con el `ContactId` que manda la app | Flow `ContactIAGetContactRecord` |
| `collectCustomerName` | Pide nombre y apellidos (≥ 2 palabras, 1–80 caracteres) si no hay `ContactId` | `setVariables` |
| `Greet` | Responde a saludos sin volver a saludar; nunca dice «carsharing» en español | Transiciones |
| `Handle_Issue` | Responde preguntas: **siempre** llama a una de tres búsquedas y contesta solo con lo que devuelve | `Search_Answers_for_Voltio`, `…_Rent`, `…_Employee` (plantillas de prompt) |
| `CaseManagement` | Crea un caso abierto si el cliente quiere que le llamen, hablar con una persona o abrir un caso; confirma antes | Flow `CaseIAChatCreateCase` |
| `collectCustomerDataContact` | Pide y valida email y teléfono para el caso | `setVariables` |
| `Create_Closed_Case` | **Al cerrar cada conversación crea un caso cerrado** como registro, con un «perceptionOfCare» (Good/Bad/Neutral) | El mismo flow con `closeCase = True` |
| `off_topic`, `ambiguous_question` | Redirige; pide una sola aclaración | Ninguna |

Reglas generales del agente (`system.instructions`, unos 1.700 caracteres): seguridad frente a inyección de
instrucciones, no revelar configuración, no repetir lenguaje ofensivo, **no afirmar nada de Voltio que no venga de una
herramienta o fuente aprobada**, no recomendar descargar la app.

Traspaso a persona: las v1 a v3 tenían un subagente `escalation` con `escalate_to_human`; la v4 y la v5 no. Queda en el
bot un diálogo de sistema «Transferir a un agente», pero ningún subagente de la v5 lo invoca: la v5 crea casos y no
transfiere.

### 1.3 De dónde saca el conocimiento

Las tres plantillas (`SearchAnswersForVoltio`, `…Rent`, `…Employee`) hacen lo mismo: buscan la pregunta literal del
cliente en varios **buscadores de ficheros de la Agentforce Data Library** (`File_ADL_…`, 10 trozos por buscador) y
piden al modelo «usa SOLO el contexto recuperado».

| Plantilla (modelo activo) | Ficheros de la biblioteca que consulta (por el nombre del buscador) |
|---|---|
| `SearchAnswersForVoltio` (Claude Opus 4.8) | FAQ generales, FAQ de carsharing, condiciones del carsharing, condiciones de Voltio Plus, condiciones de Voltio Empresas → hasta 50 trozos |
| `SearchAnswersForVoltioRent` (Claude Opus 4.8) | FAQ de Voltio Rent, condiciones de Voltio Rent → hasta 20 trozos |
| `SearchAnswersForVoltioEmployee` (Claude Opus 4.8) | Condiciones de Voltio Empleados → hasta 10 trozos |

Los ficheros en sí no se ven desde mi usuario (`ContentDocument` no los devuelve y los objetos de la biblioteca no se
dejan consultar). Hay una plantilla vieja sin uso (`SearchAnswerInVoltioFAQs`, Gemini 2.5 Pro).

Detalle a corregir en la plantilla principal: dice a la vez «si el contexto incluye el nombre de una fuente,
menciónalo brevemente» y «nunca incluyas el nombre del fichero ni la fuente».

Consecuencia de este diseño **[I]**: cada pregunta pasa por dos modelos (el del planificador, que decide y redacta, y el
de la plantilla, que redacta la respuesta con los trozos), y la búsqueda se hace con la frase literal del último
mensaje (`@system_variables.user_input`), sin el contexto de turnos anteriores.

### 1.4 Comparación con el prototipo de HappyRobot

Prototipo: `prompts/voltio-chat/v2/prompt.md` (108.900 caracteres: unos 8.700 de reglas y 100.500 de conocimiento).

**Reglas que tiene el prototipo y no el agente actual**

| Regla del prototipo | En la v5 |
|---|---|
| No dar precios aunque estén en la base; frase fija que remite a la app | No existe. Si la FAQ trae el precio, lo puede dar |
| No confirmar ni negar zonas o parkings; remitir al mapa | No existe |
| Solo cinco rutas de la app permitidas, copiadas literalmente | No existe; solo «no inventes» en general |
| No diagnosticar fallos ni suponer | No existe |
| No prometer reembolsos, importes ni plazos | No existe |
| Urgencias (viaje en curso, seguridad) → teléfono 910 488 617 primero | No existe: una urgencia acabaría en búsqueda o en caso |
| «Puntos sin regla confirmada» (7 temas) que prevalecen sobre las FAQ | No existe: la v5 responde lo que diga el fichero |
| Orden de autoridad entre fuentes (glosario > FAQ > web > situaciones) | No existe: los trozos de varios ficheros llegan mezclados |
| Glosario de sinónimos («3 días» = tarifa 72h, «Rent» = Voltio Rent) | No existe. Hay una elección de búsqueda por servicio, y si duda pide aclaración |
| Tuteo, una pregunta por mensaje, mensajes de pantalla de móvil | Solo «conciso, empático, profesional» |
| Siempre en español | Al revés: responde en el idioma del cliente |
| «Misma consulta, misma respuesta» (objetos olvidados, texto fijo) | No existe |
| Regla provisional de no abrir casos ni decir «tomo nota» | Al revés: la v5 **sí** abre casos (flow real) |

**Reglas que tiene el agente actual y no el prototipo**

- Identificación del cliente por el `ContactId` de la app, y si no lo hay, nombre y apellidos obligatorios **antes de
  atender** (el prototipo atiende sin pedir nada).
- Creación de casos abiertos (con confirmación) y de un caso cerrado en cada conversación como registro, con resumen
  y sentimiento.
- Recogida y validación de email y teléfono.
- Reglas de seguridad explícitas frente a inyección de instrucciones y para no revelar configuración.
- Separación por servicio (carsharing, Rent, empleados) con una búsqueda distinta para cada uno.

**Conocimiento**

| Fuente | Prototipo | v5 |
|---|---|---|
| FAQ generales, de carsharing y de Rent | Sí, enteras en el prompt | Sí, como ficheros de la biblioteca |
| Términos y condiciones (carsharing, Plus, Empresas, Empleados, Rent) | **No** (solo tres menciones dentro de las FAQ) | **Sí** |
| Glosario y equivalencias | Sí | No |
| Web pública (Voltio a Casa) | Sí | No **[I]**: ningún buscador tiene ese nombre |
| ~40 situaciones reales de correo y llamada | Sí | No |
| Notas de lo que no está validado | Sí («Puntos sin regla confirmada») | No |

**Pruebas:** el prototipo tiene 54 pruebas de prompt ×3 más 67 de correo y 68 de llamada revisadas a mano; la v5 no
tiene ninguna guardada en la org.

## 2. Cómo se trasladarían las mejoras a Agentforce

### 2.1 Dónde va cada cosa

El agente actual ya está en Agent Script, así que el agente nuevo se escribiría igual: un fichero `.agent` de texto
con bloques. Lo que ofrece el lenguaje **[C]** ([referencia](https://developer.salesforce.com/docs/ai/agentforce/guide/ascript-reference.md),
[bloques](https://developer.salesforce.com/docs/ai/agentforce/guide/ascript-blocks.md),
[instrucciones](https://developer.salesforce.com/docs/ai/agentforce/guide/ascript-ref-instructions.md)):

- `system.instructions`: instrucciones del agente, válidas en todos los subagentes (un subagente puede sustituirlas).
- `system.messages`: bienvenida y error, **textos literales**.
- Por subagente, `reasoning.instructions` con dos tipos de línea: las que empiezan por `|` van al modelo como texto;
  las de lógica (`if`, `transition to`, `set`, `run`, `available when`) se ejecutan **sin modelo**, de forma
  determinista.
- `before_reasoning` y `after_reasoning`: lógica que corre en cada turno antes o después del razonamiento (no se
  puede usar en un subagente que use el clasificador `EinsteinHyperClassifier`, como el enrutador actual)
  ([referencia](https://developer.salesforce.com/docs/ai/agentforce/guide/ascript-ref-before-after-reasoning.md)).
- `config.runtime`: entre otras, `groundedness` (activada por defecto: comprueba la respuesta del modelo contra el
  contenido de la fuente) y `reset_to_initial_node` (por defecto, cada turno vuelve a empezar en el enrutador).
- Modelo por agente o por subagente con `model_config` ([modelos](https://developer.salesforce.com/docs/ai/agentforce/guide/ascript-model.md)).

| Mejora del prototipo | Dónde iría en Agentforce | Cómo |
|---|---|---|
| Reglas duras (precios, zonas, rutas de la app, diagnósticos, promesas) | `system.instructions` | Traslado casi directo del texto. **Hay que pasarlo a inglés**: «las instrucciones de subagente y de acción, incluidas las de entrada y salida, solo se admiten en inglés» **[C]** ([consideraciones](https://help.salesforce.com/s/articleView?id=ai.copilot_considerations.htm&type=5)). El agente actual ya lo hace así: instrucciones en inglés, respuestas en español |
| Frases fijas (tarifas → app, zonas → mapa, objetos olvidados, rutas de Rent) | Dentro de las instrucciones, entre comillas y en español | Como en el prototipo: el modelo las copia. Las líneas `|` son instrucciones para el modelo, no texto que se envíe tal cual **[C]** ([flujo](https://developer.salesforce.com/docs/ai/agentforce/guide/ascript-flow.md)). Literal solo es la bienvenida y el error; una acción con `show_and_return: True` hace «más probable» que su salida se muestre **[C]** ([reglas de presentación](https://developer.salesforce.com/docs/ai/agentforce/guide/ascript-patterns-render-rules.md)). No hay garantía literal **[I]** |
| Urgencias → teléfono 910 488 617 | Un subagente `urgencia` al que el enrutador manda los mensajes de viaje en curso, con la frase fija y nada más | Mejor que en el prototipo: el enrutador se puede forzar a mirar la urgencia primero y el subagente no tiene acciones que le distraigan **[I]** |
| Regla provisional de no abrir casos | **Quitar** las acciones de caso del subagente (o no ponerlas) | Determinista: si la acción no está `available`, el modelo no puede llamarla **[C]** (sintaxis `available when`). Más fuerte que pedirlo en el prompt. Pero ojo: el agente actual vive de crear casos; el nuevo haría menos que el actual en eso |
| «No digas que tomas nota» | `system.instructions` | Igual que en el prototipo (texto) |
| «Puntos sin regla confirmada» | Instrucción en `system.instructions` con la lista, **o** sacar esos temas a un subagente propio con respuesta fija de derivación | Lo segundo es más fiable si el enrutador acierta el tema; lo primero es lo que hace el prototipo **[I]** |
| Orden de autoridad entre fuentes | Solo funciona si el conocimiento llega en un bloque ordenado (ver 2.2). Con búsqueda por trozos, los trozos llegan sin orden y la regla pierde sentido **[I]** | |
| Tono (tuteo, una pregunta, mensajes cortos, siempre en español) | `system.instructions`; idioma con el bloque `language` (`adaptive: False` y solo `es`) | El agente actual hace lo contrario («Mirror the language») |
| Separar servicios (carsharing, Rent, Empleados) | Ya existe en el agente actual | Se mantiene |

Recomendación de Salesforce que choca con el estilo del prototipo **[C]**: «en general, las instrucciones de
razonamiento más cortas dan resultados más precisos y fiables»
([instrucciones](https://developer.salesforce.com/docs/ai/agentforce/guide/ascript-ref-instructions.md)) y «las reglas
de negocio sensibles o deterministas van en la lógica de una acción, no en las instrucciones»
([buenas prácticas](https://help.salesforce.com/s/articleView?id=ai.copilot_topics_instructions.htm&type=5)).

### 2.2 ¿Caben 108.000 caracteres?

**Tamaño de las instrucciones [C]:** «cada campo de instrucción admite hasta 131.072 caracteres» (página del
constructor antiguo: [buenas prácticas](https://help.salesforce.com/s/articleView?id=ai.copilot_topics_instructions.htm&type=5)).
Para Agent Script no he encontrado un límite propio publicado **[?]**.

**Ventana de contexto [C]:** «todos los modelos están limitados a 65.536 tokens cuando el enmascaramiento de datos del
Einstein Trust Layer está activado» ([modelos](https://developer.salesforce.com/docs/ai/agentforce/guide/supported-models.md)),
y para los agentes el enmascaramiento está desactivado ([confianza](https://help.salesforce.com/s/articleView?id=ai.copilot_trust.htm&type=5)).
El prompt del prototipo son unos 30.000 tokens **[I]** (108.900 caracteres en español, ~3,6 caracteres por token): cabe
incluso con el tope de 65.536, pero deja menos de la mitad para el razonamiento interno, la conversación y las salidas
de acciones, que el planificador también mete en el contexto **[I]**.

**Tres maneras de llevar el conocimiento:**

| Opción | Cómo | Gana | Pierde | Coste por pregunta |
|---|---|---|---|---|
| (1) Entero en `system.instructions` | Pegar las 100.500 letras de conocimiento junto a las reglas | Lo mismo que el prototipo: el modelo ve todo, el orden de autoridad y los puntos sin regla funcionan | Va contra la recomendación de Salesforce; el planificador recibe 30.000 tokens en **cada paso** de razonamiento (enrutador incluido, si no usa el clasificador) **[I]**; latencia; nadie lo ha probado a este tamaño en Agentforce **[?]**; el clasificador del enrutador probablemente no lo admite **[?]** | Sin acción: **0 créditos de acción** si responde sin llamar a nada **[I]** (lo facturable son las acciones, ver 5) |
| (2) Entero en una **plantilla de prompt** que el subagente llama como acción | Una plantilla de Prompt Builder con el conocimiento fijo y la pregunta (y el historial) como entrada; es lo que ya hace la v5, pero sin búsqueda | El conocimiento no ensucia el razonamiento; se versiona aparte; se puede elegir el modelo de la plantilla (la v5 ya usa Claude Opus 4.8) | Dos modelos en cadena; la plantilla solo ve lo que se le pase como entrada (la v5 solo le pasa el último mensaje) **[C]**; **tope de 128.000 caracteres por plantilla [C]** ([límites de Prompt Builder](https://help.salesforce.com/s/articleView?id=ai.prompt_builder_limits.htm&type=5)): los 108.900 del prototipo caben con unos 19.000 de margen, que se acaban si se añaden las condiciones generales | 1 acción = 20 créditos **[C]** |
| (3) Biblioteca de datos con búsqueda | Subir el conocimiento troceado como ficheros (es lo que hace la v5) | Escala a mucho más texto; las respuestas se pueden citar | **Se pierde el orden de autoridad y los puntos sin regla** (llegan trozos sueltos), la búsqueda va con la frase literal del último turno, una regla de una sección no «ve» otra; necesita Data 360 y gasta Data Services credits; al crearla no se puede cambiar el tipo de fuente **[C]** ([ficheros](https://help.salesforce.com/s/articleView?id=ai.data_library_file_upload.htm&type=5), [facturación](https://help.salesforce.com/s/articleView?id=ai.data_library_billing.htm&type=5)) | 1 acción + consultas de Data 360 |

Notas sobre la biblioteca **[C]**: hasta 1.000 ficheros por biblioteca, texto y HTML hasta 4 MB, PDF hasta 100 MB
([ficheros](https://help.salesforce.com/s/articleView?id=ai.data_library_file_upload.htm&type=5)); un agente usa una
biblioteca estándar; las nuevas «Express Libraries» (beta) no gastan créditos de Data 360 pero **solo indexan texto en
inglés** ([express](https://help.salesforce.com/s/articleView?id=ai.data_library_express_learn_about.htm&type=5)), así
que no valen para Voltio.

**Recomendación [I]:** opción (2) como base, con las reglas duras arriba en `system.instructions` y repetidas en la
plantilla. Es la más parecida a la v5 (mismo patrón de plantilla, cambiando la búsqueda por el texto entero) y deja el
razonamiento ligero. Probar la (1) en una Developer Edition solo para medir: si funciona igual, es más barata.
Descartar la (3) para el conocimiento curado; reservarla para las condiciones generales (TyC), que son largas y no
están en el prototipo.

Cuidado con la (2): hay que pasarle a la plantilla los últimos turnos de la conversación, no solo el último mensaje;
si no, preguntas como «¿y en Rent?» se pierden **[I]**.

### 2.3 Qué se traslada tal cual, qué se rehace y qué no tiene equivalente

| | Qué |
|---|---|
| **Tal cual** | La base de conocimiento (texto, en español) dentro de una plantilla; frases fijas en español entre comillas; lista de rutas de la app; lista de puntos sin regla; teléfono y correo |
| **Hay que rehacer** | Todas las reglas, en inglés y repartidas entre `system.instructions`, subagentes y condiciones; la urgencia como subagente; la regla provisional de casos como ausencia de acciones; el tono y el idioma; las pruebas (ver 3) |
| **Mejor en Agentforce** | Lo determinista: qué acción se puede llamar y cuándo (`available when`), transiciones por condición, variables de la sesión (`ContactId`) sin pedírselas al cliente, casos y traspaso nativos |
| **Sin equivalente** | El juez y la revisión de cada ejecución dentro de la misma herramienta con la que se escribe el prompt; la elección libre de modelo para el razonamiento (ver 2.4); el «prompt entero en un sitio», que en Agentforce queda partido entre agente, subagentes y plantilla |

### 2.4 Modelo

- Razonamiento: «modelo de Salesforce por defecto» (una mezcla gestionada que hoy incluye GPT-4o) o la opción alojada
  en AWS (Claude Sonnet 4 en Bedrock), elegida en Setup; en Agent Script se puede fijar por agente o por subagente con
  `model_config` **[C]** ([modelos soportados](https://developer.salesforce.com/docs/ai/agentforce/guide/supported-models.md),
  [Agent Script](https://developer.salesforce.com/docs/ai/agentforce/guide/ascript-model.md)). La página de
  consideraciones dice que no se puede traer un modelo propio para el razonamiento
  ([consideraciones](https://help.salesforce.com/s/articleView?id=ai.copilot_considerations.htm&type=5)).
- Plantillas de prompt: cualquier modelo gestionado por Salesforce, incluidos Claude (Haiku, Sonnet y Opus hasta 5.5),
  GPT y Gemini **[C]** ([modelos soportados](https://developer.salesforce.com/docs/ai/agentforce/guide/supported-models.md)).
  `gpt-6-luna-max`, el del prototipo, no lo he visto en la lista **[?]**; Claude Sonnet 5.5, que en el prototipo dio
  53/54, sí figura.

## 3. Cómo reutilizar las pruebas

### 3.1 Qué admite Agentforce

Hay tres formas de probar, y la documentación está a mitad de un cambio: el Testing Center de Setup pasa a llamarse
«antiguo» y el nuevo Testing Center de Agentforce Studio está en beta **[C]**
([pruebas con DX](https://developer.salesforce.com/docs/ai/agentforce/guide/agent-dx-test.md)).

| | Testing Center / `sf agent test` (especificación YAML) | Testing Center de Agentforce Studio (beta), pruebas de conversación | `sf agent test run-eval` (beta) |
|---|---|---|---|
| Unidad | Un caso = un mensaje (`utterance`) | Conversación completa simulada | Especificación YAML o JSON |
| Varios turnos | **Sí, como contexto**: `conversationHistory` con turnos `user`/`agent` previos; se evalúa la respuesta siguiente **[C]** ([especificación](https://developer.salesforce.com/docs/ai/agentforce/guide/agent-dx-test-spec.md)). Es exactamente la forma de las 54 pruebas de HappyRobot | Hasta 20 turnos por conversación **[C]** ([consideraciones](https://help.salesforce.com/s/articleView?id=ai.agent_testing_center_considerations.htm&type=5)) | — |
| Criterio propio con juez | `expectedOutcome` en lenguaje natural, evaluado por un modelo **[C]** | Sin «custom scorers» en las pruebas de conversación **[C]** | Más de 8 tipos de evaluador, incluido «LLM-based quality ratings» **[C]** ([CLI](https://developer.salesforce.com/docs/platform/salesforce-cli-reference/guide/cli_reference_agent.md)) |
| Otros criterios | Subagente esperado, acciones esperadas, comparaciones de texto sobre las acciones (`customEvaluations`), métricas de coherencia, completitud, concisión y latencia **[C]** | — | Enrutado, acciones, texto, números, similitud semántica |
| Variables de contexto | `contextVariables` (por ejemplo, campos de `MessagingSession`) **[C]** | — | — |
| Carga en lote | Hasta 1.000 casos por definición **[C]** ([Testing API](https://developer.salesforce.com/docs/ai/agentforce/guide/testing-api-considerations.md)) | Subir hasta 1.000 desde CSV o generar 20 **[C]** | Lotes de hasta 5 en paralelo |
| Repetición (×3) | **No hay parámetro de repeticiones** **[?]**: hay que duplicar los casos o lanzar la ejecución tres veces. La documentación avisa de que «los resultados pueden cambiar al repetir» **[C]** | **[?]** | **[?]** |
| Traspaso a persona | No | No: la conversación termina en «User requested transfer to agent» **[C]** | — |

**¿Consume créditos? [C]** «Desde Summer '26, la Testing API no consume Einstein Requests ni Flex Credits», incluidas
las acciones que corran durante la prueba y la evaluación; **las consultas a Data 360 sí se cobran**
([Testing API](https://developer.salesforce.com/docs/ai/agentforce/guide/testing-api-considerations.md),
[Testing Center](https://help.salesforce.com/s/articleView?id=ai.agent_testing_center_considerations.htm&type=5)). Hay
una contradicción entre páginas: la de uso y facturación dice que el Testing Center **de Setup** sí se mide y solo el
de Agentforce Studio es gratis ([uso](https://help.salesforce.com/s/articleView?id=ai.generative_ai_usage.htm&type=5)).
**Sí se miden** la vista previa del constructor (chat y voz), Agentforce Grid y las pruebas en sandbox fuera del
Testing Center.

Consecuencia práctica **[I]**: con el conocimiento dentro de una plantilla (opción 2) no hay consultas a Data 360, así
que la batería completa sale gratis; con la biblioteca (opción 3), cada caso gasta Data Services credits.

### 3.2 Cómo pasar las baterías de HappyRobot

| Batería | Forma en HappyRobot | Forma en Agentforce | Trabajo |
|---|---|---|---|
| 54 pruebas de prompt (MT, P, Extra, R3) | Conversación previa + criterio para el juez | `testCases` con `conversationHistory` + `expectedOutcome` (+ `expectedTopic` cuando importe el subagente) | Script: leerlas con la herramienta `get_prompt_tests` del MCP de HappyRobot y escribir el YAML. Traducir no hace falta: el mensaje del cliente sigue en español; el criterio puede quedar en español **[?]** (la regla «solo inglés» habla de instrucciones de subagente y acción, no de las pruebas) |
| 67 preguntas de correo | Un mensaje + clasificación a mano | `utterance` + `expectedOutcome` con la clase esperada («remite al 910…», «no da importes») | Script desde `respuestas-correos.json` |
| 68 mensajes de llamada | Igual | Igual | Script desde `respuestas-llamadas.json` |

Lo que **no** se traslada **[I]**:
- La revisión a mano. El juez de HappyRobot falló en 10 de 105 ejecuciones (`pruebas-multiturno.md`); el de
  Agentforce no está medido en este proyecto. Habrá que repetir la revisión a mano de la primera ronda para calibrarlo.
- Los criterios escritos para el prototipo que dependen de su texto («copia la frase X»): valen si el agente nuevo usa
  las mismas frases fijas.
- La repetición ×3: se simula con tres ejecuciones.

Comandos de partida (en el sandbox o la Developer Edition, nunca en producción). `--test-runner agentforce-studio` elige el Testing Center de Agentforce Studio, el que la página de facturación da como no medido **[C]** (ayuda del CLI instalado, `sf agent test create --help`):

```bash
sf agent test create --spec specs/VoltioChatHR-testSpec.yaml --api-name VoltioChatHR_Pruebas --test-runner agentforce-studio --target-org <alias>
```

```bash
sf agent test run --api-name VoltioChatHR_Pruebas --wait 30 --result-format junit --test-runner agentforce-studio --target-org <alias>
```

## 4. Cómo montarlo sin tocar el actual

### 4.1 Piezas propias del agente nuevo

| Pieza | Qué | Fuente |
|---|---|---|
| Agente | Un Agentforce Service Agent nuevo (por ejemplo `VoltioChatHR`), escrito en Agent Script a partir del `.agent` de la v5. Una org admite hasta 100 agentes | **[C]** [consideraciones](https://help.salesforce.com/s/articleView?id=ai.copilot_considerations.htm&type=5) |
| Usuario | Cada Service Agent se crea con un usuario de agente, nuevo o existente. Conviene uno nuevo: licencia Einstein Agent, perfil Einstein Agent User, permisos `[Agente]_Permissions` y el grupo `AgentforceServiceAgentUserPsg`. La org tiene 799 licencias Einstein Agent y 198 PSL «Agentforce Service Agent User» libres | **[C]** [usuario del agente](https://help.salesforce.com/s/articleView?id=ai.agent_user.htm&type=5); recuentos en `analisis-conexion.md` 1.2 |
| Plantilla de prompt | Nueva (`VoltioConocimientoHR`), no tocar las tres de la v5 | **[I]** |
| Canal | Un canal Enhanced Chat nuevo con un deployment **Web** propio. «Un canal de entrada solo se puede conectar a un agente»: no se puede colgar el agente nuevo del canal `voltioChat` sin quitar el actual | **[C]** [conectar a mensajería](https://help.salesforce.com/s/articleView?id=ai.service_agent_messaging.htm&type=5) |
| Enrutamiento | Un Omni-Channel flow propio con «Route Work» al agente nuevo y una cola de reserva propia (con Jose como único miembro) | **[C]** misma página |
| Traspaso (si se quiere) | Subagente con `@utils.escalate` y un flow de salida propio a la cola de pruebas. El traspaso solo se puede probar con una sesión de mensajería real, no en el constructor | **[C]** [traspaso](https://help.salesforce.com/s/articleView?id=ai.service_agent_escalation.htm&type=5) |

### 4.2 Cómo hablar con él sin la app

| Vía | Mensajería real | Créditos | Notas |
|---|---|---|---|
| Vista previa del constructor | No | **Se mide** | Sin traspaso; texto plano **[C]** ([uso](https://help.salesforce.com/s/articleView?id=ai.generative_ai_usage.htm&type=5)) |
| `sf agent preview` (CLI) | No | Se mide **[I]** (es vista previa) | Modo simulado (acciones simuladas por un modelo) o en vivo; guarda transcripciones; tiene comandos `start/send/end` que puede usar otro agente, como Claude **[C]** ([preview](https://developer.salesforce.com/docs/ai/agentforce/guide/agent-dx-nga-preview.md)) |
| Testing Center / `sf agent test` | No | **No se mide** desde Summer '26 (salvo Data 360) | La vía para las baterías (ver 3) |
| Deployment Web nuevo + botón «Test Messaging» | Sí | Se mide | En un sandbox copiado de producción el botón no aparece: hay que poner el deployment en una página Visualforce **[C]** (`analisis-conexion.md` 4.5) |
| Agent API (REST) | No | Se mide («Agent API usage impacts credit consumption») | Necesita una External Client App con credenciales de cliente; 120 s de tiempo máximo **[C]** ([Agent API](https://developer.salesforce.com/docs/ai/agentforce/guide/agent-api-get-started.md)) |

### 4.3 Lo que comparte inevitablemente con el agente de producción (si se monta en producción)

| Compartido | Efecto | Marca |
|---|---|---|
| Saldo de Flex Credits | Cada acción del agente nuevo descuenta del mismo saldo | **[C]** |
| Límite de 750 conversaciones de mensajería con agente al mes | Común a la org; las pruebas por un canal de mensajería cuentan | **[C]** el límite; **[I]** que cuenten las de prueba |
| Flow «MessagingSession RTF AU - Create a case when chat is abandoned» | Salta al guardar **cualquier** sesión de mensajería atendida por bot que acabe sin caso: cada prueba abandonada crea un caso real | **[C]** |
| Flow `CaseIAChatCreateCase` | Si el agente nuevo lo reutiliza, sus casos son casos reales | **[C]** |
| Modelo por defecto del razonamiento | Se elige en Setup para toda la org; cambiarlo cambia también al agente actual (el nuevo puede fijar el suyo en Agent Script) | **[C]** [modelos](https://developer.salesforce.com/docs/ai/agentforce/guide/ascript-model.md) |
| Ajustes del Einstein Trust Layer, Data 360, Omni-Channel, presencia | Comunes a la org | **[I]** |
| Informes, Agent Analytics, casos con origen Chat | Las pruebas se mezclan con lo real; hay que filtrar por agente | **[I]** |
| Cola «Chat Agents» | Solo si se usa como reserva: no hacerlo | **[C]** |

### 4.4 Dónde montarlo

| | Producción | Sandbox `Dev2` | Sandbox Developer nuevo | Developer Edition |
|---|---|---|---|---|
| Riesgo para el chat real | Medio: canal, flow y usuario aparte, pero comparte los flows de casos y el saldo (4.3) | Ninguno | Ninguno | Ninguno |
| Tiene la configuración de Voltio (agente v5, flows, canal, colas) | Sí | Solo si se copió después de mayo de 2026; creado el 17/02/2026, **sin refrescar** que yo sepa: no tendría el agente | Sí, al crearlo (copia metadatos) | No: hay que subir el `.agent` y simular las acciones |
| Datos | Reales | 200 MB, sin datos | 200 MB, sin datos | Vacía |
| Créditos | Del saldo de Voltio | **Del saldo de producción** (lo que se mide en sandbox se cobra) | Igual | Gratis, con un tope de 150 peticiones de generación por hora |
| Testing Center gratuito | Sí | Sí | Sí | Sí **[I]** |
| Biblioteca de datos | Sí | Tras activar Data 360 | Tras activar Data 360 | La subida de ficheros no lista Developer Edition entre las ediciones **[C]**; con la opción 2 no hace falta |
| Activación | — | Data 360 (hasta 60 min) y Einstein a mano; volver a publicar el chat | Igual | Data Cloud, Einstein y Agentforce, en ese orden |
| Quién decide | Administrador de Salesforce de Voltio | Su dueño (desconocido) | Administrador (quedan ~24 Developer libres) | Jose solo |
| Para qué sirve | Último paso, con permiso | Nada que no haga el nuevo | **La integración realista** | **Aprender y prototipar** |

Fuentes de la tabla: `analisis-conexion.md` 4.5 (sandboxes, Developer Edition, activación),
[ficheros de la biblioteca](https://help.salesforce.com/s/articleView?id=ai.data_library_file_upload.htm&type=5),
[uso y facturación](https://help.salesforce.com/s/articleView?id=ai.generative_ai_usage.htm&type=5).

**Recomendación:** Developer Edition para aprender y construir la primera versión (Jose solo, sin permisos de nadie,
sin gastar el saldo de Voltio); después un **sandbox Developer nuevo** de Voltio para probarlo con el agente v5 al lado,
los flows reales y las baterías en el Testing Center. `Dev2` no aporta nada y no se sabe quién lo usa. Producción, solo
cuando haya decisión de sustituir o comparar con clientes reales, y con el flow de chats abandonados filtrado antes.

## 5. Coste y capacidad

### 5.1 Cómo se cobra

- **Por acción**, por defecto: 20 Flex Credits por acción, a 500 USD por cada 100.000 créditos de lista (0,10 USD por
  acción) **[C]** ([precios](https://www.salesforce.com/agentforce/pricing/)). Se cobra cada acción que se ejecuta,
  la decida el modelo o la lógica; **no se cobran** las utilidades: traspasos, fijar variables y cambios de subagente
  **[C]** ([Flex Credits](https://help.salesforce.com/s/articleView?id=ai.usage_flex_credits.htm&type=5)).
- **Por resolución**, opcional para Service Agents: se cobra la conversación resuelta (≥ 2 turnos, sin traspaso, sin
  valoración negativa) y no sus acciones **[C]** (misma página). El contrato de Voltio tiene una línea «Help Agent
  Resolutions» **[C]** (`analisis-conexion.md` 1.2); si el agente actual factura por acción o por resolución no lo sé
  **[?]**.
- **Data 360**: las búsquedas en la biblioteca gastan Data Services credits aparte **[C]**
  ([biblioteca](https://help.salesforce.com/s/articleView?id=ai.data_library_billing.htm&type=5)).
- El razonamiento en sí (los tokens del planificador) **no** aparece como concepto facturable en la página de Flex
  Credits **[C]**; por eso llevar el conocimiento en las instrucciones (opción 1) no añade créditos por tamaño **[I]**.

### 5.2 Créditos por conversación esperables

| Diseño | Acciones típicas en una conversación de 3 preguntas | Créditos | USD de lista |
|---|---|---|---|
| v5 actual | verificación (1) + búsqueda por pregunta (3) + caso cerrado al final (1) = 5, más Data 360 | 100 + Data 360 | 0,50 |
| Nuevo, opción 2 (plantilla con todo el conocimiento), sin casos | verificación (1) + plantilla por pregunta (3) = 4 | 80 | 0,40 |
| Nuevo, opción 2, con caso cerrado como la v5 | 5 | 100 | 0,50 |
| Nuevo, opción 1 (conocimiento en instrucciones), sin casos | verificación (1) | 20 | 0,10 |

Todo **[I]** a partir de las reglas de 5.1 y del Agent Script de la v5.

Contraste con lo real **[I]**: desde el 14/10/2025 se han gastado 20.812 créditos y ha habido unas 97 sesiones
atendidas por bot; como mucho son unos 215 créditos por sesión (~10 acciones), pero esa cifra incluye vistas previas,
pruebas y el agente de empleados, así que es un techo, no una media.

### 5.3 Cuánto da el saldo

596.222 créditos libres hasta el 31/01/2029 **[C]**:

| Créditos por conversación | Conversaciones que da el saldo |
|---|---|
| 80 | ~7.450 |
| 100 | ~5.960 |
| 215 (techo observado) | ~2.770 |

Con el volumen actual (4 a 41 conversaciones al mes) el saldo no es una restricción: sobra para décadas **[I]**. Lo que
limita es el tope de **750 conversaciones de mensajería al mes**, compartido.

Pruebas: en el Testing Center, gratis **[C]**. Una ronda completa (189 casos × 3 = 567 ejecuciones) costaría, si se
hiciera en la vista previa o en sandbox fuera del Testing Center, 567 × 4 acciones × 20 = ~45.000 créditos (~225 USD)
**[I]**: por eso las baterías van siempre por el Testing Center.

### 5.4 Licencias

| Necesita | ¿La tiene Voltio? |
|---|---|
| Agentforce Service Agent y Flex Credits | Sí **[C]** |
| Licencia Einstein Agent para el usuario nuevo | Sí, 799 libres **[C]** |
| PSL Agentforce Service Agent User | Sí, 198 libres **[C]** |
| Enhanced Chat para un canal más | Sí (ya hay un canal inactivo, `Chattest`) **[C]**; si hay límite de canales, **[?]** |
| Data 360 (solo para la opción 3) | Sí, provisionado **[C]** |
| Partner Messaging Bot (BYOB) | **No hace falta** para este análisis: el agente nuevo es de Agentforce |

No hace falta comprar nada para montar el agente en paralelo **[I]**.

## 6. Veredicto, esfuerzo, riesgos y pasos

### 6.1 Veredicto

**Viable.** Agentforce tiene dónde poner cada regla del prototipo, y algunas quedan más firmes que en HappyRobot
(acciones que no se pueden llamar, urgencia como subagente). Lo que cuesta es el conocimiento: no hay un sitio pensado
para 100.000 caracteres curados con orden de autoridad, y la opción que lo conserva (plantilla con todo el texto) es una
pieza a medida que nadie ha probado a ese tamaño en Agentforce. Además, todas las reglas pasan a inglés.

### 6.2 Esfuerzo relativo [I]

| Trabajo | Esfuerzo |
|---|---|
| Aprender Agentforce Builder, Agent Script y el CLI en una Developer Edition | Medio (lo nuevo para Jose) |
| Pasar las reglas a inglés y repartirlas | Bajo |
| Plantilla con el conocimiento | Bajo de escribir; medio de probar (tamaño, latencia) |
| Convertir las 189 pruebas a YAML | Bajo con un script |
| Calibrar el juez de Agentforce con revisión a mano | Medio |
| Sandbox nuevo, canal, flow, usuario | Medio, y depende del administrador de Voltio |

Comparado con lo ya hecho en HappyRobot: el prototipo existe y está probado; en Agentforce se empieza por la mitad
(hay agente y patrón) pero hay que rehacer reglas y pruebas.

### 6.3 Riesgos

- **Calidad no demostrada**: las cifras del prototipo (52/54, cero saltos de reglas) son de otro modelo y otra
  arquitectura; en Agentforce hay que volver a medir.
- **Instrucciones en inglés con respuestas en español**: las frases fijas en español dentro de instrucciones inglesas
  pueden traducirse o parafrasearse.
- **Tamaño**: 30.000 tokens de conocimiento en una plantilla o en las instrucciones van contra la recomendación de
  Salesforce; latencia y comportamiento sin medir.
- **Producto en movimiento**: en un año han cambiado el constructor (Agent Script GA en Summer '26), los nombres
  (temas → subagentes, abril de 2026), los metadatos (desde la API 68 desaparecen `Bot`, `BotVersion` y
  `GenAiPlannerBundle`) y el Testing Center (el nuevo está en beta) **[C]**
  ([Summer '26](https://developer.salesforce.com/blogs/2026/06/the-salesforce-developers-guide-to-the-summer-26-release),
  [metadatos](https://developer.salesforce.com/docs/ai/agentforce/references/agents-metadata-tooling/agents-metadata.md)).
- **Producción**: flows que saltan con cualquier sesión, saldo y límite compartidos (4.3).
- **Dependencia del administrador** de Salesforce para el sandbox y para producción.

### 6.4 Pasos, en orden, para que Jose los haga él

**Fase 1 · Developer Edition (aprender y construir)**

1. Crear una Developer Edition con Agentforce y activar, en este orden, Data Cloud, Einstein y Agentforce.
2. Instalar el CLI de Salesforce y la extensión de Agentforce DX para VS Code; conectar la org.
3. Crear un agente de servicio de prueba desde el nuevo Agentforce Builder para ver cómo queda el `.agent`, y
   recuperarlo con el CLI.
4. Crear un `AiAuthoringBundle` nuevo (`VoltioChatHR`) a partir del `.agent` de la v5 (en `crudo/sfdx/`), quitando lo
   que no existe en la Developer Edition (flows de contacto y casos) o simulándolo.
5. Traducir las reglas del prototipo al inglés y ponerlas en `system.instructions`; frases fijas en español entre
   comillas; idioma solo `es`.
6. Crear la plantilla de prompt `VoltioConocimientoHR` con la base de conocimiento entera y la pregunta más los últimos
   turnos como entrada; elegir modelo (Claude Sonnet 5.5 para empezar).
7. Añadir el subagente de urgencias y quitar las acciones de caso.
8. `sf agent validate authoring-bundle`, `sf agent preview` con pocas preguntas, `sf agent publish authoring-bundle`.
9. Convertir las 54 pruebas a YAML (script con Claude), crear la definición y ejecutarla en el Testing Center;
   revisar a mano la primera ronda.
10. Comparar con el prototipo: pruebas que pasan, saltos de reglas, longitud y latencia.

**Fase 2 · Sandbox Developer nuevo de Voltio (si la fase 1 sale bien)**

1. Pedir al administrador un sandbox Developer nuevo.
2. Activar Data 360 y Einstein; volver a publicar el chat.
3. Desplegar el agente y la plantilla; crear su usuario, canal Enhanced Chat con deployment Web, flow y cola propios.
4. Reponer las acciones reales que se quieran (verificación por `ContactId`, casos) con los flows de Voltio.
5. Cargar las 189 pruebas, ejecutarlas tres veces en el Testing Center y revisar.
6. Probar la conversación real por el deployment Web (página Visualforce).

**Fase 3 · Producción (solo con decisión de Voltio)**

1. Pedir que el flow de chats abandonados excluya el canal de pruebas.
2. Desplegar con canal, flow, usuario y cola propios, sin tocar `voltioChat` ni la v5.
3. Para pasar clientes reales, el interruptor `LiveChatSupportedBy` del flow actual podría elegir agente, pero eso ya
   es cambiar el chat real.
