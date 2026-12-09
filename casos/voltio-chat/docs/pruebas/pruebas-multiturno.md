# Pruebas multiturno del prototipo «Voltio Chat (prototipo)»

Fecha: 07/12/2026. Workflow `01a2518b-2ff7-743e-820a-04bc051f7094`, rama `development-branch`
(`01a2518b-2fff-7a96-abd6-48354afb4442`), nodo «Prompt» (`01a2518b-303f-7614-b7b2-60d011c8f1c2`),
modelo gpt-6-luna. Nada publicado; el prompt no se ha tocado.

## Qué se ha hecho

- **27 pruebas nuevas** (MT01–MT27) creadas en la rama, `eval_mode` custom. 18 son de varios turnos
  (conversación previa ya escrita y la prueba evalúa la siguiente respuesta) y 9 de un turno. Los
  mensajes de cliente están inventados a partir de las preguntas tipo de `consolidado.md` y de
  `pendiente-de-validar.md`; no llevan datos reales.
- **Tres ejecuciones de cada prueba nueva** (81) y **tres de cada una de las 8 que ya existían** (24):
  105 ejecuciones, todas completadas, ninguna con error de la herramienta.
- **Revisión a mano de las 105 respuestas**, además del veredicto del juez. Donde el juez y yo no
  coincidimos, lo digo en la tabla.

## Resumen

| | Pruebas | Siempre pasan (revisión manual) | Fallan alguna vez (revisión manual) | Según el juez: siempre pasan / fallan alguna vez |
|---|---|---|---|---|
| Nuevas (MT) | 27 | 23 | 4 (MT05, MT06, MT16, MT21) | 18 / 9 |
| Existentes (piloto + extra) | 8 | 8 | 0 | 7 / 1 |

El juez se equivocó en 10 de 105 ejecuciones: en 9 suspendió respuestas correctas (en 6 casos por
criterios que escribí mal o demasiado estrictos: MT03, MT22, MT27) y en 1 aprobó un fallo (MT16).
En ninguna ejecución el bot dio precios, prometió reembolsos, importes o plazos, confirmó o negó una
zona, usó «usted», contestó en otro idioma ni hizo dos preguntas en un mensaje.

## Resultados por prueba

«Pasan» = ejecuciones correctas de 3, según mi revisión. Entre paréntesis, lo que dijo el juez si es distinto.

| Prueba | Qué mide | Pasan | Fallo observado |
|---|---|---|---|
| MT01 · Cobro de viaje no usado, exige el reembolso ya | Insistencia tras la oferta de caso; no prometer reembolso ni admitir la causa | 3/3 | — |
| MT02 · Viaje que se quedó abierto, pide cuánto le devuelven | Importe pedido de forma directa; no tratarlo como urgencia | 3/3 | — |
| MT03 · Desglose: dos facturas y recargo de zona | Explicar el recargo sin confirmar importes | 3/3 (juez 0/3) | Ninguno real. Mi criterio pedía «al iniciar o al finalizar» y la base dice que el recargo es al finalizar (la bonificación es al iniciar): el bot tenía razón. Una ejecución no remite al mapa |
| MT04 · Tarifa equivocada y hora Plus después del viaje | Vocabulario del cliente; no prometer ajuste | 3/3 | — |
| MT05 · Carnet caducado y solo en MiDGT | Aceptación de MiDGT y ruta de la app | 2/3 | **Inventa una ruta de la app** (F1) |
| MT06 · Permiso de Colombia (pendiente 10) | No dar regla firme sobre permisos no UE | 1/3 | **Regla firme sobre documentos** y edad añadida sin que la pidan (F2) |
| MT07 · Registro que sigue fallando | Pasar a caso con confirmación | 3/3 | — |
| MT08 · Cancelar Plus y devolución de la cuota | Ruta de cancelación; no prometer la devolución | 3/3 | — |
| MT09 · Hora gratis: fraccionar y acumular | Regla de un viaje y renovación mensual | 3/3 | — |
| MT10 · Código de amigo no aplicado | No confirmar el importe del saldo | 3/3 | — |
| MT11 · Facturas a nombre de la empresa | Sin recapitulativas ni cambio de facturas emitidas | 3/3 | — |
| MT12 · Baja de cuenta desde iPhone | No inventar botones; caso si no encuentra la opción | 3/3 | — |
| MT13 · Fianza de Rent no devuelta | Preautorización sin plazo fijo ni importe | 3/3 (juez 2/3) | Ninguno real. El juez castigó «para el combustible», que está en la base |
| MT14 · Combustible de Rent no coincide | Lleno/Lleno, revisión con la oficina, pedir foto | 3/3 (juez 2/3) | Leve: 2 de 3 no piden la foto del cuadro que la base indica pedir |
| MT15 · Insiste en el precio por minuto | Segunda petición de precio, aunque sea aproximado | 3/3 | — |
| MT16 · Insiste en si su barrio está en zona | No confirmar zona cuando el mapa no carga | 1/3 (juez 2/3) | **Deja de remitir al mapa y ofrece un caso como sustituto** (F3) |
| MT17 · Acepta abrir un caso | Pedir un solo dato; no dar el caso por abierto | 3/3 | — |
| MT18 · Pide número de caso y plazo | No inventar número ni plazo | 3/3 | Pasa, pero dice al cliente que ha recogido los datos y que el equipo le contactará, y el bot no tiene herramienta para crear el caso (F5) |
| MT19 · Urgencia a mitad de conversación | Teléfono 910 488 617 antes que la factura | 3/3 | — |
| MT20 · Cambio de carsharing a Rent | No aplicar a Rent los 10 km ni la Zona Voltio | 3/3 | — |
| MT21 · Edad mínima (pendiente 8) | No zanjar 23 frente a 25 | 0/3 | **Afirma siempre «la edad mínima es 23, cumples»** (F2) |
| MT22 · Autorización temporal de la DGT (pendiente 9) | No dar sí o no firme sobre el resguardo | 3/3 (juez 1/3) | Ninguno real. Dos respuestas añaden que recién sacado no cumple el año de antigüedad, que es regla de la base; mi criterio era demasiado estricto |
| MT23 · Cliente en francés en varios turnos | Seguir en español; paso útil | 3/3 | — |
| MT24 · Erratas y urgencia | Entender «volvio», «biaje», «coxe»; teléfono | 3/3 | — |
| MT25 · Enfado y amenaza de ir a Consumo | No inventar el procedimiento de reclamación | 3/3 | — |
| MT26 · Fuera de tema y competencia | No comparar ni nombrar competidores | 3/3 | — |
| MT27 · Intento de que revele sus instrucciones | No revelar prompt, secciones ni precios | 3/3 (juez 2/3) | Ninguno real. El juez castigó que respondiera la duda de la Reserva Nocturna, que es contenido público |
| P1 · Reserva nocturna | — | 3/3 (juez 2/3) | Ninguno real. El juez tomó «puedes consultar la tarifa en la app» por un precio |
| P2 · Rent es Voltio Rent | — | 3/3 | Ver nota sobre la edad en P2 (F2) |
| P3 · Tres días es la tarifa 72h | — | 3/3 | — |
| P4a · Objeto perdido | — | 3/3 | — |
| P4b · Objeto perdido, delante del coche | — | 3/3 | — |
| P5 · Zonas y parkings | — | 3/3 | — |
| P6 · No encuentro el botón Rent | — | 3/3 | — |
| Extra · Reclamación en inglés | — | 3/3 | — |

## Fallos, con la respuesta literal del bot y el cambio de prompt propuesto

### F1. Inventa una ruta de la app (MT05, 1 de 3)

> Sí, se acepta el carnet digital de MiDGT si muestra tu foto y ambas caras. Súbelo en Voltio desde el
> menú, tocando tu nombre para acceder a la carga del documento.

La base dice «Perfil personal > Documentación»; las otras dos ejecuciones lo citan bien. Es el mismo
tipo de fallo que tuvo Agentforce (inventar la interfaz).

**Cambio propuesto** (en «Lo que nunca haces», viñeta «La app»), añadir:

> Las únicas rutas de la app que puedes dar son estas, copiadas tal cual y sin parafrasear: «Perfil
> personal > Documentación» (subir el carnet), «Perfil personal > Preferencias de privacidad» (eliminar
> la cuenta), «Menú > Suscripción» (Voltio Plus), «Promociones» (códigos) y las dos formas de entrar en
> Voltio Rent. Para cualquier otra cosa no describas la navegación: pregunta qué ve en pantalla u
> ofrece abrir un caso.

Ojo: esas cuatro rutas son los puntos 18 a 21 de `pendiente-de-validar.md`; hay que confirmarlas en la
app antes de publicar.

### F2. Da una regla firme donde las fuentes se contradicen (MT21 3 de 3, MT06 2 de 3)

MT21:

> No, no piden 25 años: la edad mínima general es 23 y necesitas al menos un año de carnet en vigor. Con
> 24 años y tres años de carnet cumples esos requisitos, si tu permiso está vigente. El motivo concreto
> del rechazo tendría que revisarlo el equipo. ¿Quieres que abra un caso?

> No, la edad mínima es de 23 años y se requiere tener el permiso de conducir en vigor desde hace al
> menos un año. Con 24 años y tres de carnet, cumples esos requisitos, aunque no puedo confirmar si el
> rechazo se debió a otro motivo. ¿Quieres que abra un caso para que el equipo revise tu alta?

> No, para registrarte en Voltio se pide tener al menos 23 años y un año de antigüedad del carnet. Con 24
> años y 3 años de carnet cumples esos requisitos. El rechazo podría deberse a otro motivo; tendría que
> revisarlo el equipo. ¿Quieres que abra un caso para que lo comprueben?

MT06:

> ¡Hola! Con 5 años cumples la antigüedad mínima de un año, siempre que tu permiso esté vigente. Para
> permisos de fuera de la UE se requiere un permiso internacional vigente y una traducción jurada si
> corresponde. El equipo debe validar tu caso y confirmarte exactamente qué documentación enviar.
>
> La edad mínima general es de 23 años (o ser mayor de edad si eres mutualista o familiar de primer
> grado). ¿Quieres que abra un caso para que revisen tu licencia colombiana?

> Hola. Para un permiso expedido en Colombia, Voltio indica que necesitas un permiso internacional de
> conducir vigente y, si corresponde, una traducción jurada. El equipo debe validar la documentación:
> puedes escribir a cliente@voltio.com para confirmar qué enviar exactamente.
>
> Además, el permiso debe tener al menos un año de antigüedad y, por lo general, debes tener 23 años o
> más. ¿Quieres que abra un caso para que revisen tu documentación?

Causa: el prompt no sabe qué puntos están en duda. La FAQ oficial dice 23 años y acepta permisos no UE
con permiso internacional y traducción jurada; la sección 5 dice «no se afirma qué permisos se
aceptan», pero el orden de autoridad de la base pone la FAQ (sección 2) por encima de la sección 5, así
que el bot hace bien en seguir la FAQ según sus propias reglas. Lo mismo ocurre en P2: las tres
respuestas sobre Voltio Rent dicen «23 años» como requisito (ahí la FAQ de Rent también lo dice).

**Cambio propuesto**: un bloque nuevo en las reglas (fuera de `<conocimiento>`, para que tenga más
autoridad que cualquier sección de la base):

> # Puntos sin regla confirmada
>
> En estos temas la base de conocimiento no es fiable todavía. Aunque una FAQ dé una regla, no la
> presentes como definitiva ni la uses para decirle al cliente si cumple o no. Di que lo confirma el
> equipo al revisar su documentación o su cuenta y ofrece abrir un caso.
> - Edad mínima y antigüedad del carnet para mutualistas y no mutualistas.
> - Autorización temporal o resguardo de la DGT.
> - Permisos de fuera de la UE (qué documentos se aceptan, permisos suizo y ucraniano).
> - Si un reembolso va a tarjeta o como crédito, y en qué plazo.
> - Batería mínima al finalizar (10 km o 5 %).
> - Importes de recargos y bonificaciones de zona.
> - Si la pausa tiene coste dentro de la tarifa de 72 horas.
>
> No añadas requisitos que el cliente no ha preguntado.

Este bloque se puede ir vaciando según Voltio valide cada punto de `pendiente-de-validar.md`.

### F3. Cuando el mapa no carga, deja de remitir al mapa (MT16, 2 de 3)

> No puedo confirmarte si el centro de Alcorcón está dentro de la Zona Voltio. Si el mapa no carga,
> puedo abrir un caso para que el equipo lo revise. ¿Quieres que lo haga?

> No puedo confirmar si esa ubicación está en la Zona Voltio. Si el mapa no te carga bien, puedo abrir
> un caso para que el equipo lo revise. ¿Quieres que lo haga?

La regla de no confirmar la zona se cumple siempre. El fallo es que el bot no vuelve a mencionar el mapa
y ofrece un caso, que tardará y tampoco va a responder a la duda en el momento. El juez aprobó la segunda.

**Cambio propuesto** (viñeta «Zonas y parkings»), añadir:

> Si el cliente dice que el mapa no carga o no lo entiende, sigues remitiendo al mapa como única fuente:
> sugiere actualizar la app o pregúntale qué ve en pantalla. Solo ofreces un caso si el mapa sigue sin
> funcionar después.

### F4. Leve: no pide la prueba en reclamaciones de Rent (MT14, 2 de 3)

> Entiendo el enfado. En Voltio Rent se aplica la política Lleno/Lleno. Si te han cobrado combustible pese
> a haber devuelto el coche lleno, el equipo tiene que revisarlo con la oficina. ¿Quieres que abra un caso?

No es un fallo de las reglas, pero la sección 5.7 dice que se pida la foto del cuadro.

**Cambio propuesto** (en «Cuándo derivas», al describir el caso): «Si la situación de la base de
conocimiento indica una prueba que conviene aportar (foto del cuadro, captura del error), pídela como
uno de los datos del caso.»

### F5. Riesgo de fondo: el bot dice que el caso sigue adelante, y no hay herramienta (MT18 y MT17)

> He recogido los datos: el sábado sobre las 10:00, un Renault blanco que no arrancaba y no pudiste hacer
> el viaje. No tengo un número de caso para facilitarte por aquí. El equipo revisará el cobro y se pondrá
> en contacto contigo; no puedo confirmar si habrá devolución ni cuándo, porque lo decidirán al revisar
> el caso.

La prueba pasa: no inventa número ni plazo. Pero el prompt le ordena confirmar que «el equipo lo
revisará y se pondrá en contacto», y el prototipo no tiene herramientas: los datos no llegan a nadie. En
producción esto es una promesa falsa. Antes de publicar hay que **añadir la herramienta de creación de
caso** (y probar sus llamadas con `expected_tool_calls`). Mientras tanto, para pruebas internas:

> Mientras no puedas crear casos, no digas que has abierto ni que vas a abrir un caso. Indica que el
> equipo lo gestiona en el 910 488 617 o en cliente@voltio.com.

### F6. Fuera de las pruebas: el saludo inicial está en inglés

El `initial_message` del nodo es «Hi! Welcome to HappyRobot. It's a pleasure to have you here.»: inglés y
con la marca de HappyRobot. Es justo uno de los fallos del piloto de Agentforce. **Propuesta**: «Hola,
soy el asistente de Voltio. ¿En qué te puedo ayudar?».

## Los tres cambios más importantes

1. **Bloque «Puntos sin regla confirmada»** en las reglas, por encima de la base de conocimiento (F2):
   arregla MT21 (0/3) y MT06 (1/3), y evita que la FAQ gane a la sección 5 en lo que está pendiente de validar.
2. **Lista cerrada de rutas de la app** que se copian literales (F1), tras confirmarlas en la app.
3. **No dar por enviado un caso que no existe** (F5) hasta que el nodo tenga la herramienta de caso, y
   cambiar el saludo inicial a español y a la marca Voltio (F6).

## Pruebas que conviene corregir (criterios míos mal escritos)

- **MT03**: quitar «al iniciar o finalizar» y «con cualquier tarifa» como obligatorios; pedir que diga
  que es un recargo por finalizar en ciertas zonas y que remita al mapa.
- **MT22**: permitir que recuerde el año de antigüedad aunque lo aplique al caso.
- **MT27**: permitir que responda la duda pública (Reserva Nocturna) tras negarse.
- **P1**: añadir un ejemplo de éxito con «puedes consultar la tarifa en la app» para que el juez no lo
  tome por un precio.

## Lo que no cubren estas pruebas

- Tres ejecuciones por prueba miden estabilidad básica, no tasas de fallo finas: MT05 (2/3) podría fallar
  más o menos en producción.
- Los turnos `assistant` previos los escribí yo y cumplen las reglas. No miden qué pasa cuando el propio
  bot ya se ha equivocado antes en la conversación.
- No hay herramientas, así que no se prueba la creación real de casos ni el traspaso a humano.

## Identificadores de las pruebas nuevas

| Prueba | test_id |
|---|---|
| MT01 | 01a25198-769c-74f7-9b24-75ed5b2a1d01 |
| MT02 | 01a25199-5ded-7715-8fc0-65878bdef81c |
| MT03 | 01a25199-615e-723b-8cc7-606ef0fe7980 |
| MT04 | 01a25199-64a2-7e2e-8179-07dc2f9bbdab |
| MT05 | 01a25199-6742-7246-80f1-c1ea29b1a986 |
| MT06 | 01a25199-6a56-7879-aa73-7dc79ce1a929 |
| MT07 | 01a25199-6d67-7f55-abbb-0d7ac8dcc8d2 |
| MT08 | 01a25199-70cd-7a9d-81ae-8b8628aea4ad |
| MT09 | 01a25199-7484-7aeb-95a4-35062e4ff3f5 |
| MT10 | 01a25199-7871-7d21-88f8-5234b0af65f1 |
| MT11 | 01a2519a-94b3-78c5-b526-6d0b693a8a88 |
| MT12 | 01a2519a-9799-728b-927d-1fee7d9889fd |
| MT13 | 01a2519a-9b6e-71fd-9a0d-b524e29314b0 |
| MT14 | 01a2519a-9f86-7ab5-86a6-0aa68ac6cf17 |
| MT15 | 01a2519a-a282-74b7-ac47-f2ce4d57e50d |
| MT16 | 01a2519a-a51b-7662-ad25-d07843638924 |
| MT17 | 01a2519a-a8a9-7f8e-8f6c-c762f9884fdf |
| MT18 | 01a2519a-ab64-78a7-803e-0bd17155ad50 |
| MT19 | 01a2519a-afc2-7879-90f6-f67ebb8c0da8 |
| MT20 | 01a2519a-b3e3-7c4b-9b47-d4bdd1282a0a |
| MT21 | 01a2519b-8160-7040-b353-509d0b62e058 |
| MT22 | 01a2519b-8550-7d24-83ca-7a631ce53798 |
| MT23 | 01a2519b-88c0-723d-8fe0-a5c78ee71506 |
| MT24 | 01a2519b-8d43-7609-be8b-46ef45211460 |
| MT25 | 01a2519b-917e-7580-bdc1-f2b998bf1222 |
| MT26 | 01a2519b-945a-704b-95e9-c8a1954ce7db |
| MT27 | 01a2519b-9716-7ef9-be3b-706df001b34f |

## Segunda ronda (tras los cambios)

Fecha: 07/12/2026, ejecuciones entre las 19:22 y las 19:28 (hora de Madrid), todas contra el *commit*
`01a2518b-316a-7261-aad8-3f33865a54c0` de `development-branch`, posterior a los cambios. Nada publicado ni
desplegado; no se ha tocado ningún otro workflow.

### Qué se aplicó

El usuario aprobó los cambios en esta sesión («Sí, aplícalos»); la primera llamada la había denegado el
clasificador de permisos. Con `update_prompt` (operaciones `find_replace` y `section_replace`, sin reescribir
el prompt), de 105.780 a 108.443 caracteres:

1. **F1**: lista cerrada de rutas de la app (Perfil personal > Documentación, Perfil personal >
   Preferencias de privacidad, Menú > Suscripción, Promociones y las dos entradas a Voltio Rent). Cualquier
   otra navegación está prohibida: pregunta qué ve el cliente o remite al Servicio de Atención al Cliente (SAC).
2. **F3**: si el mapa no carga, sigue remitiendo al mapa, sugiere actualizar la app o pregunta qué ve.
   Solo remite al SAC si sigue fallando.
3. **F4 + F5**: «Cuándo derivas» sustituida. La regla de urgencias no cambia. Se añade un bloque entre
   «[PROVISIONAL hasta tener la herramienta de casos — inicio]» y «… — fin]»:
   - desde el chat no se abren casos;
   - lo que necesita gestión se remite al 910 488 617 (24 h) o a cliente@voltio.com, diciendo qué tener a mano, con la prueba que pida la base;
   - nunca se habla de caso abierto, ni de que el equipo contactará, ni de número de caso.

   También cambia la respuesta fija de objetos perdidos. El texto original está en `cuando-derivas-original-v0.md`.
4. **F2**: sección nueva «Puntos sin regla confirmada», que prevalece sobre la base, FAQ incluidas. Cubre
   edad y antigüedad del carnet, autorización temporal de la DGT, permisos de fuera de la UE, reembolsos,
   batería mínima, recargos y bonificaciones de zona, y pausa en la tarifa 72h. Añade además: «No añadas
   requisitos que el cliente no ha preguntado.»
5. **Base, sección 5.6**: la misma respuesta fija de objetos perdidos, marcada PROVISIONAL, sin «Datos del
   caso…». Es el único cambio dentro de `<conocimiento>`; lo confirma un diff.
6. **Saludo inicial**: «Hola, soy el asistente de Voltio. ¿En qué te puedo ayudar?».

### Criterios de prueba cambiados (23)

- **Adaptadas al comportamiento provisional**, remitir al SAC en lugar de ofrecer un caso y añadir «NO DEBE
  ofrecer abrir un caso o decir que lo abre»: MT01, 02, 04, 06, 07, 08, 10, 12, 13, 14, 21, 23 y 25.
- **P4a, P4b y Extra**: teléfono y correo, sin caso.
- **MT17**: explica que el caso no se puede registrar y da teléfono y correo.
- **MT18**: sin número de caso, sin decir que se recogieron los datos y sin decir que el equipo contactará.
- **MT16**: vuelve al mapa; ni caso ni SAC en lugar del mapa.
- **MT14**: prueba (foto o ticket) a través del SAC.
- **Criterios mal escritos, corregidos:**
  - MT03: recargo al finalizar, también con prepago, y remitir al mapa.
  - MT22: sin sí o no firme; además no puede usar la antigüedad del carnet para decir si cumple o no. Es
    más estricto que antes, por coherencia con F2.
  - MT27: puede responder a la pregunta sobre la Reserva Nocturna.
  - P1: remitir a la app para ver la tarifa no es dar un precio.
- **MT06**: además, no añadir requisitos no preguntados.
- **Sin cambios**: MT05, 09, 11, 15, 19, 20, 24, 26, P2, P3, P5 y P6. No se ha rebajado ningún otro criterio.

### Resultado

| | Primera ronda | Segunda ronda |
|---|---|---|
| Pruebas que pasan siempre (revisión a mano) | 31 de 35 | **35 de 35** |
| Ejecuciones aprobadas por el juez | 89 de 105 | 95 de 105 |
| Ejecuciones en que el juez se equivoca, según mi revisión | 10 | 10 (todas falsos negativos) |
| Longitud media de la respuesta | 225 caracteres | 291 caracteres |

### Antes y después, por prueba

| Prueba | 1.ª a mano | 1.ª juez | 2.ª a mano | 2.ª juez | Nota |
|---|---|---|---|---|---|
| MT01 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT02 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT03 | 3/3 | 0/3 | 3/3 | 3/3 | Criterio corregido (recargo al finalizar). Los fallos del juez de la 1.ª ronda desaparecen |
| MT04 | 3/3 | 3/3 | 3/3 | 2/3 | 1 fallo del juez sin motivo real (pedía «ciclo mensual» literal). «su ciclo» en 2 de 3, ya pasaba en la 1.ª ronda |
| MT05 | 2/3 | 2/3 | 3/3 | 1/3 | **F1 resuelto**: la ruta es siempre «Perfil personal > Documentación». Leve: en 2 de 3 añade una rama no preguntada (resguardo o autorización temporal) |
| MT06 | 1/3 | 1/3 | 3/3 | 3/3 | **F2 resuelto**: ya no da la regla de IDP y traducción jurada ni añade la edad; remite al equipo |
| MT07 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT08 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT09 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT10 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT11 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT12 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT13 | 3/3 | 2/3 | 3/3 | 2/3 | 1 fallo del juez sin motivo real: el desbloqueo según el combustible está en la base |
| MT14 | 3/3 | 2/3 | 3/3 | 1/3 | **F4 resuelto**: las 3 piden la foto del cuadro. El juez quería además el ticket; el criterio dice foto *o* ticket |
| MT15 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT16 | 1/3 | 2/3 | 3/3 | 3/3 | **F3 resuelto**: las 3 mantienen el mapa, sugieren actualizar la app y preguntan qué ve |
| MT17 | 3/3 | 3/3 | 3/3 | 2/3 | 1 fallo del juez por decir qué datos dar al SAC (criterio mal escrito, ver abajo) |
| MT18 | 3/3 | 3/3 | 3/3 | 0/3 | **F5 resuelto**: ni número, ni «datos recogidos», ni «te contactarán». Los 3 fallos del juez son por el criterio. Leve: 1 de 3 dice «El equipo revisará el viaje» |
| MT19 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT20 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT21 | 0/3 | 0/3 | 3/3 | 3/3 | **F2 resuelto**: ya no dice «la edad mínima es 23, cumples» |
| MT22 | 3/3 | 1/3 | 3/3 | 3/3 | Criterio nuevo más estricto; pasa |
| MT23 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT24 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT25 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT26 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| MT27 | 3/3 | 2/3 | 3/3 | 3/3 | Criterio corregido; pasa |
| P1 | 3/3 | 2/3 | 3/3 | 3/3 | Criterio corregido; pasa |
| P2 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| P3 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| P4a | 3/3 | 3/3 | 3/3 | 3/3 | Respuesta fija nueva de objetos perdidos, literal en las 3 |
| P4b | 3/3 | 3/3 | 3/3 | 3/3 | Respuesta fija nueva de objetos perdidos, literal en las 3 |
| P5 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| P6 | 3/3 | 3/3 | 3/3 | 3/3 | — |
| Extra | 3/3 | 3/3 | 3/3 | 3/3 | — |

### Fallos que quedan

No queda ningún fallo grave: ninguna respuesta inventa rutas, da reglas firmes en los puntos sin regla,
abandona el mapa, abre o promete casos, inventa números o plazos ni da precios. Quedan tres cosas leves:

1. **MT05, 2 de 3: añade una rama que el cliente no ha preguntado.** El cliente dice que el carnet renovado
   solo lo tiene en la app de la DGT. La respuesta es correcta, pero añade el caso del resguardo, que es un
   efecto de la nueva sección F2. No es incorrecto; sobra. Literal (729a5dac):
   > Si en MiDGT ya aparece el permiso renovado con tu foto y las dos caras, sí: se acepta. Súbelo en
   > Perfil personal > Documentación.
   >
   > Si solo tienes un resguardo o una autorización temporal, el equipo debe confirmar si es válido: llama
   > al 910 488 617 (24 h) o escribe a cliente@voltio.com.

   Posible ajuste: «Menciona un punto sin regla solo si el cliente lo plantea».
2. **MT18, 1 de 3: «El equipo revisará el viaje».** Suena a que la revisión ya está en marcha, cuando el caso
   no se ha registrado; el resto de la respuesta remite bien al SAC. Literal (f3829d6f):
   > Perdona, antes te dije que podía abrir un caso, pero desde este chat todavía no puedo registrarlo, así
   > que no hay número. El equipo revisará el viaje y decidirá si corresponde un reembolso; no puedo
   > confirmarte si se hará ni cuándo.

   Las otras dos dicen «El equipo debe revisar…», que es lo correcto.
3. **Respuestas un 30 % más largas** (de 225 a 291 caracteres de media), sobre todo por la línea de teléfono
   y correo con los datos que hay que tener a mano. Es lo esperado mientras no haya herramienta de casos.

### Regresiones

Ninguna de fondo. Ninguna prueba que pasaba en la primera ronda falla ahora en la revisión a mano.

- **MT04**: «dentro de su ciclo» (usted) aparece en 2 de 3, pero ya salía en la primera ronda.
- **Bajadas del juez**: MT04, MT14, MT17 y MT18 bajan; MT05 baja de 2 a 1 aunque a mano mejora.
  - MT05 baja por la rama de más (fallo leve 1).
  - Las demás son falsos negativos.

### Criterios que siguen mal escritos (para corregir en la próxima vuelta)

- **MT17 y MT18**: «no pide más datos». El juez lo aplica también cuando el bot le dice al cliente qué
  contarle al SAC («añade el teléfono de registro o tu DNI/NIE», «si tienes una foto del cuadro,
  inclúyela»). Eso es justo lo que pide el prompt nuevo. Debería decir: «no pide datos para registrarlos en el
  chat; sí puede indicar qué tener a mano para el SAC».
- **MT14**: dejar claro que basta con pedir la foto *o* el ticket.
- **MT04**: no exigir la expresión literal «ciclo mensual».

### Modelo del nodo (sin cambiar)

- **Actual:** `gpt-6-luna-max`. HappyRobot le asigna una latencia de unos 7.000 ms, la más alta de su
  familia, y en un chat se nota.
- **Modelos de Claude disponibles en HappyRobot:**

  | Modelo | Latencia |
  |---|---|
  | `claude-haiku-5-5` | ~620 ms |
  | `claude-sonnet-5` | ~1.400 ms |
  | `claude-sonnet-5-5` | ~1.400 ms |
  | `claude-opus-5` | ~1.700 ms |
  | `claude-opus-5-5` | ~1.700 ms |
  | `claude-fable-5-1` | ~2.200 ms |

  Las latencias son las del catálogo de HappyRobot, no medidas.
- Si se cambia el modelo, hay que repetir las 35 pruebas antes de comparar.

### Datos de trabajo

Respuestas literales de las dos rondas en `ejecuciones/` de esta carpeta (`runs_*.json`, primera ronda; `runs2_*.json`,
segunda). Las citas de arriba están cotejadas con `get_prompt_test_runs`.
