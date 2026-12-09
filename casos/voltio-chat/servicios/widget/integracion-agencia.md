# Chat de Voltio en la web · guía de integración

## 1. La etiqueta

Pegad esta línea una vez, justo antes de `</body>`, en la plantilla común a todas las páginas donde deba
aparecer el chat:

```html
<script async src="<URL_DEL_WIDGET>/widget.js" data-privacidad="<URL_DE_LA_POLÍTICA_DE_PRIVACIDAD>"></script>
```

Eso es todo: pinta un botón flotante abajo a la derecha que abre el chat. No hace falta CSS, JavaScript ni
librerías. El widget va aislado (Shadow DOM): vuestro CSS no le afecta y el suyo no toca vuestra web. Si la
etiqueta se carga dos veces (por ejemplo, también desde un gestor de etiquetas), solo aparece un chat.

## 2. Atributos opcionales

| Atributo | Por defecto | Para qué |
|---|---|---|
| `data-privacidad` | — | URL de la política de privacidad (enlace en el aviso del chat). **Recomendado** |
| `data-color` | `#003893` | Color principal (cabecera, botón, burbujas del cliente) |
| `data-color-acento` | `#00A5D1` | Color de foco y detalles |
| `data-logo` | Logo de Voltio | URL de una imagen cuadrada (se ve en un círculo de 36 px) |
| `data-posicion` | derecha | `izquierda` para poner el botón a la izquierda |
| `data-z-index` | `2147483000` | Si algún elemento vuestro debe quedar por encima |
| `data-voz` | activada | `no` para quitar la llamada de voz con Vera en esa página |

Los textos (saludo, avisos) los fija Voltio; si necesitáis cambiar alguno, pedídnoslo.

## 3. Abrir el chat desde vuestros botones

Cualquier enlace o botón con este atributo abre el chat:

```html
<button type="button" data-voltio-chat="abrir">Habla con nosotros</button>
```

También por JavaScript, cuando el widget ha cargado (evento `voltio-chat:ready` en `window`):
`window.VoltioChat.open()`, `.close()`, `.toggle()`, y `.voice()` para abrir directamente la llamada con Vera.

## 3 bis. Llamada de voz con Vera

Si está activada, el chat se abre con una tarjeta de Vera (la asistente de Voltio, un personaje animado) con el
botón «Hablar por voz», y cuando ya hay conversación, con un micro en la cabecera: los dos abren una llamada de
voz con ella por el micrófono, como en el chat de la app de Voltio. No necesitáis hacer nada más, pero:
- La web tiene que ir por **HTTPS** y no bloquear el micrófono. Si enviáis la cabecera `Permissions-Policy`,
  incluid `microphone=(self)`.
- Cambiar de página durante una llamada la corta.
- Nada de la voz se descarga hasta que alguien pulsa el teléfono.

## 4. Si vuestra web tiene Content-Security-Policy

Añadid estos orígenes (si no usáis CSP, saltad este punto):

```
script-src   <URL_DEL_WIDGET> 'wasm-unsafe-eval'
connect-src  <URL_DEL_WIDGET> wss://platform.eu.happyrobot.ai wss://*.livekit.cloud https://*.livekit.cloud
media-src    'self' blob: mediastream:
img-src      <URL_DEL_WIDGET>      (y <URL_DEL_LOGO> si usáis data-logo con un dominio externo)
```

(Los dominios de LiveKit os los confirmaremos tras la primera prueba.) `img-src` con nuestro servidor es para la imagen de Vera. `'wasm-unsafe-eval'`, LiveKit y `media-src` son solo para la voz (el personaje es WebAssembly y la llamada va
por LiveKit); sin voz no hacen falta. No hace falta `'unsafe-inline'` ni `'unsafe-eval'`.

## 5. Cómo probarlo

1. Pedidnos que habilitemos vuestro dominio (ver §6). Hasta entonces el chat se pinta pero no conecta
   (el servidor responde 403).
2. Abrid una página con la etiqueta, pulsad el botón y escribid una pregunta (por ejemplo, «¿Cuánto cuesta?»).
3. Navegad a otra página de la web: la conversación debe seguir donde estaba.
4. En móvil, el chat se abre a pantalla completa.
5. La papelera de la cabecera termina la conversación.
6. «Hablar por voz» pide el micrófono y conecta la llamada; «Colgar» vuelve al chat.

Si algo no funciona, mandadnos la URL de la página y lo que sale en la consola del navegador.

## 6. Qué necesitamos de vosotros

- **Los dominios exactos** donde estará el chat, con esquema y todas las variantes:
  entorno de pruebas (p. ej. `https://staging.ejemplo.com`) y producción (`https://ejemplo.com` y
  `https://www.ejemplo.com`). Sin ellos el chat no conecta.
- La URL de la política de privacidad para `data-privacidad`.
- Si la web usa CSP, confirmación de que habéis añadido los orígenes del §4.

## Qué guarda y qué no

Sin cookies. La voz no guarda nada en el navegador. Solo guarda en `sessionStorage` (se borra al cerrar la pestaña) un identificador de la
conversación, para poder seguirla al cambiar de página. No carga scripts de terceros en vuestra web.
