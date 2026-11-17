import { isAuthorized } from "@/lib/admin";
import { activeListings, snapshots } from "@/lib/db";
import { metrics } from "@/lib/normalize";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const csvCell = (v: unknown) => { const s = v == null ? "" : String(v); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/** CSV para análise offline. ?what=listings (padrão) | snapshots. Separador ';' (Excel pt-BR abre direto). */
export async function GET(req: Request) {
  if (!(await isAuthorized(req))) return new Response("Unauthorized", { status: 401 });
  const url = new URL(req.url);
  const what = url.searchParams.get("what") || "listings";
  let lines: string[];
  if (what === "snapshots") {
    const s = await snapshots(90);
    lines = ["item_id;day;price;original_price", ...s.map((x) => [x.item_id, x.day, x.price, x.original].map(csvCell).join(";"))];
  } else {
    const rows = await activeListings(Number(url.searchParams.get("days")) || 30);
    const head = ["item_id", "category", "query", "title", "brand", "ptype", "flavor", "net_g", "weight_src", "units", "units_src", "confidence", "flags", "curated_id", "weight_known", "price", "original_price", "unit_price", "price_per_kg", "price_per_100g_protein", "sold", "seller", "catalog_id", "domain_id", "attrs", "permalink", "first_seen", "seen_at"];
    lines = [head.join(";"), ...rows.map((r) => {
      const m = metrics(r.price, r.parsed, r.curated_id);
      const p = r.parsed;
      return [r.item_id, p.category, r.query, r.title, p.brand, p.ptype, p.flavor, p.netG, p.weightSrc, p.units, p.unitsSrc, p.confidence, p.flags.join("|"), r.curated_id, r.weight_known, r.price, r.original_price, m.unitPrice?.toFixed(2), m.pricePerKg?.toFixed(2), m.pricePer100gProtein?.toFixed(2), r.sold, r.seller, r.catalog_id, r.domain_id, r.attrs ? JSON.stringify(r.attrs) : "", r.permalink, r.first_seen, r.seen_at].map(csvCell).join(";");
    })];
  }
  return new Response("﻿" + lines.join("\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${what}-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
