import Link from "next/link";
import { notFound } from "next/navigation";
import { productPage, brl } from "@/lib/site";
import { RankRow, Thumb, Sparkline } from "@/components/ui";
import { CostCalculator } from "@/components/CostCalculator";
import { AlertForm } from "@/components/AlertForm";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const p = await productPage((await params).id);
  return { title: p ? `${p.c.marca} ${p.c.produto}: preço por proteína` : "Produto" };
}

export default async function Product({ params }: { params: Promise<{ id: string }> }) {
  const p = await productPage((await params).id);
  if (!p) notFound();
  const { c, best } = p;
  const isProt = c.proteina_g != null;
  const val = (l: NonNullable<typeof best>) => isProt ? l.m.pricePer100gProtein : l.m.pricePerKg;
  const unit = isProt ? "R$ por 100 g de proteína" : "R$ por kg";
  return (
    <>
      <section style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 820 }}>
        <small><Link href={`/marca/${p.brandSlug}`}>{c.marca}</Link></small>
        <h1>{c.produto}</h1>
        <p className="lead">Rótulo: dose de {c.dose_g} g{isProt ? ` com ${c.proteina_g} g de proteína` : ""}. {c.verificado ? "Conferido na embalagem." : "Valor ainda não conferido na embalagem — tratado como estimativa."} Tamanhos: {c.pesos_g.map((w) => (w >= 1000 ? `${w / 1000} kg` : `${w} g`)).join(", ")}.{c.obs ? ` ${c.obs}.` : ""}</p>
      </section>

      {best ? (
        <>
          <section className="hero">
            <div style={{ flex: "1 1 320px", display: "flex", gap: 16, alignItems: "center" }}>
              <Thumb l={best} size={72} />
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 14, fontWeight: 600, opacity: .85 }}>Melhor anúncio hoje</span>
                <span className="h" style={{ fontWeight: 600, fontSize: 22, lineHeight: 1.2 }}>{best.parsed.netG! >= 1000 ? `${best.parsed.netG! / 1000} kg` : `${best.parsed.netG} g`}{best.parsed.flavor ? ` · ${best.parsed.flavor}` : ""}</span>
                <span style={{ fontSize: 14, opacity: .85 }}>{best.seller}{best.official ? " · loja oficial" : ""}{best.parsed.units > 1 ? ` · kit de ${best.parsed.units}` : ""}</span>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span className="big">{brl(val(best))}</span>
              <span style={{ fontSize: 14, opacity: .85 }}>{unit} · pote {brl(best.m.unitPrice)}</span>
            </div>
            <a className="btn" href={best.permalink} rel="nofollow sponsored noopener" target="_blank">Ver no Mercado Livre</a>
          </section>

          {/* #6 esse preço é bom? */}
          <section className="grid2">
            <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12 }}>
              <h2>Esse preço é bom?</h2>
              {p.pct ? <p style={{ margin: 0 }}>O preço de hoje do melhor anúncio é <b>mais barato que {p.pct.pct}% dos últimos {p.pct.days} dias</b> dele mesmo.</p> : <p className="note" style={{ margin: 0 }}>Ainda não há 7 dias de histórico deste anúncio para comparar.</p>}
              {p.catPct != null && <p style={{ margin: 0 }}>Na categoria, fica <b>abaixo de {p.catPct}%</b> dos anúncios comparáveis hoje.</p>}
              {p.hist.length > 1 && <div style={{ display: "flex", alignItems: "center", gap: 12 }}><Sparkline pts={p.hist.map((h) => h.p)} color="#0E7C86" w={220} h={48} /><small className="note">{p.hist[0].d} → {p.hist.at(-1)!.d}: {brl(p.hist[0].p)} → {brl(p.hist.at(-1)!.p)} por pote</small></div>}
              {(() => { const v = p.promo.get(best.item_id); return v && (v.verdict === "promocao_falsa" || v.verdict === "preco_inflado") ? <p style={{ margin: 0, color: "var(--warn)", fontWeight: 600 }}>Atenção: este anúncio exibe “de/por”, mas o “por” não mudou no período — o desconto é decorativo.</p> : null; })()}
            </div>
            <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12 }}>
              <h2>Quanto custa por dia</h2>
              <CostCalculator unitPrice={best.m.unitPrice!} netG={best.parsed.netG!} doseG={c.dose_g} />
            </div>
          </section>

          <section className="card" style={{ overflow: "hidden" }}>
            <div style={{ padding: "18px 22px" }}><h2>Todos os anúncios deste produto</h2></div>
            <div className="rows">
              <div className="row head"><span>#</span><span></span><span>Anúncio</span><span>Rótulo</span><span>Pote</span><span>Últimos 30 dias</span><span style={{ color: "var(--accent)", textAlign: "right" }}>{isProt ? "R$ / 100 g prot." : "R$ / kg"}</span></div>
              {p.listings.map((l, i) => <RankRow key={l.item_id} i={i + 1} l={l} value={brl(val(l))} promo={p.promo.get(l.item_id)} />)}
            </div>
            {p.excluded.length > 0 && <div style={{ padding: "12px 22px", borderTop: "1px solid var(--line2)" }}>{p.excluded.map(({ l, reason }) => <div className="excl" key={l.item_id}><span>{l.title} <small style={{ color: "var(--muted)" }}>· {brl(l.price)}</small></span><span className="tag mut">{reason}</span></div>)}</div>}
          </section>

          {/* #5 alerta */}
          <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12 }}>
            <h2>Avise quando baixar</h2>
            <p className="note" style={{ margin: 0 }}>Alerta pelo preço da proteína, não do pote: assim um kit ou um pote maior não engana.</p>
            <AlertForm curatedId={c.id} current={val(best)} unit={unit} />
          </section>
        </>
      ) : <section className="card" style={{ padding: 28 }}><h2>Sem anúncio comparável hoje</h2><p className="note">Há {p.excluded.length} anúncios deste produto, todos com dado incompleto (kit ambíguo, sabor a escolher…).</p></section>}
    </>
  );
}
