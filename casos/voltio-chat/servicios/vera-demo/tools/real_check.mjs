// Prueba REAL contra HappyRobot (gasta créditos): un mensaje de chat y una llamada corta con un WAV como micro.
// uso: node tools/real_check.mjs URL [wav-para-el-micro]
import { chromium } from "playwright-core";
import fs from "node:fs";
const URL = process.argv[2], WAV = process.argv[3];
fs.mkdirSync("out", { recursive: true });
const args = ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
  "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--enable-gpu", "--use-angle=metal"];
if (WAV) args.push(`--use-file-for-fake-audio-capture=${WAV}%noloop`);
const browser = await chromium.launch({ channel: "chrome", headless: true, args });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("console", m => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
page.on("pageerror", e => errors.push(String(e).slice(0, 300)));
const wait = ms => page.waitForTimeout(ms);
const dbg = () => page.evaluate(() => Object.fromEntries(["r-mode","r-state","r-source","r-text","r-lat","r-seen"].map(i => [i, document.getElementById(i).textContent])));
await page.goto(URL);
await page.waitForFunction(() => document.getElementById("status").textContent.startsWith("Lista"), null, { timeout: 20000 });
const res = {};
if (!process.env.SOLO_VOZ) {
  const t0 = Date.now(); const states = [];
  await page.fill("#chatinput", "Hola, ¿cuánto cuesta el minuto y qué es Voltio Rent?");
  await page.press("#chatinput", "Enter");
  for (let i = 0; i < 100; i++) { states.push(await page.evaluate(() => __hr.live.state)); await wait(250);
    if (i > 12 && states.slice(-8).every(s => s === 0)) break; }
  res.chat = { ms: Date.now() - t0, estados: states.join(""), log: await page.evaluate(() => document.getElementById("chatlog").innerText), status: await page.textContent("#status") };
  await page.screenshot({ path: "out/real_chat.png" });
}
if (!process.env.SOLO_CHAT) {
  await page.click("#m-voz"); await page.click("#call");
  const vis = [], st = [], vol = [];
  for (let i = 0; i < 45 * 10; i++) { const s = await page.evaluate(() => [__hr.live.viseme, __hr.live.state, +document.getElementById("r-vol").value]);
    vis.push(s[0]); st.push(s[1]); vol.push(s[2] > 0.05 ? 1 : 0); await wait(100);
    if (i === 60) await page.screenshot({ path: "out/real_voz.png" }); }
  res.voz = { visemas: vis.join(""), estados: st.join(""), agenteSuena: vol.join(""), dbg: await dbg(),
    log: await page.evaluate(() => document.getElementById("voicelog").innerText), status: await page.textContent("#status") };
  await page.click("#call").catch(() => {}); await wait(1500);
}
res.errores = errors;
console.log(JSON.stringify(res, null, 1));
await browser.close();
