import { padKey, PAD_ROOTS, TONE_NAMES } from '../src/index.js';

describe('padKey: tom -> arquivo do pad', () => {
  it('usa os 12 nomes fixos em bemol', () => {
    expect(PAD_ROOTS).toEqual(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']);
  });

  it('converte sustenidos e bemóis', () => {
    expect(padKey('F#')).toEqual({ root: 'Gb', quality: 'maj' });
    expect(padKey('C#m')).toEqual({ root: 'Db', quality: 'min' });
    expect(padKey('Bbm')).toEqual({ root: 'Bb', quality: 'min' });
    expect(padKey('G#m')).toEqual({ root: 'Ab', quality: 'min' });
    expect(padKey('A#')).toEqual({ root: 'Bb', quality: 'maj' });
    expect(padKey('C')).toEqual({ root: 'C', quality: 'maj' });
    expect(padKey(' Em ')).toEqual({ root: 'E', quality: 'min' });
  });

  it('os 24 tons do seletor caem nos 24 arquivos, sem repetir', () => {
    const keys = TONE_NAMES.map((t) => padKey(t));
    expect(keys.every(Boolean)).toBe(true);
    expect(new Set(keys.map((k) => `${k.root}/${k.quality}`)).size).toBe(24);
    for (const k of keys) expect(PAD_ROOTS).toContain(k.root);
    expect(keys.slice(0, 12).every((k) => k.quality === 'maj')).toBe(true);
    expect(keys.slice(12).every((k) => k.quality === 'min')).toBe(true);
  });

  it('tom inválido devolve null', () => {
    for (const t of ['', 'H', 'C7', 'Dm7', 'c', 'Cmaj', null, undefined, 5]) expect(padKey(t)).toBeNull();
  });
});
