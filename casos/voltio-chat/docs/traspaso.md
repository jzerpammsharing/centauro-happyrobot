# Traspaso del caso Voltio Chat

Estado a 09/12/2026. Para quien continúe el trabajo sin haber estado en las conversaciones. Las reglas del caso están
en `CLAUDE.md`; el porqué de cada cosa, en `docs/decisiones.md`; lo abierto, en `docs/pendientes.md`.

## Qué se está haciendo

Un asistente de atención al cliente para Voltio (carsharing eléctrico de Mutua en Madrid) sobre HappyRobot, por texto
y por voz, para sustituir al agente de Agentforce del chat de la app. Tiene que estar en la app de iOS, en la de
Android y en la web nueva. No tiene herramientas: responde con una base de conocimiento y deriva al teléfono o al
correo de atención. **Nada está en producción: todo corre en el entorno development de HappyRobot.**

## Qué hay y dónde

| Pieza | Dónde está | Estado |
|---|---|---|
| Flujo de texto «Voltio Chat (prototipo)» | HappyRobot, carpeta «Playground - Jose Zerpa»; ficha en `docs/workflows.md` | Development; prompt v2 + `fast-gpt-5.4` |
| Flujo de voz «Voltio · Voz (prototipo, personaje animado)» | HappyRobot, misma carpeta; ficha en `docs/workflows.md` | Development; prompt de voz v1 + `fast-gpt-5.4` (D-018) |
| Componente de prompt «Conocimiento Voltio» | HappyRobot | Lo usa el flujo de voz; el de texto lleva su copia dentro del prompt |
| Flujos «[Archivado] Vera · Chat» y «Vera · Voz» | HappyRobot | Sin despliegue (D-017) |
| Base de conocimiento y sus fuentes | `conocimiento/` | 21 dudas sin contestar por Voltio |
| Prompts | `prompts/voltio-chat/` y `prompts/voltio-voz/` | Copia de cada versión |
| Pruebas | `docs/pruebas/` (54 de chat) y `docs/informes/voz/` (10 de voz) | Las de voz, solo una muestra |
| Landing de pruebas | `servicios/landing/`; Railway, proyecto `voltio-chat-pruebas`, servicio `chat` | Publicada, con contraseña |
| Puente para las apps | `servicios/puente/`; mismo proyecto, servicio `support-chat-bridge` | Publicado; solo atiende a los `customer_id` de su lista |
| Widget para la web | `servicios/widget/` | Sin publicar; probado con HappyRobot simulado (D-019) |
| Web de demostración de Vera | Carpeta `personaje2d/hr` en el equipo de Jose (**no es un repositorio**); Railway, servicio `vera` | Publicada; usa los dos flujos de Voltio |
| Chat nativo de Android (prototipo) | Repo `mutuamad-motor-android` en GitLab, módulo `feature-support-chat`; ramas `app-voltio/prototype-support-chat-happyrobot` (texto) y `app-voltio/prototype-support-chat-voice` (texto y voz con Vera) | Subidas, sin merge request; sin tests |
| Especificación para iOS y Android | `docs/spec-app/` | v1.3 entregada; faltan por volcar los puntos de D-016 |
| Informes de Agentforce, app, Salesforce, Sixt y Norauto | `docs/informes/` | Cerrados |

Los secretos (clave de HappyRobot, contraseña de la landing, lista de clientes del puente) están solo en las variables
de Railway. Los conectores de HappyRobot, Salesforce y Railway se autorizan en la cuenta de cada persona.

## Cómo encajan las piezas

- **Apps:** la app pide al puente un token (`POST /api/v1/support-chat/token`, o `/voice-token` para la voz) con su
  propio token de usuario; el puente lo valida contra el backend de Voltio de desarrollo, crea el token y la sesión en
  HappyRobot y devuelve `{token, expires_at, session_id, ws_url}`. La app abre el WebSocket directamente con
  HappyRobot. El puente es provisional: se apaga cuando el backend de Voltio publique ese mismo endpoint.
- **Web:** igual, pero el servidor del widget emite tokens a visitantes anónimos, con lista de dominios y límites.
- **Texto y voz son conversaciones distintas** (dos flujos): la voz no sabe lo que se habló por escrito.

## Quién hace qué

- Un equipo de la app está construyendo la versión integrada de Android a partir de la especificación; el prototipo de
  este caso solo es la referencia. Sus dudas de protocolo están contestadas en D-016.
- Una agencia externa hace la web nueva; todavía no ha recibido nada.
- El equipo de arquitectura de Salesforce va lento; por eso el chat se hace fuera de Agentforce (informes en
  `docs/informes/agentforce/`).

## Por dónde seguir

1. Medir la latencia de voz con una llamada real desde la app (rama de voz de Android) contra development.
2. Añadir al puente los `customer_id` de prueba del equipo de la app y comprobar que el puente desplegado sirve voz.
3. Dar soporte a backend con su endpoint de tokens (`docs/integracion-backend.md`, D-020).
4. Decidir quién cierra la sesión en «Finalizar chat» y volcar D-016 en la especificación.
5. Probar el widget contra development y decidir D1–D10 de su diseño antes de hablar con la agencia.
6. Unificar el conocimiento en el componente y arreglar MT14 y MT18 a la vez en texto y voz.
7. Con Voltio: las 21 dudas del contenido y la aprobación de legal. Sin eso no se abre a clientes.

La lista completa está en `docs/pendientes.md`.

## Avisos

- Publicar o desplegar lo decide una persona; las herramientas de HappyRobot que escriben piden confirmación.
- Las claves de HappyRobot nunca se escriben en el repo ni en un chat: las crea y las copia una persona, y las
  pruebas las leen del `.env` local sin mostrarlas.
- La org de Salesforce de Voltio es producción: solo lectura.
- Las 10 pruebas de voz están en la rama `main` del flujo, fuera de commit: un descarte de cambios las borraría.
- En el repo de Android rigen sus reglas: commits en inglés, sin tests sin confirmación, sin ramas nuevas sin pedirlo.
