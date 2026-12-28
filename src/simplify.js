// Cifra simplificada: a mesma música com acordes mais fáceis de tocar. Lógica pura.
//
// Duas ideias, usadas juntas pelo app:
// - simplifyChords: cada acorde vira o maior ou menor básico (C9 -> C, Am7 -> Am, D/F# -> D);
// - easyCapo: a casa do capotraste que troca pestanas por formas abertas sem mudar o tom que soa.
import { chordTones } from './voicings.js';
import { normalizeLineBreaks, tokenizeSong } from './tokenize.js';
import { isChord, transposeChord } from './transpose.js';

const NOTE_INDEX = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11, Fb: 4, 'E#': 5, 'B#': 0,
};
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const mod12 = (n) => ((n % 12) + 12) % 12;

const rootOf = (chord) => chord.match(/^[A-G][#b]?/)[0];

// Outra tônica, `shift` semitons acima, na grafia (sustenido ou bemol) da original.
const moveRoot = (root, shift) => (root[1] === 'b' ? FLATS : SHARPS)[mod12(NOTE_INDEX[root] + shift)];

// Terça do acorde: 'm' (menor), 'M' (maior) ou null (4ª, 2ª e 5ª não dizem).
const thirdOf = (chord) => {
  const info = chordTones(chord);
  if (!info) return /^[A-G][#b]?m(?!aj)/.test(chord) ? 'm' : 'M';
  const intervals = info.tones.map(({ interval }) => interval);
  if (intervals.includes(3)) return 'm';
  if (intervals.includes(4)) return 'M';
  return intervals.includes(10) ? 'M' : null; // E7sus4 prepara, como o E7
};

/**
 * O acorde básico no lugar de `chord`: maior ou menor, sem extensões nem baixo trocado.
 * - meio-diminuto: o menor uma 3ª menor acima, que tem as mesmas notas de cima (Bm7(5-) -> Dm);
 * - diminuto: a dominante com as mesmas notas, uma 3ª maior abaixo (C#º -> A7, G#º -> E7);
 * - sem terça (4, 2, 5): maior, ou menor se `minorIfOpen`.
 * O que não é acorde volta inalterado.
 */
export const simplifyChord = (chord, { minorIfOpen = false } = {}) => {
  if (typeof chord !== 'string' || !isChord(chord)) return chord;
  const root = rootOf(chord);
  const intervals = chordTones(chord)?.tones.map(({ interval }) => interval) || [];
  if (intervals.includes(3) && intervals.includes(6) && !intervals.includes(7)) {
    return intervals.includes(10) ? `${moveRoot(root, 3)}m` : `${moveRoot(root, -4)}7`;
  }
  const third = thirdOf(chord);
  return third === 'm' || (third === null && minorIfOpen) ? `${root}m` : root;
};

// Acordes do texto, na ordem (repetidos inclusive).
const chordsOf = (text) => tokenizeSong(normalizeLineBreaks(text))
  .filter(({ type }) => type === 'chord')
  .flatMap(({ content }) => content.split('\n'))
  .flatMap((line) => {
    const words = line.match(/\S+/g) || [];
    const hasLyrics = !words.every(isChord);
    return words.filter((word) => isChord(word) && !(hasLyrics && isAmbiguousLyric(word, line.trim())));
  });

// Mesmo critério da transposição: "E", "A" e "Em" no meio da letra são palavras.
const isAmbiguousLyric = (word, trimmedLine) => /^(em|a|e)$/i.test(word) && trimmedLine.length > 8;

// Graus menores do tom (para acordes sem terça que a música não resolve).
const isMinorDegree = (root, tone) => {
  const match = typeof tone === 'string' && tone.match(/^([A-G][#b]?)(m?)$/);
  if (!match || NOTE_INDEX[match[1]] === undefined) return false;
  const degree = mod12(NOTE_INDEX[root] - NOTE_INDEX[match[1]]);
  return (match[2] ? [0, 5, 7] : [2, 4, 9]).includes(degree);
};

const simplifyLine = (line, simple) => {
  const words = line.match(/\S+/g) || [];
  if (!words.some(isChord)) return line;
  const chordsOnly = words.every(isChord);
  // Com posição, cada acorde fica na coluna dele (sobre a sílaba); sem, os espaços não mudam.
  const positioned = /^\s+\S/.test(line) || /\S\s{2,}\S/.test(line);
  const trimmedLine = line.trim();
  const pieces = line.match(/\s+|\S+/g);
  let result = '';
  let column = 0; // coluna do pedaço no texto original
  let last = null; // último acorde: { from, to }
  pieces.forEach((piece) => {
    const start = column;
    column += piece.length;
    if (/^\s/.test(piece)) {
      if (!positioned) result += piece;
      return;
    }
    const chord = isChord(piece) && (chordsOnly || !isAmbiguousLyric(piece, trimmedLine));
    const next = chord ? simple(piece) : piece;
    // "G G4 G" e "D D/F#" viram um acorde só; o acorde repetido de propósito ("G G") fica.
    const repeated = chordsOnly && last && last.to === next && last.from !== piece;
    if (chord) last = { from: piece, to: next };
    if (repeated) {
      if (!positioned) result = result.trimEnd();
      return;
    }
    if (positioned) result = result.padEnd(result ? Math.max(start, result.length + 1) : start);
    result += next;
  });
  return result;
};

/**
 * A cifra com os acordes simplificados (ver simplifyChord), sem mexer na letra, nas partes nem na
 * coluna dos acordes. `tone` é o tom dos acordes escritos: decide se um acorde sem terça é maior
 * ou menor quando a música não tem o mesmo acorde com terça.
 */
export const simplifyChords = (text, tone) => {
  if (typeof text !== 'string') return '';
  const clean = normalizeLineBreaks(text);
  const thirds = new Map(); // tônica -> Set de 'm' e 'M'
  chordsOf(clean).forEach((chord) => {
    const third = thirdOf(chord);
    const root = NOTE_INDEX[rootOf(chord)];
    if (third) thirds.set(root, (thirds.get(root) || new Set()).add(third));
  });
  const simple = (chord) => {
    const root = rootOf(chord);
    const seen = thirds.get(NOTE_INDEX[root]);
    const minorIfOpen = seen?.size === 1 ? seen.has('m') : isMinorDegree(root, tone);
    return simplifyChord(chord, { minorIfOpen });
  };
  return tokenizeSong(clean)
    .map(({ type, content }) => (type === 'chord'
      ? content.split('\n').map((line) => simplifyLine(line, simple)).join('\n')
      : content))
    .join('');
};

// Formas abertas, sem pestana. O resto pede pestana.
const OPEN_SHAPES = new Set(['C', 'D', 'E', 'G', 'A', 'Am', 'Dm', 'Em', 'A7', 'B7', 'C7', 'D7', 'E7', 'G7']);
const MAX_EASY_CAPO = 5; // acima disso o braço fica curto e o som, fino
const CAPO_COST = 0.01; // na dúvida, a casa mais baixa
const MIN_GAIN = 0.1; // só troca o capotraste se tirar pelo menos 1 pestana em cada 10 acordes

/**
 * Casa do capotraste (0 a 5) que deixa a cifra com menos pestanas, mantendo o tom que soa.
 * `text` tem os acordes como estão escritos agora, com o capotraste na casa `current`; sem ganho
 * que valha a troca, devolve `current`.
 */
export const easyCapo = (text, tone, current = 0) => {
  const chords = chordsOf(simplifyChords(text, tone));
  if (chords.length === 0) return current;
  const cost = (capo) => chords
    .filter((chord) => !OPEN_SHAPES.has(transposeChord(chord, current - capo))).length / chords.length
    + capo * CAPO_COST;
  let best = 0;
  for (let capo = 1; capo <= MAX_EASY_CAPO; capo += 1) if (cost(capo) < cost(best)) best = capo;
  return cost(current) - cost(best) >= MIN_GAIN ? best : current;
};
