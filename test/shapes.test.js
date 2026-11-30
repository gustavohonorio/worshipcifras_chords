import { readFileSync } from 'node:fs';
import { chordShape } from '../src/index.js';
import { CHORD_SHAPES } from '../src/shapes-data.js';

describe('chordShape', () => {
  it('dá as formas do 6º ao 1º, como se lê "x32010"', () => {
    expect(chordShape('C')).toEqual(['x', 3, 2, 0, 1, 0]);
    expect(chordShape('G')).toEqual([3, 2, 0, 0, 0, 3]);
    expect(chordShape('Am7')).toEqual(['x', 0, 2, 0, 1, 0]);
    expect(chordShape('F#m')).not.toBeNull();
  });

  it('aceita 7M como sétima maior', () => {
    expect(chordShape('C7M')).toEqual(chordShape('Cmaj7'));
  });

  it('não inventa forma para extensão, baixo trocado ou suspensão', () => {
    for (const chord of ['C7(9)', 'Am7(9)', 'G/B', 'G4', 'C2', 'Bb7(9/13)', '', null, undefined, 'H']) {
      expect(chordShape(chord), String(chord)).toBeNull();
    }
  });

  it('devolve uma cópia: quem usa não altera a tabela', () => {
    const shape = chordShape('C');
    shape[0] = 9;
    expect(chordShape('C')[0]).toBe('x');
  });

  it('toda forma tem 6 cordas com casa válida e pelo menos 3 cordas soando', () => {
    for (const [name, frets] of Object.entries(CHORD_SHAPES)) {
      expect(frets, name).toHaveLength(6);
      for (const fret of frets) expect(fret === 'x' || (Number.isInteger(fret) && fret >= 0 && fret <= 15), name).toBe(true);
      expect(frets.filter((fret) => fret !== 'x').length, name).toBeGreaterThanOrEqual(3);
    }
  });

  it('a tabela é a mesma do app (chordOptions.js), se o repositório do app estiver ao lado', () => {
    let source;
    try {
      source = readFileSync(new URL('../../worshipcifras_frontend/src/components/song/utils/functions/chordOptions.js', import.meta.url), 'utf8');
    } catch {
      return; // CI: só este repositório
    }
    if (!source.includes('const chords = ')) return; // o app já lê da lib
    const objText = source.slice(source.indexOf('const chords = ') + 15, source.lastIndexOf('return chords[chordName]')).trim().replace(/;$/, '');
    const app = Function(`return (${objText})`)();
    for (const [name, { chord }] of Object.entries(app)) {
      expect(chordShape(name), name).toEqual([6, 5, 4, 3, 2, 1].map((n) => chord.find(([k]) => k === n)[1]));
    }
    expect(Object.keys(CHORD_SHAPES).sort()).toEqual(Object.keys(app).sort());
  });
});
