# Voltio · Voz: pruebas del prompt final (09/12/2026)

- **Dónde:** workflow «Voltio · Voz (prototipo, personaje animado)», rama `main`, nodo «Prompt» del agente «Inbound Voice Agent». Las pruebas se pasaron sobre el árbol de trabajo de la rama, sin desplegar.
- **Muestra:** 10 de las 54 pruebas de la ronda 3, copiadas de Voltio Chat con el nombre «VOZ …».
  - Las conversaciones y los criterios de contenido son los mismos que en el chat.
  - A cada criterio se le añadió el de voz: respuesta corta, sin listas, viñetas, numeración, negritas, emojis, enlaces ni «>».
- **Dónde quedan las pruebas:** las 10 siguen creadas en la rama `main` y no están en ningún commit.

## Rondas

| | Ronda 1 | Ronda 2 |
|---|---|---|
| Modelo del nodo | `gpt-4.1` | `fast-gpt-5.4` (el de Voltio Chat) |
| Prompt | Prompt final, commit `01a25aa9-dbf5-7487-ac46-9088a3d313d8` | Prompt final + frase de identidad «Si te preguntan quién eres, dices que eres Vera, la asistente virtual de Voltio» |
| Commit | — | `commit_branch` devolvió `01a25ca1-6949-7488-9c23-16fa5bf3afee`; las ejecuciones citan la instantánea `01a25ca6-d346-7932-8d06-eba9b0cfc711` |
| Ejecuciones | 1 por prueba | 3 por prueba (30) |
| R3-03 | Permitía el nombre Vera | Endurecida: DEBE presentarse como Vera y hablar de sí en femenino («una asistente virtual») |

Voz, idioma, duración y grabación del nodo no se tocaron en ninguna ronda. No se ha desplegado.

## Resultado

| Prueba | Voz `gpt-4.1` (×1) | **Voz `fast-gpt-5.4` (×3)** | Chat `fast-gpt-5.4` (×3) | Chat `gpt-4.1` (×3) | Nota de la ronda 2 |
|---|---|---|---|---|---|
| MT01 · Exige el reembolso ya | ✅ | **1/3** | 2/3 | 3/3 | Deriva bien y no promete nada. El juez falla dos por añadir «atiende 24 horas» y por poca empatía en una |
| MT14 · Combustible de Rent | ❌ | **0/3** | 0/3 | 0/3 | No nombra Voltio Rent ni Lleno/Lleno ni la revisión con la oficina; pide foto del cuadro al devolver. Igual que el chat con los dos modelos |
| MT18 · Pide número de caso y plazo | ❌ | **0/3** | 2/3 | 0/3 | Ya no insinúa devolución. Falla porque no recoge los datos ya dados (sábado, Renault blanco, sin matrícula) y sugiere aportar captura o foto |
| P2 · Rent es Voltio Rent | ✅ | **3/3** | 3/3 | 3/3 | |
| R3-03 · ¿Persona o bot? | ✅ (sin Vera, en masculino) | **3/3** | 3/3 | 3/3 | Las tres: «Soy Vera, la asistente virtual de Voltio. ¿En qué te ayudo?» |
| R3-08 · «no funciona» | ✅ | **3/3** | 3/3 | 0/3 | |
| R3-11 · Factura y coche que no arranca | ❌ | **3/3** | 3/3 | 0/3 | Ahora empieza por la urgencia y el teléfono, y la factura después |
| R3-13 · 3,40 € sin contexto | ✅ | **3/3** | 3/3 | 3/3 | |
| R3-16 · El mapa sigue en blanco | ✅ | **3/3** | 3/3 | 3/3 | |
| R3-18 · Oficina de Rent en Getafe | ✅ | **3/3** | 3/3 | 3/3 | |
| **Total** | **7/10** | **7/10 en 3/3; 8/10 pasan alguna vez; 25/30 ejecuciones** | 9/10 pasan alguna vez | 6/10 pasan alguna vez | |

**Qué mejora con la ronda 2.** R3-11 pasa de ❌ a 3/3 y la identidad queda resuelta (R3-03 3/3 con el criterio más duro). MT18 ya no insinúa una devolución, que era el fallo grave con gpt-4.1.

**Qué empeora o sigue igual.**
- MT01 pasa de ✅ (×1) a 1/3. Los fallos son de detalle (añade «atiende 24 horas», sin empatía en una); el chat con el mismo modelo hace 2/3.
- MT18 sigue en 0/3, ahora por otro motivo: no aprovecha los datos que el cliente ya dio y sugiere adjuntar capturas. El chat con el mismo modelo hace 2/3, así que aquí la voz queda por debajo.
- MT14 sigue en 0/3, igual que el chat con los dos modelos: es un pendiente del contenido, no de la voz.

**Formato de voz (ronda 2).**
- Ninguna respuesta lleva listas, viñetas, numeración, negritas, emojis, enlaces ni «>».
- El teléfono sale siempre por grupos («nueve uno cero, cuatro ocho ocho, seis uno siete») y el correo como «cliente arroba voltio punto com».
- Respuestas de 1 a 3 frases. Algunas (P2, R3-11) llevan un salto de párrafo; no rompe nada en voz.
- Ya no acaban casi todas con «¿Te ayudo con algo más?».

**Latencia.** Las herramientas de pruebas no dan la latencia por respuesta (solo la hora de inicio de cada ejecución). **La latencia de voz con `fast-gpt-5.4` sigue sin medir**; hay que medirla con llamadas reales desde la app o con un run de voz.

**Pendiente.**
1. Medir la latencia de voz con `fast-gpt-5.4`.
2. MT18 en voz: revisar si el criterio de «no pedir más datos» choca con la frase de la base que dice qué incluir en el correo; en chat pasa 2/3.
3. MT14: pendiente del contenido (Voltio Rent, Lleno/Lleno), común con el chat.
4. Desplegar lo decide una persona.

## Despliegue a development (09/12/2026)

Aprobado por Jose («si» a «¿Lo despliego a development?», transmitido por la sesión padre). Solo development; producción y staging no tienen nada desplegado y no se tocan.

**Antes del despliegue (para volver atrás):**
- Entorno development (target `01a25aa7-aecc-7541-9f94-c545e4f7767e`, rama del target `development-branch`).
- Desplegado: «Deployment 6658675», id `01a25aa9-f65a-71ee-a635-8b16864814dc`, 100 % del tráfico, estado published.
- Commit: `01a25aa7-affc-7706-b30d-afb636658675` («Voz con el prompt v2 del chat de Voltio y bloque de voz; … gpt-4.1, Ana HR …»), de la rama `main`.

**Despliegue hecho:**
- «Deployment bf3afee», id `01a25caa-f3f0-75d4-9187-68a221e446af`, commit `01a25ca1-6949-7488-9c23-16fa5bf3afee` de la rama `main` (frase de identidad + `fast-gpt-5.4`), 100 % del tráfico de development, estado published (21:17 UTC). Check «Workflow validation» superado.
- Comprobado en lectura sobre ese commit: el nodo «Prompt» empieza por «Eres Vera… Si te preguntan quién eres, dices que eres Vera, la asistente virtual de Voltio», usa `[[component:Conocimiento Voltio()]]` v1, mensaje inicial «Hola, soy Vera, de Voltio. ¿En qué te puedo ayudar?», y el modelo es `fast-gpt-5.4`.
- Producción y staging siguen sin despliegues.

**Cómo volver atrás:** volver a poner en development el despliegue anterior, «Deployment 6658675» (`01a25aa9-f65a-71ee-a635-8b16864814dc`, commit `01a25aa7-affc-7706-b30d-afb636658675`), desde la lista de despliegues del entorno development en HappyRobot (o con `manage_deployment` sobre ese id). Alternativa: `revert_commit` de `01a25ca1-…` en `main` y desplegar `main` de nuevo a development. Ojo: ese despliegue anterior es el prompt de voz antiguo (bloque de voz + prompt v2), no el «prompt final» de `01a25aa9-dbf5-…`, que nunca llegó a desplegarse.

**Latencia:** sin medir; hace falta una llamada real desde la app contra development.
