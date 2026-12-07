import { parseSong } from '../src/parseSong.js';

const chord = (text) => ({ type: 'chord', text });
const space = (text) => ({ type: 'space', text });
const lyric = (text) => ({ type: 'lyric', text });

describe('parseSong', () => {
  it('separa partes, linhas de acorde e letras', () => {
    const { lines, chords } = parseSong('[Intro]\nC  G/B\n"Senhor, eu te amo"');

    expect(lines).toEqual([
      { key: '0-0', type: 'part', text: '[Intro]' },
      { key: '1-1', type: 'chords', pieces: [chord('C'), space('  '), chord('G/B')], positioned: true },
      { key: '2-0', type: 'lyrics', text: 'Senhor, eu te amo', rawText: 'Senhor, eu te amo' },
    ]);
    expect(chords).toEqual(['C', 'G/B']);
  });

  it('converte "\\n" literal em quebra de linha', () => {
    const { lines } = parseSong('[A]\\nC');
    expect(lines.map((l) => l.type)).toEqual(['part', 'chords']);
  });

  it('ignora caracteres invisíveis de largura zero colados nos acordes', () => {
    const { lines, chords } = parseSong('​C9      D\n​  Eu olhei o meu dia\n​     D9      E4  E\n﻿A9  E');
    expect(lines.map((l) => l.type)).toEqual(['chords', 'mixed', 'chords', 'chords']);
    expect(lines[0].pieces).toEqual([chord('C9'), space('      '), chord('D')]);
    expect(lines[1].text).toBe('Eu olhei o meu dia');
    expect(chords).toEqual(['C9', 'D', 'D9', 'E4', 'E', 'A9']);
  });

  it('não cria linha vazia entre o acorde e a letra entre aspas, mas mantém as linhas em branco do texto', () => {
    const { lines } = parseSong('"Me arrebatou"\nG5(7M) \n"Me arrebatou"\nD9 \n\n"Eu quero"\n[Refrão]\nBm');
    expect(lines.map((l) => l.type)).toEqual([
      'lyrics', 'chords', 'lyrics', 'chords', 'mixed', 'lyrics', 'part', 'chords',
    ]);
  });

  it('mantém o texto antes de uma parte na mesma linha', () => {
    const { lines } = parseSong('G [x2]');
    expect(lines.map((l) => l.type)).toEqual(['chords', 'part']);
  });

  it('preserva os espaços originais da linha de acordes', () => {
    const { lines } = parseSong('   Am     F7M ');
    expect(lines[0]).toEqual({
      key: '0-0',
      type: 'chords',
      pieces: [space('   '), chord('Am'), space('     '), chord('F7M'), space(' ')],
      positioned: true,
    });
  });

  describe('posição dos acordes (positioned)', () => {
    const positioned = (text) => parseSong(text).lines.filter((l) => l.type === 'chords').map((l) => l.positioned);

    it('tem posição quando há 2 ou mais espaços entre acordes', () => {
      expect(positioned('Bm7(11)       A4\n"Senhor, o Teu amor"')).toEqual([true]);
    });

    it('tem posição quando a linha começa com espaço', () => {
      expect(positioned('      D/F#\n"Me arrebatou"')).toEqual([true]);
    });

    it('não tem posição com os acordes juntos no começo da linha', () => {
      expect(positioned('Bm7(11) A4 \n"Senhor, o Teu amor"\nD/F#\n"Me arrebatou"')).toEqual([false, false]);
    });

    it('espaços só no fim da linha não contam', () => {
      expect(positioned('G Am   \n"Onde eu possa estar"')).toEqual([false]);
    });

    it('não vale para o trecho que continua a linha de uma parte ou letra', () => {
      expect(positioned('[Intro]  G   D\n"Letra"')).toEqual([false]);
      expect(positioned('"Letra"   G   D\n"Letra"')).toEqual([false]);
    });

    it('vale no formato do robô (letra entre aspas, acordes acima)', () => {
      expect(positioned('[Intro]\nG  D\n"Letra"\n  C    G\n"Outra letra"')).toEqual([true, true]);
    });
  });

  it('guarda a letra entre aspas com os espaços em rawText', () => {
    const { lines } = parseSong('   C\n"  Me arrebatou  "');
    expect(lines[1]).toEqual({ key: '1-0', type: 'lyrics', text: 'Me arrebatou', rawText: '  Me arrebatou  ' });
  });

  it('remove espaços nas pontas de partes e letras', () => {
    const { lines } = parseSong('"  letra  "');
    expect(lines[0].text).toBe('letra');
  });

  it('separa letras com várias linhas', () => {
    const { lines } = parseSong('"linha 1\nlinha 2"');
    expect(lines).toEqual([
      { key: '0-0', type: 'lyrics', text: 'linha 1', rawText: 'linha 1' },
      { key: '0-1', type: 'lyrics', text: 'linha 2', rawText: 'linha 2' },
    ]);
  });

  it('classifica linhas com acordes e outras palavras como mistas', () => {
    const { lines, chords } = parseSong('Intro: C  D');
    expect(lines[0]).toEqual({
      key: '0-0',
      type: 'mixed',
      text: 'Intro: C  D',
      pieces: [lyric('Intro:'), space(' '), chord('C'), space('  '), chord('D')],
      lyricWords: [
        { text: 'Intro:', isChord: false },
        { text: 'C', isChord: true },
        { text: 'D', isChord: true },
      ],
    });
    expect(chords).toEqual(['C', 'D']);
  });

  it('trata "em", "a" e "e" como letra em linhas mistas longas', () => {
    const { lines, chords } = parseSong('Senhor em ti C');
    expect(lines[0].pieces).toEqual([
      lyric('Senhor'), space(' '), lyric('em'), space(' '), lyric('ti'), space(' '), chord('C'),
    ]);
    expect(lines[0].lyricWords.map((w) => w.isChord)).toEqual([false, false, false, true]);
    expect(chords).toEqual(['C']);
  });

  it('trata "Em" e "E" como acorde em linhas só de acordes', () => {
    const { lines, chords } = parseSong('Em    E     A     C');
    expect(lines[0].type).toBe('chords');
    expect(chords).toEqual(['Em', 'E', 'A', 'C']);
  });

  it('lista cada acorde uma vez, na ordem em que aparece', () => {
    const { chords } = parseSong('G D\nEm C\nG D\n"letra"\nC Am7');
    expect(chords).toEqual(['G', 'D', 'Em', 'C', 'Am7']);
  });

  it('não lista acordes de partes nem de letras', () => {
    const { chords } = parseSong('[Intro C]\n"C D E"');
    expect(chords).toEqual([]);
  });

  it('reconhece extensões e baixo', () => {
    const { chords } = parseSong('C7M Dsus4 Asus2 Gadd9 A9 Bbm7 C#m/G#');
    expect(chords).toEqual(['C7M', 'Dsus4', 'Asus2', 'Gadd9', 'A9', 'Bbm7', 'C#m/G#']);
  });

  it('reconhece extensões entre parênteses, com sinais e diminutos (os mesmos acordes da transposição)', () => {
    const { lines, chords } = parseSong('C7(9)  F#m7(11)  F7+  G4(6)  Bm7(5-)  Aº  D#°  E7M(9)  A9(7)/G');
    expect(lines[0].type).toBe('chords');
    expect(chords).toEqual(['C7(9)', 'F#m7(11)', 'F7+', 'G4(6)', 'Bm7(5-)', 'Aº', 'D#°', 'E7M(9)', 'A9(7)/G']);
  });

  it('em linha mista, destaca o acorde estendido e mantém as palavras como letra', () => {
    const { lines } = parseSong('Intro: F7+ G4(6) Solo');
    expect(lines[0].pieces.filter((piece) => piece.type !== 'space')).toEqual([
      lyric('Intro:'), chord('F7+'), chord('G4(6)'), lyric('Solo'),
    ]);
  });

  it('devolve estrutura vazia para texto vazio', () => {
    expect(parseSong('')).toEqual({ lines: [], chords: [] });
  });
});
