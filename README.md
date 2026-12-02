# Global Mindset Assessment — GBFP · Fundação Dom Cabral

Site de resultados individuais da avaliação de Global Mindset (Javidan & Bowen, 2013) aplicada aos participantes do Global Business and Finance Program.

Tudo roda dentro do **Netlify**: páginas, funções de servidor e armazenamento (Netlify Blobs). Não é preciso nenhum serviço de banco de dados externo.

**Fluxo:** participante abre o site → clica em *Start the assessment* → o site gera um código secreto e abre o formulário Tally com esse código num campo oculto → o participante responde e envia → o Tally envia as respostas ao webhook do site (assinadas) → o servidor valida, calcula as pontuações e grava no armazenamento do Netlify (Netlify Blobs) → o Tally redireciona o participante para `/result?t=<código>` → a página busca o resultado (aguardando alguns segundos se o webhook ainda não chegou) e mostra o relatório com o gráfico radar.

---

## 1. Estrutura do projeto

```
gbfp-global-mindset/
├── shared/
│   ├── assessment.config.js   ← ⚙️ CONFIGURAÇÃO EDITÁVEL (escala, mapeamento, faixas)
│   ├── scoring.js             ← motor de cálculo (puro, testado)
│   └── interpretation.js      ← textos da interpretação automática (editáveis)
├── netlify/
│   ├── functions/
│   │   ├── tally-webhook.mjs  ← POST /api/tally-webhook  (recebe o Tally)
│   │   ├── get-result.mjs     ← GET  /api/result?t=…     (devolve 1 resultado)
│   │   └── admin.mjs          ← POST /api/admin          (página /admin da equipe)
│   └── lib/
│       ├── handlers.js        ← lógica do webhook e da consulta
│       ├── security.js        ← assinatura HMAC, hash do código, respostas
│       └── store.js           ← armazenamento (Netlify Blobs)
├── src/                       ← frontend React (Vite + Recharts)
│   ├── pages/Home.jsx, Result.jsx, Admin.jsx, NotFound.jsx
│   ├── components/Charts.jsx (radar, medidor, barras), Layout.jsx
│   ├── lib/session.js
│   └── styles.css             ← identidade visual (cores no topo do arquivo)
├── scripts/
│   └── local-e2e.mjs          ← teste ponta a ponta local (só desenvolvimento)
├── tests/                     ← testes automatizados (dados fictícios)
├── netlify.toml               ← build, rotas e cabeçalhos de segurança
├── .env.example               ← modelo das variáveis de ambiente
└── package.json
```

---

## 2. O que VOCÊ precisa preencher (não foi inventado)

Tudo fica em **`shared/assessment.config.js`**, marcado com `>>> FILL IN <<<`.

| Item | O que definir | Padrão atual |
|---|---|---|
| `SCALE` | Escala das perguntas pontuadas (ex.: Likert 1–5 ou 1–7) | `1–5` — **confirme** |
| Mapeamento das perguntas | Qual pergunta pertence a qual dimensão, e quais são invertidas | Método B (códigos no texto) ativo; nenhuma chave cadastrada |
| Número de perguntas | **Não precisa configurar**: toda pergunta mapeada conta | — |
| `BANDS` | Faixas descritivas usadas na interpretação | Emerging 0–39, Developing 40–59, Established 60–79, Advanced 80–100 — **ajuste se o programa tiver as suas** |
| `DIMENSIONS[].weight` | Peso de cada dimensão no resultado geral | Pesos iguais |
| Campo de nome | Como o nome é identificado | Primeiro campo de texto cujo rótulo contém "name"/"nome" |

### Como o cálculo funciona

1. Cada resposta é convertida para 0–100: `(resposta − mín) / (máx − mín) × 100`.
2. Itens invertidos: `100 − valor`.
3. Pontuação da dimensão = média dos seus itens.
4. Resultado geral = média ponderada das três dimensões (pesos iguais por padrão).

Exemplo com escala 1–5: respostas 5, 4, 3 → 100, 75, 50 → dimensão = 75.

### Mapeamento das perguntas — escolha um método

**Método A — por chave do campo Tally (recomendado; o participante não vê nada).**
Depois de criar o formulário e configurar o webhook (seção 4), envie uma resposta de teste. Em Tally → *Integrations* → *Webhooks* → *Events*, abra o evento: cada pergunta aparece com `"key": "question_xxxxx"`. Copie as chaves para:

```js
export const QUESTION_KEY_MAP = {
  'question_mVGEg3': { dimension: 'intellectual' },
  'question_3EKz4n': { dimension: 'psychological', reverse: true },
  'question_w4Q7lo': { dimension: 'social' },
  // …uma linha por pergunta
};
```

Se usar só o Método A, defina `ENABLE_LABEL_CODES = false`.

**Método B — código no início do texto da pergunta.** Comece cada pergunta no Tally com `IC1.`, `PC1.`, `SC1.`… (Intellectual / Psychological / Social Capital). Um `R` no final marca item invertido: `PC4R.`. Simples, mas o código fica visível para o participante.

> Tipos de pergunta suportados: **Linear scale** (recomendado), Rating, Multiple choice/Dropdown (o número no início da opção, ex. "4 – Agree", ou a posição da opção) e Matrix (uma linha = um item). Os testes cobrem todos, mas apenas o formato *Linear scale* segue exatamente a documentação pública do Tally; se usar Matrix, faça o teste da seção 6 antes da aplicação real.

Se faltar resposta mapeada para alguma dimensão, ou se uma resposta estiver fora da escala, o webhook **recusa** a submissão com uma mensagem clara (visível no log da função no Netlify). O Tally tenta reenviar automaticamente; depois de corrigir a configuração e publicar, a resposta é processada.

Depois de qualquer mudança nas regras, altere `SCORING_VERSION` (cada resultado grava a versão usada).

---

## 3. Armazenamento dos resultados (automático)

Os resultados ficam no **Netlify Blobs**, o armazenamento interno do próprio Netlify (incluído no plano gratuito). **Não há nada a configurar**: o Netlify cria o espaço `gm-results` na primeira resposta recebida e fornece as credenciais às funções automaticamente.

- Os dados só podem ser lidos pelas funções do site. Não existe endereço público para eles.
- Para a equipe do programa consultar e exportar os resultados, use a página **`/admin`** (seção 8), protegida pela senha `ADMIN_KEY`.
- No painel do Netlify, os dados também aparecem em **Project → Blobs → gm-results**.

---

## 4. Configurar o Tally

1. Crie o formulário com as perguntas (ver seção 2) e um campo de texto para o nome completo ("Full name").
2. Adicione um bloco **Hidden fields** (digite `/hidden` no editor) com **dois** campos, exatamente com estes nomes:
   - `token`
   - `test`
3. **Settings → Redirect on completion:** ative e informe
   `https://SEU-SITE.netlify.app/result?t=@token`
   (ao digitar `@`, o Tally mostra a lista de campos; escolha o campo oculto **token**). Confira que, no endereço final, o `@token` ficou como uma etiqueta/campo inserido, não como texto puro.
4. **Integrations → Webhooks → Connect:**
   - Endpoint URL: `https://SEU-SITE.netlify.app/api/tally-webhook`
   - **Signing secret:** crie uma senha longa e aleatória (ex.: gere com um gerador de senhas, 40+ caracteres). Ela será `TALLY_SIGNING_SECRET`. **Obrigatório**: sem ela o site recusa tudo.
5. Publique o formulário. O endereço público (`https://tally.so/r/XXXXXX`) será `VITE_TALLY_FORM_URL`, e o código `XXXXXX` será `TALLY_FORM_ID`.

> **Importante:** divulgue aos participantes o **endereço do site**, não o do Tally. É o site que gera o código pessoal. Se alguém responder pelo link direto do Tally, a resposta é gravada mas fica sem link — veja "Recuperar um link" (seção 8).

---

## 5. Publicar no Netlify

O site tem funções de servidor, por isso **não use "arrastar e soltar" a pasta `dist`** (as funções não seriam publicadas). Use uma das opções:

### Opção A — via GitHub (recomendada)
1. Crie um repositório no GitHub e envie o conteúdo desta pasta (o `.gitignore` já exclui `node_modules`, `dist` e `.env`).
2. No Netlify: **Add new site → Import an existing project → GitHub** → escolha o repositório. Build command e publish directory já vêm do `netlify.toml` (`npm run build` / `dist`).
3. Antes do primeiro deploy (ou logo depois), vá em **Site configuration → Environment variables** e crie:

| Variável | Valor | Secreta? |
|---|---|---|
| `TALLY_SIGNING_SECRET` | o signing secret definido no Tally | **sim** |
| `TALLY_FORM_ID` | ID do formulário (ex. `wMxyz1`) — recomendado | não |
| `VITE_TALLY_FORM_URL` | `https://tally.so/r/wMxyz1` | não |
| `ADMIN_KEY` | senha da página `/admin` (20+ caracteres, aleatória). Sem ela, a página fica desativada | **sim** |
| `VITE_LOGO_URL` | opcional: caminho de um logotipo oficial, ex. `/brand/logo.svg` (coloque o arquivo em `public/brand/`) | não |

   Marque as secretas como *Contains secret values* e com escopo **Functions**. `VITE_…` precisam do escopo **Builds**.
4. **Deploys → Trigger deploy → Deploy site** (variáveis `VITE_` só valem após um novo build).
5. Copie o endereço do site e volte ao Tally para ajustar o webhook e o redirecionamento (seção 4), se ainda não tiver feito.

### Opção B — via Netlify CLI
```bash
npm install
npx netlify-cli login
npx netlify-cli init            # cria/conecta o site
npx netlify-cli env:set TALLY_SIGNING_SECRET "…"   # repita para cada variável
npx netlify-cli deploy --build --prod
```

---

## 6. Testar depois de publicar (com dados marcados como TESTE)

1. Abra `https://SEU-SITE.netlify.app/?test=1` — aparece um aviso amarelo "Test mode".
2. Clique em *Start the assessment*, responda e envie.
3. Você será levado ao relatório, que mostra a faixa **TEST DATA** no topo.
4. Em `/admin`, a resposta aparece marcada como **TEST** (só com "Show test data" ligado) e fica fora do CSV padrão.
5. Confira as pontuações à mão com a fórmula da seção 2.
6. Teste a proteção: altere uma letra do `t=` no endereço → deve aparecer "Your result is not available yet" após a espera.
7. Se algo falhar: Netlify → **Logs → Functions → tally-webhook** mostra o motivo (assinatura inválida, pergunta não mapeada, resposta fora da escala…). No Tally, o painel do webhook mostra o status de cada envio e permite reenviar.

Para apagar os testes: em `/admin`, clique em **Delete test data** (duas vezes, para confirmar).

---

## 7. Segurança — o que está implementado

- **Link individual impossível de adivinhar:** código aleatório de 256 bits. Trocar parâmetros na URL não leva a outro participante.
- **Código não fica no banco:** guarda-se só o hash SHA-256. Mesmo quem visse a tabela não conseguiria montar links.
- **Sem listagem:** não existe endpoint que liste resultados; a API devolve só nome, data e pontuações do dono do link (nunca e-mail ou respostas).
- **Webhook autenticado:** assinatura HMAC-SHA256 do Tally verificada em tempo constante; filtro opcional pelo ID do formulário; limite de tamanho; validação completa do conteúdo e da escala.
- **Idempotência:** reenvios do Tally não duplicam resultados; um link reutilizado mantém o primeiro resultado.
- **Armazenamento fechado:** o Netlify Blobs não tem endereço público; só as funções do site leem e gravam. Gravações condicionais garantem que um link nunca aponte para dois resultados.
- **Página `/admin` protegida:** senha `ADMIN_KEY` verificada no servidor, limite de 10 tentativas por minuto por IP; a senha não fica salva no navegador.
- **Credenciais só em variáveis de ambiente.**
- **Cabeçalhos:** CSP restritiva, `no-referrer` (o código não vaza para outros sites), `noindex`, `no-store` nos resultados, limite de 60 consultas/minuto por IP na API.
- O localStorage guarda apenas o último código, como atalho "Open my latest result" — não é armazenamento de resultados.

---

## 8. Página da equipe (`/admin`)

Abra `https://SEU-SITE.netlify.app/admin` e informe a senha `ADMIN_KEY`. Lá você pode:

- **ver todos os resultados** (nome, e-mail, data e as quatro pontuações);
- **baixar um CSV** (abre no Excel), por padrão só com os resultados reais;
- **criar um link novo** para quem perdeu o seu ou respondeu pelo endereço direto do Tally (o link antigo deixa de funcionar; o novo aparece uma única vez, então copie e envie ao participante);
- **apagar os dados de teste**.

---

## 9. Desenvolvimento local e testes

```bash
npm install
npm test                                   # 18 testes: cálculo, mapeamento, webhook, segurança, admin, Netlify Blobs
VITE_TALLY_FORM_URL=https://tally.so/r/X npm run build
npm run e2e                                # servidor local + Netlify Blobs local + envios assinados fictícios
npm run e2e -- --serve                     # idem, e mantém o site aberto em http://localhost:8899
```

Para rodar com o Netlify de verdade no seu computador: copie `.env.example` para `.env`, preencha e use `npx netlify-cli dev`.

## 10. Personalização visual

A paleta segue o manual de marca da FDC e fica no topo de `src/styles.css`: **Roxo/berinjela `#65266D`** (principal — títulos, botões, gráficos), **Lilás `#8443B2`** (secundária — área do radar, rótulos de destaque) e **Laranja `#FF834F`** (secundária). Nos gráficos, cada dimensão tem uma cor fixa — Intellectual = berinjela, Psychological = lilás, Social = laranja — usada nos pontos do radar e nas barras (definida em `DIM_COLORS`, em `src/components/Charts.jsx`). O medidor geral usa um degradê berinjela → lilás → laranja ao longo da escala 0–100, e a área do radar um degradê lilás → laranja. O laranja é usado só em elementos gráficos, nunca em texto pequeno, porque tem pouco contraste sobre o branco. O fundo das seções usa um tom claro derivado do Off white `#D9D9D2`. O logotipo oficial pode ser adicionado em `public/brand/` e referenciado por `VITE_LOGO_URL`; sem ele, o cabeçalho mostra o nome em texto.

O relatório mostra: identificação, resultado geral (com um resumo automático que aponta a dimensão mais alta e a mais baixa), gráfico radar, barras por dimensão e os três cards de dimensão com interpretação por faixa. Os textos ficam em `shared/interpretation.js`. O arquivo também contém textos de pontos fortes, sugestões de desenvolvimento e equilíbrio do perfil, que não aparecem na página atual mas podem ser reexibidos se desejado.
