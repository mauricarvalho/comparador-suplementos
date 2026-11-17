// Camada de leitura do site. Carrega os anúncios ativos uma vez por request e calcula tudo em memória:
// o volume (milhares de anúncios) cabe folgado, e a lógica fica testável sem SQL.
import { cache } from "react";
import { activeListings, snapshots, type ListingRow, type SnapRow } from "./db";
import { CURATED, curatedById, slugify, type Curated } from "./curated";
import { metrics, type Metrics } from "./normalize";
import { classifyPromo, type PromoVerdict } from "./promo";
import { fixtureData } from "./fixture";
import { mockMode } from "./admin";
import type { Category, Flag } from "./parse";

export const CATEGORIES: { slug: string; cat: Category; nome: string; metricaPrincipal: "proteina" | "kg" }[] = [
  { slug: "whey", cat: "whey", nome: "Whey protein", metricaPrincipal: "proteina" },
  { slug: "creatina", cat: "creatina", nome: "Creatina", metricaPrincipal: "kg" },
  { slug: "albumina", cat: "albumina", nome: "Albumina", metricaPrincipal: "proteina" },
  { slug: "proteina-vegetal", cat: "proteina_vegetal", nome: "Proteína vegetal", metricaPrincipal: "proteina" },
  { slug: "hipercalorico", cat: "hipercalorico", nome: "Hipercalórico", metricaPrincipal: "kg" },
];
export const categoryBySlug = (slug: string) => CATEGORIES.find((c) => c.slug === slug);

export type Listing = ListingRow & { m: Metrics; curated: Curated | null; official: boolean; brandSlug: string | null };

export const loadAll = cache(async (): Promise<{ rows: Listing[]; snaps: SnapRow[] }> => {
  // Fictício só com FIXTURE=1 (local) ou para o admin logado que ligou o modo mockup; o resto do mundo vê o banco.
  const { rows, snaps } = (await mockMode()) ? fixtureData() : { rows: await activeListings(7), snaps: await snapshots(90) };
  const enriched: Listing[] = rows.map((r) => ({ ...r, m: metrics(r.price, r.parsed, r.curated_id), curated: r.curated_id ? curatedById(r.curated_id) || null : null, official: !!r.official_store_id || /loja oficial/i.test(r.seller || ""), brandSlug: r.parsed.brand ? slugify(r.parsed.brand) : null }));
  return { rows: enriched, snaps };
});

/** Motivo legível de um anúncio ficar fora do ranking (#8). */
export const FLAG_LABEL: Record<Flag, string> = {
  sem_peso: "peso líquido não informado", multi_peso: "mais de um peso no título", combo_misto: "combo com outro produto", sache_amostra: "sachê ou amostra",
  capsula_tablete: "cápsulas ou tabletes", barra: "barra de proteína", sabores_sortidos: "sabor “a escolher”", kit_ambiguo: "kit sem dizer quantos potes",
  peso_conflitante: "título e ficha técnica discordam", refil: "refil", acessorio: "acessório",
};
export function exclusionReason(l: Listing): string | null {
  if (l.parsed.confidence !== "baixa") return l.curated ? null : "rótulo ainda não lido para este produto";
  const f = l.parsed.flags.find((x) => x !== "refil");
  return f ? FLAG_LABEL[f] : "dados incompletos";
}

/** Ranking de uma categoria: só anúncios confiáveis com produto curado, ordenados pela métrica principal. */
export async function ranking(cat: Category) {
  const { rows, snaps } = await loadAll();
  const all = rows.filter((r) => r.parsed.category === cat && (r.price ?? 0) > 0 && !r.parsed.flags.includes("barra") && !r.parsed.flags.includes("acessorio"));
  const key = (l: Listing) => (CATEGORIES.find((c) => c.cat === cat)?.metricaPrincipal === "proteina" ? l.m.pricePer100gProtein : l.m.pricePerKg);
  const ranked = all.filter((l) => !exclusionReason(l) && key(l) != null).sort((a, b) => key(a)! - key(b)!);
  const excluded = all.filter((l) => exclusionReason(l)).map((l) => ({ l, reason: exclusionReason(l)! }));
  const promo = promoByItem(snaps);
  const flavors = [...new Set(ranked.map((l) => l.parsed.flavor).filter(Boolean))] as string[];
  const kgs = ranked.map((l) => l.m.pricePerKg!).filter(Boolean);
  const p100 = ranked.map((l) => l.m.pricePer100gProtein).filter((x): x is number => x != null);
  return { ranked, excluded, promo, flavors, stats: { n: all.length, ranked: ranked.length, excluded: excluded.length, kgMin: min(kgs), kgMax: max(kgs), p100Min: min(p100), p100Max: max(p100), fakePromos: ranked.filter((l) => promo.get(l.item_id)?.verdict === "promocao_falsa").length }, key };
}

export function promoByItem(snaps: SnapRow[]) {
  const by = new Map<string, SnapRow[]>();
  for (const s of snaps) (by.get(s.item_id) || by.set(s.item_id, []).get(s.item_id)!).push(s);
  const out = new Map<string, ReturnType<typeof classifyPromo>>();
  for (const [id, ss] of by) out.set(id, classifyPromo(ss.map((s) => ({ day: s.day, price: s.price, original: s.original }))));
  return out;
}
export const PROMO_LABEL: Record<PromoVerdict, string> = { historico_curto: "histórico curto", sem_de_por: "sem “de/por”", promocao_falsa: "“de/por” que nunca mudou", preco_inflado: "preço inflado antes de “baixar”", promocao_real: "queda real", indefinido: "oscila" };

/** Posição do preço de hoje no histórico do próprio anúncio (#6): 0 = mais caro que todos os dias, 100 = mais barato. */
export function pricePercentile(item: string, price: number, snaps: SnapRow[]): { pct: number; days: number } | null {
  const h = snaps.filter((s) => s.item_id === item && s.price > 0);
  if (h.length < 7) return null;
  const worse = h.filter((s) => s.price > price).length;
  return { pct: Math.round((worse / h.length) * 100), days: h.length };
}

// ---- Marca ----
export async function brandPage(slug: string) {
  const { rows, snaps } = await loadAll();
  const mine = rows.filter((r) => r.brandSlug === slug && (r.price ?? 0) > 0);
  if (!mine.length) return null;
  const brand = mine[0].parsed.brand!;
  const promo = promoByItem(snaps);
  const products = CURATED.filter((c) => c.marca === brand).map((c) => {
    const ls = mine.filter((l) => l.curated_id === c.id && !exclusionReason(l));
    const bySize = c.pesos_g.map((w) => { const xs = ls.filter((l) => l.parsed.netG && Math.abs(l.parsed.netG - w) / w <= 0.05); const p = xs.map((l) => l.m.pricePer100gProtein ?? l.m.pricePerKg!).filter(Boolean); return { w, n: xs.length, min: min(p), median: median(p) }; });
    return { c, listings: ls.length, bySize, best: ls.sort((a, b) => (a.m.pricePer100gProtein ?? a.m.pricePerKg!) - (b.m.pricePer100gProtein ?? b.m.pricePerKg!))[0] || null };
  });
  // #1 honestidade: contagens, sem opinião
  const kitAmb = mine.filter((l) => l.parsed.flags.includes("kit_ambiguo")).length;
  const assorted = mine.filter((l) => l.parsed.flags.includes("sabores_sortidos")).length;
  const withHist = mine.filter((l) => promo.get(l.item_id) && promo.get(l.item_id)!.verdict !== "historico_curto");
  const fake = withHist.filter((l) => promo.get(l.item_id)!.verdict === "promocao_falsa").length;
  const dePor = mine.filter((l) => l.original_price && l.original_price > (l.price || 0)).length;
  // #2 oficial vs revenda, por produto curado + tamanho
  const official = mine.filter((l) => l.official && !exclusionReason(l));
  const resale = mine.filter((l) => !l.official && !exclusionReason(l));
  const ovr = products.flatMap((p) => p.c.pesos_g.map((w) => {
    const sel = (xs: Listing[]) => xs.filter((l) => l.curated_id === p.c.id && l.parsed.netG && Math.abs(l.parsed.netG - w) / w <= 0.05).map((l) => l.m.unitPrice!);
    const o = sel(official), r = sel(resale);
    return o.length && r.length ? { produto: p.c.produto, w, oficial: min(o)!, revendaMin: min(r)!, revendaMediana: median(r)! } : null;
  }).filter((x): x is NonNullable<typeof x> => !!x));
  return { brand, slug, listings: mine.length, sellers: new Set(mine.map((l) => l.seller)).size, products, honesty: { kitAmb, assorted, dePor, withHistory: withHist.length, fake, verified: products.filter((p) => p.c.verificado).length, total: products.length }, officialVsResale: ovr };
}

export async function allBrands() {
  const { rows } = await loadAll();
  const by = new Map<string, { brand: string; slug: string; n: number; curated: number; best: number | null }>();
  for (const r of rows) {
    if (!r.parsed.brand || !r.brandSlug || !(r.price! > 0)) continue;
    const e = by.get(r.brandSlug) || by.set(r.brandSlug, { brand: r.parsed.brand, slug: r.brandSlug, n: 0, curated: 0, best: null }).get(r.brandSlug)!;
    e.n++;
    if (r.curated && !exclusionReason(r)) { e.curated++; const v = r.m.pricePer100gProtein; if (v != null && (e.best == null || v < e.best)) e.best = v; }
  }
  return [...by.values()].sort((a, b) => b.n - a.n);
}

// ---- Produto ----
export async function productPage(id: string) {
  const c = curatedById(id);
  if (!c) return null;
  const { rows, snaps } = await loadAll();
  const ls = rows.filter((l) => l.curated_id === id && (l.price ?? 0) > 0);
  const ok = ls.filter((l) => !exclusionReason(l)).sort((a, b) => (a.m.pricePer100gProtein ?? a.m.pricePerKg!) - (b.m.pricePer100gProtein ?? b.m.pricePerKg!));
  const promo = promoByItem(snaps);
  const cat = ls.length ? rows.filter((l) => l.parsed.category === c.categoria && !exclusionReason(l)).map((l) => l.m.pricePer100gProtein ?? l.m.pricePerKg!) : [];
  const best = ok[0] || null;
  // histórico do melhor anúncio (para o gráfico) e percentil (#6)
  const hist = best ? snaps.filter((s) => s.item_id === best.item_id).map((s) => ({ d: s.day, p: s.price / best.parsed.units })) : [];
  const pct = best ? pricePercentile(best.item_id, best.price!, snaps) : null;
  const catPct = best && cat.length ? Math.round((cat.filter((v) => v > (best.m.pricePer100gProtein ?? best.m.pricePerKg!)).length / cat.length) * 100) : null;
  return { c, listings: ok, excluded: ls.filter((l) => exclusionReason(l)).map((l) => ({ l, reason: exclusionReason(l)! })), best, hist, pct, catPct, promo, brandSlug: slugify(c.marca) };
}

// ---- Índice mensal (#10) ----
export async function monthlyIndex() {
  const { rows, snaps } = await loadAll();
  const byItem = new Map(rows.map((r) => [r.item_id, r]));
  // por categoria e mês: mediana do menor R$/100 g proteína (ou R$/kg) diário
  const daily = new Map<string, number[]>(); // `${cat}|${YYYY-MM}|${day}` → valores
  for (const s of snaps) {
    const l = byItem.get(s.item_id); if (!l || !l.curated || exclusionReason(l)) continue;
    const m = metrics(s.price, l.parsed, l.curated_id); const v = m.pricePer100gProtein ?? m.pricePerKg; if (v == null) continue;
    const k = `${l.parsed.category}|${s.day.slice(0, 7)}|${s.day}`;
    (daily.get(k) || daily.set(k, []).get(k)!).push(v);
  }
  const months = new Map<string, number[]>();
  for (const [k, vs] of daily) { const [cat, month] = k.split("|"); const kk = `${cat}|${month}`; (months.get(kk) || months.set(kk, []).get(kk)!).push(min(vs)!); }
  const out: Record<string, { month: string; median: number; days: number }[]> = {};
  for (const [kk, mins] of months) { const [cat, month] = kk.split("|"); (out[cat] ||= []).push({ month, median: median(mins)!, days: mins.length }); }
  for (const cat in out) out[cat].sort((a, b) => a.month.localeCompare(b.month));
  return out;
}

export function min(a: number[]) { return a.length ? Math.min(...a) : null; }
export function max(a: number[]) { return a.length ? Math.max(...a) : null; }
export function median(a: number[]) { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
export const brl = (v: number | null | undefined, digits = 2) => v == null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: digits, maximumFractionDigits: digits });
