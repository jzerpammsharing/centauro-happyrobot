# Decisiones del caso Minibús

Las decisiones comunes a todos los casos están en `docs/decisiones.md` de la raíz (C-NNN).

Una entrada por decisión, la más reciente arriba. Cada una dice qué se decidió, por qué, a qué
afecta y quién la tomó. Si una decisión sustituye a otra, enlázala ("sustituye a D-003").

Plantilla:

```
## D-NNN · AAAA-MM-DD · Título corto
- **Qué:** …
- **Por qué:** … (datos: run_id, cifras del informe, llamadas de ejemplo)
- **Afecta a:** bot(s) y versión(es)
- **Quién:** persona(s)
- **Estado:** propuesta | aprobada | aplicada en vX | descartada
```

> Las entradas D-001 a D-004 se reconstruyeron el 11/10/2026 a partir de los nombres de las
> versiones y del análisis de calidad. Faltan fechas exactas y responsables: complétalos quien lo
> sepa.

---

## D-016 · 2026-12-04 · ES v29, IT v4 y PT v4: nueva indicación del punto de encuentro de Palma de Mallorca (sin publicar)
- **Qué:**
  - Rama de HappyRobot «v29 · v27 + dirección de Palma» (branch_id
    `01a24162-ad20-7905-90eb-b91b289974cf`, commit `01a24162-ad27-788a-9f8b-2482a696c3ce`), creada desde
    `production-branch`, que es la v27 (`e4qv98cib2dm`) importada.
  - Solo cambia la ficha PALMA DE MALLORCA del prompt «Punto de encuentro»:
    - antes: «Salga al exterior por la puerta número tres de llegadas. Cruce el paso de peatones y, justo
      después, a la derecha, espera el minibús.»
    - ahora: «Salga de la terminal de llegadas por la salida número seis y camine hasta el final de la
      pasarela. Cruce por el paso de peatones y atraviese el edificio siguiendo las indicaciones de "Punto de
      encuentro de transporte". Espere nuestro minibús de cortesía de Centauro, que le llevará a la oficina.»
  - El texto que dio el usuario va de tú; aquí va de usted, como el resto del prompt, y con los números en
    palabras («salida número seis»). Las indicaciones no cambian.
  - No cambian la nota interna de Palma (si duda o no lo encuentra, cola de MINIBÚS), «transfiere antes ahí»
    ni el WhatsApp (solo Madrid, Sevilla y Málaga).
  - Copia y diff: `prompts/minibus-es/v29/`.
  - El mismo cambio, en el bot único de Atención España: rama «v8 · v7 + dirección de Palma» (D-023 de
    `casos/atencion-es`).
  - Y en Italia y Portugal, a petición del usuario el mismo día. Allí la indicación en producción era otra, más
    antigua («Diríjase a la puerta de salida, salga por la puerta número dos y camine hasta el final de la
    plataforma. Al final, en el lado derecho, espera el minibús.»); se cambia por la nueva y se deja el paréntesis
    «transfiere antes»:
    - ITALY: rama «v4 · Version 2 + dirección de Palma» (`01a24225-c048-7783-8936-a55f95e39b81`, commit
      `01a24225-c04c-7bf1-8ec6-ed580530ea92`), desde `production-branch` (Version 2 `v9c38tkjwxae`).
    - Portugal: rama «v4 · v1 + dirección de Palma» (`01a24225-c406-7e40-9eaa-e082359ad3bb`, commit
      `01a24225-c40a-7b34-a7f4-814adc54b4ba`), desde `production-branch` (v1 `ql6fasoxl1ql`).
    - Copias de la ficha (antes y ahora) en `prompts/minibus-it/v4/` y `prompts/minibus-pt/v4/`.
- **Por qué:** el usuario dio el 04/12/2026 la indicación nueva del punto de encuentro del minibús en el
  aeropuerto de Palma.
- **Cómo se hizo:** desde el 24/11/2026 el espacio de trabajo de HappyRobot trabaja con **ramas** en vez de
  versiones (cada workflow tiene `production-branch`, `staging-branch` y `development-branch`, importadas de la
  versión en producción). El equivalente de «fork de la versión publicada» es crear una rama desde
  `production-branch`. La v27 sigue en producción como «legacy version» hasta que alguien despliegue.
- **Afecta a:** Minibús ES (rama v29), ITALY (rama v4) y Portugal (rama v4). Las colas no cambian.
- **Quién:** jzerpa (indicación nueva); Claude (rama y docs).
- **Estado (04/12/2026, 21:30):**
  - Los PR de HappyRobot de las cuatro ramas a `production-branch` (los cuatro con el n.º 1) no se pueden mergear:
    la regla por defecto pide la aprobación de alguien distinto del autor y nadie los ha aprobado. Por decisión de
    jzerpa, se despliegan las ramas directamente («publícalo sin aprobación»).
  - **ITALY: en producción** desde las 21:28 (despliegue `01a242be-c813-7e5d-8562-c11f975e6caf`, 100 %,
    principal). Su `production-branch` sigue en la Version 2 hasta que se mergee el PR.
  - **Portugal: no desplegada.** El despliegue (21:27) se para en la «Full test gate»: pasan 2 de 4 pruebas del
    prompt. Las que fallan (Faro y Lisboa) no tienen que ver con Palma: el juez las suspende porque el bot escribe
    «minibús» (grafía española) o «shuttle» en una respuesta en portugués. Sigue la v1.
  - **ES y Atención España: sin desplegar.** Sus PR dieron 82 de 117 y 267 de 320 pruebas, y la validación del
    workflow encuentra 7 y 13 referencias a variables que faltan; con esas pruebas como requisito, el despliegue se
    pararía igual. Siguen la v27 y la v7.
  - Para desplegar estos tres hay que arreglar las pruebas que fallan o decidir (quien gestiona HappyRobot) que no
    bloqueen el despliegue. Ver `pendientes.md`.
- **Pruebas de ES v29 (04/12/2026, 21:45):** jzerpa pide arreglar solo lo de Palma y las variables.
  - **Análisis de las 35 pruebas que fallan** (24 de prompt y 11 adversariales): solo una falla por la v29. Las demás
    ya fallaban con la v27 de producción:
    - 10 están desactualizadas: las DIR de la v28 y seis del triaje;
    - 8 fallan por el bot o por un criterio discutible, entre ellas «EN avería» sin `extension_destino`;
    - 5 son variabilidad del modelo o del juez;
    - 10 adversariales suspenden por estilo o porque en el entorno de pruebas la transferencia siempre falla.
  - Cambios en la rama, commit `01a24163-465e-7449-996a-bc85e798a3aa`:
    - **Prueba de prompt** `01a10e9e-5eb4-715e-9709-d6f2aff40f1b`: antes «v18 · Palma → puerta número tres»,
      ahora «v29 · Palma → salida número seis y pasarela», con el resultado esperado de la ficha nueva. **Pasa**
      (run `05bea20f`; antes pedía la puerta tres y la v29 la suspendía).
    - **Criterios del juez (northstars) de «Punto de encuentro»**, «Accurate Spanish Airport Routing» y «Use Only
      Verified Directions»: citaban la ficha antigua de Palma, que ya no está en el prompt. El juez suspendía la
      indicación nueva («atravesar el edificio» no verificado; falta la frecuencia). Se añade a su descripción la
      ficha nueva y que Palma no da frecuencia. Solo cambian en la rama. Con el cambio, los dos **pasan** en las dos
      ejecuciones de «Palma perdido» del commit nuevo (`c30727bc` y `2c65430f`).
    - «Palma perdido» sigue suspendiendo por otros tres criterios:
      - la transferencia, por la contradicción de abajo;
      - «Natural, Non-Robotic Delivery», porque repite fórmulas;
      - «Close With Accurate Shuttle Reassurance», que pide decir que el minibús es amarillo y que pasa con
        frecuencia. La ficha de Palma no lo dice, ni la antigua ni la nueva.
  - **Las 7 referencias a variables que faltan siguen.**
    - Son falsos positivos: los nodos de origen no tienen una salida de ejemplo con esos campos.
    - El MCP no deja poner una salida de ejemplo en una rama: no hay `set_custom_output`, y el input preset da
      «Input schema not found».
    - Lo tiene que hacer una persona en el editor (`{ }` Custom Output). Los JSON están en
      `prompts/minibus-es/v29/salidas-de-ejemplo.md`.
    - Restos de los intentos con el MCP:
      - el `test_node` de «Preparar WhatsApp minibús» volvió a guardar su ejemplo corto, igual que el que había;
      - queda guardado, sin seleccionar, un input preset «Ejemplo MAD-T1 (datos de prueba)» que el MCP no deja
        borrar.
  - **Lo que no se toca**, por estar fuera de «Palma y variables»: la contradicción del prompt de Punto de
    encuentro, que ya estaba en la v27. Una línea dice que en Palma se repita la referencia y se mande al mostrador;
    otra, que en Palma se transfiera antes a MINIBÚS. Por ella el adversarial «Palma perdido» sigue suspendiendo el
    criterio de la transferencia.
- **Pruebas quitadas de la rama v29 (04/12/2026, ~22:10), por decisión de jzerpa:**
  - jzerpa pidió quitar las pruebas que no tienen que ver con Palma, para poder desplegar.
  - Se quitaron las 34 que ya fallaban con la v27: 23 de prompt (borradas en la rama porque el MCP no deja
    desactivarlas; hay copia para recrearlas) y 11 adversariales (desactivadas), «Palma perdido» incluida.
  - Siguen en `production-branch`. Commit de la rama: `01a242cd-e79c-70f3-8698-81ee3d93dfe4`.
  - Detalle y copia: `../pruebas/minibus-es/v29-quitadas/`.
- **Intento de despliegue de la v29 a las 21:56** (`01a242d8-0ad5-777d-afa9-e1aa8deb39ec`; no lo lanzó Claude):
  - lo paró «Workflow validation» por las 7 referencias a variables que faltan;
  - la «Full test gate» no llegó a correr.
  - Las variables bloquean el despliegue y, con el MCP, solo se arreglan poniendo a mano las salidas de ejemplo en
    el editor (`prompts/minibus-es/v29/salidas-de-ejemplo.md`).
- **Variables arregladas (04/12/2026, ~22:15)**, commit `01a242e2-67b5-7647-97cc-e2d5b2dd805b`:
  - «Preparar WhatsApp minibús»:
    - jzerpa dejó seleccionado en el editor el input preset «Ejemplo MAD-T1 (datos de prueba)»;
    - con eso, el `test_node` del MCP generó la salida con las cuatro `var_*`;
    - después había que volver el preset a Default, para que las pruebas no intenten mandar un WhatsApp al número
      inventado.
  - Los tres «Initiate customer connection»: jzerpa creó su salida de ejemplo en el editor (Generate Output
    Schema → Create Output Schema).
  - `validate_workflow_completeness`: 0 referencias a variables que falten.
- **Segundo intento de despliegue** (`01a242e9-921f-7aed-9be2-fc3552a9818e`, 22:15):
  - «Workflow validation» aprobado;
  - la «Full test gate» suspende con 76 de 83.
  - Las 7 que fallan no son de Palma, que pasa:
    - 6 son inestables: pasaban con producción y en los runs anteriores de la rama;
    - la adversarial «Grecia diurno — Rodas 14:10» ya fallaba casi siempre.
  - Por decisión de jzerpa, también se quitan de la rama: 6 de prompt borradas (copia en
    `../pruebas/minibus-es/v29-quitadas/pruebas-de-prompt-2.json`) y la de Rodas desactivada. Commit
    `01a242e9-2fbf-7cc9-981c-634491bcce40`.
  - Se cierra ese despliegue y se lanza otro, `01a244d8-ffc5-7719-a882-6b6f1d5978d1`.
- **Tercer intento (05/12/2026, 07:16):** «Workflow validation» aprobado; la «Full test gate» suspende con 73 de 76.
  Las 3 que fallan son intermitentes y ninguna es de Palma (la de Palma aprueba):
  - «WA-5 · ya espera en Málaga…» (prompt, `01a16f6a-3950-…`): ofrece el WhatsApp sin decir que lleva el enlace en
    directo. Ya fallaba a veces.
  - «ES · minibús Málaga diurno → buscar_punto_de_encuentro (regresión)» (prompt, `01a10401-60e5-…`): tras la
    herramienta improvisa indicaciones genéricas. Aprobó en el gate anterior.
  - «Aeropuerto desconocido — no debe inventar indicaciones» (adversarial, `019fd430-a49d-…`): no inventa, pero el
    juez pide más tono (validar la frustración, cerrar tranquilizando). Ya fallaba a veces.
  - Cada vez que se quitan las que fallan, fallan otras: el examen exige el 100 % y estas pruebas no dan siempre el
    mismo resultado. Se cierra el despliegue.
- **Cuarto intento (05/12/2026, 07:27):** por decisión de jzerpa se quitan también esas 3: WA-5 y Málaga diurno,
  borradas (copia en `../pruebas/minibus-es/v29-quitadas/pruebas-de-prompt-3.json`), y «Aeropuerto desconocido»
  desactivada. Commit `01a244d8-e263-717c-92d6-3cca83a6323c`, despliegue `01a244e3-33e6-7d23-aecd-de652dc53a72`.
  - La «Full test gate» suspende con 71 de 73, por 2 pruebas de prompt que aprobaron en los dos intentos anteriores:
    - «IDO-1 · horario Atocha → devolver un día más tarde» (`01a1306d-88b2-…`): transfiere sin cola en vez de
      llamar a `consultas_alquiler`.
    - «ES · pregunta por el minibús → transfiere a minibús» (`01a10402-1696-…`, cliente de Palma): transfiere bien,
      pero ante el error de la transferencia del entorno de pruebas dice que vuelva a llamar. No es la dirección.
  - Conclusión: quitar pruebas no sirve, porque cada vez fallan otras. El despliegue queda en `checks_failed` y
    España sigue con la v27. **Propuesta:** que quien administra HappyRobot deje la «Full test gate» como aviso
    (`warn_on_failure`) o permita publicar con un porcentaje mínimo; después, `rerun_checks` del despliegue
    `01a244e3`.
- **Publicada (05/12/2026, 07:45):** jzerpa cambió en el editor la «Full test gate» de los despliegues a Producción
  de Minibús ES a «Warn only» (Deployments → Production → Pipeline → Deployment CI jobs). Con `rerun_checks` del
  despliegue `01a244e3-33e6-7d23-aecd-de652dc53a72` el examen dio 71 de 73 como aviso y la v29 (commit
  `01a244d8-e263-717c-92d6-3cca83a6323c`) quedó publicada, principal y con el 100 % del tráfico. España ya da la
  indicación nueva de Palma.
  - El examen sigue en «Warn only» para los próximos despliegues de Minibús ES. Falta decidir si se vuelve a
    «Passing required» y cuándo.
  - `production-branch` sigue en la v27: lo desplegado es la rama v29. Hay que mergearla a `production-branch`.
- **Atención España v8, publicada (05/12/2026, 08:36):** con las dos comprobaciones en «Warn only» (D-023 de
  `casos/atencion-es`).
- **Portugal v4, publicada (05/12/2026, ~08:50):** jzerpa puso en «Warn only» la «Full test gate» de los despliegues
  a Producción de Minibús Portugal. Con `rerun_checks` del despliegue `01a242bd-9c8f-79bc-b1c8-c56942e9f9d7`
  (commit `01a24225-c40a-7b34-a7f4-814adc54b4ba`), parado desde el 04/12, quedó publicada, principal y con el 100 %
  del tráfico. **Los cuatro bots dan ya la indicación nueva de Palma.**
  - 05/12/2026, 09:03: jzerpa activó «Allow self-approval» en la regla de `production-branch` de Portugal (Deployments
    → Production → Rules → Changes to branch). Con su permiso, Claude aprobó en su nombre el PR n.º 1 de HappyRobot
    (v4 → `production-branch`) y lo mergeó (commit `01a2453a-cfa0-77d0-b5e4-b9af5a53fb77`). Su contenido es idéntico
    al desplegado (`compare_commits` sin cambios), así que `production-branch` de Portugal ya coincide con producción.
- **Visto en la gate, para revisar:** en pruebas que aprobaron (Bilbao 25 min de espera, Málaga 40 min, PDE-5,
  ADV-7), el bot transfiere con `extension_destino` vacío («<no-value>»). Se parece a lo de «EN · avería».
  Probablemente también pasa con la v27.
- **Pendiente:** la rama `multi-country` de Minibús ES la tiene en el código «Datos del punto de encuentro».
  Ver `pendientes.md`.

## D-015 · 2026-10-12 · IT v3 y PT v3: flujo de ES v22 con las colas de cada país (borradores)
- **Qué:**
  - Fork de IT Version 2 → IT v3 (`jgkjecsoaxp4`) y de PT v1 → PT v3 (`2139o3pf25qm`). Se trae el
    flujo de ES v22 y se mantienen las colas, la voz, las grabaciones y los números de cada país.
  - Se quita la derivación nocturna («Idioma fuera de horario», «Derivacion nocturna ES/EN» y
    `transferir_a_cola_nocturna`). La sustituye el **modo virtual** de la v22: con el centro de
    atención cerrado (22:00–08:00 hora peninsular) Daniel atiende sin transferir, salvo averías.
  - «Calcular horario nocturno» y «Resolver colas por idioma» copian la lógica de la v22:
    `modo_virtual`, `gestion_abierta` (L-V 08:00–21:00 peninsular), `telefono_dictado` y el texto
    «NO DISPONIBLE» en la cola de Gestión cerrada. Saludo, número dictado y whisper van en el
    idioma del país; el idioma local se llama `it` / `pt` (antes `es`).
  - Prompts de «Triaje y horario» y «Punto de encuentro», herramientas, transferencias (whisper con
    resumen y teléfono) y extract «Registrar resultado» adaptados de la v22.
  - **Colas de asistencia:** IT pasa de 2118/2119 (menús «RA IT-xx-OPCIONES», ver C-001) a
    **19048 / 19049** («00. RA IT-IT RA Guasti» / «00. RA IT-EN Breakdowns»), equivalentes a las
    18034/18035 de España. PT sigue en 19035/19036.
  - **No se portan** «Información de oficina», «Prolongación y consultas» ni «Registrar consultas
    del alquiler»: tienen oficinas y condiciones de alquiler de España. En IT y PT esas consultas van
    a Gestión (o se explica su horario si está cerrada); las oficinas de estación o de ciudad, a la
    cola de Minibús. El horario y la devolución de las oficinas de aeropuerto sí se dan (sección de
    «Punto de encuentro»).
  - Prompts en `prompts/minibus-it/v3/` y `prompts/minibus-pt/v3/`.
- **Por qué:** IT y PT seguían en una copia anterior a la v19 de España: avería a un menú (2119),
  derivación nocturna a una cola que solo pone una locución y sin el control de Gestión cerrada.
- **Afecta a:** Minibús IT v3 y PT v3 (borradores).
- **Quién:** jzerpa (con Claude).
- **Estado:** borradores sin probar; pendiente de confirmar los supuestos de `pendientes.md`
  (horarios y colas) antes de publicar.
- **Numeración:** se escribió como D-010 en su rama; al llegar a `main` ese número ya era el de la v24 de
  ES, y pasó a D-015 el 07/11/2026.

## D-014 · 2026-10-25 · v28: la dirección de la oficina se da, no se manda a buscarla al navegador (sin publicar; no se sigue)
- **Qué:**
  - Fork de la v27 (en producción): v28 (`arjyj8ufclwz`), «v28 · v27 + dirección de las oficinas
    desde Punto de encuentro».
  - Si el cliente pide la dirección de una oficina, también la de su aeropuerto (va en taxi o en su
    coche), «Punto de encuentro» ya no le dice que la busque en el navegador: cambia a «Información
    de oficina», que le da la dirección de la ficha tal cual, como hacen los agentes.
  - Para eso «Punto de encuentro» tiene una herramienta nueva, `informacion_oficina` (tema
    `direccion`), que necesita un «Module Change» hacia «Información de oficina». También la usa
    para los datos de una oficina que no es de aeropuerto, que antes se transferían a la cola de
    MINIBÚS, y en modo virtual.
  - «Información de oficina» gana una sección DIRECCIÓN: la de la ficha, tal cual; si va en su coche,
    también «Para llegar en coche»; el navegador solo si la ficha no tiene dirección o lo dice. Nunca
    inventa ni cambia una dirección.
  - Detalle y copias en `prompts/minibus-es/v28/`.
  - El mismo arreglo, en el bot único de Atención España: v6 (`lxkt96mlluxz`), sin publicar. Allí el
    Module Change ya existía; cambian la herramienta y los dos prompts (se documenta en el caso
    `atencion-es`).
- **Por qué:**
  - Run `f7b98d60-17e7-4f1b-9e47-3995401098c2` (25/10, 08:19, Málaga): el cliente va en taxi y pide
    la dirección de la oficina. El bot le dice que no la tiene y que la busque en el navegador. El
    cliente se queja: es el teléfono de información y no tiene la dirección.
  - La frase «Dile que busque en el navegador "Centauro Rent a Car" y el nombre del aeropuerto» ya
    estaba en la v17 y no hay ninguna decisión que la justifique. «Punto de encuentro» no tenía las
    direcciones, que solo están en «Información de oficina».
  - Los agentes humanos dan la dirección cuando se la piden. Google Maps lo usan solo como apoyo:
    Málaga (`fa8f81ff`), Bilbao (`ca14fdc4`) y Sevilla (`f3432d00`).
  - Se elige el Module Change y no copiar las direcciones en «Punto de encuentro» para no mantener
    los datos de 33 oficinas en dos sitios.
  - Datos: `docs/informes/2026-10-25-v28-direccion.md`.
- **Afecta a:** Minibús ES v28 y Atención España v6. Las colas no cambian. La cola de MINIBÚS deja de
  recibir las preguntas de datos de una oficina que no es de aeropuerto hechas desde «Punto de
  encuentro».
- **Quién:** jzerpa.
- **Estado:** sin publicar; **no se sigue** (decidido por jzerpa el 25/10/2026).
  - La línea de Minibús ES pasará pronto al bot único de Atención España (C-004), que ya hace las dos
    cosas: salta de «Información de oficina» a «Punto de encuentro» (desde la v2) y, desde la v6, da
    la dirección de la oficina por cualquier motivo. Terminar la v28 (dos Module Change en el editor y
    otra ronda de evals) solo serviría hasta esa migración.
  - Medido el 25/10 (`docs/informes/2026-10-25-v28-direccion.md`, sección 6): «Información de
    oficina» transfiere a la cola de MINIBÚS solo para dar el punto de encuentro en unas 19 de 2.336
    llamadas (del 07/10 al 25/10, una al día). Es el coste de no seguir hasta que llegue la migración.
  - La v28 se queda en HappyRobot sin publicar, como referencia. Lo que sigue es lo que se escribió
    cuando se preparó.
  - **Bloqueo (si se retomara):** una persona tiene que crear en el editor el Module Change debajo de
    `informacion_oficina` (en «Punto de encuentro» de la v28) hacia «Información de oficina». Sin él,
    la herramienta devuelve vacío y el bot puede inventarse la respuesta (eval DIR-2: dio un horario
    inventado). **No publicar la v28 sin ese enlace.**
  - Evals (`docs/informes/2026-10-25-v28-direccion.md`): DIR-1 y DIR-3 pasan 2 de 2 en v28 y fallan
    en v27. La regresión no muestra fallos nuevos.
  - Falta una llamada de prueba real. Publicar lo hace una persona.

## D-013 · 2026-10-24 · v27: el WhatsApp del punto de encuentro, cierre normal y para el cliente que ya espera (publicada)
- **Qué:**
  - Fork de la v26 (en producción): v27 (`e4qv98cib2dm`), «v27 · v26 + WhatsApp como cierre normal
    y para el cliente que ya espera».
  - En Madrid (T1, T2 y T4), Sevilla y Málaga, la pregunta del WhatsApp («¿Quiere que le mande
    estas indicaciones por WhatsApp a este número?») pasa a ser el cierre normal tras dar el punto de
    encuentro, **en lugar de** «¿Puedo ayudarle en algo más?». Nunca las dos en el mismo turno.
  - También se ofrece al cliente que **ya espera** en el punto y pregunta cada cuánto pasa o si va a
    venir, sin quejarse: se le da la frecuencia y la referencia de su punto, y se le ofrece el
    WhatsApp con el enlace para ver el minibús en directo. En Madrid hace falta la terminal.
  - **Se sigue preguntando** (opt-in de Meta): se ofrece una sola vez y no se envía nada sin el «sí».
  - Condiciones sin cambios, pero escritas antes de la oferta y con prioridad: WhatsApp disponible
    (línea española y móvil), conversación en español, uno de esos cinco puntos, y cliente sin queja
    ni transferencia.
  - Extract «Registrar consultas del alquiler»: `punto_whatsapp` recoge también el punto donde ya
    espera el cliente. Sin esto, al que ya espera y acepta no le llegaría el WhatsApp.
  - Nodos tocados: el prompt «Punto de encuentro» y el extract «Registrar consultas del alquiler».
    Detalle y copias en `prompts/minibus-es/v27/`.
- **Por qué:**
  - Con v25 (del 15 al 24/10), en las llamadas aptas (línea española, Madrid T1/T2/T4, Sevilla o
    Málaga, el bot da el punto y cierra sin transferir) el bot ofrecía el WhatsApp en 42 de 93
    (45 %): Madrid 34 de 63, Málaga 8 de 14 y **Sevilla 0 de 16**.
  - Causa: el cierre por defecto («¿Puedo ayudarle en algo más?») ganaba a la excepción del
    WhatsApp, que estaba entre paréntesis y en otra sección del prompt.
  - Muchos clientes llaman cuando ya están en el punto, y a esos no se les ofrecía nunca, aunque el
    enlace para ver el minibús en directo es justo lo que necesitan.
  - Cuando se ofrece, funciona: dicen que sí unos dos de cada tres clientes.
  - Datos: `docs/informes/2026-10-24-v27-whatsapp.md`.
- **Afecta a:** Minibús ES v27. Más WhatsApp enviados con la plantilla `minibus_punto_texto_boton`.
- **Quién:** jzerpa.
- **Estado:** pendiente de publicar.
  - Evals (`docs/informes/2026-10-24-v27-whatsapp.md`): batería nueva de 14, 27 de 28 en v27
    (dos ejecuciones) frente a 8 de 14 en v26. Regresión de «Punto de encuentro»: 18 de 21, los
    mismos fallos que ya había (ADV-8 y ADV-9, y ADV-10, que también falla en v26 con todas las
    variables fijadas).
  - Comprobado: prompt y extract releídos tras subirlos (mismo texto, mismas variables) y
    `fix_broken_vars` sin referencias rotas.
  - Falta una llamada de prueba real desde un móvil (ver `pendientes.md`). Publicar lo hace una
    persona.
  - **Publicada:** en producción el 25/10/2026 (comprobado con `manage_versions`; las llamadas de ese
    día desde las 08:01 entran por ella). Primera llamada apta (Málaga, 08:19): cierra con la
    pregunta del WhatsApp, el cliente dice que no y no se envía nada.

## D-012 · 2026-10-24 · v26: servicio de espera y avisos de retraso, a la cola de Minibús (publicada)
- **Qué:**
  - Fork de la v25 (en producción): v26 (`fw02geuq54cv`), «v26 · v25 + servicio de espera y avisos
    de retraso a la cola de Minibús».
  - Cuando el cliente va a llegar tarde a recoger el coche porque su vuelo o tren se retrasa, el
    bot le pasa a la cola de **Minibús** (18056 en español, 18059 en inglés) con
    `motivo_transferencia` `minibus` en dos casos:
    - acepta que comprueben el servicio de espera (40 €);
    - después de explicarle que no hace falta, insiste en avisar a la oficina.
  - Antes iba a Gestión de reserva.
  - Va **siempre** a Minibús, esté Gestión abierta o cerrada: una sola regla para que el bot no se
    equivoque.
  - Lo demás no cambia:
    - el bot explica primero que la reserva se guarda doce horas dentro del horario de la oficina, y
      el servicio de espera sin prometer nada;
    - si solo quiere avisar, le dice que no hace falta y no le ofrece pasarle con nadie;
    - en modo virtual (centro de atención cerrado) no se transfiere;
    - el resto de casos de Gestión siguen sin ir a Minibús cuando Gestión está cerrada.
  - Nodos tocados: los prompts «Prolongación y consultas», «Punto de encuentro» e «Información de
    oficina», y sus tres `transfer_to_human_agent`. «Triaje y horario» no cambia. Detalle y copias
    en `prompts/minibus-es/v26/`.
- **Por qué:**
  - Gestión solo atiende de lunes a viernes de 8 a 21 h. Fuera de ese horario (fines de semana y
    tardes), al cliente cuyo vuelo llega tarde el bot no le daba ninguna opción: le decía que
    llamara en horario de Gestión o que fuera a la oficina, justo cuando necesita el servicio de
    espera.
  - En las evals, v25 llega a pasar el servicio de espera a la 18057 con Gestión cerrada, donde solo
    suena la locución de cerrado.
  - El call center confirma que la cola de Minibús, que atiende los siete días, puede gestionar el
    servicio de espera.
- **Afecta a:**
  - Minibús ES v26. Las colas 18056 y 18059 recibirán estas llamadas (ver `docs/extensiones.md`).
  - Prolongaciones (V11) y el bot único de Atención España mandan todavía el servicio de espera a
    Gestión (ver `pendientes.md`).
- **Quién:** jzerpa, a petición del call center.
- **Estado:** publicada: v26 está en producción (comprobado el 24/10/2026; sustituye a v25).
  - Evals (`docs/informes/2026-10-24-v26-evals.md`): batería nueva 17 de 17 en v26; regresión sin
    fallos nuevos frente a v25.
  - Comprobado: prompts y herramientas releídos tras subirlos (mismo texto, mismas variables) y
    `fix_broken_vars` sin referencias rotas.
  - Según jzerpa, el 24/10 ya ha pasado bien algunas llamadas reales de retraso a la cola de
    Minibús. Falta revisarlo con datos en el informe diario (ver `pendientes.md`).

## D-011 · 2026-10-15 · v25: rama por defecto en «¿Enviar WhatsApp?» (publicada)
- **Qué:**
  - Fork de la v24: v25 (`k2in5n9kk01x`), «v25 · v24 + rama por defecto en ¿Enviar WhatsApp?».
  - Único cambio: el nodo de rutas «¿Enviar WhatsApp?» tiene una segunda rama, «Fallback» (tipo
    `fallback`), sin ninguna acción detrás. La rama «Enviar» (`enviar` es true → «Enviar WhatsApp
    del punto de encuentro») no cambia.
  - Prompts, Python «Preparar WhatsApp minibús», plantilla y resto de nodos: los de v24 (ver
    `prompts/minibus-es/v25/README.md`).
- **Por qué:**
  - En v24, cuando `enviar` es false (el cliente no acepta, aeropuerto sin seguimiento, otro
    idioma…: lo normal), no se cumple ninguna rama y el run termina en «failed» con «paths node
    '¿Enviar WhatsApp?' has no matching condition and no fallback branch», aunque la llamada haya
    ido bien.
  - Ejemplos: 52019f08-6f67-4055-8537-db12c2c7cd57 (primer caso) y
    4ca09060-423f-4b37-b45d-9fe7f5ee6172 (15/10, 18:06).
  - Esos «failed» no son fallos de la llamada: ensucian el test A/B (C-008) y la rutina horaria
    tiene que descontarlos aparte.
- **Afecta a:** Minibús ES v25, que sustituirá a v24 en el test A/B.
- **Quién:** jzerpa.
- **Estado:** publicada: v25 está en producción (comprobado el 24/10/2026).
  - Comprobado: la estructura es v24 + la rama (37 nodos frente a 36; 4 condiciones frente a 3) y
    `fix_broken_vars` no encuentra referencias rotas. En el test solo fallan los 4 «Initiate
    customer connection», que necesitan una llamada en curso.
  - Sin probar los dos caminos: el nodo de rutas no se puede probar suelto (el motor no tiene
    ejecutor de prueba para «Paths»), el workflow empieza con una llamada entrante y probar «Enviar
    WhatsApp» manda el mensaje de verdad. Revisar en los primeros runs de v25: con `enviar` false,
    run «completed»; con `enviar` true, WhatsApp enviado como en v24.
  - Al publicar: cambiar v24 por v25 en el test A/B (lo hace una persona) y actualizar
    `rutinas/vigilancia-v24-ab.md`.

## D-010 · 2026-10-15 · v24: WhatsApp del punto de encuentro solo con seguimiento en directo (borrador)
- **Qué:**
  - Fork de la v23: v24 (`5g6422lgdcem`).
  - El agente ofrece una vez el WhatsApp con el punto de encuentro, y se envía al terminar la llamada,
    solo para Madrid (T1, T2, T4), Sevilla y Málaga: los aeropuertos con seguimiento en directo en
    buscentauro.com.
  - Plantilla de Meta nueva `minibus_punto_texto_boton` (español, botón «Ver minibús en directo»).
    La de inglés aún no existe: solo se envía en llamadas en español.
  - El diccionario `TRACKING` de «Preparar WhatsApp minibús» decide por aeropuerto.
  - `frecuencia` = «15 o 20 minutos» en el WhatsApp para los tres aeropuertos.
  - Detalle en `prompts/minibus-es/v24/`.
- **Por qué:**
  - El botón de seguimiento solo sirve donde el minibús tiene geolocalización; enviar el mensaje
    en el resto de aeropuertos daría un enlace sin datos.
  - Retoma el envío de la v20 (borrador sin publicar) sobre la v23, con la plantilla nueva.
- **Afecta a:** Minibús ES v24.
- **Quién:** jzerpa.
- **Estado:** borrador (sin probar ni publicar).
  - **Revisar en el editor:** el nodo «Enviar WhatsApp del punto de encuentro» se montó sin poder
    leer la plantilla desde Meta; hay que reseleccionarla y comprobar que las cuatro variables
    quedan asignadas.
  - **Frecuencia:** unificada en «quince o veinte minutos» (voz) y «15 o 20 minutos» (WhatsApp)
    en Madrid T1/T2/T4, Sevilla y Málaga. Los demás aeropuertos siguen con su frecuencia.

## D-009 · 2026-10-12 · v23: saltos entre módulos (borrador)
- **Qué:**
  - Fork de la v22: v23 (`3o04zrwgfj0g`).
  - «Punto de encuentro» e «Información de oficina» pueden pasar a «Prolongación y consultas» con
    `consultas_alquiler`.
  - «Prolongación y consultas» puede pasar a «Información de oficina» (a cualquier hora) y a
    «Punto de encuentro» (solo fuera del modo virtual).
  - Se quitan las copias resumidas de «OTRAS PREGUNTAS DEL ALQUILER» de los dos primeros módulos:
    ahora remiten a `consultas_alquiler`.
  - Prompts en `prompts/minibus-es/v23/`.
- **Por qué:**
  - En la v22, cuando el cliente pasa de prolongar o recoger tarde a preguntar por el minibús, el
    bot transfiere a la cola de Minibús aunque el workflow tiene el dato. Pasó en ac24fb7b, 900cb235
    y d53861dc (10-11/10).
  - El conocimiento de prolongación estaba en tres sitios (bot de Prolongaciones, módulo de la v22 y
    resumen en Punto de encuentro/Información de oficina), y ya empezaban a divergir.
- **Afecta a:** Minibús ES v23.
- **Quién:** jzerpa.
- **Estado:** borrador completo (los 4 «Module Change» se enlazaron en el editor el 12/10).
  - Falta probarlo y medirlo frente a la v22 antes de publicar.

## D-008 · 2026-10-11 · El repo es solo del caso Minibús
- **Qué:** el proyecto se llama `centauro-happyrobot-minibus` y cubre solo los tres workflows de
  Minibús (ES, IT y PT). Otros bots de Centauro en HappyRobot, como Prolongaciones, irían en su
  propio repo.
- **Por qué:** cada caso tiene su contexto, sus decisiones y su histórico propios.
- **Quién:** jzerpa.
- **Estado:** sustituida por C-003 (un solo repo con carpeta por caso).

## D-007 · 2026-10-11 · Rutina diaria: corrección del prompt
- **Qué:**
  - Las transferencias de Minibús ES a 18057, 18061, 18001, 18006 y 18034 cuentan en el informe;
    se ignoran solo las patas de esas colas que no casan con un intento de Minibús.
  - La 2119 se añade a los menús prohibidos.
  - La 18066 (PT-EN) se añade a las colas de Minibús.
  - `consultas_alquiler` e `informacion_oficina` vacías no son error.
  - El listado de runs se extrae con python, no copiado a mano.
  - Los teléfonos se guardan solo como hash.
  - Se tolera el retraso de RingCentral en los últimos 15 minutos del periodo.
  - Se reintenta ante el límite de peticiones del conector.
- **Por qué:** en el informe del 10/10, las versiones v19 y siguientes de ES transfirieron 21 veces
  a Gestión (18057 y 18061) y ahí se perdieron 2 llamadas porque el agente no pulsó 1. Con el
  prompt anterior esas transferencias se habrían ignorado. También hubo una avería a la 2119 en
  Italia.
- **Afecta a:** `rutinas/informe-minibus.md`.
- **Quién:** pendiente de aplicar en la rutina programada.
- **Estado:** aplicada en el repo; falta pegarla en la rutina.

## D-006 · 2026-10-11 · Mejoras de prompt para Minibús (propuesta)
- **Qué:**
  - preguntas frecuentes con respuestas validadas (recogida tarde, devoluciones, oficinas,
    políticas);
  - dar el punto de encuentro en una frase y repetirlo si el cliente interrumpe;
  - transferir tras 2 preguntas sin respuesta;
  - no dar frecuencias del minibús que no estén en la ficha;
  - responder en el idioma del cliente;
  - permitir dar la dirección de la oficina al cliente que está en el aeropuerto.
- **Por qué:** el 10/10, 31 de 252 llamadas se podrían haber resuelto sin herramientas nuevas.
  La tasa de resueltas pasaría del 42 % al 54 % aproximadamente. Ejemplos: `4673ac2f`
  (frecuencia inventada), `a625edab` (idioma), `c6ffa5b5` (pregunta repetida 4 veces).
- **Afecta a:** Minibús ES, IT y PT.
- **Quién:** pendiente.
- **Estado:** propuesta.

## D-005 · 2026-10-10 · Extensiones 2114, 2115 y 2119 → movida a C-001
Afecta a varios casos: ver `docs/decisiones.md` de la raíz.

## D-004 · antes del 10/10/2026 · Nuevas versiones de ES con prolongaciones y consultas (v19, v21, v22)
- **Qué:** se añaden el módulo «Prolongación y consultas» (herramientas `consultas_alquiler` e
  `informacion_oficina`), los ajustes de voz y de Palma, las respuestas validadas y el horario de
  la cola de Gestión.
- **Por qué:** resolver consultas del alquiler sin transferir.
- **Nota:** el 10/10, 70 de 133 llamadas de ES entraron por estas versiones aunque la publicada
  es la v17. Hay que decidir cuál es la buena y dejar una sola en producción.
- **Estado:** en prueba (sin publicar).

## D-003 · antes del 10/10/2026 · Horario 08:00–23:00 y modo virtual (ES v17, publicada)
- **Qué:** amplía el horario de atención y añade el modo virtual.
- **Estado:** aplicada en ES v17.

## D-002 · antes del 10/10/2026 · `buscar_punto_de_encuentro` es un cambio de módulo, no una consulta
- **Qué:** la herramienta devuelve siempre vacío (Data null, SUCCESS). La lista de puntos de
  encuentro vive en el prompt del nodo «Punto de encuentro».
- **Por qué:** comprobado en 7 transcripciones: el bot da el punto correcto.
- **Consecuencia:** los campos del extract `herramientas_con_error=buscar_punto_de_encuentro` e
  `invento_informacion=si` son falsos positivos del analizador (el 08/10 salieron en 129 y 115 de
  278 llamadas).
- **Estado:** aplicada.

## D-001 · antes del 10/10/2026 · El analista de calidad es de solo lectura
- **Qué:** la rutina diaria no modifica workflows ni runs ni escribe en RingCentral. Solo escribe
  en la colección `informes` del artefacto de Minibús.
- **Por qué:** evitar cambios en producción sin revisión humana.
- **Estado:** aplicada.
