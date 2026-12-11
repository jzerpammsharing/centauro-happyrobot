// Texto en castellano → unidades de boca (una por sílaba, aproximada).
// No es un silabeador de verdad: agrupa «consonantes de arranque + núcleo vocálico», que es lo que se ve en la boca.
// La forma sale del mapa carácter→visema de lipsync.ts (el mismo que usa la alineación de ElevenLabs).
import { V } from "./contract";
import { CHAR_VISEME } from "./lipsync";

export interface MouthUnit {
  /** Forma de la consonante de arranque (null si la sílaba empieza por vocal). */
  onset: number | null;
  /** Forma de la vocal (núcleo). */
  vowel: number;
  /** Hay puntuación justo después: buen sitio para resincronizar tras una pausa. */
  pauseAfter: boolean;
  /** Texto de la sílaba, para depurar. */
  text: string;
}

const VOWELS = "aeiouáéíóúü";
const STRONG = "aeoáéóíú";          // abiertas y tónicas: cada una es su propio núcleo
const PUNCT = /[.,;:!?¡¿…\n—]/;
const RANK: Record<number, number> = { [V.D]: 5, [V.E]: 4, [V.C]: 3, [V.F]: 2 };

function vowelViseme(run: string): number {
  // El núcleo se ve con la vocal más abierta del grupo (diptongos: «ue» → e, «ia» → a).
  let best: number = V.C, rank = -1;
  for (const c of run) {
    const v = CHAR_VISEME[c] ?? V.C;
    if ((RANK[v] ?? 0) > rank) { best = v; rank = RANK[v] ?? 0; }
  }
  return best;
}

function onsetViseme(cons: string): number | null {
  if (!cons) return null;
  // Labiales mandan aunque vayan en grupo («br», «pl»); si no, la primera consonante.
  for (const c of cons) if (CHAR_VISEME[c] === V.A) return V.A;
  const first = cons[0];
  if (first in CHAR_VISEME) return CHAR_VISEME[first];
  return V.B;
}

/** Normaliza: minúsculas, h muda fuera, «qu/gu» + e/i sin u, cifras como una sílaba genérica. */
function normalize(text: string): string {
  return text.toLowerCase()
    .replace(/ch/g, "ʧ")                       // ch suena: que no la borre la h muda
    .replace(/h/g, "")
    .replace(/ʧ/g, "c")
    .replace(/([qg])u([eiéí])/g, "$1$2")
    .replace(/\d/g, "da ")                     // «24» → dos sílabas genéricas
    .replace(/y(?=[^aeiouáéíóú]|$)/g, "i");  // y final o ante consonante suena i
}

export function textToUnits(text: string): MouthUnit[] {
  const s = normalize(text);
  const out: MouthUnit[] = [];
  let cons = "", i = 0;
  while (i < s.length) {
    const c = s[i];
    if (VOWELS.includes(c)) {
      // núcleo: vocales seguidas, cortando entre dos fuertes (hiato: «le-o», «a-e»)
      let j = i + 1;
      while (j < s.length && VOWELS.includes(s[j]) && !(STRONG.includes(s[j]) && STRONG.includes(s[j - 1]))) j++;
      const run = s.slice(i, j);
      out.push({ onset: onsetViseme(cons), vowel: vowelViseme(run), pauseAfter: false, text: cons + run });
      cons = ""; i = j;
      continue;
    }
    if (PUNCT.test(c)) {
      if (out.length) out[out.length - 1].pauseAfter = true;
      cons = "";
    } else if (c === " ") {
      cons = "";                                // la coda de la palabra anterior no se ve aparte
    } else if (/[a-zñç]/.test(c)) {
      cons += c;
    }
    i++;
  }
  return out;
}
