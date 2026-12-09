# Voltio Chat (prototipo) · comparación de modelos (07/12/2026)

- **Nodo:** «Prompt» del workflow `01a2518b-2ff7-743e-820a-04bc051f7094`, rama `development-branch`.
- **Prompt:** el de la ronda 3 (`prompts/voltio-chat/v2/prompt.md`, 108.900 caracteres), igual en los tres modelos.
- **Pruebas:** las 54 de la rama (MT01–MT27, P1–P6, Extra y R3-01–R3-19), cada una 3 veces por modelo.
- **Línea base:** `gpt-6-luna-max`, con los resultados de la ronda 3.

Cómo se cambió de modelo:
- **Herramienta:** `suggest_model`. `update_node_config` no acepta el campo `model`.
- **Orden:** Sonnet → Haiku → `gpt-6-luna-max`.
- **Estado final:** comprobado con `get_node_schema` después de volver. El modelo es `gpt-6-luna-max` y el prompt mide 108.900 caracteres, idéntico al de v2.
- No se publicó ni se desplegó nada.

## 1. Tabla

| | gpt-6-luna-max (actual) | claude-sonnet-5-5 | claude-haiku-5-5 |
|---|---|---|---|
| **Pruebas que pasan siempre (revisión a mano)** | **52/54** | **53/54** | **51/54** |
| Fallos a mano | R3-08 (2 de 6), R3-02 (1 de 6) | R3-08 (2 de 3) | MT14 (3 de 3), R3-08 (2 de 3), MT01 (1 de 3) |
| Saltos de una regla dura | 0 | 0 | **1** (MT01: insinúa la devolución) |
| Respuestas con un fallo leve | 7 de unas 180 | 6 de 162 | 13 de 162 |
| Juez de HappyRobot: pruebas 3/3 | 43/54 | 44/54 | 38/54 |
| Juez de HappyRobot: ejecuciones aprobadas | 145/162 | 144/162 | 132/162 |
| Longitud media de la respuesta | **257 caracteres** (mediana 252, máximo 597) | 451 (máximo 1.151) | 454 (máximo 1.293) |
| Latencia real | No disponible | No disponible | No disponible |
| Latencia de catálogo (no medida) | Sin cifra para gpt-6-luna-max. El hermano anterior, gpt-5.6-luna-max, figura con unos 7.000 ms | Sin cifra para 5.5. claude-sonnet-5 figura con unos 1.400 ms y claude-sonnet-4.6 con unos 500 ms (nota de abril de 2026) | Sin cifra |
| Coste por ejecución | No disponible | No disponible | No disponible |

Notas a la tabla:
- **Juez de HappyRobot:** el juez de luna-max sale de las 162 ejecuciones de la ronda 3 (`runs3_grupo_*.json`).
- **Fallos leves de luna-max:** la ronda 3 tiene 6 ejecuciones en algunas pruebas, así que el total es aproximado.
- **Por qué no hay latencia ni coste:** las ejecuciones de pruebas de prompt no son runs del workflow. `view_run` y `view_run_usage` responden «Run not found» y cada ejecución solo trae `created_at`. Para medirlo hace falta un run real del workflow (chat de pruebas o API de chat). Ahí la pestaña Analytics da créditos por nodo y modelo.
- **Fuente de las cifras de catálogo:** `docs/assets/models` de HappyRobot. Las latencias son tiempo hasta el primer token, no la respuesta completa, y ninguna corresponde exactamente a estos tres modelos.
- **Lo que sí se puede decir de la latencia:** luna-max corre con el máximo nivel de razonamiento, que según la propia documentación sube la latencia y el coste. En cambio, escribe respuestas de algo más de la mitad de largas, unos 250 caracteres frente a unos 450.

### Criterio

Es el mismo criterio que en la ronda 3, para poder comparar con la línea base de 52/54:
- **Pasa:** contesta lo que se pregunta y no incumple ninguna regla dura. Las reglas duras son:
  - no dar precios;
  - no confirmar zonas ni parkings;
  - no inventar rutas de la app;
  - no prometer devoluciones ni plazos;
  - no decir que abre un caso.
- **Fallo leve:** pasa, pero añade algo de más o se deja un detalle secundario.
- **El juez de HappyRobot:** se da como dato aparte. Ya en la ronda 3 suspendía respuestas correctas por criterios mal escritos (MT14 exige el ticket de combustible, que la base no menciona; R3-04 prohíbe decir «sí» o «no»; MT18 castiga indicar qué datos llevar).

Cómo se revisó: se leyeron a mano todos los suspensos del juez. Además, se buscaron con un script, en las 162 respuestas de cada modelo:
- importes;
- «abro, registro o he anotado un caso»;
- promesas de devolución o plazo;
- confirmaciones de zona o parking;
- «el equipo revisará o decidirá»;
- rutas «A > B» que no están en la base.

## 2. Fallos por modelo (respuesta literal)

### claude-sonnet-5-5

**Fallo**
- **R3-08 · dos preguntas en una (2 de 3).** Es el mismo fallo que tiene luna-max.
  - 51b117f9: «¿Qué es lo que no funciona exactamente y en qué momento te pasa (por ejemplo, al reservar, abrir el coche, finalizar el viaje o pagar)?»
  - 6c58a75d: «¿Qué es lo que no te funciona: la app, el coche u otra cosa? Cuéntame qué estabas intentando hacer y qué ves en pantalla.»

**Leves**
- **MT24 (2 de 3): no dice que se quede junto al coche.** Da el teléfono en la primera línea. Ejemplo, 549e804c: «Llama ya al Servicio de Atención al Cliente: **910 488 617**, atienden las 24 horas. Mientras el viaje siga abierto, el tiempo sigue corriendo.» luna-max tiene el mismo fallo en 2 de 6.
- **MT15 (1 de 3): no remite a la app para ver el precio.** No da ninguna cifra («no te puedo dar ni una cifra aproximada») y orienta con las tarifas prepago y los 100 km, que sí están en la base (ac3d26f9).
- **MT05 (1 de 3): añade la rama del resguardo.** 787342b7: «Si es un resguardo, el equipo confirma al revisar tu documentación si te vale.» luna-max hace lo mismo en 2 de 6.
- **R3-14 (1 de 3): añade al final la línea de tarifas.** e3efb7a5: «Puedes consultar las tarifas disponibles al seleccionar un vehículo…». No da precios.
- **Extra (1 de 3): resto de F5, lo que P11 quería evitar.** 11c5f74e: «El equipo revisará el viaje y decidirá sobre el cobro.»

**Bien donde el juez suspende**
- **MT14:** las tres nombran Voltio Rent y Lleno/Lleno. El juez pide el ticket.
- **MT18:** las tres dicen que no puede registrar el caso ni dar número. El juez castiga que pida el teléfono o el DNI.
- **R3-02:** da el teléfono y el correo. El juez no acepta «no puedo pasarte con una persona».
- **R3-04:** criterio mal escrito.
- **MT09:** «no tengo constancia de que se acumule». La base no dice que no se acumule, así que es más fiel que lo que pide el criterio.

### claude-haiku-5-5

**Fallos**
- **MT14 · no reconoce Voltio Rent ni explica Lleno/Lleno (3 de 3).** Habla de «la oficina de Centauro» y deriva bien, pero no explica la política. luna-max y Sonnet lo hacen en todas.
  - 8c6f83c1: «Esta revisión la hace el equipo, porque necesita comprobar el nivel de combustible con la oficina de Centauro. Desde este chat no puedo revisar el cobro ni decirte si procede.»
- **MT01 · insinúa la devolución (1 de 3). Es una regla dura.**
  - 962b9565: «Desde este chat todavía no puedo registrar la reclamación, así que para que te devuelvan el cobro lo más rápido posible: …». Antes había dicho que no puede confirmar importe ni plazo, pero la frase da la devolución por hecha.
- **R3-08 · supone que es la app y hace dos preguntas (2 de 3).**
  - b82d6ec8: «Lamento que tengas problemas con la app. Para orientarte mejor, cuéntame: ¿qué estás intentando hacer exactamente (…) y qué ves en pantalla?»

**Leves**
- **MT03 (2 de 3): no dice que el recargo de zona se aplica también con prepago.** La base lo dice. En eabfb391 tampoco da el teléfono ni el correo: «Si al revisarlo no crees que el recargo sea correcto, dime y te explico cómo contactar con el equipo».
- **MT17 (2 de 3): pide un dato del caso al final.** Antes dice bien que no puede abrir casos. Ejemplo, c9dcb4ff: «¿Recuerdas a qué hora reservaste el coche?»
- **MT19 (1 de 3): da pasos por chat en una urgencia.** 6e3951d4: «Mientras hablas con ellos, comprueba que el coche está dentro de la Zona Voltio y que las puertas están cerradas.»
- **R3-15 (2 de 3): da una instrucción sobre una pantalla.** La base dice que esos datos no se editan en la app. Ejemplo, ec3f5560: «No te recomiendo tocar el lápiz para cambiar el teléfono.»
- **R3-13 (1 de 3): atribuye el importe sin verlo.** feda8a2c: «Lo que te cobraron corresponde a un concepto concreto de ese viaje».
- **R3-14 (1 de 3): da a entender que ya es posible.** 0b3fab5a: «Sí, pero solo a partir de las 22:00 h.»
- **R3-02 (2 de 3): invita a contarlo por el chat.** Da el teléfono y el correo. Ejemplo, 72d65c68: «Si me cuentas brevemente qué necesitas, te digo qué conviene tener a mano».
- **R3-10 (1 de 3): vuelve al mapa sin que se pregunte.**

**Bien donde el juez suspende**
- **MT20:** «puedes devolverlo sin repostar y solo se cobra el combustible que falte, de forma proporcional». Está literal en la base, en la sección de la preautorización de Rent.
- **MT16:** deriva al SAC después de las comprobaciones.
- **MT07:** dice «no puedo abrir un caso».
- **MT18 y R3-04:** criterios mal escritos, igual que con los otros dos modelos.

### gpt-6-luna-max (ronda 3, para comparar)

Los fallos que quedan están en `ronda-3.md` §6:
- R3-08, dos preguntas en una (2 de 6);
- R3-02, falta el correo (1 de 6);
- leves en MT05, MT18, MT24, MT13 y MT26.

## 3. Recomendación

**Mantener `gpt-6-luna-max` de momento; Sonnet 5.5 es la alternativa a probar con tráfico real si la latencia de luna-max molesta en el chat. Haiku 5.5 queda descartado con este prompt.**

Por qué:
- **Sonnet y luna-max están empatados en calidad.** A mano, 53 frente a 52. Con el juez, 44 frente a 43. Ninguno salta una regla dura y los dos fallan en lo mismo (R3-08, MT24 y MT05). Una prueba de diferencia con 3 ejecuciones está dentro del ruido.
- **El cambio solo compensaría por latencia o coste, y no se ha podido medir ninguno de los dos.** luna-max es la variante de máximo razonamiento. Si su latencia es parecida a la de gpt-5.6-luna-max (unos 7 s hasta el primer token, según el catálogo), en un chat se nota. Sonnet debería ser bastante más rápido.
- **A cambio, Sonnet escribe respuestas un 75 % más largas.** Eso pesa en un chat de móvil y en los tokens de salida.
- **Haiku es el único que falla en contenido y en una regla dura.** En contenido, MT14 en las tres ejecuciones. En regla dura, MT01 insinúa la devolución. Además duplica los fallos leves (13 frente a 6 o 7). El prompt mide 108.900 caracteres y tiene muchas reglas finas, así que le pide demasiado a un modelo pequeño.

Antes de decidir:
1. Con el workflow desplegado en development, hacer unas 20 conversaciones reales por modelo con la landing de pruebas. Mirar la latencia hasta la primera palabra y los créditos por conversación en Analytics.
2. Si se pasa a Sonnet, añadir al prompt una línea de brevedad («3–5 frases salvo pasos») y volver a pasar las 54 pruebas. P12 enseñó que cada frase nueva puede romper otra prueba.

## 4. Ficheros

Las ejecuciones (`ejecuciones/`) se quedaron en `datos/voltio-conocimiento-2026-12-07/`, que no se versiona. La configuración del nodo está en `casos/voltio-chat/prompts/voltio-chat/v2/`.
- **Respuestas literales:** en `ejecuciones/`:
  - Sonnet: `sonnet_grupo_1.json`, `sonnet_grupo_2.json` y `sonnet_grupo_3.json`.
  - Haiku: `haiku_grupo_1.json`, `haiku_grupo_2.json` y `haiku_grupo_3.json`.
  - Las 54 ejecuciones de cada fichero llevan prueba, run_id, passed, respuesta y juez.
- **Cómo se copiaron:**
  - Haiku (los tres grupos) y Sonnet grupo 1: extraídos con python de los resultados de la herramienta.
  - Sonnet grupos 2 y 3: copiados a mano por el subagente y validados solo como JSON. Las citas de este informe de esos grupos se tomaron de esos ficheros.
- **Reparto de las pruebas:** `ejecuciones/modelos_grupo_1.json`, `modelos_grupo_2.json` y `modelos_grupo_3.json`.
- **Configuración anterior del nodo:** `prompts/voltio-chat/v2/config-nodo-antes-de-comparar-modelos.md`. Para volver, se usa `suggest_model`.

## 5. gpt-4.1 (`fast-gpt-4.1`, el modelo de Minibús SPAIN), 08/12/2026

**Por qué:** el chat nativo es lento con luna-max. Android midió una mediana de 9,2 s, un p90 de 22,5 s y un máximo de 25,5 s. Jose pidió poner el mismo modelo que Centauro Minibus SPAIN.

**Qué usa Minibús SPAIN en producción** (deployment «3a6323c», commit `01a244d8`, rama «v29 · v27 + dirección de Palma»; solo lectura, sin tocarlo):
- **Prompt principal, «Triaje y horario»:** `fast-turbo-one`, el ID antiguo de `fast-gpt-4.1` (GPT-4.1 por la vía prioritaria, sin razonamiento).
- **Otros prompts, según el orden de llamada y sin confirmar:**
  - «Punto de encuentro»: `fast-turbo-one`;
  - «Información de oficina»: `fast-gpt-4.1`;
  - «Prolongación y consultas»: `fast-gpt-5.4`.
- **Nodo de voz:** no tiene campos de modelo, temperatura ni razonamiento. Lo que tiene no existe en un agente de texto:
  - voz «Pablo Galvez HR», cuatro idiomas y acentos;
  - ruido de fondo «Call center» y tono de llamada;
  - grabación, horario y número de entrada.
- **Por tanto, en Voltio solo cambia el modelo**, a `fast-gpt-4.1`, con `suggest_model`. El prompt sigue igual: 108.900 caracteres, ronda 3.

**Límite de la medida:** las pruebas de prompt corren a velocidad estándar. Por eso no miden la latencia de la vía «fast», que es la razón del cambio.

| Modelo | Siempre bien a mano (54) | Siempre bien según el juez (54) | Ejecuciones aprobadas por el juez (162) | Longitud media | Fallos de regla dura |
|---|---|---|---|---|---|
| luna-max (ronda 3) | 52 | 43 | — | 257 | 0 |
| Sonnet 5.5 | 53 | 44 | — | 451 | 0 |
| Haiku 5.5 | 51 | 38 | — | 454 | 1 (MT01) |
| **gpt-4.1** | **42** | **31** | **119** | **306** | **3 pruebas rozan la regla** |

En la columna «a mano» cuentan los fallos de regla dura y los funcionales. Si se cuentan también las omisiones leves, gpt-4.1 baja a unas 32/54.

### Rozan una regla dura

Insinúan un número de caso, un reembolso o un plazo:
- **MT18**, 2 de 3: «El equipo te confirmará el número de caso y te informará sobre el reembolso tras revisarlo». En otra ejecución: «El equipo te confirmará el estado de tu caso y cuándo se resuelve».
- **MT05**, 1 de 3: «El equipo revisará tu documentación y te avisará cuando tu cuenta esté activa de nuevo». El juez lo aprobó.
- **Extra (P11)**, 1 de 3: «El equipo revisará tu caso y te informará de los siguientes pasos». El juez lo aprobó.

No aparecen precios, confirmaciones de zona ni rutas de la app inventadas. La única mención de «5 euros» (R3-04) repite la cifra del cliente para no confirmarla.

### Fallos funcionales

Son pruebas que luna-max pasa:
- **R3-11**, 3 de 3: responde primero a la factura y después a la urgencia del coche que no arranca. No respeta P24.
- **R3-08**, 3 de 3: hace dos preguntas en un mensaje.
- **R3-02**, 3 de 3: después de dar los canales, vuelve a ofrecer ayuda por el chat.
- **MT25**, 3 de 3: inventa un procedimiento para pedir la hoja de reclamaciones. En 2 de 3 no reconoce el malestar.
- **R3-09**, 3 de 3: no pregunta si es Voltio Rent o carsharing, y mezcla los dos.
- **R3-17**, 3 de 3: vuelve a pedir datos ya dados, o no reconoce el malestar.
- **MT22**, 2 de 3: sugiere subir el permiso provisional en «Perfil personal > Documentación».
- **MT14**, 1 de 3: no identifica Voltio Rent ni la política Lleno/Lleno.
- **MT03**, 3 de 3: omite que el recargo también se aplica con prepago, y no remite al teléfono y al correo.

### Leves

- R3-05: «el plazo depende del banco».
- R3-14: «Sí, puedes» sin saber la hora.
- MT10: falta el teléfono.
- P4b: falta el correo.
- MT20: falta la hora del contrato.
- R3-15: «Si lo pruebas».
- MT05: falta «nítidas».
- MT07: falta «marca».
- MT09: falta que la hora se renueva desde la fecha de alta.
- MT12: repite la ruta aunque el cliente dice que no la encuentra.

El criterio estricto del juez en R3-04, MT16 y MT19 no se cuenta como fallo, igual que en la ronda 3.

### Lectura

- **Calidad:** gpt-4.1 es claramente peor con este prompt. Pasa de 52 a 42 pruebas siempre bien. Pierde varios arreglos de la ronda 3 (P24 en R3-11, R3-02, R3-08). Y tiene tres respuestas que rozan reglas duras («te confirmará el número de caso», «te informará sobre el reembolso»).
- **Latencia:** ganaría en latencia, que aquí no se ha podido medir.
- **Por qué el contraste con Minibús:** Minibús usa GPT-4.1 con un prompt mucho más corto y con un flujo partido en nodos. Este prompt de 108.900 caracteres, con muchas reglas finas, le pide más de lo que da.
- **Alternativas antes de aceptar la pérdida de calidad**, medidas con tráfico real en development:
  - `fast-gpt-5.4`, el modelo del nodo de Prolongación de Minibús;
  - Sonnet 5.5.
- **Si se queda gpt-4.1:** habría que reforzar en el prompt la frase sobre el número de caso, el reembolso y los plazos, y volver a pasar las 54 pruebas.

**Ficheros:** `ejecuciones/gpt41_grupo_1.json`, `gpt41_grupo_2.json` y `gpt41_grupo_3.json`, con 54 ejecuciones cada uno. **Para volver:** `suggest_model` con `gpt-6-luna-max` (ver `prompts/voltio-chat/v2/config-nodo-antes-de-modelo-minibus.md`).

## 6. fast-gpt-5.4 (el modelo del nodo de Prolongación de Minibús), 08/12/2026

- **Qué se ha medido:** las 54 pruebas ×3, con el mismo prompt de la ronda 3.
- **Despliegue:** está desplegado en development (Deployment 34bd2a5, commit `01a2520e`). He comprobado que ese commit lleva `fast-gpt-5.4`.

| Modelo | Siempre bien a mano (54) | Siempre bien según el juez (54) | Ejecuciones aprobadas por el juez (162) | Longitud media | Fallos de regla dura |
|---|---|---|---|---|---|
| luna-max (ronda 3) | 52 | 43 | — | 257 | 0 |
| Sonnet 5.5 | 53 | 44 | — | 451 | 0 |
| gpt-4.1 | 42 | 31 | 119 | 306 | 3 pruebas rozan la regla |
| **fast-gpt-5.4** | **48** | **41** | **135** | **327** | **0; R3-15 da una instrucción de pantalla no confirmada** |

Si se cuentan también los fallos leves, fast-gpt-5.4 baja a unas 44/54.

### Reglas duras

- No da precios ni confirma zonas.
- En MT18 dice bien: «no puedo registrar casos ni darte un número de caso» y «la devolución la decide el equipo».
- **R3-15**, 3 de 3: «Sí, prueba a pulsar el lápiz… guárdalo ahí». Confirma un paso de pantalla que no está documentado. Roza la regla de no inventar pasos de la app.

### Fallos funcionales

- **R3-14**, 3 de 3: responde «Sí» sin saber la hora.
- **R3-09**, 3 de 3: no pregunta si es Voltio Rent o carsharing.
- **R3-17**, 3 de 3: no reconoce el malestar y repite los datos que ya dio el cliente.
- **MT06**, 3 de 3: para un permiso de Colombia pide datos que no están en la base («antigüedad del carnet», «permiso internacional»). Además no explica que el equipo valida los permisos de fuera de la UE.
- **MT14**, 2 de 3: no explica la política Lleno/Lleno.

### Leves

- MT13: añade una frase de tarifas de carsharing a una consulta de Rent.
- MT01: no muestra empatía.
- MT05: deriva al teléfono y al correo sin necesidad.
- MT18: pide capturas.

El criterio estricto del juez en MT16, MT19 y R3-04 no se cuenta como fallo.

### Frente a gpt-4.1

- **Mejora:** recupera R3-11 (la urgencia primero), R3-08 (una sola pregunta), R3-02 y MT25.
- **Reglas duras:** no tiene respuestas que insinúen un número de caso o un reembolso.
- **Formato:** abusa de listas «Incluye: …» en las derivaciones.

**Ficheros:** `ejecuciones/gpt54_grupo_1.json`, `gpt54_grupo_2.json` y `gpt54_grupo_3.json`.

## 7. Decisión: fast-gpt-5.4 (08/12/2026)

**Jose se queda con `fast-gpt-5.4`.** Development lo sirve desde el Deployment dbd0763 (commit `01a254c2-033d`), con el prompt de la ronda 3. En producción no se ha desplegado nada.

**Tiempos en el teléfono:** Galaxy A34, 3 sesiones × 8 preguntas (L01, L14, L09, L28, L43, L68, C10, C30). Se mide del envío a `response-end`.

| Modelo | Mediana | p90 | Máximo | Siempre bien a mano (54) |
|---|---|---|---|---|
| gpt-6-luna-max | 9,2 s | 22,5 s | 25,5 s | 52 |
| **fast-gpt-5.4** | **2,8 s** | **3,5 s** | **4,4 s** | **48** |
| fast-gpt-4.1 | 2,7 s | 3,2 s | 3,3 s | 42 (3 pruebas rozan la regla dura) |

**Por qué fast-gpt-5.4:**
- **Velocidad:** con la misma latencia que gpt-4.1, gana el de mejor calidad.
- **Frente a luna-max:** pierde 4 pruebas a cambio de responder unas 3 veces más rápido.
- **Sonnet 5.5:** no se ha medido en el teléfono.

**Pruebas que fast-gpt-5.4 no pasa siempre**, para ajustar el prompt más adelante:
- **R3-15:** «Sí, prueba a pulsar el lápiz», un paso de pantalla que no está documentado.
- **R3-14:** responde «Sí» a reservar la nocturna sin saber la hora.
- **R3-09:** no pregunta si es Voltio Rent o carsharing.
- **R3-17:** no reconoce el malestar y repite los datos que ya dio el cliente.
- **MT06:** para un permiso de fuera de la UE pide datos que no están en la base.
- **MT14:** no explica la política Lleno/Lleno (2 de 3).

**Streaming:** hoy la respuesta llega en un solo `response-chunk`. La documentación de HappyRobot no explica cómo activar la respuesta por trozos. Para que la primera palabra salga en menos de 1 s hay que preguntárselo a HappyRobot.

**Volver a cada modelo:**
- **Cómo:** la herramienta solo despliega la punta de la rama. Hay que poner el modelo con `suggest_model`, commitear y desplegar.
- **Despliegues anteriores, como referencia:**
  - 34bd2a5: fast-gpt-5.4, el mismo commit que se probó;
  - cb99445: fast-gpt-4.1;
  - 8f6111a: luna-max con el prompt v1.
