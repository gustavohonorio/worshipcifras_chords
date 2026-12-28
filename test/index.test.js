import * as chords from '../src/index.js';

describe('exportações do pacote', () => {
  it('expõe toda a API pública', () => {
    expect(Object.keys(chords).sort()).toEqual([
      'PAD_ROOTS', 'TONE_NAMES', 'analyzeKey', 'capoFrets', 'chordShape', 'chordTones', 'chordVoicings', 'compareTone', 'detectKey', 'easyCapo', 'extractLyrics', 'fingering', 'isChord', 'isDisplayChord', 'isValidTone', 'normalizeLineBreaks', 'noteNamesForKey', 'padKey',
      'parseCapo', 'parseChordSymbol', 'parseSong', 'simplifyChord', 'simplifyChords', 'tokenizeSong', 'transposeChord', 'transposeChords', 'transposeTone',
    ]);
  });

  it('TONE_NAMES lista os 24 tons e isValidTone os reconhece', () => {
    expect(chords.TONE_NAMES).toHaveLength(24);
    expect(chords.TONE_NAMES.every(chords.isValidTone)).toBe(true);
    expect(chords.isValidTone('H')).toBe(false);
    expect(chords.isValidTone(undefined)).toBe(false);
  });
});
