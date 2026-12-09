// Web de ejemplo «de la agencia», en otro origen (http://localhost:3419) que el widget (3420).
// (3417 es el de la landing de pruebas, registrado en development; ver diseno.md, punto 3.)
// Pone una CSP parecida a la que tendría una web real para comprobar qué hay que permitir.
"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const PORT = Number(process.env.EJEMPLO_PORT) || 3419;
const WIDGET = process.env.WIDGET_ORIGIN || "http://localhost:3420";
const HR = "wss://platform.eu.happyrobot.ai";
const csp = [
  "default-src 'self'",
  // 'wasm-unsafe-eval': solo para la voz (Rive es WebAssembly). Sin voz no hace falta.
  `script-src 'self' ${WIDGET} 'wasm-unsafe-eval'`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: ${WIDGET}`,
  // LiveKit (llamada de voz): servidores de LiveKit Cloud que da HappyRobot en el token.
  `connect-src 'self' ${WIDGET} ${HR} ${WIDGET.replace(/^http/, "ws")} wss://*.livekit.cloud https://*.livekit.cloud`,
  "media-src 'self' blob: mediastream:",
].join("; ");
http
  .createServer((req, res) => {
    const name = req.url === "/" ? "index.html" : path.basename(req.url.split("?")[0]);
    const file = path.join(__dirname, name);
    if (!name.endsWith(".html") || !fs.existsSync(file)) {
      res.writeHead(404);
      return res.end("no");
    }
    let html = fs.readFileSync(file, "utf8").replaceAll("__WIDGET__", WIDGET);
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": csp, "Permissions-Policy": "microphone=(self)", "Cache-Control": "no-store" });
    res.end(html);
  })
  .listen(PORT, () => console.log(`Web de ejemplo en http://localhost:${PORT} (widget desde ${WIDGET})`));
