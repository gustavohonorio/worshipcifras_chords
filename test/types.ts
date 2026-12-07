// Verificação de tipos do index.d.ts (rodada por npm run typecheck, não pelo vitest).
import { extractLyrics, parseSong, transposeChords, transposeTone, TONE_NAMES, isValidTone, chordShape, compareTone, analyzeKey, capoFrets, padKey, PAD_ROOTS, type Fret, type SongLine } from '@worshipcifras/chords';

const lines: SongLine[] = parseSong('[Intro] G D').lines;
const text: string = transposeChords('G D', 'G', 'A', '2º casa');
const tone: string = transposeTone('G', 2);
const maybe: number | string = transposeTone(5, 2);
const ok: boolean = isValidTone(TONE_NAMES[0]);
const shape: Fret[] | null = chordShape('C');
const cmp: string = compareTone('G', ['G', 'D', 'Em', 'C']).status;
export { lines, text, tone, maybe, ok, shape, cmp };
const conf: 'high' | 'low' | undefined = compareTone('F', '[Refrão]\nC G Am F', { capo: '5º casa' }).confidence;
const opening: string | undefined = analyzeKey(['C', 'G', 'Am', 'F'])?.opening;
const frets: number = capoFrets('2º casa');
const lyrics: string = extractLyrics('"Santo"');
const pad: { root: string; quality: 'maj' | 'min' } | null = padKey('F#m');
const padRoot: string = PAD_ROOTS[0];
