// Módulo de voz del widget de Voltio: Vera (Rive) + llamada web de HappyRobot (LiveKit).
// Se compila a public/voz.js y el widget lo importa SOLO cuando el visitante pulsa «Hablar con Vera»:
// pesa ~1,5 MB + 2,7 MB de wasm de Rive + 0,7 MB del .riv, y no debe cargarse con la web.
//
// Viene de personaje2d/hr/web/src (voice.ts, renderer.ts, main.ts), recortado: sin SSE ni texto (HappyRobot no da
// transcripción a tiempo; la boca va solo por análisis del audio, como en la web de Vera publicada), sin panel de
// depuración. contract.ts, lipsync.ts, mouth.ts y syllables.ts son copia literal.
import { Rive, Layout, Fit, RuntimeLoader, type ViewModelInstance } from "@rive-app/webgl2";
import { HappyRobotVoiceClient, type VoiceConnection } from "@happyrobot-ai/sdk/voice";
import { RoomEvent, Track, type RemoteTrack } from "livekit-client";
import { S, V, type CharacterInputs } from "./contract";
import { VisemeSmoother } from "./lipsync";
import { TrackMeter, AnalysisMouth, type AudioFrame } from "./mouth";

export type EstadoVoz = "preparada" | "conectando" | "escuchando" | "pensando" | "hablando" | "fin" | "error";

export interface TokenVoz {
  url: string;
  token: string;
  run_id?: string;
  expires_at?: string;
  /** Solo en el modo simulado del servidor: sin LiveKit, suena una frase grabada. */
  mock?: boolean;
}

export interface OpcionesVoz {
  /** Contenedor (dentro del Shadow DOM del widget) donde se pinta Vera. */
  contenedor: HTMLElement;
  /** Origen del servidor del widget: de ahí salen vera.riv, el wasm de Rive y la frase simulada. */
  base: string;
  pedirToken(): Promise<TokenVoz>;
  onEstado(estado: EstadoVoz, texto: string): void;
  /** La llamada terminó (cuelga el visitante, el agente o se corta). */
  onFin(info: { segundos: number; motivo: string }): void;
}

const USER_HANG_MS = 450;
const AGENT_HANG_MS = 250;
const THINK_MAX_MS = 12000;
const USER_MIN_MS = 250;
const CONNECT_TIMEOUT_MS = 20000;
// Mirada por estado, como en la web de Vera.
const LOOK: Record<number, [number, number]> = { 0: [-0.65, 0], 1: [0, 0.1], 2: [0.75, -0.7], 3: [-0.1, 0] };

export function mensajeError(e: unknown): string {
  const err = e instanceof Error ? e : new Error(String(e));
  if (err.name === "NotAllowedError" || /permission denied|not allowed/i.test(err.message))
    return "Para hablar con Vera necesitas dar permiso al micrófono. Actívalo en los ajustes del navegador y vuelve a intentarlo.";
  if (err.name === "NotFoundError" || /requested device not found/i.test(err.message)) return "No se encuentra ningún micrófono.";
  if (err.name === "NotReadableError") return "Otra aplicación está usando el micrófono.";
  if (/rate_limited/.test(err.message)) return "Has hecho varias llamadas seguidas. Espera un rato o escríbenos por el chat.";
  if (/busy|voice_not_configured/.test(err.message)) return "La llamada no está disponible ahora mismo. Escríbenos por el chat.";
  if (/20 segundos|could not establish|signal|websocket|pc connection|timed? ?out|failed to fetch/i.test(err.message))
    return "No se ha podido conectar la llamada. Prueba con otra red (wifi o datos) o escríbenos por el chat.";
  return "No hemos podido conectar la llamada.";
}

/** Vera en un canvas. Mismo contrato de cinco números que la web de Vera. */
class Vera {
  ready: Promise<void>;
  private rive: Rive | null = null;
  private vm: ViewModelInstance | null = null;
  private last: Partial<CharacterInputs> = {};
  private ro: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, base: string) {
    // El wasm de Rive sale de nuestro servidor, no de un CDN: la web de la agencia no carga terceros.
    RuntimeLoader.setWasmUrl(`${base}/voz/rive.wasm`);
    RuntimeLoader.setWasmFallbackUrl(`${base}/voz/rive_fallback.wasm`);
    this.ready = new Promise((resolve, reject) => {
      const rive = new Rive({
        src: `${base}/voz/vera.riv`,
        canvas,
        artboard: "Vera",
        stateMachine: "Vera",
        autoplay: true,
        autoBind: true,
        layout: new Layout({ fit: Fit.Contain }),
        onLoad: () => {
          rive.resizeDrawingSurfaceToCanvas();
          this.vm = rive.viewModelInstance;
          if (!this.vm) return reject(new Error("El .riv no trae view model enlazado"));
          resolve();
        },
        onLoadError: () => reject(new Error("No se pudo cargar a Vera")),
      });
      this.rive = rive;
      this.ro = new ResizeObserver(() => rive.resizeDrawingSurfaceToCanvas());
      this.ro.observe(canvas);
    });
  }

  set(inputs: Partial<CharacterInputs>) {
    if (!this.vm) return;
    for (const k of Object.keys(inputs) as (keyof CharacterInputs)[]) {
      const v = inputs[k]!;
      if (this.last[k] === v) continue;
      const prop = this.vm.number(k);
      if (prop) prop.value = v;
      this.last[k] = v;
    }
  }

  destroy() {
    this.ro?.disconnect();
    this.rive?.cleanup();
    this.rive = null;
    this.vm = null;
  }
}

export function crearVoz(o: OpcionesVoz) {
  const canvas = document.createElement("canvas");
  canvas.className = "vera";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Vera, la asistente de voz de Voltio");
  o.contenedor.appendChild(canvas);
  const vera = new Vera(canvas, o.base);
  const smoother = new VisemeSmoother();
  const mouth = new AnalysisMouth();
  const live: CharacterInputs = { viseme: V.X, state: S.reposo, emotion: 0, lookX: -0.65, lookY: 0 };

  let conn: VoiceConnection | null = null;
  let ctx: AudioContext | null = null;
  let agent: TrackMeter | null = null;
  let mic: TrackMeter | null = null;
  let mockAudio: AudioBufferSourceNode | null = null;
  let muted = false;
  let startedAt = 0;
  let ended = true;
  let agentLoudUntil = 0;
  let userLoudSince = -1;
  let userLoudUntil = 0;
  let thinkingSince = -1;
  let lastState = -1;
  let raf = 0;

  const textoEstado: Record<number, [EstadoVoz, string]> = {
    [S.escuchando]: ["escuchando", "Te escucho"],
    [S.pensando]: ["pensando", "Vera está pensando…"],
    [S.hablando]: ["hablando", "Vera está hablando"],
  };

  function setState(s: number) {
    if (live.state === s) return;
    live.state = s;
    [live.lookX, live.lookY] = LOOK[s];
    live.emotion = s === S.hablando ? 1 : 0;
  }

  function frame(now: number): AudioFrame | null {
    const a = agent?.read() ?? null;
    if (ended) return a;
    const m = mic && !muted ? mic.read() : null;
    if (a && !a.silent) {
      thinkingSince = -1;
      agentLoudUntil = now + AGENT_HANG_MS;
    }
    // El micro solo cuenta si el agente calla.
    const userLoud = !!m && !m.silent && now > agentLoudUntil;
    if (userLoud) {
      if (userLoudSince < 0) userLoudSince = now;
      userLoudUntil = now + USER_HANG_MS;
    } else if (userLoudSince >= 0 && now > userLoudUntil) {
      if (userLoudUntil - USER_HANG_MS - userLoudSince >= USER_MIN_MS) thinkingSince = now;
      userLoudSince = -1;
    }
    if (thinkingSince > 0 && now - thinkingSince > THINK_MAX_MS) thinkingSince = -1;
    setState(now < agentLoudUntil ? S.hablando : thinkingSince > 0 ? S.pensando : S.escuchando);
    return a;
  }

  function tick(now: number) {
    const f = frame(now);
    const target = f && !ended ? mouth.viseme(now, f) : V.X;
    live.viseme = smoother.push(target, now);
    vera.set(live);
    if (!ended && live.state !== lastState && textoEstado[live.state]) {
      lastState = live.state;
      const [estado, texto] = textoEstado[live.state];
      o.onEstado(estado, texto);
    }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);

  function attachAgent(track: MediaStreamTrack) {
    if (!ctx) return;
    agent?.close();
    agent = new TrackMeter(ctx, track);
  }

  async function llamarSimulado() {
    // Sin LiveKit: la frase grabada hace de agente (pista remota simulada) para probar boca y estados.
    const res = await fetch(`${o.base}/mock/frase.wav`);
    const buf = await ctx!.decodeAudioData(await res.arrayBuffer());
    const dest = ctx!.createMediaStreamDestination();
    const src = ctx!.createBufferSource();
    src.buffer = buf;
    src.connect(dest);
    src.connect(ctx!.destination);
    attachAgent(dest.stream.getAudioTracks()[0]);
    mockAudio = src;
    setTimeout(() => src.start(), 600);
  }

  async function llamar() {
    if (!ended) return;
    ended = false;
    lastState = -1;
    muted = false;
    o.onEstado("conectando", "Conectando la llamada…");
    // El contexto de audio se crea dentro del gesto (Safari de iOS) y sin esperar sin límite a resume().
    ctx = new AudioContext();
    await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
    try {
      // El micro primero: si lo deniega, no se gasta una llamada (ni del cupo por IP ni de HappyRobot).
      const prueba = await navigator.mediaDevices.getUserMedia({ audio: true });
      prueba.getTracks().forEach((t) => t.stop());
      if (ended) return;
      const tok = await o.pedirToken();
      if (ended) return;
      if (tok.mock) {
        await llamarSimulado();
      } else {
        const client = new HappyRobotVoiceClient({ url: tok.url, token: tok.token });
        const connecting = client.connect({
          onDisconnected: () => terminar("La llamada ha terminado."),
          onReconnecting: () => o.onEstado("conectando", "Reconectando…"),
          onError: () => {},
        });
        conn = await Promise.race([
          connecting,
          new Promise<never>((_, rej) => setTimeout(() => rej(new Error("La llamada no ha conectado en 20 segundos")), CONNECT_TIMEOUT_MS)),
        ]);
        if (ended) {
          await conn.disconnect().catch(() => {});
          return;
        }
        const room = conn.room;
        room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
          if (track.kind === Track.Kind.Audio) attachAgent(track.mediaStreamTrack);
        });
        for (const p of room.remoteParticipants.values())
          for (const pub of p.trackPublications.values())
            if (pub.track && pub.kind === Track.Kind.Audio) attachAgent(pub.track.mediaStreamTrack);
        const micPub = room.localParticipant.getTrackPublication(Track.Source.Microphone);
        if (micPub?.track) mic = new TrackMeter(ctx, micPub.track.mediaStreamTrack);
        room.on(RoomEvent.LocalTrackPublished, (pub) => {
          if (pub.source === Track.Source.Microphone && pub.track && ctx) {
            mic?.close();
            mic = new TrackMeter(ctx, pub.track.mediaStreamTrack);
          }
        });
      }
      startedAt = performance.now();
      setState(S.escuchando);
      o.onEstado("escuchando", "Te escucho");
    } catch (e) {
      await limpiar();
      ended = true;
      setState(S.reposo);
      o.onEstado("error", mensajeError(e));
      throw e;
    }
  }

  async function limpiar() {
    const c = conn;
    conn = null;
    if (c) await c.disconnect().catch(() => {});
    try {
      mockAudio?.stop();
    } catch {
      /* ya parada */
    }
    mockAudio = null;
    agent?.close();
    mic?.close();
    agent = mic = null;
    await ctx?.close().catch(() => {});
    ctx = null;
    thinkingSince = userLoudSince = -1;
  }

  async function terminar(motivo: string) {
    if (ended) return;
    ended = true;
    const segundos = startedAt ? Math.round((performance.now() - startedAt) / 1000) : 0;
    startedAt = 0;
    await limpiar();
    setState(S.reposo);
    o.onEstado("fin", motivo);
    o.onFin({ segundos, motivo });
  }

  return {
    /** Se resuelve cuando Vera está pintada. */
    listo: vera.ready,
    llamar,
    colgar: () => terminar("Has colgado la llamada."),
    async silenciar(): Promise<boolean> {
      if (conn) {
        if (muted) await conn.unmute();
        else await conn.mute();
        muted = conn.isMuted();
      } else {
        muted = !muted;
      }
      return muted;
    },
    get enLlamada() {
      return !ended;
    },
    async destruir() {
      await terminar("La llamada ha terminado.");
      cancelAnimationFrame(raf);
      vera.destroy();
      canvas.remove();
    },
  };
}

export type Voz = ReturnType<typeof crearVoz>;
