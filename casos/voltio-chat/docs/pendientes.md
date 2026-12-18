# Pendientes del caso Voltio Chat

Estado a 09/12/2026. Lo que está resuelto se marca con [x] y fecha.

## Con Voltio (validar el contenido)
- [ ] **Las 21 dudas** de `conocimiento/pendiente-de-validar.md`: precios (sí o no), parkings, zonas y Boadilla, blog
      y prensa, contradicciones entre fuentes oficiales (batería mínima, oficinas de Rent, texto interno en las FAQ,
      trato de usted), reglas que los agentes aplican distinto (edad, autorización de la DGT, permisos de fuera de la
      UE, reembolsos, recargos de zona, pausa en la tarifa de 72 h, baja de cuenta, cambio de teléfono, objetos
      perdidos, multas) y las cuatro rutas de la app sin confirmar. Web para que las contesten:
      `docs/web-validacion/index.html`. Ninguna se da por resuelta (P10 de `docs/pruebas/practicas-centauro.md`).
- [ ] Contrastar las rutas de la app (dudas 18–21) con el código de la app antes de abrir el chat a clientes. La
      ruta «Mis Viajes» está en la base pero no en la lista cerrada del prompt.
- [ ] Fallos que nacen de la base (`docs/pruebas/respuestas-correos.md`): C66 (la FAQ de Rent niega las cadenas de
      nieve y la sección 5 dice que se piden en mostrador) y C33 (falta el código del familiar de mutualista).
- [ ] Si se quiere que el bot pida el teléfono de registro o el DNI/NIE (línea «Datos para localizar una cuenta»).
- [ ] Aprobación de legal para enviar conversaciones de clientes a HappyRobot y texto del aviso de IA (bloquea pasar a
      clientes reales; `docs/informes/app/integracion-app.md`, pregunta 13).

## Prompt
- [ ] Validar con Voltio lo que D-020 añadió a la base sin fuente: ticket del repostaje en Rent; señalizar, fotos,
      datos del otro conductor y declaración amistosa en un accidente. Y confirmar la regla de la FAQ de edad y de
      permisos de fuera de la UE, que el bot ya da (dudas 8 y 10).
- [ ] **Regla de emojis y emoji en el saludo (D-014):** estado sin cerrar por escrito. El 09/12 el árbol de la rama
      tenía el saludo con 👋 y ninguna regla de emojis en el prompt, que no había cambiado desde la ronda 3. Antes: sin desplegar; revisar las regresiones R3-08 y MT25 antes de
      decidir. Al cerrarla, copiar el prompt en la versión siguiente (la v3 ya es la de D-020) y actualizar `workflows.md`.
- [ ] Pruebas que `fast-gpt-5.4` no pasa siempre: R3-15 (confirma un paso de pantalla no documentado: «pulsa el
      lápiz»), R3-14, R3-09, R3-17, MT06 y MT14 (`docs/pruebas/comparacion-modelos.md`, §7).
- [ ] Base: arreglar la numeración del «Orden de autoridad» (salta del 3 al 5) y quitar las líneas que dicen «se abre
      un caso» cuando exista la herramienta (P4).
- [ ] Reescribir los criterios de prueba mal escritos antes de usar el juez sin revisión a mano: R3-04, R3-16,
      R3-17, MT14, MT17, MT18 (`docs/pruebas/ronda-3.md`, §7).
- [ ] Sin probar: conversaciones de más de cuatro turnos, adjuntos o imágenes.
- [ ] **Puerta 0 y antiobjetivos** antes de abrir el chat a clientes (P8).

## HappyRobot
- [ ] **Streaming:** la respuesta llega en un solo `response-chunk`; la documentación no dice cómo activar la
      respuesta por trozos. Preguntar a HappyRobot (para que la primera palabra salga en menos de 1 s).
- [x] ~~Borrar las CORREO y las EMOJI~~: borradas el 14/12/2026, con copia en
      `docs/pruebas/puerta/pruebas-retiradas-chat-2026-12-14.json` (D-020).
- [x] ~~Las LLAMADA con criterio genérico~~: las 62 retiradas el 14/12/2026, con copia en
      `docs/pruebas/puerta/pruebas-retiradas-chat-llamada-2026-12-14.json` (D-020). Si se quieren recuperar, hay que
      escribirles un criterio propio antes de volver a meterlas en la puerta.
- [x] ~~Puerta en «Warn only» y despliegue a producción~~: hecho el 14/12/2026 (D-020). Chat `c90b7a9`, voz `0cfc711`.
      Revisar a mano los avisos de la puerta en cada despliegue. En la voz, la puerta seguía en «Passing required» al
      desplegar (pasó 10/10): confirmar si también se quiere en «Warn only».
- [ ] R3-02 falla en las tres pasadas y MT06 en dos sobre el commit del chat: MT06 menciona edad o antigüedad sin que se
      pregunte; R3-02 no dice que el teléfono es 24 horas y vuelve a ofrecer ayuda por el chat. Corregir en la siguiente
      versión del prompt (chat y voz).
- [ ] La puerta de producción corre cada prueba **una sola vez** y la puntúa un juez. En cada pasada del 14/12
      fallaban 3 o 4 pruebas distintas que en la pasada anterior habían pasado. Con 122 pruebas, ese ruido impide
      tener el 100 % de forma estable. Preguntar a HappyRobot si se pueden dar varios intentos o fijar un umbral.
- [ ] Actualizar el componente «Conocimiento Voltio» (v1) con los cambios de la base de D-020 (5.1, 5.2, 5.3, 5.7).
      Hoy el prompt de voz los da como reglas que prevalecen sobre el componente.
- [ ] Medir créditos por conversación en Analytics con tráfico real de development (no se pudo con las pruebas de
      prompt: no son runs del workflow).

## Integración
- [ ] **Endpoint del backend de Voltio** `POST /api/v1/support-chat/token` (bloquea el prototipo en la app). Cuando
      exista, apagar el puente de Railway (`servicios/puente/`).
- [ ] Que la API de chat acepte el WebSocket desde la app (pregunta 7 de `integracion-app.md`).
- [ ] **Chat nativo** (`feature-support-chat`, repo `mutuamad-motor-android`): subido a GitLab el 09/12 en las ramas
      `app-voltio/prototype-support-chat-happyrobot` (texto) y `app-voltio/prototype-support-chat-voice` (texto y
      voz con Vera), sin merge request. Faltan sus tests
      (`src/test` y `src/androidTest`), que en ese repo solo se escriben con confirmación expresa, y el ticket de
      Jira (`VOL`).
- [ ] `ALLOWED_CUSTOMER_IDS` del puente: añadir en Railway los `customer_id` de los usuarios de prueba del equipo
      de la app; quien no esté en la lista recibe 403 (lista actual sin revisar el 09/12).
- [ ] **Quién cierra la sesión** al pulsar «Finalizar chat» (D3 de la especificación, D-016): sin decidir.
- [ ] Actualizar la especificación (`docs/spec-app/`) con los puntos del protocolo ya confirmados (D-016) y ver en el
      cable `response-end` y el formato de `expires_at`.
- [ ] Decisiones A2 y A8 de la especificación.
- [ ] Voz en el puente desplegado: comprobar que tiene `HAPPYROBOT_VOICE_WORKFLOW_ID` y el código de voz.
- [ ] El APK del emulador sigue apuntando al deployment `VoltioChatIAAgent` del sandbox hasta que se reinstale
      (`docs/informes/app/fase1-chat-salesforce-actual.md`).
- [ ] Landing: si el agente también saluda en su primera respuesta, el saludo sale dos veces (quitar `GREETING` de
      `servicios/landing/public/app.js`).

## Voz (D-017, D-018)
- [x] ~~Chat v4 (D-022 y D-023)~~: en producción el 17/12/2026 (`ae96f1f`).
- [ ] **Voz v4 (D-022 y D-023):** en la rama `main`, sin commit ni despliegue. Bloqueada por la puerta de la voz en
      «Passing required».
- [ ] El chat escribe la dirección de la web como texto; el widget no la convierte en enlace.
- [ ] El prompt de chat sigue diciendo que atiende «dentro de la app» y que el cliente ya la tiene instalada.
- [ ] **Desplegar la voz v3 (Volti, D-021):** commit `01a275d2` en `main`, sin desplegar. Antes, decidir si la voz
      pasa a una masculina (hoy «Ana HR») y qué se hace con la app, que usa este flujo y enseña a Vera.
- [ ] El prompt de voz dice que atiende «dentro de la app» y que el cliente ya la tiene instalada; desde el widget de
      la web eso no es cierto. Sin cambiar.
- [ ] **Medir la latencia de voz** con `fast-gpt-5.4` con una llamada real desde la app. Con `gpt-4.1` se vieron unos
      22 s entre pregunta y respuesta en un run de Vera · Voz.
- [ ] MT18 en voz (0/3): no aprovecha los datos que el cliente ya dio y sugiere adjuntar una captura; el chat hace
      2/3. MT14 (0/3) falla igual en el chat: hueco de contenido (Voltio Rent, Lleno/Lleno).
- [ ] Juego completo de pruebas de voz: hoy solo hay 10 de las 54, creadas en la rama y fuera de commit.
- [ ] **Una sola fuente de conocimiento:** cambiar el `<conocimiento>` escrito dentro del prompt de chat por el
      componente «Conocimiento Voltio» y repetir las 54 pruebas.
- [ ] Si el chat de texto se presenta como Vera: la tarjeta de la app dice «Hola, soy Vera» y el prompt de chat
      sigue siendo «el asistente», sin nombre; el agente del nodo se llama «Paul».
- [ ] Inactividad y duración de la sesión de chat: valores por defecto (una sesión se cerró a los 2 min el 08/12).
- [ ] Quitar «(prototipo)» de los nombres de los dos flujos que se quedan.
- [ ] La web de demostración de Vera (`personaje2d/hr`) no está en ningún repositorio.

## Web pública (D-019)
- [ ] **Voz en la web de Voltio (D-026):** la agencia tiene que cambiar la cabecera `Permissions-Policy` de la web a
      `microphone=(self)`, primero en web-dev. Después, encender «Web de Voltio» en el panel y probar una llamada.
- [ ] Probar una llamada de voz real en la página de demostración (`/demo` del servidor del widget).
- [ ] Confirmar el visto bueno legal del aviso de micrófono y el coste por llamada antes de encender la voz en la
      web (D8 del diseño del widget).
- [ ] La demostración es una foto de la home del 18/12/2026: rehacerla si la web cambia.
- [ ] El entorno de pruebas del widget no tiene volumen: allí los interruptores vuelven a su valor al reiniciar.
- [ ] Prueba del widget contra development: poner la clave de HappyRobot en el `.env` local de `servicios/widget/`.
- [ ] Decidir D1–D10 de `servicios/widget/diseno.md` (widget propio u oficial, canal web en el prompt, alojamiento,
      clave propia, límites, textos legales, voz en la web).
- [ ] Publicar el servidor del widget, pedir a la agencia sus dominios y darle la guía con la URL real.

## Salesforce (solo si se quieren herramientas o traspaso a persona)
- [ ] **Usuario de integración** y External Client App en la org de Voltio (quedan 2 licencias Salesforce Integration
      libres). La credencial «SalesforceC» del espacio de HappyRobot es la de Centauro y no sirve
      (`docs/informes/herramientas/herramientas-salesforce.md`).
- [ ] Valor de origen «Chat IA» en `Case.Origin` y, si lo aceptan, una casilla «Creado por el bot».
- [ ] **Licencia de Bring Your Own Bot:** el contrato no tiene «Agentforce Contact Center Digital» con «Partner
      Messaging Bot». Solo hace falta si se elige esa vía (`docs/informes/agentforce/analisis-conexion.md`).
- [ ] Traspaso a persona por Bring Your Own Channel: confirmar la licencia «Partner Messaging» con Salesforce y quién
      atendería (hoy nadie trabaja chats en Omni-Channel; `docs/informes/app/traspaso-omnichannel.md`).

## Repo
- [ ] Decidir si se quedan en `conocimiento/fuentes/web/` los nombres de personas públicas citadas en el blog y en
      las notas de prensa (se quitaron solo los contactos de prensa con teléfono y correo).
