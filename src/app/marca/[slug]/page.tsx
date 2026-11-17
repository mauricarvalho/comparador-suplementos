import Link from "next/link";
import { notFound } from "next/navigation";
import { brandPage, brl } from "@/lib/site";
import { Thumb } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const b = await brandPage((await params).slug);
  return { title: b ? `${b.brand}: preço por proteína, loja oficial vs. revenda` : "Marca" };
}

export default async function Brand({ params }: { params: Promise<{ slug: string }> }) {
  const b = await brandPage((await params).slug);
  if (!b) notFound();
  const h = b.honesty;
  const pct = (a: number, t: number) => t ? `${Math.round((a / t) * 100)}%` : "—";
  return (
    <>
      <section style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 780 }}>
        <h1>{b.brand}</h1>
        <p className="lead">{b.listings} anúncios de {b.sellers} vendedores no Mercado Livre nos últimos 7 dias. {h.total} produtos na nossa tabela de rótulos, {h.verified} com rótulo conferido na embalagem.</p>
      </section>

      {/* #1 — contagens, não opinião */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h2>O que os anúncios da marca mostram</h2>
        <div className="grid3">
          <div className="card stat"><span className="v">{pct(h.fake, h.withHistory)}</span><small>dos anúncios com histórico exibem um “de/por” que nunca mudou de preço ({h.fake} de {h.withHistory})</small></div>
          <div className="card stat"><span className="v">{pct(h.dePor, b.listings)}</span><small>exibem “de/por” hoje ({h.dePor} de {b.listings})</small></div>
          <div className="card stat"><span className="v">{pct(h.kitAmb + h.assorted, b.listings)}</span><small>não dizem quantos potes ou qual sabor ({h.kitAmb} kits ambíguos, {h.assorted} “sabor a escolher”)</small></div>
        </div>
        <p className="note">São contagens sobre os anúncios dos vendedores, não sobre o fabricante: a maior parte dos anúncios é de revendas.</p>
      </section>

      {/* #2 oficial vs revenda */}
      {b.officialVsResale.length > 0 && (
        <section className="card" style={{ overflow: "hidden" }}>
          <div style={{ padding: "18px 22px" }}><h2>Loja oficial vs. revendas</h2><p className="note" style={{ margin: "4px 0 0" }}>Preço do pote, mesmo produto e tamanho. “Revenda” = vendedores que não são a loja oficial da marca no ML.</p></div>
          <div className="scroll"><table className="tbl">
            <thead><tr><th>Produto</th><th className="num">Loja oficial</th><th className="num">Revenda mais barata</th><th className="num">Revenda mediana</th><th className="num">Diferença</th></tr></thead>
            <tbody>{b.officialVsResale.map((o, i) => { const d = (o.oficial - o.revendaMin) / o.revendaMin; return (
              <tr key={i}><td>{o.produto} {o.w >= 1000 ? `${o.w / 1000} kg` : `${o.w} g`}</td><td className="num">{brl(o.oficial)}</td><td className="num">{brl(o.revendaMin)}</td><td className="num">{brl(o.revendaMediana)}</td><td className="num"><span className={`tag ${d > 0.05 ? "warn" : d < -0.05 ? "ok" : "mut"}`}>{d > 0 ? "+" : ""}{Math.round(d * 100)}% na oficial</span></td></tr>
            ); })}</tbody>
          </table></div>
        </section>
      )}

      {/* #4 mapa de tamanhos + #3 reformulações */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h2>Produtos e tamanhos</h2>
        <div className="grid2">
          {b.products.map((p) => (
            <div className="card" key={p.c.id} style={{ padding: 22, display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                {p.best ? <Thumb l={p.best} /> : null}
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <Link href={`/produto/${p.c.id}`} className="h" style={{ fontWeight: 600, fontSize: 17, textDecoration: "none", color: "inherit" }}>{p.c.produto}</Link>
                  <small style={{ color: "var(--muted)" }}>rótulo: dose {p.c.dose_g} g{p.c.proteina_g != null ? `, ${p.c.proteina_g} g de proteína` : ""} · {p.c.verificado ? "conferido na embalagem" : "pendente de conferência"} · {p.listings} anúncios</small>
                </div>
              </div>
              <table className="tbl" style={{ fontSize: 14 }}>
                <thead><tr><th>Tamanho</th><th className="num">Anúncios</th><th className="num">Menor {p.c.proteina_g != null ? "R$/100 g prot." : "R$/kg"}</th><th className="num">Mediana</th></tr></thead>
                <tbody>{p.bySize.map((s) => <tr key={s.w}><td>{s.w >= 1000 ? `${s.w / 1000} kg` : `${s.w} g`}</td><td className="num">{s.n}</td><td className="num" style={{ fontWeight: 600 }}>{brl(s.min)}</td><td className="num">{brl(s.median)}</td></tr>)}</tbody>
              </table>
              {p.c.revisoes && p.c.revisoes.length > 0 ? (
                <div style={{ fontSize: 13 }}><b>Rótulos anteriores:</b> {p.c.revisoes.map((r) => `${r.desde}: dose ${r.dose_g} g, ${r.proteina_g ?? "—"} g prot.`).join(" → ")} → hoje: dose {p.c.dose_g} g, {p.c.proteina_g ?? "—"} g prot.</div>
              ) : <small className="note">Nenhuma reformulação registrada para este rótulo.</small>}
            </div>
          ))}
          {b.products.length === 0 && <div className="card" style={{ padding: 22 }}><p className="note">Ainda não lemos os rótulos desta marca; os anúncios aparecem só por preço do pote nas categorias.</p></div>}
        </div>
      </section>
    </>
  );
}
