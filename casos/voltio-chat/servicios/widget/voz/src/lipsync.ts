import { V } from "./contract";

/** Espectro de la voz que está sonando ahora. energy() devuelve 0–1 medio en la banda. */
export interface Spectrum { energy(hzLo: number, hzHi: number): number }

/** Buffer del SDK de ElevenLabs: bins repartidos linealmente en 100–8000 Hz. */
export function sdkSpectrum(data: Uint8Array, lo = 100, hi = 8000): Spectrum {
  return bandReader(data, lo, hi);
}
/** AnalyserNode crudo: bins de 0 a sampleRate/2. */
export function analyserSpectrum(data: Uint8Array, sampleRate: number): Spectrum {
  return bandReader(data, 0, sampleRate / 2);
}
function bandReader(data: Uint8Array, lo: number, hi: number): Spectrum {
  const n = data.length, k = n / (hi - lo);
  return {
    energy(a, b) {
      const i0 = Math.max(0, Math.floor((a - lo) * k)), i1 = Math.min(n, Math.ceil((b - lo) * k));
      if (i1 <= i0) return 0;
      let s = 0;
      for (let i = i0; i < i1; i++) s += data[i];
      return s / (i1 - i0) / 255;
    },
  };
}

/**
 * Señal 1: volumen + frecuencias → visema.
 * Heurística por formantes: no reconoce fonemas, estima apertura y redondeo.
 */
export function classify(sp: Spectrum): { viseme: number; level: number } {
  const b1 = sp.energy(180, 420);    // F1 de i/u
  const b2 = sp.energy(420, 720);    // F1 de e/o
  const b3 = sp.energy(720, 1250);   // F1 de a, F2 de o/u
  const b4 = sp.energy(1250, 2800);  // F2 de e/i
  const b5 = sp.energy(3200, 7500);  // fricción (s, z, f, ch)
  const voiced = Math.max(b1, b2, b3);
  const level = Math.max(voiced, b4 * 0.9, b5 * 0.8);

  if (level < 0.16) return { viseme: V.X, level };
  if (b5 > voiced * 1.05 && b5 > b4 * 0.9) return { viseme: level < 0.3 ? V.G : V.B, level };
  if (voiced < 0.3) return { viseme: V.B, level };                 // voz floja: boca apenas abierta

  const front = b4 / (voiced + 1e-3);                              // e/i: mucho F2 alto
  const open = b3 / (Math.max(b1, b2) + 1e-3);                     // a: F1 alto
  if (open > 0.92 && b3 > 0.42) return { viseme: front > 0.75 ? V.C : V.D, level };
  if (front > 0.62) return { viseme: V.C, level };
  if (b1 > b2 * 1.12 && b3 < b1 * 0.7) return { viseme: V.F, level };
  if (b2 >= b1 * 0.9) return { viseme: V.E, level };
  return { viseme: V.B, level };
}

/**
 * El analizador del SDK suaviza el espectro (smoothingTimeConstant 0.8): cuando la voz calla, el nivel
 * no cae de golpe sino ~2 dB por lectura, y la boca tardaría ~300 ms en cerrarse. Si el nivel cae a ese
 * ritmo máximo es que ya no hay sonido: se da por silencio sin esperar a que cruce el umbral.
 */
export class ReleaseDetector {
  private prev = 0; private run = 0;
  silent(level: number): boolean {
    this.run = this.prev - level > 0.023 ? this.run + 1 : 0;
    this.prev = level;
    return this.run >= 2;
  }
}

/**
 * Puerta de silencio relativa al pico reciente. El espectro viene en dB (0–1 ≈ −100…−30 dB): un umbral
 * absoluto bajo obliga a esperar a que el analizador decaiga 60 dB. Aquí basta con caer ~20 dB bajo el pico.
 */
export class Gate {
  private peak = 0;
  silent(level: number): boolean {
    this.peak = Math.max(level, this.peak - 0.0004);          // el pico se olvida en ~40 s
    return level < Math.max(0.22, this.peak - 0.28);
  }
}

/** Suavizado: histéresis de silencio y permanencia mínima por forma para que la boca no tiemble. */
export class VisemeSmoother {
  private current = 0;
  private since = 0;
  private pending = 0;
  private pendingSince = 0;
  constructor(private minHoldMs = 65, private confirmMs = 28, private closeMs = 35) {}

  push(target: number, now: number): number {
    if (target === this.current) { this.pending = target; return this.current; }
    if (target !== this.pending) { this.pending = target; this.pendingSince = now; }
    const held = now - this.since, wanted = now - this.pendingSince;
    const opening = this.current === V.X;                 // abrir es inmediato: la latencia se nota al empezar
    const closing = target === V.X;
    const ok = opening || (closing ? wanted >= this.closeMs : held >= this.minHoldMs && wanted >= this.confirmMs);
    if (ok) { this.current = target; this.since = now; }
    return this.current;
  }
  reset() { this.current = this.pending = 0; }
}

/* ---------- Señal 2: alineación por carácter (solo WebSocket) ---------- */

export interface Alignment { chars: string[]; char_start_times_ms: number[]; char_durations_ms: number[] }
interface Cue { t0: number; t1: number; viseme: number }

export const CHAR_VISEME: Record<string, number> = {
  a: V.D, á: V.D, e: V.C, é: V.C, i: V.C, í: V.C, y: V.C, o: V.E, ó: V.E, u: V.F, ú: V.F, ü: V.F,
  m: V.A, b: V.A, p: V.A, v: V.A,          // en castellano la v suena /b/
  f: V.G, l: V.H,
};

export class AlignmentTrack {
  private cues: Cue[] = [];
  /** Compensa la latencia de salida del dispositivo (el evento llega al empezar el chunk en el worklet). */
  offsetMs = 0;

  add(al: Alignment, startedAt: number) {
    const { chars, char_start_times_ms: st, char_durations_ms: du } = al;
    for (let i = 0; i < chars.length; i++) {
      const c = chars[i].toLowerCase(), prev = (chars[i - 1] ?? "").toLowerCase(), next = (chars[i + 1] ?? "").toLowerCase();
      let v: number;
      if (c === "h") continue;                                              // muda
      if (c === "u" && (prev === "q" || prev === "g") && "eiéí".includes(next) && next) continue; // que, gui
      if (c in CHAR_VISEME) v = CHAR_VISEME[c];
      else if (/[a-zñç]/.test(c)) v = V.B;
      else if (du[i] >= 140) v = V.X;                                       // pausa real
      else continue;                                                        // espacio corto: se mantiene la forma
      const t0 = startedAt + st[i] + this.offsetMs;
      this.cues.push({ t0, t1: t0 + Math.max(du[i], 40), viseme: v });
    }
  }
  /** Visema para `now`, o null si no hay alineación vigente. */
  at(now: number): number | null {
    while (this.cues.length && this.cues[0].t1 < now - 250) this.cues.shift();
    let found: number | null = null;
    for (const c of this.cues) {
      if (c.t0 > now) break;
      if (now < c.t1 + 60) found = c.viseme;
    }
    return found;
  }
  get active() { return this.cues.length > 0; }
  clear() { this.cues.length = 0; }
}

/**
 * Variante adaptativa de classify() para voces sin alineación (HappyRobot).
 * En la primera llamada real la heurística fija daba casi siempre «o/u»: el espectro del analizador va en dB y la
 * banda grave de la voz domina siempre. Aquí cada banda se compara con SU media reciente en esa misma voz, y gana
 * la que más sobresale: 720–1250 Hz → «a», 1250–2800 Hz → «e/i», y entre las graves, «o» o «u».
 * No reconoce fonemas: reparte las formas según cómo se mueve el timbre, que es lo que hace que la boca parezca viva.
 */
export function adaptiveClassifier() {
  const m = [0, 0, 0, 0];
  let n = 0;
  return (sp: Spectrum): { viseme: number; level: number } => {
    const base = classify(sp);
    if (base.viseme === V.X || base.viseme === V.G) return base;
    const b = [sp.energy(180, 420), sp.energy(420, 720), sp.energy(720, 1250), sp.energy(1250, 2800)];
    const b5 = sp.energy(3200, 7500);
    const voiced = Math.max(b[0], b[1], b[2]);
    if (b5 > voiced * 1.05 || voiced < 0.3) return base;             // fricción o voz floja: como antes
    const k = n < 40 ? 1 / (n + 1) : 0.02;                            // media rápida al principio, lenta después
    for (let i = 0; i < 4; i++) m[i] += (b[i] - m[i]) * k;
    n++;
    if (n < 12) return base;                                          // aún sin referencia de esta voz
    const d = b.map((x, i) => x - m[i]);
    const a = d[2], e = d[3], low = Math.max(d[0], d[1]);
    if (a >= e && a >= low) return { viseme: V.D, level: base.level };
    if (e >= low) return { viseme: V.C, level: base.level };
    return { viseme: d[1] >= d[0] ? V.E : V.F, level: base.level };
  };
}
