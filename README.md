# Diagnóstico Mindset Global — GBFP · Fundação Dom Cabral

Site que mostra o resultado individual do diagnóstico de Mindset Global (Javidan & Bowen, 2013) respondido no Tally.

**Endereço:** https://sophiapfonseca-beep.github.io/gbfp-global-mindset/
**Formulário:** https://tally.so/r/rDAPrv

## Como funciona

1. O participante abre o site e clica em **Iniciar diagnóstico** (ou abre o formulário do Tally direto).
2. O Tally calcula três somas, uma por capital: *Intellectual Score*, *Emotional Score* e *Social Score*. Cada capital tem 3 perguntas, que valem de 1 a 4 pontos, então cada soma vai de 3 a 12.
3. Ao enviar, o Tally redireciona para o site com o nome e as somas no endereço:
   ```
   https://sophiapfonseca-beep.github.io/gbfp-global-mindset/?n=@Full Name&i=@Intellectual Score&e=@Emotional Score&s=@Social Score
   ```
   (no Tally, em **Settings → Redirect on completion**, cada `@…` é inserido pela lista que aparece ao digitar `@`).
4. O site mostra a apresentação do Mindset Global e o gráfico de barras com as três pontuações (escala de 3 a 12).

Não há servidor nem banco de dados: as respostas ficam guardadas no próprio Tally (aba **Submissions**). O site só exibe o resultado de quem tem o link.

## Onde mudar as coisas

| O quê | Arquivo |
|---|---|
| Cores, fontes, espaçamentos | `src/styles.css` (cores no topo; bloco "GBFP layout") |
| Cabeçalho (marca FDC, título, arcos) | `src/components/Layout.jsx` |
| Texto de apresentação | `src/components/Intro.jsx` |
| Página de resultado | `src/pages/Direct.jsx` |
| Gráfico de barras | `src/components/BarChart.jsx` |
| Página inicial | `src/pages/Home.jsx` |
| Faixa de pontuação (3 a 12) | `DIRECT_SUM_RANGE` em `shared/assessment.config.js` |
| Endereço do formulário | script `build:pages` em `package.json` |

## Publicar uma alteração

O GitHub Pages publica a pasta **`docs/`** do ramo `main`. Depois de alterar os arquivos acima:

```bash
npm install
npm test
npm run build:pages   # gera docs/
git add -A && git commit -m "…" && git push
```

Em 1–2 minutos a nova versão está no ar. Editar os arquivos pelo site do GitHub não basta: é preciso gerar `docs/` de novo.

## Versão anterior

O projeto também contém uma versão com servidor (Netlify Functions, webhook do Tally, armazenamento e página `/admin`), que não está em uso. A documentação dela está em `README-netlify.md`.
