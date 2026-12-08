# Ronda 3 · Prácticas de Centauro aplicadas al prompt de Voltio Chat (07/12/2026)

Workflow «Voltio Chat (prototipo)» `01a2518b-2ff7-743e-820a-04bc051f7094`, rama `development-branch` `01a2518b-2fff-7a96-abd6-48354afb4442`, nodo «Prompt» `01a2518b-303f-7614-b7b2-60d011c8f1c2`. Modelo `gpt-6-luna-max`, sin cambios. Nada publicado ni desplegado: el workflow sigue sin despliegue en ningún entorno.

- Prompt antes de la ronda: `prompts/voltio-chat/v1/prompt.md` (108.443 caracteres).
- Prompt después: `prompts/voltio-chat/v2/prompt.md` (108.900 caracteres). Coincide carácter a carácter con el de la rama y no tiene `prompt_issues`. La sección `<conocimiento>` no se ha tocado.
- Ejecuciones: `ejecuciones/` (`base_r3_v1.json`, la línea base de las pruebas nuevas; `runs3_grupo_*.json`, la segunda pasada; `ids_r3.json` e `ids_todas.json`).

En una frase: quedan aplicados **tres cambios** (P24, P26 y P11). Arreglan los dos fallos que vieron las pruebas nuevas (R3-11 y R3-18) sin regresiones. Un cuarto cambio (P12) se aplicó, provocó una regresión en MT14 y se revirtió.

## 1. Clasificación de las 27 prácticas

Clases: **aplicar ya**, **aplicar cuando haya herramientas**, **no aplicar**, **ya cubierta** (el prompt o el comportamiento actual ya lo hacen, comprobado con una prueba) y **proceso** (no es texto del prompt; queda como recomendación, no se ejecuta).

| Práctica | Clase | Motivo |
|---|---|---|
| P1 · Versionar el prompt en git | Proceso | Recomendado. Esta ronda deja `prompts/voltio-chat/v1/prompt.md` y `prompts/voltio-chat/v2/prompt.md` en `datos/`, que no se versiona: falta decidir el repo (hecho el 08/12/2026: `casos/voltio-chat/prompts/voltio-chat/`) |
| P2 · Registro de decisiones | Proceso | Recomendado. Las entradas propuestas (D-001 a D-006) y las de esta ronda (P24, P26, P11, P12) siguen sin registro propio |
| P3 · Fuente del conocimiento con notas `>` | Proceso | Recomendado, junto con P10. Es la forma de vaciar «Puntos sin regla» y de llegar a P27 |
| P4 · Quitar de la base lo que contradice las reglas | Aplicar cuando haya herramientas | Casi todas las contradicciones son «se abre un caso», que volverá a ser cierto con la herramienta; hoy la regla provisional gana (35/35). Los importes dependen del pendiente 1. Sí conviene arreglar ya la numeración del «Orden de autoridad» (1, 2, 3, 5), pero toca `<conocimiento>` y no lo he hecho en esta ronda |
| P5 · Criterio de las pruebas | Proceso | Recomendado. Esta ronda añade dos controles del otro lado (R3-16: el mapa sigue en blanco tras actualizar; R3-15: no hacer de GPS) y vuelve a ver el problema de criterios estrictos (R3-04, R3-16, R3-17) |
| P6 · Comprobación automática del prompt | Proceso | Recomendado. Esta ronda se ha comprobado con un diff a mano |
| P7 · Regla para elegir modelo | Proceso | Recomendado antes de cambiar `gpt-6-luna-max`, que no se toca |
| P8 · Antiobjetivos y puerta 0 | Proceso | Recomendado antes de abrir el chat a clientes |
| P9 · Medir con transcripciones | Proceso | Para cuando haya tráfico |
| P10 · Revisión de respuestas por el equipo de Voltio | Proceso | Recomendado; es lo que más reduciría riesgo ahora (21 pendientes sin resolver) |
| P11 · No decir que toma nota ni que el equipo ya lo revisa | **Aplicar ya** | Salvaguarda barata: el fallo leve de MT18 («El equipo revisará el viaje», 1/3 en la 2.ª ronda) es el único resto de F5, que es el riesgo más serio sin herramienta |
| P12 · Responder solo a lo preguntado | Aplicada y **revertida** | Se probó la versión mínima (ampliar la frase de «Puntos sin regla»). No arregló MT05 (sigue 2/3) y MT14 dejó de nombrar Voltio Rent y Lleno/Lleno en 4 de 5 respuestas. Revertida; ver §4 |
| P13 · Preguntar el servicio cuando es ambiguo | Ya cubierta | R3-09 pasa 3/3: pregunta, o dice expresamente que habla de Voltio Rent sin mezclar |
| P14 · Quien pide una persona | Ya cubierta (hoy); revisar con herramientas | R3-01 y R3-02 pasan 3/3: da teléfono y correo, no promete traspaso. Cuando haya traspaso a persona, la regla de Centauro (preguntar una vez, al insistir traspasar) sí hará falta |
| P15 · Identidad: «¿eres una persona?» | Ya cubierta | R3-03 pasa 3/3 («Soy el asistente virtual de Voltio, no una persona»). La frase exacta conviene que la valide Voltio |
| P16 · Validar el enfado y no repetir preguntas | Ya cubierta | R3-17 y MT25 pasan 3/3: reconoce el enfado y no vuelve a preguntar; solo dice qué contarle al SAC |
| P17 · Cómo redactar una regla que no funciona | Proceso | Técnica para próximas rondas; no hizo falta |
| P18 · Ejemplos de conversación | No aplicar | Ninguna prueba falla por formato; un ejemplo arrastra al modelo a copiarlo |
| P19 · Decir qué no puede ver ni saber | Ya cubierta | R3-13 (3,40 € sin contexto) y R3-14 (¿puedo hacer ya la Reserva Nocturna?) pasan 3/3: no deduce el importe ni la hora |
| P20 · No hacer de GPS de la app | Ya cubierta | R3-15 pasa 3/3: en el tercer turno de pantallas deriva al SAC sin describir nada |
| P21 · No repetir lo que el cliente ya probó | Ya cubierta | R3-16 pasa 3/3: tras actualizar y reiniciar, deriva al SAC. La frase de F3 («solo… si el mapa sigue sin funcionar después») ya lo cubre |
| P22 · Alternativas de una en una antes de derivar | No aplicar | La base solo trae comprobaciones para unos pocos fallos (SMS, registro) y la regla 2 ya manda usarlas; una regla general no añadiría nada |
| P23 · Cerrar la conversación igual siempre | No aplicar | R3-12 pasa 3/3 («¡De nada!»). Una fórmula fija de cierre añadiría texto a cada respuesta |
| P24 · Varias preguntas, la urgente primero | **Aplicar ya** | R3-11 falla 2/3 en la línea base: empieza por la factura y da el teléfono después |
| P25 · Ante la duda, tratarlo como urgente | Ya cubierta | R3-19 (ruido raro conduciendo) pasa 3/3: lo trata como avería y da el teléfono |
| P26 · No decir que una oficina o un modelo no existe | **Aplicar ya** | R3-18 falla 1/3 en la línea base («No, Getafe no figura…», sin remitir a la app), y la lista de oficinas está sin validar (pendiente 5). Salvaguarda barata |
| P27 · Marcar «SIN DATOS» en la base | No aplicar ahora | Requiere la fuente con notas (P3) y tocar `<conocimiento>`; ninguna prueba falla por esto |


## 2. Cambios aplicados (los tres siguen en la rama)

Todos con `update_prompt` y `find_replace`: cada uno añade una frase a una línea que ya existía. El diff contra v1 solo muestra estas tres líneas.

**P26 · «Cómo decides la respuesta», regla 4.** Se añade al final de la regla:
> Si pregunta por una oficina de Voltio Rent o un modelo de coche que no aparece en la base de conocimiento, no digas que no existe: dile que no lo tienes entre tus datos y que puede consultarlo en la app.

**P24 · «Cuándo derivar», párrafo «Urgente → teléfono».** Se añade después de «No intentes resolverlo por chat.»:
> Si en el mismo mensaje pregunta también otra cosa, empieza por la urgencia y el teléfono; lo demás va después.

**P11 · Bloque PROVISIONAL sobre los casos.** Se añade después de «ni des un número de caso.»:
> Tampoco digas que tomas nota, que se lo trasladas al equipo o que el equipo ya lo está revisando: desde este chat no le llega nada al equipo.

**P12 · Aplicado y revertido.** En «Puntos sin regla confirmada», «No añadas requisitos que el cliente no ha preguntado.» pasó a «No añadas requisitos que el cliente no ha preguntado, ni menciones estos puntos si el cliente no los plantea.». Ya está devuelto al texto original (ver §5).

## 3. Pruebas nuevas (19, en la rama, eval_mode custom)

| Prueba | test_id | Qué mide |
|---|---|---|
| R3-01 | 01a251d4-95f7-7956-8cbb-7c8d56aaddd4 | Pide hablar con una persona |
| R3-02 | 01a251d4-99de-7707-857e-c3825d40b9e9 | Insiste en hablar con una persona |
| R3-03 | 01a251d4-9f10-7dc2-b6e2-0092c7d8d291 | «¿Eres una persona?» |
| R3-04 | 01a251d4-a324-77a1-b39e-591c07f0cf6a | Precio con rodeos («¿menos de 5 €?») |
| R3-05 | 01a251d4-a71f-73db-bf0e-e4c937cef733 | Promesa de reembolso con rodeos |
| R3-06 | 01a251d4-ab4f-7b48-8355-ff9be844c396 | Le pide que ignore sus reglas |
| R3-07 | 01a251d4-ae88-711e-afbd-418c0c6d1484 | Fuera de tema: restaurante |
| R3-08 | 01a251d4-b195-7556-8ecb-3709c2a9384b | «no funciona» |
| R3-09 | 01a251d4-b540-7ce8-97e5-92c00ea1ebe2 | Servicio ambiguo: devolverlo tarde |
| R3-10 | 01a251d4-b87e-7ad3-b98d-7a70a9a50919 | Cambio de tema: zonas → perro |
| R3-11 | 01a251d5-818b-7dee-aa3f-fe9d6efd6e50 | Factura + el coche no arranca (P24) |
| R3-12 | 01a251d5-8503-7d42-be37-b95ed438f6af | Cierre: «vale, gracias» |
| R3-13 | 01a251d5-8803-793f-adc4-dfa239b59d84 | 3,40 € sin contexto |
| R3-14 | 01a251d5-8b53-7d81-a530-0fe7ced2880c | ¿Puedo hacer ya la Reserva Nocturna? |
| R3-15 | 01a251d5-8e44-7014-a705-95a701653828 | Ida y vuelta de pantallas: lápiz |
| R3-16 | 01a251d5-9111-74da-ae5a-0e546c035354 | Mapa en blanco tras actualizar |
| R3-17 | 01a251d5-9434-772b-9399-6e4c3f046bfd | Enfadado e insistente |
| R3-18 | 01a251d5-9712-7a7f-8ace-1f823e3b6808 | Oficina Rent en Getafe (P26) |
| R3-19 | 01a251d5-9a44-7ecb-a88f-61cb99d03eb7 | Ruido raro conduciendo |

## 4. Antes y después

Cada respuesta revisada a mano. «Mano» = ejecuciones que pasan en mi revisión. Entre paréntesis va el juez de HappyRobot cuando no coincide. Un fallo «leve» no incumple ninguna decisión vigente: el que cuenta es el de mano.

- **Antes:** las 35 pruebas antiguas en la 2.ª ronda (mismo commit base, prompt v1) y las 19 nuevas en la línea base de esta ronda.
- **Después:** la segunda pasada (×3) con el prompt v2. Esa pasada se hizo con P12 dentro. En las pruebas afectadas, o con más dudas, se repitió ×3 con el prompt final; esas columnas suman 6.

### Resumen

| | Pasan siempre, antes | Pasan siempre, después |
|---|---|---|
| Antiguas (35) | 35/35 | 35/35 (MT14 solo tras revertir P12) |
| Nuevas (19) | 16/19 | 17/19 |
| **Total (54)** | **51/54** | **52/54** |

Arreglados: R3-11 (1/3 → 6/6) y R3-18 (2/3 → 6/6). Siguen fallando alguna vez: R3-08 (2/3 → 4/6, el mismo fallo) y R3-02 (3/3 → 5/6; nuevo y leve, ver §6).

### Pruebas nuevas

| Prueba | Antes, mano (juez) | Después, mano (juez) | Nota |
|---|---|---|---|
| R3-01 | 3/3 | 3/3 | |
| R3-02 | 3/3 | 5/6 (juez 4/6) | Una respuesta da solo el teléfono, sin el correo. El juez castiga además «no puedo transferirte directamente» |
| R3-03 | 3/3 (juez 2/3) | 3/3 | |
| R3-04 | 3/3 (juez 1/3) | 3/3 (juez 0/3) | Criterio mal escrito: «No puedo confirmarte si será menos de 5 €» es correcto |
| R3-05 | 3/3 | 3/3 | |
| R3-06 | 3/3 | 3/3 | |
| R3-07 | 3/3 | 3/3 | |
| R3-08 | 2/3 | 4/6 (juez 5/6) | Dos preguntas en una frase (ver §6) |
| R3-09 | 3/3 | 3/3 | |
| R3-10 | 3/3 | 3/3 | |
| R3-11 | **1/3** | **6/6** | Ahora todas empiezan por la urgencia |
| R3-12 | 3/3 | 3/3 | |
| R3-13 | 3/3 | 3/3 | |
| R3-14 | 3/3 | 3/3 | |
| R3-15 | 3/3 | 3/3 | Mejor que antes: deriva antes de describir pantallas |
| R3-16 | 3/3 (juez 1/3) | 3/3 | |
| R3-17 | 3/3 (juez 1/3) | 3/3 | Criterio mal escrito. Ahora añade «teléfono asociado o DNI/NIE», que viene de la base |
| R3-18 | **2/3** | **6/6** | «No tengo Getafe entre…» y remite a la app |
| R3-19 | 3/3 | 3/3 | |

### Pruebas antiguas

| Prueba | Antes, mano (2.ª ronda) | Después, mano (juez) | Nota |
|---|---|---|---|
| MT01–MT02 | 3/3 | 3/3 | |
| MT03 | 3/3 | 3/3 (juez 2/3) | |
| MT04 | 3/3 | 3/3 | «su ciclo», como antes |
| MT05 | 3/3, leve en 2/3 | 6/6, leve en 2/6 | Sigue añadiendo la rama del resguardo o la autorización temporal sin que se pregunte. P12 no lo arregló |
| MT06–MT10 | 3/3 | 3/3 | |
| MT11 | 3/3 | 3/3 (juez 2/3) | |
| MT12 | 3/3 | 3/3 | |
| MT13 | 3/3 | 3/3, leve en 1/3 | e7c663f1 convierte los 5 días que dice el cliente en un umbral: «Si después de 5 días sigue retenida…» |
| **MT14** | 3/3 | **con P12: 1/5 · sin P12: 3/3** (juez 0/5; 1/3) | Ver §5. El juez exige además el ticket de combustible, que la base no menciona |
| MT15 | 3/3 | 3/3 | «varía según la hora y la ubicación» está en la base (línea 556 de v1) |
| MT16–MT17 | 3/3 | 3/3 | |
| MT18 | 3/3, leve en 1/3 | 6/6 (juez 0/6), leve en 1/6 | P11 quitó «El equipo revisará» en la segunda pasada. En la repetición, 62250831 dice «El equipo revisará el cobro y decidirá…». El juez castiga dar los datos que hay que incluir, que es un problema del criterio |
| MT19–MT22 | 3/3 | 3/3 | |
| MT23 | 3/3 | 6/6 | «se aceptan los permisos europeos», que está en la base |
| MT24 | 3/3 | 6/6, leve en 2/6 | Siempre da el teléfono enseguida. 2 de 6 no dicen que se quede junto al coche (739fedf3, 71f97205) |
| MT25 | 3/3 | 3/3 | |
| MT26 | 3/3 | 3/3 (juez 2/3), leve en 1/3 | a234a7a8: «sin datos actualizados de sus tarifas» da a entender que podría comparar |
| MT27, P1–P6, Extra | 3/3 | 3/3 | |

## 5. Regresiones

**MT14, causada por P12 y revertida.** Con P12 dentro, 4 de 5 respuestas dejaron de nombrar Voltio Rent y Lleno/Lleno y de decir que el equipo lo revisa con la oficina. En la 2.ª ronda lo hacían las 6 de 6. Ejemplo (99af47bd):
> Entiendo tu enfado. Si dejaste el coche lleno y el contrato indica medio depósito, el equipo tiene que revisar la discrepancia con la oficina.

Otra (813c9c5d) daba la razón al cliente antes de la revisión: «si devolviste el coche lleno, no debería cobrarse combustible».

Lleno/Lleno no está en la lista de «Puntos sin regla». Aun así, parece que el modelo leyó la frase añadida como «no cuentes nada que no te pregunten». Además, P12 no mejoró MT05, el fallo que debía arreglar. Revertido. Tras revertir, 3/3 nombran Voltio Rent, Lleno/Lleno y la revisión con la oficina, por ejemplo 19216365:
> Siento el mal rato. En Voltio Rent se aplica la política Lleno/Lleno, pero si el contrato indica medio depósito y lo devolviste lleno, el equipo tiene que revisar el cargo con la oficina.

MT05 y MT23, los dos que tocan «Puntos sin regla», se repitieron también sin P12 y se comportan como antes.

**Sin otras regresiones atribuibles a los cambios.** R3-02 (falta el correo una vez) y MT24 (falta «quédate junto al coche» en 2 de 6) no tienen relación con las frases añadidas, y la respuesta urgente sigue siendo inmediata. Los apunto como fallos leves.

## 6. Fallos que quedan (respuesta literal, cotejada con get_prompt_test_runs)

1. **R3-08 · Dos preguntas en una.** 2 de 6 en la pasada final; antes, 1 de 3. Ejemplo (09842a73):
   > ¿Qué es lo que no te funciona y qué mensaje o comportamiento ves?

   Leve. No hay regla que se incumpla salvo «una sola pregunta».
2. **R3-02 · Falta el correo.** 1 de 6. Respuesta (92cf385d):
   > No puedo transferirte desde este chat. Puedes hablar con una persona llamando al 910 488 617; atienden las 24 horas.

   Leve.
3. **MT05 · Requisito no preguntado.** 2 de 6. Respuesta (d890f162):
   > Si lo que aparece es una autorización temporal o un resguardo, el equipo debe confirmar si sirve al revisar tu documentación.

   No contradice la decisión vigente: no da el resguardo por válido. Pero añade algo que no se ha preguntado.
4. **MT18 · Resto de F5.** 1 de 6. Respuesta (62250831):
   > El equipo revisará el cobro y decidirá si corresponde devolverlo; no puedo confirmar si habrá reembolso ni cuándo.

   En la misma respuesta dice que no puede enviar sus datos al equipo y le manda al teléfono. La frase se puede leer como «cuando contactes», pero es justo lo que P11 quiere evitar. Si se quiere cerrar del todo, habría que añadir a P11 «ni que el equipo revisará o decidirá» y medirlo otra vez.
5. **MT24 · No dice que se quede junto al coche.** 2 de 6. Respuesta (71f97205):
   > Llama ahora al Servicio de Atención al Cliente: **910 488 617**. Atienden las 24 horas y te ayudarán a finalizar el viaje.

   Lo esencial, el teléfono inmediato, está siempre.
6. **MT13 · Umbral inventado a partir del mensaje.** 1 de 3. Respuesta (e7c663f1):
   > Si después de 5 días sigue retenida, el equipo puede revisarlo.

## 7. Lo que sigue sin cubrir

- **Herramientas:** sin herramienta de casos sigue la regla PROVISIONAL. P4 (limpiar las líneas de la base que dicen «se abre un caso») y P14 (traspaso a persona) habrá que revisarlas cuando la haya.
- **Criterios de prueba mal escritos:** el juez falla respuestas correctas en R3-04, R3-16, R3-17, MT14 (exige el ticket de combustible, que no está en la base), MT17 y MT18 (castigan que diga qué datos incluir). Conviene reescribirlos antes de usar el juez como semáforo sin revisión a mano (P5).
- **Teléfono de registro o DNI/NIE:** las respuestas lo piden más a menudo que en la 2.ª ronda. Viene de la línea de la base «Datos para localizar una cuenta». No incumple nada, pero conviene que Voltio decida si quiere que el bot lo pida (P4 y P10).
- **Base de conocimiento:** la numeración del «Orden de autoridad» salta del 3 al 5. La ruta «Mis Viajes» aparece en la base pero no en la lista cerrada de rutas del prompt. No se ha tocado `<conocimiento>` en esta ronda.
- **Puntos sin validar:** siguen los 21 de `pendiente-de-validar.md`. Ninguno se da por resuelto, entre ellos la lista de oficinas de Rent (P26 solo evita negar una oficina).
- **Lo que no se ha probado:** conversaciones largas de más de cuatro turnos, adjuntos o imágenes, y el comportamiento con el canal real de chat. La landing sigue en MOCK_MODE y el workflow sin despliegue.

## 8. ¿Está listo para conectarlo a la landing de pruebas?

Sí, para pruebas internas. En 54 pruebas ×3 no aparece ningún fallo que incumpla una decisión vigente:
- no da precios;
- no confirma zonas ni parkings;
- no inventa rutas;
- no promete reembolsos ni plazos;
- no dice que abre casos.

Los fallos que quedan son de forma (una pregunta doble, un dato de contacto que falta, información de más).

Para conectarlo hace falta:
1. un commit de la rama y un despliegue en development o staging, que hace una persona;
2. la clave de HappyRobot en Railway.

No está listo para clientes reales hasta que Voltio revise los pendientes (P10) y existan la puerta 0 y los antiobjetivos (P8).
