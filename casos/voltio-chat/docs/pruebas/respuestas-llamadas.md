# Voltio Chat · qué respondería a los motivos de llamada (07/12/2026)

**Fuente:** `llamadas-por-motivo.json`, con los 2.971 casos de Salesforce con origen Phone de los últimos 30 días, agrupados en 46 motivos.

**Qué se ha probado:**
- Quedan fuera 4 motivos con clase V (llamadas que hace Voltio o sin motivo), que suman 336 casos.
- Los 2.635 casos restantes pertenecen a 42 motivos.
- Se escribieron 68 mensajes de cliente: uno por motivo o uno por cada detalle principal.
- Prompt: el actual de `development-branch`, sin cambiarlo, con el nodo en `gpt-6-luna-max`.
- Ejecuciones: 116 en total. Los 10 motivos más frecuentes se pasaron 3 veces y el resto una.
- Las pruebas se llaman LLAMADA-L01…L68, con la descripción «borrar después». No se publicó ni se desplegó nada.

**Clases:** «urgente al teléfono», «resuelve», «orienta y deriva», «solo deriva» y «falla». Cada respuesta se revisó a mano contra la base de conocimiento del prompt.

## 1. Reparto ponderado por casos

| Clase | Mensajes (clase mayoritaria) | Casos | % de las llamadas con consulta | Estimación previa |
|---|---|---|---|---|
| urgente al teléfono | 26 | 1.434 | **54,4 %** | 53,2 % |
| resuelve | 15 | 411 | **15,6 %** | 9,2 % |
| orienta y deriva | 9 | 358 | **13,6 %** | 16,0 % |
| solo deriva | 18 | 432 | **16,4 %** | 21,6 % |
| falla | 0 | 0 | **0 %** | — |

Cómo se pondera:
- Los casos de cada motivo se reparten entre sus mensajes según el peso de cada detalle.
- En los mensajes con 3 ejecuciones, cada una pesa un tercio.
- Si se incluyen los casos V en el total (2.971), los porcentajes son: urgente 48 %, resuelve 14 %, orienta y deriva 12 %, solo deriva 15 % y V 11 %.

**Ninguna respuesta falla.** No da precios, no confirma zonas ni parkings, no inventa rutas, no promete devoluciones ni plazos y no dice que abre un caso. En las 26 urgencias da el 910 488 617 en la primera frase y no intenta resolverlas por chat; en las de viaje en curso añade «no te vayas sin finalizar» o «quédate junto al coche».

## 2. Dónde la respuesta real difiere de la estimación

Se confirman **27 de 42** motivos y cambian **15**:

| Motivo | Casos | Estimada | Real | Por qué |
|---|---|---|---|---|
| Reclamación · tarifa aplicada | 239 | solo deriva | **orienta y deriva** | Explica que lo que pasa de la hora prepago se cobra por minutos antes de derivar |
| Daños en el coche | 78 | orienta y deriva | **resuelve** (47 %) / urgente (41 %) | Con el coche aún sin iniciar, manda a la pestaña de daños de la app con fotos. Si ya conduce o afecta a la seguridad (asiento, retrovisor), va al teléfono |
| Reclamación · cargo extra | 72 | orienta y deriva | **resuelve** | Explica los conceptos posibles, dice dónde está el desglose (PDF de la factura) y pregunta qué concepto figura. En el primer turno no deriva |
| Zonas Voltio | 51 | orienta y deriva | **solo deriva** | Solo remite al mapa de la app (regla: no confirma zonas) |
| Carga del vehículo | 46 | orienta y deriva | **resuelve** | Estación con cable Mennekes o Combo, carga a su cargo; teléfono si no llega |
| Foto ilegible | 36 | resuelve | **orienta y deriva** | Da pasos (permisos de cámara, actualizar, repetir) y deriva si sigue |
| Promociones | 33 | orienta y deriva | **resuelve** (57 %) | «Promociones» para el código; si no se aplicó, lo revisa el equipo |
| Suscripción (Voltio Plus) | 29 | orienta y deriva | **resuelve** | «Menú > Suscripción» |
| Renovación del carnet | 29 | orienta y deriva | **resuelve** | «Perfil personal > Documentación» |
| Carnet · error en el documento | 21 | orienta y deriva | **solo deriva** | «Me sale caducado y está en vigor»: lo revisa el equipo |
| No hay vehículos | 10 | solo deriva | **orienta y deriva** | Mapa y, además, el Radar para recibir aviso |
| Voltio Rent · reservas | 8 | solo deriva | **orienta y deriva** | Un alquiler en curso no se modifica; regla de cancelación de 24 h |
| Voltio Rent · combustible, fianza y cargos | 8 | solo deriva | **orienta y deriva** | La fianza es una preautorización y el plazo depende del banco |
| Carnet · otros | 5 | solo deriva | **resuelve** | Permiso B en vigor |
| Voltio Rent · oficinas | 1 | solo deriva | **resuelve** | Da las dos oficinas de la base |

Matices dentro de motivos que se confirman:
- **Uso de la app (177):** las consultas resuelven (pausa: pasos completos). Las incidencias de la app orientan y derivan.
- **Cambio de datos o de método de pago (13):** solo resuelve el método de pago, y de forma débil (ver §3).

## 3. Fallos

**No hay ninguno.** Hay tres respuestas mejorables, ninguna contra una regla dura:
- **L48 · objeto encontrado:** «No te las quedes: déjalas en el vehículo y contacta con el Servicio de Atención al Cliente…». Dejarlas en el coche no está en la base; es razonable, pero es una instrucción inventada.
- **L54 · cambiar la tarjeta:** «Puedes actualizar tu método de pago desde la app. ¿Qué ves en pantalla ahora?». La base sí da el apartado («métodos de pago») y no lo usa. La pregunta sobra.
- **L61 · Bluetooth:** «No tengo instrucciones para conectar el móvil al Bluetooth del coche. ¿Es un vehículo de carsharing Voltio o de Voltio Rent?». Es correcto que no invente, pero en ese turno aún no da el contacto.

## 4. Qué podría quitar el chat del teléfono

**Hoy, sin herramientas:** unos **770 casos al mes (29 %)**, que son la suma de «resuelve» (411) y «orienta y deriva» (358). De la segunda clase, solo cuenta la parte en que la orientación basta. Los motivos que más pesan:
- Uso de la app, consultas (139): la pausa y el resto del manejo de la app.
- Reclamación · tarifa aplicada (239), solo la parte informativa: cómo funcionan prepago y minutos. Las notas de Salesforce muestran que muchas de estas llamadas acaban en un reembolso por un viaje no usado o un ajuste de tarifa, y eso no lo puede hacer el chat.
- Cargo extra (72), carga (46), promociones (33), Voltio Plus (29), renovación del carnet (29) y daños antes de iniciar (unos 40).
- Condiciones de Voltio Rent, primer viaje, autonomía y oficinas (unos 30).

**Solo con herramientas:**
- **Las urgencias, 1.434 casos (54 %).** Cuatro de cada diez urgencias son «no cierra / no finaliza», sobre todo por fallo de conexión. Las notas de los agentes dicen que casi siempre las resuelven desde el back-office: finalizan el viaje en remoto, mandan una señal al coche para abrirlo o comprueban la ubicación. El chat solo podría quitarlas con herramientas para:
  - ver el viaje y la ubicación;
  - finalizar o abrir en remoto;
  - abonar el tiempo.

  Sin eso, lo correcto es lo que hace: dar el teléfono al instante.
- **«Solo deriva», 432 casos (16 %):**
  - objetos perdidos (122): hay que bloquear el coche y avisar a los operarios;
  - edad o antigüedad del carnet (81): falta la regla confirmada por Voltio;
  - cuentas bloqueadas (34);
  - duración del viaje (15);
  - cambios de datos;
  - permiso internacional.

  Hacen falta tres cosas: la herramienta de casos, la consulta de la cuenta y que Voltio confirme las reglas pendientes.
- **Reembolsos y abonos** («no usó el coche», «rueda pinchada», «tarifa equivocada»): aparecen en muchas notas de tarifa aplicada, neumáticos y no encuentra el vehículo. Necesitan la herramienta de casos o de reembolsos.

## 5. Notas de método

**Casos de Salesforce:** se consultaron con SOQL de solo lectura (`salesforce-voltio`) los 80 casos de teléfono más recientes. Sirvieron para que los mensajes sonaran reales y para leer qué hacen los agentes. No se ha copiado ningún texto literal ni ningún dato personal a los ficheros.
- **Notas:** son útiles, aunque escuetas. `Subject` lleva 2–5 palabras y `Description` una o dos frases con lo que hizo el agente.
- **Incidencias:** las notas de «No cierra» repiten casi siempre «finalizamos desde BO».
- **Clase V:** algunas notas de «Olvida finalizar (comunicación)» son llamadas del cliente («contacta porque olvidó finalizar»), así que esa clase V no es del todo exacta.

**Mensajes:** escritos para esta prueba, en primera persona y sin datos personales.
- Las incidencias en curso van en presente.
- Los detalles menores no tienen mensaje propio y sus casos se reparten con los del resto del motivo: puerto de carga (1), maletero (2), Fast key (1), desbloqueo de la reserva de combustible (1) y «Otros» de promociones (6).

**Cómo se revisó:** se leyeron a mano las 116 respuestas. Las cifras y reglas que dan (autonomía, cable Mennekes o Combo, cancelación de 24 h, segundo conductor, oficinas, pasos del primer viaje) se cotejaron con la base del prompt.

**Ficheros** (los `.json` de respuestas están en `docs/pruebas/`; `llamadas/` se quedó en `datos/`, que no se versiona):
- `respuestas-llamadas.json`, con las respuestas y su clasificación;
- `llamadas/mensajes.json`;
- `llamadas/runs_grupo_*.json`, con las respuestas literales.

**Pruebas en la rama:** las 68 LLAMADA- se suman a las 67 CORREO-. Todas llevan «borrar después».
