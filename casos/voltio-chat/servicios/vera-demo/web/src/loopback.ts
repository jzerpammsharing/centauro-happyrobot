// Pruebas sin red: un WAV local (o ráfagas sintéticas) viaja por una conexión WebRTC dentro de la propia página
// (RTCPeerConnection → RTCPeerConnection) y sale como pista REMOTA, igual que la voz del agente en LiveKit.
// Así se ejercita el mismo camino (incluido el problema de Chrome con audio remoto en WebAudio) sin servidor.

export interface Loopback {
  /** Pista remota recibida (la que se analiza). */
  remote: MediaStreamTrack;
  /** Contexto donde se genera el audio de origen. */
  srcCtx: AudioContext;
  /** Nodo al que conectar lo que se quiere enviar. */
  input: AudioNode;
  close(): void;
}

export async function makeLoopback(): Promise<Loopback> {
  const srcCtx = new AudioContext();
  await srcCtx.resume();
  const dest = srcCtx.createMediaStreamDestination();
  const a = new RTCPeerConnection(), b = new RTCPeerConnection();
  a.onicecandidate = e => { if (e.candidate) b.addIceCandidate(e.candidate); };
  b.onicecandidate = e => { if (e.candidate) a.addIceCandidate(e.candidate); };
  const got = new Promise<MediaStreamTrack>(resolve => { b.ontrack = e => resolve(e.track); });
  a.addTrack(dest.stream.getAudioTracks()[0], dest.stream);
  const offer = await a.createOffer();
  await a.setLocalDescription(offer); await b.setRemoteDescription(offer);
  const answer = await b.createAnswer();
  await b.setLocalDescription(answer); await a.setRemoteDescription(answer);
  const remote = await got;
  return {
    remote, srcCtx, input: dest,
    close() { a.close(); b.close(); srcCtx.close().catch(() => {}); },
  };
}

export async function loadWav(ctx: AudioContext, url: string): Promise<AudioBuffer> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`No se pudo cargar ${url}`);
  return ctx.decodeAudioData(await r.arrayBuffer());
}
