# Integración del backend de Voltio con HappyRobot

Lo que necesita el backend de Voltio para emitir los tokens de chat y de voz de la app. Sustituye al puente
provisional (`servicios/puente/`). Fuentes: documentación de la API de HappyRobot y pruebas del 10/12/2026 con la
clave de D-020. Respondido a backend el 11/12/2026.

## Datos

| Dato | Valor |
|---|---|
| Base de la API | `https://platform.eu.happyrobot.ai/api/v2` |
| Autenticación | `Authorization: Bearer <clave>`; clave «Backend Voltio · chat» (D-020), la entrega Jose |
| Entorno | `env: "development"` en todas las llamadas (por defecto es `production` y daría 404) |
| Workflow de chat | `01a2518b-2ff7-743e-820a-04bc051f7094` |
| Workflow de voz | `01a25aa7-aec0-751d-94e7-4c6e03476ca7` |

Variables de entorno recomendadas: las de `servicios/puente/.env.example` salvo `VOLTIO_API_BASE` y
`ALLOWED_CUSTOMER_IDS`, que solo tienen sentido en el puente.

## Chat

1. `POST /chat/tokens` con la clave y `{workflow_id, env, ttl_seconds, data}`. Responde `{token, expires_at}`.
2. `POST /chat/sessions` con ese token como Bearer. **Exige cuerpo JSON aunque sea `{}`**: con
   `Content-Type: application/json` y sin cuerpo devuelve 400. Responde `{session_id, status}`.
3. `POST /chat/sessions/{id}/close`: devolvió 404 sobre una sesión recién creada y sin mensajes. Sin aclarar.

## Voz

`POST /voice/tokens` con la misma clave.

- **Cuerpo:** `workflow_id`, `env`, `ttl_seconds` y `data`. `data` llega al agente como atributos del participante,
  igual que en el chat: `account_id`, `salesforce_id`, `first_name`, `lang`, `origin_screen`. Existen además
  `deployment_id`, `session_id` y `should_takeover`, que no hacen falta.
- **Respuesta:** `url` (el `wss://` de LiveKit), `token`, `room_name` y `run_id`, siempre los cuatro. No devuelve
  `expires_at`: lo calcula el backend como hora actual más `ttl_seconds`.
- **Caducidad:** `ttl_seconds` entre 60 s y 24 h, 6 h si no se manda. LiveKit no renueva el token durante la llamada,
  así que marca su duración máxima. El agente corta a los 300 s.

## Errores y límites

| Código | Causa |
|---|---|
| 400 | Cuerpo inválido o faltan claves obligatorias en `data` |
| 401 | Clave ausente, inválida o revocada |
| 403 | La clave no tiene permiso |
| 404 | Workflow inexistente, sin versión en ese entorno o sin nodo Web Call |
| 409 | Solo con `session_id` |
| 429 | Más de 300 peticiones por minuto con la misma clave; trae `Retry-After` |
| 500 | Fallo del servidor |

Reintentar con espera creciente solo en 429 y 5xx.

## La sala de voz

- La documentación no garantiza la identidad `browser` del usuario ni los permisos del token.
- Pueden entrar otros participantes: con una clave con permiso sobre el flujo se puede pedir un token de oyente
  (oculto, solo escucha) o de toma de control (expulsa al agente). La app no debe depender de que haya exactamente
  dos participantes.

## Sin confirmar

- Cuánto espera el agente si el usuario no entra y si esa sala se factura. Único indicio: la sala creada en la prueba
  del 10/12, a la que nadie entró, al día siguiente no aparecía como ejecución.
- La garantía sobre `browser` y sobre grabadores: hay que preguntarlo a HappyRobot.
