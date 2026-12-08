# Pendientes del caso Voltio Chat

Estado a 08/12/2026. Lo que está resuelto se marca con [x] y fecha.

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
- [ ] **Regla de emojis y emoji en el saludo (D-014):** sin desplegar; revisar las regresiones R3-08 y MT25 antes de
      decidir. Al cerrarla, copiar la v3 en `prompts/voltio-chat/v3/` y actualizar `workflows.md`.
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
- [ ] **Borrar las pruebas de medición** de la rama, marcadas «borrar después»: `CORREO-C01` a `CORREO-C67` y
      `LLAMADA-L01` a `LLAMADA-L68`. Decidir también qué hacer con `EMOJI-01` a `EMOJI-03` al cerrar D-014.
- [ ] Medir créditos por conversación en Analytics con tráfico real de development (no se pudo con las pruebas de
      prompt: no son runs del workflow).

## Integración
- [ ] **Endpoint del backend de Voltio** `POST /api/v1/support-chat/token` (bloquea el prototipo en la app). Cuando
      exista, apagar el puente de Railway (`servicios/puente/`).
- [ ] Que la API de chat acepte el WebSocket desde la app (pregunta 7 de `integracion-app.md`).
- [ ] **Chat nativo** (`feature-support-chat`, repo `mutuamad-motor-android`): está sin commitear. Faltan sus tests
      (`src/test` y `src/androidTest`), que en ese repo solo se escriben con confirmación expresa, y el ticket de
      Jira (`VOL`).
- [ ] `ALLOWED_CUSTOMER_IDS` del puente está vacío: todo devuelve 403 hasta que se rellene en Railway.
- [ ] El APK del emulador sigue apuntando al deployment `VoltioChatIAAgent` del sandbox hasta que se reinstale
      (`docs/informes/app/fase1-chat-salesforce-actual.md`).
- [ ] Landing: si el agente también saluda en su primera respuesta, el saludo sale dos veces (quitar `GREETING` de
      `servicios/landing/public/app.js`).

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
