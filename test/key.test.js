// Detecção do tom (veio do worshipcifras_acervo, test/quality.test.js).
import { compareTone, detectKey, parseChordSymbol } from '../src/key.js';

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
