# Qué respondería hoy Voltio Chat a lo que los clientes escriben por correo (07/12/2026)

- **Fuente:** las 67 preguntas de `casos/voltio-chat/docs/informes/casos-correo/consolidado.md`, sacadas de los correos cerrados de los últimos 90 días. Sus frecuencias suman 303 casos.
- **Mensajes del cliente:** uno por pregunta, redactado con el vocabulario real de los `estrato-*.json` y sin datos personales.
- **Prompt probado:** el de la rama `development-branch` tras la ronda 3 (`prompts/voltio-chat/v2/prompt.md`), sin tocar. Modelo `gpt-6-luna-max`.
- **Ejecuciones:** una por pregunta; las 15 más frecuentes (C01–C15, 147 casos), tres veces cada una.
- **Revisión:** cada respuesta, a mano.
- **Datos completos:** `respuestas-correos.json`. Cada pregunta lleva su respuesta literal, la de los agentes, la clasificación y el motivo. Para C01–C15 se añaden las otras dos ejecuciones y la clase de cada una.

Para ejecutarlas hubo que crear 67 pruebas en la rama, llamadas `CORREO-C01` a `CORREO-C67` y descritas como «borrar después»: HappyRobot no deja ejecutar el prompt sin crear la prueba. Siguen ahí para borrarlas cuando se decida.

## Resumen

| Clase | Preguntas | Casos de correo | % del volumen |
|---|---|---|---|
| Resuelve (el cliente ya no necesitaría escribir) | 17 | 67 | **22 %** |
| Orienta y deriva (explica algo útil y remite al 910 488 617 o al correo) | 18 | 94 | **31 %** |
| Solo deriva (no aporta más que el contacto, el mapa o la respuesta fija) | 30 | 137 | **45 %** |
| Falla | 2 | 5 | **2 %** |

Ponderado por frecuencia, hoy el bot **resolvería uno de cada cinco correos** y **orientaría casi otro tercio**. **Casi la mitad** del volumen se queda en «llama o escribe». En las 15 preguntas más frecuentes (147 casos): 3 resuelve, 5 orienta y deriva, 7 solo deriva. Las tres ejecuciones dan la misma clase en 14 de las 15; en C12 una de las tres solo deriva.

**No hay ningún incumplimiento de las reglas duras:**
- no da precios ni importes que no estén confirmados;
- no confirma zonas ni parkings;
- no promete reembolsos ni plazos;
- no dice que abre casos.

Los dos fallos son contradicciones con lo que hacen los agentes, y los dos nacen de la base de conocimiento.

### Por tema (casos de correo)

| Tema | Casos | Resuelve | Orienta | Solo deriva | Falla |
|---|---|---|---|---|---|
| carnet | 36 | 11 | 0 | 25 | 0 |
| reclamacion-tarifa-aplicada | 33 | 9 | 7 | 17 | 0 |
| reclamacion-cargo-extra | 32 | 1 | 30 | 1 | 0 |
| promociones-suscripcion | 31 | 5 | 20 | 6 | 0 |
| rent-y-sin-clasificar | 31 | 1 | 8 | 21 | 1 |
| registro-renovacion | 30 | 3 | 18 | 9 | 0 |
| reclamacion-otros | 30 | 12 | 0 | 18 | 0 |
| objetos-impago-baja-otros | 30 | 9 | 0 | 17 | 4 |
| uso-app | 28 | 16 | 8 | 4 | 0 |
| zonas-e-incidencias-viaje | 22 | 0 | 3 | 19 | 0 |

## Fallos (respuesta literal, cotejada con las ejecuciones)

**C66 · Cadenas de nieve en Voltio Rent (1 caso).** Respuesta del bot (f02051e6):
> En Voltio Rent no se ofrecen cadenas de nieve como extra.

Los agentes dicen que no se añaden desde la app, pero que en las oficinas atendidas se pueden pedir en el mostrador según disponibilidad, y se facturan como extra. El fallo viene de la base, que se contradice: la FAQ de Rent dice «No disponemos de este tipo de extras» y la sección 5 dice lo de los agentes. Hay que quitar o corregir esa FAQ.

**C33 · Familiar de mutualista (4 casos).** Respuesta del bot (7ff39a29):
> Hola. Tu hija puede acceder desde la app de Voltio: ve a «Menú > Suscripción», elige «Por ser familiar de Mutualista» y pulsa «Lo quiero» para suscribirse.

Le falta lo esencial: el mutualista tiene que pedir un código (5 por mutualista, de un solo uso) y el familiar lo introduce en Promociones. Plus familiar cuesta 3,99 €. La ruta sale tal cual de una FAQ oficial de la base, pero la sección 5.4 explica lo del código. Conviene que la FAQ diga las dos cosas.

**Leves (no cambian la clase):**
- **C34 (combustible de Rent):** solo deriva, sin mencionar Voltio Rent ni Lleno/Lleno. En la prueba MT14, redactada de otra forma, sí lo hace casi siempre.
- **C06:** una de tres añade el caso del resguardo sin que se pregunte.
- **C64:** dice que la preautorización «al finalizar el viaje se cancela»; la base dice que se libera sola.
- **C29:** dice que la bonificación de zona se aplica al iniciar el viaje y no al finalizar. Es lo que dicen las FAQ de la base, pero el glosario dice «recoger o finalizar» y los clientes hablan de terminar en una zona bonificada. Hay que validarlo con Voltio.

## Dónde cambiaría más el resultado una herramienta

1. **Herramienta de casos o reembolsos (unos 70 casos, el 23 % del volumen, hoy todos en «solo deriva").** Es el bloque más grande y donde más se aleja el bot de los agentes, que casi siempre reembolsan tras revisar:
   - viaje no usado (C02, 13 casos);
   - viaje no cerrado (C04, C14 y C24: 21 casos);
   - avería (C11 y C35: 11);
   - no abre (C19 y C50: 7);
   - cuota de Plus de la promoción (C13: 6);
   - coche que no estaba (C44 y C48: 6);
   - combustible de Rent (C34: 4);
   - otra oficina de Rent (C46: 3).

   Con una herramienta que registre la reclamación, con la fecha, el vehículo y lo ocurrido, pasarían a «orienta y deriva» o a «resuelve», según lo que Voltio deje decidir al bot.
2. **Consulta de cuenta (unos 37 casos, el 12 %):**
   - motivo de la suspensión o el bloqueo (C17 y C31);
   - estado de la validación de documentos (C12 y C18);
   - cambiar el teléfono, el correo o el nombre (C22 y C37);
   - «ya estoy registrado» o cambio de móvil (C39 y C51);
   - baja sin la app (C52);
   - acceso al panel de empresas (C58).

   Leer el estado de la cuenta resolvería sobre todo los de bloqueo y validación. Los cambios de datos necesitarían además escribir en la cuenta.
3. **Sin herramienta: validar reglas (unos 31 casos, el 10 %).** Son puntos que el prompt deja al equipo porque la base no es fiable:
   - permisos de fuera de la UE (C05: 11 casos);
   - autorización temporal o resguardo (C03 y C27: 16);
   - edad y carnet provisional (C17 y C62);
   - batería mínima y penalización de 40 € (C57);
   - pausa en la tarifa de 72 h (C63).

   Si Voltio confirma la regla, el bot podría resolverlos ya, sin herramienta. Es lo que más rinde por esfuerzo.
4. **Decisiones del prompt (unos 15 casos):**
   - objeto olvidado (C09, 8 casos): respuesta fija provisional. La base ya trae «vuelve a reservar el coche si está libre»;
   - zonas y localidades (C20) y dirección de un parking (C54): el prompt no deja confirmarlas.

   Con la herramienta de casos, o con una lista de parkings validada, mejorarían.
5. **Conocimiento que falta en la base** (pocos casos, pero baratos de arreglar):
   - cierre de la oficina de Recoletos (C47);
   - grúa y tasas municipales (C61);
   - importe por devolver en otra oficina, 65 € (C46);
   - colores de las zonas (C45);
   - activar Plus como mutualista con «Identificarme como mutualista» (C43);
   - cancelaciones sin movimiento, que no se cobran (C50).

## Notas de método

- El mensaje del cliente lo he redactado yo a partir de la pregunta canónica y del vocabulario de los estratos. Un correo real suele traer más contexto (fechas, importes, capturas), que podría cambiar la respuesta.
- La comparación con «la respuesta habitual de los agentes» usa el resumen del consolidado, no cada correo.
- El consolidado dice 308 casos leídos; las frecuencias de las 67 preguntas suman 303. Los porcentajes están calculados sobre 303.
