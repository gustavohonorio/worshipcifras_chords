// Transposição de cifras. Lógica pura: sem React, Firestore ou APIs do navegador.
import { normalizeLineBreaks, tokenizeSong } from './tokenize.js';

const NOTE_INDEX = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
  // Enarmônicos menos comuns
  Cb: 11, Fb: 4, 'E#': 5, 'B#': 0,
};

// Grafias das 12 notas. A escolha depende do tom em que os acordes serão exibidos.
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
// Tons sem acidentes (C e Am): grafia mais comum para acordes emprestados.
const NATURAL = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

// Índices das tônicas que usam bemóis na armadura.
const FLAT_MAJOR_KEYS = new Set([1, 3, 5, 8, 10]); // Db, Eb, F, Ab, Bb
const FLAT_MINOR_KEYS = new Set([0, 2, 3, 5, 7, 10]); // Cm, Dm, Ebm, Fm, Gm, Bbm

// Grafia para um tom (índice da tônica + menor/maior).
export const noteNamesForKey = (rootIndex, isMinor = false) => {
  if (rootIndex === (isMinor ? 9 : 0)) return NATURAL;
  return (isMinor ? FLAT_MINOR_KEYS : FLAT_MAJOR_KEYS).has(rootIndex) ? FLATS : SHARPS;
};

const mod12 = (n) => ((n % 12) + 12) % 12;

// Tom da música (ex.: "G", "Bb", "F#m"). Devolve { index, isMinor } ou null se inválido.
const parseTone = (tone) => {
  if (typeof tone !== 'string') return null;
  const match = tone.match(/^([A-G][#b]?)(m?)$/);
  if (!match || NOTE_INDEX[match[1]] === undefined) return null;
  return { index: NOTE_INDEX[match[1]], isMinor: match[2] === 'm' };
};

// Nomes de tom usados no seletor de tom do app.
const MAJOR_TONE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MINOR_TONE_NAMES = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];

// Todos os tons do seletor (maiores e menores), para escolher o tom de uma cifra.
export const TONE_NAMES = [...MAJOR_TONE_NAMES, ...MINOR_TONE_NAMES];

// O tom está num formato que a transposição entende (ex.: "G", "Bb", "F#m").
export const isValidTone = (tone) => parseTone(tone) !== null;

// Desloca um tom em `shift` semitons (ex.: transposeTone('C', -2) === 'Bb').
// Tom inválido volta inalterado.
export const transposeTone = (tone, shift) => {
  const parsed = parseTone(tone);
  if (!parsed) return tone;
  return (parsed.isMinor ? MINOR_TONE_NAMES : MAJOR_TONE_NAMES)[mod12(parsed.index + shift)];
};

// Acorde: tônica + sufixo (m, 7, 7M, maj7, sus4, add9, dim, º, 7(9), m7(b5), 7(9/13)...) + baixo
// opcional. Entre parênteses, a barra e a vírgula separam extensões (7(9/13), 7(b9,#11)) e não
// são baixo. Fora deles, a barra antes de número também é extensão (D7/9, G#m5-/7) e a barra
// invertida vale como barra (Bb\D). A tônica precisa ser maiúscula, para não confundir com palavras comuns.
const CHORD_REGEX = /^(?!.*\([^)]*[/\\][#b]?[0-9][^)]*$)([A-G][#b]?)((?:maj|min|dim|aug|sus|add|m|M|[0-9]|[#b+\-º°ø()]|\([0-9#b+\-/,]+\)|[/\\](?=[#b]?[0-9]))*)(?:([/\\])([A-G][#b]?))?$/;

export const isChord = (word) => CHORD_REGEX.test(word);

const transposeNote = (note, shift, names) => {
  const index = NOTE_INDEX[note];
  if (index === undefined) return note;
  return names[mod12(index + shift)];
};

// Transpõe um único acorde em `shift` semitons (positivo sobe, negativo desce),
// usando a grafia `names` (padrão: a de C maior). Palavras que não são acordes voltam inalteradas.
export const transposeChord = (chord, shift, names = NATURAL) => {
  const match = typeof chord === 'string' && chord.match(CHORD_REGEX);
  if (!match) return chord;
  const [, root, suffix, slash = '', bass] = match;
  const newRoot = transposeNote(root, shift, names);
  return `${newRoot}${suffix}${slash}${bass ? transposeNote(bass, shift, names) : ''}`;
};

// Capotraste no formato do seletor ("2º casa"). "Nenhum" ou valores inválidos contam como 0.
export const parseCapo = (capo) => {
  if (typeof capo !== 'string' || !capo.includes('º')) return 0;
  const frets = parseInt(capo.split('º')[0], 10);
  return Number.isFinite(frets) ? frets : 0;
};

// "E", "A" e "Em" em linhas que também têm letra são palavras ("E a vida", "Em teus braços"),
// não acordes. Mesmo critério usado na exibição (parseSong).
const isAmbiguousLyric = (word, trimmedLine) => {
  const lower = word.toLowerCase();
  return (lower === 'em' || lower === 'a' || lower === 'e') && trimmedLine.length > 8;
};

// Transpõe os acordes de uma linha preservando o espaçamento.
// Quando um acorde muda de tamanho (C -> C#), o espaço seguinte é ajustado para
// manter os próximos acordes alinhados com a letra, deixando sempre ao menos um espaço.
const transposeLine = (line, shift, names) => {
  const trimmedLine = line.trim();
  const words = trimmedLine ? trimmedLine.split(/\s+/) : [];
  const hasLyrics = !words.every(isChord);

  let drift = 0; // quantos caracteres a linha "andou" para a direita até aqui
  return line.replace(/(\s+)|(\S+)/g, (_, space, word) => {
    if (space) {
      if (drift === 0) return space;
      const length = Math.max(1, space.length - drift);
      drift -= space.length - length;
      return ' '.repeat(length);
    }
    if (!isChord(word) || (hasLyrics && isAmbiguousLyric(word, trimmedLine))) return word;
    const transposed = transposeChord(word, shift, names);
    drift += transposed.length - word.length;
    return transposed;
  });
};

/**
 * Transpõe a cifra de `originalTone` para `newTone` (o tom que vai soar) e devolve os
 * formatos de acorde a tocar com o capotraste na casa `capo`:
 *   acordeExibido = acordeOriginal + (newTone - originalTone) - capo
 * Ex.: música em C, capo na 2ª casa, mantendo o tom C -> formatos de Bb.
 * A grafia (sustenido ou bemol) segue o tom dos formatos exibidos; sem capotraste, um tom
 * escrito com acidente (ex.: "C#" ou "Db") define a grafia.
 * Sem deslocamento, o texto volta como foi escrito.
 * Trechos entre [] e "" não são alterados. Tom inválido devolve o texto sem transpor.
 */
export const transposeChords = (text, originalTone, newTone, capo) => {
  if (typeof text !== 'string') return '';
  text = normalizeLineBreaks(text);

  const from = parseTone(originalTone);
  const to = parseTone(newTone);
  if (from === null || to === null) return text;

  const capoFrets = parseCapo(capo);
  const shift = to.index - from.index - capoFrets;
  if (mod12(shift) === 0) return text;

  const accidental = capoFrets === 0 ? newTone[1] : null;
  const names = accidental === '#' ? SHARPS
    : accidental === 'b' ? FLATS
      : noteNamesForKey(mod12(from.index + shift), to.isMinor);

  return tokenizeSong(text)
    .map((token) => (token.type === 'chord'
      ? token.content.split('\n').map((line) => transposeLine(line, shift, names)).join('\n')
      : token.content))
    .join('');
};
