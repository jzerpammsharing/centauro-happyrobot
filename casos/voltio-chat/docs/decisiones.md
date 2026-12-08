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
- **Estado:** aplicada en v1. Se quita punto a punto cuando Voltio responda.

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
