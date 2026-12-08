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
| **`dbd0763`** | `01a254c2-033d` | **Prompt v2 (ronda 3) + `fast-gpt-5.4`** | **Activo en development desde el 08/12/2026** |

Los ids de deployment y de commit son los que dan los informes (`comparacion-modelos.md`, §6 y §7); no se han vuelto a
comprobar en HappyRobot al versionar.

### Versiones del prompt

| Versión | Caracteres | Cambio | Dónde | Estado |
|---|---|---|---|---|
| v0 | 105.780 | Primer prompt: reglas en 7 secciones + base de conocimiento en `<conocimiento>` | No se guardó entero; el texto original de «Cuándo derivas» está en `conocimiento/cuando-derivas-original-v0.md` | Sustituido el 07/12/2026 |
| v1 | 108.443 | v0 + segunda ronda de las pruebas multiturno: lista cerrada de rutas (F1), puntos sin regla confirmada (F2), mapa (F3), derivación provisional al SAC sin casos (F4 + F5), objetos perdidos, saludo en español (F6). Commit `01a2518b-316a-7261-aad8-3f33865a54c0` | `prompts/voltio-chat/v1/prompt.md` | Desplegado en development (`8f6111a`); sustituido |
| **v2** | 108.900 | v1 + ronda 3: P24 (la urgencia primero), P26 (no negar oficinas ni modelos), P11 (no decir que toma nota). P12 aplicada y revertida. sha256 `cf1e9bb0943d5b51…` | `prompts/voltio-chat/v2/prompt.md` (+ configuración del nodo antes de cada cambio de modelo) | **Desplegada en development** (`dbd0763`, con `fast-gpt-5.4`) |
| v3 (en curso) | — | v2 + regla de emojis + emoji en el saludo inicial | Sin copia todavía | **Sin desplegar**; dos regresiones en revisión (R3-08 y MT25). D-014 |

`datos/voltio-conocimiento-2026-12-07/prompts/v2-antes-de-emojis.md` (08/12/2026) es idéntico carácter a carácter a la
v2 salvo la cabecera, así que no se copia aparte.

## Servicios fuera de HappyRobot

| Servicio | Código | Dónde corre | Habla con | Estado |
|---|---|---|---|---|
| Landing de pruebas | `servicios/landing/` | Railway, proyecto `voltio-chat-pruebas`, servicio `chat` | Entorno development del workflow | Desplegada el 07/12/2026; con contraseña; modo real |
| Puente de la app (`support-chat-bridge`) | `servicios/puente/` | Railway, mismo proyecto, servicio `support-chat-bridge` | Backend de Voltio de desarrollo (valida el token de la app) y development del workflow | Desplegado; responde 403 a todo mientras `ALLOWED_CUSTOMER_IDS` esté vacío. Se apaga cuando el backend de Voltio publique `POST /api/v1/support-chat/token` |

Los dos usan la misma clave de API de HappyRobot (rol Editor), guardada solo en las variables de Railway.
