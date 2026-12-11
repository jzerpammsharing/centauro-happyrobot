// Modo chat: WebSocket de HappyRobot con la respuesta en streaming. Vera no habla (boca en reposo);
// el estado sí cambia: escuchando mientras se escribe, pensando hasta el primer trozo, hablando mientras llega.
import { HappyRobotChatClient, type ChatConnection } from "@happyrobot-ai/sdk/chat";
import { S } from "./contract";

export interface ChatEvents {
  onState(state: number): void;
  onUserLine(text: string): void;
  /** Empieza una respuesta nueva: devuelve una función para ir actualizando su texto. */
  onAgentStart(): (text: string, done: boolean) => void;
  onError(text: string): void;
  onStatus(text: string): void;
}

interface ChatToken { token: string; expires_at: string; cluster: "eu" | "us" }

const TYPING_IDLE_MS = 1800;

export class ChatMode {
  private client: HappyRobotChatClient | null = null;
  private conn: ChatConnection | null = null;
  private sessionId: string | null = null;
  private typingTimer = 0;
  private current: ((text: string, done: boolean) => void) | null = null;
  private acc = "";
  private sentAt = 0;
  busy = false;
  private seq = 0;

  /** Para el panel y la primera prueba real. */
  readonly seen = { firstChunkMs: [] as number[], chunks: 0, chunkKind: "—" as string, closed: "" };

  constructor(private ev: ChatEvents) {}

  get connected() { return !!this.conn; }

  /** El usuario teclea: escuchando, y vuelta a reposo si deja de escribir. */
  typing(hasText: boolean) {
    if (this.busy) return;
    clearTimeout(this.typingTimer);
    if (!hasText) { this.ev.onState(S.reposo); return; }
    this.ev.onState(S.escuchando);
    this.typingTimer = window.setTimeout(() => { if (!this.busy) this.ev.onState(S.reposo); }, TYPING_IDLE_MS);
  }

  private async token(): Promise<ChatToken> {
    const r = await fetch("/api/chat/token", { method: "POST" });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || `El servidor respondió ${r.status}`);
    return body as ChatToken;
  }

  private async ensure() {
    if (this.conn) return;
    this.ev.onStatus("Abriendo el chat…");
    const t = await this.token();
    this.client = new HappyRobotChatClient({ token: t.token, cluster: t.cluster });
    const { session_id } = await this.client.createSession();
    this.sessionId = session_id;
    // connect() vuelve antes de que el WebSocket esté abierto: se espera a onConnected (visto en la primera prueba real).
    let opened!: () => void, failed!: (e: Error) => void;
    const ready = new Promise<void>((res, rej) => { opened = res; failed = rej; });
    const timer = window.setTimeout(() => failed(new Error("el chat no ha conectado a tiempo")), 10000);
    this.conn = this.client.connect(session_id, {
      onConnected: () => { clearTimeout(timer); this.ev.onStatus("Chat conectado."); opened(); },
      onResponseStart: () => this.responseStart(),
      onResponseChunk: c => this.responseChunk(c),
      onResponseEnd: c => this.responseEnd(c),
      onSessionClosed: e => { this.seen.closed = `${e.status} · ${e.reason}`; this.drop("La conversación se ha cerrado."); },
      getToken: async () => (await this.token()).token,
      onTokenExpired: () => this.drop("El token del chat caducó. Escribe de nuevo para abrir otro."),
      onError: () => this.ev.onStatus("Error en la conexión del chat."),
      onClose: () => { failed(new Error("el chat se ha cerrado")); this.drop(""); },
    });
    try { await ready; } catch (e) { this.conn = null; throw e; }
  }

  private drop(status: string) {
    this.conn = null; this.sessionId = null;
    if (this.busy) { this.busy = false; this.ev.onState(S.reposo); }
    if (status) this.ev.onStatus(status);
  }

  async send(text: string) {
    clearTimeout(this.typingTimer);
    this.ev.onUserLine(text);
    this.busy = true; this.sentAt = performance.now(); this.seq++;
    this.ev.onState(S.pensando);
    try {
      await this.ensure();
      await this.conn!.sendMessage({ content: text });
    } catch (e) {
      this.busy = false;
      this.ev.onState(S.reposo);
      this.ev.onError("No se pudo enviar: " + (e instanceof Error ? e.message : String(e)));
    }
  }

  async end() {
    try { await this.conn?.endSession(); } catch { /* da igual: se cierra */ }
    this.drop("Chat terminado.");
  }

  /* --- manejadores del WebSocket (públicos para poder simularlos sin red) --- */

  responseStart() {
    this.acc = "";
    this.current = null;
  }

  /** Los tipos no dicen si cada trozo es incremental o acumulado: se aceptan las dos formas y se anota cuál llega. */
  responseChunk(content: string) {
    if (!this.current) {
      this.current = this.ev.onAgentStart();
      this.seen.firstChunkMs.push(performance.now() - this.sentAt);
      this.ev.onState(S.hablando);
    }
    this.seen.chunks++;
    if (this.acc && content.startsWith(this.acc)) { this.acc = content; this.seen.chunkKind = "acumulado"; }
    else { this.acc += content; if (this.seen.chunks > 1) this.seen.chunkKind = "incremental"; }
    this.current(this.acc, false);
  }

  responseEnd(content: string) {
    if (!this.current) { this.current = this.ev.onAgentStart(); this.seen.firstChunkMs.push(performance.now() - this.sentAt); this.ev.onState(S.hablando); }
    const final = content || this.acc;
    this.current(final, true);
    this.current = null; this.acc = "";
    // Un momento en «hablando» para que el gesto no se corte en seco con respuestas de un solo trozo.
    const seq = ++this.seq;
    window.setTimeout(() => { if (seq !== this.seq) return; this.busy = false; this.ev.onState(S.reposo); }, 700);
  }

  get session() { return this.sessionId; }
}
