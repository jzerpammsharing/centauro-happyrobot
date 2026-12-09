# Prueba de plan de los prompts maestros del chat nativo (especificación v1.1)

08/12/2026 · Prueba hecha sobre `especificacion-chat-nativo.html` v1.1, sin modificarla.

## En resumen

**Qué se ha hecho.** Se han dado los prompts maestros de la §11 a cuatro agentes de Claude «limpios», que no sabían nada del proyecto. Cada uno recibió solo el prompt de su plataforma y la especificación, y tenía que hacer únicamente la fase 0: el plan, sin escribir código.
- **Android (a):** con el repositorio tal como está en este equipo, incluido el prototipo sin commitear.
- **Android (b):** como lo tendría alguien del equipo, es decir, solo con lo commiteado en `develop`.
- **iOS (1) y (2):** dos ejecuciones independientes, sin repositorio, porque no lo tenemos.

**Veredicto por plataforma**

| Plataforma | Veredicto | Por qué |
|---|---|---|
| **Android** | **No enviar aún.** Primero hay que decidir qué recibe el equipo; después, enviar con los cambios de abajo. | El prompt se apoya en un prototipo y en un documento (`docs/specs/feature-support-chat.md`) que solo existen sin commitear en este equipo. El agente que trabajó como el equipo no pudo hacer la fase 0 tal como se pide: la matriz contra el prototipo con fichero:línea y qué conservar. Rehizo el plan desde cero. Era razonable, pero no es lo que pide el prompt. Con el prototipo delante, el plan sale bien y concreto. |
| **iOS** | **Enviar con estos cambios.** | Las dos ejecuciones hicieron planes casi iguales: misma arquitectura, mismas preguntas clave y mismos huecos. El prompt está bien determinado. Ninguna puede pasar de la fase 0 sin el repositorio iOS, pero eso ya lo prevé el prompt (paso 2). Los bloqueos son decisiones y datos que faltan en la especificación, no un fallo del prompt. |

**Los cinco cambios más importantes** (detalle en la tabla de hallazgos):
1. **Poner en el HTML, como texto fijo, la tabla de tramas (§3.4), la secuencia (§2) y la lista de pruebas T-01…T-32 (§9).** Hoy las pinta JavaScript. Quien convierta la página a texto o la pase por una herramienta que no ejecute scripts se queda justo sin las partes a las que remite el prompt. Los cuatro agentes las echaron en falta (H-01).
2. **Android: decidir qué recibe el equipo.** Hay dos caminos: (a) subir el prototipo y `docs/specs/feature-support-chat.md` a una rama compartida, quitando antes la URL real del puente, que hoy está en `app-voltio/build.gradle.kts` y en ese documento; o (b) reescribir el prompt para trabajar desde `develop` con la especificación como única fuente. Además, la especificación debe decir que la v1.1 manda sobre `docs/specs/…` (H-02, H-03, H-04).
3. **Cerrar las decisiones que los cuatro planes piden antes de empezar:** qué hacer si `connected` no llega en 8 s (A2), qué hace «Reintentar» tras el tiempo agotado (A8), el saludo (RF-04), el tope de tandas de reconexión y qué pasa al volver a primer plano en iOS. Mientras sigan abiertas, cada equipo puede resolverlas de forma distinta (H-05 a H-09).
4. **Dar los datos que faltan:** teléfono por defecto y web de soporte (RF-24), nombres y valores de los parámetros de analítica (RNF-08), textos de los avisos que §8 recomienda («conversación nueva», «respuesta incompleta») o quitar esas recomendaciones, y en qué entornos va encendido el flag en cada plataforma (H-10 a H-13).
5. **Arreglar las contradicciones internas de la especificación:**
   - el margen de 8 s choca con RF-03;
   - «desde cualquier estado» frente a «desde un estado activo» (§4);
   - «Finalizar chat» con un error no fatal (§6);
   - los dos «Reintentar»;
   - los dos 404 (`not_found` y `session_not_found`);
   - dos formatos de `expires_at`;
   - en el prompt de iOS, «sustituye» frente a RF-01 y «no impongas arquitectura» frente al actor y `AsyncStream`;
   - la lista de «pendientes con motivo» del prompt está incompleta.
   (H-14 a H-24.)

**Qué demuestra esta prueba y qué no**
- **Sí demuestra** que, con estos prompts y esta especificación, Claude entiende el trabajo, propone un plan por fases coherente con los requisitos y no inventa campos del contrato. También demuestra qué le falta para empezar sin preguntar.
- **No demuestra** que el código resultante compile ni funcione, ni que se cumplan los RF y RNF en un teléfono. Tampoco que las fases 1 a 7 salgan como en el plan, porque solo se ha ejecutado la fase 0. Y no dice nada del proyecto iOS real: nadie lo ha visto.
- Cuatro ejecuciones son pocas. La coincidencia entre las dos de iOS indica que el prompt está bien determinado, pero no lo garantiza.

---

## 1. Método

1. Del HTML se sacaron el texto exacto de `#promptIos` y `#promptAndroid` y una versión en texto plano de la página entera.
   - Al revisar la extracción se vio que la tabla de §3.4 (`#frameTable`), la lista de pasos de §2 (`#seqList`) y la lista de pruebas de §9 (`#testList`) están vacías en el HTML: se rellenan con JavaScript.
   - A los cuatro agentes se les pasó después, como anexo, el contenido de los `<script>`, que es lo que vería Claude leyendo el HTML crudo. Todos anotaron que en la versión de texto faltaban esas partes.
2. Se lanzaron cuatro subagentes en paralelo, sin más contexto que el prompt, la especificación y el anexo. Solo podían leer y no escribían código.
   - **A-a:** repositorio de Android completo, incluido el prototipo sin commitear.
   - **A-b:** solo `git show` / `git ls-tree` de `develop`, sin leer `feature-support-chat/`, `docs/specs/` ni cambios sin commitear.
   - **I-1 e I-2:** sin repositorio, con las mismas instrucciones.
3. Evaluación propia de los cuatro planes contra la especificación. Los hallazgos principales de los agentes sobre el repositorio Android se han comprobado a mano: `ApiErrorResponse` lee `errorCode`; `MainActivity` está fijada en vertical; el cliente `auth` lleva `UnauthorizedInterceptor`; la URL del puente está escrita en el `build.gradle.kts` del prototipo; no hay tema oscuro en core-ui; `docs/specs/` y `feature-support-chat/` están sin seguimiento en git.

Informes completos de los agentes, en `prueba-de-plan-agentes/`:
- `plan-android-a.md`
- `plan-android-b.md`
- `plan-ios-1.md`
- `plan-ios-2.md`

## 2. Evaluación de los cuatro planes

| Criterio | A-a (con prototipo) | A-b (sin prototipo) | I-1 | I-2 |
|---|---|---|---|---|
| Hace la fase 0 que pide el prompt | Sí: matriz RF/RNF contra el prototipo con fichero:línea (comprobada por muestreo), qué conservar y qué cambiar, y 16 commits | **No del todo.** Avisa de que el prototipo no está y hace la matriz contra `develop` (todo «no existe») | Sí, con lo que se puede sin el repositorio; el paso 2 queda como lista de 24 datos que mirar | Igual que I-1 (21 datos) |
| Cubre RF-01…RF-24 y RNF-01…RNF-13 | Todos con fase y commit | Todos con fase y commit | Todos con fase | Todos con fase |
| Respeta el contrato de §3 sin inventar campos | Sí | Sí. Añade `SupportChatErrorResponse {error}`, que está en el contrato | Sí. Añade el error de dominio `configuration` para el 404 `not_found` (la especificación lo llama «fallo de configuración») | Igual que I-1 |
| Trata «Por confirmar» como pide el prompt | Sí: un objeto único con los supuestos | Sí (`SupportChatProtocolAssumptions`) | Sí (`SupportChatPendingContract`) | Sí (`SupportChatPendingDecisions`) |
| Evita los huecos conocidos (A1, A3–A7) | Sí, los seis | Sí, los seis | Sí (los de la lista de iOS) | Sí |
| Encuentra problemas que la especificación no recoge | Sí (ver H-15, H-16, H-25, H-26) | Sí (ver H-15, H-20, H-27) | Sí (ver H-09, H-21) | Sí (ver H-18, H-22) |

**Coinciden las dos ejecuciones de iOS: sí, mucho.**
- **Las dos proponen lo mismo:** las mismas capas, un actor sobre `URLSessionWebSocketTask` que numera los sockets, un reducer puro con la fecha y el id dentro de la acción, un reloj inyectable, un fichero único para lo «por confirmar», `SessionCloser` vacío para D3 y ninguna dependencia nueva.
- **Las dos piden lo mismo para empezar:** A2, A8, el saludo, el tope de tandas, el teléfono y la web, y medios para T-05, T-14 y T-15.
- **Solo cambia qué contradicciones vio cada una:** I-1 vio «sustituye» frente a RF-01 y «Finalizar» con error; I-2 vio «cualquier estado» frente a «activo» y el campo `error`.

Conclusión: el prompt de iOS está bien determinado.

**Qué cambia en Android sin prototipo**

El plan de A-b se parece mucho al de A-a: mismas capas, unos 16 commits y los mismos huecos que corregir. Esto ocurre porque §7.1 describe bien la estructura del prototipo. Lo que se pierde sin él:
- la matriz con fichero:línea y la decisión de «conservar o cambiar»;
- los tests sin commitear (A10 y la fase 7 «revisa los existentes»);
- el recurso `support_chat_typing.lottie`;
- `docs/specs/feature-support-chat.md`, que el prompt manda leer en el paso 2;
- todas las referencias fichero:línea de §3, §4 y §8 y del anexo de tramas, que pasan a ser inverificables.

**Partes del prompt de Android que dependen del prototipo**
- paso 2 (`docs/specs/feature-support-chat.md`);
- paso 3 entero;
- fase 0 («matriz contra el prototipo con fichero:línea»);
- fase 7 («revisión de los existentes»);
- el nombre del flag y de `SUPPORT_CHAT_TOKEN_BASE_URL`, que solo existen en el diff;
- «Huecos del prototipo que no debes repetir» (se entienden, pero no se pueden comprobar).

En cambio, A-b encontró en `develop` cosas que A-a no destacó: ningún `feature-*` tiene hoy pantallas Compose, la actividad está fijada en vertical y el `UiStateContent` genérico no encaja con un `SupportChatUiState` de 8 estados.

## 3. Hallazgos y cambios propuestos

Tipos: **Hueco** = falta en la especificación · **Ambigüedad** = el prompt o la especificación admiten dos lecturas · **Persona** = dato que solo puede dar alguien (se indica quién) · **Ruido** = sobra o confunde sin bloquear.

| # | Hallazgo | Tipo | Lo vieron | Cambio propuesto |
|---|---|---|---|---|
| H-01 | La tabla de tramas de §3.4, los 19 pasos de §2 y la lista T-01…T-32 de §9 se generan con JavaScript; en el HTML estático están vacías. | Hueco | Los 4 | Generar esas tres listas en el HTML estático (el JavaScript puede seguir haciéndolas interactivas). Si no se hace, añadir en §11: «Si lees este fichero como texto, la tabla de tramas, la secuencia y la lista de pruebas están en el bloque `<script>` (constantes `FRAMES`, `STEPS` y `TESTS`).» |
| H-02 | El prompt de Android (pasos 2 y 3, fase 0, fase 7) y §7.1 dependen de un prototipo y de `docs/specs/feature-support-chat.md` que solo están sin commitear en este equipo. | Persona: Jose y el equipo Android | A-b (bloqueante), A-a (pregunta 1) | Decidir antes de enviar. **Opción A:** subir el prototipo a una rama compartida y cambiar en §7.1 «está sin commitear en el árbol de trabajo» por «está en la rama `<rama>`», y en el prompt (paso 3) «Lee el prototipo de la rama `<rama>`». **Opción B:** cambiar el paso 3 por «No hay prototipo en el repositorio: usa §4, §7.1 y el anexo de tramas como especificación de comportamiento y planifica el módulo desde `develop`», quitar «contra el prototipo con fichero:línea» de la fase 0 y «la revisión de los existentes» de la fase 7. |
| H-03 | La URL real del puente está escrita en `app-voltio/build.gradle.kts` (variante development) y en `docs/specs/feature-support-chat.md` del prototipo, mientras el prompt exige «ninguna URL real en el código». | Ambigüedad / Persona: equipo Android | A-a, A-b | En §7.1, «Cableado en app-voltio», añadir: «La URL del puente no se versiona: se lee de `local.properties` (o de una variable de CI) en `build.gradle.kts`; si falta, la variante development falla al compilar con un mensaje claro.» Si se elige la opción A de H-02, quitar la URL antes de subir. |
| H-04 | Dos especificaciones de Android (`docs/specs/…` y la v1.1) difieren en cupos, flag en internal, cierre de la sesión, D1, rendimiento y qué hacer si no llega `connected`, sin decir cuál manda. | Ambigüedad | A-a | En §7.1, tras «La especificación de partida es…»: «Donde difiera de este documento, manda esta v1.1; `docs/specs/feature-support-chat.md` se actualizará al cerrar el trabajo.» |
| H-05 | A2: sin `connected` en 8 s, Android da el socket por listo, lo que incumple RF-03; la especificación lo deja abierto en cuatro sitios. | Persona: Jose con los equipos de app | Los 4 | Decidir y escribirlo en §3.3, §4 (fila Connecting), RF-03, §8 y §10. Propuesta coherente con RF-03: «Si `connected` no llega en 8 s, se cierra el socket y cuenta como un intento fallido de la reconexión (RF-15).» |
| H-06 | A8: tras el tiempo agotado, ¿«Reintentar» reenvía la pregunta? Además hay dos «Reintentar» (el de la burbuja reenvía; el del banner solo oculta) y no se explica la diferencia. | Persona: Jose (producto) | Los 4 | En §4, última fila, y en §6 (banner): «Hay dos “Reintentar”: el de la burbuja de un mensaje en error reenvía ese texto con el mismo id (RF-11); el del banner de error no fatal [decisión A8].» |
| H-07 | Saludo (RF-04): ¿local o el de HappyRobot? ¿Llega por el socket? | Persona: Jose (puede mirarlo en el workflow) | Los 4 | Probarlo en development y cerrar RF-04 con el texto que quede; actualizar `support_chat_greeting` en §6. |
| H-08 | Tope de tandas de reconexión: A1 dice «limitar tandas por sesión» sin número. | Persona: Jose | Los 4 | En RF-15 y A1: «Como máximo una tanda automática de 4 intentos por caída; después, solo el intento de vuelta a primer plano (RF-16) o la acción del cliente.» (Es lo que propusieron A-b e I-1.) |
| H-09 | Vuelta a primer plano en iOS: lo normal es volver en Ready con el socket muerto. Al detectar la caída se lanzaría una tanda de 4 intentos, contra «como mucho un intento» (RF-16 y §7.2). §4 solo cubre la vuelta desde `Failed(CONNECTION_FAILED)` y «si había sesión». | Ambigüedad | I-1, I-2 | En RF-16 y §7.2 (fila «Segundo plano»): «Al volver a activo, si el socket no responde: un único intento (renovar token y reabrir), aunque el estado fuera Ready. Si falla, Failed(CONNECTION_FAILED). Si no había sesión, no hay intento automático.» |
| H-10 | RF-24: no se dice de dónde salen el «teléfono por defecto» ni la «web de soporte». En Android existe `support_default_phone`; la web solo aparece como literal en `BlankViewModel`. En iOS se desconoce. | Persona: negocio (Voltio) | Los 4 | En RF-24: «Teléfono: el de soporte de la sesión; si no hay, [número por defecto]. Web: [URL de ayuda].» Valores a dar por Voltio. |
| H-11 | RNF-08 da los nombres de los eventos, pero no los nombres ni los valores de sus parámetros (proveedor, origen, tipo de error, motivo de cierre) ni la herramienta. | Persona: producto o analítica | Los 4 | Añadir a RNF-08 una tabla evento → parámetros → valores permitidos (p. ej. `support_chat_closed.reason ∈ {user_end, server_closed, new_conversation, screen_exit, logout}`) y la herramienta de cada plataforma. |
| H-12 | §8 recomienda avisos («Hemos empezado una conversación nueva», «marcar como incompleta») sin texto en §6, mientras los prompts dicen «no inventes textos». | Ambigüedad / Persona: producto | A-a, A-b, I-1, I-2 | O se añaden las claves a §6 (`support_chat_new_session_notice`, `support_chat_reply_incomplete`), o se cambia «Recomendación» por «Fuera de v1» en esas filas de §8. |
| H-13 | Flag por entorno: en Android, «solo development» frente a «la especificación pedía también internal»; en iOS no se dice nada. Si el flag remoto se enciende en production, aparece la entrada de prueba contra un endpoint que no existe. | Persona: Jose | A-a, A-b, I-1, I-2 | En RF-01 y §2 («Quién ve el chat»): «Hasta que exista el endpoint, la entrada solo se muestra en development (internal y production no, aunque el flag remoto esté encendido). En iOS, el mismo criterio con el mecanismo de flags del proyecto.» |
| H-14 | El 404 tiene dos significados (`not_found` = URL mal configurada; `session_not_found` = sesión perdida), pero el mapeo descrito (404 → SESSION_NOT_FOUND) no los distingue. | Hueco | A-a, A-b, I-1, I-2 | En §3.1, bajo la tabla: «Distinguir por el cuerpo `error`; si no se puede leer, por contexto: un 404 al abrir (sin `session_id`) es fallo de configuración (TOKEN_UNAVAILABLE); un 404 al renovar es SESSION_NOT_FOUND.» |
| H-15 | En Android, `NetworkCallExecutor` lee los errores como `ApiErrorResponse {errorCode, errorMessage}`, así que el `{ "error": … }` del contrato se pierde. | Hueco | A-a, A-b (comprobado) | En §7.1, «Reglas»: «El cuerpo `{error}` no lo lee el `ApiErrorResponse` de core-network: o se mapea por código HTTP y contexto (H-14), o se parsea el `errorBody` en el servicio. No tocar core-network sin acordarlo.» |
| H-16 | RF-13: si toca renovar con el socket cerrado, el prototipo lo ignora; la tabla de tramas dice «renovar y reconectar en su lugar», pero §4 dice «si falla, no hace nada». | Ambigüedad | A-a, I-1 | En §4, fila de renovación proactiva: «Si el socket no está abierto, se trata como una caída (entra en la reconexión con el token nuevo).» |
| H-17 | RF-03 frente al margen de 8 s (ver H-05); además, RF-02 dice «el campo no se habilita antes de connected» y §6 deja el campo editable en «Esperando» y «Reconectando». | Ambigüedad | A-a, A-b | En RF-02: «el botón Enviar no se habilita antes de connected (el campo puede estar editable)», para que cuadre con §6. |
| H-18 | §4 dice «message-error → Ready desde Cualquiera» y «session-closed desde Cualquiera», pero el texto bajo el diagrama limita ambos a estados activos (desde Closed o Failed no deberían ir a Ready). | Ambigüedad | I-2 | En la tabla de §4, cambiar «Cualquiera» por «AwaitingReply / Streaming» (message-error) y por «Activo» (session-closed). |
| H-19 | «Finalizar chat» con error no fatal: RF-17 y la cabecera de §6 dicen «no está cerrada ni en error»; la tabla «Estados visibles» lo muestra con error no fatal. | Ambigüedad | I-1 | En RF-17 y en §6 (Cabecera): «…ni en error fatal.» |
| H-20 | RNF-12 y T-23 piden girar el teléfono, pero `MainActivity` está fijada en vertical. | Hueco | A-b (comprobado) | En RNF-12: «Android: la app está fijada en vertical; se prueba con otros cambios de configuración (tamaño de letra, multiventana). iOS: según la orientación que admita la app.» |
| H-21 | El prompt de iOS dice que la pantalla «sustituye al chat de Salesforce detrás de un flag»; RF-01 dice que es una entrada aparte y que Salesforce no se toca. | Ambigüedad | I-1 | En el prompt de iOS, «Papel y objetivo»: «…una pantalla nativa, en una entrada aparte “Voltio Chat (prueba)” detrás de un flag; el chat de Salesforce no se toca (RF-01).» (El de Android ya dice «sustituyendo… solo cuando se active»: conviene igualarlos.) |
| H-22 | `expires_at` aparece con milisegundos en §3.1 y sin ellos en la secuencia. | Ambigüedad | I-1, I-2 | En §3.1: «Aceptar ISO-8601 con y sin fracción de segundo.» Y unificar los ejemplos. |
| H-23 | El prompt de iOS dice «no impongas arquitectura» y a la vez fija actor, `AsyncStream`, `@MainActor` y reducer. §7.2 los presenta como recomendaciones. | Ambigüedad | I-1 | En el prompt de iOS, fases 2 y 3: «(recomendado; si el proyecto usa otro patrón —Combine, RxSwift, TCA— propón el equivalente y espera mi OK)». |
| H-24 | La lista de pendientes válidos del prompt de iOS («D3, D4, D6, RF-04») está incompleta: D4 ya está decidido y faltan D5, A2, A8, el límite de 1.000 caracteres y RF-01. | Ruido / Ambigüedad | I-1, I-2 | En «Terminado cuando»: «…o pendientes con motivo (las decisiones abiertas de §10).» |
| H-25 | En el prototipo, `SupportChatSession` es una `data class` con el token: su `toString()` lo imprimiría (RNF-05). | Hueco | A-a | En RNF-05: «Ningún tipo que contenga el token lo muestra al convertirse en texto (`toString` / `description` ocultan el token).» |
| H-26 | Quince requisitos no tienen ninguna prueba en §9: RF-01, RF-02, RF-03, RF-06, RF-07, RF-12, RF-23, RF-24, RNF-02, RNF-04, RNF-06, RNF-07, RNF-08, RNF-09 y RNF-13. Y T-11, T-26 y T-29 no remiten a ningún requisito. | Hueco | I-1, I-2 | Añadir a §9 una prueba por requisito sin T (casi todas son pasos manuales ya escritos en el «Acepta» de cada RF), o decir en §9: «Los requisitos sin T se verifican con su criterio “Acepta” de §5.» |
| H-27 | `UiStateContent` (Loading, Error, Success genéricos) frente a un único `SupportChatUiState` con 8 estados de conexión; la regla Screen → Body(UiStateContent) → SuccessContent no dice cómo encajarlos. | Ambigüedad | A-b | En §7.1, «Reglas»: «Loading y Error de `UiStateContent` solo antes del primer mensaje (pantalla completa de §6); con conversación, todo es Success con el estado agregado.» |
| H-28 | Pruebas que tocan el puente: T-05 (TTL de 120 s), T-14 (11 sesiones, que bloquean la cuenta una hora) y T-15 (reiniciar el puente). Además hace falta un servidor lento simulado para T-07 y T-08. | Persona: Jose (puente) | Los 4 | En §9: «Para T-05, T-14 y T-15, pedir a Jose el puente con TTL corto y una cuenta de prueba dedicada. T-03, T-04, T-07 y T-08 se cubren con el doble del transporte y el reloj de prueba.» |
| H-29 | Ruido: el prompt maestro sale dos veces (§11 y el que se pega); cada sección trae su «Prompt para construir esta parte» con un «Hecho cuando» distinto del de la fase equivalente del maestro; y hay restos de interfaz en el texto («Paso 0 de 19», contadores, selector). | Ruido | Los 4 | En §11: «Si usas el prompt maestro, ignora los “Prompt para construir esta parte”; si difieren, manda el maestro.» |
| H-30 | Ruido para iOS: muchas referencias fichero:línea de Android que no puede abrir. El prompt ya dice que el prototipo es referencia de comportamiento y no se traduce. | Ruido | I-1, I-2 | Ninguno obligatorio. Opcional, en la leyenda: «Las referencias `fichero.kt:línea` son del prototipo Android; para iOS valen como fuente, no como código.» |

## 4. Preguntas que hicieron los agentes

Agrupadas y sin repetir. Entre paréntesis, quién las hizo; se marca con **[B]** lo que bloquea empezar.

**Al desarrollador o al equipo de la plataforma**
- **[B]** Android: ¿dónde está el prototipo y en qué rama trabajo, con qué ticket VOL? ¿Commiteo el prototipo como base o rehago por capas? (A-a, A-b)
- **[B]** iOS: acceso al repositorio y a sus reglas. Versión mínima, UIKit o SwiftUI, DI, cliente HTTP, 401 global, logger de red, cierre de sesión, flags, analítica, localización, sistema de diseño, Lottie y comando de tests. (I-1, I-2)
- Android: ¿la pantalla va en el feature, aunque hoy ningún `feature-*` tenga Compose? ¿La cabecera reutiliza `ChatbotTitleBackHeader` de la librería de Salesforce? (A-b)
- Android: ¿tests en `src/test` (como los features) o en `commonTest` (como dice el skill)? (A-b)
- Android: RF-22, ¿basta con que se destruya el ViewModel al volver a inicio o se quiere un cierre explícito en `logoutData`? (A-a)
- ¿La app gira? ¿Hay tema oscuro (T-26)? ¿Hay iPad? (A-b, I-1, I-2)

**A Jose / producto**
- **[B]** A2, A8, saludo (RF-04) y tope de tandas. (Los 4)
- **[B]** iOS: al volver a primer plano con el socket muerto, ¿un intento o cuatro? (I-1, I-2)
- Flag en internal y entrada visible en production. (A-a, A-b, I-1, I-2)
- ¿Aviso tras un 404 y respuesta incompleta? Con qué textos. (Los 4)
- «Reintentar» en Failed: ¿sesión nueva (gasta cupo) o renovar la existente? (A-a, I-1)
- ¿Se muestra el texto de `error` de `message-error`? ¿Quién atiende «Hablar con alguien» sin traspaso? ¿Hay valoración al cerrar? (I-1, I-2)

**A negocio, legal o analítica**
- **[B]** Teléfono por defecto y web de soporte (RF-24). (Los 4)
- Herramienta y parámetros de la analítica (RNF-08). (Los 4)
- Textos definitivos D5 y D6. (I-2)
- ¿La entrada exige también `chat_enabled`, como el chatbot actual? (A-b)

**Al puente / backend (Jose)**
- **[B]** URL del puente, dónde se pone sin versionarla y alta de las cuentas de prueba en la lista de permitidos (también las de iOS). (Los 4)
- TTL corto, reinicio y cuenta para agotar el cupo (T-05, T-14, T-15); servidor lento. (Los 4)
- ¿Se lee `{error}` o basta el código HTTP con el contexto? ¿Se publica ya el contrato en `docs/backend-api/`? (A-a, A-b)
- ¿Cuándo existirá el endpoint en internal y producción? (I-2)
- ¿Usa iOS el mismo formato de `Authorization: token` y qué valores lleva `version`? (I-1, I-2)

**A HappyRobot (vía Jose)**
- Campo del acuse (`message_id` o `id`), `content` en `response-end`, formato de `expires_at`. (Los 4)
- ¿Descarta duplicados por id? ¿Reenvía algo al reconectar? (Los 4)
- Tiempo de inactividad y longitud máxima del mensaje. (Los 4)
- ¿Exige `Origin` a las apps iOS o en producción? (I-1, I-2)
- ¿`connected` trae más campos? ¿`session-closed` trae motivo? (I-2)

## 5. Cobertura de requisitos en los cuatro planes

✓ = tiene fase y commit asignados · ✓p = asignado, pero pendiente de una decisión o un dato · c = condicionado al proyecto iOS · — = sin plan (con motivo).

| Req. | A-a | A-b | I-1 | I-2 | Pendiente de |
|---|---|---|---|---|---|
| RF-01 Entrada | ✓p | ✓p | c | c | Flag por entorno (H-13) |
| RF-02 Abrir | ✓ | ✓ | ✓ | ✓ | |
| RF-03 No enviar antes de connected | ✓p | ✓p | ✓p | ✓p | A2 (H-05) |
| RF-04 Saludo | ✓p | ✓p | ✓p | ✓p | H-07 |
| RF-05 a RF-09 | ✓ | ✓ | ✓ | ✓ | Límite de 1.000 por confirmar |
| RF-10 Tiempo agotado | ✓p | ✓p | ✓p | ✓p | A8 (H-06) |
| RF-11, RF-12 | ✓ | ✓ | ✓ | ✓ | Duplicados por id (HappyRobot) |
| RF-13 Renovación | ✓ | ✓ | ✓ | ✓ | H-16 |
| RF-14 Token caducado | ✓ | ✓ | ✓ | ✓ | |
| RF-15 Reconexión | ✓p | ✓p | ✓p | ✓p | Tope de tandas (H-08) |
| RF-16 Primer plano | ✓ | ✓ | ✓p | ✓p | H-09 (iOS) |
| RF-17 Finalizar | ✓p | ✓p | ✓p | ✓p | D3 (solo interfaz) |
| RF-18 a RF-21 | ✓ | ✓ | ✓ | ✓ | RF-20: los dos 404 (H-14) |
| RF-22 Cerrar sesión | ✓ | ✓ | c | c | |
| RF-23 Aviso de IA | ✓p | ✓p | ✓p | ✓p | D6 (legal) |
| RF-24 Contacto | ✓p | ✓p | ✓p | ✓p | H-10 |
| RNF-01, RNF-02 | ✓ | ✓ | ✓ | ✓ | Solo medición |
| RNF-03 a RNF-06 | ✓ | ✓ | ✓ / c | ✓ / c | RNF-05 y RNF-06 en iOS dependen del logger y la configuración |
| RNF-07 Privacidad | ✓ / — | ✓ / — | ✓ / — | ✓ / — | Retención y contrato de encargo: legal, fuera de la app |
| RNF-08 Analítica | ✓ | ✓p | c | c | H-11 |
| RNF-09 a RNF-11 | ✓ | ✓ | ✓ | ✓ | |
| RNF-12 Rotación | ✓ | — (vertical) | c | c | H-20 |
| RNF-13 Consumo | ✓p | ✓p | ✓p | ✓p | Tope de tandas (H-08) |

Ningún plan deja un requisito fuera por descuido. Todo lo que queda abierto lo está por una decisión o un dato que la especificación no da.

## 6. Qué no se ha podido comprobar

- Que el código que saldría de las fases 1 a 7 compile, pase los tests o cumpla los requisitos en un teléfono: solo se ha ejecutado la fase 0.
- El proyecto iOS: no está en este equipo. Los dos planes de iOS son provisionales hasta el paso 2 del prompt.
- Cómo reciba de verdad la especificación el desarrollador. En Claude Code, leer el HTML crudo incluye los `<script>`, y probablemente vería las tablas como datos de JavaScript. Al subirlo como adjunto en otras herramientas, o al pegar su texto, se pierden. La prueba se hizo con el texto plano más el anexo.
- Las respuestas de HappyRobot, del puente y de negocio a las preguntas de la sección 4.
- Con cuatro ejecuciones no se puede medir la variabilidad. La coincidencia entre I-1 e I-2 es buena señal, pero no es una garantía.
