// Detecção do tom pelos acordes da cifra. Veio do job do acervo (worshipcifras_acervo,
// src/quality/key.js, etapa B1 da ADR 0002) para ser a fonte única do acervo e do portão de
// qualidade do job do Instagram.
//
// Para cada um dos 24 tons (12 maiores e 12 menores), mede quantas ocorrências de acorde
// pertencem ao campo harmônico do tom e dá um bônus quando o primeiro e o último acorde são
// a tônica. Tons relativos (G e Em) têm o mesmo campo harmônico; quem desempata é a tônica.
// Lógica pura: sem Firestore nem APIs.

const NOTE_INDEX = {
  C: 0, "C#": 1, DB: 1, D: 2, "D#": 3, EB: 3, E: 4, F: 5, "F#": 6, GB: 6,
  G: 7, "G#": 8, AB: 8, A: 9, "A#": 10, BB: 10, B: 11,
  CB: 11, FB: 4, "E#": 5, "B#": 0,
};
// Mesmos nomes do seletor de tom do app (transposeTone em @worshipcifras/chords).
const MAJOR_NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const MINOR_NAMES = ["Cm", "C#m", "Dm", "Ebm", "Em", "Fm", "F#m", "Gm", "G#m", "Am", "Bbm", "Bm"];

// Campo harmônico: intervalo a partir da tônica -> qualidades aceitas.
// No menor, o V maior (harmônica) também conta.
const MAJOR_FIELD = { 0: ["maj"], 2: ["min"], 4: ["min"], 5: ["maj"], 7: ["maj"], 9: ["min"], 11: ["dim"] };
const MINOR_FIELD = { 0: ["min"], 2: ["dim"], 3: ["maj"], 5: ["min"], 7: ["min", "maj"], 8: ["maj"], 10: ["maj"] };

// Acordes emprestados comuns no gospel (bVII no maior) valem meio ponto: com peso cheio,
// G e D empatariam numa música em G que usa C.
const MAJOR_BORROWED = { 10: ["maj"] };
const BORROWED_WEIGHT = 0.5;

const TONIC_BONUS = 0.15;
// Abaixo disso a detecção não é confiável e o tom gravado não é julgado.
export const MIN_CHORDS_FOR_KEY = 4;

const mod12 = (n) => ((n % 12) + 12) % 12;
const noteIndex = (note) => NOTE_INDEX[note.toUpperCase()];

/**
 * Lê um acorde ("F#m7(b5)", "D/F#", "am") e devolve { root, quality } ou null.
 * quality: maj, min, dim, aug ou any (sus e power chord, que não definem a terça).
 */
export function parseChordSymbol(chord) {
  // O baixo é a barra de fora dos parênteses: em "Bb7(9/13)" a barra é da extensão.
  const match = typeof chord === "string" && chord.match(/^([A-Ga-g](?:#|b)?)((?:[^/(]|\([^)]*\))*)(?:\/.*)?$/);
  if (!match) return null;
  const root = noteIndex(match[1]);
  if (root === undefined) return null;
  const suffix = match[2];
  // Mesmo conjunto de sufixos do isChord (transpose.js), com extensões separadas por barra ou
  // vírgula entre parênteses (7(9/13), 7(b9,#11)).
  if (!/^(?:maj|min|dim|aug|sus|add|m|[0-9]|[#b+\-º°ø()]|\([0-9#b+\-/,]+\))*$/i.test(suffix)) return null;
  let quality = "maj";
  if (/^(dim|º|°|ø)/i.test(suffix) || /^m7?\(?b5/.test(suffix)) quality = "dim";
  else if (/^(aug|\+)/i.test(suffix)) quality = "aug";
  else if (/^(m(?!aj)|min)/.test(suffix)) quality = "min";
  else if (/^(sus|5$)/i.test(suffix)) quality = "any";
  return { root, quality };
}

/** Tom no formato do app ("G", "F#m", "Bb"). Devolve { index, isMinor } ou null. */
export function parseTone(tone) {
  if (typeof tone !== "string") return null;
  const match = tone.trim().match(/^([A-G][#b]?)(m?)$/);
  if (!match) return null;
  const index = NOTE_INDEX[match[1].toUpperCase()];
  return index === undefined ? null : { index, isMinor: match[2] === "m" };
}

export const toneName = ({ index, isMinor }) => (isMinor ? MINOR_NAMES : MAJOR_NAMES)[index];

const inField = (chord, field, interval) => {
  const accepted = field[interval];
  return Boolean(accepted) && (chord.quality === "any" || accepted.includes(chord.quality));
};

// Peso do acorde no tom: 1 no campo harmônico, meio ponto se emprestado, 0 fora.
const fitWeight = (chord, key) => {
  const interval = mod12(chord.root - key.index);
  if (inField(chord, key.isMinor ? MINOR_FIELD : MAJOR_FIELD, interval)) return 1;
  if (!key.isMinor && inField(chord, MAJOR_BORROWED, interval)) return BORROWED_WEIGHT;
  return 0;
};

const isTonic = (chord, key) => chord.root === key.index
  && (chord.quality === "any" || chord.quality === (key.isMinor ? "min" : "maj"));

/** Nota de 0 a ~1,3 do quanto os acordes (em ordem de ocorrência) combinam com o tom. */
export function scoreKey(chords, key) {
  if (chords.length === 0) return { fit: 0, score: 0 };
  const fit = chords.reduce((sum, chord) => sum + fitWeight(chord, key), 0) / chords.length;
  let score = fit;
  if (isTonic(chords[0], key)) score += TONIC_BONUS;
  if (isTonic(chords[chords.length - 1], key)) score += TONIC_BONUS;
  return { fit, score };
}

const ALL_KEYS = [false, true].flatMap((isMinor) => Array.from({ length: 12 }, (_, index) => ({ index, isMinor })));

/**
 * Detecta o tom pelos acordes (strings, na ordem em que aparecem).
 * Devolve { tone, fit, score, chordCount } ou null quando há poucos acordes.
 */
export function detectKey(chordSymbols) {
  const chords = chordSymbols.map(parseChordSymbol).filter(Boolean);
  if (chords.length < MIN_CHORDS_FOR_KEY) return null;
  let best = null;
  for (const key of ALL_KEYS) {
    const { fit, score } = scoreKey(chords, key);
    if (!best || score > best.score) best = { key, fit, score };
  }
  return { tone: toneName(best.key), fit: best.fit, score: best.score, chordCount: chords.length };
}

/**
 * Compara o tom gravado com o detectado.
 * Devolve { status, detected, recordedFit, detectedFit }:
 * - ok:        o tom gravado é o detectado
 * - relative:  o gravado é o relativo do detectado (G x Em): mesmo campo harmônico
 * - mismatch:  os acordes combinam bem menos com o tom gravado
 * - unknown:   poucos acordes ou tom gravado inválido
 */
export function compareTone(recordedTone, chordSymbols, { tolerance = 0.2 } = {}) {
  const recorded = parseTone(recordedTone);
  const detected = detectKey(chordSymbols);
  if (!recorded || !detected) return { status: "unknown", detected: detected?.tone ?? null };
  const chords = chordSymbols.map(parseChordSymbol).filter(Boolean);
  const recordedFit = scoreKey(chords, recorded).fit;
  const base = { detected: detected.tone, recordedFit, detectedFit: detected.fit };
  if (toneName(recorded) === detected.tone) return { status: "ok", ...base };
  const relativeIndex = recorded.isMinor ? mod12(recorded.index + 3) : mod12(recorded.index - 3);
  if (toneName({ index: relativeIndex, isMinor: !recorded.isMinor }) === detected.tone) return { status: "relative", ...base };
  return { status: detected.fit - recordedFit > tolerance ? "mismatch" : "ok", ...base };
}
