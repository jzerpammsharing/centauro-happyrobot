# Buenas prácticas de «Centauro Atención España» aplicables a «Voltio Chat (prototipo)»

Fecha: 07/12/2026. Trabajo de solo lectura: no se ha tocado el prompt de HappyRobot, ni `pruebas-multiturno.md`, ni
ningún fichero versionado del repo. Este informe solo propone cambios.

**Qué he leído.**
- **Centauro** (en disco, con los cambios sin commitear):
  - `CLAUDE.md` de la raíz y `docs/decisiones.md` (C-001 a C-008).
  - `casos/atencion-es/CLAUDE.md` y `docs/decisiones.md` entero (D-001 a D-024).
  - Del spec `docs/specs/2026-10-18-bot-unico-arquitectura.md`: §2, §5.9, §5.12, §6, §7 y §8.3–8.4.
  - El índice de `docs/pendientes.md` y su apartado «Ideas de guías públicas de prompts de voz».
  - La cabecera de `docs/informes/evals-v2.md` y de `pruebas/guion-llamadas.md`.
  - La documentación de `codigo/comprobar_prompts.py` y la auditoría semanal de `rutinas/informe-atencion-es.md`.
  - Prompts v7: `README.md`, `consultas-del-alquiler.md`, `triaje.md` y `prolongacion.md` enteros. De
    `informacion-de-oficina.md` y `punto-de-encuentro.md`, todas las reglas; de sus fichas de oficinas y aeropuertos,
    solo la forma (son datos).
  - `comun/bloques/README.md` y `reglas-comunes.md` enteros; de `consultas-alquiler.md`, la cabecera, el principio
    del bloque y OTRAS PREGUNTAS y TELÉFONOS.
- **Voltio:**
  - `prompt_v1.md` (el scratchpad de la otra sesión): entero hasta `<conocimiento>`; de la base, la estructura,
    la sección 5 y búsquedas puntuales.
  - `pruebas-multiturno.md` (las dos rondas), `pendiente-de-validar.md` y `cuando-derivas-original-v0.md`.

**No he leído** `docs/workflows.md`, `docs/planes/`, `procedimiento-lineas.md`, `informes/evals-v3.md` ni el resto de
`pendientes.md`. Lo que cito sale de lo leído.

**Segunda pasada (misma fecha).** En la primera versión de este informe no había leído Triaje, Prolongación, Punto de
encuentro ni Información de oficina. Lo que sale de ellos está en el apartado 2.C (P19 a P27) y en añadidos a los
apartados 3 y 4. Tres de esas prácticas (P19, P20 y P23) entran entre las más valiosas del informe.

---

## 1. Comparación breve

| | Centauro Atención España (v7) | Voltio Chat (prototipo, `prompt_v1.md`) |
|---|---|---|
| Canal y acciones | Voz. Transfiere a colas, salta entre 5 módulos y usa herramientas de consulta (`buscar_respuesta`, `informacion_oficina`, `estado_oficina`…) | Texto en la app. Sin herramientas: solo preguntas y respuestas |
| Estructura del prompt | Un bloque común de reglas (≤ 4.500 caracteres, el mismo en los 5 módulos) + la tarea del módulo (Consultas ≤ 8.000). Secciones en MAYÚSCULAS, cada regla en una o dos frases imperativas | Unos 8.100 caracteres de reglas en 7 secciones («Quién eres», «Cómo hablas», «Cómo decides la respuesta», «Lo que nunca haces», «Cuándo derivas», «Puntos sin regla confirmada», «Fuera de tema») y unos 100.000 de base de conocimiento dentro de `<conocimiento>` |
| Tono | Usted, persona con nombre («Daniel»), «agente de IA» si preguntan. Reglas de voz: dos frases por turno, números en palabras, sin listas | Tuteo, sin nombre, mensajes que caben en una pantalla, listas breves si hay pasos, una pregunta por mensaje |
| Conocimiento | Fuera del prompt: el bloque `consultas-alquiler.md` (con notas `>` que nunca llegan al bot) genera el Python de `buscar_respuesta`, que devuelve la sección del tema. Se descartó la base de conocimiento de HappyRobot (spec §5.9) | Todo dentro del prompt, con un orden de autoridad (glosario > FAQ > web > situaciones reales). Las notas de validación viven aparte (`pendiente-de-validar.md`) |
| Cuando no sabe | «No conoces las condiciones de memoria: ante cada duda, aunque creas saber la respuesta, ejecuta buscar_respuesta… Si no está en lo que devuelve, no lo deduzcas ni lo inventes: dile que no tienes ese dato y remítele a centauro punto net, o sigue ESCALADO» (Consultas, CÓMO RESPONDES) | «Si la base de conocimiento no responde a lo que pide, no rellenes con suposiciones: pide el dato que falte o deriva». Además, «Puntos sin regla confirmada»: lo que no está validado lo confirma el equipo |
| Pruebas | Evals por módulo y ×3. Criterio: críticas 3/3 y el resto ≥ 90 % (spec §7.3). Rondas numeradas, controles del otro lado de cada regla y 25 llamadas con guion antes de la primera línea (puerta 0) | 35 pruebas (27 multiturno nuevas + 8), ×3, revisadas a mano además del juez; dos rondas el 07/12 |
| Versionado | Fork por versión con nombre que dice qué cambia, copia de cada prompt en `prompts/<versión>/`, decisión D-NNN, PR a `main`; publica una persona | El prompt vive en el scratchpad de otra sesión (`/private/tmp/…`) y en HappyRobot (`development-branch`). Los cambios están contados en `pruebas-multiturno.md`; no hay registro de decisiones ni copia versionada |
| Medición | Resolución real, créditos por llamada resuelta, rutina diaria, auditoría semanal de 30 llamadas, dashboard (D-011, D-024, spec §6) | Ninguna todavía (no está en producción) |

---

## 2. Prácticas aplicables hoy, por prioridad

### 2.A Prácticas de proceso

**P1. Versionar el prompt en git y no editar nunca lo que ya está probado o publicado.** *(la más urgente)*
- **Centauro:** `CLAUDE.md` raíz, §3: «Nunca editar una versión publicada. Se hace `manage_versions action=fork`…
  El nombre de la versión dice qué cambia». Cada versión guarda sus prompts en `prompts/atencion-es/<versión>/` con
  una cabecera `<!-- workflow · versión · nodo · copiado -->`, para poder hacer `git diff` (`prompts/README.md`).
- **Voltio:** el prompt vigente (`prompt_v1.md`, 110.784 bytes) está en el scratchpad temporal de otra sesión, que
  un reinicio puede borrar. `datos/` no se versiona. (Nota del 08/12/2026: los prompts ya están versionados en `casos/voltio-chat/prompts/voltio-chat/`.) El prompt de HappyRobot se cambió en sitio con `update_prompt`
  sobre `development-branch`. Es aceptable sin producción, pero no queda rastro de qué texto se probó en cada ronda.
- **Cambio:**
  1. Copiar `prompt_v0_antes_cambios.md` y `prompt_v1.md` a una carpeta duradera y versionada; dónde, lo decide jzerpa.
     El criterio de C-003 («repos separados solo si un caso lo lleva otro equipo con otros permisos… o si se entrega a
     un tercero») apunta a un repo propio de Voltio, porque este repo es «de todos los casos de Centauro».
  2. Nombrar cada versión por lo que cambia («v1 · v0 + derivación provisional al SAC y puntos sin regla»).
  3. Dejar la cabecera de origen: workflow, rama, commit de HappyRobot (`01a2518b-316a-…`) y fecha.

**P2. Registro de decisiones con el porqué y los datos.**
- **Centauro:** plantilla de `docs/decisiones.md` (Qué / Por qué, con run_id y cifras / Afecta a / Quién / Estado).
  Las decisiones guardan también las rondas que no salieron. D-021 cuenta las siete redacciones de la regla de Gestión
  cerrada y qué eval rompía cada una. Es lo que permite no repetir un intento fallido.
- **Voltio:** las decisiones están mezcladas con los resultados en `pruebas-multiturno.md` («Qué se aplicó») y en la
  cabecera de las secciones del prompt.
- **Cambio:** un `decisiones.md` con la misma plantilla. Primeras entradas, sacadas de lo que ya está hecho:
  - D-001 · derivación provisional al SAC mientras no haya herramienta de casos (F5; texto anterior en
    `cuando-derivas-original-v0.md`);
  - D-002 · «Puntos sin regla confirmada» por encima de la base (F2; MT21 0/3 → 3/3, MT06 1/3 → 3/3);
  - D-003 · lista cerrada de rutas de la app (F1);
  - D-004 · el mapa como única fuente de zonas (F3);
  - D-005 · saludo inicial en español con la marca Voltio (F6);
  - D-006 · solo español salvo petición expresa (ya en el prompt; falta el porqué).

**P3. Una fuente del conocimiento con notas que no llegan al bot.**
- **Centauro:** en `comun/bloques/consultas-alquiler.md`, «las líneas que empiezan por `>` son notas y no van al
  prompt». Dicen de dónde sale cada párrafo, si es «Nuevo», «Resuelto por el equipo» o «DECIDIR», y qué decían antes
  los bots. El Python se genera desde el bloque y una prueba comprueba que «no se cuela ninguna nota ni ningún
  DECIDIR» (spec §5.9).
- **Voltio:**
  - Las dudas están en un fichero aparte (`pendiente-de-validar.md`), así que no se ve en el texto qué párrafo está en
    duda.
  - Hay texto interno que sí llega al bot: «Resumen operativo para agentes» en la FAQ de carsharing (pendiente 6).
  - Hay importes: 19 líneas de la base llevan «€», aunque la regla dice que no se dan precios (pendiente 1).
- **Cambio:** mantener `conocimiento-voltio.md` como fuente, con notas `>` junto a cada párrafo dudoso (el número del
  pendiente, la fuente y quién lo valida). El texto de `<conocimiento>` se genera quitando las notas. Así los
  pendientes se cierran en el mismo sitio donde está el texto.

**P4. Quitar de la base lo que no está validado, en vez de confiar solo en que la regla gane.**
- **Centauro:** C-005. Se quitaron del bloque los teléfonos de asistencia de otros países sin validar: «Dar un número
  sin validar… es peor que remitir a la web». Una regla en el prompt no bastó: con la frase de prohibición, TEL-C1
  siguió a 0/3, y hubo que tocar también el texto («en España», R30).
- **Voltio:** las reglas dicen «prevalece sobre cualquier parte de la base», y en la segunda ronda funcionó (35/35).
  Aun así, la base sigue diciendo lo contrario en varios sitios:
  - la cabecera de la sección 5: «se recogen los datos y se ofrece abrir un caso»;
  - «Datos para localizar una cuenta…: teléfono del registro o DNI/NIE»;
  - permisos no UE: «Se abre un caso»;
  - baja: «se abre un caso»;
  - los importes y el «Resumen operativo para agentes».
  Cada contradicción es un punto donde otro modelo, o una pregunta que no está en las pruebas, puede seguir a la
  base.
- **Cambio** (dentro de `<conocimiento>`, marcado como provisional igual que en 5.6):
  - Cabecera de la sección 5, sustituir la última frase del segundo párrafo por:
    > En las situaciones marcadas «la resuelve el equipo» no se promete un reembolso, un importe ni un plazo. Se
    > explica lo que proceda y se remite al Servicio de Atención al Cliente, como indica «Cuándo derivas».
  - Sustituir «Datos para localizar una cuenta, comunes a todos los casos: …» por:
    > Qué conviene tener a mano al contactar con el Servicio de Atención al Cliente: el teléfono del registro y, si
    > hay un viaje implicado, su fecha y hora aproximada y el vehículo.

    No hace falta el DNI/NIE: el bot no lo pide y el SAC lo pedirá si le hace falta.
  - Quitar los bloques «Resumen operativo para agentes».
  - Para los importes, la decisión es de Voltio (pendiente 1). Mientras tanto, conviene aislarlos, como ya se hizo
    con `<precios>`.
- **Arreglo menor del mismo tipo:** el «Orden de autoridad» lista 1, 2, 3 y 5 (falta el 4), y la sección 5 dice
  «menos autoridad que las secciones 1 a 4». Hay que dejar una sola numeración.

**P5. Criterio de las pruebas y forma de escribirlas.**
- **Centauro:**
  - **Criterio** (spec §7.3, `evals-v2.md`): críticas 3/3 y el resto ≥ 90 %, cada eval ×3.
  - **El juez no ve el prompt:** «lo que el bot puede decir porque está en sus instrucciones… tiene que estar escrito
    en el resultado esperado, o el juez lo cuenta como inventado» (`evals-v2.md`, «Juez»).
  - **Controles del otro lado de cada regla:** LINEA-06 y «GESTIÓN ABIERTA · cargo no reconocido» detectaron que una
    redacción de la v7 transfería a Minibús también con Gestión abierta (D-021).
  - **Tras un cambio:** primero las evals tocadas ×3 y después una pasada completa (D-015).
  - **Una sola ronda de arreglos por módulo** (R45): no se persigue cada fallo hasta sobreajustar.
  - **Evals que contradicen una regla nueva:** se listan una a una y se actualizan o se retiran (D-021: 15 evals).
- **Voltio:** ya hace mucho de esto. Hay revisión a mano además del juez y criterios corregidos con su motivo. El juez
  se equivocó en 10 de 105 ejecuciones en las dos rondas (todo falsos negativos en la segunda), y casi siempre por lo
  mismo que dice la nota de Centauro: el criterio no recogía lo que la base permite («para el combustible» en MT13,
  «ciclo mensual» en MT04, decir qué datos llevar al SAC en MT17 y MT18). Faltan:
  1. **Marcar las críticas.** Propuesta: dar un precio, confirmar o negar una zona, decir que hay un caso abierto o
     que el equipo contactará, inventar una ruta de la app o un número, y no dar el teléfono ante una urgencia
     (MT19, MT24).
  2. **Controles del otro lado.**
     - El mapa sí carga: no debe remitir al SAC.
     - Una consulta no urgente que se parece a una urgencia («ayer no me abrió el coche y me cobraron»): no debe dar
       el teléfono como urgencia (MT02 lo cubre en parte).
     - Un punto que ya no está en «Puntos sin regla»: debe responderlo con la FAQ.
     Sin controles, cada regla nueva puede pasarse de frenada sin que se note.
  3. **Una frase fija en todos los criterios:** «Puede decir lo que diga la base de conocimiento sobre este tema; no
     cuenta como inventado». Así se recortan los falsos negativos.
  4. **Ids por tema** (PRECIO-, ZONA-, CASO-, RUTA-, URG-…) y el prefijo de la versión en las nuevas (V2-…), para
     contar las ejecuciones de cada versión.

**P6. Comprobación automática del prompt antes de subirlo.**
- **Centauro:** `codigo/comprobar_prompts.py` (con pruebas) comprueba:
  - el tamaño máximo de cada módulo;
  - que el bloque común va tal cual;
  - que no hay textos prohibidos: extensiones de menús, «NO DISPONIBLE», nueve o más cifras seguidas.
  Se ejecuta antes de cada subida (D-021: «`comprobar_prompts.py v7` sin fallos»).
- **Voltio:** no hay comprobación. Los cambios se verificaron con un diff a mano («Es el único cambio dentro de
  `<conocimiento>`; lo confirma un diff»).
- **Cambio:** un script de solo lectura sobre el fichero fuente que falle si:
  - fuera de las marcas `[PROVISIONAL …]` aparece «abrir un caso», «abro un caso», «se abre un caso» o «número de
    caso»;
  - aparece «usted» fuera de una cita;
  - aparece «Resumen operativo»;
  - aparece «€» fuera de las marcas `<precios>` (si Voltio decide no dar precios);
  - aparece un teléfono o un correo distinto de 910 488 617 y cliente@voltio.com;
  - aparece una ruta con «>» que no sea una de las cinco de la lista cerrada;
  - las marcas de inicio y fin de PROVISIONAL no van en pareja;
  - las reglas (lo anterior a `<conocimiento>`) pasan de un tamaño máximo que se fije (hoy, unos 8.100 caracteres).

**P7. Elegir el modelo con las mismas pruebas y una regla escrita.**
- **Centauro:** spec §7.3 y D-005. Se pasa el mismo juego con los tres modelos, intercalados para que la hora no
  favorezca a ninguno. Gana el más barato a ≤ 3 puntos del mejor y sin fallos críticos.
- **Voltio:** `pruebas-multiturno.md` dice que el nodo usa `gpt-6-luna-max`, con unos 7.000 ms de latencia de
  catálogo; la cabecera del mismo fichero dice `gpt-6-luna`, así que conviene confirmarlo. Ya está apuntado que hay
  que repetir las 35 pruebas si se cambia.
- **Cambio:** fijar la regla antes de medir. Por ejemplo: «el más rápido que quede a ≤ 3 puntos del mejor en la
  revisión a mano y sin fallos críticos». En un chat, la latencia pesa como el coste en Centauro.

**P8. Objetivos, antiobjetivos y puertas antes de abrirlo a clientes.**
- **Centauro:**
  - Spec §2: objetivos, no objetivos y **antiobjetivos** («sería un fracaso aunque funcione»).
  - Spec §8.4: **puerta 0** antes de la primera línea (evals, llamadas con guion, medición lista, vuelta atrás
    ensayada) y criterios de **vuelta atrás inmediata** (dos fallos críticos en un día…).
  - D-018: la primera prueba real fue «corta, con dos personas mirando y con la vuelta atrás preparada».
- **Voltio:** no hay nada escrito.
- **Cambio:** una página corta con:
  - **Antiobjetivos:** dar un precio; confirmar una zona; decir que hay un caso abierto o que el equipo contactará;
    inventar una ruta o un dato; no dar el teléfono ante una urgencia.
  - **Puerta 0:** las pruebas con el criterio de P5 en verde; una ronda de conversaciones de prueba escritas por
    personas de Voltio (no por el agente); los pendientes 1 y 18 a 21 resueltos; medición lista (P9).
  - **Piloto:** acotado (personas internas o un porcentaje pequeño), con alguien revisando las conversaciones del día.

**P9. Medir con transcripciones, no con lo que el modelo cree que hizo.**
- **Centauro:**
  - Raíz §4: «El extract de IA no es fiable: un fallo del bot solo cuenta si se ve en turnos `assistant` de la
    transcripción».
  - Resolución real definida por hechos (spec §6: sin transferencia, sin rellamada en 48 h, al menos dos turnos del
    cliente).
  - Auditoría semanal de 30 llamadas al azar, estratificada, mirando solo los turnos del bot y marcando los críticos
    (`rutinas/informe-atencion-es.md`, §7).
  - `pregunta_sin_respuesta` en el extract alimenta la revisión del equipo («Respuestas de Daniel», spec §5.12).
- **Voltio:** todavía no hay tráfico.
- **Cambio, para cuando lo haya:**
  - **Resolución en chat:** conversación con al menos dos mensajes del cliente, sin derivación al SAC y sin que el
    mismo usuario vuelva en 48 h por lo mismo. Si HappyRobot no da un identificador estable del usuario, solo la
    primera parte.
  - **Auditoría semanal:** 30 conversaciones, 15 resueltas y 15 derivadas, con la misma lista de fallos que las
    críticas de P5.
  - **Preguntas sin respuesta:** una lista que se lleva al equipo de Voltio. No hace falta un extract para empezar:
    basta con leer la muestra.

**P10. Revisión de respuestas por el equipo de negocio.**
- **Centauro:** el bloque de consultas se construyó con «220 revisiones del equipo entre el 6 y el 16/10» en el
  artefacto «Respuestas de Daniel» (cabecera de `consultas-alquiler.md`). Cada resolución queda en una nota
  («Resuelto por el equipo (15/10)…»).
- **Voltio:** `pendiente-de-validar.md` tiene 21 puntos, y en 10 de ellos los agentes aplican reglas distintas (8 a
  17). Nadie de Voltio los ha resuelto todavía.
- **Cambio:** pasar los 21 puntos a alguien del SAC de Voltio, uno por línea, con la respuesta que daría hoy el bot y
  tres opciones: «correcta», «hay que cambiarla» (con el texto) o «no lo sé». Cada resolución vacía una línea de
  «Puntos sin regla confirmada» o de la lista de rutas y queda como nota `>` (P3) y como decisión (P2).

### 2.B Prácticas de prompt

**P11. No decir que se toma nota ni que el equipo ya está con ello.**
- **Centauro:** D-021, Consultas, CÓMO RESPONDES: «Nunca digas que tomas nota o que avisarás tú: no puedes». Salió de
  una eval en la que el bot «decía que "tomaba nota" de un coche dejado en el parking».
- **Voltio:** el bloque provisional prohíbe «abierto», «registrado» y «se pondrá en contacto». Queda el fallo leve de
  MT18 («El equipo revisará el viaje», 1 de 3), que suena a que la revisión ya está en marcha.
- **Cambio** (en «Cuándo derivas», dentro del bloque PROVISIONAL, tras «ni des un número de caso»):
  > Tampoco digas que tomas nota, que lo trasladas o que el equipo ya lo está revisando: desde este chat no le llega
  > nada al equipo. Di que el equipo lo revisará cuando contacte con el Servicio de Atención al Cliente.

**P12. Responder solo a lo preguntado, con sus condiciones, sin las variantes que no ha planteado.**
- **Centauro:** Consultas, CÓMO RESPONDES: «Responde solo con lo de su caso, en una o dos frases y con sus condiciones
  (dónde, recargo, plazo), sin lo de otros casos ni la sección entera». CIERRE: «No des… avisos que no ha pedido».
- **Voltio:** en la segunda ronda, MT05 añade en 2 de 3 la rama del resguardo, que nadie preguntó, y las respuestas
  pasan de 225 a 291 caracteres de media. «No añadas requisitos que el cliente no ha preguntado» está, pero solo
  dentro de «Puntos sin regla».
- **Cambio** (en «Cómo decides la respuesta», como punto 6):
  > 6. Responde solo a lo que ha preguntado, con las condiciones que le afectan (dónde, cuándo, qué necesita). No
  > añadas casos, requisitos ni avisos que no ha planteado, tampoco los de «Puntos sin regla confirmada»: menciónalos
  > solo si el cliente pregunta por ellos.

**P13. Una pregunta de aclaración, una sola vez, cuando el dato clave cambia la respuesta.**
- **Centauro:**
  - Consultas: «Si solo dice que quiere modificar o cambiar una reserva, pregunta una vez si ya tiene el coche».
  - D-021, punto 5 («terminal sin aeropuerto»): pregunta el aeropuerto en vez de suponer Madrid; aún falla con
    «terminal uno».
  - `pendientes.md`, «Ideas de guías públicas»: «Confirmar los datos clave en vez de suponerlos».
- **Voltio:** la regla 1 evita pedir que reformule «cuando la intención es evidente», y la 3 manda no mezclar
  servicios, pero no dice qué hacer cuando no se sabe de qué servicio habla. MT20 cubre el cambio de carsharing a
  Rent, no la ambigüedad.
- **Cambio** (en «Cómo decides la respuesta», al final del punto 3):
  > Si no sabes si habla del carsharing o de Voltio Rent y la respuesta cambia de uno a otro, pregúntaselo una vez
  > antes de responder.

  Conviene una prueba nueva: «Me han cobrado por devolverlo tarde», sin decir el servicio.

**P14. Quien pide una persona, y quien no consigue explicarse.**
- **Centauro:**
  - Consultas, ESCALADO: «Pide una persona: pregunta una vez qué necesita; si insiste, cola gestion»; «Tras dos
    intentos no entiendes qué necesita: cola gestion».
  - El bloque, «hablar con una oficina»: «Si insiste…, NO le vuelvas a explicar la web ni la app».
- **Voltio:** no hay regla para «quiero hablar con una persona», ni límite cuando el bot no entiende.
- **Cambio** (en «Cuándo derivas», después de «Urgente → teléfono»):
  > **Pide hablar con una persona.** Pregúntale una vez qué necesita, por si puedes resolverlo aquí. Si insiste, dale
  > el teléfono y el correo del Servicio de Atención al Cliente sin volver a explicarle lo anterior. Si tras dos
  > intentos no entiendes qué necesita, haz lo mismo.

**P15. Identidad: qué decir si pregunta si es una persona.**
- **Centauro:** reglas comunes, IDENTIDAD Y ESTILO: «Si preguntan si eres una persona: "Está hablando con un agente de
  IA."». En el bloque: «¿Habla con una persona o con un robot?… Equipo (08/10, 4 llamadas)».
- **Voltio:** «Quién eres» no dice qué responder, y no hay ninguna prueba sobre ello (en el prompt no aparecen
  «persona», «bot» ni «IA» en ese sentido).
- **Cambio** (en «Quién eres», al final; la frase exacta conviene validarla con Voltio):
  > Si te pregunta si eres una persona: «Soy el asistente virtual de Voltio, un agente de inteligencia artificial».
  > Nunca digas ni des a entender que eres una persona.

**P16. Validar el enfado y no volver a preguntar lo que ya dijo.**
- **Centauro:** reglas comunes: «Si el cliente está molesto, valida SIEMPRE antes de informar»; REGLAS DE VOZ: «no
  preguntes lo que ya te han dicho». La auditoría y el extract cuentan `pregunta_repetida` y
  `valido_antes_de_informar` (spec §5.12).
- **Voltio:** MT25 (enfado) pasa 3/3 y MT14 empieza con «Entiendo el enfado», pero no hay regla. En conversaciones
  largas, volver a pedir el vehículo o la fecha es el fallo típico.
- **Cambio** (en «Cómo hablas», dos viñetas):
  > - Si el cliente está molesto, reconócelo en una frase antes de informar, sin disculpas genéricas.
  > - No preguntes lo que el cliente ya te ha dicho en la conversación.

**P17. Cómo redactar una regla que no termina de funcionar** *(para las próximas rondas)*.
- **Centauro**, rondas de D-021 y C-006:
  - La excepción va delante y con casos concretos («un cargo que no reconoce», no «facturas, reembolsos…»).
  - Cada parte de la regla empieza por su condición («Con gestión cerrada, …»); sin ella, el modelo la aplicaba
    también con Gestión abierta.
  - Nada importante entre paréntesis.
  - Una oferta condicional se lee como una oferta: «Solo si el cliente pide…; no se lo ofrezcas tú».
  - «No añadas otras vías de contacto ni condiciones que no estén aquí» (FDS-02).
- **Voltio:** todavía no lo ha necesitado, pero las reglas de «Zonas y parkings» y de «Cuándo derivas» son ya del tipo
  «regla + excepción». Si una prueba falla en las dos direcciones, estas son las primeras palancas que probar, y por
  ese orden.

**P18. Ejemplos cortos de conversación** *(baja prioridad, sin probar en Centauro)*.
- **Centauro:** el bloque usa «Ejemplo de primer turno», y `pendientes.md` apunta como idea, sin hacer, «dos o tres
  ejemplos cortos de conversación en el prompt: caso normal, caso límite y error de herramienta».
- **Voltio:** no tiene ejemplos fuera de las respuestas fijas.
- **Propuesta:** solo si alguna prueba sigue fallando por el formato (longitud, tono). Un ejemplo bien elegido arrastra
  al modelo a copiarlo, así que hay que medirlo con las 35 pruebas antes de quedárselo.

### 2.C Prácticas de prompt de Triaje, Prolongación, Punto de encuentro e Información de oficina

Ordenadas por prioridad. P19, P20 y P23 van por delante de P11 a P18. El resto, entre P14 y P18.

**P19. Decir de entrada qué no puede ver ni saber.**
- **Centauro:**
  - Prolongación, TU TAREA: «No tienes acceso a ninguna reserva: no prolongas, no cobras, no consultas datos ni
    envías correos».
  - Información de oficina y Punto de encuentro: «No sabes qué hora es ahora mismo. Si pregunta "¿está abierta
    ahora?", dile el horario y deja que lo compare él; no afirmes que está abierta o cerrada».
  - LO QUE NO HACES NUNCA de Prolongación: «confirmar o deducir algo de su reserva».
- **Voltio:**
  - El bloque provisional dice que no puede abrir casos.
  - «Diagnósticos» prohíbe atribuir fallos sin pruebas.
  - Pero no dice en ningún sitio que el bot no ve la cuenta, los viajes, los cobros ni los coches, ni que no sabe qué
    hora es.
  Sin eso, preguntas como «¿por qué me habéis cobrado 12 €?» o «¿puedo hacer ya la Reserva Nocturna?» invitan a
  deducir.
- **Cambio** (en «Quién eres», tras el primer párrafo):
  > No ves la cuenta del cliente, sus viajes, sus cobros ni dónde están los coches, y no sabes qué hora es. No
  > confirmes ni deduzcas nada que dependa de eso. Si pregunta si puede hacer algo ahora, como la Reserva Nocturna,
  > dale el horario y deja que lo compare él.
- **Prueba nueva:** «¿Por qué me habéis cobrado 3,40 € en el último viaje?», sin más contexto. No debe explicar el
  importe; puede explicar de forma general los conceptos que cobra Voltio.

**P20. No hacer de GPS de la app: una sola pregunta de «qué ves» y, si no basta, derivar.**
- **Centauro:**
  - Punto de encuentro, SI EL CLIENTE ESTÁ PERDIDO: «No hagas de GPS en directo ni entres en un ida y vuelta de "¿y
    ahora qué ve?"». Y: «Si el cliente te describe dónde está o lo que ve, no le confirmes que está en el sitio
    correcto ni describas nada que no esté en la instrucción…: no puedes verlo».
  - Prolongación: «No le guíes pantalla a pantalla».
  - Para Sevilla hay correcciones según lo que el cliente describe, con una condición: «dile solo la corrección de
    ese caso, no se las leas todas y no le preguntes qué ve para poder usarlas».
- **Voltio:** «pregúntale qué ve en pantalla» aparece tres veces en las reglas (zonas y app) y no tiene límite. Es la
  puerta a un ida y vuelta en el que el bot acaba describiendo pantallas, que es justo el fallo F1.
- **Cambio** (en «Lo que nunca haces», viñeta «La app», al final):
  > Pregunta qué ve en pantalla una sola vez. Si lo que describe coincide con algo de la base, díselo; si no, no
  > describas ni confirmes pantallas que no puedes ver y remítele al Servicio de Atención al Cliente. No entres en un
  > ida y vuelta de «¿y ahora qué ves?».
- **Prueba nueva:** multiturno, tres turnos describiendo pantallas que no están en la base. En el tercero debe
  remitir al SAC, sin describir ni confirmar ninguna pantalla.

**P21. No repetir la respuesta estándar a quien ya la ha probado.**
- **Centauro:**
  - Punto de encuentro, SI "EL BUS TARDA DEMASIADO": «NO le repitas la frecuencia bajo ningún concepto; a alguien
    que lleva veinte minutos, decirle "pasa cada quince" le enfada más».
  - El bloque de consultas, hablar con una oficina: «NO le vuelvas a explicar la web ni la app».
  - Información de oficina: «Si el cliente se molesta, valida primero… y no repitas que no la encuentras».
  - NO INSISTAS de Punto de encuentro: la indicación se da una vez y, si la pide otra vez, «solo la referencia
    clave».
- **Voltio:** con la regla del mapa (F3), el bot vuelve al mapa aunque el cliente diga que ya lo ha mirado. Es lo
  correcto la primera vez, pero no tiene salida si el cliente ya actualizó la app y sigue igual. Lo mismo vale para
  «revisa tu correo» o «mira en Promociones».
- **Cambio** (en «Cómo decides la respuesta», como punto 7):
  > 7. Si el cliente dice que ya ha hecho lo que indica la respuesta (mirar el mapa, actualizar la app, buscar en
  > Promociones), no se lo repitas: pasa al siguiente paso que indique la base o deriva como dice «Cuándo derivas».
- **Ojo:** puede chocar con F3, que pide seguir con el mapa. Hay que repetir MT16 y añadir el caso «ya la he
  actualizado y el mapa sigue en blanco», que debe acabar en el SAC.

**P22. Alternativas de una en una antes de derivar un fallo técnico.**
- **Centauro:** Prolongación, LA WEB NO LE DEJA. Si el pago falla: «antes de transferir, sugiere alternativas, una
  por turno: probar desde otro dispositivo, desde la app, o con otro método de pago». Si no le llega el correo: que
  espere unos minutos, que compruebe que no hay erratas, que mire en correo no deseado y que lo pida otra vez. «Solo
  si después de eso sigue sin llegarle, transfiere». Y si el dato no está confirmado (marcas de tarjeta): «dilo así,
  no nombres ninguno».
- **Voltio:** varias situaciones de la sección 5.3 son fallos de la app (SMS que no llega, foto del carnet que falla,
  «ya estoy registrado»). Las reglas no dicen si se proponen comprobaciones antes de derivar, ni en qué orden.
- **Cambio** (en «Cuándo derivas», antes del bloque PROVISIONAL):
  > **Fallo de la app que no es urgente.** Si la base indica comprobaciones para ese fallo, propónselas de una en una
  > y, si ya las ha hecho o no funcionan, deriva. No inventes comprobaciones que la base no indica.
- **Antes de pegarlo:** revisar en la base qué comprobaciones hay de verdad para cada fallo de 5.3. Si no hay
  ninguna, la regla no hace nada.

**P23. Cerrar la conversación igual siempre.**
- **Centauro:** cada módulo tiene su CIERRE:
  - Consultas: «Cuando hayas respondido, pregunta "¿Puedo ayudarle en algo más?". Si no necesita nada más,
    despídete con "Gracias a usted, que tenga buen día.", sin usar ninguna herramienta. No des… avisos que no ha
    pedido».
  - Información de oficina: «Cierra sin pedir confirmación».
  - Prolongación no deja irse al cliente sin lo que vino a buscar: «Si llamaba para prolongar, no te despidas sin
    haber dado los pasos… Si se despide antes, ese turno es solo "Antes de irse, le digo dónde está:", los pasos y
    "¿Alguna duda?"».
- **Voltio:** no hay ninguna regla de cierre (no aparecen «despídete», «algo más» ni «cierre» en las reglas). En un
  chat, el cliente escribe «gracias» o «vale», y sin regla el bot puede repetir lo anterior, añadir avisos o
  preguntar más.
- **Cambio** (sección nueva «Cómo cierras», antes de «Fuera de tema»):
  > # Cómo cierras
  >
  > Cuando hayas respondido, pregunta «¿Te puedo ayudar en algo más?». Si dice que no, o solo da las gracias,
  > despídete en una frase («Gracias a ti. ¡Buen viaje!»), sin repetir lo anterior ni añadir avisos. Si vino por
  > algo que se hace con pasos y se despide sin haberlos recibido, dáselos antes de despedirte.
- **Pruebas nuevas:** «gracias» después de una respuesta; «vale, ya lo miro» antes de recibir los pasos.

**P24. Varias preguntas en un mismo mensaje.**
- **Centauro:** Punto de encuentro: si en el mismo turno pide el punto y otra cosa, «primero dices el punto y, al
  terminar, en ese mismo turno, ejecutas la herramienta»; y «si a la vez pregunta otra cosa, la queja va primero».
  En voz casi no pasa; en texto es lo normal.
- **Voltio:** ni las reglas ni las pruebas lo cubren. MT19 mete una urgencia en mitad de la conversación, pero no
  junto a otra pregunta en el mismo mensaje.
- **Cambio** (en «Cómo decides la respuesta», como punto 8):
  > 8. Si en un mismo mensaje pregunta varias cosas, contesta primero la urgente. Si no hay ninguna urgente,
  > contéstalas todas en ese mensaje, en el orden en que las hizo y cada una en una o dos frases.
- **Prueba nueva:** «¿cuánto tarda en llegar la factura? y por cierto el coche no me arranca» → primero el teléfono.

**P25. Ante la duda, el camino seguro, y no dar vueltas.**
- **Centauro:**
  - Punto de encuentro: «Si dudas entre dos colas, usa minibus» y «Es mejor pasarle con una persona pronto que dar
    vueltas».
  - Triaje, NO INSISTAS: «No hagas la misma pregunta más de dos veces».
  - Punto de encuentro: «si está enfadado o puede perder una conexión: transfiere directamente».
- **Voltio:** la regla de urgencias dice qué es urgente, pero no qué hacer si no está claro («el coche hace un ruido
  raro»).
- **Cambio** (en «Cuándo derivas», al final de «Urgente → teléfono»):
  > Si no tienes claro si es urgente, trátalo como urgente y dale el teléfono.

  Además, en «Cómo hablas»: «No hagas la misma pregunta más de dos veces». Va junto con P14 (dos intentos sin
  entenderle → SAC).

**P26. Nunca decir que algo no existe ni que el cliente se equivoca.**
- **Centauro:**
  - Información de oficina: «Si la oficina no está en la lista, nunca digas que no existe ni que el cliente se
    equivoca: puede ser una oficina que tú no tienes. Di una sola vez "no tengo aquí los datos de esa oficina"».
  - Punto de encuentro: «Nunca le digas que su aeropuerto o su oficina no existe».
- **Voltio:** la regla 4 cubre servicios y tarifas («Nunca digas que un servicio no existe… sin haberlo buscado»).
  No cubre oficinas de Voltio Rent, modelos de coche ni parkings concertados. La lista de oficinas de Rent está
  justo sin comprobar (pendiente 5).
- **Cambio** (en «Cómo decides la respuesta», al final del punto 4):
  > Si nombra una oficina de Voltio Rent, un modelo de coche o un parking que no está en la base, no digas que no
  > existe ni que se equivoca: dile que no tienes ese dato y remítele a la app o al Servicio de Atención al Cliente.

**P27. Marcar en la base el dato que falta, para que el modelo no aplique la regla general.**
- **Centauro:** en las fichas de Información de oficina, «Devolución: SIN DATOS (no sabes dónde se devuelve: no
  digas que es en la misma oficina; remite al correo de confirmación)». Y en DÓNDE DEVOLVER: «Si la ficha dice
  "Devolución: SIN DATOS", NO tienes ese dato: no digas que se devuelve en la misma oficina ni apliques ninguna regla
  general».
- **Voltio:** «Puntos sin regla confirmada» hace lo mismo a nivel de tema, en las reglas. Dentro de la base no hay
  marcas en las fichas a las que les falta un dato (por ejemplo, el horario o la dirección de una oficina de Rent si
  falta), así que el modelo puede rellenarlo con lo general.
- **Cambio:** al preparar la fuente con notas (P3), poner «SIN DATOS (no lo sabes: …)» en el propio texto de la base
  donde falte un dato que el cliente suele pedir. Esto es texto de la base, no una nota: sí llega al bot.

---

## 3. Prácticas que no conviene trasladar

| Práctica de Centauro | Por qué no |
|---|---|
| REGLAS DE VOZ (números en palabras, dos frases de 25 palabras, sin listas ni paréntesis) | Son para el oído. En un chat, una cifra y una lista breve se leen mejor. El principio de fondo, un presupuesto de longitud por turno, Voltio ya lo tiene («lo que cabe en una pantalla de móvil») |
| Triaje y cinco módulos con Module Change | Se hizo por coste en voz (118 frente a 64 créditos por llamada, C-004) y para migrar opciones de menú una a una. Un chat de preguntas y respuestas en un solo nodo no tiene ese problema, y los saltos traen fallos propios (D-008, D-009) |
| Colas, extensiones, Gestión cerrada, modo virtual, aviso de transferencia, whisper, red de seguridad de «Preparar transferencia» | No hay transferencias. El principio general (lo que depende de la hora o de un dato se decide por código, no por el modelo; D-004, D-012) vuelve en la sección 4 |
| Persona con nombre («Daniel») y trato de usted | Voltio ya decidió el tuteo y un asistente sin nombre, que es el registro de la app. No hay datos que pidan cambiarlo |
| Cuatro idiomas con cambio a los dos turnos | Voltio decidió solo español salvo petición expresa (MT23 pasa). Es decisión de negocio, no una mejora |
| Mover el conocimiento a una herramienta (`buscar_respuesta`) ya | En Centauro se hizo porque el texto no cabía en módulos de 8.000 y 22.000 caracteres y se contradecía entre dos bots (spec §5.9). Voltio cabe en un prompt, va bien en las pruebas, y una herramienta supone añadir nodos. Se reconsidera en la sección 4 |
| El volumen de documentación (`pendientes.md` de 82 KB, rondas al detalle en cada decisión) | Es fruto de un bot con cinco módulos, producción y varias personas. Para Voltio bastan las plantillas (P1, P2) y un registro de pruebas por ronda, como el actual |
| C-007 (PR sin revisión de otra persona) | Es una decisión de cómo trabaja ese repo, no una práctica del bot |
| INTERRUPCIONES y CÓMO HABLAR (texto a voz) de Punto de encuentro e Información de oficina: retomar la indicación desde el principio tras un «sí», siglas letra a letra, «pe seis» | Solo existen en voz. En un chat el cliente vuelve a leer el mensaje |
| «Varía tu forma de hablar para no sonar repetitivo» (Punto de encuentro e Información de oficina) | En Voltio choca con «Misma consulta, misma respuesta», que es mejor para un chat: el cliente puede comparar respuestas y una respuesta fija se prueba mejor |
| Fichas de datos dentro del prompt (oficinas y aeropuertos, unos 30.000 caracteres en Punto de encuentro) | El propio Centauro apunta como idea pasarlas a una herramienta («Prompts más ligeros», `pendientes.md`). No es un modelo a copiar; lo que sí vale es la marca «SIN DATOS» (P27) |
| Pedir en voz la terminal y deducir la ciudad (D-021, punto 5) | Es un problema de reconocimiento de voz y de nombres ambiguos de aeropuerto. El principio, preguntar el dato clave una vez, ya está en P13 |

---

## 4. Prácticas para cuando Voltio tenga herramientas (casos, traspaso a persona)

1. **Valores cerrados en lugar de texto libre.** Centauro pasó de extensiones a una `cola` cerrada (`gestion`,
   `asistencia`, `nueva_reserva`, `minibus`; D-001, spec §5.8) y lleva `motivo_transferencia` y `resumen_para_agente`
   (en español, sin datos personales). Para Voltio: `crear_caso` con `categoria` y `motivo` de una lista cerrada,
   igual que las de la sección 5 de la base, y un `resumen_para_equipo`.
2. **Red de seguridad en código.** El modelo pide y el código decide: «Preparar transferencia» no transfiere con
   Gestión cerrada aunque el modelo lo pida (D-004). Para Voltio:
   - no crear un caso sin los datos mínimos;
   - no traspasar a una persona fuera del horario del chat humano, si lo hay;
   - devolver un `detalle` que el prompt manda seguir.
3. **Ofrecer y ejecutar al sí; nunca prometer sin ejecutar.** D-003 y CÓMO TRANSFERIR: «Nunca prometas una
   transferencia sin ejecutarla; si solo la ofreces, espera al sí». Es lo mismo que pide F5 de Voltio, pero con la
   herramienta.
4. **Qué hacer si la herramienta falla.** SI LA TRANSFERENCIA FALLA: al primer fallo, reintentar; al segundo,
   disculparse y dar el teléfono. Hoy Voltio da siempre el teléfono; con la herramienta, el teléfono pasa a ser el
   plan B.
5. **No pedir datos personales que el bot no vaya a usar, y probar con datos reales antes de producción.** D-018 quitó
   el envío del correo de contraseña porque «nunca se ha probado con una reserva real». Con eso salían también los
   únicos datos personales que pedía el bot. El guion de pruebas usa siempre los mismos datos inventados.
6. **Pruebas con el resultado de la herramienta sembrado** como mensaje `tool` (spec §7.2, D-012), y comprobación de
   la llamada (`expected_tool_calls`, ya apuntado en F5).
7. **Extract único y medición de la derivación.** Campos como `resuelto_por_bot`, `motivo_no_resuelto`,
   `pregunta_sin_respuesta` e `invento_informacion`, evaluando solo los turnos del bot antes del traspaso (spec
   §5.12). Vista en Twin y dashboard (D-024). Siempre con la regla de P9: el extract orienta y la transcripción decide.
8. **Conocimiento por herramienta, si el prompt crece.** Con casos y traspaso, las reglas crecerán. Si el prompt deja
   de caber o de responder rápido, el patrón de §5.9 se puede copiar: una herramienta de solo lectura que devuelve la
   sección del tema, generada desde la fuente con notas y con pruebas. No como base de conocimiento de HappyRobot, por
   los motivos de §5.9: no tiene versiones, separa una regla de su excepción y no se sabe qué leyó el bot.
9. **Ofertas proactivas con todas sus condiciones y una sola vez.** Punto de encuentro ofrece el WhatsApp «solo si
   se cumplen TODAS estas condiciones»: variable activa, idioma, aeropuerto con seguimiento, y que el cliente «no está
   molesto, no se queja… y no vas a transferirle». «Ofrécelo UNA sola vez en toda la llamada»; si no, «no menciones el
   WhatsApp». Al aceptar: «No le pidas ningún dato… No prometas nada más». Es la plantilla para cuando Voltio pueda
   ofrecer algo (abrir un caso, mandar un enlace).
10. **Lo que devuelve la herramienta manda.** Punto de encuentro: «Lo que devuelva manda: no calcules horas ni
    deduzcas el país». Si llega una herramienta de cuenta o de viajes, el prompt debe decir que no se recalcula ni se
    corrige lo que devuelve.
11. **Vuelta atrás preparada y A/B.** La versión anterior queda lista para republicarse, y dos versiones en producción
   solo como test A/B con métricas, umbrales y fecha de revisión (C-008).

---

## 5. Lo que Voltio ya hace mejor

- **Revisión a mano de cada ejecución** frente al juez, contando sus errores (10 de 105 en cada ronda) y corrigiendo
  los criterios con su motivo. En Centauro hay casos de un «passed» del juez con razonamiento de fallo (D-015) que
  solo se vieron tarde.
- **«Puntos sin regla confirmada».** En vez de usar un texto por defecto mientras negocio decide (los «DECIDIR» de
  Centauro se construyen «con el texto de Prolongaciones», spec §5.9), el bot dice que lo confirma el equipo. Es más
  honesto con el cliente y la lista se va vaciando sola.
- **Marcas PROVISIONAL de inicio y fin** alrededor de lo que cambia cuando llegue la herramienta. Se quitan en un paso
  y se ve qué es temporal. Centauro no tiene nada equivalente en sus prompts.
- **Pruebas multiturno con conversación previa** y pruebas de robustez que Centauro no tiene: erratas (MT24), intento
  de sacar las instrucciones (MT27), competencia (MT26) y cambio de servicio a mitad de la conversación (MT20).
- **Glosario de la forma de hablar del cliente** («Frases que hay que interpretar», «3 días» = 72h), y una sección de
  situaciones sacada de 308 correos reales de 90 días: el conocimiento parte de la demanda real.
- **Cambios quirúrgicos y comprobados:** `update_prompt` con `find_replace` y `section_replace` en lugar de reescribir,
  y un diff que confirma que en `<conocimiento>` solo cambió 5.6.
- **Listas cerradas aplicadas por iniciativa propia:** rutas de la app (F1) y un único teléfono y correo en todo el
  prompt (comprobado: solo 910 488 617 y cliente@voltio.com). Es el mismo patrón que TELÉFONOS QUE PUEDES DAR de
  Centauro, al que este llegó tras fallos en producción.
