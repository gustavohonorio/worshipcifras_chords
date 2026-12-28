// Tipos da lib (src/ é JavaScript). Mantenha em sincronia com as exportações de src/index.js.

export type SpacePiece = { type: 'space'; text: string };
export type ChordPiece = { type: 'chord'; text: string };
export type LyricPiece = { type: 'lyric'; text: string };
export type LyricWord = { text: string; isChord: boolean };

export type PartLine = { key: string; type: 'part'; text: string };
/** text: sem as aspas e sem espaços nas pontas. rawText: sem as aspas, com os espaços. */
export type LyricsLine = { key: string; type: 'lyrics'; text: string; rawText: string };
/** positioned: os espaços da linha marcam a posição dos acordes (começa com espaço ou tem 2+ espaços entre acordes). */
export type ChordsLine = { key: string; type: 'chords'; pieces: (SpacePiece | ChordPiece)[]; positioned: boolean };
export type MixedLine = {
  key: string;
  type: 'mixed';
  text: string;
  pieces: (SpacePiece | ChordPiece | LyricPiece)[];
  lyricWords: LyricWord[];
};
export type SongLine = PartLine | LyricsLine | ChordsLine | MixedLine;
export type ParsedSong = { lines: SongLine[]; chords: string[] };

export type SongToken = { type: 'part' | 'lyrics' | 'chord'; content: string };

export function parseSong(text: string): ParsedSong;
export function isDisplayChord(word: string): boolean;
/** Letra da cifra, uma linha cantada por linha, sem acordes, partes nem sublinhados (busca por trecho). */
export function extractLyrics(text: string | null | undefined): string;

export function normalizeLineBreaks(text: string): string;
export function tokenizeSong(text: string): SongToken[];

export function noteNamesForKey(rootIndex: number, isMinor?: boolean): string[];
export function transposeTone(tone: string, shift: number): string;
export function transposeTone<T>(tone: T, shift: number): T | string;
export function isChord(word: string): boolean;
export function transposeChord(chord: string, shift: number, names?: string[]): string;
export function parseCapo(capo: unknown): number;
export function transposeChords(
  text: string | null | undefined,
  originalTone: string | null | undefined,
  newTone: string | null | undefined,
  capo?: unknown,
): string;
export const TONE_NAMES: string[];
export function isValidTone(tone: unknown): boolean;

/** Os 12 nomes fixos em bemol das tônicas dos pads (C, Db, D, Eb, E, F, Gb, G, Ab, A, Bb, B). */
export const PAD_ROOTS: string[];
export type PadKey = { root: string; quality: 'maj' | 'min' };
/** Tônica e tipo do arquivo do pad para um tom do app ("F#" -> Gb/maj, "C#m" -> Db/min), ou null. */
export function padKey(tone: unknown): PadKey | null;

/** Casa de uma corda: número (0 = solta) ou "x" (não soa). */
export type Fret = number | 'x';
/** Forma do acorde no violão, do 6º (Mi grave) ao 1º (Mi agudo), ou null se não houver. */
export function chordShape(name: string): Fret[] | null;

export type Barre = { fret: number; fromString: number; toString: number };
export type Voicing = { frets: Fret[]; fingers: (number | null)[]; barre: Barre | null };
/**
 * Posições de violão do acorde (forma curada primeiro, depois as geradas pelas notas), da mais
 * simples para a menos. Cordas do 6º ao 1º; dedos de 1 a 4; pestana com cordas numeradas 6 a 1.
 */
export function chordVoicings(name: string, options?: { limit?: number }): Voicing[];
/** Notas do acorde na grafia brasileira (9 = add9, 4 = sus4, 2 = sus2), ou null. */
export function chordTones(name: string): { root: number; bass: number; base: Fret[] | null; tones: { interval: number; optional: boolean }[] } | null;
/** Dedos e pestana de uma posição, ou null se não couber em 4 dedos. */
export function fingering(frets: Fret[]): { fingers: (number | null)[]; barre: Barre | null } | null;

export type ChordSymbol = { root: number; quality: 'maj' | 'min' | 'dim' | 'aug' | 'any' };
/** Tônica (0 = C) e qualidade do acorde, ou null se não for acorde. */
export function parseChordSymbol(chord: string): ChordSymbol | null;
/** Tom detectado pelos acordes (na ordem em que aparecem), ou null com menos de 4 acordes. */
export function detectKey(chords: string[]): { tone: string; fit: number; score: number; chordCount: number } | null;
/**
 * Compara o tom gravado com os acordes (o texto da cifra ou a lista de acordes em ordem): ok,
 * relative (G x Em), mismatch ou unknown. Aceita o tom da abertura e o da música inteira.
 * No mismatch, detected é o tom sugerido e confidence diz se a correção pode ser automática.
 */
export function compareTone(recordedTone: string, chords: string | string[], options?: { tolerance?: number; capo?: string | number | null }): {
  status: 'ok' | 'relative' | 'mismatch' | 'unknown';
  detected: string | null;
  recordedFit?: number;
  detectedFit?: number;
  confidence?: 'high' | 'low';
  reason?: string;
};
/** Tom sugerido (pela abertura), o da abertura e o da música inteira, ou null com menos de 4 acordes. */
export function analyzeKey(chords: string | string[]): {
  tone: string; fit: number; opening: string; whole: string; chordCount: number;
} | null;
/** Capotraste em casas: número, "5º casa", "5" ou vazio (0). */
export function capoFrets(capo: unknown): number;

/** Acorde básico (maior ou menor) no lugar de `chord`: C9 -> C, D/F# -> D, Bm7(5-) -> Dm, C#º -> A7. */
export function simplifyChord(chord: string, options?: { minorIfOpen?: boolean }): string;
/** Cifra com os acordes simplificados, mantendo a letra e a coluna dos acordes. `tone`: tom dos acordes escritos. */
export function simplifyChords(text: string | null | undefined, tone?: string | null): string;
/** Casa do capotraste (0 a 5) com menos pestanas, no mesmo som; sem ganho que valha a troca, `current`. */
export function easyCapo(text: string | null | undefined, tone?: string | null, current?: number): number;
