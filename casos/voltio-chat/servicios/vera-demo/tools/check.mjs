// Comprobación sin red en Chrome real sin ventana (el panel del navegador integrado frena la animación).
// uso: node tools/check.mjs [URL]   (por defecto http://localhost:8787/, con `npm start` en marcha y SIN variables)
// No llama a HappyRobot: comprueba carga, Vera, «Frase de prueba», errores legibles, cambio Chat/Voz,
// estados del chat con respuestas simuladas y el lip sync (a) y (b) con un WAV local por WebRTC dentro de la página.
import { chromium } from "playwright-core";
import fs from "node:fs";

const URL = process.argv[2] || "http://localhost:8787/";
const OUT = "out";
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: [
  "--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
  "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--enable-gpu", "--use-angle=metal" ] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const errors = [], netErrors = [];
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", e => errors.push(String(e)));
page.on("response", r => { if (r.status() >= 400) netErrors.push(`${r.status()} ${r.url()}`); });
const res = {};
const wait = ms => page.waitForTimeout(ms);
const state = () => page.evaluate(() => __hr.live.state);

await page.goto(URL);
await page.waitForFunction(() => document.getElementById("status").textContent.startsWith("Lista"), null, { timeout: 15000 });
await wait(800);
res.statusAlCargar = await page.textContent("#status");
await page.screenshot({ path: `${OUT}/01_carga.png` });
res.fps = await page.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now();
  const f = t => { n++; t - t0 < 2000 ? requestAnimationFrame(f) : r(Math.round(n * 1000 / (t - t0))); }; requestAnimationFrame(f); }));
// ¿Vera se pinta? Píxeles no uniformes en el canvas.
res.canvasPintado = await page.evaluate(async () => {
  const c = document.getElementById("vera"); const b = await new Promise(r => c.toBlob(r));
  return b ? b.size : 0;
});

// 1) Frase de prueba: la boca se mueve sin red
await page.click("#t-phrase");
const vis = new Set();
for (let i = 0; i < 40; i++) { vis.add(await page.evaluate(() => __hr.live.viseme)); await wait(80); if (i === 12) await page.locator("#vera").screenshot({ path: `${OUT}/02_frase_boca.png` }); }
res.frasePrueba = { visemasVistos: [...vis].sort(), estado: await state() };
await wait(3500);

// 2) Chat: escuchando al escribir, error legible al enviar sin token
await page.fill("#chatinput", "");
await page.type("#chatinput", "Hola, ¿dónde puedo aparcar?", { delay: 20 });
res.chatEscribiendo = await state();
await page.press("#chatinput", "Enter");
await page.waitForSelector("#chatlog li.error", { timeout: 5000 });
res.chatError = await page.textContent("#chatlog li.error");
res.chatEstadoTrasError = await state();
await page.screenshot({ path: `${OUT}/03_chat_error.png` });

// 2b) Chat con respuesta simulada (sin red): pensando → hablando → reposo, burbuja en streaming
res.chatSimulado = await page.evaluate(async () => {
  const c = __hr.chat, out = [];
  const st = () => __hr.live.state;
  __hr.setState(2); out.push(["enviado", st()]);
  c.responseStart(); out.push(["response-start", st()]);
  c.responseChunk("¡Hola! Puedes aparcar"); out.push(["trozo 1", st(), __hr.live.viseme]);
  await new Promise(r => setTimeout(r, 300));
  c.responseChunk(" en cualquier calle de la zona azul."); out.push(["trozo 2", st(), __hr.live.viseme]);
  await new Promise(r => setTimeout(r, 300));
  c.responseEnd("¡Hola! Puedes aparcar en cualquier calle de la zona azul."); out.push(["response-end", st()]);
  await new Promise(r => setTimeout(r, 900)); out.push(["+900 ms", st()]);
  return { pasos: out, burbuja: [...document.querySelectorAll("#chatlog li.agent")].pop()?.textContent, tipoTrozo: c.seen.chunkKind, emocion: __hr.live.emotion };
});
await page.screenshot({ path: `${OUT}/04_chat_simulado.png` });

// 3) Cambio a Voz y error legible al llamar sin token
await page.click("#m-voz");
await wait(300);
res.vozVisible = await page.evaluate(() => !document.getElementById("p-voz").hidden && document.getElementById("p-chat").hidden);
await page.click("#call");
await page.waitForFunction(() => document.getElementById("status").classList.contains("error"), null, { timeout: 8000 });
res.vozError = await page.textContent("#status");
res.vozBoton = await page.textContent("#call");
await page.screenshot({ path: `${OUT}/05_voz_error.png` });
await page.click("#m-chat"); await wait(300);
res.vueltaAChat = await page.evaluate(() => !document.getElementById("p-chat").hidden && __hr.mode === "chat");
await page.click("#m-voz"); await wait(300);

// 4) Lip sync con WAV local por WebRTC en la página (pista remota, como LiveKit)
const strip = r => { const { rows, ...rest } = r; return rest; };
const audio = {};
audio.sinElementoAudio = await page.evaluate(() => __hr.audioTest({ withElement: false, text: false, lip: "analisis" }));
audio.a_analisis = await page.evaluate(() => __hr.audioTest({ text: false, lip: "analisis" }));
audio.b_textoAntes = await page.evaluate(() => __hr.audioTest({ text: true, textLagMs: -300 }));
await page.locator("#vera").screenshot({ path: `${OUT}/06_tras_audio.png` });
audio.b_textoA200ms = await page.evaluate(() => __hr.audioTest({ text: true, textLagMs: 200 }));
audio.b_textoTarde = await page.evaluate(() => __hr.audioTest({ text: true, textLagMs: 1500 }));
res.audio = Object.fromEntries(Object.entries(audio).map(([k, v]) => [k, strip(v)]));
fs.writeFileSync(`${OUT}/audio_trazas.json`, JSON.stringify(audio));
res.rafagas = await page.evaluate(() => __hr.burstTest(12));

// Gráfica de las trazas (nivel y visema) para mirarla
const chart = await browser.newPage({ viewport: { width: 1400, height: 760 }, deviceScaleFactor: 1 });
await chart.setContent(`<canvas id=c width=1400 height=760></canvas>`);
await chart.evaluate(sets => {
  const c = document.getElementById("c").getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, 1400, 760);
  const names = Object.keys(sets), H = 760 / names.length, T = 8000, X = t => 60 + t / T * 1320;
  names.forEach((n, k) => {
    const y0 = k * H, rows = sets[n].rows;
    c.fillStyle = "#10223a"; c.font = "13px sans-serif"; c.fillText(n, 8, y0 + 16);
    c.strokeStyle = "#ccc"; c.beginPath(); c.moveTo(60, y0 + H - 10); c.lineTo(1380, y0 + H - 10); c.stroke();
    for (let s = 0; s <= 8; s++) { c.fillStyle = "#999"; c.fillText(s + "s", X(s * 1000) - 6, y0 + H - 0); }
    c.strokeStyle = "#399ce9"; c.beginPath();
    rows.forEach((r, i) => { const x = X(r[0]), y = y0 + H - 10 - r[1] * (H - 30); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
    const COL = ["#eee", "#e53935", "#8e24aa", "#43a047", "#fb8c00", "#1e88e5", "#00acc1", "#6d4c41", "#fdd835"];
    rows.forEach(r => { if (r[0] < 0) return; c.fillStyle = COL[r[5]]; c.fillRect(X(r[0]), y0 + 22, 3, 14); });
    rows.forEach(r => { if (r[0] < 0) return; c.fillStyle = r[4].startsWith("texto") ? "#1f2841" : r[4].startsWith("análisis") ? "#9bb" : "#fff"; c.fillRect(X(r[0]), y0 + 38, 3, 4); });
  });
}, audio);
await chart.screenshot({ path: `${OUT}/07_trazas_lipsync.png` });

res.errorsConsola = errors.filter(e => !/Failed to load resource/.test(e));
res.respuestas4xx5xx = netErrors;
fs.writeFileSync(`${OUT}/check.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
await browser.close();
