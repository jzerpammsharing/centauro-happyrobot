// Lip sync para la voz de HappyRobot. HappyRobot no da visemas ni alineación: se saca todo del lado del navegador.
//
//   (a) AnalysisMouth: espectro de la pista de audio del agente → visema (heurística de formantes de lipsync.ts).
//   (b) TextGuidedMouth: si llega el texto de lo que dice el agente, el texto decide la FORMA (sílaba a sílaba)
//       y la energía del audio el RITMO (cada arranque de energía avanza una sílaba; silencio → X).
//
// Las dos cumplen MouthSource: dan un visema o null («no sé»), y quien las usa decide el orden.
import { V } from "./contract";
import { Gate, analyserSpectrum, adaptiveClassifier } from "./lipsync";
import { textToUnits, type MouthUnit } from "./syllables";

export interface AudioFrame {
  /** Nivel 0–1 (escala dB del analizador, ≈ −100…−30 dB). */
  level: number;
  /** Silencio según la puerta relativa al pico reciente. */
  silent: boolean;
  /** Visema por análisis (vía a). */
  viseme: number;
  /**
   * Envolvente para el ritmo: RMS en el tiempo, en dB, a 0–1 ((dBFS + 70) / 60). No satura como la escala del
   * analizador (que se queda en 1 con voz fuerte y se come los valles entre sílabas).
   */
  env: number;
}

export interface MouthSource {
  readonly name: string;
  /** Visema para este fotograma, o null si esta fuente no tiene nada que decir. */
  viseme(now: number, frame: AudioFrame): number | null;
}

/* ---------------------------------------------------------------- medidor de una pista ---------- */

/**
 * Analizador propio sobre una MediaStreamTrack (remota de LiveKit o local del micro).
 *
 * Problema conocido de Chrome: el audio remoto de WebRTC no fluye por WebAudio (createMediaStreamSource da
 * silencio) si la pista no está también enganchada a un elemento <audio>/<video> que se reproduzca. El SDK de
 * HappyRobot ya hace track.attach(), pero no depende de eso: aquí se cuelga un <audio> propio, silenciado, con
 * la misma pista. `withElement: false` existe solo para comprobar el problema en las pruebas.
 */
export class TrackMeter {
  readonly analyser: AnalyserNode;
  private readonly src: MediaStreamAudioSourceNode;
  private readonly sink: GainNode;
  private readonly el: HTMLAudioElement | null = null;
  private readonly buf: Uint8Array<ArrayBuffer>;
  private readonly td: Float32Array<ArrayBuffer>;
  private readonly trim: GainNode;
  private readonly gate = new Gate();
  private readonly classify = adaptiveClassifier();
  private env = 0;
  last: AudioFrame = { level: 0, silent: true, viseme: V.X, env: 0 };

  /** trimDb: ganancia antes del analizador (la heurística de formantes depende del nivel absoluto). */
  constructor(readonly ctx: AudioContext, readonly track: MediaStreamTrack, opts: { withElement?: boolean; trimDb?: number } = {}) {
    const stream = new MediaStream([track]);
    if (opts.withElement !== false) {
      const el = document.createElement("audio");
      el.muted = true; el.autoplay = true; el.srcObject = stream;
      el.play().catch(() => { /* muted + autoplay: no debería fallar; si falla, lo dirá el nivel */ });
      this.el = el;
    }
    this.src = ctx.createMediaStreamSource(stream);
    const an = ctx.createAnalyser();
    // ~21 ms a 48 kHz (32 ms a 16 kHz en la versión de ElevenLabs): ventana corta para que la boca cierre a tiempo.
    an.fftSize = ctx.sampleRate > 24000 ? 1024 : 512;
    an.smoothingTimeConstant = 0.3;
    this.sink = ctx.createGain(); this.sink.gain.value = 0;      // rama muda: algunos navegadores no procesan un analizador suelto
    this.trim = ctx.createGain(); this.trim.gain.value = 10 ** ((opts.trimDb ?? 0) / 20);
    this.src.connect(this.trim); this.trim.connect(an); an.connect(this.sink); this.sink.connect(ctx.destination);
    this.analyser = an;
    this.buf = new Uint8Array(an.frequencyBinCount);
    this.td = new Float32Array(an.fftSize);
  }

  read(): AudioFrame {
    this.analyser.getByteFrequencyData(this.buf);
    const c = this.classify(analyserSpectrum(this.buf, this.ctx.sampleRate));
    const silent = this.gate.silent(c.level) || c.viseme === V.X;
    this.analyser.getFloatTimeDomainData(this.td);
    let e = 0; for (let i = 0; i < this.td.length; i++) e += this.td[i] * this.td[i];
    const db = 10 * Math.log10(e / this.td.length + 1e-12);
    const env = Math.min(1, Math.max(0, (db + 70) / 60));
    this.env = env > this.env ? env : this.env * 0.4 + env * 0.6;      // sube al instante, baja algo suavizada
    this.last = { level: c.level, silent, viseme: silent ? V.X : c.viseme, env: this.env };
    return this.last;
  }

  close() {
    try { this.src.disconnect(); this.trim.disconnect(); this.analyser.disconnect(); this.sink.disconnect(); } catch { /* ya desconectado */ }
    if (this.el) { this.el.srcObject = null; }
  }
}

/* ---------------------------------------------------------------- (a) análisis ---------- */

export class AnalysisMouth implements MouthSource {
  readonly name = "análisis de audio";
  viseme(_now: number, f: AudioFrame) { return f.viseme; }
}

/* ---------------------------------------------------------------- (b) guiado por texto ---------- */

export interface TextArrival {
  source: string;
  /** ms desde el inicio del turno del agente (negativo: llegó antes de que sonara). null si no hubo turno. */
  lagMs: number | null;
  used: boolean;
  chars: number;
  /** performance.now() de llegada. */
  at: number;
}

/**
 * Detección de arranques de sílaba sobre la envolvente: tras un valle, una subida de RISE marca una sílaba nueva.
 * Valores pensados para la escala del analizador (0,07 ≈ 5 dB); ajustados con voz sintética local, no con HappyRobot.
 */
/** Ajustables en caliente desde la consola (`__hr.tuning`) para afinar con la primera llamada real. */
export const tuning = { RISE: 0.05, DIP: 0.025, MIN_GAP_MS: 85, MAX_SYL_MS: 220, ONSET_SHOW_MS: 55 };
const TURN_GAP_MS = 700;      // silencio que separa turnos del agente
const LATE_MS = 500;          // texto que llega más tarde que esto tras empezar el turno no se usa en ese turno
const PENDING_MAX_MS = 8000;  // texto que llega antes de que suene caduca a los 8 s

export class TextGuidedMouth implements MouthSource {
  readonly name = "guiado por texto";
  private units: MouthUnit[] = [];
  private idx = -1;
  private unitStart = 0;
  private lastOnset = -1e9;
  private falling = true;
  private valley = 1;
  private peak = 0;
  private wasSilent = true;
  private silentSince = 0;

  private turnActive = false;
  private turnStart = -1e9;
  private turnEnd = -1e9;
  private turnHadText = false;
  private turnRejected = false;
  private turnOnsets = 0;
  private textSource = "";
  private pendingSince = 0;

  /** Estadística para el panel de depuración. */
  readonly stats = { turns: 0, onsets: 0, unitsUsed: 0, leftover: 0, exhausted: 0, resyncs: 0, arrivals: [] as TextArrival[] };
  enabled = true;

  /** Llega texto de lo que dice (o va a decir) el agente. */
  feed(text: string, source: string, now = performance.now()) {
    const chars = text.trim().length;
    if (!chars) return;
    const arrival: TextArrival = { source, lagMs: null, used: false, chars, at: now };
    this.stats.arrivals.push(arrival);
    if (this.stats.arrivals.length > 40) this.stats.arrivals.shift();

    // Si dos fuentes traen el mismo texto (LiveKit y SSE), vale la primera que llegó para este turno.
    if (this.textSource && this.textSource !== source) {
      arrival.lagMs = this.turnActive ? now - this.turnStart : null;
      return;
    }
    if (this.turnActive) {
      arrival.lagMs = now - this.turnStart;
      if (this.turnRejected || (!this.turnHadText && arrival.lagMs > LATE_MS)) { this.turnRejected = true; return; }
    } else if (now - this.turnEnd < 3000 && this.turnStart > 0 && !this.turnHadText) {
      // El agente acaba de callar y este turno no tuvo texto: casi seguro es el texto del turno que ya sonó.
      arrival.lagMs = now - this.turnStart;
      return;
    } else {
      if (!this.units.length || this.idx >= this.units.length - 1) this.pendingSince = now;
    }
    arrival.used = true;
    this.textSource = source;
    const before = this.units.length;
    this.units.push(...textToUnits(text));
    if (this.turnActive) {
      // Texto a tiempo pero con el turno ya empezado: saltar las sílabas que ya han sonado.
      if (!this.turnHadText) this.idx = Math.min(this.units.length - 1, this.turnOnsets - 1);
      else if (this.idx >= before) this.idx = before - 1;               // se había agotado: seguir por lo nuevo
      this.turnHadText = true;
    }
  }

  reset() {
    this.turnStart = this.turnEnd = -1e9; this.wasSilent = true; this.falling = true; this.valley = 1; this.peak = 0;
    this.units = []; this.idx = -1; this.turnActive = false; this.textSource = ""; this.turnHadText = false; this.turnRejected = false;
  }

  /** Hay texto por delante para lo que está sonando. */
  get hasText() { return this.enabled && this.units.length > 0 && this.idx < this.units.length; }
  get position() { return { idx: this.idx, total: this.units.length, unit: this.units[this.idx]?.text ?? "" }; }

  viseme(now: number, f: AudioFrame): number | null {
    this.track(now, f);
    if (!this.enabled || !this.units.length || this.idx < 0) return null;
    if (f.silent) return V.X;
    if (this.idx >= this.units.length) return null;                     // se acabó el texto y sigue sonando: que decida (a)
    const u = this.units[this.idx];
    return u.onset !== null && now - this.unitStart < tuning.ONSET_SHOW_MS ? u.onset : u.vowel;
  }

  /** Turnos, arranques de sílaba y resincronización. Se llama en cada fotograma aunque no haya texto. */
  private track(now: number, f: AudioFrame) {
    // turnos del agente
    if (f.silent) {
      if (!this.wasSilent) this.silentSince = now;
      if (this.turnActive && now - this.silentSince >= TURN_GAP_MS) this.endTurn(this.silentSince);
    } else if (!this.turnActive) {
      this.turnActive = true; this.turnStart = now; this.stats.turns++;
      this.turnRejected = false; this.turnOnsets = 0;
      if (this.units.length && now - this.pendingSince > PENDING_MAX_MS) { this.units = []; this.idx = -1; }
      this.turnHadText = this.units.length > 0;
      for (const a of this.stats.arrivals) if (a.lagMs === null && a.used) a.lagMs = a.at - now;
    }

    // resincronización: tras una pausa real, si la puntuación está a 3 sílabas o menos, saltar a ella
    if (f.silent && this.wasSilent && now - this.silentSince > 200 && this.idx >= 0 && this.idx < this.units.length) {
      for (let k = this.idx; k < Math.min(this.units.length, this.idx + 4); k++) {
        if (this.units[k].pauseAfter) { if (k > this.idx) this.stats.resyncs++; this.idx = k; break; }
      }
    }

    // arranques de sílaba
    const gap = now - this.lastOnset;
    let onset = false;
    if (!f.silent && this.wasSilent) onset = gap > tuning.MIN_GAP_MS / 2;
    else if (!f.silent) {
      if (this.falling) {
        this.valley = Math.min(this.valley, f.env);
        if (f.env - this.valley > tuning.RISE && gap > tuning.MIN_GAP_MS) onset = true;
      } else {
        this.peak = Math.max(this.peak, f.env);
        if (this.peak - f.env > tuning.DIP) { this.falling = true; this.valley = f.env; }
        else if (gap > tuning.MAX_SYL_MS) onset = true;                         // sílaba larga sin valle: avanzar igual
      }
    }
    if (onset) {
      this.stats.onsets++; this.turnOnsets++;
      this.lastOnset = now; this.falling = false; this.peak = f.env;
      if (this.units.length && this.idx < this.units.length) {
        this.idx++; this.unitStart = now;
        if (this.idx < this.units.length) this.stats.unitsUsed++;
        else this.stats.exhausted++;
      }
    }
    this.wasSilent = f.silent;
  }

  private endTurn(at: number) {
    this.turnActive = false; this.turnEnd = at;
    const left = this.units.length - Math.max(0, this.idx + 1);
    if (left > 0) this.stats.leftover += left;
    // Lo que sobra era de este turno: no se arrastra al siguiente.
    this.units = []; this.idx = -1; this.textSource = "";
  }
}
