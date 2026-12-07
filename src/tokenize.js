// Lógica pura de cifras: sem React, Firestore ou APIs do navegador.

// Caracteres invisíveis de largura zero (U+200B a U+200D, U+2060 e U+FEFF). Vêm colados no
// começo das linhas de cifras copiadas de sites; como não são espaço, "​C9" deixava de
// ser acorde e a linha inteira virava mista (e aí "E" e "A" eram lidos como letra).
const INVISIBLE_CHARS = /[​-‍⁠﻿]/g;

// Converte o "\n" literal (barra invertida + n) gravado no banco em quebra de linha real e
// tira os caracteres invisíveis de largura zero.
export const normalizeLineBreaks = (text) => text.replace(/\\n/g, '\n').replace(INVISIBLE_CHARS, '');

// Divide o texto da cifra em blocos:
// - 'part':   trecho entre [] (ex.: [Refrão]), com os colchetes
// - 'lyrics': trecho entre "" (letra), com as aspas
// - 'chord':  qualquer outro texto (normalmente acordes)
export function tokenizeSong(text) {
  const tokens = [];
  const regex = /(\[.*?\])|(".*?")|([^\["\]]+)/gs;
  for (const match of text.matchAll(regex)) {
    if (match[1]) tokens.push({ type: 'part', content: match[1] });
    else if (match[2]) tokens.push({ type: 'lyrics', content: match[2] });
    else if (match[3]) tokens.push({ type: 'chord', content: match[3] });
  }
  return tokens;
}
