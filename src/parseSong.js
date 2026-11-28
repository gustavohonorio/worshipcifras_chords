// Interpretação do texto da cifra em estrutura de dados. Lógica pura: sem React,
// Firestore ou APIs do navegador. A renderização fica em formatSong.jsx.
import { normalizeLineBreaks, tokenizeSong } from './tokenize.js';
import { isChord } from './transpose.js';

const SIMPLE_CHORD = /^[A-G]([#b])?(maj|min|dim|aug|sus[2|4]?|add[0-9]+|m|M|7M|[0-9]+)?([0-9]+)?(\/[A-G]([#b])?)?$/i;

// Critério de "acorde" usado na exibição da cifra (destaque e lista de acordes):
// - o critério simples, que aceita minúsculas ("am", "d7");
// - tudo o que a transposição reconhece (isChord): extensões entre parênteses e com sinais,
//   como C7(9), F#m7(11), F7+, G4(6), Bm7(5-) e Aº. Esses acordes já eram transpostos, mas
//   apareciam sem destaque, como texto.
export const isDisplayChord = (word) => SIMPLE_CHORD.test(word) || isChord(word);

// "em", "a" e "e" em linhas longas são tratados como letra, não como acorde.
const isAmbiguousLyric = (word, trimmedLine) => {
  const lower = word.toLowerCase();
  return (lower === 'em' || lower === 'a' || lower === 'e') && trimmedLine.length > 8;
};

// A linha de acordes tem posição (os espaços põem cada acorde sobre a sílaba) quando começa
// com espaço ou tem 2 ou mais espaços entre dois acordes. Um acorde só, no começo da linha,
// não conta: não dá para saber se ele está no lugar. Só vale para uma linha inteira do texto:
// um trecho que continua a linha de uma parte ou letra (ex.: "[Intro] G  D") não começa na
// coluna 0.
const isPositioned = (line, isWholeLine) => isWholeLine && (/^\s+\S/.test(line) || /\S\s{2,}\S/.test(line));

// Divide a linha em pedaços de espaço e de palavra, preservando os espaços originais.
const splitPieces = (line) => Array.from(line.matchAll(/(\s+)|(\S+)/g), (m) => (
  m[1] ? { type: 'space', text: m[1] } : { type: 'word', text: m[2] }
));

/**
 * Interpreta o texto da cifra.
 *
 * Retorna { lines, chords }:
 * - lines: uma entrada por linha, na ordem do texto. Cada uma tem `key` (identificador
 *   estável) e `type`:
 *   - 'part':   guia da música, ex.: "[Refrão]" (`text`, sem espaços nas pontas)
 *   - 'lyrics': letra entre aspas (`text`, sem as aspas e sem espaços nas pontas; `rawText`,
 *               sem as aspas e com os espaços, para alinhar com os acordes de cima)
 *   - 'chords': linha só com acordes (`pieces`: { type: 'space' | 'chord', text }, e
 *               `positioned`: os espaços da linha marcam a posição dos acordes; ver isPositioned)
 *   - 'mixed':  linha com acordes e outras palavras (`pieces`: { type: 'space' | 'chord' | 'lyric', text },
 *               e `lyricWords`: palavras da linha para a aba Letra, cada uma com `isChord`)
 * - chords: acordes distintos, na ordem em que aparecem.
 */
export const parseSong = (text) => {
  const lines = [];
  const chords = new Set();

  const tokens = tokenizeSong(normalizeLineBreaks(text));
  tokens.forEach((token, tokenIndex) => {
    const content = token.type === 'lyrics' ? token.content.slice(1, -1) : token.content;
    const fragments = content.split('\n');

    fragments.forEach((line, lineIndex) => {
      const key = `${tokenIndex}-${lineIndex}`;

      // Num bloco entre uma parte/letra e outra, o primeiro pedaço é o resto da linha
      // anterior (depois do "]" ou da aspa) e o último é o começo da linha seguinte (antes
      // do "[" ou da aspa). Vazios, não são linhas em branco de verdade: no formato com a
      // letra entre aspas, viravam uma linha vazia entre cada acorde e a letra de baixo.
      const isBoundary = (lineIndex === 0 && tokenIndex > 0)
        || (lineIndex === fragments.length - 1 && tokenIndex < tokens.length - 1);
      if (token.type === 'chord' && fragments.length > 1 && isBoundary && line.trim() === '') return;
      const trimmedLine = line.trim();

      if (token.type === 'part') {
        lines.push({ key, type: 'part', text: trimmedLine });
        return;
      }
      if (token.type === 'lyrics') {
        lines.push({ key, type: 'lyrics', text: trimmedLine, rawText: line });
        return;
      }

      const words = line.match(/\S+/g) || [];
      if (words.length > 0 && words.every(isDisplayChord)) {
        const pieces = splitPieces(line).map((piece) => (
          piece.type === 'space' ? piece : { type: 'chord', text: piece.text }
        ));
        pieces.forEach((piece) => piece.type === 'chord' && chords.add(piece.text));
        lines.push({ key, type: 'chords', pieces, positioned: isPositioned(line, !isBoundary) });
        return;
      }

      const pieces = splitPieces(line).map((piece) => {
        if (piece.type === 'space') return piece;
        const isChord = !isAmbiguousLyric(piece.text, trimmedLine) && isDisplayChord(piece.text);
        return { type: isChord ? 'chord' : 'lyric', text: piece.text };
      });
      pieces.forEach((piece) => piece.type === 'chord' && chords.add(piece.text));

      const lyricWords = trimmedLine.split(' ').filter((w) => w.trim().length > 0).map((w) => ({
        text: w,
        isChord: isDisplayChord(w) && !isAmbiguousLyric(w, trimmedLine),
      }));

      lines.push({ key, type: 'mixed', text: trimmedLine, pieces, lyricWords });
    });
  });

  return { lines, chords: Array.from(chords) };
};
