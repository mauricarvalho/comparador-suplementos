import { buildReport, reportMarkdown } from "../src/lib/report";
import { parseListing } from "../src/lib/parse";
import { matchCurated } from "../src/lib/curated";
import type { ListingRow, SnapRow } from "../src/lib/db";

let seq = 0;
const row = (title: string, price: number, sold = 10, extra: Partial<ListingRow> = {}): ListingRow => {
  const parsed = parseListing(title);
  const m = matchCurated(title, parsed);
  const id = `MLB${++seq}`;
  return { item_id: id, catalog_id: `MLB-C${seq}`, domain_id: "MLB-SPORTS_SUPPLEMENTS", query: "whey protein", title, catalog_name: title, permalink: `https://x/${id}`, seller: "loja", price, original_price: null, sold, attrs: null, parsed, curated_id: m?.id ?? null, weight_known: m?.weightKnown ?? null, first_seen: "2026-01-01", seen_at: "2026-01-10", ...extra };
};

// 320 anúncios: 250 confiáveis e casados, 40 confiáveis sem marca na tabela, 30 ruins → ~78% confiável, cobertura alta
const rows: ListingRow[] = [];
for (let i = 0; i < 250; i++) rows.push(row(`Whey Protein Concentrado 1kg Growth Chocolate ${i}`, 90 + (i % 30), 50));
for (let i = 0; i < 40; i++) rows.push(row(`Whey Protein 900g Marca Xyz Baunilha`, 80, 5));
for (let i = 0; i < 15; i++) rows.push(row(`Whey Protein Growth Sabores`, 95, 5));
for (let i = 0; i < 15; i++) rows.push(row(`Kit Whey Protein 1kg + Creatina 300g Growth`, 150, 5));
// kit escondido: 1 kg Growth a R$ 190 (2× a mediana) sem dizer kit → outlier
rows.push(row(`Whey Protein Concentrado 1kg Growth Chocolate Oferta`, 250, 5));
// barra e acessório não contam como relevantes
rows.push(row(`Barra De Proteína 12 Un Integralmedica`, 60, 100));
rows.push(row(`Coqueteleira Growth`, 20, 100));

// Snapshots: 10 dias para 3 anúncios; um com De/Por fixo
const snaps: SnapRow[] = [];
for (let d = 1; d <= 10; d++) {
  const day = `2026-01-${String(d).padStart(2, "0")}`;
  snaps.push({ item_id: "MLB1", day, price: 90, original: 140 });
  snaps.push({ item_id: "MLB2", day, price: 90 + d, original: null });
  snaps.push({ item_id: "MLB3", day, price: d < 10 ? 120 : 95, original: d < 10 ? null : 120 });
}

const r = buildReport(rows, snaps, new Date("2026-01-10T12:00:00Z"));
let fail = 0;
const expect = (cond: boolean, msg: string) => { if (!cond) { fail++; console.error(`✗ ${msg}`); } };
expect(r.totals.relevant === 321, `relevantes ${r.totals.relevant} ≠ 321`);
expect(r.totals.reliable.n === 291, `confiáveis ${r.totals.reliable.n} ≠ 291`);
expect(r.decision.reliableOk, `reliable ${r.decision.reliablePct}% deveria passar`);
expect(r.decision.coverageOk, `coverage ${r.decision.coveragePct}% deveria passar`);
expect(r.decision.verdict === "SEGUIR", `veredicto ${r.decision.verdict}`);
expect(r.failures.sabores_sortidos.n === 15, `sabores_sortidos ${r.failures.sabores_sortidos.n}`);
expect(r.failures.combo_misto.n === 15, `combo_misto ${r.failures.combo_misto.n}`);
expect(r.outliers.n === 1, `outliers ${r.outliers.n} ≠ 1`);
expect(r.promo.verdicts.promocao_falsa === 1 && r.promo.verdicts.promocao_real === 1 && r.promo.verdicts.sem_de_por === 1, `promo ${JSON.stringify(r.promo.verdicts)}`);
expect(r.curated.unmatchedBrands[0]?.k === "(sem marca)", `marcas sem casar ${JSON.stringify(r.curated.unmatchedBrands)}`);
expect(r.byCategory.whey.medianPricePerKg != null, "mediana R$/kg");

// Amostra pequena → inconclusivo
const small = buildReport(rows.slice(0, 50), [], new Date());
expect(small.decision.verdict.startsWith("inconclusivo"), `pequeno: ${small.decision.verdict}`);
// Vazio não quebra
const empty = buildReport([], [], new Date());
expect(empty.totals.relevant === 0 && empty.decision.verdict.startsWith("inconclusivo"), "vazio");

const md = reportMarkdown(r);
expect(md.includes("## Decisão: **SEGUIR**") && md.includes("| whey |"), "markdown");
if (process.argv.includes("--print")) console.log(md);
console.log(`report: ${14 - fail}/14 ok`);
if (fail) process.exit(1);
