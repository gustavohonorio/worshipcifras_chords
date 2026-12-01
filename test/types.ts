// Verificação de tipos do index.d.ts (rodada por npm run typecheck, não pelo vitest).
import { parseSong, transposeChords, transposeTone, TONE_NAMES, isValidTone, chordShape, compareTone, type Fret, type SongLine } from '@worshipcifras/chords';

const lines: SongLine[] = parseSong('[Intro] G D').lines;
const text: string = transposeChords('G D', 'G', 'A', '2º casa');
const tone: string = transposeTone('G', 2);
const maybe: number | string = transposeTone(5, 2);
const ok: boolean = isValidTone(TONE_NAMES[0]);
const shape: Fret[] | null = chordShape('C');
const cmp: string = compareTone('G', ['G', 'D', 'Em', 'C']).status;
export { lines, text, tone, maybe, ok, shape, cmp };
