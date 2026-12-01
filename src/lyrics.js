// Letra pura da cifra (sem acordes nem partes), para busca por trecho da letra.
import { parseSong } from './parseSong.js';

// Texto de letra de uma linha interpretada: as linhas entre aspas inteiras e, nas linhas
// mistas, as palavras que não são acorde (o mesmo critério da aba Letra do app).
const lineText = (line) => {
  if (line.type === 'lyrics') return line.text;
  if (line.type === 'mixed') return line.lyricWords.filter((word) => !word.isChord).map((word) => word.text).join(' ');
  return '';
};

/**
 * Letra da cifra, uma linha por linha cantada, na ordem do texto. Tira acordes, partes
 * ("[Refrão]"), linhas sem nenhuma letra e os sublinhados de sílaba estendida
 * ("coraçã____o" vira "coração"). Mantém as repetições não consecutivas: as palavras de
 * linhas vizinhas continuam vizinhas, o que importa para buscar uma frase que atravessa
 * duas linhas. Só a mesma linha repetida logo em seguida vira uma.
 */
export const extractLyrics = (text) => {
  const result = [];
  for (const line of parseSong(text ?? '').lines) {
    const clean = lineText(line).replace(/_+/g, '').replace(/\s+/g, ' ').trim();
    if (!/\p{L}/u.test(clean) || clean === result[result.length - 1]) continue;
    result.push(clean);
  }
  return result.join('\n');
};
