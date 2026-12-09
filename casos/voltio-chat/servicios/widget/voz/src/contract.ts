// Contrato de entradas del personaje. La web solo habla con esto;
// el renderer (Rive hoy) es intercambiable.
export const VISEMES = ["X", "A", "B", "C", "D", "E", "F", "G", "H"] as const;
export const VISEME_HINT = ["reposo", "m/b/p", "consonantes", "e/i", "a", "o", "u", "f", "l"] as const;
export const STATES = ["reposo", "escuchando", "pensando", "hablando"] as const;
export const EMOTIONS = ["neutra", "contenta", "empática", "sorprendida"] as const;

export const V = { X: 0, A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8 } as const;
export const S = { reposo: 0, escuchando: 1, pensando: 2, hablando: 3 } as const;

export interface CharacterInputs {
  viseme: number;   // 0–8
  state: number;    // 0–3
  emotion: number;  // 0–3
  lookX: number;    // −1…1
  lookY: number;    // −1…1
}

export interface CharacterRenderer {
  ready: Promise<void>;
  set(inputs: Partial<CharacterInputs>): void;
}
