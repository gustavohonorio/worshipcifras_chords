// Posições de violão para qualquer acorde da cifra, a partir das notas dele (v1.6.0).
//
// As formas curadas (shapes-data.js) cobrem maior, menor, 7, m7 e 7M, cerca de 76% dos acordes
// do acervo. O resto (baixo trocado, 9, 4, 2, 5, 6, º, extensões) é gerado aqui: lê o acorde na
// grafia brasileira, monta as notas e procura no braço as posições tocáveis (no máximo 4 dedos,
// pestana na casa mais baixa, abertura de 4 casas). A forma curada, quando existe, vem primeiro.
// Nunca troca o acorde por um parecido: toda posição tem todas as notas obrigatórias, o baixo
// certo e nenhuma nota de fora.
import { chordShape } from './shapes.js';

const NOTE_INDEX = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11, Fb: 4, 'E#': 5, 'B#': 0,
};
// Cordas soltas do 6º (Mi grave) ao 1º (Mi agudo).
const OPEN_STRINGS = [4, 9, 2, 7, 11, 4];
const MAX_FRET = 15;
const WINDOW = 4; // casas cobertas pela mão sem contar as soltas

const mod12 = (n) => ((n % 12) + 12) % 12;

/**
 * Notas do acorde na grafia das cifras brasileiras: "9" é add9 (C9 = C E G D), "4" e "sus" são
 * suspensos de 4ª, "2" é suspenso de 2ª, "5" sozinho é power chord, "7M", "7+" e "maj7" são a 7ª
 * maior, "º" é o diminuto com 7ª diminuta e "ø" o meio-diminuto. Alterações vêm com + e - depois
 * do número (9+, 5-, 13-) ou com # e b antes (#11, b9).
 * Devolve { root, bass, tones: [{ interval, optional }] } ou null se não souber ler.
 */
export function chordTones(name) {
  // O baixo é a barra de fora dos parênteses: em "A7(4/9)" a barra é da extensão.
  // Já em "D7/9" a barra antes do número é extensão, e "\\" vale como "/".
  const written = typeof name === 'string'
    ? name.trim().replace(/\\/g, '/').replace(/\/(?=[#b]?\d)/g, ',') : '';
  const match = written.match(/^([A-G](?:#|b)?)((?:[^/(]|\([^)]*\))*)(?:\/([A-G](?:#|b)?))?$/);
  if (!match) return null;
  const root = NOTE_INDEX[match[1]];
  if (root === undefined) return null;
  const bass = match[3] ? NOTE_INDEX[match[3]] : root;
  if (bass === undefined) return null;

  // "79", "m79", "74": a 7ª colada na extensão.
  let suffix = match[2].replace(/[(),/]/g, ' ').replace(/7(?=(?:4|6|9|11|13)(?:\D|$))/g, '7 ').trim();
  let third = 4;
  let fifth = 7;
  let fifthAltered = false;
  let seventh = null;
  let power = false;
  let dim = false;
  const extensions = new Set();
  let firstNumber = true;

  // Qualidade no começo: maj/M (maior, e "M7" é 7ª maior), min/m (menor).
  let majorSeventhNext = false;
  if (/^(maj|M)(?!a)/.test(suffix)) {
    majorSeventhNext = true;
    suffix = suffix.replace(/^(maj|M)/, '');
  } else if (/^(min|m)/.test(suffix)) {
    third = 3;
    suffix = suffix.replace(/^(min|m)/, '');
  }

  const tokens = suffix.match(/maj|add|sus|dim|aug|M|m|[º°ø]|[#b]?\d+[+\-#b]?|[+\-#b]|\S/g) || [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token === 'maj' || token === 'M') { majorSeventhNext = true; continue; }
    if (token === 'add') continue;
    if (token === 'm') continue; // "7m", "m7(9)m" e afins: grafia solta, sem efeito
    if (token === 'º' || token === '°' || token === 'dim') { dim = true; third = 3; fifth = 6; fifthAltered = true; continue; }
    if (token === 'ø') { third = 3; fifth = 6; fifthAltered = true; seventh = 10; continue; }
    if (token === 'aug' || token === '+') { fifth = 8; fifthAltered = true; continue; }
    if (token === 'sus') {
      const next = tokens[i + 1];
      if (next === '2') { third = null; extensions.add(2); i += 1; }
      else { third = null; extensions.add(5); if (next === '4') i += 1; }
      firstNumber = false;
      continue;
    }
    const number = token.match(/^([#b]?)(\d+)([+\-#b]?)$/);
    if (!number) return null;
    const n = Number(number[2]);
    const alter = number[1] === '#' || number[3] === '+' || number[3] === '#' ? 1
      : number[1] === 'b' || number[3] === '-' || number[3] === 'b' ? -1 : 0;
    const wasFirst = firstNumber;
    firstNumber = false;
    switch (n) {
      case 2: if (wasFirst && third !== 3) third = null; extensions.add(2 + alter); break;
      case 4: if (third !== 3) third = null; extensions.add(5 + alter); break;
      case 5:
        if (alter !== 0) { fifth = 7 + alter; fifthAltered = true; }
        else if (wasFirst && !dim) power = true;
        break;
      case 6: extensions.add(9 + alter); break;
      case 7: {
        const next = tokens[i + 1];
        if (dim) seventh = 9;
        else if (alter === 1 || majorSeventhNext) seventh = 11;
        else if (next === 'M') { seventh = 11; i += 1; }
        else seventh = 10;
        majorSeventhNext = false;
        break;
      }
      case 9: extensions.add(mod12(2 + alter)); break;
      case 11: extensions.add(5 + alter); break;
      case 13: extensions.add(9 + alter); break;
      default: return null;
    }
  }
  if (dim && seventh === null) seventh = 9;
  if (power) third = null;

  const tones = new Map([[0, false]]);
  if (third !== null) tones.set(third, false);
  // A 5ª justa pode faltar quando o acorde tem muitas notas; alterada, é obrigatória.
  tones.set(fifth, !fifthAltered && !power);
  if (seventh !== null) tones.set(seventh, false);
  for (const ext of extensions) if (!tones.has(ext)) tones.set(ext, false);
  if (tones.size > 6) return null;
  // Acorde-base com forma curada (C9 e C/E partem de C; Am7(9) de Am7), para preferir as posições
  // que só mexem em uma ou duas cordas da forma que todo mundo conhece.
  const quality = third === 3 ? 'm' : '';
  const seventhName = seventh === 10 ? '7' : seventh === 11 && !quality ? 'maj7' : '';
  const base = dim ? null : (chordShape(`${match[1]}${quality}${seventhName}`) || chordShape(`${match[1]}${quality}`));
  return {
    root,
    bass,
    base,
    tones: [...tones].map(([interval, optional]) => ({ interval, optional })),
  };
}

// Dedos e pestana de uma posição, ou null se não couber em 4 dedos.
// frets: do 6º ao 1º; dedos: 1 (indicador) a 4 (mínimo), null em corda solta ou abafada.
export function fingering(frets) {
  const fretted = frets.map((fret, index) => ({ fret, index })).filter(({ fret }) => fret !== 'x' && fret > 0);
  const fingers = frets.map(() => null);
  if (fretted.length === 0) return { fingers, barre: null };
  const order = (a, b) => a.fret - b.fret || a.index - b.index;
  if (fretted.length <= 4) {
    [...fretted].sort(order).forEach(({ index }, i) => { fingers[index] = i + 1; });
    return { fingers, barre: null };
  }
  // Pestana com o indicador na casa mais baixa, do grave ao agudo, sem corda solta ou abafada no meio.
  const minFret = Math.min(...fretted.map(({ fret }) => fret));
  const atMin = fretted.filter(({ fret }) => fret === minFret).map(({ index }) => index);
  const from = Math.min(...atMin);
  const to = Math.max(...atMin);
  for (let i = from; i <= to; i += 1) if (frets[i] === 'x' || frets[i] < minFret) return null;
  const rest = fretted.filter(({ fret, index }) => fret > minFret || index < from || index > to);
  if (rest.length > 3) return null;
  for (let i = from; i <= to; i += 1) if (frets[i] === minFret) fingers[i] = 1;
  [...rest].sort(order).forEach(({ index }, i) => { fingers[index] = i + 2; });
  // Cordas numeradas como no violão: 6 é o Mi grave.
  return { fingers, barre: { fret: minFret, fromString: 6 - from, toString: 6 - to } };
}

const voicingKey = (frets) => frets.join(',');

// Nota menor é melhor: posições baixas, cordas soltas, poucas cordas abafadas, sem pestana.
// Altura (MIDI) das cordas soltas, para achar notas embaroladas no grave.
const OPEN_PITCH = [40, 45, 50, 55, 59, 64];
const LOW_REGISTER = 55; // abaixo do Sol solto, segunda ou menos entre vizinhas soa embolado

function cost(frets, info, fifthPresent, base) {
  const pitches = frets.map((fret, i) => (fret === 'x' ? null : OPEN_PITCH[i] + fret)).filter((p) => p !== null);
  let muddy = 0;
  for (let i = 1; i < pitches.length; i += 1) if (pitches[i - 1] < LOW_REGISTER && pitches[i] - pitches[i - 1] <= 2) muddy += 1;
  let distance = 0;
  if (base) for (let i = 0; i < 6; i += 1) {
    if (base[i] === frets[i]) continue;
    distance += base[i] === 'x' || frets[i] === 'x' ? 1.5 : Math.abs(base[i] - frets[i]);
  }
  const highOpens = Math.max(...frets.map((f) => (f === 'x' ? 0 : f))) >= 5;
  const fretted = frets.filter((fret) => fret !== 'x' && fret > 0);
  const minFret = fretted.length ? Math.min(...fretted) : 0;
  const maxFret = fretted.length ? Math.max(...fretted) : 0;
  const firstSounding = frets.findIndex((fret) => fret !== 'x');
  const lastSounding = 5 - [...frets].reverse().findIndex((fret) => fret !== 'x');
  let interiorMutes = 0;
  for (let i = firstSounding; i <= lastSounding; i += 1) if (frets[i] === 'x') interiorMutes += 1;
  const mutes = frets.filter((fret) => fret === 'x').length;
  const opens = frets.filter((fret) => fret === 0).length;
  return minFret * 0.6
    + (maxFret - minFret) * 0.8
    + mutes * 0.7
    + interiorMutes * 1.5
    + (5 - lastSounding) * 1.2
    - (highOpens ? -0.4 : 0.3) * opens
    + muddy * 1.5
    + Math.min(distance, 8) * 0.35
    + (info.barre ? 1.5 : 0)
    + fretted.length * 0.2
    + (fifthPresent ? 0 : 0.4);
}

function generate(chord) {
  const required = chord.tones.filter(({ optional }) => !optional).map(({ interval }) => mod12(chord.root + interval));
  const allowed = new Set(chord.tones.map(({ interval }) => mod12(chord.root + interval)));
  allowed.add(chord.bass);
  const fifths = chord.tones.filter(({ optional }) => optional).map(({ interval }) => mod12(chord.root + interval));
  const found = new Map();

  for (let start = 1; start <= MAX_FRET - WINDOW + 1; start += 1) {
    const options = OPEN_STRINGS.map((open) => {
      const list = ['x'];
      if (allowed.has(open)) list.push(0);
      for (let fret = start; fret < start + WINDOW; fret += 1) if (allowed.has(mod12(open + fret))) list.push(fret);
      return list;
    });
    const frets = new Array(6);
    const walk = (string) => {
      if (string < 6) {
        for (const option of options[string]) { frets[string] = option; walk(string + 1); }
        return;
      }
      const sounding = frets.map((fret, i) => (fret === 'x' ? null : mod12(OPEN_STRINGS[i] + fret))).filter((n) => n !== null);
      if (sounding.length < (chord.tones.length <= 2 ? 3 : 4)) return;
      if (sounding[0] !== chord.bass) return;
      const present = new Set(sounding);
      if (!required.every((note) => present.has(note))) return;
      if (chord.bass !== chord.root && !present.has(chord.root)) return;
      // Abafada só no começo (graves), uma no meio e uma no fim.
      const first = frets.findIndex((fret) => fret !== 'x');
      const last = 5 - [...frets].reverse().findIndex((fret) => fret !== 'x');
      let interior = 0;
      for (let i = first; i <= last; i += 1) if (frets[i] === 'x') interior += 1;
      if (interior > 1 || 5 - last > 1) return;
      const fretted = frets.filter((fret) => fret !== 'x' && fret > 0);
      if (fretted.length && Math.min(...fretted) !== start && start > 1) return; // cada janela começa na própria casa
      const info = fingering(frets);
      if (!info) return;
      const key = voicingKey(frets);
      if (found.has(key)) return;
      const fifthPresent = fifths.length === 0 || fifths.some((note) => present.has(note));
      found.set(key, { frets: [...frets], ...info, cost: cost(frets, info, fifthPresent, chord.base) });
    };
    walk(0);
  }
  return [...found.values()].sort((a, b) => a.cost - b.cost);
}

const cache = new Map();

/**
 * Posições de violão do acorde, da mais simples para a menos: a forma curada primeiro (quando
 * existe) e depois as geradas pelas notas. Cada posição traz as casas do 6º ao 1º ("x" abafada,
 * 0 solta), os dedos (1 a 4) e a pestana ({ fret, fromString, toString }, cordas 6 a 1) ou null.
 * Lista vazia quando o acorde não é lido ou não cabe no violão.
 */
export function chordVoicings(name, { limit = 6 } = {}) {
  const chordName = String(name ?? '').trim();
  if (!cache.has(chordName)) {
    const list = [];
    const curated = chordShape(chordName);
    // C#7, F#maj7 e Gm7 da tabela antiga não cabem em 4 dedos: ficam de fora e entra a melhor gerada.
    const curatedFingering = curated && fingering(curated);
    if (curatedFingering) list.push({ frets: curated, ...curatedFingering });
    const chord = chordTones(chordName);
    if (chord) {
      const seen = new Set(list.map(({ frets }) => voicingKey(frets)));
      // Variedade: a melhor posição de cada região do braço antes das parecidas.
      const generated = generate(chord);
      const byRegion = new Map();
      for (const voicing of generated) {
        const fretted = voicing.frets.filter((fret) => fret !== 'x' && fret > 0);
        const region = fretted.length ? Math.min(...fretted) : 0;
        if (!byRegion.has(region)) byRegion.set(region, voicing);
      }
      const ordered = [generated[0], ...[...byRegion.values()].sort((a, b) => a.cost - b.cost), ...generated].filter(Boolean);
      for (const { frets, fingers, barre } of ordered) {
        const key = voicingKey(frets);
        if (seen.has(key)) continue;
        seen.add(key);
        list.push({ frets, fingers, barre });
      }
    }
    cache.set(chordName, list);
  }
  return cache.get(chordName).slice(0, limit).map((voicing) => ({
    frets: [...voicing.frets],
    fingers: [...voicing.fingers],
    barre: voicing.barre ? { ...voicing.barre } : null,
  }));
}
