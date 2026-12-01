// Detecção do tom (veio do worshipcifras_acervo, test/quality.test.js).
import { analyzeKey, capoFrets, compareTone, detectKey, parseChordSymbol } from '../src/key.js';

describe('tom pelos acordes', () => {
  it('lê a qualidade dos acordes', () => {
    expect(parseChordSymbol('F#m7(b5)')).toEqual({ root: 6, quality: 'dim' });
    expect(parseChordSymbol('Bbm')).toEqual({ root: 10, quality: 'min' });
    expect(parseChordSymbol('C7M')).toEqual({ root: 0, quality: 'maj' });
    expect(parseChordSymbol('Gmaj7')).toEqual({ root: 7, quality: 'maj' });
    expect(parseChordSymbol('Asus4')).toEqual({ root: 9, quality: 'any' });
    expect(parseChordSymbol('Bº')).toEqual({ root: 11, quality: 'dim' });
    expect(parseChordSymbol('D/F#')).toEqual({ root: 2, quality: 'maj' });
    expect(parseChordSymbol('Aleluia')).toBeNull();
  });

  it('extensões com barra entre parênteses não são baixo', () => {
    expect(parseChordSymbol('Bb7(9/13)')).toEqual({ root: 10, quality: 'maj' });
    expect(parseChordSymbol('G7(b9/#11)/B')).toEqual({ root: 7, quality: 'maj' });
    expect(parseChordSymbol('Am7(9)')).toEqual({ root: 9, quality: 'min' });
  });

  it('detecta maior, menor e desempata relativos pela tônica', () => {
    expect(detectKey(['G', 'D/F#', 'Em', 'C', 'G', 'D/F#']).tone).toBe('G');
    expect(detectKey(['Am', 'F', 'C', 'G', 'Am', 'E', 'Am']).tone).toBe('Am');
    expect(detectKey(['Bb', 'F', 'Gm', 'Eb', 'Bb']).tone).toBe('Bb');
    expect(detectKey(['G', 'D'])).toBeNull();
  });

  it('não julga o tom com poucos acordes ou tom inválido', () => {
    expect(compareTone('G', ['G', 'D']).status).toBe('unknown');
    expect(compareTone('xyz', ['G', 'D', 'Em', 'C']).status).toBe('unknown');
    expect(compareTone('G', ['G', 'D', 'Em', 'C', 'G']).status).toBe('ok');
  });

  it('acusa o tom gravado que não bate (cifra em formas de C gravada como F)', () => {
    const seq = ['C', 'Dm', 'Am', 'G', 'C', 'Dm', 'Am', 'G', 'F', 'Am', 'G', 'C'];
    expect(compareTone('F', seq)).toMatchObject({ status: 'mismatch', detected: 'C' });
    expect(compareTone('Am', seq).status).toBe('relative');
  });
});

// Casos reais do catálogo (B7 do Instagram e D3 do acervo, 01/12/2026), em texto de cifra.
const cifra = (...parts) => parts.map(([name, chords]) => `[${name}]\n${chords}\n`).join('\n');

describe('tom pela abertura (v1.4.0)', () => {
  it('música que muda de tom no fim aceita o tom do começo', () => {
    // Milagre de Natal (Renascer Praise): começa em E e termina em F.
    const text = cifra(
      ['Intro', 'B/A A B/A E/G# B/A A B/A E/G# F#m7 B4'],
      ['Primeira Parte', 'E9 E/G# A9 E9 E/G# A9 C#m7 G#m7 A9 E/G# F#m7 E/G# A B A A9 F#m7 B4'],
      ['Refrão', 'E F#m7 E/G# A9 E/G# D7M B E9 F#m7 E/G# A C#m7 G#m7 A E/G# A B E'],
      ['Final', 'F Gm7 Am7 Bb F/A Eb7M C F Gm7 Am7 Bb Dm7 F/A Bb F/A Gm7 Am7 Bb C F'],
    );
    expect(compareTone('E', text).status).toBe('ok');
    expect(compareTone('C', text).status).toBe('mismatch');
    expect(analyzeKey(text)).toMatchObject({ tone: 'E', whole: expect.any(String) });
  });

  it('tom que perdeu o sustenido: F numa cifra em F#', () => {
    // Quem É Esse? (Julliany Souza): B C# D#m A#m e refrão em F#; termina mudando para Ab.
    const text = cifra(
      ['Primeira Parte', 'B C# A#m D#m B C# A#m D#m B C# A#m D#m G#m F#/A# B'],
      ['Refrão', 'F# D#m B G#m F#/C# C# F# D#m B G#m F#/C# C#'],
      ['Final', 'Ab Fm Db Eb Ab Fm Db Eb Cm Db Eb Ab'],
    );
    expect(compareTone('F#', text).status).toBe('ok');
    expect(compareTone('F', text).status).toBe('mismatch');
  });

  it('acordes que não cabem no tom gravado: correção de alta confiança', () => {
    // Primavera (Fernanda Brum): gravada em A, toda em Bb.
    const text = cifra(
      ['Intro', 'Bb Eb F Gm7 Eb F4 Bb Eb F Gm7 Eb F4'],
      ['Refrão', 'Bb Eb F Gm7 Eb F Bb Gm7 Eb F4 Bb'],
    );
    expect(compareTone('A', text)).toMatchObject({ status: 'mismatch', detected: 'Bb', confidence: 'high' });
  });

  it('IV ou V do sugerido fica com baixa confiança (pode ser a tônica real)', () => {
    // Cifra em C gravada em G (o V): não dá para corrigir sozinho.
    const text = cifra(['Refrão', 'C Dm G C Am Dm G C F Dm G C Dm G C']);
    const result = compareTone('G', text);
    expect(result).toMatchObject({ status: 'mismatch', detected: 'C', confidence: 'low' });
    expect(result.reason).toMatch(/IV ou o V/);
  });

  it('com capotraste, o catálogo grava o tom das formas', () => {
    // Emanuel (Isaías Saad): formas de C com capotraste na 5ª.
    const text = cifra(['Refrão', 'C Dm Am G C Dm Am G F Am G C Dm Am G C']);
    expect(compareTone('C', text, { capo: '5º casa' }).status).toBe('ok');
    const sounding = compareTone('F', text, { capo: '5º casa' });
    expect(sounding).toMatchObject({ status: 'mismatch', detected: 'C', confidence: 'low' });
    expect(sounding.reason).toMatch(/tom que soa|o que soa/);
  });

  it('maior x menor da mesma tônica fica com baixa confiança (A numa cifra em Am)', () => {
    const text = cifra(['Verso', 'Am F C G Am F C G Am Dm Em Am F G Am']);
    const result = compareTone('A', text);
    expect(result).toMatchObject({ status: 'mismatch', detected: 'Am', confidence: 'low' });
    expect(result.reason).toMatch(/mesma tônica/);
  });

  it('lê o capotraste em número ou texto', () => {
    expect(capoFrets('5º casa')).toBe(5);
    expect(capoFrets(2)).toBe(2);
    expect(capoFrets('')).toBe(0);
    expect(capoFrets(null)).toBe(0);
    expect(capoFrets('Nenhum')).toBe(0);
  });
});
