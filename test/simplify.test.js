import { easyCapo, simplifyChord, simplifyChords } from '../src/simplify.js';
import { parseSong } from '../src/parseSong.js';
import { transposeChords } from '../src/transpose.js';

describe('simplifyChord', () => {
  it.each([
    ['C', 'C'], ['C9', 'C'], ['Cadd9', 'C'], ['C7M', 'C'], ['Cmaj7', 'C'], ['G7', 'G'], ['F7+', 'F'],
    ['D/F#', 'D'], ['Bb7(9/13)', 'Bb'], ['A4', 'A'], ['Dsus2', 'D'], ['E5', 'E'], ['C+', 'C'],
    ['Am7', 'Am'], ['D7/9', 'D'], ['Dm9/7', 'Dm'], ['B7/4', 'B'], ['Bb\\D', 'Bb'], ['G#m5-/7', 'Bm'], ['F#m7(11)', 'F#m'], ['Am/G', 'Am'], ['Em7(9)', 'Em'],
  ])('%s vira %s', (chord, simple) => expect(simplifyChord(chord)).toBe(simple));

  it('meio-diminuto e diminuto viram o acorde fácil com as mesmas notas', () => {
    expect(simplifyChord('Bm7(5-)')).toBe('Dm');
    expect(simplifyChord('F#m7(b5)')).toBe('Am');
    expect(simplifyChord('C#º')).toBe('A7');
    expect(simplifyChord('G#dim')).toBe('E7');
    expect(simplifyChord('Ebº')).toBe('B7');
  });

  it('o que não é acorde volta igual', () => expect(simplifyChord('Santo')).toBe('Santo'));
});

describe('simplifyChords', () => {
  it('mantém cada acorde na coluna dele, mesmo mais curto', () => {
    const text = '     G7M(9)        D/F#   Em7\n"Santo é o Senhor Deus poderoso"';
    const [before] = text.split('\n');
    const [after, lyric] = simplifyChords(text, 'G').split('\n');
    expect(after.indexOf('G')).toBe(before.indexOf('G'));
    expect(after.indexOf('D')).toBe(before.indexOf('D/F#'));
    expect(after.indexOf('Em')).toBe(before.indexOf('Em7'));
    expect(lyric).toBe('"Santo é o Senhor Deus poderoso"');
  });

  it('junta os acordes que ficaram iguais, sem mexer na posição dos outros', () => {
    expect(simplifyChords('G4  G   D/F#  Em', 'G')).toBe('G       D     Em');
    expect(simplifyChords('G G4 G C', 'G')).toBe('G C');
    expect(simplifyChords('G G C9', 'G')).toBe('G G C');
  });

  it('linha sem posição continua sem posição (não abre buracos na letra)', () => {
    const text = 'C9 Am7 F7M\n"Santo"';
    expect(simplifyChords(text, 'C')).toBe('C Am F\n"Santo"');
    expect(parseSong(simplifyChords(text, 'C')).lines[0].positioned).toBe(false);
  });

  it('acorde sem terça segue a música e, sem pista, o tom', () => {
    expect(simplifyChords('A4 Am G', 'C')).toBe('Am G');
    expect(simplifyChords('D4 D G', 'C')).toBe('D G');
    expect(simplifyChords('C A5 G', 'C')).toBe('C Am G');
    expect(simplifyChords('G4 C', 'C')).toBe('G C');
    expect(simplifyChords('C E7sus4 F', 'C')).toBe('C E F');
  });

  it('não toca nas partes, na letra nem no compasso', () => {
    expect(simplifyChords('[Intro C9] C9 | C4 |', 'C')).toBe('[Intro C9] C  | C  |');
    expect(simplifyChords('"Am7 na letra"', 'C')).toBe('"Am7 na letra"');
  });

  it('é idempotente e aceita texto vazio', () => {
    const once = simplifyChords('  Bm7(5-)  E7(b9)   Am7/G\n"la la la"', 'Am');
    expect(simplifyChords(once, 'Am')).toBe(once);
    expect(simplifyChords(null)).toBe('');
  });
});

describe('easyCapo', () => {
  it('tons com muita pestana ganham capotraste e formas abertas', () => {
    expect(easyCapo('B F# G#m E', 'B')).toBe(4); // formas de G
    expect(easyCapo('Bb F Gm Eb', 'Bb')).toBe(3); // formas de G
    expect(easyCapo('Eb Bb Cm Ab', 'Eb')).toBe(1); // formas de D
  });

  it('o som não muda: as formas com o capotraste são as mesmas da transposição', () => {
    const capo = easyCapo('B F# G#m E', 'B');
    expect(transposeChords('B F# G#m E', 'B', 'B', `${capo}º casa`).split(/\s+/)).toEqual(['G', 'D', 'Em', 'C']);
  });

  it('cifra já fácil fica como está, com ou sem capotraste', () => {
    expect(easyCapo('G D/F# Em7 C9', 'G')).toBe(0);
    expect(easyCapo('G D Em C', 'G', 2)).toBe(2);
    expect(easyCapo('C G Am C G Am C G Am C G F', 'C')).toBe(0); // um F só não vale a troca
  });

  it('parte do capotraste em que a cifra está', () => {
    // Formas de F# com capo 1: soa em G, que é fácil sem capotraste.
    expect(easyCapo('F# C# D#m B', 'F#', 1)).toBe(0);
  });

  it('sem acordes, mantém', () => expect(easyCapo('"só letra"', 'C', 3)).toBe(3));
});
