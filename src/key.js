// Detecção do tom pelos acordes da cifra. Veio do job do acervo (worshipcifras_acervo,
// src/quality/key.js, etapa B1 da ADR 0002) para ser a fonte única do acervo e do portão de
// qualidade do job do Instagram.
//
// Para cada um dos 24 tons (12 maiores e 12 menores), mede quantas ocorrências de acorde
// pertencem ao campo harmônico do tom e dá um bônus quando o primeiro e o último acorde são
// a tônica. Tons relativos (G e Em) têm o mesmo campo harmônico; quem desempata é a tônica.
// Lógica pura: sem Firestore nem APIs.
import { parseSong } from "./parseSong.js";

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

// ---------------------------------------------------------------------------------------------
// Comparação do tom gravado com os acordes (v1.4.0).
//
// O tom gravado é o da abertura da música: é dele que o app parte para transpor. Por isso:
// - o tom é detectado na música inteira e na abertura (o primeiro quarto dos acordes, no mínimo
//   8); música que muda de tom no fim não acusa mais o tom do começo;
// - o tom gravado é aceito quando é um dos dois, ou o relativo de um deles (G x Em);
// - quando não bate, a resposta traz a confiança: "high" só quando os acordes não cabem no tom
//   gravado e nada indica que ele possa estar certo (ver mismatchReason); o resto é "low".
// Com capotraste, o catálogo grava o tom das formas (C com capotraste na 5ª é "C", não "F").

const OPENING_SHARE = 0.25;
const OPENING_MIN = 8;
const TONIC_EVIDENCE = 0.25;
// Confiança alta: o gravado cabe em no máximo metade dos acordes e o sugerido em 85% ou mais.
const HIGH_MAX_RECORDED_FIT = 0.5;
const HIGH_MIN_SUGGESTED_FIT = 0.85;
// Outro tom (fora o sugerido e o relativo) a menos disto do sugerido deixa a sugestão ambígua.
const AMBIGUITY_MARGIN = 0.05;

const sameKey = (a, b) => a.index === b.index && a.isMinor === b.isMinor;
const relativeOf = (key) => ({ index: mod12(key.index + (key.isMinor ? 3 : -3)), isMinor: !key.isMinor });
// Tônica do maior equivalente (Em -> G), para medir o intervalo entre dois tons.
const majorIndex = (key) => (key.isMinor ? mod12(key.index + 3) : key.index);

/** Acordes da cifra por parte ([Intro], [Refrão]...), já lidos por parseChordSymbol. */
export function songChordParts(text) {
  const parts = [];
  let current = null;
  for (const line of parseSong(text ?? "").lines) {
    if (line.type === "part") { current = []; parts.push(current); continue; }
    if (line.type !== "chords" && line.type !== "mixed") continue;
    if (!current) { current = []; parts.push(current); }
    current.push(...line.pieces.filter((piece) => piece.type === "chord").map((piece) => parseChordSymbol(piece.text)).filter(Boolean));
  }
  return parts.filter((part) => part.length > 0);
}

/** Capotraste em casas: número, "5º casa", "5" ou vazio. */
export function capoFrets(capo) {
  if (typeof capo === "number") return Number.isFinite(capo) && capo > 0 ? Math.trunc(capo) : 0;
  const match = typeof capo === "string" && capo.match(/\d+/);
  return match ? Number(match[0]) : 0;
}

// Evidência de tônica: partes que começam ou terminam na tônica.
const tonicEvidence = (parts, key) => {
  const ends = parts.filter((part) => isTonic(part[part.length - 1], key)).length;
  const starts = parts.filter((part) => isTonic(part[0], key)).length;
  return (ends * 0.5 + starts * 0.3) / parts.length;
};

function bestKey(chords, parts) {
  let best = null;
  for (const key of ALL_KEYS) {
    const { fit, score } = scoreKey(chords, key);
    const total = score + TONIC_EVIDENCE * tonicEvidence(parts, key);
    if (!best || total > best.total) best = { key, fit, total };
  }
  return best;
}

// A tônica do tom abre a música ou está entre os `top` acordes mais usados?
function tonicIsProminent(chords, key, top) {
  if (isTonic(chords[0], key)) return true;
  const count = new Map();
  for (const chord of chords) {
    const id = `${chord.root}:${chord.quality}`;
    count.set(id, (count.get(id) ?? 0) + 1);
  }
  const tonicId = `${key.index}:${key.isMinor ? "min" : "maj"}`;
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, top).some(([id]) => id === tonicId);
}

/**
 * Tom da cifra pela abertura e pela música inteira.
 * `chords`: o texto da cifra (lido por partes) ou a lista de acordes em ordem.
 * Devolve { tone, fit, opening, whole, chordCount } ou null com menos de 4 acordes. tone é o
 * sugerido: o da abertura, trocado pelo relativo quando a tônica do relativo pesa mais.
 */
export function analyzeKey(chords) {
  const parts = typeof chords === "string"
    ? songChordParts(chords)
    : [(chords ?? []).map(parseChordSymbol).filter(Boolean)].filter((part) => part.length > 0);
  const all = parts.flat();
  if (all.length < MIN_CHORDS_FOR_KEY) return null;
  const openingChords = all.slice(0, Math.max(OPENING_MIN, Math.ceil(all.length * OPENING_SHARE)));
  const whole = bestKey(all, parts);
  const opening = bestKey(openingChords, [openingChords]);
  // Entre o tom da abertura e o relativo, fica o de tônica mais presente (primeiro e último acorde e frequência).
  const weight = (key) => (isTonic(all[0], key) ? 1 : 0) + (isTonic(all[all.length - 1], key) ? 1 : 0)
    + (all.filter((chord) => isTonic(chord, key)).length / all.length) * 2;
  const relative = relativeOf(opening.key);
  const key = weight(relative) > weight(opening.key) ? relative : opening.key;
  const fit = Math.max(scoreKey(openingChords, key).fit, opening.fit);
  return {
    tone: toneName(key), fit, opening: toneName(opening.key), whole: toneName(whole.key), chordCount: all.length,
    key, openingKey: opening.key, wholeKey: whole.key, all, openingChords,
  };
}

// Por que a correção do tom não pode ser automática (null: pode).
function mismatchReason(analysis, recorded, recordedFit, capo) {
  const suggested = analysis.key;
  const interval = mod12(majorIndex(recorded) - majorIndex(suggested));
  const frets = capoFrets(capo);
  if (frets > 0 && mod12(majorIndex(suggested) + frets) === majorIndex(recorded)) {
    return `com capotraste na ${frets}ª casa, o tom gravado é o que soa; o catálogo grava o tom das formas`;
  }
  if (frets > 0) return "cifra com capotraste";
  if (interval === 5 || interval === 7) return "o tom gravado é o IV ou o V do sugerido e pode ser a tônica real";
  // Mesma tônica, modo trocado (A x Am). O intervalo acima compara os maiores equivalentes
  // (Am -> C), por isso a checagem é pela tônica.
  if (recorded.index === suggested.index) return "maior e menor da mesma tônica";
  if (tonicIsProminent(analysis.all, recorded, 2)) return "a tônica do tom gravado abre a música ou está entre os acordes mais usados";
  if (!tonicIsProminent(analysis.all, suggested, 3)) return "a tônica sugerida não abre a música nem está entre os acordes mais usados";
  const both = (key) => (scoreKey(analysis.openingChords, key).fit + scoreKey(analysis.all, key).fit) / 2;
  const mine = both(suggested);
  const relative = relativeOf(suggested);
  if (ALL_KEYS.some((key) => !sameKey(key, suggested) && !sameKey(key, relative) && both(key) >= mine - AMBIGUITY_MARGIN)) {
    return "outro tom combina tão bem quanto o sugerido";
  }
  if (recordedFit > HIGH_MAX_RECORDED_FIT || analysis.fit < HIGH_MIN_SUGGESTED_FIT) return "acordes ambíguos";
  return null;
}

/**
 * Compara o tom gravado com os acordes.
 * `chords`: o texto da cifra (recomendado: lê as partes) ou a lista de acordes em ordem.
 * options: { tolerance (0.2), capo (o capotraste gravado, para reconhecer o tom que soa) }.
 * Devolve { status, detected, recordedFit, detectedFit, confidence, reason }:
 * - ok:        o tom gravado é o da abertura ou o da música inteira
 * - relative:  o gravado é o relativo de um deles (G x Em): mesmo campo harmônico
 * - mismatch:  os acordes combinam bem menos com o tom gravado; detected é o tom sugerido,
 *              confidence "high" (pode corrigir sozinho) ou "low" (precisa de alguém), e reason
 *              diz o motivo
 * - unknown:   poucos acordes ou tom gravado inválido
 */
export function compareTone(recordedTone, chords, { tolerance = 0.2, capo = null } = {}) {
  const recorded = parseTone(recordedTone);
  const analysis = analyzeKey(chords);
  if (!recorded || !analysis) return { status: "unknown", detected: analysis?.tone ?? null };
  const recordedFit = Math.max(scoreKey(analysis.openingChords, recorded).fit, scoreKey(analysis.all, recorded).fit);
  const base = { detected: analysis.tone, recordedFit, detectedFit: analysis.fit };
  const accepted = [analysis.key, analysis.openingKey, analysis.wholeKey];
  if (accepted.some((key) => sameKey(key, recorded))) return { status: "ok", ...base };
  if (accepted.some((key) => sameKey(relativeOf(key), recorded))) return { status: "relative", ...base };
  if (analysis.fit - recordedFit <= tolerance) return { status: "ok", ...base };
  const reason = mismatchReason(analysis, recorded, recordedFit, capo);
  return { status: "mismatch", ...base, confidence: reason ? "low" : "high", reason: reason ?? "os acordes não cabem no tom gravado" };
}
