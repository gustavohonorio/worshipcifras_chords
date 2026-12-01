import { extractLyrics } from '../src/lyrics.js';

describe('extractLyrics', () => {
  it('tira acordes e partes e mantém as linhas cantadas na ordem', () => {
    const text = '[Intro]\nG5(7M) A4\n"Meu desejo é estar"\nD/F# \n"Contigo pra sempre"\nG5(7M) \n"Contigo pra sempre"\n[Refrão]\n"Traga-me pra mais perto"';
    expect(extractLyrics(text)).toBe('Meu desejo é estar\nContigo pra sempre\nTraga-me pra mais perto');
  });

  it('mantém repetições não consecutivas (as frases que atravessam linhas continuam inteiras)', () => {
    expect(extractLyrics('"A luz"\n"Brilhou"\n"A luz"\n"Brilhou"')).toBe('A luz\nBrilhou\nA luz\nBrilhou');
  });

  it('nas linhas mistas, fica só com as palavras que não são acorde', () => {
    expect(extractLyrics('G Santo é o Senhor D')).toBe('Santo é o Senhor');
  });

  it('junta a sílaba estendida e descarta linhas sem letra', () => {
    expect(extractLyrics('"Teu coraçã______o"\n"___"\n"  "')).toBe('Teu coração');
  });

  it('aceita texto vazio ou ausente', () => {
    expect(extractLyrics('')).toBe('');
    expect(extractLyrics(undefined)).toBe('');
    expect(extractLyrics(null)).toBe('');
  });
});
