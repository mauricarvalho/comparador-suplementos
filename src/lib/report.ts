// Relatório da fase de decisão. Função pura sobre as linhas do banco, para poder testar com dados sintéticos.
import type { ListingRow, SnapRow } from "./db";
import type { Flag } from "./parse";
import { metrics } from "./normalize";
import { classifyPromo, type PromoVerdict, MIN_DAYS } from "./promo";
import { CURATED } from "./curated";

export const THRESHOLDS = {
  /** % mínima de anúncios relevantes com peso e unidades confiáveis */
  reliableMin: 0.7,
  /** % mínima do volume (vendidos) dos anúncios relevantes coberta pela tabela curada */
  coverageMin: 0.6,
  /** amostra mínima para a decisão valer */
  minRelevant: 300,
  /** outlier de R$/kg vs mediana da categoria (kit escondido ou unidade marcada como kit) */
  // 1,8× pega o kit de 2 vendido como 1 (≈2×); 0,5× pega a unidade marcada como kit de 2. Variação normal entre vendedores fica em ±30%.
  outlierLow: 0.5, outlierHigh: 1.8,
};

export type Example = { item_id: string; title: string; price: number | null; permalink: string; note?: string };
type Count = { n: number; pct: number };
const pct = (a: number, b: number): Count => ({ n: a, pct: b ? Math.round((a / b) * 1000) / 10 : 0 });

export type Report = ReturnType<typeof buildReport>;

export function buildReport(rows: ListingRow[], snaps: SnapRow[], now = new Date()) {
  const priced = rows.filter((r) => (r.price ?? 0) > 0);
  // Relevante = é suplemento comparável por peso (não barra, não acessório, categoria reconhecida).
  const relevant = priced.filter((r) => r.parsed.category !== "outro" && !r.parsed.flags.includes("barra") && !r.parsed.flags.includes("acessorio"));
  const reliable = relevant.filter((r) => r.parsed.confidence !== "baixa");
  const vol = (r: ListingRow) => (r.sold && r.sold > 0 ? r.sold : 1); // sem sold_quantity, cada anúncio pesa 1
  const sum = (xs: ListingRow[]) => xs.reduce((a, r) => a + vol(r), 0);

  // --- por categoria ---
  const cats = [...new Set(relevant.map((r) => r.parsed.category))].sort();
  const byCategory = Object.fromEntries(cats.map((c) => {
    const rel = relevant.filter((r) => r.parsed.category === c);
    const rl = rel.filter((r) => r.parsed.confidence !== "baixa");
    const matched = rel.filter((r) => r.curated_id);
    const kg = rl.map((r) => metrics(r.price, r.parsed, r.curated_id).pricePerKg).filter((x): x is number => x != null);
    return [c, { relevant: rel.length, reliable: pct(rl.length, rel.length), curatedMatched: pct(matched.length, rel.length), curatedVolume: pct(sum(matched), sum(rel)), medianPricePerKg: round(median(kg)) }];
  }));

  // --- fontes e confiança ---
  const dist = <K extends string>(xs: ListingRow[], f: (r: ListingRow) => K) => { const o: Record<string, Count> = {}; for (const r of xs) { const k = f(r); o[k] ||= { n: 0, pct: 0 }; o[k].n++; } for (const k in o) o[k].pct = xs.length ? Math.round((o[k].n / xs.length) * 1000) / 10 : 0; return o; };
  const sources = { weight: dist(relevant, (r) => r.parsed.weightSrc), units: dist(relevant, (r) => r.parsed.unitsSrc), confidence: dist(relevant, (r) => r.parsed.confidence) };

  // --- falhas ---
  const ex = (r: ListingRow, note?: string): Example => ({ item_id: r.item_id, title: r.title, price: r.price, permalink: r.permalink, note });
  const flagNames: Flag[] = ["sem_peso", "multi_peso", "combo_misto", "sache_amostra", "capsula_tablete", "barra", "sabores_sortidos", "kit_ambiguo", "peso_conflitante", "refil", "acessorio"];
  const failures = Object.fromEntries(flagNames.map((f) => { const xs = priced.filter((r) => r.parsed.flags.includes(f)); return [f, { ...pct(xs.length, priced.length), examples: xs.slice(0, 5).map((r) => ex(r)) }]; }));
  // Peso que a linha curada não vende: provável parse errado ou kit escondido
  const wUnknown = relevant.filter((r) => r.curated_id && r.weight_known === false);
  // Outliers de R$/kg dentro da categoria (só nos confiáveis: é onde o erro dói, porque viraria número no site)
  const outliers: Example[] = [];
  for (const c of cats) {
    const rl = reliable.filter((r) => r.parsed.category === c);
    const kgs = rl.map((r) => ({ r, kg: metrics(r.price, r.parsed, r.curated_id).pricePerKg! })).filter((x) => x.kg);
    const med = median(kgs.map((x) => x.kg));
    if (!med) continue;
    for (const { r, kg } of kgs) if (kg < med * THRESHOLDS.outlierLow || kg > med * THRESHOLDS.outlierHigh) outliers.push(ex(r, `R$/kg ${round(kg)} vs mediana ${round(med)} (${c}); units=${r.parsed.units} netG=${r.parsed.netG}`));
  }

  // --- tabela curada ---
  const matched = relevant.filter((r) => r.curated_id);
  const unmatched = relevant.filter((r) => !r.curated_id);
  const unmatchedBrands = top(unmatched.map((r) => r.parsed.brand || "(sem marca)"), 15);
  const unmatchedTop = [...unmatched].sort((a, b) => vol(b) - vol(a)).slice(0, 25).map((r) => ex(r, `sold=${r.sold ?? "?"} brand=${r.parsed.brand ?? "—"} type=${r.parsed.ptype ?? "—"}`));
  const perProduct = CURATED.map((c) => {
    const xs = reliable.filter((r) => r.curated_id === c.id);
    const m = xs.map((r) => metrics(r.price, r.parsed, r.curated_id));
    const p100 = m.map((x) => x.pricePer100gProtein).filter((x): x is number => x != null);
    const kg = m.map((x) => x.pricePerKg).filter((x): x is number => x != null);
    return { id: c.id, marca: c.marca, produto: c.produto, listings: xs.length, volume: sum(xs), minPricePerKg: round(kg.length ? Math.min(...kg) : null), medianPricePerKg: round(median(kg)), minPer100gProtein: round(p100.length ? Math.min(...p100) : null), medianPer100gProtein: round(median(p100)), estimated: !c.verificado };
  }).filter((x) => x.listings > 0).sort((a, b) => b.volume - a.volume);
  const curated = {
    products: CURATED.length, verified: CURATED.filter((c) => c.verificado).length,
    matchedListings: pct(matched.length, relevant.length), matchedVolume: pct(sum(matched), sum(relevant)),
    matchedReliableVolume: pct(sum(reliable.filter((r) => r.curated_id)), sum(reliable)),
    productsWithListings: perProduct.length, unmatchedBrands, unmatchedTop, perProduct,
  };

  // --- promoção ---
  const byItem = new Map<string, SnapRow[]>();
  for (const s of snaps) (byItem.get(s.item_id) || byItem.set(s.item_id, []).get(s.item_id)!).push(s);
  const days = new Set(snaps.map((s) => s.day)).size;
  const verdicts: Record<PromoVerdict, number> = { historico_curto: 0, sem_de_por: 0, promocao_falsa: 0, preco_inflado: 0, promocao_real: 0, indefinido: 0 };
  const promoExamples: Example[] = [];
  const rowById = new Map(rows.map((r) => [r.item_id, r]));
  for (const [id, ss] of byItem) {
    const v = classifyPromo(ss.map((s) => ({ day: s.day, price: s.price, original: s.original })));
    verdicts[v.verdict]++;
    const r = rowById.get(id);
    if ((v.verdict === "promocao_falsa" || v.verdict === "preco_inflado") && r && promoExamples.length < 15) promoExamples.push(ex(r, `${v.verdict}: ${JSON.stringify(v.detail)}`));
  }
  const withDePor = priced.filter((r) => r.original_price && r.original_price > (r.price || 0)).length;
  const promo = { daysOfHistory: days, minDaysNeeded: MIN_DAYS, listingsShowingDePorToday: pct(withDePor, priced.length), verdicts, examples: promoExamples };

  // --- decisão ---
  const reliablePct = relevant.length ? reliable.length / relevant.length : 0;
  const coveragePct = sum(relevant) ? sum(matched) / sum(relevant) : 0;
  const enough = relevant.length >= THRESHOLDS.minRelevant;
  const a = reliablePct >= THRESHOLDS.reliableMin, b = coveragePct >= THRESHOLDS.coverageMin;
  const decision = {
    sampleOk: enough, reliablePct: round(reliablePct * 100), reliableOk: a, coveragePct: round(coveragePct * 100), coverageOk: b,
    promoReady: days >= MIN_DAYS,
    verdict: !enough ? "inconclusivo: amostra pequena" : a && b ? "SEGUIR" : a ? "quase: parser ok, ampliar tabela curada" : b ? "quase: tabela ok, melhorar parser" : "NÃO SEGUIR com a abordagem atual",
    thresholds: THRESHOLDS,
  };

  return {
    generatedAt: now.toISOString(),
    totals: { listings: rows.length, priced: priced.length, relevant: relevant.length, reliable: pct(reliable.length, relevant.length), sellers: new Set(priced.map((r) => r.seller || r.item_id)).size, catalogProducts: new Set(priced.map((r) => r.catalog_id)).size },
    byCategory, sources, failures, weightUnknownForLine: { ...pct(wUnknown.length, matched.length), examples: wUnknown.slice(0, 10).map((r) => ex(r, `netG=${r.parsed.netG} units=${r.parsed.units} → ${r.curated_id}`)) },
    outliers: { n: outliers.length, examples: outliers.slice(0, 15) }, curated, promo, decision,
  };
}

function median(a: number[]): number | null { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function round(x: number | null): number | null { return x == null ? null : Math.round(x * 100) / 100; }
function top(xs: string[], n: number) { const o = new Map<string, number>(); for (const x of xs) o.set(x, (o.get(x) || 0) + 1); return [...o].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ k, n: v })); }

/** Versão em Markdown para colar no chat / ler sem ferramenta. */
export function reportMarkdown(r: Report): string {
  const L: string[] = [];
  const c = (x: Count) => `${x.n} (${x.pct}%)`;
  L.push(`# Protótipo suplementos — relatório ${r.generatedAt.slice(0, 16).replace("T", " ")}`);
  L.push(`\n## Decisão: **${r.decision.verdict}**`);
  L.push(`- Confiáveis: ${r.decision.reliablePct}% (limite ${THRESHOLDS.reliableMin * 100}%) → ${r.decision.reliableOk ? "ok" : "abaixo"}`);
  L.push(`- Cobertura da tabela curada (volume): ${r.decision.coveragePct}% (limite ${THRESHOLDS.coverageMin * 100}%) → ${r.decision.coverageOk ? "ok" : "abaixo"}`);
  L.push(`- Amostra: ${r.totals.relevant} anúncios relevantes (mínimo ${THRESHOLDS.minRelevant}) → ${r.decision.sampleOk ? "ok" : "pequena"}`);
  L.push(`- Histórico: ${r.promo.daysOfHistory} dia(s) (detector de promoção precisa de ${r.promo.minDaysNeeded})`);
  L.push(`\n## Totais\n- anúncios: ${r.totals.listings}; com preço: ${r.totals.priced}; relevantes: ${r.totals.relevant}; confiáveis: ${c(r.totals.reliable)}\n- vendedores: ${r.totals.sellers}; produtos de catálogo: ${r.totals.catalogProducts}`);
  L.push(`\n## Por categoria\n| categoria | relevantes | confiáveis | casam c/ tabela | volume coberto | mediana R$/kg |\n|---|---|---|---|---|---|`);
  for (const [k, v] of Object.entries(r.byCategory)) L.push(`| ${k} | ${v.relevant} | ${c(v.reliable)} | ${c(v.curatedMatched)} | ${c(v.curatedVolume)} | ${v.medianPricePerKg ?? "—"} |`);
  L.push(`\n## Fontes do dado (anúncios relevantes)`);
  for (const [k, v] of Object.entries(r.sources)) L.push(`- ${k}: ${Object.entries(v).map(([a, b]) => `${a} ${c(b)}`).join(", ")}`);
  L.push(`\n## Falhas (% dos anúncios com preço)`);
  for (const [k, v] of Object.entries(r.failures)) if (v.n) { L.push(`- **${k}**: ${c(v)}`); for (const e of v.examples.slice(0, 3)) L.push(`    - ${e.title} — R$ ${e.price} — ${e.permalink}`); }
  L.push(`- **peso fora da linha curada**: ${c(r.weightUnknownForLine)}`); for (const e of r.weightUnknownForLine.examples.slice(0, 5)) L.push(`    - ${e.title} (${e.note})`);
  L.push(`- **outliers de R$/kg entre confiáveis**: ${r.outliers.n}`); for (const e of r.outliers.examples.slice(0, 8)) L.push(`    - ${e.title} — ${e.note}`);
  L.push(`\n## Tabela curada\n- ${r.curated.products} produtos (${r.curated.verified} verificados no rótulo); ${r.curated.productsWithListings} com anúncio\n- casam: ${c(r.curated.matchedListings)} dos anúncios; ${c(r.curated.matchedVolume)} do volume; ${c(r.curated.matchedReliableVolume)} do volume confiável`);
  L.push(`- marcas sem casar: ${r.curated.unmatchedBrands.map((x) => `${x.k} (${x.n})`).join(", ")}`);
  L.push(`- maiores sem casar:`); for (const e of r.curated.unmatchedTop.slice(0, 10)) L.push(`    - ${e.title} — ${e.note}`);
  L.push(`\n| produto | anúncios | volume | min R$/kg | mediana R$/kg | min R$/100g prot | mediana R$/100g prot |\n|---|---|---|---|---|---|---|`);
  for (const p of r.curated.perProduct.slice(0, 30)) L.push(`| ${p.marca} ${p.produto}${p.estimated ? " *" : ""} | ${p.listings} | ${p.volume} | ${p.minPricePerKg ?? "—"} | ${p.medianPricePerKg ?? "—"} | ${p.minPer100gProtein ?? "—"} | ${p.medianPer100gProtein ?? "—"} |`);
  L.push(`\n\\* proteína por dose ainda não verificada no rótulo (estimativa)`);
  L.push(`\n## Promoção\n- anúncios exibindo De/Por hoje: ${c(r.promo.listingsShowingDePorToday)}\n- veredictos: ${Object.entries(r.promo.verdicts).map(([k, v]) => `${k} ${v}`).join(", ")}`);
  for (const e of r.promo.examples.slice(0, 8)) L.push(`    - ${e.title} — ${e.note}`);
  return L.join("\n");
}
