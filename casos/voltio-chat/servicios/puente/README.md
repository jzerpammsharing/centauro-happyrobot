# support-chat-bridge

Puente temporal entre la app Voltio (variante `development`) y el chat de HappyRobot, hasta que backend publique
`POST /api/v1/support-chat/token`. Implementa ese mismo contrato (spec `mutuamad-motor-android/docs/specs/feature-support-chat.md`, §5.1–5.3).

## Qué hace

`POST /api/v1/support-chat/token`, con `Authorization: token <token de la app>` y cuerpo
`{ "origin_screen": "home|voltio_rent|menu|other", "session_id": "<uuid, solo al renovar>" }`:

1. Valida el token contra `POST {VOLTIO_API_BASE}/api/reload` (reenvía `lang`, `version`, `build`). El endpoint
   va cifrado (`@json_encryption`): el puente envía su clave pública RSA en `key` y `data=` vacío, y descifra la
   respuesta (AES-128-CBC; clave AES en RSA PKCS#1 v1.5 en la cabecera `key`). Sin `key`, el backend da 401.
2. Se queda con `customer_id`, `salesforce_id` y el nombre de pila. Nada más.
3. Comprueba `ALLOWED_CUSTOMER_IDS` y un límite de 10 sesiones nuevas por cliente y hora (las renovaciones de una sesión propia tienen un cupo aparte de 120/h).
4. Pide a HappyRobot un token de chat (`POST /chat/tokens`) y, si no se renueva, crea la sesión.
5. Responde `{ token, expires_at, session_id, ws_url }`.

| Código | `error` | Cuándo |
|---|---|---|
| 400 | `invalid_json`, `invalid_origin_screen`, `invalid_session_id` | Cuerpo no válido |
| 401 | `unauthorized` | Sin token, token no válido o cuenta no `logged` |
| 403 | `not_allowed` | Cliente fuera de `ALLOWED_CUSTOMER_IDS` |
| 404 | `session_not_found` | Renovación de una sesión que no es de ese cliente |
| 429 | `rate_limited` | Más de 10 emisiones en una hora |
| 502 | `upstream_unavailable` | Falla `mutua-dev` o HappyRobot |

`GET /healthz` → `{ ok, env, mock }`.

## Uso en local

```bash
cp .env.example .env   # rellenar HAPPYROBOT_API_KEY y ALLOWED_CUSTOMER_IDS
npm start              # o: npm run mock  (sin HappyRobot: tokens y sesiones simulados)
```

Prueba con un token real de la app (lo pone quien la usa; no se guarda):

```bash
curl -s -X POST http://localhost:3418/api/v1/support-chat/token \
  -H "Authorization: token $VOLTIO_TOKEN" -H "Content-Type: application/json" \
  -d '{"origin_screen":"menu"}'
```

## Variables

| Variable | Por defecto | Notas |
|---|---|---|
| `PORT` | 3418 | Railway la fija solo |
| `HAPPYROBOT_API_KEY` | — | Obligatoria salvo en modo simulado. Rol Editor |
| `HAPPYROBOT_WORKFLOW_ID` | — | `01a2518b-2ff7-743e-820a-04bc051f7094` |
| `HAPPYROBOT_ENV` | `development` | |
| `HAPPYROBOT_CLUSTER` | EU | `https://platform.eu.happyrobot.ai/api/v2` |
| `TOKEN_TTL` | 900 | Segundos, de 60 a 3600 |
| `VOLTIO_API_BASE` | — | `https://mutua-dev.worldwidemobility.io` |
| `ALLOWED_CUSTOMER_IDS` | — | Lista separada por comas |
| `MOCK_HAPPYROBOT` | — | `1` para no llamar a HappyRobot |

## Seguridad

- No guarda nada en disco. Sesiones y límites viven en memoria y se pierden al reiniciar.
- Los logs solo llevan `customer_id` y el resultado: ni tokens ni datos del perfil.
- El token de Voltio no sale hacia HappyRobot.
- `.env` está en `.gitignore` y `.railwayignore`.

## Despliegue

Desplegado en Railway (proyecto `voltio-chat-pruebas`, servicio `support-chat-bridge`): https://support-chat-bridge-production.up.railway.app

- Redesplegar desde esta carpeta: `railway up --ci -p 352e95b2-3456-4464-9a74-274c7437fc97 -s support-chat-bridge -e production`.
- `HAPPYROBOT_API_KEY` y `HAPPYROBOT_CLUSTER` son referencias a las del servicio `chat` (`${{chat.…}}`).
- `ALLOWED_CUSTOMER_IDS` se cambia en el panel de Railway; mientras esté vacío, todo devuelve 403.
- Se apaga cuando backend publique su endpoint.
