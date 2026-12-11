import { EMOTIONS, S, STATES, V, VISEMES, VISEME_HINT, type CharacterInputs } from "./contract";
import { RiveCharacter } from "./renderer";
import { AlignmentTrack, VisemeSmoother } from "./lipsync";
import { AnalysisMouth, TextGuidedMouth, tuning, type AudioFrame } from "./mouth";
import { textToUnits } from "./syllables";
import { ChatMode } from "./chat";
import { VoiceMode, reportError, friendlyError } from "./voice";
import { loadWav, makeLoopback } from "./loopback";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const character = new RiveCharacter($<HTMLCanvasElement>("vera"));
const smoother = new VisemeSmoother();
const phrase = new AlignmentTrack();          // «Frase de prueba»: tiempos sintéticos, sin audio
const analysis = new AnalysisMouth();
const textMouth = new TextGuidedMouth();

const live: CharacterInputs = { viseme: 0, state: 0, emotion: 0, lookX: -0.65, lookY: 0 };
const forced: { viseme: number | null; state: number | null } = { viseme: null, state: null };
type Mode = "chat" | "voz";
let mode: Mode = "chat";
type LipMode = "auto" | "analisis" | "texto";
let lipMode: LipMode = "auto";
let source = "—";
let testState: number | null = null;      // estado durante las pruebas de audio locales

/* ---------- mirada y emoción (igual que la versión de ElevenLabs) ---------- */
const LOOK: Record<number, [number, number]> = { 0: [-0.65, 0], 1: [0, 0.1], 2: [0.75, -0.7], 3: [-0.1, 0] };
let autoLook = true;
function setState(s: number) {
  if (live.state === s) return;
  live.state = s;
  if (s !== S.hablando) phrase.clear();
  if (s === S.escuchando || s === S.reposo) live.emotion = 0;
  if (autoLook) [live.lookX, live.lookY] = LOOK[s];
}
/** Emoción por palabras clave: tosco, pero basta para que la cara acompañe al texto. */
function emotionFor(text: string, who: "user" | "agent"): number {
  const t = text.toLowerCase();
  if (/(siento|lamento|vaya|tranquil|no te preocupes|entiendo|qué faena|disculpa)/.test(t)) return 2;
  if (who === "user" && /(golpe|accidente|multa|aver[ií]a|no puedo|no funciona|problema|me han cobrado|herid)/.test(t)) return 2;
  if (/(¿en serio|anda|ostras|madre mía|¡uy|increíble)/.test(t)) return 3;
  if (who === "agent" && /(¡|genial|perfecto|claro que|estupendo|encantad|hola)/.test(t)) return 1;
  return 0;
}

function status(text: string, error = false) {
  const el = $("status"); el.textContent = text; el.classList.toggle("error", error);
}

/* ---------- chat ---------- */
const chatlog = $("chatlog");
function bubble(who: "user" | "agent" | "error", text: string) {
  const li = document.createElement("li");
  li.className = who; li.textContent = text;
  chatlog.append(li); chatlog.scrollTop = chatlog.scrollHeight;
  return li;
}
const chat = new ChatMode({
  onState: s => { if (mode === "chat") setState(s); },
  onUserLine: t => { bubble("user", t); live.emotion = emotionFor(t, "user"); },
  onAgentStart: () => {
    const li = bubble("agent", ""); li.classList.add("streaming");
    return (text, done) => {
      li.textContent = text; li.classList.toggle("streaming", !done);
      chatlog.scrollTop = chatlog.scrollHeight;
      const e = emotionFor(text, "agent"); if (e || done) live.emotion = e;
    };
  },
  onError: t => { bubble("error", t); status(t, true); },
  onStatus: t => { status(t); $("chatend").hidden = !chat.connected; },
});
const chatInput = $<HTMLInputElement>("chatinput");
chatInput.oninput = () => chat.typing(chatInput.value.trim().length > 0);
$<HTMLFormElement>("chatform").onsubmit = e => {
  e.preventDefault();
  const t = chatInput.value.trim();
  if (!t || chat.busy) return;
  chatInput.value = "";
  chat.send(t);
};
$("chatend").onclick = () => chat.end();

/* ---------- voz ---------- */
const recent: { text: string; at: number }[] = [];
function voiceLine(who: "user" | "agent", text: string) {
  // LiveKit y el SSE pueden traer la misma frase: se pinta una vez.
  const key = who + ":" + text.toLowerCase().replace(/\W+/g, " ").trim();
  const now = performance.now();
  while (recent.length && now - recent[0].at > 15000) recent.shift();
  if (recent.some(r => r.text === key)) return;
  recent.push({ text: key, at: now });
  const li = document.createElement("li");
  li.className = who; li.textContent = text;
  const log = $("voicelog"); log.prepend(li);
  while (log.children.length > 6) log.lastChild!.remove();
  live.emotion = emotionFor(text, who);
}
const voice = new VoiceMode({
  onStatus: t => status(t),
  onLine: (who, text) => voiceLine(who, text),
  onAgentText: (text, src) => textMouth.feed(text, src),
  onConnectedChange: on => {
    const b = $<HTMLButtonElement>("call");
    b.textContent = on ? "Colgar" : "Llamar a Vera"; b.classList.toggle("on", on);
    $("mute").hidden = !on; $("mute").textContent = "Silenciar micro";
    if (!on) { textMouth.reset(); smoother.reset(); setState(S.reposo); }
  },
});
$<HTMLButtonElement>("call").onclick = async () => {
  const b = $<HTMLButtonElement>("call");
  b.disabled = true;
  try {
    if (voice.connected) await voice.stop(); else await voice.start();
  } catch (e) {
    reportError(voice.phase, e);
    await voice.stop().catch(() => {});
    status("No se pudo llamar: " + friendlyError(e), true);
  }
  b.disabled = false;
};
$("mute").onclick = async () => {
  await voice.toggleMute();
  $("mute").textContent = voice.isMuted ? "Activar micro" : "Silenciar micro";
};

/* ---------- cambio de modo ---------- */
async function setMode(m: Mode) {
  if (m === mode) return;
  if (mode === "voz" && voice.connected) await voice.stop();      // al salir de voz se cuelga
  mode = m;
  for (const [id, mm] of [["m-chat", "chat"], ["m-voz", "voz"]] as const) {
    $(id).classList.toggle("sel", mm === m); $(id).setAttribute("aria-selected", String(mm === m));
  }
  $("p-chat").hidden = m !== "chat"; $("p-voz").hidden = m !== "voz";
  smoother.reset(); setState(S.reposo);
  status(m === "chat" ? (chat.connected ? "Chat conectado." : "Escribe para empezar.") : "Pulsa «Llamar a Vera» para hablar.");
}
$("m-chat").onclick = () => setMode("chat");
$("m-voz").onclick = () => setMode("voz");

/* ---------- bucle por fotograma ---------- */
type TraceRow = [number, number, boolean, number, string, number, number, number];   // t, nivel, silencio, objetivo, fuente, visema, estado, envolvente
let trace: TraceRow[] | null = null;
let traceT0 = 0;
let frames = 0, fpsT = performance.now();

function tick(now: number) {
  let target: number = V.X;
  source = "—";
  let level = 0;

  // Voz (o prueba local de audio): fotograma del agente → (b) texto si hay, si no (a) análisis.
  const f: AudioFrame | null = mode === "voz" || testState !== null ? voice.frame(now) : null;
  if (f) {
    level = f.level;
    const vt = textMouth.viseme(now, f);                     // se llama siempre: sigue turnos y sílabas
    if (vt !== null && lipMode !== "analisis") { target = vt; source = "texto + ritmo del audio"; }
    else if (lipMode !== "texto") { target = analysis.viseme(now, f); source = "análisis de audio"; }
    if (voice.connected) setState(voice.state);
    else if (testState !== null) setState(f.silent ? S.escuchando : S.hablando);
  }
  // «Frase de prueba» (sin audio) manda si está sonando.
  const vp = phrase.at(now);
  if (vp !== null) { target = vp; source = "frase de prueba (sin audio)"; }
  if (mode === "chat" && vp === null) { target = V.X; source = "chat: boca en reposo"; }

  live.viseme = smoother.push(target, now);
  const out: CharacterInputs = { ...live, viseme: forced.viseme ?? live.viseme, state: forced.state ?? live.state };
  character.set(out);
  if (trace) trace.push([Math.round(now - traceT0), +level.toFixed(3), f?.silent ?? true, target, source, out.viseme, out.state, +(f?.env ?? 0).toFixed(3)]);

  // panel
  $("r-mode").textContent = mode + (voice.connected ? " · en llamada" : "") + (testState !== null ? " · prueba local" : "");
  $("r-viseme").textContent = `${out.viseme} ${VISEMES[out.viseme]} · ${VISEME_HINT[out.viseme]}`;
  $("r-state").textContent = `${out.state} ${STATES[out.state]}`;
  $("r-source").textContent = forced.viseme !== null ? "forzado" : source;
  ($("r-vol") as HTMLMeterElement).value = level;
  ($("r-mic") as HTMLMeterElement).value = voice.micLevel;
  frames++;
  if (now - fpsT > 1000) { $("r-fps").textContent = String(Math.round(frames * 1000 / (now - fpsT))); frames = 0; fpsT = now; panelSlow(); }
  requestAnimationFrame(tick);
}
const median = (a: number[]) => a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : NaN;
const ms = (x: number) => Number.isNaN(x) ? "—" : `${Math.round(x)} ms`;

function panelSlow() {
  const p = textMouth.position, st = textMouth.stats;
  const last = st.arrivals.slice(-3).map(a => `${a.source}: ${a.lagMs === null ? "antes, esperando" : (a.lagMs >= 0 ? "+" : "") + Math.round(a.lagMs) + " ms"}${a.used ? "" : " (no usado)"}`);
  $("r-text").textContent = (p.total ? `sílaba ${Math.max(0, p.idx + 1)}/${p.total} «${p.unit}» · ` : "sin texto · ") +
    `turnos ${st.turns}, arranques ${st.onsets}, resinc. ${st.resyncs}` + (last.length ? "\n" + last.join("\n") : "");
  $("r-lat").textContent = `voz fin usuario→agente ${ms(median(voice.seen.responseMs))} (${voice.seen.responseMs.length}) · ` +
    `chat envío→1.er trozo ${ms(median(chat.seen.firstChunkMs))} (${chat.seen.firstChunkMs.length})`;
  const s = voice.seen;
  $("r-seen").textContent = `LiveKit transcripción ${s.transcriptionEvents} · text streams ${s.textStreams} · SSE ${s.sseMessages} msj (${s.sseStatus})` +
    (Object.keys(s.sseRoles).length ? ` roles ${JSON.stringify(s.sseRoles)}` : "") +
    (Object.keys(s.dataTopics).length ? ` · datos ${JSON.stringify(s.dataTopics)}` : "") +
    (chat.seen.chunks ? ` · chat trozos ${chat.seen.chunks} (${chat.seen.chunkKind})` : "") +
    (voice.runId ? ` · run ${voice.runId}` : "");
}

/* ---------- panel de depuración ---------- */
const debug = $<HTMLDetailsElement>("debug");
const syncDebug = () => $("main").classList.toggle("debug-closed", !debug.open);
debug.ontoggle = syncDebug;
if (matchMedia("(max-width: 820px)").matches) debug.open = false;
// El panel de depuración solo aparece con ?debug en la URL (p. ej. https://…/?debug), para poder compartir la web limpia.
const showDebug = new URLSearchParams(location.search).has("debug");
debug.hidden = !showDebug;
$("main").classList.toggle("no-debug", !showDebug);
syncDebug();

function group(id: string, labels: string[], onPick: (i: number | null) => void, withAuto = true, initial: number | null = null) {
  const el = $(id), btns: HTMLButtonElement[] = [];
  const mark = (i: number | null) => btns.forEach(b => b.classList.toggle("sel", b.dataset.i === String(i)));
  const mk = (label: string, i: number | null) => {
    const b = document.createElement("button");
    b.textContent = label; b.dataset.i = String(i);
    b.onclick = () => { mark(i); onPick(i); };
    el.append(b); btns.push(b);
  };
  if (withAuto) mk("auto", null);
  labels.forEach((l, i) => mk(l, i));
  mark(initial);
}
group("f-lip", ["auto (texto si hay)", "solo análisis", "solo texto"], i => (lipMode = (["auto", "analisis", "texto"] as const)[i ?? 0]), false, 0);
group("f-viseme", VISEMES.map((v, i) => `${i} ${v}`), i => (forced.viseme = i));
group("f-state", STATES.map((s, i) => `${i} ${s}`), i => { forced.state = i; if (autoLook) [live.lookX, live.lookY] = LOOK[i ?? live.state]; });
group("f-emotion", EMOTIONS.map((s, i) => `${i} ${s}`), i => (live.emotion = i ?? 0), false, 0);
const manualLook = () => { autoLook = false; $<HTMLInputElement>("f-autolook").checked = false; };
$<HTMLInputElement>("f-lookx").oninput = e => { manualLook(); live.lookX = +(e.target as HTMLInputElement).value; };
$<HTMLInputElement>("f-looky").oninput = e => { manualLook(); live.lookY = +(e.target as HTMLInputElement).value; };
$<HTMLInputElement>("f-autolook").onchange = e => { autoLook = (e.target as HTMLInputElement).checked; if (autoLook) { const s = live.state; live.state = -1; setState(s); } };

/* ---------- pruebas sin red ---------- */
const PHRASE = "Hola, soy Vera. Puedes aparcar en cualquier calle de la zona azul.";
// Lo que dice frase-prueba.wav (voz «Mónica» de macOS, generada en local con `say`).
const WAV_TEXT = "Hola, soy Vera, la asistente de Voltio. Puedes aparcar el coche en cualquier calle de la zona azul, sin pagar nada.";

// Frase sin audio: recorre la boca con tiempos sintéticos (comprueba formas y transiciones).
$("t-phrase").onclick = () => {
  const chars = [...PHRASE], st: number[] = [], du: number[] = [];
  let t = 0;
  for (const c of chars) { const d = /[.,]/.test(c) ? 260 : c === " " ? 40 : 72; st.push(t); du.push(d); t += d; }
  setState(S.hablando); live.emotion = 1;
  phrase.add({ chars, char_start_times_ms: st, char_durations_ms: du }, performance.now());
  setTimeout(() => { if (!voice.connected && testState === null) setState(S.reposo); }, t + 300);
  $("t-out").textContent = `«${PHRASE}» (${(t / 1000).toFixed(1)} s, sin audio)`;
};

interface AudioTestOpts { withElement?: boolean; text?: boolean; textLagMs?: number; lip?: LipMode; trimDb?: number }
/**
 * WAV local → WebRTC dentro de la página → pista remota → mismo camino que la voz del agente.
 * textLagMs: cuándo llega el texto respecto al inicio del audio (negativo = antes).
 */
async function audioTest(o: AudioTestOpts = {}) {
  const { withElement = true, text = true, textLagMs = -300, lip = "auto", trimDb = 0 } = o;
  if (voice.connected) throw new Error("Cuelga antes de probar en local");
  const prevLip: LipMode = lipMode; lipMode = lip;
  const lb = await makeLoopback();
  const ctx = new AudioContext(); await ctx.resume();
  voice.attachTestTrack(ctx, lb.remote, withElement, trimDb);
  // Que se oiga como en una llamada: la pista remota en un <audio> normal (LiveKit hace lo mismo).
  const audible = new Audio(); audible.srcObject = new MediaStream([lb.remote]); audible.play().catch(() => {});
  textMouth.reset(); smoother.reset();
  const st0 = { ...textMouth.stats };
  const buf = await loadWav(lb.srcCtx, "/frase-prueba.wav");
  await new Promise(r => setTimeout(r, 400));                 // que la conexión y la puerta de silencio se asienten
  const src = lb.srcCtx.createBufferSource(); src.buffer = buf; src.connect(lb.input);
  const lead = 0.25;
  src.start(lb.srcCtx.currentTime + lead);
  const t0 = performance.now() + lead * 1000;
  testState = S.escuchando; trace = []; traceT0 = t0;
  if (text) setTimeout(() => textMouth.feed(WAV_TEXT, "prueba local"), Math.max(0, lead * 1000 + textLagMs));
  await new Promise(r => setTimeout(r, buf.duration * 1000 + lead * 1000 + 1500));
  const rows = trace; trace = null; testState = null;
  voice.agent?.close(); voice.agent = null; audible.srcObject = null;
  lb.close(); await ctx.close(); lipMode = prevLip;
  setState(S.reposo);

  // Referencia: primera muestra con voz en el WAV.
  const data = buf.getChannelData(0); let first = 0;
  while (first < data.length && Math.abs(data[first]) < 0.02) first++;
  const wavOnMs = first / buf.sampleRate * 1000;
  const firstSound = rows.find(r => r[0] >= 0 && !r[2]);
  const sound = rows.filter(r => !r[2] && r[0] >= 0), quiet = rows.filter(r => r[2] && r[0] > 0 && r[0] < buf.duration * 1000);
  const bySrc: Record<string, number> = {}, hist: Record<string, number> = {};
  for (const r of rows) { bySrc[r[4]] = (bySrc[r[4]] ?? 0) + 1; if (!r[2]) hist[VISEMES[r[5]]] = (hist[VISEMES[r[5]]] ?? 0) + 1; }
  const st = textMouth.stats;
  return {
    withElement, text, textLagMs, lip, trimDb,
    maxLevel: +Math.max(0, ...rows.map(r => r[1])).toFixed(3),
    audioDelayMs: firstSound ? Math.round(firstSound[0] - wavOnMs) : null,      // WAV → WebRTC → analizador
    soundFrames: sound.length, quietFrames: quiet.length,
    openWhileSound: sound.length ? +(sound.filter(r => r[5] !== V.X).length / sound.length).toFixed(2) : 0,
    shutWhileQuiet: quiet.length ? +(quiet.filter(r => r[5] === V.X).length / quiet.length).toFixed(2) : 0,
    syllablesInText: textToUnits(WAV_TEXT).length,
    onsets: st.onsets - st0.onsets, unitsUsed: st.unitsUsed - st0.unitsUsed, leftover: st.leftover - st0.leftover,
    exhausted: st.exhausted - st0.exhausted, resyncs: st.resyncs - st0.resyncs,
    arrivals: st.arrivals.slice(-1).map(a => ({ source: a.source, lagMs: a.lagMs === null ? null : Math.round(a.lagMs), used: a.used })),
    framesBySource: bySrc, visemesWhileSound: hist, rows,
  };
}

/** Latencia de la vía (a) con ráfagas sintéticas por el mismo camino WebRTC. Incluye el búfer de WebRTC. */
async function burstTest(n = 14) {
  if (voice.connected) throw new Error("Cuelga antes de probar en local");
  const lb = await makeLoopback();
  const ctx = new AudioContext(); await ctx.resume();
  voice.attachTestTrack(ctx, lb.remote, true);
  const g = lb.srcCtx.createGain(); g.gain.value = 0; g.connect(lb.input);
  for (const fq of [260, 800, 1150]) { const osc = lb.srcCtx.createOscillator(); osc.frequency.value = fq; osc.connect(g); osc.start(); }
  testState = S.escuchando; textMouth.reset(); smoother.reset();
  const edge = (wantOpen: boolean, perf0: number) => new Promise<number>(resolve => {
    const poll = () => {
      const now = performance.now();
      if ((live.viseme !== V.X) === wantOpen && now >= perf0) return resolve(now - perf0);
      if (now - perf0 > 1000) return resolve(NaN);
      requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
  });
  const open: number[] = [], close: number[] = [];
  await new Promise(r => setTimeout(r, 500));
  for (let i = 0; i < n + 2; i++) {
    await new Promise(r => setTimeout(r, 450 + Math.random() * 200));
    while (live.viseme !== V.X) await new Promise(r => setTimeout(r, 30));
    const t0 = lb.srcCtx.currentTime + 0.05;
    g.gain.setValueAtTime(0.3, t0); g.gain.setValueAtTime(0, t0 + 0.3);
    const perf0 = performance.now() + 50;
    const o = await edge(true, perf0), c = await edge(false, perf0 + 300);
    if (i >= 2) { open.push(o); close.push(c); }
  }
  testState = null; voice.agent?.close(); voice.agent = null; lb.close(); await ctx.close(); setState(S.reposo);
  const stat = (a: number[]) => { const k = a.filter(x => !Number.isNaN(x)).sort((x, y) => x - y);
    return k.length ? { mediana: Math.round(k[k.length >> 1]), min: Math.round(k[0]), max: Math.round(k[k.length - 1]), n: k.length, de: a.length } : null; };
  return { abrir: stat(open), cerrar: stat(close) };
}

function summary(r: Awaited<ReturnType<typeof audioTest>>) {
  const { rows: _rows, ...rest } = r;
  return JSON.stringify(rest, null, 1);
}
$("t-audio").onclick = async () => {
  const out = $("t-out"); out.textContent = "Probando (unos 20 s)…";
  try {
    const a = await audioTest({ text: false, lip: "analisis" });
    const b = await audioTest({ text: true, lip: "auto", textLagMs: -300 });
    out.textContent = "(a) solo análisis\n" + summary(a) + "\n\n(b) texto + ritmo\n" + summary(b);
  } catch (e) { out.textContent = String(e); }
};
$("t-bursts").onclick = async () => {
  const out = $("t-out"); out.textContent = "Midiendo (unos 15 s)…";
  try { out.textContent = "Ráfagas por WebRTC local, hasta el cambio de visema\n" + JSON.stringify(await burstTest(), null, 1); }
  catch (e) { out.textContent = String(e); }
};

/* ---------- arranque ---------- */
character.ready.then(async () => {
  requestAnimationFrame(tick);
  try {
    const cfg = await (await fetch("/api/config")).json() as { chat: boolean; voice: boolean; problems: string[] };
    status(cfg.chat || cfg.voice ? "Lista. Escribe para empezar." :
      "Lista, pero el servidor no tiene HappyRobot configurado: " + cfg.problems.join("; ") + ".", !(cfg.chat || cfg.voice));
  } catch {
    status("Lista. (No se encuentra el servidor de tokens: chat y voz no funcionarán.)", true);
  }
}).catch(e => status(String(e.message ?? e), true));

(window as unknown as Record<string, unknown>).__hr = { live, forced, chat, voice, textMouth, tuning, setState, setMode, audioTest, burstTest, get mode() { return mode; } };
