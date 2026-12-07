// Tom do pad (roadmap "Pads na cifra", ADR 0005 do worshipcifras_frontend, D4): o arquivo do pad é
// pads/{modelo}/{rev}/{quality}/{root}.m4a, com a tônica num dos 12 nomes fixos em bemol.
import { parseTone } from './key.js';

export const PAD_ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/** "F#" -> { root: "Gb", quality: "maj" }; "C#m" -> { root: "Db", quality: "min" }; inválido -> null. */
export function padKey(tone) {
  const parsed = parseTone(tone);
  if (!parsed) return null;
  return { root: PAD_ROOTS[parsed.index], quality: parsed.isMinor ? 'min' : 'maj' };
}
