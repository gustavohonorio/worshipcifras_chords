// Lógica pura de cifras (sem React, Firestore ou APIs do navegador), fonte única do app
// (worshipcifras_frontend), do site (worshipcifras_site) e do job do acervo (worshipcifras_acervo).
export { parseSong, isDisplayChord } from './parseSong.js';
export { extractLyrics } from './lyrics.js';
export {
  transposeChords, transposeChord, parseCapo, isChord, noteNamesForKey, transposeTone,
  TONE_NAMES, isValidTone,
} from './transpose.js';
export { tokenizeSong, normalizeLineBreaks } from './tokenize.js';
export { chordShape } from './shapes.js';
export { chordVoicings, chordTones, fingering } from './voicings.js';
export { analyzeKey, capoFrets, compareTone, detectKey, parseChordSymbol } from './key.js';
export { padKey, PAD_ROOTS } from './pad.js';
export { easyCapo, simplifyChord, simplifyChords } from './simplify.js';
