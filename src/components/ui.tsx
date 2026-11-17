import Link from "next/link";
import type { Listing } from "@/lib/site";
import { brl, PROMO_LABEL } from "@/lib/site";
import type { classifyPromo } from "@/lib/promo";

export function Thumb({ l, size = 56 }: { l: Listing; size?: number }) {
  // Foto do próprio anúncio no ML (thumbnail da API). Sem foto: placeholder neutro, nunca imagem de terceiros.
  if (l.thumbnail) return <img className="thumb" src={l.thumbnail} alt="" width={size} height={size} loading="lazy" />;
  return <div className="thumb ph" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 80 80"><rect x="20" y="10" width="40" height="12" rx="4" fill="currentColor" /><rect x="14" y="24" width="52" height="46" rx="10" fill="none" stroke="currentColor" strokeWidth="7" /></svg></div>;
}

export function Sparkline({ pts, color = "#A0A4AE", w = 72, h = 24 }: { pts: number[]; color?: string; w?: number; h?: number }) {
  if (pts.length < 2) return <svg width={w} height={h} aria-hidden="true" />;
  const lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || 1;
  const d = pts.map((p, i) => `${(i / (pts.length - 1)) * w},${h - 3 - ((p - lo) / span) * (h - 6)}`).join(" ");
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><polyline fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" points={d} /></svg>;
}

export function PromoTag({ v }: { v: ReturnType<typeof classifyPromo> | undefined }) {
  if (!v) return <span className="tag mut">sem histórico</span>;
  const cls = v.verdict === "promocao_falsa" || v.verdict === "preco_inflado" ? "warn" : v.verdict === "promocao_real" ? "ok" : "mut";
  return <span className={`tag ${cls}`}>{PROMO_LABEL[v.verdict]}</span>;
}

export function LabelCell({ l }: { l: Listing }) {
  const c = l.curated;
  if (!c) return <div style={{ display: "flex", flexDirection: "column", gap: 2 }}><span>—</span><small>rótulo não lido</small></div>;
  return <div style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: 14 }}><span>{c.dose_g} g · {c.proteina_g != null ? `${c.proteina_g} g prot.` : "—"}</span>{c.verificado ? <small style={{ color: "var(--accent)", fontWeight: 600 }}>verificado</small> : <small>rótulo pendente</small>}</div>;
}

/** Linha do ranking. `value` é a métrica principal já formatada. */
export function RankRow({ i, l, value, promo, hist, dim }: { i: number | null; l: Listing; value: string; promo?: ReturnType<typeof classifyPromo>; hist?: number[]; dim?: boolean }) {
  const histColor = promo?.verdict === "promocao_real" ? "#0E7C86" : "#A0A4AE";
  return (
    <div className={`row${dim ? " dim" : ""}`}>
      <span className={`n${i === 1 ? " top" : ""}`}>{i ?? "—"}</span>
      <Thumb l={l} />
      <div className="prod">
        <b>{l.curated ? <Link href={`/produto/${l.curated.id}`} style={{ color: "inherit", textDecoration: "none" }}>{l.curated.marca} · {l.curated.produto} {l.parsed.netG ? (l.parsed.netG >= 1000 ? `${(l.parsed.netG / 1000).toLocaleString("pt-BR")} kg` : `${l.parsed.netG} g`) : ""}</Link> : l.title}</b>
        <small>{[l.parsed.flavor, l.seller, l.official ? "loja oficial" : null, l.parsed.units > 1 ? `kit ${l.parsed.units}` : null].filter(Boolean).join(" · ")}</small>
      </div>
      <LabelCell l={l} />
      <span style={{ fontSize: 15 }}>{brl(l.m.unitPrice)}{l.parsed.units > 1 ? <small> /pote</small> : null}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>{hist && hist.length > 1 ? <Sparkline pts={hist} color={histColor} /> : null}<PromoTag v={promo} /></div>
      <span className="price">{value}</span>
    </div>
  );
}
