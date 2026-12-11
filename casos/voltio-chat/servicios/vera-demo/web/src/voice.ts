// Modo voz: llamada WebRTC (LiveKit) con un workflow de HappyRobot.
// Estados: hablando/escuchando por actividad de audio (agente y micro); «pensando» se deduce
// (fin de habla del usuario → primer audio del agente). El SDK no señala nada de esto.
import { HappyRobotVoiceClient, type VoiceConnection } from "@happyrobot-ai/sdk/voice";
import { RoomEvent, Track, type Participant, type RemoteTrack, type TranscriptionSegment } from "livekit-client";
import { S } from "./contract";
import { TrackMeter, type AudioFrame } from "./mouth";

export interface VoiceEvents {
  onStatus(text: string): void;
  onLine(who: "user" | "agent", text: string, source: string): void;
  /** Texto de lo que dice el agente, para el lip sync guiado por texto. */
  onAgentText(text: string, source: string): void;
  onConnectedChange(connected: boolean): void;
}

interface VoiceToken { url: string; token: string; room_name: string; run_id: string }

const USER_HANG_MS = 450;      // el usuario ha dejado de hablar si el micro calla este tiempo
const AGENT_HANG_MS = 250;
const THINK_MAX_MS = 12000;    // si el agente no contesta en este tiempo, se deja de «pensar»
const USER_MIN_MS = 250;       // habla mínima del usuario para dar paso a «pensando»

/** Manda el error al servidor (fase y mensaje, nada del usuario) para poder diagnosticar móviles que no vemos. */
export function reportError(fase: string, e: unknown) {
  const err = e instanceof Error ? e : new Error(String(e));
  fetch("/api/log", { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
    body: JSON.stringify({ fase, error: err.message, nombre: err.name }) }).catch(() => {});
}

/** Mensaje para la persona, en castellano, según el error del navegador. */
export function friendlyError(e: unknown): string {
  const err = e instanceof Error ? e : new Error(String(e));
  if (err.name === "NotAllowedError" || /permission denied|not allowed/i.test(err.message))
    return "el navegador no tiene permiso para usar el micrófono. Actívalo en los ajustes del sitio y vuelve a llamar.";
  if (err.name === "NotFoundError" || /requested device not found/i.test(err.message)) return "no se encuentra ningún micrófono.";
  if (err.name === "NotReadableError") return "otra aplicación está usando el micrófono.";
  if (/20 segundos|could not establish|signal|websocket|pc connection|timed? ?out/i.test(err.message))
    return "no se ha podido conectar. Prueba con otra red (wifi o datos) y vuelve a llamar.";
  return err.message;
}

export class VoiceMode {
  private conn: VoiceConnection | null = null;
  private ctx: AudioContext | null = null;
  agent: TrackMeter | null = null;
  mic: TrackMeter | null = null;
  private sse: EventSource | null = null;
  private run: VoiceToken | null = null;

  private agentLoudUntil = 0;
  private userLoudSince = -1;
  private userLoudUntil = 0;
  private thinkingSince = -1;
  private muted = false;
  state: number = S.reposo;

  /** Lo que se ha visto llegar, para el panel y para la primera prueba real. */
  readonly seen = {
    transcriptionEvents: 0, textStreams: 0, sseMessages: 0, sseEvents: {} as Record<string, number>,
    sseRoles: {} as Record<string, number>, dataTopics: {} as Record<string, number>, textTopics: [] as string[],
    agentIdentity: "", responseMs: [] as number[], sseStatus: "—",
  };

  /** En qué paso va el arranque, para el aviso de error. */
  phase = "";

  constructor(private ev: VoiceEvents) {}

  get connected() { return !!this.conn; }
  get runId() { return this.run?.run_id ?? null; }
  get isMuted() { return this.muted; }

  async start() {
    this.phase = "audio";
    // El contexto de audio se crea ya, dentro del gesto del usuario: en Safari de iOS, creado tras una espera puede
    // quedarse suspendido. Y no se espera a resume() sin límite: si no resuelve, se sigue (es solo para los medidores).
    this.ctx = new AudioContext();
    await Promise.race([this.ctx.resume().catch(() => {}), new Promise(r => setTimeout(r, 1500))]);

    this.phase = "token";
    this.ev.onStatus("Pidiendo token de voz…");
    const r = await fetch("/api/voice/token", { method: "POST" });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || `El servidor respondió ${r.status}`);
    this.run = body as VoiceToken;

    this.phase = "conexión";
    this.ev.onStatus("Conectando la llamada…");
    const client = new HappyRobotVoiceClient({ url: this.run.url, token: this.run.token });
    const connecting = client.connect({
      onConnected: () => this.ev.onStatus("Conectada. Habla cuando quieras."),
      onAgentConnected: p => { this.seen.agentIdentity = p.identity; this.ev.onStatus("Vera está en la llamada."); },
      onDisconnected: reason => this.cleanup(`Llamada terminada${reason ? ` (${reason})` : ""}.`),
      onReconnecting: () => this.ev.onStatus("Reconectando…"),
      onReconnected: () => this.ev.onStatus("Reconectada."),
      onError: e => { reportError("llamada", e); this.ev.onStatus("Error de voz: " + e.message); },
    });
    this.conn = await Promise.race([connecting, new Promise<never>((_, rej) =>
      setTimeout(() => rej(new Error("La llamada no ha conectado en 20 segundos")), 20000))]);
    this.phase = "en llamada";
    const room = this.conn.room;

    // Pista del agente: la que se suscriba (y las que ya estuvieran) → analizador propio.
    room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Audio) this.attachAgent(track.mediaStreamTrack);
    });
    for (const p of room.remoteParticipants.values())
      for (const pub of p.trackPublications.values())
        if (pub.track && pub.kind === Track.Kind.Audio) this.attachAgent(pub.track.mediaStreamTrack);

    // Texto, fuente 1: transcripción de LiveKit (evento antiguo, aún emitido por agentes que no usan text streams).
    room.on(RoomEvent.TranscriptionReceived, (segs: TranscriptionSegment[], participant?: Participant) => {
      this.seen.transcriptionEvents++;
      this.onSegments(segs, participant);
    });
    // Texto, fuente 1b: text streams con el tema «lk.transcription» (forma actual de LiveKit Agents).
    try {
      (room as unknown as { registerTextStreamHandler(t: string, cb: (r: AsyncIterable<string> & { info: { attributes?: Record<string, string> } }, p: { identity: string }) => void): void })
        .registerTextStreamHandler("lk.transcription", async (reader, p) => {
          this.seen.textStreams++;
          const who = this.whoIs(p.identity);
          let full = "";
          for await (const delta of reader) {
            full += delta;
            if (who === "agent") this.ev.onAgentText(delta, "LiveKit text stream");
          }
          if (full.trim()) this.ev.onLine(who, full.trim(), "LiveKit text stream");
        });
    } catch { /* versión de livekit-client sin text streams */ }
    // Para descubrir qué más manda el agente por el canal de datos (solo se cuentan los temas).
    room.on(RoomEvent.DataReceived, (_payload: Uint8Array, _p?: Participant, _k?: unknown, topic?: string) => {
      const t = topic || "(sin tema)";
      this.seen.dataTopics[t] = (this.seen.dataTopics[t] ?? 0) + 1;
    });

    // Micro local
    const micPub = room.localParticipant.getTrackPublication(Track.Source.Microphone);
    if (micPub?.track) this.mic = new TrackMeter(this.ctx, micPub.track.mediaStreamTrack);
    room.on(RoomEvent.LocalTrackPublished, pub => {
      if (pub.source === Track.Source.Microphone && pub.track && this.ctx) {
        this.mic?.close(); this.mic = new TrackMeter(this.ctx, pub.track.mediaStreamTrack);
      }
    });

    // Texto, fuente 2: SSE del servidor con los mensajes de la sesión.
    this.openSse(this.run.run_id);
    this.state = S.escuchando;
    this.ev.onConnectedChange(true);
  }

  /** Para pruebas sin red: engancha una pista cualquiera como si fuera la del agente. */
  attachTestTrack(ctx: AudioContext, track: MediaStreamTrack, withElement = true, trimDb = 0) {
    this.agent?.close();
    this.agent = new TrackMeter(ctx, track, { withElement, trimDb });
    return this.agent;
  }

  private attachAgent(track: MediaStreamTrack) {
    if (!this.ctx) return;
    this.agent?.close();
    this.agent = new TrackMeter(this.ctx, track);
  }

  private whoIs(identity: string | undefined): "user" | "agent" {
    const local = this.conn?.room.localParticipant.identity;
    return identity && identity === local ? "user" : "agent";
  }

  private segIds = new Map<string, string>();
  private onSegments(segs: TranscriptionSegment[], participant?: Participant) {
    const who = this.whoIs(participant?.identity);
    for (const s of segs) {
      const prev = this.segIds.get(s.id) ?? "";
      // Los segmentos se reenvían enteros al crecer: solo interesa lo nuevo.
      if (who === "agent" && s.text.startsWith(prev) && s.text.length > prev.length)
        this.ev.onAgentText(s.text.slice(prev.length), "LiveKit transcripción");
      this.segIds.set(s.id, s.text);
      if (s.final && s.text.trim()) this.ev.onLine(who, s.text.trim(), "LiveKit transcripción");
    }
  }

  private openSse(runId: string) {
    this.sse?.close();
    const es = new EventSource(`/api/voice/stream?run_id=${encodeURIComponent(runId)}`);
    this.sse = es;
    es.addEventListener("estado", e => { this.seen.sseStatus = JSON.parse((e as MessageEvent).data).texto; });
    es.addEventListener("hr", e => {
      const { event, data } = JSON.parse((e as MessageEvent).data) as { event: string; data: Record<string, unknown> };
      this.seen.sseEvents[event] = (this.seen.sseEvents[event] ?? 0) + 1;
      if (event !== "message") return;
      this.seen.sseMessages++;
      const role = String(data.role ?? "?"), content = typeof data.content === "string" ? data.content : "";
      this.seen.sseRoles[role] = (this.seen.sseRoles[role] ?? 0) + 1;
      if (!content.trim() || /^(system|tool|function|event)$/i.test(role)) return;
      const who = /^(user|human|caller|customer|contact)$/i.test(role) ? "user" : "agent";
      if (who === "agent") this.ev.onAgentText(content, "SSE del servidor");
      this.ev.onLine(who, content, "SSE del servidor");
    });
    es.onerror = () => { if (es.readyState === EventSource.CLOSED) this.seen.sseStatus = "cerrado"; };
  }

  /** Se llama en cada fotograma. Devuelve el fotograma de audio del agente (o null) y actualiza el estado. */
  frame(now: number): AudioFrame | null {
    const a = this.agent?.read() ?? null;
    if (!this.conn) return a;
    const m = this.mic && !this.muted ? this.mic.read() : null;

    const agentLoud = !!a && !a.silent;
    if (agentLoud) {
      if (this.thinkingSince > 0) { this.seen.responseMs.push(now - this.thinkingSince); this.thinkingSince = -1; }
      this.agentLoudUntil = now + AGENT_HANG_MS;
    }
    // El micro solo cuenta si el agente calla (con cancelación de eco, pero por si acaso).
    const userLoud = !!m && !m.silent && now > this.agentLoudUntil;
    if (userLoud) { if (this.userLoudSince < 0) this.userLoudSince = now; this.userLoudUntil = now + USER_HANG_MS; }
    else if (this.userLoudSince >= 0 && now > this.userLoudUntil) {
      if (this.userLoudUntil - USER_HANG_MS - this.userLoudSince >= USER_MIN_MS) this.thinkingSince = now;
      this.userLoudSince = -1;
    }
    if (this.thinkingSince > 0 && now - this.thinkingSince > THINK_MAX_MS) this.thinkingSince = -1;

    this.state = now < this.agentLoudUntil ? S.hablando : this.thinkingSince > 0 ? S.pensando : S.escuchando;
    return a;
  }

  get micLevel() { return this.mic && !this.muted ? this.mic.last.level : 0; }

  async toggleMute() {
    if (!this.conn) return;
    if (this.muted) await this.conn.unmute(); else await this.conn.mute();
    this.muted = this.conn.isMuted();
  }

  async stop() {
    await this.conn?.disconnect();
    this.cleanup("Llamada terminada.");
  }

  private cleanup(status: string) {
    if (!this.conn && !this.ctx) return;
    this.conn = null;
    this.sse?.close(); this.sse = null;
    this.agent?.close(); this.mic?.close(); this.agent = this.mic = null;
    this.ctx?.close().catch(() => {}); this.ctx = null;
    this.segIds.clear();
    this.thinkingSince = this.userLoudSince = -1;
    this.state = S.reposo; this.muted = false;
    this.ev.onStatus(status);
    this.ev.onConnectedChange(false);
  }
}
