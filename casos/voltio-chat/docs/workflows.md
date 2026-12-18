# Workflows del caso Voltio Chat

## Voltio Chat (prototipo)

- **workflow_id:** `01a2518b-2ff7-743e-820a-04bc051f7094`
- **Rama de trabajo:** `development-branch` (`01a2518b-2fff-7a96-abd6-48354afb4442`). No hay `production-branch` en uso.
- **Nodos:** trigger de chat, nodo de agente de texto «Inbound Text Agent» (configuración propia por entorno: nombre del
  agente y canal Chatbot en development; dominios registrados: el de la landing de Railway y `http://localhost:3417`)
  y el nodo «Prompt» (`01a2518b-303f-7614-b7b2-60d011c8f1c2`), que solo tiene dos campos editables: `model` y
  `prompt`. Sin herramientas.
- **Entornos:** solo **development**. Nada en staging ni en producción.
- **Cómo se habla con él:** API de chat de HappyRobot (token de chat → sesión → WebSocket), desde la landing de
  pruebas (`servicios/landing/`) o desde el chat nativo de la app a través del puente (`servicios/puente/`).
- **Saludo:** lo pone el cliente (landing o app): «Hola, soy el asistente de Voltio. ¿En qué te puedo ayudar?». El
  `initial_message` del nodo era el de HappyRobot en inglés y se cambió a ese texto en la segunda ronda (D-007).

### Modelo

| Fecha | Modelo | Por qué |
|---|---|---|
| 07/12/2026 | `gpt-6-luna-max` | Modelo con el que se construyó el prototipo y se hicieron las tres rondas |
| 07/12/2026 | (pruebas) `claude-sonnet-5-5`, `claude-haiku-5-5` | Comparación de calidad; se volvió a luna-max |
| 08/12/2026 | (pruebas) `fast-gpt-4.1` | El de Minibús SPAIN; 42/54, tres respuestas rozan una regla dura |
| **08/12/2026** | **`fast-gpt-5.4`** | **Elegido (D-010):** 2,8 s de mediana en un teléfono real frente a 9,2 s de luna-max; 48/54 frente a 52/54 |

Detalle: `docs/pruebas/comparacion-modelos.md`. Para volver a un modelo: `suggest_model` con su id, commit y desplegar
la punta de la rama (la herramienta solo despliega la punta).

### Despliegues en development

| Deployment | Commit de la rama | Contenido | Estado |
|---|---|---|---|
| `8f6111a` | — | Prompt v1 + `gpt-6-luna-max` | Sustituido (07/12/2026) |
| `cb99445` | — | `fast-gpt-4.1` (con el prompt v2, se supone: el informe no lo dice) | Sustituido (08/12/2026) |
| `34bd2a5` | `01a2520e` | Prompt v2 + `fast-gpt-5.4` (el commit que se probó) | Sustituido (08/12/2026) |
| `dbd0763` | `01a254c2-033d` | Prompt v2 (ronda 3) + `fast-gpt-5.4` | Sustituido |
| **`c90b7a9`** | `01a254e5-ce5b-7058-b865-db133c90b7a9` | **Prompt v3 + `fast-gpt-5.4`** (D-020). Puerta «Warn only»: 56/60 al desplegar (avisos en L29, MT03, Piloto 3 y R3-02) | **Activo en producción desde el 14/12/2026** |
| **`ae96f1f`** | `01a275d6-48ca-7b48-8358-7a49dae96f1f` | **Prompt v4 + `fast-gpt-5.4`**: zonas también en el mapa de la web (D-022) y el asistente se llama Volti (D-023). Puerta «Warn only»: 48 de 60 antes de desplegar | En producción del 17/12/2026 por la mañana al 17/12/2026 a las 13:26 (sustituye a `c90b7a9`; lo sustituye `ee207dc`) y **en development desde el 17/12/2026** (sustituye a `fd336fa`; Jose: «Sí, despliega el chat v4 en desarrollo») |
| **`ee207dc`** | `01a28382-3109-7f72-b983-99209ee207dc` | **Chat v5 = prompt v4 + nodo «Clasificar derivación»** (D-024): AI Extract después del agente que, al cerrarse la conversación, deja `derivada`, `grupo`, `tema` y `motivo`. No cambia lo que contesta el chat. Puerta «Warn only»: 45 de 60 al desplegar (12 inestables, 3 fallan) | En producción el 17/12/2026 de 13:26 a 15:58 (Jose: «Despliega en producción»). Development sigue en `ae96f1f` |
| **`dffe53d`** | `01a28479-487b-7ced-b9a1-2d211dffe53d` | **Chat v6 = v5 + nodo «Enviar derivación al panel»** (D-025): manda la clasificación al servidor del widget. Rama `derivaciones-envio`. No cambia lo que contesta el chat. Puerta «Warn only»: 45 de 60 al desplegar (10 inestables) | **Activo en producción desde el 17/12/2026** (Jose: «Sí, despliégalo») |
| **`fd336fa`** | `01a254ca-a95c-7775-aa05-6ad5bfd336fa` | **Prompt v2 + `fast-gpt-5.4`** (lo que había en development el 14/12/2026; el intento de llevarlo a producción acabó en `checks_failed`; ese despliegue de producción se cerró el 14/12/2026) | En development hasta el 17/12/2026 |

Los ids de deployment y de commit son los que dan los informes (`comparacion-modelos.md`, §6 y §7); no se han vuelto a
comprobar en HappyRobot al versionar.

### Versiones del prompt

| Versión | Caracteres | Cambio | Dónde | Estado |
|---|---|---|---|---|
| v0 | 105.780 | Primer prompt: reglas en 7 secciones + base de conocimiento en `<conocimiento>` | No se guardó entero; el texto original de «Cuándo derivas» está en `conocimiento/cuando-derivas-original-v0.md` | Sustituido el 07/12/2026 |
| v1 | 108.443 | v0 + segunda ronda de las pruebas multiturno: lista cerrada de rutas (F1), puntos sin regla confirmada (F2), mapa (F3), derivación provisional al SAC sin casos (F4 + F5), objetos perdidos, saludo en español (F6). Commit `01a2518b-316a-7261-aad8-3f33865a54c0` | `prompts/voltio-chat/v1/prompt.md` | Desplegado en development (`8f6111a`); sustituido |
| **v2** | 108.900 | v1 + ronda 3: P24 (la urgencia primero), P26 (no negar oficinas ni modelos), P11 (no decir que toma nota). P12 aplicada y revertida. sha256 `cf1e9bb0943d5b51…` | `prompts/voltio-chat/v2/prompt.md` (+ configuración del nodo antes de cada cambio de modelo) | **Desplegada en development** (`dbd0763`, con `fast-gpt-5.4`) |
| (emojis) | — | v2 + regla de emojis + emoji en el saludo inicial (D-014) | Sin copia | No se llegó a aplicar en la rama; dos regresiones en revisión (R3-08 y MT25). El saludo con 👋 sí está en el nodo |
| **v3** | ver fichero | v2 + reglas para la puerta de pruebas de producción (D-020): una pregunta por mensaje, sin «sí/no» ni «no puedo confirmarte», no volver a pedir datos, Rent o carsharing, canales inventados, autonomía, seguridad, edad y permisos con la regla de la FAQ; base 5.1, 5.2, 5.3 y 5.7 | `prompts/voltio-chat/v3/prompt.md` | Commit `01a254e5-ce5b-7058-b865-db133c90b7a9` en `development-branch`, sin desplegar; producción a la espera del OK de Jose |

`datos/voltio-conocimiento-2026-12-07/prompts/v2-antes-de-emojis.md` (08/12/2026) es idéntico carácter a carácter a la
v2 salvo la cabecera, así que no se copia aparte.

## Voltio · Voz (prototipo, personaje animado)

- **workflow_id:** `01a25aa7-aec0-751d-94e7-4c6e03476ca7`. Creado el 09/12/2026.
- **Rama de trabajo:** `main`. El target de development (`01a25aa7-aecc-7541-9f94-c545e4f7767e`) despliega commits de
  `main`. Aquí «commit» no es desplegar: `commit_branch` y después `create_deployment`.
- **Nodos:** trigger de llamada web, agente «Inbound Voice Agent» (nombre «Vera» en lo desplegado y «Volti» en la
  punta de `main` desde el 16/12/2026, D-021; voz Ana HR, español, 300 s como
  máximo, sin grabación ni ruido de fondo, herramienta de colgar) y su nodo «Prompt».
- **Conocimiento:** `[[component:Conocimiento Voltio()]]` v1 (componente de prompt `01a254e8-8516-78f7-9729-3081e321ba63`).
- **Mensaje inicial:** «Hola, soy Vera, de Voltio. ¿En qué te puedo ayudar?» en lo desplegado; «Hola, soy Volti, de
  Voltio. ¿En qué te puedo ayudar?» en la punta de `main` (D-021, sin desplegar).
- **Entornos:** production (`0cfc711`) y development (`bf3afee`).
- **Quién lo usa:** el chat nativo de Android con voz (rama `app-voltio/prototype-support-chat-voice`), la web de
  demostración de Vera y, si se publica, el widget (`servicios/widget/`).

| Deployment | Commit de `main` | Contenido | Estado |
|---|---|---|---|
| `6658675` | `01a25aa7-affc…` | Bloque de voz + prompt v2 del chat, `gpt-4.1` (`prompts/voltio-voz/v0/`) | Sustituido el 09/12/2026 |
| **`0cfc711`** | `01a25ca6-d346-7932-8d06-eba9b0cfc711` | **Prompt de voz v2 + `fast-gpt-5.4`** (D-020). Puerta 10/10 | **Activo en producción desde el 14/12/2026** |
| **`bf3afee`** | `01a25ca1-6949…` | **Prompt de voz v1 (D-018) + `fast-gpt-5.4`** (`prompts/voltio-voz/v1/`) | **Activo en development desde el 09/12/2026** |
| — | `01a275d2-054a-7dc9-ba86-baea01e44381` | **Prompt de voz v3: v2 con el personaje Volti en masculino** (D-021) (`prompts/voltio-voz/v3/`); saludo y nombre del agente «Volti»; voz Ana HR sin cambios | Commit en `main` el 16/12/2026, **sin desplegar**; a la espera del OK de Jose |

Las 10 pruebas «VOZ …» están creadas en la rama `main`. El componente «Conocimiento Voltio» sigue en v1: no lleva los cambios de la base de D-020, que el prompt de voz da como reglas que prevalecen.

## Flujos archivados (D-017)

| Flujo | workflow_id | Estado |
|---|---|---|
| [Archivado] Vera · Chat (Voltio, personaje animado) | `01a254e2-0210-740c-b162-154d2834edcd` | Sin despliegue desde el 09/12/2026 |
| [Archivado] Vera · Voz (Voltio, personaje animado) | `01a254e2-2cd1-78d1-83fd-22a1e978eb30` | Sin despliegue desde el 09/12/2026 |

## Servicios fuera de HappyRobot

| Servicio | Código | Dónde corre | Habla con | Estado |
|---|---|---|---|---|
| Landing de pruebas | `servicios/landing/` | Railway, proyecto `voltio-chat-pruebas`, servicio `chat` | Entorno development del workflow | Desplegada el 07/12/2026; con contraseña; modo real |
| Puente de la app (`support-chat-bridge`) | `servicios/puente/` | Railway, mismo proyecto, servicio `support-chat-bridge` | Backend de Voltio de desarrollo (valida el token de la app) y development del workflow | Desplegado; responde 403 a todo mientras `ALLOWED_CUSTOMER_IDS` esté vacío. Se apaga cuando el backend de Voltio publique `POST /api/v1/support-chat/token` |

| Web de demostración de Vera | **Fuera de este repo**: carpeta `personaje2d/hr` en el equipo de Jose, que no es un repositorio git | Railway, mismo proyecto, servicio `vera` | Development de «Voltio Chat» y «Voltio · Voz» desde el 09/12/2026 | Publicada, sin contraseña |
| Widget para la web (D-019) | Repo `voltio-chat-widget` (la copia de `servicios/widget/` es la primera versión) | Railway: producción desde la rama `produccion`, pruebas desde `main` | Producción de «Voltio Chat» y «Voltio · Voz» | En producción en la web de Voltio desde el 16/12/2026. Panel en `/panel` (métricas, derivaciones, visitantes únicos e interruptores de voz) y demostración en `/demo` (D-026). Voz de la web apagada desde el 18/12 hasta que la web permita el micrófono |

Desde el 09/12/2026 el puente también tiene `POST /api/v1/support-chat/voice-token` (503 `voice_not_configured` si
falta `HAPPYROBOT_VOICE_WORKFLOW_ID`). El 09/12 el `/healthz` del puente desplegado no anunciaba voz: puede que el
despliegue sea anterior a ese código.

Los dos primeros usan la misma clave de API de HappyRobot (rol Editor), guardada solo en las variables de Railway.
