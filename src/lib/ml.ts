// Coleta no Mercado Livre. /sites/MLB/search é restrito a apps homologadas; o caminho aberto (igual ao site de pneus) é
// /products/search (catálogo) → /products/{id} (ficha do catálogo + buy box) → /products/{id}/items (vendedores) → /items/{id}
// (título do vendedor, preço, "De", ficha do anúncio). Cada chamada é uma fetch; o orçamento de tempo manda no volume.
import { parseListing, attrSummary, type MlAttr } from "./parse";
import { matchCurated } from "./curated";
import { upsertListings, type ListingIn } from "./db";
import { getAccessToken } from "./mlAuth";

export const QUERIES: { q: string; category: string }[] = [
  { q: "whey protein", category: "whey" },
  { q: "whey protein concentrado", category: "whey" },
  { q: "whey protein isolado", category: "whey" },
  { q: "whey protein 900g", category: "whey" },
  { q: "whey protein 1kg", category: "whey" },
  { q: "creatina", category: "creatina" },
  { q: "creatina monohidratada 300g", category: "creatina" },
  { q: "creatina 1kg", category: "creatina" },
  { q: "albumina", category: "albumina" },
  { q: "proteína vegetal", category: "proteina_vegetal" },
  { q: "hipercalórico", category: "hipercalorico" },
];

export type QueryStats = { found: number; candidates: number; items: number; priced: number; skippedDomain: number; noBuyBox: number; status: Record<string, number | null>; sampleDomains: string[]; sampleAttrIds: string[]; note?: string };

type Cand = { id: string; name: string; domain_id?: string; pictures?: { url: string }[] };
type Src = { item_id: string; price?: number; original_price?: number | null; seller_id?: number | string; sold_quantity?: number; permalink?: string; thumbnail?: string; title?: string; attributes?: MlAttr[]; status?: string; shipping?: { free_shipping?: boolean } };

export async function crawlQuery(q: string, opts: { pages?: number; limit?: number; itemsPerProduct?: number; deadline: number }): Promise<QueryStats> {
  const token = await getAccessToken();
  if (!token) throw new Error("Mercado Livre não autorizado: abra /api/admin/authorize?token=… e conclua o OAuth");
  const headers = { Authorization: `Bearer ${token}` };
  const limit = opts.limit ?? 50, pages = opts.pages ?? 2, perProduct = opts.itemsPerProduct ?? 5;
  const st: QueryStats = { found: 0, candidates: 0, items: 0, priced: 0, skippedDomain: 0, noBuyBox: 0, status: { search: null, product: null, productItems: null, item: null }, sampleDomains: [], sampleAttrIds: [] };
  const rows: ListingIn[] = [];
  const seenItems = new Set<string>();

  for (let offset = 0; offset < limit * pages; offset += limit) {
    if (Date.now() > opts.deadline) { st.note = "orçamento de tempo esgotado na paginação"; break; }
    const res = await fetch(`https://api.mercadolibre.com/products/search?status=active&site_id=MLB&q=${encodeURIComponent(q)}&limit=${limit}&offset=${offset}`, { headers, cache: "no-store" });
    if (st.status.search === null) st.status.search = res.status;
    if (!res.ok) { if (offset === 0) throw new Error(`ML products/search ${res.status} para "${q}"`); break; }
    const json = await res.json();
    const page = (json.results || []) as Cand[];
    if (!page.length) break;
    st.found += page.length;
    for (const r of page) if (r.domain_id && st.sampleDomains.length < 8 && !st.sampleDomains.includes(r.domain_id)) st.sampleDomains.push(r.domain_id);
    // Filtro de domínio: aceita qualquer coisa com SUPPLEMENT/PROTEIN/CREATIN no domain_id; sem domain_id, aceita (o parser decide).
    const cands = page.filter((r) => { if (r.domain_id && !/SUPPLEMENT|PROTEIN|CREATIN|NUTRI|SPORT/i.test(r.domain_id)) { st.skippedDomain++; return false; } return true; });
    st.candidates += cands.length;
    await processCandidates(cands);
    if (page.length < limit) break;
  }

  async function processCandidates(cands: Cand[]) {
    for (let i = 0; i < cands.length; i += 8) {
      if (Date.now() > opts.deadline) { st.note = "orçamento de tempo esgotado nos produtos"; return; }
      await Promise.all(cands.slice(i, i + 8).map(async (c) => {
        try {
          const dRes = await fetch(`https://api.mercadolibre.com/products/${c.id}`, { headers, cache: "no-store" });
          if (st.status.product === null) st.status.product = dRes.status;
          const d = dRes.ok ? await dRes.json() : null;
          const catAttrs: MlAttr[] = Array.isArray(d?.attributes) ? d.attributes : [];
          for (const a of catAttrs) if (a.id && st.sampleAttrIds.length < 40 && !st.sampleAttrIds.includes(a.id)) st.sampleAttrIds.push(a.id);
          let sources: Src[] = [];
          const bb = d?.buy_box_winner;
          if (bb?.item_id) sources = [bb];
          const piRes = await fetch(`https://api.mercadolibre.com/products/${c.id}/items?limit=${perProduct + 2}`, { headers, cache: "no-store" });
          if (st.status.productItems === null) st.status.productItems = piRes.status;
          if (piRes.ok) {
            const pi = await piRes.json();
            const list: Src[] = Array.isArray(pi?.results) ? pi.results : Array.isArray(pi) ? pi : [];
            for (const s of list) if (s?.item_id && !sources.some((x) => x.item_id === s.item_id)) sources.push(s);
          } else if (!sources.length) st.noBuyBox++;
          for (const src of sources.slice(0, perProduct)) {
            const itemId = String(src.item_id);
            if (seenItems.has(itemId)) continue;
            seenItems.add(itemId);
            const itRes = await fetch(`https://api.mercadolibre.com/items/${itemId}?attributes=price,original_price,shipping,seller_id,sold_quantity,permalink,thumbnail,status,title,attributes,domain_id,official_store_id`, { headers, cache: "no-store" });
            if (st.status.item === null) st.status.item = itRes.status;
            const it: (Src & { domain_id?: string; official_store_id?: number | string | null }) | null = itRes.ok ? await itRes.json() : null;
            if (it?.status && it.status !== "active") continue;
            const title = it?.title || src.title || c.name;
            const itemAttrs: MlAttr[] = Array.isArray(it?.attributes) ? it!.attributes! : Array.isArray(src.attributes) ? src.attributes : [];
            // Ficha do anúncio primeiro (é o que o vendedor declarou), depois a do catálogo preenche o que faltar.
            const merged: MlAttr[] = [...itemAttrs, ...catAttrs.filter((a) => !itemAttrs.some((b) => b.id === a.id))];
            const parsed = parseListing(title, merged);
            const m = matchCurated(title, parsed);
            const price = it?.price ?? src.price ?? null;
            const orig = it?.original_price ?? src.original_price ?? null;
            rows.push({
              item_id: itemId, catalog_id: c.id, domain_id: it?.domain_id || c.domain_id || null, query: q, title, catalog_name: c.name,
              permalink: it?.permalink || src.permalink || `https://produto.mercadolivre.com.br/${itemId.replace(/^MLB/, "MLB-")}`,
              thumbnail: (it?.thumbnail || src.thumbnail || d?.pictures?.[0]?.url || c.pictures?.[0]?.url || "").replace("http://", "https://") || null,
              seller_id: it?.seller_id != null ? String(it.seller_id) : src.seller_id != null ? String(src.seller_id) : null, seller: null,
              price: price != null ? Number(price) : null, original_price: orig != null && Number(orig) > Number(price ?? 0) ? Number(orig) : null,
              sold: it?.sold_quantity ?? src.sold_quantity ?? null,
              attrs: (() => { const a = attrSummary(merged); return Object.keys(a).length ? a : null; })(),
              attrs_raw: { item: itemAttrs.map(slim), catalog: catAttrs.map(slim) },
              parsed, curated_id: m?.id ?? null, weight_known: m?.weightKnown ?? null,
              official_store_id: it?.official_store_id != null ? String(it.official_store_id) : null,
            });
          }
        } catch { /* um produto com falha não derruba a query */ }
      }));
    }
  }

  // Nome do vendedor (uma chamada por vendedor distinto; falha é só cosmética).
  const sellerIds = [...new Set(rows.map((r) => r.seller_id).filter(Boolean))] as string[];
  const names = new Map<string, string>();
  for (let i = 0; i < sellerIds.length && Date.now() < opts.deadline; i += 10) {
    await Promise.all(sellerIds.slice(i, i + 10).map(async (id) => { try { const u = await fetch(`https://api.mercadolibre.com/users/${id}`, { headers, cache: "no-store" }).then((r) => (r.ok ? r.json() : null)); if (u?.nickname) names.set(id, u.nickname); } catch {} }));
  }
  for (const r of rows) if (r.seller_id && names.has(r.seller_id)) r.seller = names.get(r.seller_id)!;

  await upsertListings(rows);
  st.items = rows.length;
  st.priced = rows.filter((r) => (r.price ?? 0) > 0).length;
  if (st.status.item && st.status.item !== 200) st.note = `/items devolveu ${st.status.item}: título do vendedor e "De" indisponíveis`;
  return st;
}

/** Guarda só o que importa da ficha (id, nome, valor) — a ficha completa do ML tem metadados que triplicam o tamanho. */
function slim(a: MlAttr) { return { id: a.id, name: a.name, value_name: a.value_name ?? null, value_struct: a.value_struct ?? null }; }
