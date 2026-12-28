# @worshipcifras/chords

Lógica pura de cifras do Worship Cifras: interpretação do texto (`parseSong`), transposição
(`transposeChords`, `transposeTone`, `parseCapo`), tokenização, detecção do tom pelos acordes
(`detectKey`, `compareTone`, `analyzeKey`; o tom gravado vale pela abertura da música, e `compareTone`
diz se a correção pode ser automática) e formas de violão para os
diagramas de acorde (`chordShape`, as formas curadas; `chordVoicings`, posições para qualquer acorde a partir das notas, com dedos e pestana), a cifra simplificada (`simplifyChords`, acordes básicos na mesma coluna; `easyCapo`, a casa do capotraste com menos pestanas, sem mudar o som), além da letra pura para a busca por trecho (`extractLyrics`) e do tom do arquivo do pad (`padKey`, `PAD_ROOTS`: "F#" vira Gb/maj, os 12 nomes fixos em bemol do Storage). Sem React, Firestore ou APIs do
navegador. É a fonte única usada pelo app, pelo site público, pelo job do acervo e pelas Cloud Functions.

## Uso

```sh
npm install github:gustavohonorio/worshipcifras_chords#v1.8.0
```

```js
import { parseSong, transposeChords } from '@worshipcifras/chords';
```

## Formato da cifra

- `[Refrão]`: parte da música
- `"letra"`: letra
- o resto: acordes (ou linhas mistas de acordes e palavras)
- `\n` literal (gravado no banco) vale como quebra de linha

## Mudanças

1. Altere `src/`, os testes em `test/` e, se mudar alguma exportação, o `index.d.ts`.
2. `npm test && npm run typecheck`.
3. Suba a versão no `package.json`, faça o merge e crie a tag: `git tag vX.Y.Z && git push --tags`.
4. Em cada repositório que deve receber a mudança:
   `npm install github:gustavohonorio/worshipcifras_chords#vX.Y.Z` (no site: `pnpm add ...`).
