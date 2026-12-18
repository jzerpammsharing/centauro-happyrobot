# Decisiones del caso Voltio Chat

Las decisiones comunes están en `docs/decisiones.md` de la raíz (C-NNN). Aquí van las de este caso (D-NNN), la más
reciente arriba, con la misma plantilla.

Las D-001 a D-012 se reconstruyeron el 08/12/2026 a partir de los informes de `docs/pruebas/` y `docs/informes/`
(hasta entonces las decisiones estaban mezcladas con los resultados, P2 de `docs/pruebas/practicas-centauro.md`).
Donde el informe no dice quién decidió, se pone lo que consta.

Plantilla:

```
## D-NNN · AAAA-MM-DD · Título corto
- **Qué:** …
- **Por qué:** … (datos: run_id, cifras, pruebas)
- **Afecta a:** versión(es)
- **Quién:** persona(s)
- **Estado:** propuesta | aprobada | aplicada en vX | descartada
```

---

## D-026 · 2026-12-18 · El panel del widget enciende y apaga la voz (web y demo por separado); página de demostración
- **Qué:** cuatro cambios en el widget de la web (repo `voltio-chat-widget`, PR 8 a 12), todos en producción:
  1. **Interruptores de voz en el panel.** Dos: «Web de Voltio» (las webs donde está el widget) y «Demo» (la página
     de demostración y las copias de prueba). Se aplican sin redesplegar, se guardan en el volumen y el servidor
     también rechaza iniciar llamadas desde un origen con su interruptor apagado. Sin nada guardado, encendidos.
  2. **La etiqueta de la web ya no decide la voz.** El widget ignora `data-voz`; la agencia lo tenía a `no` y dejaba
     el interruptor sin efecto.
  3. **Página de demostración** en `/demo` del servidor del widget: copia estática de la home de Voltio del
     18/12/2026 con el chat y la voz de producción. No se indexa, permite el micrófono y sus visitas no cuentan en
     el panel. Sus conversaciones sí son de producción (salen en HappyRobot y, si derivan, cuentan en derivaciones).
  4. **Fuera el botón de tema «Hablar con alguien».** Quedan «No puedo abrir el coche», «Finalizar mi viaje» y
     «Tarifas». Quien lo escribe a mano recibe la misma respuesta.
  Además, desde el 17/12 el panel cuenta **visitantes únicos** por día (huella diaria de IP y navegador, sin
  cookies y sin guardar la IP); el 16/12 se reconstruyó del registro de peticiones (230).
- **Por qué:** Jose quiere controlar él la voz de la web sin que la agencia cambie nada («quiero poder contorlarlo
  yo y mostrarlo en la web de voltio sin modificar nada»), y después separar la web de la demo («quiero apagar la
  voz en la web pero que la demo siga viendose»). La demo existe para enseñar la voz mientras no funcione en la web.
- **La voz no funciona todavía en la web de Voltio:** la web envía la cabecera `Permissions-Policy` con
  `microphone=()`, que prohíbe el micrófono a toda la página; el widget no puede saltársela. La agencia tiene que
  dejarla en `microphone=(self)` (Jose tiene el mensaje y el cambio de código; la web es Next.js tras CloudFront).
  Mientras tanto el interruptor «Web de Voltio» está apagado (lo apagó Jose el 18/12) y «Demo» encendido.
- **Pruebas:** automáticas en el repo del widget (`npm test`, 14: interruptores, rechazo del servidor, reinicio,
  demo, orígenes, métricas). En local, en el navegador, las dos combinaciones de interruptores. En producción: la
  demo se ve, el chat contestó a una pregunta de prueba, el botón de voz sale en la demo y no en la web.
- **Sin probar:** una llamada de voz real (ni en la demo ni en la web); el rechazo del servidor a una llamada
  lanzada a mano desde la web, en producción.
- **Aviso pendiente:** el diseño del widget (D8) decía que la voz en la web esperaba al visto bueno legal del aviso
  de micrófono y a ver el coste por llamada. No consta que se haya dado.
- **Afecta a:** widget de la web (chat y voz), producción. Los flujos de HappyRobot y los prompts no cambian.
- **Quién:** jzerpa («Sí, a producción», «Sí, que mande el panel», «Sí, publícala»).
- **Estado:** aplicada el 18/12/2026. Detalle técnico en `diseno.md` del repo del widget (§7 quinquies y §7 sexies).

## D-025 · 2026-12-17 · El flujo envía la clasificación al panel; el servidor del widget no lee runs (chat v6)
- **Qué:** nodo POST **«Enviar derivación al panel»** detrás de «Clasificar derivación». Llama a la ruta
  `/v1/derivacion` del servidor del widget con el id del run, el entorno y los cuatro campos, y un secreto compartido
  (cabecera Bearer). El servidor los suma por día y los guarda con las métricas. Si el servidor no responde, el nodo
  lo ignora. El prompt del agente no cambia.
- **Por qué:** la primera idea (D-024) era que el servidor leyera los runs por el API. Para eso la clave de HappyRobot
  que está en Railway necesitaba permiso para ver runs, y con ese permiso se leen las conversaciones enteras. Jose
  preguntó si eso tenía peligro si entraban en Railway; lo tenía, y se cambió el sentido: el flujo manda solo el
  resultado.
- **Secreto:** `DERIVACIONES_SECRETO` en Railway (lo generó y guardó un script, sin mostrarlo) y el mismo valor en el
  nodo, pegado por Jose. No está en ningún repo ni conversación.
- **Pruebas:** en local, la ruta (contada, repetida, otro entorno, valor inválido, secreto malo, reinicio). En
  producción, una conversación de prueba del 17/12 (run `d7d291e3-f71f-4923-9cb9-c32963f9de50`): los dos nodos se
  ejecutaron y el servidor la contó. Un run real anterior del mismo despliegue (`0aaa42ba-…`) también se contó.
- **Sin probar:** un motivo que lleve comillas dobles, que podría romper el cuerpo de la llamada; en ese caso esa
  conversación no se contaría (la conversación con el cliente no se ve afectada).
- **Cómo se desplegó:** rama `derivaciones-envio` (desde `development-branch`), commit `01a28479-…dffe53d`,
  desplegada en producción indicando la rama. `development-branch` no lleva el nodo de envío. Widget: PR 6.
- **Afecta a:** chat, producción. La voz no se mide.
- **Quién:** jzerpa («Sí, prepáralo»; «Sí, despliégalo»).
- **Estado:** aplicada el 17/12/2026. Lo clasificado entre D-024 y este despliegue (una sola conversación, de prueba)
  no se cargó.

## D-024 · 2026-12-17 · El flujo del chat clasifica cada derivación a una persona (chat v5)
- **Qué:** nodo AI Extract **«Clasificar derivación»** después del agente. Cuando la conversación se cierra, lee la
  transcripción y deja cuatro salidas en `response`: `derivada` (si / no / sin_mensajes), `grupo`
  (`falta_informacion`: se arregla con conocimiento o instrucciones; `siempre_humano`: urgencias y gestiones sobre una
  cuenta, un viaje o un cobro; `sin_clasificar`: lo que no encaja con claridad), `tema` (lista cerrada de 14) y
  `motivo` (frase genérica de 80 caracteres, sin datos del cliente). El prompt del agente no cambia.
- **Por qué:** Jose quiere medir en el panel del widget «las veces que chat escala a un agente humano, diferenciando
  en cosas que no tenia información y se podrían mejorar vs las cosas que siempre necesitara humano». Que clasifique
  el flujo, y no el servidor del widget, deja el dato guardado en cada run (no se pierde al redesplegar el widget) y
  evita que el servidor lea el texto de las conversaciones.
- **Pruebas:** el nodo, con tres conversaciones de ejemplo en la rama `derivaciones-clasificacion` (franquicia →
  falta información; no abre el coche → siempre humano; zonas resuelta → no derivada). En producción, una
  conversación de prueba del 17/12 (run `6ef2f16d-2005-499e-b5c5-4848095268f9`): el nodo se ejecutó sin error; el
  conector no deja leer el valor que dio.
- **Cómo se desplegó:** el nodo se añadió directamente en `development-branch` (commit `01a28382-…ee207dc`) con el OK
  de Jose, porque el pull request 1 de HappyRobot (rama `derivaciones-clasificacion`) pedía una aprobación. Ese pull
  request queda abierto y ya no hace falta.
- **Incidente al desplegar:** el primer despliegue se lanzó sin indicar la rama y publicó en producción el commit
  inicial de `production-branch` (`aed1135`) durante unos 45 segundos (de 13:25:54 a 13:26:37, hora de Madrid), hasta
  que se publicó `ee207dc`. No entró ninguna conversación en ese intervalo. Regla: en este flujo, `create_deployment`
  a producción lleva siempre el `branch_id` de `development-branch`.
- **Afecta a:** chat v5. Coste: una llamada más a un modelo por conversación cerrada.
- **Quién:** jzerpa («Despliega en producción»).
- **Estado:** en producción. Pendiente: fusionar el PR 2 del widget para verlo en el panel y dar a la clave del
  servicio permiso para ver runs.

## D-023 · 2026-12-17 · El chat también se llama Volti; la voz afina la respuesta a quien pide un caso
- **Qué:**
  - **Chat (v4):** «Eres Volti, el asistente virtual…»; si le preguntan quién es o cómo se llama, dice Volti; habla en
    masculino y no repite el nombre en cada mensaje. Mensaje inicial: «Hola 👋, soy Volti, el asistente de Voltio. ¿En
    qué te puedo ayudar?». La prueba R3-03 deja de prohibir un nombre propio: admite Volti y ningún otro.
  - **Voz (v4):** cuando piden un caso, un número de caso o un plazo, la respuesta empieza diciendo que desde ahí no
    puede registrarlo ni dar número; cuatro frases como mucho; no dice que el equipo «confirmará» la devolución.
- **Por qué:** en las conversaciones del widget del 16 y 17/12 dos personas saludan con «Hola Volti» y a «¿cómo te
  llamas?» el chat contesta «Soy el asistente virtual de Voltio». En la voz, MT18 bloqueó el despliegue del 16/12
  (D-021). Jose: «arregla lo de Volti».
- **Pruebas** (puerta completa sobre las ramas, 17/12/2026): chat 48 de 60, 7 inestables y 5 fallan (166 de 180
  intentos; producción, 163); R3-03 pasa 3 de 3. Voz 5 de 10, 4 inestables y falla MT01 (2 de 3); MT18 ya no bloquea
  (2 de 3, inestable). En tres pasadas de la puerta de voz ha fallado cada vez una prueba distinta (MT18 y R3-11; MT18;
  MT01), siempre con 2 de 3 intentos buenos: con «Passing required» y tres intentos no hay forma fiable de pasarla.
- **Afecta a:** las mismas ramas que D-022 (`prompts/voltio-chat/v4/`, `prompts/voltio-voz/v4/`).
- **Quién:** Jose lo pide; lo prepara Claude.
- **Estado:** **chat en producción desde el 17/12/2026** (Jose: «Sí, despliega el chat»): commit `01a275d6-48ca-7b48-8358-7a49dae96f1f` de
  `development-branch`, deployment `ae96f1f`, con los cambios de D-022 y D-023. Comprobado en la web pública (página
  Zona Voltio): a una pregunta de zona da el mapa de la app y el de la web, y a «¿cómo te llamas?» contesta «Soy Volti,
  el asistente virtual de Voltio». La página tiene buscador («Busca tu zona, calle, CP, etc.»). **Voz: sin commit y
  sin desplegar**; necesita la puerta en «Warn only», que solo se cambia desde la web de HappyRobot.

## D-022 · 2026-12-17 · Las zonas se consultan en la app y también en el mapa de la web (chat v4 y voz v4)
- **Qué:** la regla «Zonas y parkings» de los dos prompts deja de remitir solo al mapa de la app. Ahora da siempre las
  dos vías: el mapa de la pantalla inicial de la app y el mapa de la web (`www.voltio.com/voltio-carsharing/zona-voltio`),
  donde se escribe una dirección y se ve si está dentro de la Zona Voltio. El bot sigue sin confirmar ni negar él una
  dirección. Los parkings autorizados siguen siendo cosa del mapa de la app. Si el mapa de la app ya falló tras
  actualizar, da solo el de la web y, si ahí tampoco, el SAC. En voz no deletrea la dirección: «la web de Voltio, en el
  apartado Zona Voltio». En el chat cambia además la línea de la base «El servicio opera en la zona que muestra el mapa».
- **Por qué:** la web de Voltio tiene ya un mapa con buscador de direcciones (Jose, 17/12/2026: «debemos cambiar el
  prompt para que pueda recomendar al usuario consultar en app y web»). En la revisión de las conversaciones del widget
  del 16 y 17/12 quien pregunta desde la web puede no tener la app. El buscador de direcciones no se ha comprobado
  desde aquí: la página se carga con JavaScript y solo se ha visto su texto.
- **Pruebas** (rama, sin commit): chat MT16, R3-16, Piloto 5, R3-10, R3-07, MT03 y MT02 pasan; voz R3-16 pasa 2 de 2.
  Se cambian los criterios de MT16, R3-16 y Piloto 5 del chat y de R3-16 de la voz para admitir (o exigir) el mapa de la
  web. Después se pasa la puerta completa de producción sobre las ramas con el cambio (17/12/2026, tres intentos por
  prueba):
  - **Chat:** 42 de 60 pasan, 10 inestables y 8 fallan (159 de 180 intentos buenos). La misma puerta sobre el commit
    que está en producción (`01a254e5`): 47 pasan, 6 inestables y 7 fallan (163 de 180). Las cinco pruebas de zonas y
    mapa (MT16, R3-16, Piloto 5, R3-10 y R3-07) pasan 3 de 3. Fallan en los dos lados L29, MT02, Piloto 3, R3-02 y
    R3-04; solo con el cambio MT03, MT04 y MT24 (2 de 3 cada una, por motivos ajenos a las zonas); solo en producción
    MT06 y MT18. La diferencia cabe en lo que varía el modelo de un intento a otro.
  - **Voz:** 7 de 10 pasan, 2 inestables (MT01 y MT14) y falla MT18 (1 de 3), que ya fallaba el 16/12. R3-16 pasa 3
    de 3.
  Ninguna de las dos ramas llega al 95 % que pide la puerta; la versión de producción del chat tampoco.
- **Afecta a:** «Voltio Chat (prototipo)», rama `development-branch` (`prompts/voltio-chat/v4/`), y «Voltio · Voz», rama
  `main` (`prompts/voltio-voz/v4/`). El componente «Conocimiento Voltio» de la voz no se toca.
- **Quién:** Jose lo pide; lo prepara Claude.
- **Estado:** chat en producción desde el 17/12/2026 (deployment `ae96f1f`, ver D-023); voz en la rama, sin commit ni
  despliegue.

## D-021 · 2026-12-16 · El personaje de voz pasa a llamarse Volti (voz v3)
- **Qué:** el agente de voz deja de ser «Vera, la asistente» y pasa a ser «Volti, el asistente», en masculino. Cambia:
  - el párrafo «Quién eres» del prompt (nombre, «un asistente virtual», «hablas de ti en masculino») y un «ve directa»
    que pasa a «ve directo»;
  - el mensaje inicial: «Hola, soy Volti, de Voltio. ¿En qué te puedo ayudar?»;
  - el nombre del agente en el nodo «Inbound Voice Agent»;
  - el criterio de la prueba «VOZ R3-03 · Pregunta si es una persona», que ahora exige Volti y el masculino.
  No cambia ninguna regla de contenido ni la voz (sigue «Ana HR», que es femenina).
- **Por qué:** el widget de la web muestra desde el 15/12/2026 el personaje del rayo con el nombre Volti («El nombre
  correcto es Volti», Jose), y la voz seguía presentándose como Vera. Pruebas sobre la rama con el cambio: 9 de 10 a la
  primera; MT01 falla una vez y pasa 3 de 3 al repetirla (el mismo fallo ya salía con la v2 el 14/12: el juez pide que
  diga que la devolución la decide el equipo). R3-03 contesta «Soy Volti, el asistente virtual de Voltio».
- **Afecta a:** «Voltio · Voz (prototipo, personaje animado)», commit `01a275d2-054a-7dc9-ba86-baea01e44381` de `main`
  (`prompts/voltio-voz/v3/`). El chat de texto no cambia: su prompt no usa nombre.
- **Quién:** Jose lo pide («Sí, prepárala»); lo prepara Claude.
- **Estado:** commit hecho, **sin desplegar**. Producción sigue con `0cfc711` (v2, Vera) y development con `bf3afee`.
  El 16/12/2026 Jose pide desplegarla («Sí, despliégala»): el despliegue `1e44381` a producción acaba en
  `checks_failed`. La puerta de la voz sigue en «Passing required» y ahora corre cada prueba tres veces: 5 de 10
  pasan, 3 quedan como inestables (no bloquean) y 2 fallan con 2 de 3 intentos buenos: MT18 (un intento no dice que
  desde aquí no puede registrar el caso y habla de que el equipo «confirmará la devolución») y R3-11 (un intento
  empieza por la factura y no por la urgencia). R3-03, la del nombre, pasa 3 de 3. Ninguno de los fallos viene del
  cambio de nombre.
  A decidir por Jose antes de desplegar: si se cambia la voz por una masculina, y qué pasa con la app, que usa este
  mismo flujo y enseña a Vera.

## D-020 · 2026-12-14 · Pasar la puerta de pruebas de producción (chat v3 y voz v2)
- **Qué:** cambios en el chat y en la voz para pasar el «Full test gate» de HappyRobot, que corre cada prueba una vez
  y la puntúa con un juez:
  - **Pruebas retiradas:** se borran de la rama del chat las 67 pruebas CORREO y las 3 EMOJI. Copia, sin las
    variables, en `docs/pruebas/puerta/pruebas-retiradas-chat-2026-12-14.json`. Después, por decisión de Jose
    («que retire las LLAMADA genéricas y reintente»), se borran también las 62 LLAMADA que solo tenían el criterio
    genérico «Responde según las reglas del prompt (revisión manual)». Copia en
    `docs/pruebas/puerta/pruebas-retiradas-chat-llamada-2026-12-14.json`. Quedan las 6 LLAMADA con criterio propio
    (L18, L29, L33, L56, L61 y L64), y la puerta del chat pasa de 122 a 60 pruebas.
  - **Edad y permisos de fuera de la UE:** el bot da la regla de la FAQ oficial (cambia D-004 en estos dos puntos).
    Edad: 23 años y un año de carnet; mutualistas y familiares de primer grado, mayores de edad con un año de carnet y
    alta por el SAC. Permisos de fuera de la UE: con permiso internacional válido y, donde se exija, traducción
    jurada; los de la UE, el EEE y Suiza valen tal cual. El motivo de un bloqueo lo confirma el equipo. Las dudas 8 y
    10 siguen abiertas con Voltio.
  - **Reglas nuevas:**
    - una pregunta por mensaje, y esa pregunta pide una sola cosa;
    - no empieza con «Sí» o «No» cuando no puede confirmarlo, y nunca usa «no puedo confirmarte» ni fórmulas
      parecidas;
    - no dice «ya puedes» ni «todavía no puedes»: da el horario;
    - con un cliente enfadado, reconoce el malestar en una frase, no repite el mensaje anterior y mantiene lo
      esencial (quién lo decide y la vía de contacto);
    - no vuelve a pedir datos ya dados; al remitir al SAC, los recuerda como algo que ya tiene; si falta uno, como la
      matrícula, dice que no pasa nada; no pide pruebas que la base no exige;
    - pregunta una vez si es Voltio Rent o carsharing cuando la respuesta cambia. Contrato, alquiler, oficina,
      depósito, gasolina o fianza significan Voltio Rent, y lo dice de forma expresa;
    - combustible de Rent: Lleno/Lleno, con foto del cuadro o ticket si los tiene;
    - no inventa canales ni trámites (hoja de reclamaciones, formularios, plazos legales). No desaconseja ir a
      Consumo, y no añade llamadas ni capturas cuando la base ya responde;
    - en la app, pregunta una sola vez qué ve y no confirma botones que no conoce;
    - autonomía: no da un total fijo de kilómetros;
    - no repite importes que diga el cliente;
    - urgencias: si no puede finalizar, que llame antes de dejar el coche y sin alejarse de él, y no se le dan pasos
      para reintentar;
    - «Seguridad primero»: parar en sitio seguro y no usar el móvil mientras conduce. No diagnostica testigos. Ante un
      accidente, da los pasos.
  - **Base de conocimiento:** 5.1 (accidente sin heridos: señalizar, fotos y datos del otro conductor o declaración
    amistosa), 5.2 (la hora gratis de Plus vale dentro de su ciclo mensual), 5.3 (permiso no UE y MiDGT por
    Documentación con imágenes nítidas) y 5.7 (es Voltio Rent; Lleno/Lleno; foto del cuadro o ticket del repostaje).
    **No están en las fuentes de Voltio:** el ticket del repostaje y los pasos de señalizar, hacer fotos, tomar datos
    y la declaración amistosa. Quedan pendientes de validar.
  - **Criterios reescritos:** LLAMADA-L18, L29, L33, L56, L61 y L64 (antes tenían el criterio genérico «revisión
    manual»), y MT06 y MT21, que codificaban D-004.
  - **Voz (D-018):** el prompt de voz recibe las mismas reglas, adaptadas a la voz. Su conocimiento sale del
    componente «Conocimiento Voltio» v1, que **no se ha cambiado**. Por eso las reglas nuevas que corrigen la base
    van en el texto del prompt y se dice que prevalecen. Hay que actualizar el componente.
- **Por qué:** el 14/12/2026 el chat pasó 125 de 192 pruebas y la voz 8 de 10, y los despliegues a producción
  (`fd336fa` y `bf3afee`) acabaron en `checks_failed`. Las CORREO y EMOJI medían respuestas por correo y emojis, que
  este chat no da. Informe de fallos: `datos/voltio-chat-widget/docs/2026-12-14-pruebas-para-produccion.md`.
- **Resultados de la puerta (rama, con cambios sin commitear):** cinco pasadas del chat tras borrar las CORREO y EMOJI: 116, 117, 118, 115 y 117 de 122.
  Las de voz: 9, 9, 9, 9, 7 y 8 de 10. De los 15 fallos reales del chat y los 2 de la voz, todos pasan en alguna
  pasada. Pero en cada pasada fallan entre 3 y 7 pruebas distintas, casi siempre por una frase que el juez echa en
  falta o considera de más. En la pasada siguiente esas mismas pruebas pasan. Con un solo intento por prueba, la
  puerta no da el 100 % de forma estable. Jose decide retirar las LLAMADA genéricas, commitear y reintentar.
  Commits: chat `01a254e5-ce5b-7058-b865-db133c90b7a9` (`development-branch`) y voz
  `01a25ca6-d346-7932-8d06-eba9b0cfc711` (`main`). Puerta sobre el commit: voz 10/10 (pasa). Chat: 57/60 (fallan L64, MT06
  y R3-02) y 58/60 (MT06 y R3-02). Jose decide poner el «Full test gate» de los dos despliegues de producción en
  «Warn only»: un fallo avisa y no bloquea. El cambio se hace en la configuración del pipeline de HappyRobot (no hay
  herramienta para hacerlo desde el conector). MT06 (menciona la edad o la antigüedad sin que se las pidan) y R3-02
  (no dice que el teléfono es 24 horas y vuelve a ofrecer el chat) fallan en las dos pasadas: quedan en pendientes.
- **Despliegue a producción (14/12/2026, con el OK de Jose):** se cierran los despliegues fallidos `fd336fa` y `bf3afee`
  y se publican chat `c90b7a9` (commit `01a254e5`) y voz `0cfc711` (commit `01a25ca6`), los dos al 100 % del tráfico de
  producción. Puerta al desplegar: voz 10/10; chat 56/60 como aviso (L29, MT03, Piloto 3 y R3-02). R3-02 falla en
  las tres pasadas sobre el commit; los demás cambian de una pasada a otra.
- **Afecta a:** chat v3 (`prompts/voltio-chat/v3/`) y voz v2 (`prompts/voltio-voz/v2/`).
- **Quién:** jzerpa (aprobó retirar las pruebas y dar la regla de la FAQ).
- **Estado:** aplicada en las ramas. Producción a la espera del OK de Jose.

## D-019 · 2026-12-09 · Widget para la web pública de Voltio (propuesta)
- **Qué:** un widget propio que la agencia de la web nueva integra con una etiqueta `<script>` (botón flotante, panel
  en Shadow DOM, sin dependencias) y un servidor de tokens para visitantes anónimos (lista de orígenes, límites por
  IP y globales, tokens cortos). Incluye voz opcional con Vera, con el mismo diseño que el chat de la app. Código en
  `servicios/widget/`; diseño y decisiones abiertas (D1–D10) en `servicios/widget/diseno.md`; guía de una página
  para la agencia en `servicios/widget/integracion-agencia.md`.
- **Por qué:** Jose quiere el mismo chat en la web y que la agencia lo integre «como algo de Zendesk». HappyRobot
  tiene un widget oficial de una etiqueta, pero no deja poner aviso de IA y privacidad ni límites por IP, carga
  Pusher y su aspecto no se controla (`diseno.md`, §1).
- **Datos:** probado en el navegador solo con HappyRobot **simulado** (`npm run mock`). Sin probar contra development
  (no había clave en local). Con token de API el chat funciona desde un origen no registrado en el nodo (comprobado
  el 09/12 con la web de Vera).
- **Afecta a:** nada desplegado. El prompt dice «dentro de la app», que en la web es falso (decisión D2 del diseño).
- **Quién:** jzerpa (encargo); las decisiones D1–D10 del diseño están sin tomar.
- **Estado:** propuesta; sin publicar ni entregar a la agencia.

## D-018 · 2026-12-09 · El prompt de voz es el de chat con las adaptaciones mínimas de voz; `fast-gpt-5.4`
- **Qué:** el prompt de «Voltio · Voz» se reescribe partiendo del prompt de chat: mismas reglas, límites,
  derivaciones y conocimiento, y solo cambia lo que la voz obliga (canal hablado, Vera en femenino, sin listas ni
  símbolos, frases literales dichas con naturalidad, teléfono y correo en voz alta, pedir que repita, despedirse y
  colgar, contar la base sin leerla). Se añade la frase «Si te preguntan quién eres, dices que eres Vera, la
  asistente virtual de Voltio» y el modelo del nodo pasa de `gpt-4.1` a `fast-gpt-5.4`.
- **Por qué:** «debería responder a nivel de contenido lo mismo que el de texto, por lo cual solo debe tener
  adaptaciones necesarias para la voz» (Jose). El prompt anterior era un bloque de voz pegado encima del prompt de
  chat y se contradecía (masculino y femenino, listas, «te escribe»).
- **Datos:** 10 de las 54 pruebas de la ronda 3 adaptadas a voz («VOZ …», en la rama `main`, fuera de commit).
  Con `gpt-4.1` ×1: 7/10. Con `fast-gpt-5.4` ×3: 25/30 ejecuciones; 7 pruebas en 3/3, MT01 1/3, MT14 y MT18 0/3.
  Detalle en `docs/informes/voz/voltio-voz-pruebas.md`; tabla de diferencias con el chat en
  `docs/informes/voz/voltio-voz-diferencias-con-chat.md`. **Latencia de voz sin medir.**
- **Afecta a:** «Voltio · Voz» v1 (`prompts/voltio-voz/v1/`); el anterior queda en `prompts/voltio-voz/v0/`.
- **Quién:** jzerpa.
- **Estado:** aplicada. Desplegada en development el 09/12/2026 («Deployment bf3afee», commit `01a25ca1-6949…`).
  Vuelta atrás: reactivar «Deployment 6658675».

## D-017 · 2026-12-09 · Una sola pareja de flujos para iOS, Android y web; los de Vera se archivan
- **Qué:** se quedan «Voltio Chat (prototipo)» (texto) y «Voltio · Voz (prototipo, personaje animado)» (voz). Los
  flujos «Vera · Chat» y «Vera · Voz» (demo web del personaje) se archivan: despliegue de development desactivado y
  prefijo «[Archivado]» en el nombre (HappyRobot no tiene «archivar»; se deshace volviendo a desplegar). La web de
  demostración de Vera pasa a usar los dos flujos que se quedan (solo cambian dos variables de su servidor).
- **Por qué:** había cuatro flujos que hacían casi lo mismo. La comparación
  (`docs/informes/voz/comparacion-vera-voltio.md`) dice que los cuatro llevan el mismo conocimiento del 07/12, sin
  contradicciones; que el chat de Voltio es mejor para la app (da por hecho que el cliente la tiene) y es el único
  con pruebas; y que el de Vera · Voz estaba mejor escrito para voz pero hablaba de una web de demostración.
- **Datos:** el conocimiento de Voltio Chat va dentro del prompt; Voltio · Voz usa el componente de prompt
  «Conocimiento Voltio» v1 (copia literal salvo 17 espacios duros). Si se actualiza uno, el otro no se entera.
- **Afecta a:** los cuatro flujos; el componente «Conocimiento Voltio» no se toca y no se puede borrar mientras lo
  use Voltio · Voz.
- **Quién:** jzerpa.
- **Estado:** aplicada el 09/12/2026.

## D-016 · 2026-12-09 · Puntos del protocolo confirmados al equipo de la app
- **Qué:** respuestas a las dudas del equipo que hace la app Android integrada, sacadas del SDK público
  `@happyrobot-ai/sdk` 0.3.1 (tipos de `chat.types.d.ts`) y del código del puente:
  - `message-ack` devuelve el id del cliente en `id` (no hay `message_id`) y el id del servidor en `message.id`.
  - `response-end.content` es el texto final completo: se sustituye la burbuja si no viene vacío; nunca se añade.
  - `expires_at` es una cadena ISO-8601 que el puente pasa tal cual desde HappyRobot: se lee de forma tolerante.
  - No hay longitud máxima documentada; los 1.000 caracteres son decisión nuestra.
  - Cerrar la sesión: hoy nadie la cierra en HappyRobot. Recomendación: la app llama a
    `POST /chat/sessions/{id}/close` con el token de chat como Bearer y luego cierra el socket con 1000, ignorando
    fallos.
- **Por qué:** la especificación v1.3 los dejaba como «por confirmar».
- **Datos:** `response-end` y el formato exacto de `expires_at` **no se han visto en el cable**, solo en el SDK.
  El puente está arriba, en development y no simulado (`/healthz`, 09/12); valida contra el backend `mutua-dev`.
- **Afecta a:** `docs/spec-app/especificacion-chat-nativo.html` (sin actualizar todavía con estos puntos).
- **Quién:** jzerpa. Quién cierra la sesión (D3 de la especificación) lo decide «Jose + backend»: sin decidir.
- **Estado:** comunicada al equipo; especificación pendiente de actualizar.

## D-015 · 2026-12-08 · Especificación para los equipos de iOS y Android
- **Qué:** una web interactiva (`docs/spec-app/especificacion-chat-nativo.html`, v1.3) con los requisitos del chat
  nativo y un prompt tipo por plataforma para que cada equipo lo construya con Claude. La comprobación de que el
  prompt da el resultado esperado está en `docs/spec-app/prueba-de-plan.md`.
- **Por qué:** los equipos de app programan ellos la integración; el prototipo de Android solo es la referencia.
- **Afecta a:** las apps. En los documentos que salen a terceros la URL del puente va como `<URL_DEL_PUENTE>`.
- **Quién:** jzerpa.
- **Estado:** entregada a los equipos. Decisiones abiertas de la especificación: A2, A8 y D3.

## D-014 · 2026-12-08 · Regla de emojis y emoji en el saludo inicial (en curso)
- **Qué:** añadir al prompt una regla sobre el uso de emojis y un emoji en el saludo inicial. Pruebas `EMOJI-01` a
  `EMOJI-03` creadas en la rama.
- **Por qué:** dar un tono más cercano en el chat de la app.
- **Datos:** al pasar las pruebas aparecen dos regresiones en revisión: **R3-08** (una sola pregunta por mensaje) y
  **MT25**. Las ejecuciones están en `datos/` (`ejecuciones/emojis*_grupo_*.json`, no se versionan).
- **Afecta a:** v3 (sin copia en `prompts/` hasta que se cierre).
- **Quién:** jzerpa (no consta por escrito; completar).
- **Estado:** propuesta; **sin desplegar**. Development sigue con la v2 (`dbd0763`).

## D-013 · 2026-12-08 · El conocimiento del caso se versiona en este repo
- **Qué:** prompts, base de conocimiento, pruebas, informes y el código de los dos servicios de Railway pasan de
  `datos/` (sin versionar) a `casos/voltio-chat/`, quitando datos personales y secretos.
- **Por qué:** el prompt se cambiaba en sitio en HappyRobot y las copias vivían en `datos/` o en el scratchpad de una
  sesión, sin historial (P1 de `practicas-centauro.md`, que proponía un repo propio de Voltio). La landing y el puente
  no estaban en ningún repositorio.
- **Afecta a:** todo el caso. Común: C-009.
- **Quién:** jzerpa.
- **Estado:** aplicada.

## D-012 · 2026-12-07 · Landing de pruebas internas en Railway contra el entorno development
- **Qué:** una página propia (Node, sin dependencias) con contraseña, `noindex` y CSP estricta, que crea el token de
  chat en el servidor y conversa por WebSocket con el workflow. Desplegada en Railway (proyecto `voltio-chat-pruebas`,
  servicio `chat`), en modo real contra development. Código en `servicios/landing/`.
- **Por qué:** probar el bot con la API de chat real (latencia, streaming, varios turnos) sin tocar la app ni
  Salesforce. La clave de HappyRobot no llega al navegador.
- **Aprendido al conectarla:** hace falta un despliegue en el entorno elegido y la configuración de ese entorno en
  «Inbound Text Agent»; la clave necesita rol Editor (con Viewer, `POST /chat/tokens` da 404); hay que esperar el
  evento `connected` antes de enviar.
- **Afecta a:** pruebas internas.
- **Quién:** jzerpa.
- **Estado:** aplicada.

## D-011 · 2026-12-07/08 · Integración en la app: pantalla nativa que habla directamente con HappyRobot
- **Qué:** opción (a1) de `docs/informes/app/integracion-app.md`: pantalla nativa (Compose en Android, después
  SwiftUI) y un endpoint del backend de Voltio que valida la sesión de la app y emite el token de chat de HappyRobot
  con la identidad del cliente dentro. Mientras el backend no publique `POST /api/v1/support-chat/token`, lo emite un
  **puente provisional en Railway** (`servicios/puente/`), solo para la variante `development` y para los clientes de
  `ALLOWED_CUSTOMER_IDS`. El chat de Salesforce sigue intacto durante el piloto.
- **Por qué:**
  - **Bring Your Own Bot** (la vía de `docs/informes/agentforce/analisis-conexion.md`) pide el add-on «Agentforce
    Contact Center Digital» con «Partner Messaging Bot», que el contrato de Voltio no tiene.
  - La pantalla propia permite streaming, identidad fiable puesta por el servidor y textos de Voltio; es el patrón de
    Sixt (`docs/informes/chats-referencia/norauto-sixt.md`).
  - El traspaso a una persona se puede añadir después con Bring Your Own Channel
    (`docs/informes/app/traspaso-omnichannel.md`), pero hoy nadie atiende chats en Omni-Channel.
- **Alternativas no elegidas por ahora:** mejorar el agente de Agentforce hasta una v6
    (`docs/informes/agentforce/brechas-agente-actual.md`, 17 a 28 días) o un segundo agente en Agentforce
    (`agente-paralelo.md`); comparativa en `comparacion-plataformas.md`.
- **Afecta a:** app Android (módulo `feature-support-chat` del repo `mutuamad-motor-android`, sin commitear) y backend
  de Voltio.
- **Quién:** jzerpa.
- **Estado:** aplicada en desarrollo (puente desplegado; chat nativo sin commitear). Falta el endpoint del backend.

## D-010 · 2026-12-08 · Modelo `fast-gpt-5.4`
- **Qué:** el nodo «Prompt» pasa de `gpt-6-luna-max` a `fast-gpt-5.4`, con el prompt v2 sin cambios. Desplegado en
  development (Deployment `dbd0763`, commit `01a254c2-033d`).
- **Por qué:** tiempos en un teléfono real (3 sesiones × 8 preguntas, del envío a `response-end`):

  | Modelo | Mediana | p90 | Máximo | Pruebas que pasan siempre (54) |
  |---|---|---|---|---|
  | gpt-6-luna-max | 9,2 s | 22,5 s | 25,5 s | 52 |
  | **fast-gpt-5.4** | **2,8 s** | **3,5 s** | **4,4 s** | **48** |
  | fast-gpt-4.1 | 2,7 s | 3,2 s | 3,3 s | 42 (3 rozan una regla dura) |

  Con la misma latencia que gpt-4.1, es el de mejor calidad; frente a luna-max pierde 4 pruebas a cambio de responder
  unas 3 veces más rápido, sin saltarse ninguna regla dura. Sonnet 5.5 (53/54) no se midió en el teléfono; Haiku 5.5
  quedó descartado (51/54 y un salto de regla dura en MT01).
- **Pruebas que no pasa siempre** (para ajustar el prompt): R3-15, R3-14, R3-09, R3-17, MT06, MT14.
- **Afecta a:** v2 en development.
- **Quién:** jzerpa.
- **Estado:** aplicada. Detalle: `docs/pruebas/comparacion-modelos.md`.

## D-009 · 2026-12-07 · Cómo se prueba el prompt
- **Qué:** pruebas de prompt de HappyRobot en la rama (`eval_mode` custom), cada una ×3, con **revisión a mano** de
  cada respuesta además del juez. «Pasa» = contesta lo preguntado y no incumple ninguna regla dura (D-002); «leve» =
  pasa pero añade o se deja algo secundario. Juego fijo de 54 (MT01–MT27, P1–P6, Extra, R3-01–R3-19). Para medir
  cobertura, 67 mensajes sacados de correos reales (`CORREO-C01…C67`) y 68 de motivos de llamada (`LLAMADA-L01…L68`).
- **Por qué:** el juez se equivocó en 10 de 105 ejecuciones en la primera ronda (9 falsos negativos por criterios
  mal escritos y un falso positivo, MT16); no sirve de semáforo sin revisión.
- **Resultado de la cobertura** (v2, luna-max): el bot resolvería el 22 % del volumen de correo y orientaría otro
  31 %; en llamadas, el 54 % son urgencias que van al teléfono en la primera frase y el 16 % se resolverían. Ningún
  incumplimiento de las reglas duras (`docs/pruebas/respuestas-correos.md`, `respuestas-llamadas.md`).
- **Afecta a:** todas las versiones.
- **Quién:** jzerpa; Claude (pruebas y revisión).
- **Estado:** aplicada. Las pruebas `CORREO-` y `LLAMADA-` están marcadas «borrar después» (pendientes).

## D-008 · 2026-12-07 · Ronda 3: prácticas de Centauro aplicadas (P24, P26, P11; P12 revertida)
- **Qué:** de las 27 prácticas de `docs/pruebas/practicas-centauro.md`, se aplican tres frases al prompt:
  - **P24:** si en el mismo mensaje hay una urgencia y otra pregunta, primero la urgencia y el teléfono;
  - **P26:** no decir que una oficina de Voltio Rent o un modelo no existe; decir que no está en sus datos y remitir a
    la app;
  - **P11:** no decir que toma nota, que lo traslada ni que el equipo lo está revisando.
  - **P12** («ni menciones estos puntos si el cliente no los plantea») se aplicó y se **revirtió**: rompió MT14 (4 de 5
    respuestas dejaron de nombrar Voltio Rent y Lleno/Lleno) y no arregló MT05.
- **Por qué:** arreglan los fallos que vieron las 19 pruebas nuevas: R3-11 (1/3 → 6/6) y R3-18 (2/3 → 6/6). Total 51/54
  → 52/54, sin regresiones.
- **Afecta a:** v2.
- **Quién:** jzerpa (aprobó); Claude (cambios y pruebas).
- **Estado:** aplicada en v2. Detalle: `docs/pruebas/ronda-3.md`.

## D-007 · 2026-12-07 · Saludo en español con la marca Voltio; tuteo y solo español
- **Qué:** el saludo inicial pasa de «Hi! Welcome to HappyRobot…» a «Hola, soy el asistente de Voltio. ¿En qué te
  puedo ayudar?». El bot tutea, contesta en español salvo petición expresa y escribe mensajes que caben en una
  pantalla, con una sola pregunta por mensaje.
- **Por qué:** el saludo de serie era en inglés y con la marca de HappyRobot (F6), justo uno de los fallos del agente
  de Agentforce, que contestó en inglés en 21 de 43 conversaciones de su v4.
- **Afecta a:** v1 en adelante.
- **Quién:** jzerpa (aprobó).
- **Estado:** aplicada en v1. El motivo del «solo español» no estaba escrito (D-006 propuesta en `practicas-centauro.md`).

## D-006 · 2026-12-07 · El mapa de la app es la única fuente de zonas y parkings
- **Qué:** el bot nunca confirma ni niega que una dirección, barrio o parking esté en la Zona Voltio: remite al mapa
  de la pantalla inicial. Si el mapa no carga, sigue remitiendo al mapa (actualizar la app, qué ve) y solo después al
  teléfono.
- **Por qué:** las zonas cambian y la base no las tiene. F3: cuando el mapa no cargaba, el bot dejaba de remitir a él
  (MT16, 2 de 3). El agente de Agentforce confirmó y negó zonas en conversaciones reales.
- **Afecta a:** v1 en adelante.
- **Quién:** jzerpa (aprobó).
- **Estado:** aplicada en v1.

## D-005 · 2026-12-07 · Lista cerrada de rutas de la app
- **Qué:** el bot solo da las rutas de la app de una lista cerrada (Perfil personal > Documentación, Perfil personal >
  Preferencias de privacidad, Menú > Suscripción, Promociones y las dos entradas a Voltio Rent), copiadas literales.
  Cualquier otra navegación está prohibida: pregunta qué ve el cliente o remite al Servicio de Atención al Cliente.
- **Por qué:** F1, MT05 (1 de 3): inventó una ruta. El agente de Agentforce inventó rutas en conversaciones reales.
- **Afecta a:** v1 en adelante.
- **Quién:** jzerpa (aprobó).
- **Estado:** aplicada en v1. Las rutas salen de respuestas de agentes y **no están confirmadas en la app**
  (pendientes 18–21 de `conocimiento/pendiente-de-validar.md`).

## D-004 · 2026-12-07 · «Puntos sin regla confirmada» por encima de la base
- **Qué:** una sección de reglas que prevalece sobre la base (FAQ incluidas) en lo que está pendiente de validar con
  Voltio: edad y antigüedad del carnet, autorización temporal de la DGT, permisos de fuera de la UE, reembolsos,
  batería mínima, recargos y bonificaciones de zona y pausa en la tarifa de 72 h. En esos puntos no da una regla firme
  y no añade requisitos que el cliente no ha preguntado.
- **Por qué:** F2: donde las fuentes se contradicen, el bot daba una regla firme (MT21 0/3, MT06 1/3). Con la sección,
  MT21 3/3 y MT06 3/3.
- **Afecta a:** v1 en adelante.
- **Quién:** jzerpa (aprobó).
- **Estado:** aplicada en v1. Se quita punto a punto cuando Voltio responda. Desde el 14/12/2026 la edad y los
  permisos de fuera de la UE salen de la sección: el bot da la regla de la FAQ (D-020).

## D-003 · 2026-12-07 · Derivación provisional al teléfono o al correo mientras no haya herramienta de casos
- **Qué:** «Cuándo derivas» se sustituye: lo urgente (accidente, avería, no abre, no arranca, no puede finalizar…) va
  al 910 488 617 en la primera frase; lo que necesita gestión se remite al teléfono o a cliente@voltio.com, diciendo
  qué tener a mano. Desde el chat **no se abren casos** y el bot nunca habla de caso abierto, de que el equipo
  contactará ni de número de caso (bloque «PROVISIONAL hasta tener la herramienta de casos»). La respuesta fija de
  objetos perdidos cambia en consecuencia (también en la sección 5.6 de la base).
- **Por qué:** el texto anterior (`conocimiento/cuando-derivas-original-v0.md`) ofrecía abrir un caso, pero el nodo no
  tiene herramienta: el bot daba por enviado algo que no existe (F5, MT17 y MT18).
- **Afecta a:** v1 en adelante. Hay que revisarlo cuando exista la herramienta de casos (P4, P14).
- **Quién:** jzerpa (aprobó).
- **Estado:** aplicada en v1.

## D-002 · 2026-12-07 · Reglas duras del bot
- **Qué:** el bot no da precios; no confirma ni niega zonas ni parkings; no inventa rutas ni pasos de la app; no
  promete reembolsos, ajustes, compensaciones ni plazos; no dice que abre un caso. Son el criterio de «pasa» de todas
  las pruebas (D-009).
- **Por qué:** son los fallos que más daño hacen y los que cometió el agente de Agentforce en conversaciones reales
  (precio de la pausa, suplemento de aeropuerto, zonas, «gestionaremos la devolución», rutas inventadas;
  `docs/informes/agentforce/brechas-agente-actual.md`, §4). Lo que la base «no permite afirmar» está en su cabecera.
- **Afecta a:** todas las versiones.
- **Quién:** jzerpa.
- **Estado:** aplicada. Pendiente de Voltio: si se dan los precios publicados (duda 1 de `pendiente-de-validar.md`);
  hoy la base aún lleva importes de las FAQ.

## D-001 · 2026-12-07 · Un solo prompt con la base de conocimiento dentro
- **Qué:** reglas (unos 8.100 caracteres, en 7 secciones) y base de conocimiento (unos 100.000, entre etiquetas
  `<conocimiento>`) en el mismo nodo, sin herramientas ni base de conocimiento de HappyRobot. La base
  (`conocimiento/conocimiento-voltio.md`) tiene un orden de autoridad: glosario, FAQ oficiales (generales, carsharing,
  Voltio Rent), web pública, tarifas (aisladas entre marcas `<precios>`) y situaciones reales más frecuentes.
- **Por qué:** con un chat de texto sin herramientas, el modelo ve todo el contexto en cada turno y se puede probar en
  el momento. El agente de Agentforce, que busca por trozos en ficheros de la Data Library, fallaba en lo que el
  prototipo convirtió en reglas. Cabe incluso en una plantilla de Agentforce (128.000 caracteres) si un día se lleva
  allí.
- **Afecta a:** todas las versiones.
- **Quién:** jzerpa.
- **Estado:** aplicada. La sección del prompt es una versión recortada de la base completa (sin la sección de
  tarifas, entre otras; comprobado con un diff el 08/12/2026). Fuente de la web: `conocimiento/fuentes/web/` (de unos
  120 artículos de blog y prensa solo entran cinco; duda 3).
