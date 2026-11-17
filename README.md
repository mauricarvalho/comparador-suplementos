# Rótulo Real — comparador de suplementos (protótipo)

Coleta anúncios de whey/creatina/albumina no Mercado Livre, extrai peso, unidades, sabor, tipo e marca, casa com uma
tabela curada de rótulos, guarda histórico diário de preço e gera um relatório que decide "vale seguir ou não".
Inclui o site (ranking por categoria, página de marca, página de produto com alerta e custo por dia, índice mensal, metodologia). Sem domínio registrado ainda. Projeto, banco e chaves separados do site de pneus.

## Configurar (uma vez)

1. **Neon**: crie um banco novo. Copie a connection string (pooled) → `DATABASE_URL`.
2. **Vercel**: importe este repo como projeto novo (framework Next.js, raiz do repo). Em *Settings → Environment Variables*:
   `DATABASE_URL`, `ADMIN_TOKEN` (string aleatória longa), `CRON_SECRET` (idem), `MELI_APP_ID`, `MELI_SECRET`, `SITE_URL` (`https://<projeto>.vercel.app`).
3. **Mercado Livre** (developers.mercadolivre.com.br): na aplicação, adicione a redirect URI `https://<projeto>.vercel.app/api/ml/callback`.
   Pode ser a mesma aplicação do site de pneus (basta uma URI a mais) ou uma nova; os tokens ficam no banco deste projeto.
4. Deploy. Depois abra `https://<projeto>.vercel.app/api/admin/authorize?token=<ADMIN_TOKEN>` e conclua o OAuth.

## Rodar

| o quê | como |
|---|---|
| coleta manual (todas as queries, rodízio) | `GET /api/cron/crawl?token=…` (até 4 min; repita até `nextCursor` voltar a 0) |
| coleta de uma query só | `GET /api/cron/crawl?token=…&q=whey+protein&pages=1` |
| coleta automática | cron 09:00 e 21:00 UTC (vercel.json), autenticado por `CRON_SECRET` |
| re-parsear sem recrawl (mudou regra/tabela) | `GET /api/admin/reparse?token=…` |
| relatório | `GET /api/admin/report?token=…` (JSON) ou `&format=md` (Markdown, baixa como arquivo) |
| exportar | `GET /api/admin/export?token=…` (listings CSV) ou `&what=snapshots` |

Para me devolver o resultado: baixe o `report?format=md` (ou o CSV) e anexe no chat.

## Estrutura

- `src/lib/parse.ts` — parser de título + ficha técnica (peso, unidades, sabor, tipo, marca, flags, confiança)
- `src/lib/curated.ts` + `data/curated.json` — tabela curada de rótulos e matcher
- `src/lib/normalize.ts` — R$/kg, R$/100 g de proteína, R$/dose
- `src/lib/promo.ts` — detector de promoção falsa sobre o histórico diário
- `src/lib/ml.ts` — crawler (catálogo → itens), `src/lib/db.ts` — schema e queries
- `src/lib/report.ts` — relatório e decisão; `scripts/test-*.ts` — testes (rodam no `prebuild`)

## Critério de decisão (em `report.ts: THRESHOLDS`)

- ≥ 70 % dos anúncios relevantes com peso e unidades confiáveis (`confidence` ≠ baixa)
- tabela curada cobrindo ≥ 60 % do volume (soma de `sold_quantity`; sem ele, contagem)
- amostra mínima de 300 anúncios relevantes
- detector de promoção só opina com ≥ 7 dias de snapshots

## Tabela curada: regra de ouro

Nenhum valor de `dose_g`/`proteina_g` vai ao público sem `verificado: true` e `fonte` (foto do rótulo). Até lá o relatório marca o R$/100 g de proteína como estimativa. Conteúdo é só dado de rótulo; nenhuma alegação de saúde.

## Site

| página | o que mostra |
|---|---|
| `/`, `/whey`, `/creatina`, … | ranking por R$/100 g de proteína (ou R$/kg), filtro por sabor, métrica alternável, fotos do anúncio, excluídos com motivo |
| `/marca`, `/marca/<slug>` | contagens de honestidade dos anúncios, loja oficial vs. revendas, mapa de tamanhos, reformulações do rótulo (`revisoes` em `curated.json`) |
| `/produto/<id>` | melhor anúncio, "esse preço é bom?" (percentil 90 dias), custo por dia, todos os anúncios, alerta por preço de proteína |
| `/indice` | índice mensal por categoria (mediana dos mínimos diários) |
| `/metodologia` | como os números são feitos |

**Admin:** `/admin/login` com o `ADMIN_TOKEN` → painel com status da coleta, botões (coleta, re-parse, relatório, export, autorizar ML) e o interruptor **“ver site com dados fictícios”**, que vale só para a sua sessão (cookie + sessão de admin); visitantes e o cron sempre usam o banco.

**Ver o site sem banco (local):** `FIXTURE=1 npm run dev` (dados fictícios, faixa vermelha no topo). Nunca ligue `FIXTURE` na Vercel.

**Alertas por e-mail** (opcional): `RESEND_API_KEY` e `EMAIL_FROM` (e-mail da marca em domínio verificado no Resend). Sem eles o cadastro fica registrado e nada é enviado. Confirmação e cancelamento em `/alerta?token=…`.
