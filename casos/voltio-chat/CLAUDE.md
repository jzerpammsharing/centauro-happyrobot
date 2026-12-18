# CLAUDE.md — Caso Voltio Chat

Contexto propio del caso. Las reglas comunes (forma de trabajar con los workflows, análisis de solo lectura,
convenciones, datos personales) están en el `CLAUDE.md` de la raíz.

> **Este caso no es de Centauro.** Voltio es el carsharing eléctrico de Mutua Madrileña en Madrid (Mutuamad Sharing),
> otra empresa. El trabajo se lleva en este repo porque usa el mismo espacio de HappyRobot y la misma forma de
> trabajar (C-009 en `docs/decisiones.md` de la raíz). No le aplican las colas, las extensiones ni RingCentral de
> Centauro: no hay transferencias.

## 1. Qué es

Un **chat de atención al cliente por texto** para la app de Voltio, hecho en HappyRobot como prototipo para sustituir
al agente actual de Agentforce (`VoltioChat` v5, en el chat de Salesforce de la app). Sin herramientas: solo
preguntas y respuestas. Lo urgente va al teléfono del Servicio de Atención al Cliente; lo que necesita gestión, al
teléfono o a cliente@voltio.com (desde el chat no se abren casos).

| Workflow | workflow_id | Rama | Estado |
|---|---|---|---|
| Voltio Chat (prototipo) | `01a2518b-2ff7-743e-820a-04bc051f7094` | `development-branch` (`01a2518b-2fff-7a96-abd6-48354afb4442`) | **En producción desde el 14/12/2026:** deployment `c90b7a9` (commit `01a254e5`), prompt v3 + `fast-gpt-5.4` (D-020), con la puerta en «Warn only». Desde el 17/12/2026, producción lleva `dffe53d` (rama `derivaciones-envio`: prompt v4 + nodos «Clasificar derivación» y «Enviar derivación al panel», D-024 y D-025) y development `ae96f1f` (prompt v4, D-022 y D-023) |

| Voltio · Voz (prototipo, personaje animado) | `01a25aa7-aec0-751d-94e7-4c6e03476ca7` | `main` | **En producción desde el 14/12/2026:** deployment `0cfc711` (commit `01a25ca6`), prompt de voz v2 + `fast-gpt-5.4` (D-020). En development sigue `bf3afee` (prompt de voz v1). Personaje «Vera» en lo desplegado; en la punta de `main` (commit `01a275d2`, sin desplegar) ya es «Volti», en masculino (D-021) |

Son la única pareja que se usa en iOS, Android y web (D-017). Los flujos «Vera · Chat» y «Vera · Voz» están
archivados. **Quien recoge el trabajo empieza por `docs/traspaso.md`.**

Nodo que importa: «Prompt» (`01a2518b-303f-7614-b7b2-60d011c8f1c2`, agente de texto). Detalle de despliegues, modelo y
versiones del prompt: `docs/workflows.md`.

## 2. Dónde está cada cosa

| Ruta | Qué contiene |
|---|---|
| `docs/decisiones.md` | Decisiones del caso (D-NNN) |
| `docs/workflows.md` | Ficha del workflow, despliegues, modelo y tabla de versiones del prompt |
| `docs/pendientes.md` | Lo abierto: dudas con Voltio, emojis, streaming, limpieza en HappyRobot, integración… |
| `prompts/voltio-chat/<versión>/` | Copia del prompt de cada versión y de la configuración del nodo |
| `conocimiento/` | Base de conocimiento completa (`conocimiento-voltio.md`, de la que sale la sección `<conocimiento>` del prompt), sus `partes/`, los `trozos/` por fuente, las 21 dudas (`pendiente-de-validar.md`) y el texto original de «Cuándo derivas» |
| `conocimiento/fuentes/web/` | Copia en markdown de la web pública de Voltio (07/12/2026), fuente de la base |
| `docs/pruebas/` | Pruebas multiturno, ronda 3, prácticas de Centauro aplicadas, comparación de modelos y respuestas a correos y llamadas reales (con sus `.json`) |
| `docs/informes/` | Agentforce (conexión, agente paralelo, plataformas, brechas), app (integración, traspaso a Omni-Channel, chat actual), herramientas de Salesforce, consolidado de casos de correo y chats de referencia (Norauto, Sixt) |
| `docs/explicacion-prompt/`, `docs/web-validacion/` | Página que explica el prompt y web con las dudas para Voltio |
| `scripts/impacto.py` | Estimación de cuánto subiría la resolución con cada herramienta (lee los `.json` de `docs/pruebas/`) |
| `prompts/voltio-voz/<versión>/` | Prompt del flujo de voz (v0: bloque de voz sobre el prompt de chat; v1: el actual) |
| `docs/informes/voz/` | Comparación de Vera con Voltio, diferencias del prompt de voz con el de chat y pruebas de voz |
| `docs/spec-app/` | Especificación del chat nativo para los equipos de iOS y Android (v1.3) y su prueba de plan |
| `docs/traspaso.md` | Mapa para quien continúe: qué hay, dónde está y qué sigue |
| `servicios/widget/` | Primera versión del widget de la web (D-019). **El widget que está en producción vive en otro repo, `voltio-chat-widget`** (rama `produccion` = producción, `main` = pruebas): chat, voz, panel de seguimiento con sus interruptores de voz y página de demostración en `/demo` (D-024 a D-026) |
| `servicios/landing/` | Landing de pruebas internas (Node, Railway), con contraseña, contra el entorno development |
| `servicios/puente/` | Puente provisional que emite tokens de chat para la app de Voltio (Node, Railway) |

**No se versiona** (se queda en `datos/`): las ejecuciones crudas de las pruebas (`ejecuciones/`, `correos/`,
`llamadas/`), las medidas de latencia (`latencia/`), los metadatos de Salesforce (`crudo/`), las capturas del chat
actual (llevan una sesión real) y los 308 correos de la muestra (`estrato-*.json`). Los informes copiados citan a
veces esas rutas: son del crudo de `datos/`.

## 3. Reglas propias del caso

- **Reglas duras del bot** (D-002): no da precios; no confirma ni niega zonas ni parkings (remite al mapa de la app);
  no inventa rutas de la app (solo la lista cerrada); no promete reembolsos, ajustes ni plazos; no dice que abre un
  caso, que toma nota ni que el equipo lo revisa. Cualquier cambio del prompt se comprueba contra ellas.
- **Conocimiento dentro del prompt** (D-001): todo lo que sabe el bot está en `<conocimiento>`. Esa sección **no es
  una copia literal** de `conocimiento/conocimiento-voltio.md`: es una versión recortada (sin la sección de tarifas
  ni varias páginas de la web) y con cambios propios (p. ej. la 5.6 de objetos perdidos). Lo que lee el bot es lo de
  `prompts/voltio-chat/<versión>/prompt.md`; al cambiar la base, editar las dos y comprobarlo con un diff. La sección
  de reglas («Puntos sin regla confirmada») prevalece sobre la base.
- **Las 21 dudas** de `conocimiento/pendiente-de-validar.md` no se dan por resueltas hasta que Voltio conteste.
- **Pruebas:** 54 pruebas de prompt en la rama (MT01–MT27, P1–P6, Extra, R3-01–R3-19) y 6 LLAMADA con criterio propio (60 en total), que corre la puerta de producción (un intento cada una; D-020). En
  las pasadas a mano, cada una ×3 y con revisión humana además del juez (D-009). Antes de cambiar prompt o modelo, se pasan todas. Una frase nueva puede romper otra
  prueba (P12, D-008).
- **Modelo:** el nodo solo tiene `model` y `prompt`. El modelo se cambia con `suggest_model` (no con
  `update_node_config`), se commitea y se despliega la punta de la rama.
- **Desplegar** en development lo hace una persona; en producción no hay nada y no se despliega sin la puerta 0
  (pendientes).
- **Servicios de Railway:** el código vive aquí; los secretos (`APP_PASSWORD`, `HAPPYROBOT_API_KEY`,
  `ALLOWED_CUSTOMER_IDS`) solo en las variables de Railway o en un `.env` local, nunca en el repo.
- **Voz:** el prompt de voz tiene que decir lo mismo que el de chat; solo se admiten las adaptaciones que exige la
  voz (D-018). Al cambiar una regla de contenido en uno, se cambia en el otro.
- **Chat nativo de la app:** módulo `feature-support-chat` en el repo `mutuamad-motor-android` (ramas
  `app-voltio/prototype-support-chat-happyrobot` y `app-voltio/prototype-support-chat-voice`, sin merge request; spec
  en `docs/specs/feature-support-chat.md` de ese repo). Allí rigen sus propias reglas (commits en inglés, tests solo
  con confirmación).
- **Salesforce de Voltio:** solo lectura. La credencial de Salesforce del espacio de HappyRobot es la de Centauro y
  no sirve para Voltio.
