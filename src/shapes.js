// Formas de violão para desenhar diagramas de acorde (app e job do Instagram).
import { CHORD_SHAPES } from './shapes-data.js';

// Grafias que o cadastro usa para o mesmo acorde: "7M" é a sétima maior (C7M = Cmaj7).
const ALIASES = [[/7M$/, 'maj7']];

/**
 * Forma do acorde no violão: casas do 6º ao 1º (`"x"` não soa, 0 é solta), ou null se não houver.
 * Só há formas para maior, menor, 7, m7 e maj7 (7M). Acordes com extensão, baixo trocado ou
 * suspensão (C7(9), G/B, G4) não têm forma: não troque por um parecido, que soa diferente.
 */
export function chordShape(name) {
  const chord = String(name ?? '').trim();
  const candidates = [chord, ...ALIASES.map(([pattern, to]) => chord.replace(pattern, to))];
  const found = candidates.find((candidate) => Object.hasOwn(CHORD_SHAPES, candidate));
  return found ? [...CHORD_SHAPES[found]] : null;
}
