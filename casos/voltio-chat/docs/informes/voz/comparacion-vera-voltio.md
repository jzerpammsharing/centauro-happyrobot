**Chat en Android → «Voltio Chat (prototipo)», tal cual.** El de Vera es el mismo prompt con otra presentación (web de demostración, sin dar por hecho la app), así que para la app es peor. Solo merece la pena copiar el nombre y el género de Vera si la app la muestra.
**Voz en Android → el flujo «Voltio · Voz (prototipo, personaje animado)», pero con el texto de voz de «Vera · Voz» adaptado a la app.** El prompt actual de Voltio · Voz pega un bloque de voz encima del prompt de chat y se contradice (masculino y femenino, listas y «>», «te escribe»). Vera · Voz está bien reescrito para voz, pero habla de una web de demostración (cambios exactos en la sección 5).
**Conocimiento: no hay nada que elegir.** Los cuatro flujos usan la misma base del 07/12/2026: la de Voltio Chat va escrita dentro del prompt y es idéntica al componente «Conocimiento Voltio» salvo 17 espacios duros. No hay ninguna contradicción de tarifas, zonas, límites, procesos ni teléfonos.

---

# Vera frente a Voltio: qué prompt de chat y de voz se queda en Android

Fecha: 09/12/2026. Trabajo solo de lectura en HappyRobot: no se ha editado, confirmado, desplegado ni borrado nada.

## 1. Qué se ha leído

| Flujo | use_case | Rama leída (árbol de trabajo) | Nodo agente (por nombre) | Conocimiento |
|---|---|---|---|---|
| Voltio Chat (prototipo) | `01a2518b-2ff7-743e-820a-04bc051f7094` | `development-branch` | «Receive customer message» → «Prompt» | **Escrito dentro del prompt** (`<conocimiento>…</conocimiento>`, 100.477 car.) |
| Voltio · Voz (prototipo, personaje animado) | `01a25aa7-aec0-751d-94e7-4c6e03476ca7` | `main` | «Inbound Voice Agent» → «Prompt» | `[[component:Conocimiento Voltio()]]` v1 |
| Vera · Chat (Voltio, personaje animado) | `01a254e2-0210-740c-b162-154d2834edcd` | `main` | «Inbound Text Agent» → «Prompt» | `[[component:Conocimiento Voltio()]]` v1 |
| Vera · Voz (Voltio, personaje animado) | `01a254e2-2cd1-78d1-83fd-22a1e978eb30` | `main` | «Handle Incoming Call» → «Prompt» | `[[component:Conocimiento Voltio()]]` v1 |

- **Componente «Conocimiento Voltio»** (`01a254e8-8516-78f7-9729-3081e321ba63`): solo existe la v1, publicada el 08/12/2026. Su descripción dice «copia literal» de la sección `<conocimiento>` del prompt v2 de Voltio Chat, versión del 07/12/2026.
- **Copia del repo frente a lo desplegado:** `casos/voltio-chat/prompts/voltio-chat/v2/prompt.md` solo está en la rama `voltio-chat/docs-conocimiento`, no en `main`. Coincide con el prompt de la rama `development-branch` de HappyRobot (108.900 caracteres), salvo el comentario HTML de cabecera que añade el repo. El prompt no ha cambiado desde la ronda 3.
- **Conocimiento de Voltio Chat frente al componente:** tienen el mismo texto. Solo hay 17 diferencias de carácter, todas en la parte de Voltio a Casa: el prompt tiene un espacio duro (U+00A0) donde el componente tiene un espacio normal. Con los espacios normalizados, los dos textos son iguales.
- **Bases de conocimiento de HappyRobot:** ninguno de los cuatro flujos usa una. Todo el conocimiento va en el prompt o en el componente.
- **Cómo se leyó:** se leyó el árbol de trabajo de cada rama, que puede incluir cambios sin confirmar. Las ramas `development-branch` de Voltio Chat y `main` de Voltio · Voz son las que se usan en development, según las notas del 08 y el 09/12.

## 2. Diferencias de conocimiento

| Tema | Voltio Chat | Vera Chat / Vera Voz / Voltio Voz | Diferencia |
|---|---|---|---|
| Glosario (servicios, tarifas, sinónimos) | Sí | Sí, el mismo texto | Ninguna |
| FAQ generales, de carsharing y de Voltio Rent | Sí | Sí | Ninguna |
| Web pública (Voltio a Casa, Bonovoltio, Plus, Empresas…) | Sí | Sí | Solo 17 espacios duros en Voltio a Casa |
| Situaciones reales frecuentes (cobros, reembolsos, preautorización, combustible…) | Sí | Sí | Ninguna |
| Tarifas e importes | Están en la base, pero el prompt prohíbe darlos | Igual | Ninguna |
| Zonas y parkings | Se remite siempre al mapa de la app | Igual | Ninguna |
| Teléfono y correo de atención | 910 488 617 (24 h) y cliente@voltio.com | Los mismos | Ninguna |
| Puntos sin regla confirmada (edad y carnet, DGT, permisos de fuera de la UE, reembolsos, batería, recargos, pausa en 72 h) | Sí | Sí, la misma lista | Ninguna |

**Contradicciones: ninguna.** Como la base es la misma, no hay que elegir cuál es más reciente. El único riesgo es de mantenimiento: si se actualiza el componente, Voltio Chat no recibe el cambio, porque lleva su propia copia.

## 3. Diferencias de comportamiento

### 3.1 Chat: Voltio Chat frente a Vera · Chat

Todo el texto de comportamiento es igual, apartado por apartado: «Cómo hablas», «Cómo decides la respuesta», «Lo que nunca haces», «Cuándo derivas» con los marcadores PROVISIONAL, «Puntos sin regla confirmada» y «Fuera de tema». Solo cambian estas cosas:

| Aspecto | Voltio Chat | Vera · Chat | Mejor para Android |
|---|---|---|---|
| Identidad | «el asistente de atención al cliente de Voltio», sin nombre ni género | «Vera, la asistente», habla de sí en femenino y se presenta como asistente virtual | Vera, solo si la app enseña a Vera en el chat |
| Canal y contexto | «chat dentro de la app… ya tiene la app instalada: nunca le digas que la descargue» | «web de demostración… No des por hecho que la persona tiene la app instalada» | **Voltio Chat**. En la app, la regla de Vera puede llevar a sugerir que se descargue algo que el cliente ya usa. |
| Mensaje inicial | «Hola 👋, soy el asistente de Voltio. ¿En qué te puedo ayudar?» | «Hola, soy Vera, la asistente de Voltio. ¿En qué te puedo ayudar?» | Depende de la marca. Ojo: el 👋 de Voltio Chat viene de la ronda 4 (D-014, en curso), pero la regla de emojis no está en el prompt. |
| Emojis | Ninguna regla. Solo el saludo lleva uno. | Ninguna regla | Igual |
| Modelo | `fast-gpt-5.4` | `fast-gpt-5.4` | Igual |
| Herramientas | Ninguna | Ninguna | Igual |
| Nombre del agente en el nodo | «Paul» | «Vera» | Vera es lo coherente si el chat se presenta como Vera |
| Inactividad y duración de la sesión | Sin valores propios (valores por defecto); cierre a medianoche de Madrid | 10 min de inactividad y 30 min como máximo | Hay que decidirlo para la app. Con el valor por defecto, la sesión se cerró a los 2 min en las pruebas del 08/12. |
| Dominios registrados | Landing de pruebas en Railway | Web de Vera en Railway y localhost | No afecta a la app: se conecta por WebSocket con token |
| Pruebas de calidad | 54 pruebas ×3: 48/54 siempre bien con `fast-gpt-5.4`, 52/54 con luna-max (D-010). Latencia medida en un teléfono: mediana de 2,8 s. | Ninguna prueba de prompt. Runs de la demo web (sesiones de unos 10 min). | **Voltio Chat** |

### 3.2 Voz: Voltio · Voz frente a Vera · Voz

| Aspecto | Voltio · Voz | Vera · Voz | Mejor |
|---|---|---|---|
| Cómo está hecho | Bloque «Atención por voz (prevalece sobre todo lo demás)» seguido del prompt de chat de Voltio, copiado tal cual | Prompt reescrito entero para voz | **Vera** |
| Identidad | El bloque de voz dice «Te llamas Vera… en femenino»; debajo, el prompt de chat dice «Eres **el** asistente» | «Vera, la asistente», coherente en todo el texto | **Vera** |
| Contexto | El bloque de voz dice «por voz, dentro de la app»; el prompt de chat dice «Atiendes **por chat**… la persona que te **escribe**» | «por voz en una **web de demostración**… No des por hecho que tiene la app» | Voltio acierta en la app, pero se contradice; Vera no se contradice, pero se refiere a la web |
| Formato | El bloque de voz prohíbe listas y símbolos, pero el resto del texto pide «Si hay pasos, van en una lista breve» y «lo que cabe en una pantalla de móvil» | Sin contradicciones: nada de listas ni símbolos, y los pasos con «primero», «después» y «por último» | **Vera** |
| Frases que hay que decir tal cual | Siguen con comillas y con «>» (rutas); el bloque de voz permite acortarlas | Pasadas a estilo indirecto y con las rutas dichas de forma natural («Perfil personal y luego Documentación») | **Vera** |
| Cómo usar la base | Sin instrucción | «La base está escrita para chat: tú cuentas su contenido con tus palabras, en corto y hablado, sin leerla literal» | **Vera** |
| Teléfono y correo dichos en voz alta | Por grupos, y «arroba… punto com» | Igual | Igual |
| Pedir que repita, despedirse y colgar | En el bloque de voz | En «Cómo hablas» y «Despedida» | Igual |
| Saludar por el nombre si se conoce | Sí («Hola, [nombre]», una sola vez) | **Falta** | Voltio |
| Caso ya aceptado antes en la conversación | Sí («o ya lo había aceptado antes en la conversación») | **Falta** | Voltio |
| «Si no encuentra algo en la app y no está descrito, pregúntale qué ve en pantalla» | Sí, en la regla de la app | Solo en la frase final («para cualquier otra cosa…») | Voltio, por poco |
| Marcadores «[PROVISIONAL hasta tener la herramienta de casos]» | Sí | **Faltan**: la regla está, pero no se ve que es provisional | Voltio, por mantenimiento |
| Mensaje inicial | «Hola, soy Vera, de Voltio. ¿En qué te puedo ayudar?» | «Hola, soy Vera, la asistente de Voltio. ¿En qué te puedo ayudar?» | Igual |
| Modelo | `gpt-4.1` | `gpt-4.1` | Igual |
| Voz, idioma y nombre | Ana HR, español, «Vera» | Ana HR, español, «Vera» | Igual |
| Duración máxima, grabación, audio y ruido de fondo | 300 s, sin grabar, audio completo, sin ruido | Lo mismo | Igual |
| Herramientas | Solo la de colgar del agente | Igual | Igual |
| Runs | 2 runs del 09/12. El único con conversación es una prueba corta: saluda, entiende y cuelga bien. | Más de 15 runs entre el 08 y el 09/12. Se revisó el último: respuestas ajustadas a la base (Voltio Rent con coches híbridos y de combustión, seguro a todo riesgo sin franquicia), pero de 3 o 4 frases, por encima de su límite de «tres como mucho», y unos 22 s entre la pregunta y la respuesta. | No basta para juzgar la calidad. La latencia afecta a los dos por igual (mismo modelo y unos 110.000 caracteres de prompt). |

## 4. Configuración, en resumen

| | Voltio Chat | Vera · Chat | Voltio · Voz | Vera · Voz |
|---|---|---|---|---|
| Disparador | Chatbot Request | Chatbot Request | Web call | Web call |
| Agente | Inbound Text Agent («Paul») | Inbound Text Agent («Vera») | Inbound Voice Agent («Vera») | Inbound Voice Agent («Vera») |
| Modelo | fast-gpt-5.4 | fast-gpt-5.4 | gpt-4.1 | gpt-4.1 |
| Voz | — | — | Ana HR | Ana HR |
| Herramientas | — | — | colgar | colgar |
| Conocimiento | dentro del prompt | componente v1 | componente v1 | componente v1 |
| Pruebas de prompt en el nodo | 0 en la rama (las 54 de la ronda 3 están en `datos/` y en el repo) | 0 | 0 | 0 |

## 5. Cambios que habría que aplicar al ganador (no aplicados)

Los prompts de Vera están marcados como «no tocar»: estos cambios van en los flujos Voltio, en una rama o versión nueva y nunca sobre lo publicado. Antes, hay que guardar el prompt en `casos/voltio-chat/prompts/` y añadir una entrada en `decisiones.md`.

### 5.1 Chat (Voltio Chat)

1. **Conocimiento:** cambiar el bloque `<conocimiento>…</conocimiento>` escrito dentro del prompt por `[[component:Conocimiento Voltio()]]`, para que los tres flujos de la app usen una sola fuente. El contenido es el mismo, así que no cambia el comportamiento (solo los 17 espacios duros). Conviene repetir las 54 pruebas después.
2. **Solo si la app enseña a Vera en el chat** (en Android, la tarjeta de voz ya dice «Hola, soy Vera»), cambiar en «Quién eres»:
   - «Eres el asistente de atención al cliente de Voltio» → «Eres Vera, la asistente de atención al cliente de Voltio».
   - Añadir: «Si te preguntan quién eres, dices que eres Vera, la asistente virtual de Voltio. Hablas de ti en femenino».
   - Mantener «Atiendes por chat dentro de la app de Voltio… nunca le digas que la descargue». **No** copiar la frase de Vera «No des por hecho que la persona tiene la app instalada».
   - Mensaje inicial: «Hola 👋, soy Vera, la asistente de Voltio. ¿En qué te puedo ayudar?» (o sin el 👋 si se cierra D-014 sin emojis).
   - Nombre del agente en el nodo: de «Paul» a «Vera».
3. **Inactividad y duración de la sesión:** fijarlas a propósito para la app; ahora son las de por defecto. Vera usa 10 min de inactividad y 30 min como máximo. No se copian sin más: decidirlo junto con la renovación del token de la app (TTL de 900 s).
4. Nada más. El resto del comportamiento ya es igual al de Vera · Chat.

### 5.2 Voz (Voltio · Voz)

Cambiar el texto del prompt por el de Vera · Voz, con estos ajustes:

1. **Quién eres:** cambiar «Atiendes por voz en una web de demostración en la que apareces como un personaje animado… No des por hecho que la persona tiene la app instalada» por «Atiendes por voz dentro de la app de Voltio, donde apareces como un personaje animado. La persona ya tiene la app instalada: nunca le digas que la descargue».
2. **Recuperar lo que tiene Voltio y le falta a Vera · Voz:**
   - En «Cómo hablas»: «Si conoces el nombre del cliente, saludas una sola vez con "Hola, [nombre]"».
   - En «Cuándo derivas»: «Si el cliente te pide que abras un caso, **o ya lo había aceptado antes en la conversación**, dile…».
   - En «La app»: «Si el cliente no encuentra algo y no está descrito, pregúntale qué ve en pantalla».
   - Los marcadores «[PROVISIONAL hasta tener la herramienta de casos — inicio]» y «— fin» alrededor de la derivación no urgente y de «Misma consulta, misma respuesta». Son instrucciones de mantenimiento: si se teme que el modelo los diga en voz alta, se pueden poner como comentario o fuera del texto que se lee.
3. **Quitar las contradicciones que hoy tiene Voltio · Voz**, que desaparecen al usar la base de Vera · Voz:
   - «Eres el asistente», en masculino.
   - «Atiendes por chat… la persona que te escribe».
   - «Mensajes cortos… lo que cabe en una pantalla de móvil. Si hay pasos, van en una lista breve».
   - Las frases entre comillas con «>».
   - «No intentes resolverlo por chat».
4. **Mensaje inicial:** cualquiera de los dos vale. Para que coincida con la tarjeta de la app, «Hola, soy Vera, de Voltio. ¿En qué te puedo ayudar?», que es el actual.
5. **Configuración:** sin cambios. Es igual a la de Vera · Voz: Ana HR, español, 300 s y sin grabar.
6. **Recomendado, aparte del prompt:** medir la latencia de la voz. En el run revisado de Vera · Voz pasaron unos 22 s entre la pregunta y la respuesta, con `gpt-4.1` y unos 110.000 caracteres de prompt. En el chat, `fast-gpt-4.1` bajó la mediana a 2,7 s (D-010). Probar `fast-gpt-4.1` o `fast-gpt-5.4` en el nodo de voz antes de llevarlo a clientes.
7. Crear un juego de pruebas de voz con las 54 de la ronda 3, adaptadas a una o dos frases y sin listas, porque hoy ningún flujo de voz tiene pruebas.

## 6. Límites de este análisis

- Lo que hay desplegado en development se dedujo de las notas del 08 y el 09/12 y de la rama asociada al entorno. Se leyó el árbol de trabajo, no el commit desplegado.
- De Vera · Voz se revisó a fondo un solo run, y Voltio · Voz solo tiene una llamada de prueba de 18 s. Ninguna de las dos voces tiene pruebas de prompt, así que su calidad no se puede comparar con datos.
- La fecha de la base es la misma en todos los flujos (07/12/2026). Este informe no valida si su contenido sigue al día con la web o las FAQ: eso está en `pendiente-de-validar.md` del caso.
