import { transposeChords, transposeChord, transposeTone, parseCapo, isChord } from '../src/transpose.js';
import { parseSong } from '../src/parseSong.js';

describe('barra antes de número, invertida e solta', () => {
  it.each(['D7/9', 'E7/9+', 'G#m5-/7', 'Em7/9/11', 'G6/9/B', 'Bb\\D'])('%s é acorde', (chord) => expect(isChord(chord)).toBe(true));
  it.each([['D7/9', 'E7/9'], ['G6/9/B', 'A6/9/C#'], ['Bb\\D', 'C\\E']])(
    '%s sobe um tom para %s', (chord, up) => expect(transposeChord(chord, 2)).toBe(up));
  it.each(['/9', 'D/x', 'Deus/9', 'D//F#'])('%s não é acorde', (word) => expect(isChord(word)).toBe(false));
});

describe('transposeChords', () => {
  describe('subir e descer semitons', () => {
    it('sobe um tom (C -> D)', () => {
      expect(transposeChords('C F G Am', 'C', 'D')).toBe('D G A Bm');
    });

    it('desce semitons (D -> C)', () => {
      expect(transposeChords('D G A Bm', 'D', 'C')).toBe('C F G Am');
    });

    it('dá a volta na escala nos dois sentidos', () => {
      expect(transposeChords('B', 'C', 'C#')).toBe('C');
      expect(transposeChords('C', 'C', 'B')).toBe('B');
      expect(transposeChords('G', 'C', 'A')).toBe('E');
    });

    it('mantém o texto quando o tom não muda', () => {
      expect(transposeChords('C G/B Am7', 'C', 'C')).toBe('C G/B Am7');
    });

    it('aceita tom de origem e destino menores', () => {
      expect(transposeChords('Am Dm E7', 'Am', 'Cm')).toBe('Cm Fm G7');
    });
  });

  describe('sustenidos e bemóis', () => {
    it('transpõe acordes com sustenido', () => {
      expect(transposeChords('F#m C#', 'A', 'B')).toBe('G#m D#');
    });

    it('aceita tons com bemol', () => {
      expect(transposeChords('Bb   F', 'Bb', 'C')).toBe('C    G');
      expect(transposeChords('Bbm', 'Bbm', 'Bm')).toBe('Bm');
    });

    it('usa bemóis em tons com bemol na armadura', () => {
      expect(transposeChords('C   F   G', 'C', 'Eb')).toBe('Eb  Ab  Bb');
      expect(transposeChords('G D Em C', 'G', 'F')).toBe('F C Dm Bb');
      expect(transposeChords('Am  Dm  E7', 'Am', 'Gm')).toBe('Gm  Cm  D7');
      expect(transposeChords('Bb   Eb   Ab', 'F', 'Ab')).toBe('Db   Gb   B');
    });

    it('usa sustenidos em tons com sustenido na armadura', () => {
      expect(transposeChords('C   F   G', 'C', 'E')).toBe('E   A   B');
      expect(transposeChords('C Am F G', 'C', 'A')).toBe('A F#m D E');
      expect(transposeChords('Bb   Eb   Ab', 'F', 'G')).toBe('C    F    A#');
    });

    it('em C e Am usa a grafia mais comum (C#, Eb, F#, Ab, Bb)', () => {
      expect(transposeChords('D   G#  A#  F', 'D', 'C')).toBe('C   F#  Ab  Eb');
    });

    it('respeita o acidente do tom escolhido (C# usa sustenido, Db usa bemol)', () => {
      expect(transposeChords('C   F   G', 'C', 'C#')).toBe('C#  F#  G#');
      expect(transposeChords('C   F   G', 'C', 'Db')).toBe('Db  Gb  Ab');
    });
  });

  describe('acordes com baixo', () => {
    it('transpõe a tônica e o baixo', () => {
      expect(transposeChords('G/B', 'G', 'A')).toBe('A/C#');
      expect(transposeChords('D/F#', 'D', 'C')).toBe('C/E');
      expect(transposeChords('C#m7/G#', 'E', 'F')).toBe('Dm7/A');
      expect(transposeChords('Am/G', 'C', 'D')).toBe('Bm/A');
    });
  });

  describe('extensões', () => {
    it.each([
      ['Am7', 'Bm7'],
      ['C7M', 'D7M'],
      ['Csus4', 'Dsus4'],
      ['C9', 'D9'],
      ['Cadd9', 'Dadd9'],
      ['Cmaj7', 'Dmaj7'],
      ['CM7', 'DM7'],
      ['Cdim7', 'Ddim7'],
      ['Cº', 'Dº'],
      ['C7sus4', 'D7sus4'],
      ['C7(9)', 'D7(9)'],
      ['A7M(9)', 'B7M(9)'],
      ['Bm7(b5)', 'C#m7(b5)'],
      ['C7(#11)/E', 'D7(#11)/F#'],
    ])('%s -> %s (C -> D)', (chord, expected) => {
      expect(transposeChords(chord, 'C', 'D')).toBe(expected);
    });
  });

  describe('capotraste', () => {
    // acordeExibido = acordeOriginal + transposição - capo
    it.each([
      ['Nenhum', 'C', 'C'], // sem capo e sem transposição
      ['2º casa', 'C', 'Bb'], // capo 2, sem transposição
      ['2º casa', 'D', 'C'], // capo 2, transposição +2
      ['3º casa', 'C', 'A'], // capo 3, sem transposição
    ])('música em C, capo %s, tom %s -> %s', (capo, tone, expected) => {
      expect(transposeChords('C', 'C', tone, capo)).toBe(expected);
    });

    it('exibe os formatos a tocar com o capotraste', () => {
      expect(transposeChords('G   D/F#  Em  C', 'G', 'G', '2º casa')).toBe('F   C/E   Dm  Bb');
      expect(transposeChords('Am  F  C  G', 'Am', 'Am', '5º casa')).toBe('Em  C  G  D');
    });

    it('com capotraste a grafia segue o tom dos formatos exibidos', () => {
      // Soa em A com capo 1 -> formatos de Ab (bemóis)
      expect(transposeChords('A   D   E', 'A', 'A', '1º casa')).toBe('Ab  Db  Eb');
      // Soa em Bb com capo 3 -> formatos de G (sustenidos)
      expect(transposeChords('Bb  Gm  F/A', 'Bb', 'Bb', '3º casa')).toBe('G   Em  D/F#');
    });

    it('funciona ao cruzar a oitava em capos altos', () => {
      expect(transposeChords('C', 'C', 'C', '8º casa')).toBe('E');
      expect(transposeChords('C#m', 'C#m', 'C#m', '8º casa')).toBe('Fm');
    });

    it('ignora capotraste "Nenhum", vazio ou ausente', () => {
      expect(transposeChords('C', 'C', 'D', 'Nenhum')).toBe('D');
      expect(transposeChords('C', 'C', 'D', '')).toBe('D');
      expect(transposeChords('C', 'C', 'D')).toBe('D');
    });
  });

  describe('estrutura e espaçamento', () => {
    it('não altera partes [] nem letras ""', () => {
      const text = '[Intro C]\nC G\n"Em teus braços, C"';
      expect(transposeChords(text, 'C', 'D')).toBe('[Intro C]\nD A\n"Em teus braços, C"');
    });

    it('converte "\\n" literal em quebra de linha', () => {
      expect(transposeChords('C\\nG', 'C', 'D')).toBe('D\nA');
    });

    it('transpõe acordes com caractere invisível de largura zero colado', () => {
      expect(transposeChords('​C9      D\n​  Eu olhei', 'C', 'D')).toBe('D9      E\n  Eu olhei');
    });

    it('preserva o espaçamento entre acordes', () => {
      expect(transposeChords('  C     G/B   Am', 'C', 'D')).toBe('  D     A/C#  Bm');
    });

    it('compensa a mudança de tamanho do acorde para manter o alinhamento', () => {
      expect(transposeChords('C   G   Am', 'C', 'C#')).toBe('C#  G#  A#m');
      expect(transposeChords('C#  G#  A#m', 'C#', 'C')).toBe('C   G   Am');
    });

    it('mantém ao menos um espaço entre acordes', () => {
      expect(transposeChords('C G Am', 'C', 'C#')).toBe('C# G# A#m');
    });

    it('preserva o espaço antes de uma letra entre aspas', () => {
      expect(transposeChords('C "letra"', 'C', 'D')).toBe('D "letra"');
    });

    it('não transpõe palavras que não são acordes', () => {
      expect(transposeChords('C x2 Fim', 'C', 'D')).toBe('D x2 Fim');
    });

    it('não transpõe "E", "A" e "Em" usados como palavra em linhas com letra', () => {
      expect(transposeChords('E a vida é tua  C', 'C', 'D')).toBe('E a vida é tua  D');
      expect(transposeChords('Em teus braços  G', 'G', 'A')).toBe('Em teus braços  A');
      expect(transposeChords('Senhor, A ti  C', 'C', 'D')).toBe('Senhor, A ti  D');
    });

    it('transpõe "E", "A" e "Em" em linhas só de acordes', () => {
      expect(transposeChords('E    A    Em   C', 'C', 'D')).toBe('F#   B    F#m  D');
    });

    it('sem mudança de tom nem capotraste, devolve a cifra como foi escrita', () => {
      expect(transposeChords('A#  D#m  Gb', 'C', 'C')).toBe('A#  D#m  Gb');
      expect(transposeChords('A#  D#m  Gb', 'C', 'D', '2º casa')).toBe('A#  D#m  Gb');
    });
  });

  describe('entradas inválidas', () => {
    it('devolve o texto sem transpor quando o tom é inválido', () => {
      expect(transposeChords('C G', 'H', 'D')).toBe('C G');
      expect(transposeChords('C G', 'C', '')).toBe('C G');
      expect(transposeChords('C G', undefined, 'D')).toBe('C G');
      expect(transposeChords('C\\nG', 'C', 'xx')).toBe('C\nG');
    });

    it('devolve string vazia quando não há texto', () => {
      expect(transposeChords(undefined, 'C', 'D')).toBe('');
      expect(transposeChords(null, 'C', 'D')).toBe('');
      expect(transposeChords('', 'C', 'D')).toBe('');
    });

    it('ignora capotraste mal formatado', () => {
      expect(transposeChords('C', 'C', 'D', 'º casa')).toBe('D');
      expect(transposeChords('C', 'C', 'D', 3)).toBe('D');
    });

    it('não transpõe acordes em minúsculas', () => {
      expect(transposeChords('am c', 'C', 'D')).toBe('am c');
    });
  });
});

describe('transposeChord', () => {
  it('aceita deslocamentos negativos e maiores que uma oitava', () => {
    expect(transposeChord('C', -1)).toBe('B');
    expect(transposeChord('C', 14)).toBe('D');
    expect(transposeChord('C', -13)).toBe('B');
  });

  it('devolve palavras que não são acordes sem alteração', () => {
    expect(transposeChord('Senhor', 2)).toBe('Senhor');
  });
});

describe('parseCapo', () => {
  it('lê o número de casas do seletor', () => {
    expect(parseCapo('3º casa')).toBe(3);
    expect(parseCapo('Nenhum')).toBe(0);
    expect(parseCapo(null)).toBe(0);
  });
});

describe('isChord', () => {
  it.each(['C', 'C#m7', 'Bb/D', 'G7M(9)', 'Cmaj7', 'Asus4'])('%s é acorde', (word) => {
    expect(isChord(word)).toBe(true);
  });

  it.each(['Senhor', 'Deus', 'Amém', 'c', 'H7', 'x2', '[Intro]', '(2x)', 'C/', 'Bb7(9/13'])('%s não é acorde', (word) => {
    expect(isChord(word)).toBe(false);
  });

  it.each(['Bb7(9/13)', 'G7(b9/#11)/B', 'C7(9,11)'])('%s: barra e vírgula entre parênteses separam extensões', (word) => {
    expect(isChord(word)).toBe(true);
  });

  it('transpõe a tônica e o baixo, sem tocar nas extensões entre parênteses', () => {
    expect(transposeChord('Bb7(9/13)', 2)).toBe('C7(9/13)');
    expect(transposeChord('G7(b9/#11)/B', 2)).toBe('A7(b9/#11)/C#');
  });

  it('linha com 7(9/13) é linha de acordes, não mista', () => {
    expect(parseSong('F6/D# Dm7 F/C Bb7(9/13)').lines[0].type).toBe('chords');
  });
});

describe('transposeTone', () => {
  it('desloca o tom usando os nomes do seletor de tom', () => {
    expect(transposeTone('C', -2)).toBe('Bb');
    expect(transposeTone('C', 2)).toBe('D');
    expect(transposeTone('G#m', 1)).toBe('Am');
    expect(transposeTone('Am', 1)).toBe('Bbm');
    expect(transposeTone('E', 2)).toBe('F#');
  });

  it('devolve tom inválido sem alteração', () => {
    expect(transposeTone('', 2)).toBe('');
    expect(transposeTone(undefined, 2)).toBe(undefined);
  });
});
