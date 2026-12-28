import { chordTones, chordVoicings, fingering, chordShape } from '../src/index.js';
import { CHORD_SHAPES } from '../src/shapes-data.js';

const OPEN = [4, 9, 2, 7, 11, 4];
const mod12 = (n) => ((n % 12) + 12) % 12;
const sounding = (frets) => frets.map((f, i) => (f === 'x' ? null : mod12(OPEN[i] + f))).filter((n) => n !== null);
const intervals = (name) => chordTones(name).tones.map(({ interval }) => interval).sort((a, b) => a - b);
const top = (name) => chordVoicings(name, { limit: 1 })[0].frets.join('');

describe('chordTones (grafia brasileira)', () => {
  it.each([
    ['C', [0, 4, 7]],
    ['Cm', [0, 3, 7]],
    ['C9', [0, 2, 4, 7]], // 9 é add9
    ['C4', [0, 5, 7]], // 4 é sus4
    ['Csus', [0, 5, 7]],
    ['C2', [0, 2, 7]], // 2 é sus2
    ['C5', [0, 7]],
    ['C7', [0, 4, 7, 10]],
    ['C7M', [0, 4, 7, 11]],
    ['C7+', [0, 4, 7, 11]],
    ['Cmaj7', [0, 4, 7, 11]],
    ['Cm7(9)', [0, 2, 3, 7, 10]],
    ['Cm7(11)', [0, 3, 5, 7, 10]],
    ['Cm7(5-)', [0, 3, 6, 10]],
    ['Cø', [0, 3, 6, 10]],
    ['Cº', [0, 3, 6, 9]],
    ['C°7', [0, 3, 6, 9]],
    ['C6', [0, 4, 7, 9]],
    ['C7(4)', [0, 5, 7, 10]],
    ['C7(4/9)', [0, 2, 5, 7, 10]],
    ['C7(b9)', [0, 1, 4, 7, 10]],
    ['C5+', [0, 4, 8]],
    ['Cm79', [0, 2, 3, 7, 10]],
  ])('%s', (name, expected) => {
    expect(intervals(name)).toEqual(expected);
  });

  it('lê o baixo trocado', () => {
    expect(chordTones('D/F#')).toMatchObject({ root: 2, bass: 6 });
    expect(chordTones('A7(4/9)').bass).toBe(9); // barra dentro dos parênteses não é baixo
  });

  it('recusa o que não é acorde', () => {
    for (const name of ['', null, 'H', 'Refrão', 'C(', 'Bb89']) expect(chordTones(name), String(name)).toBeNull();
  });
});

describe('fingering', () => {
  it('numera os dedos pela casa', () => {
    expect(fingering(['x', 3, 2, 0, 1, 0])).toEqual({ fingers: [null, 3, 2, null, 1, null], barre: null });
  });

  it('usa pestana quando faltam dedos', () => {
    expect(fingering([1, 3, 3, 2, 1, 1])).toEqual({ fingers: [1, 3, 4, 2, 1, 1], barre: { fret: 1, fromString: 6, toString: 1 } });
  });

  it('recusa o que não cabe na mão', () => {
    expect(fingering([1, 2, 3, 4, 5, 6])).toBeNull();
  });

  it('só C#7, F#maj7 e Gm7 da tabela curada não cabem em 4 dedos', () => {
    const unplayable = Object.entries(CHORD_SHAPES).filter(([, frets]) => !fingering(frets)).map(([name]) => name);
    expect(unplayable.sort()).toEqual(['C#7', 'F#maj7', 'Gm7']);
    for (const name of unplayable) expect(fingering(chordVoicings(name)[0].frets), name).not.toBeNull();
  });
});

describe('chordVoicings', () => {
  it('põe a forma curada primeiro', () => {
    expect(chordVoicings('C')[0].frets).toEqual(chordShape('C'));
    expect(chordVoicings('F')[0].barre).toEqual({ fret: 1, fromString: 6, toString: 1 });
  });

  it.each([
    ['C9', 'x32030'], ['A9', 'x02420'], ['G/B', 'x20003'], ['D/F#', '200232'], ['E/G#', '422100'],
    ['A/C#', 'x42220'], ['C/E', '032010'], ['Bb/D', 'xx0331'], ['F/A', 'x03211'], ['A4', 'x02230'],
    ['D4', 'xx0233'], ['E4', '022200'], ['G4', '330013'], ['Am/G', '302210'], ['B/D#', 'xx1442'],
    ['Bm7(5-)', 'x20201'], ['G9', '320203'], ['C/G', '332010'],
  ])('%s começa pela posição de costume (%s)', (name, expected) => {
    expect(top(name)).toBe(expected);
  });

  it('toda posição tem as notas do acorde, o baixo certo e nada de fora', () => {
    for (const name of ['C9', 'D/F#', 'F#m7(11)', 'E7(9)', 'Cº', 'G7(4)', 'C6(9)', 'Bb/D', 'C#9', 'Eb/G', 'Am7(9)']) {
      const chord = chordTones(name);
      const notes = chord.tones.map(({ interval }) => mod12(chord.root + interval));
      const required = chord.tones.filter(({ optional }) => !optional).map(({ interval }) => mod12(chord.root + interval));
      const voicings = chordVoicings(name);
      expect(voicings.length, name).toBeGreaterThan(1);
      for (const { frets, fingers } of voicings) {
        const played = sounding(frets);
        expect(played[0], `${name} ${frets}`).toBe(chord.bass);
        for (const note of required) expect(played, `${name} ${frets}`).toContain(note);
        for (const note of played) expect([...notes, chord.bass], `${name} ${frets}`).toContain(note);
        expect(Math.max(0, ...fingers.filter(Boolean)), `${name} ${frets}`).toBeLessThanOrEqual(4);
      }
    }
  });

  it('não repete posição e respeita o limite', () => {
    const list = chordVoicings('G/B', { limit: 3 });
    expect(list).toHaveLength(3);
    expect(new Set(list.map(({ frets }) => frets.join(','))).size).toBe(3);
  });

  it('devolve cópias e lista vazia para o que não é acorde', () => {
    chordVoicings('C9')[0].frets[0] = 9;
    expect(chordVoicings('C9')[0].frets[0]).toBe('x');
    expect(chordVoicings('Refrão')).toEqual([]);
  });
});

it('lê a extensão depois da barra e a barra invertida', () => {
  expect(chordTones('D7/9').tones).toEqual(chordTones('D7(9)').tones);
  expect(chordTones('Bb\\D')).toEqual(chordTones('Bb/D'));
});
