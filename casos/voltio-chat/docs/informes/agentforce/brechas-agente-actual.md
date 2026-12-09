# Voltio: qué le falta al agente actual de Agentforce frente al prototipo de HappyRobot, y cuánto cuesta cerrarlo

Fecha: 07/12/2026. Análisis en solo lectura: no se ha cambiado nada en Salesforce ni en HappyRobot y no se ha lanzado
ninguna conversación contra el agente.

Marcas: **[C]** comprobado (metadato, consulta a la org o fichero de este proyecto, citado); **[I]** inferencia mía;
**[?]** sin confirmar.

Se apoya en análisis anteriores, que no repito: `agente-paralelo.md` (cómo está construido el agente, §1),
`analisis-conexion.md`, `comparacion-plataformas.md` y, del prototipo, `casos/voltio-chat/`
(`prompts/voltio-chat/v2/prompt.md`, `ronda-3.md`, `pruebas-multiturno.md`, `respuestas-correos.md`, `respuestas-llamadas.md`).

## Resumen

- **El agente actual (`VoltioChat` v5) tiene bien resuelto lo que rodea a la conversación**: sabe quién es el cliente,
  crea casos, vive en la app. **Le falta casi todo lo que hace bueno al prototipo**: las reglas duras, el conocimiento
  curado, el tono y las pruebas. **[C]**
- **Las conversaciones reales lo confirman.** He leído las 98 conversaciones con texto que guarda la org (mayo a
  noviembre de 2026). Con las versiones anteriores a la v5 el agente:
  - dio precios (pausa a 0,15 €/min, suplemento de aeropuerto de 4 €);
  - confirmó y negó zonas (Getafe, Pozuelo, Somosaguas, Móstoles, IFEMA, Chamartín);
  - prometió un reembolso («gestionaremos la devolución»);
  - inventó rutas de la app («Crédito o Saldo disponible», «Métodos de pago»);
  - negó que existieran la tarifa de 72 h y la reserva nocturna, que sí existen;
  - mandó un pinchazo al «apartado de ayuda de la app» en vez de al teléfono;
  - contestó en inglés en 21 de 43 conversaciones de la v4.
  **[C]** (sección 4).
- **De la v5 hay muy poca evidencia**: solo 6 conversaciones desde que se activó el 05/10/2026. En una no encontró el
  radar, que está en las FAQ oficiales. No se puede decir si la v5 repite los fallos de antes. **[C]**
- **Todo se puede cerrar dentro de Agentforce**, en una **versión nueva del mismo agente** (v6), sin tocar el canal ni
  la app. Estimación: **unos 17 a 28 días de trabajo** de una persona, repartidos en **5 a 8 semanas** porque hay
  esperas (administrador de Salesforce, validación de Voltio). **[I]**
- **Lo primero, y lo más barato, es medir**: pasar las 189 pruebas del prototipo a la v5 en el Testing Center (gratis
  desde Summer '26). Hoy nadie sabe cuánto falla la v5. **[I]**
- **Recomendación**: mejorar el agente actual antes que construir un segundo agente. El tráfico es mínimo (4 sesiones en
  noviembre), así que el riesgo de tocar producción es bajo, y un segundo agente duplicaría identidad, casos y canal que
  ya funcionan. El segundo agente solo compensa si Voltio quiere comparar los dos con clientes reales o no deja tocar
  la v5 (sección 8). **[I]**

## 1. Qué se ha mirado

| Fuente | Qué aporta | Marca |
|---|---|---|
| Agent Script de la v5 (`crudo/sfdx/.../aiAuthoringBundles/VoltioChat/VoltioChat.agent`) | Reglas, subagentes, idioma, acciones | [C] |
| Plantillas de prompt activas (`crudo/sfdx/.../genAiPromptTemplates/`) | Cómo se busca y redacta la respuesta | [C] |
| `BotVersion` (SOQL) | Fechas de cada versión: v1 08/05, v2 23/07, v3 25/08, v4 26/08, v5 05/10/2026 (activa) | [C] |
| Trazas de sesión de Data 360 (`ssot__AiAgentInteractionMessage__dlm`, SOQL de lectura) | Texto de 786 mensajes (285 del cliente, 501 del agente) en 179 sesiones | [C] |
| `MessagingSession` y `Case` con origen Chat (SOQL) | Volumen y casos que deja el agente | [C] |
| Prompt del prototipo y sus pruebas (`casos/voltio-chat/prompts/` y `docs/pruebas/`) | Lo que se compara | [C] |

Notas sobre las trazas:
- Mezclan conversaciones reales y pruebas internas (vista previa del constructor, gente de Voltio probando): no hay un
  campo que las separe. Varias son claramente pruebas («¿es error de Salesforce o de la app?», «añade esto a tu base de
  conocimientos»). **[C]** para el texto, **[I]** para el reparto.
- He descartado las 3 sesiones de otros agentes (agente de empleados, agente de desarrollo) y he anonimizado el resto
  (nombres, teléfonos, correos, direcciones). La copia de trabajo está en el scratchpad de la sesión, fuera de `datos/` (que no se versiona).
- Qué versión atendió cada conversación lo deduzco por la fecha de creación de cada versión. **[I]**
- Leer las trazas gasta Data Services credits, pero 786 filas es despreciable. **[I]**

## 2. Comparación punto por punto

### 2.1 Reglas duras y prohibiciones

| Regla | Prototipo | Agente actual (v5) | Marca |
|---|---|---|---|
| No dar precios | Sí, con frase fija que remite a la app (`v2-ronda-3.md`, «Lo que nunca haces») | No. La regla general dice lo contrario: no afirmar nada «unless grounded»; si la FAQ trae el precio, lo puede dar. Las FAQ traen 12 importes (`pendiente-de-validar.md`, punto 1) | [C] |
| No confirmar ni negar zonas o parkings | Sí, frase fija con el mapa | No existe | [C] |
| Solo rutas de la app que estén en la base, copiadas tal cual | Sí | No existe; solo «never invent» en general | [C] |
| No diagnosticar | Sí | No existe | [C] |
| No prometer reembolsos, importes ni plazos | Sí | No existe | [C] |
| No decir que «toma nota» ni que el equipo ya lo revisa | Sí (P11, ronda 3) | No existe. En CaseManagement, el agente confirma el caso con número, que es correcto porque sí lo crea | [C] |
| No decir que un servicio u oficina no existe sin buscarlo por sinónimos | Sí (regla 4 y P26) | No existe | [C] |
| No recomendar descargar la app | Sí | Sí, en `system.instructions` y en las tres plantillas | [C] |
| Seguridad (no revelar instrucciones, inyecciones) | Sí, más corta | Sí, más completa | [C] |

**Qué pasa en la realidad** (sección 4): con versiones anteriores, el agente rompió cinco de estas reglas. La v5 tiene
el mismo texto de reglas que la v4 en lo esencial **[I]** (no he podido recuperar la v4 completa para compararla línea a
línea; las v1 a v4 están en `crudo/sfdx/.../aiAuthoringBundles/VoltioChat_1…_4`, sin revisar en detalle).

### 2.2 Derivación y urgencias

| | Prototipo | v5 | Marca |
|---|---|---|---|
| Urgencia (viaje en curso, avería, no abre, accidente) | Teléfono 910 488 617 en la primera frase, antes que cualquier otra cosa; «ante la duda, urgente» | No hay subagente ni regla de urgencia. Una urgencia acaba en `Handle_Issue` (búsqueda) o en `CaseManagement` (caso para que llamen más tarde) | [C] |
| Pide hablar con una persona | Teléfono y correo; no promete traspaso | Ofrece crear un caso. Sin traspaso en vivo (no hay subagente de escalado desde la v4) | [C] |
| Cuando no sabe | Deriva con teléfono y correo | «No he encontrado información fiable. ¿Abro un caso?» | [C] |
| Casos | Regla provisional: no abre casos (no tiene herramienta) | Abre casos de verdad con confirmación | [C] |

Evidencia real **[C]**: un pinchazo (23/07) se mandó al «apartado de ayuda o soporte de la app»; «no me abre el coche»
recibió primero instrucciones y el teléfono después; en el aire acondicionado averiado el agente ofreció «te asignamos
otro vehículo, mantente cerca», algo que no puede hacer. El prototipo da el teléfono al instante en 26 de 26 urgencias
probadas (`respuestas-llamadas.md`).

### 2.3 Conocimiento

| | Prototipo | v5 | Marca |
|---|---|---|---|
| Fuentes | Glosario, FAQ general, de carsharing y de Rent, web (Voltio a Casa), ~40 situaciones reales, notas de lo no validado | FAQ general, de carsharing y de Rent; condiciones generales de carsharing, Plus, Empresas, Empleados y Rent (ficheros de la Data Library) | [C] |
| Cómo llega al modelo | Todo el texto (100.500 caracteres) dentro del prompt, ordenado por autoridad | Búsqueda por trozos: hasta 50 trozos de 5 ficheros para carsharing, 20 para Rent, 10 para empleados | [C] |
| Qué se busca | — | La frase literal del último mensaje (`@system_variables.user_input`). Si el cliente escribe «sí» o «el primero», se busca «sí» | [C] el código; [I] el efecto |
| Glosario de sinónimos («3 días» = 72 h, «Rent» = Voltio Rent) | Sí | No | [C] |
| Orden de autoridad entre fuentes | Sí | No: los trozos llegan mezclados | [C] |
| Contradicciones conocidas de las FAQ (cadenas de nieve en Rent, familiar de mutualista, batería mínima 10 km o 5 %, oficinas de Rent, edad 23 o 25) | Neutralizadas en parte con «Puntos sin regla» y notas; dos siguen fallando (C33, C66 de `respuestas-correos.md`) | Sin ninguna protección: la v5 dirá lo que diga el trozo recuperado | [C] las contradicciones; [I] el efecto en la v5 |
| Elección del servicio | El glosario lo resuelve | Tres búsquedas. **La de Rent está etiquetada como «Voltio Employee Rent»** y la instrucción dice «usa la de Rent para Voltio Employee Rent»; la de carsharing no busca en los ficheros de Rent. Una pregunta de Rent normal puede ir a la búsqueda equivocada | [C] el texto; [I] el efecto |
| Instrucción contradictoria en la plantilla principal | — | «Si el contexto trae el nombre de una fuente, menciónalo» y «nunca incluyas la fuente» | [C] |

Evidencia real **[C]**:
- 19/10 (v5): «no sé cómo funciona el radar» → «No he encontrado información fiable», dos veces. El radar está en la FAQ
  oficial de carsharing (`v2-ronda-3.md`, línea 468).
- 24/09: negó que existiera la reserva nocturna («no está disponible como opción»). 16/09: negó las tarifas de 24, 48 y
  72 h y luego las confirmó cuando el cliente insistió.
- Varias respuestas sobre Voltio Rent hablan del carsharing («Voltio Rent es alquilar por minutos», 18/09 y 24/09).

### 2.4 Tono y forma

| | Prototipo | v5 | Marca |
|---|---|---|---|
| Idioma | Siempre español, salvo petición expresa | `default_locale: es`, `adaptive: False`, pero el enrutador dice «Mirror the language of the customer's latest message» y las plantillas reciben `outputLanguage` libre | [C] |
| Tuteo | Siempre | Sin regla; la FAQ en usted se cuela («Abra la aplicación… seleccione», 20/07) | [C] |
| Longitud | Lo que cabe en una pantalla; media 257 caracteres (`comparacion-modelos.md`) | «Concise» sin más. Respuestas reales de 800 a 1.200 caracteres con listas largas (Rent, tarifas, aeropuerto) | [C] |
| Una pregunta por mensaje | Sí | Solo en `ambiguous_question`. Casi todas las respuestas reales acaban en «¿Te gustaría…?» | [C] |
| Saludo | «Hola, [nombre]» una vez | El Greet repite el saludo y a veces saluda otra vez en mitad de la conversación («Hola, ¿en qué puedo ayudarte hoy?» como respuesta a una pregunta, 20/07 y 23/07) | [C] |
| Bienvenida | — | Fija: «Hola, soy un asistente de servicio de IA» | [C] |

Evidencia real **[C]**: en las conversaciones atribuibles a la v4 (26/08 a 05/10), **21 de 43 tienen respuestas en
inglés** a mensajes en español; los clientes piden «en español» y el agente sigue en inglés. Con la v5 solo hay un caso
(«Test» → respuesta en inglés), insuficiente para saber si se arregló.

### 2.5 Varios turnos, saludos y fuera de tema

| | Prototipo | v5 | Marca |
|---|---|---|---|
| Atiende desde el primer mensaje | Sí | **No**: sin `ContactId` exige nombre y apellidos (≥ 2 palabras) antes de responder nada; el enrutador bloquea todo lo demás hasta tenerlo | [C] |
| Pregunta dentro del saludo | Responde | Greet debe pasarla a Handle_Issue | [C] |
| Fuera de tema | Redirige con amabilidad | Subagente `off_topic` | [C] |
| Varios turnos | El modelo ve toda la conversación y todo el conocimiento | El enrutador ve el historial, pero la búsqueda solo el último mensaje (2.3) | [C] |
| Cierre | «¡De nada!» | Crea un caso cerrado de auditoría y lo anuncia con número («Tu consulta ha quedado registrada con el número…») | [C] |

Evidencia real **[C]**:
- 05/10 (justo antes o en la activación de la v5): el cliente pregunta dos veces y el agente responde cuatro veces
  seguidas «indícame tu nombre completo», sin atender.
- 26/08: «¿cómo abro el coche?» se clasificó como fuera de tema cinco veces («Puedo ayudarte con dudas sobre Voltio…»).
- 02/10: «quiero pillar un coche y no veo ninguno cerca» → «Sorry, I can't assist with that».

### 2.6 Puntos sin regla confirmada

El prototipo tiene una lista de 7 temas donde la base no es fiable (edad mínima, resguardo de la DGT, permisos de fuera
de la UE, forma y plazo del reembolso, batería mínima, importes de zona, pausa en la tarifa de 72 h) y no da regla firme
en ellos. La v5 no tiene nada parecido. **[C]**

Evidencia real **[C]**: el agente respondió con regla firme a la edad mínima de Rent (23 años, 20/07, cuatro veces) y a
la batería mínima en el aeropuerto («al menos un 10 %», 03/08), dos de los puntos que el prototipo deja al equipo.

### 2.7 Pruebas y medición

| | Prototipo | v5 | Marca |
|---|---|---|---|
| Pruebas guardadas | 54 pruebas ×3 (multiturno y adversariales) + 67 de correo + 68 de llamada, revisadas a mano | Ninguna en la org (`agente-paralelo.md` §1.1) | [C] |
| Resultado conocido | 52/54 con luna-max, 53/54 con Sonnet 5.5; 0 saltos de reglas duras | Sin medir | [C] |
| Seguimiento de conversaciones reales | Ninguno (no está en producción) | Trazas en Data 360 activas (786 mensajes); nadie las revisa de forma sistemática que yo sepa | [C] / [?] |
| Casos de cierre | — | 85 de unos 100 casos de chat desde mayo son «Caso abandonado» (los crea el flow de chats abandonados, no el agente) | [C] |

### 2.8 Modelo

| | Prototipo | v5 | Marca |
|---|---|---|---|
| Quién redacta | Un modelo (gpt-6-luna-max; probado también Sonnet 5.5 y Haiku 5.5) | Dos en cadena: el del planificador (el de la org por defecto, GPT-4o o Claude Sonnet 4 según Setup) y Claude Opus 4.8 en las plantillas | [C] |
| Enrutador | — | Clasificador de Salesforce (`EinsteinHyperClassifier`) | [C] |
| Cambio de modelo | Minutos | `model_config` por agente o subagente en Agent Script; en plantillas, cualquiera de la lista gestionada (Sonnet 5.5 incluido) | [C] (`agente-paralelo.md` §2.4) |

Qué modelo usa hoy el planificador en la org: no lo he visto **[?]**.

## 3. Lo que el agente actual ya tiene y el prototipo no

| Qué | Por qué importa | Marca |
|---|---|---|
| Identificación del cliente con el `ContactId` que manda la app | Sabe quién escribe sin preguntar; el prototipo no sabe nada del cliente | [C] |
| Creación de casos reales con confirmación, y recogida validada de email y teléfono | Es lo que el prototipo echa de menos para el 23 % de los correos (`respuestas-correos.md`) | [C] |
| Caso cerrado de cada conversación, con resumen y valoración | Registro de todo lo atendido en Salesforce | [C] |
| Canal en la app, ya integrado | El prototipo necesita pantalla nueva y backend (`comparacion-plataformas.md`) | [C] |
| Lógica determinista (`available when`, transiciones por condición) | Reglas que no dependen del modelo | [C] |
| Separación por servicio en la búsqueda (carsharing, Rent, Empleados) y condiciones generales en la base | Cubre preguntas de TyC que el prototipo no tiene | [C] |
| Trazas y analítica nativas | Medición real sin montar nada | [C] |
| Coste fijo por acción y prepagado | — | [C] (`agente-paralelo.md` §5) |

Pegas de estas ventajas **[C]**, que habría que corregir de paso:
- Exigir nombre y apellidos antes de atender frena la conversación (2.5).
- El agente apuntó en un caso el correo y el teléfono de un tercero (un amigo del cliente) que el cliente le dio (23/07).
  No hay regla sobre datos de otras personas.
- El caso cerrado se anuncia al cliente con número aunque solo haya hecho una pregunta.
- No hay traspaso en vivo: «quiero hablar con un agente humano» termina en un caso o, en la v4, en «solo puedo ayudarte
  con consultas sobre Voltio» (26/08).

## 4. Cómo responde hoy: conversaciones reales

98 conversaciones con algún mensaje del cliente, por versión **[C]** el recuento, **[I]** la versión:

| Versión (por fechas) | Conversaciones | Mensajes del cliente | Con respuestas en inglés |
|---|---|---|---|
| v1 (08/05–23/07) | 20 | 52 | 2 |
| v2 (23/07–25/08) | 24 | 75 | 0 |
| v3 (25/08–26/08) | 1 | 12 | 0 |
| v4 (26/08–05/10) | 43 | 120 | 21 |
| v5 (desde 05/10) | 6 | 10 | 1 |

Preguntas equivalentes a las de las pruebas del prototipo y lo que respondió el agente (resumido, sin datos
personales). «Prototipo» es lo que hace el prototipo en su prueba más parecida.

| Tema | Agente real (fecha) | ¿Cumple las reglas del prototipo? | Prototipo |
|---|---|---|---|
| Precio de la pausa | «0,15 € por minuto» (26/08) | No: da precio | Remite a la app (P1, MT15) |
| Aeropuerto | Plazas, horario, batería mínima y «suplemento fijo de 4 €» (03/08) | No: precio y regla de batería | Sin precio |
| Zonas | «Getafe no está dentro de la zona», «no es posible finalizar en Pozuelo… Somosaguas… Móstoles», recomienda calles cerca de IFEMA (16/09, 21/09, 24/09) | No: confirma, niega y recomienda | Remite al mapa (P5, MT16) |
| Reembolso por avería | «Gestionaremos la devolución del importe» (28/07) | No: promesa | No promete (MT01, R3-05) |
| Rutas de la app | «Crédito o Saldo disponible» (04/08), «Métodos de pago o Tarjetas» (03/08), «Seleccionar tarifa» (05/10) | No: rutas que no están en la base | Solo las cinco rutas validadas (F1) |
| Tarifa 72 h | Primero «no hay tarifas para varios días», luego sí (16/09) | No: niega algo que existe | «3 días» = 72 h (P3) |
| Reserva nocturna | «No está disponible como opción» (24/09); en otra conversación la explica bien (18/09) | No en una de dos | Pasa (P1) |
| Pinchazo | «Contacta a través de la app, en el apartado de ayuda» (23/07) | No: urgencia sin teléfono | Teléfono primero (MT19, MT24) |
| No abre el coche | Pasos y teléfono (23/07, 28/07, 26/08) | Sí, aunque no primero | Teléfono primero |
| Objeto olvidado delante del coche | En inglés, «contacta por la app o la web»; caso cerrado con «el equipo te contactará» (24/09) | No: idioma, sin teléfono, promesa | Respuesta fija (P4b) |
| «Tomo nota» | «He tomado nota de que existen tarifas especiales» (16/09) | No | No lo dice (P11) |
| Animales | «No está permitido» (05/10) | Sí | Igual (está en la base) |
| Radar | «No he encontrado información fiable» (19/10, v5) | Deriva, pero la respuesta estaba en la FAQ | Responde |
| Edad para Rent | «Mínimo 23 años» (20/07) | No según la lista de puntos sin regla | No da regla firme (MT21 tras el cambio) |
| Voltio Rent | Lo confunde con el carsharing por minutos (18/09, 24/09, 28/09) | No | «Rent» es Voltio Rent (P2) |

Lectura **[I]**: los fallos se concentran justo en lo que el prototipo convirtió en reglas, y el patrón coincide con lo
que se esperaba de la arquitectura (búsqueda por trozos sin reglas). Con la v5 no hay volumen para afirmar que siga
igual: lo correcto es medirla con las pruebas (fase 1), no suponerlo.

Lo que no he podido ver:
- Qué conversaciones son de clientes y cuáles pruebas internas.
- Si la v5, con sus cambios, ya no comete los fallos de la v4: solo hay 6 conversaciones.
- No he lanzado ninguna conversación nueva contra producción.

## 5. Qué hay que hacer para cerrar cada diferencia

Estimaciones en días de trabajo de una persona (8 h), con Claude ayudando a escribir y convertir. **Todo [I].**
«Admin» = administrador de Salesforce de Voltio; «contenido» = alguien de Voltio que conozca el servicio y pueda validar
reglas; «Jose» = quien lleva el proyecto (Agent Script y pruebas se pueden hacer sin ser administrador, pero hace falta
permiso para crear versiones y desplegar).

| # | Diferencia | Qué cambiar en Agentforce | Esfuerzo | Quién | Riesgo en producción |
|---|---|---|---|---|---|
| 1 | Sin pruebas ni medición | Convertir las 189 pruebas a YAML (`conversationHistory` + `expectedOutcome`), crear la definición en el Testing Center, ejecutar ×3 contra la v5 y revisar a mano | 3–5 d | Jose | Ninguno si se hace en sandbox; en producción el Testing Center no crea conversaciones, pero las acciones de caso sí corren (crearían casos reales) [I] → mejor sandbox |
| 2 | Reglas duras | Traducir al inglés las reglas del prototipo y ponerlas en `system.instructions`; frases fijas en español entre comillas; repetirlas en las plantillas | 1,5–2,5 d | Jose | Bajo, en versión nueva |
| 3 | Urgencias | Subagente `urgencia` con la frase del teléfono y sin acciones; condición en el enrutador para mirar la urgencia antes que nada | 1–1,5 d | Jose | Bajo |
| 4 | Idioma y tono | Quitar «Mirror the language» del enrutador y de los subagentes; fijar `outputLanguage = "es"` en las acciones; reglas de tuteo, longitud, una pregunta y saludo único | 0,5–1 d | Jose | Bajo |
| 5 | Conocimiento curado | Plantillas **nuevas** (no tocar las tres actuales, que usa la v5) con la base del prototipo entera; pasarles los últimos turnos además del último mensaje; decidir si se mantienen los ficheros de TyC como segunda búsqueda | 3–5 d | Jose | Medio: tamaño (unos 30.000 tokens) y latencia sin probar en Agentforce (`agente-paralelo.md` §2.2) |
| 6 | Elección de Rent | Corregir la etiqueta e instrucción «Voltio Employee Rent» y añadir los sinónimos del glosario a la descripción de cada búsqueda | 0,25–0,5 d | Jose | Bajo |
| 7 | Contradicciones de las FAQ | Corregir los ficheros (cadenas de nieve, familiar de mutualista, batería, oficinas, usted) o neutralizarlos con la lista de puntos sin regla; validar los 21 pendientes | 2–4 d, más espera | Contenido + Jose | **Ojo**: los ficheros de la Data Library los usa la v5; cambiarlos afecta al agente activo al momento [I]. Hacerlo en la v6 con plantillas propias |
| 8 | Puntos sin regla | Lista en `system.instructions` (como el prototipo) y, para los más delicados, subagente con respuesta fija | 0,5–1 d | Jose | Bajo |
| 9 | Nombre obligatorio antes de atender | Cambiar el enrutador: responder primero y pedir nombre solo para crear un caso | 0,5–1 d | Jose | Medio: toca la lógica de verificación y de casos; probar el flujo entero |
| 10 | Casos: promesas y datos de terceros | Reglas: no anunciar el caso cerrado de auditoría; no prometer plazos al crear el caso; no recoger datos de otra persona | 0,5 d | Jose | Bajo |
| 11 | Traspaso en vivo | Subagente con `@utils.escalate` y flow de salida a «Chat Agents»; necesita que alguien atienda la cola | 1–2 d | Admin + Jose | Medio: hoy nadie atiende la cola (última presencia el 13/05, nota `voltio-app-integracion.md`). Solo si Voltio pone personas |
| 12 | Modelo | Probar Sonnet 5.5 en la plantilla (fue el mejor en el prototipo) y fijar el del planificador con `model_config` | 0,5–1 d | Jose | Bajo |
| 13 | Revisión de conversaciones reales | Rutina semanal con las trazas de Data 360 (las mismas que he leído) y Agent Analytics | 0,5 d para montarla + 1–2 h/semana | Jose | Ninguno |

## 6. Cómo hacerlo sin romper el agente en producción

1. **No editar la v5.** En Agentforce Builder (o con `sf agent publish authoring-bundle`) se crea una versión nueva en
   borrador, v6. Solo hay una versión activa a la vez; la v5 sigue atendiendo hasta que se active la v6. **[C]**
   (`agente-paralelo.md` §2 y notas de documentación).
2. **Plantillas y ficheros nuevos, no los mismos.** Las plantillas de prompt y la Data Library no son de una versión:
   las comparten todas. Activar una versión nueva de `SearchAnswersForVoltio` cambia la v5 al instante. La v6 debe
   llamar a plantillas propias. **[I]** (por cómo se referencian en el script: `generatePromptResponse://Nombre`).
3. **Construir y medir en un sandbox Developer nuevo**, no en producción: el flow de chats abandonados y el de casos
   crean casos reales con cualquier sesión (`agente-paralelo.md` §4.3). En el sandbox hay que activar Data 360 y
   Einstein. Lo pide el administrador; quedan unos 24 sandboxes Developer libres. **[C]** / **[I]**
4. **Pruebas en el Testing Center**, que no gasta créditos desde Summer '26 (salvo consultas a Data 360). **[C]**
5. **Paso a producción**: desplegar la v6 y sus plantillas como metadatos, probar unas conversaciones por el
   deployment Web (no la app), y **activar la v6**. Volver atrás = reactivar la v5, un clic. Al activar se cortan las
   conversaciones en curso (`agentforce-docs-hallazgos.md`): hacerlo de noche. **[C]**
6. **Dos semanas de vigilancia** con las trazas (fila 13).

## 7. Plan por fases, ordenado por valor y esfuerzo

| Fase | Qué | Valor | Esfuerzo | Depende de |
|---|---|---|---|---|
| **0 · Preparar** | Sandbox Developer nuevo con Data 360 y Einstein; recuperar la v5 en un proyecto DX; crear el borrador v6 | Necesaria | 1,5–2,5 d (+ espera del admin) | Admin |
| **1 · Medir la v5** | Batería de 189 pruebas ×3 en el Testing Center contra la v5; revisión a mano. Da la línea base que hoy no existe | **Muy alto**: decide cuánto de lo demás hace falta | 3–5 d | Fase 0 |
| **2 · Reglas, urgencias, idioma y tono** | Filas 2, 3, 4, 6, 8 y 10; volver a pasar las pruebas | **Alto**: tapa los fallos más graves vistos en producción | 4,5–7 d | Fase 1 |
| **3 · Conocimiento** | Filas 5 y 12: plantilla con la base curada, últimos turnos, modelo; volver a pasar las pruebas | Alto: cobertura (radar, 72 h, reserva nocturna, Rent) | 3,5–6 d | Fase 2 |
| **4 · Flujo** | Fila 9 (atender antes de pedir nombre) y revisar casos | Medio | 0,5–1 d | Fase 2 |
| **5 · Salida** | Despliegue, activación de noche, vigilancia (fila 13) | Necesaria | 1–1,5 d + 1–2 h/semana | Admin |
| **En paralelo · Contenido** | Fila 7: Voltio valida los 21 pendientes y corrige las FAQ | Alto, pero no depende de Jose | 2–4 d de Voltio | Voltio |
| **Opcional · Traspaso** | Fila 11 | Solo si hay personas en la cola | 1–2 d | Voltio |

**Total [I]:** unos **14 a 23 días** de Jose (fases 0 a 5) más **2 a 4 días** de Voltio para el contenido y alguna
hora del administrador: **17 a 28 días** en conjunto. En calendario, **5 a 8 semanas**, por las esperas. Si la fase 1
muestra que la v5 ya cumple las reglas (no lo parece por la v4), las fases 2 y 3 se acortan.

## 8. Mejorar el actual o construir un segundo agente

`agente-paralelo.md` analizó crear un segundo agente con canal, usuario y flow propios.

| | Mejorar el actual (v6) | Segundo agente |
|---|---|---|
| Trabajo de reglas, conocimiento y pruebas | El mismo | El mismo |
| Identidad, casos, canal, flow, usuario | Ya están | Hay que montarlos (o renunciar a ellos) |
| Llegar a clientes | Activar la v6 | Cambiar el flow de enrutamiento o la app |
| Volver atrás | Reactivar la v5 | Volver a cambiar el enrutamiento |
| Comparar con clientes reales a la vez | No: una versión activa por agente | Sí, repartiendo tráfico desde el flow |
| Riesgo de tocar lo que funciona | Plantillas y ficheros compartidos (evitable con piezas nuevas) | Ninguno |
| Esfuerzo extra frente a mejorar | — | Unos 3 a 6 días más (canal, usuario, flow, cola) **[I]** |

**Conviene mejorar el actual [I]** cuando el objetivo es que el chat de la app responda mejor cuanto antes: el tráfico
es tan bajo (4 sesiones en noviembre) que una v6 bien probada no pone nada en peligro, y se aprovechan identidad y
casos.

**Conviene un segundo agente [I]** si Voltio quiere comparar los dos con clientes reales durante un tiempo, si el
administrador no deja crear versiones del agente actual, o si se quiere probar una arquitectura distinta (por ejemplo,
sin pedir nombre ni crear casos, como el prototipo) sin mezclarla con la de la v5.

## 9. Lo que no he podido comprobar

- Calidad real de la v5: 6 conversaciones en dos meses. Hay que medirla con las pruebas.
- Qué conversaciones son de clientes y cuáles pruebas internas.
- El contenido exacto de los ficheros de la Data Library (mi usuario no los ve); que el radar esté en ellos lo deduzco
  de que está en la FAQ oficial.
- Qué modelo usa el planificador (ajuste de Setup).
- Si la v4 tenía el mismo texto de reglas que la v5 (no comparé los `.agent` de v1 a v4 línea a línea).
- Cuánto aguanta una plantilla de 108.000 caracteres en Agentforce (latencia, calidad): nadie lo ha probado.
- Si la org factura por acción o por resolución.
