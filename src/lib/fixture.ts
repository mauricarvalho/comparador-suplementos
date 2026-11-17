// Dados FICTÍCIOS para navegar o site sem banco (FIXTURE=1). Determinísticos (seed fixa) para a tela ser a mesma a cada build.
// Marcas e produtos vêm da tabela curada (nomes reais); preços, vendedores, vendas e histórico são inventados.
import { CURATED } from "./curated";
import { parseListing } from "./parse";
import type { ListingRow, SnapRow } from "./db";

// FIXTURE=1 (só local) é lido em admin.mockMode(); aqui fica só o gerador.

let seed = 20261117;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];

const SELLERS = ["Loja Oficial", "Suplementos Fit BR", "Atacado do Whey", "Nutri Store SP", "Mega Suple", "Revenda Rápida", "Casa do Atleta"];
const FLAVORS = ["Chocolate", "Baunilha", "Morango", "Cookies and Cream", "Natural", "Doce de Leite"];

let cache: { rows: ListingRow[]; snaps: SnapRow[] } | null = null;

export function fixtureData(): { rows: ListingRow[]; snaps: SnapRow[] } {
  if (cache) return cache;
  seed = 20261117;
  const rows: ListingRow[] = [];
  const snaps: SnapRow[] = [];
  const today = new Date("2026-11-17T06:00:00Z");
  const dayStr = (d: number) => new Date(today.getTime() - d * 864e5).toISOString().slice(0, 10);
  let n = 0;
  for (const c of CURATED) {
    // Preço base por kg plausível por categoria/tipo (fictício)
    const baseKg = c.categoria === "creatina" ? 180 + rnd() * 120 : c.categoria === "albumina" ? 70 + rnd() * 30 : c.categoria === "hipercalorico" ? 45 + rnd() * 20 : c.tipo === "isolado" || c.tipo === "hidrolisado" ? 170 + rnd() * 80 : 95 + rnd() * 50;
    for (const w of c.pesos_g) {
      const sellers = 2 + Math.floor(rnd() * 4);
      for (let s = 0; s < sellers; s++) {
        const official = s === 0 && rnd() < 0.6;
        const seller = official ? `${c.marca} Loja Oficial` : pick(SELLERS.slice(1));
        const units = rnd() < 0.12 ? 2 : 1;
        const flavor = c.categoria === "creatina" ? null : pick(FLAVORS);
        const kitTxt = units > 1 ? `Kit ${units}x ` : "";
        const title = `${kitTxt}${c.produto} ${w >= 1000 ? `${w / 1000}kg`.replace(".", ",") : `${w}g`} ${c.marca}${flavor ? ` ${flavor}` : ""}`;
        const unitPrice = Math.round((baseKg * (w / 1000) * (official ? 1.08 : 0.85 + rnd() * 0.35)) * 100) / 100;
        const price = Math.round(unitPrice * units * 100) / 100;
        const fakePromo = rnd() < 0.25;
        const original = fakePromo ? Math.round(price * (1.3 + rnd() * 0.4) * 100) / 100 : null;
        const id = `MLB${String(100000 + n++)}`;
        const parsed = parseListing(title);
        rows.push({ item_id: id, catalog_id: `MLB-C${c.id}-${w}`, domain_id: "MLB-SPORTS_SUPPLEMENTS", query: c.categoria, title, catalog_name: title, permalink: `https://produto.mercadolivre.com.br/${id}`, thumbnail: null, seller, official_store_id: official ? "1" : null, price, original_price: original, sold: Math.floor(rnd() * 900), attrs: null, parsed, curated_id: c.id, weight_known: true, first_seen: dayStr(60), seen_at: dayStr(0) });
        // 45 dias de histórico: promoção falsa = preço fixo com "De"; real = degrau de queda; resto oscila ±3%
        const drop = !fakePromo && rnd() < 0.3 ? Math.floor(5 + rnd() * 20) : -1;
        for (let d = 44; d >= 0; d--) {
          let p = price;
          if (drop >= 0) p = d > drop ? price * 1.15 : price;
          else if (!fakePromo) p = price * (1 + (rnd() - 0.5) * 0.06);
          snaps.push({ item_id: id, day: dayStr(d), price: Math.round(p * 100) / 100, original: fakePromo ? original : d <= drop && drop >= 0 ? Math.round(price * 1.15 * 100) / 100 : null });
        }
      }
    }
  }
  // Alguns anúncios ruins para o semáforo (#8)
  const bad = ["Kit Whey Protein 1kg + Creatina 300g Growth", "Whey Protein 900g Max Titanium Sabores", "Whey Protein Sachê 30g Dux Nutrition", "Kit Whey Protein Concentrado 1kg Dark Lab", "Creatina 120 Cápsulas Probiótica"];
  for (const t of bad) { const id = `MLB${String(100000 + n++)}`; rows.push({ item_id: id, catalog_id: null, domain_id: "MLB-SPORTS_SUPPLEMENTS", query: "whey", title: t, catalog_name: t, permalink: `https://produto.mercadolivre.com.br/${id}`, thumbnail: null, seller: pick(SELLERS), official_store_id: null, price: 60 + Math.round(rnd() * 150), original_price: null, sold: 40, attrs: null, parsed: parseListing(t), curated_id: null, weight_known: null, first_seen: dayStr(10), seen_at: dayStr(0) }); }
  // Marca sem tabela curada (aparece em "marcas sem cobertura")
  for (let i = 0; i < 6; i++) { const t = `Whey Protein Concentrado 900g Nutrify ${pick(FLAVORS)}`; const id = `MLB${String(100000 + n++)}`; rows.push({ item_id: id, catalog_id: null, domain_id: "MLB-SPORTS_SUPPLEMENTS", query: "whey", title: t, catalog_name: t, permalink: `https://produto.mercadolivre.com.br/${id}`, thumbnail: null, seller: pick(SELLERS), official_store_id: null, price: 80 + Math.round(rnd() * 40), original_price: null, sold: 100, attrs: null, parsed: parseListing(t), curated_id: null, weight_known: null, first_seen: dayStr(10), seen_at: dayStr(0) }); }
  cache = { rows, snaps };
  return cache;
}
