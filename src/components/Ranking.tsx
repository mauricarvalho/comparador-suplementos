import Link from "next/link";
import { ranking, CATEGORIES, brl, type Listing } from "@/lib/site";
import { loadAll } from "@/lib/site";
import { RankRow, Thumb } from "./ui";
import type { Category } from "@/lib/parse";

export async function CategoryRanking({ cat, slug, flavor, metric }: { cat: Category; slug: string; flavor?: string; metric?: string }) {
  const def = CATEGORIES.find((c) => c.cat === cat)!;
  const r = await ranking(cat);
  const { snaps } = await loadAll();
  const m = metric === "kg" || metric === "dose" || metric === "pote" ? metric : def.metricaPrincipal === "proteina" ? "proteina" : "kg";
  const val = (l: Listing) => m === "proteina" ? l.m.pricePer100gProtein : m === "kg" ? l.m.pricePerKg : m === "dose" ? l.m.pricePerDose : l.m.unitPrice;
  const list = r.ranked.filter((l) => !flavor || l.parsed.flavor === flavor).filter((l) => val(l) != null).sort((a, b) => val(a)! - val(b)!);
  const best = list[0];
  const histOf = (id: string, units: number) => snaps.filter((s) => s.item_id === id).map((s) => s.price / units);
  const q = (patch: Record<string, string | undefined>) => { const p = new URLSearchParams(); const o = { sabor: flavor, m: metric, ...patch }; for (const [k, v] of Object.entries(o)) if (v) p.set(k, v); const s = p.toString(); return `/${slug}${s ? `?${s}` : ""}`; };
  const unitLabel = m === "proteina" ? "por 100 g de proteína" : m === "kg" ? "por kg" : m === "dose" ? "por dose do rótulo" : "o pote";

  return (
    <>
      <section style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 780 }}>
        <h1>{def.nome}: quanto você paga {def.metricaPrincipal === "proteina" ? "pela proteína" : "pelo quilo"}, não pelo pote.</h1>
        <p className="lead">{r.stats.n} anúncios no Mercado Livre nos últimos 7 dias. {r.stats.ranked} entram no ranking; {r.stats.excluded} ficam de fora, com o motivo listado no fim da página.{r.stats.fakePromos ? ` ${r.stats.fakePromos} exibem um “de/por” que nunca mudou de preço.` : ""}</p>
        <div className="chips">
          <Link className={`chip${!flavor ? " on" : ""}`} href={q({ sabor: undefined })}>todos os sabores</Link>
          {r.flavors.map((f) => <Link key={f} className={`chip${flavor === f ? " on" : ""}`} href={q({ sabor: f })}>{f}</Link>)}
        </div>
      </section>

      {best ? (
        <section className="hero">
          <div style={{ flex: "1 1 320px", display: "flex", gap: 16, alignItems: "center" }}>
            <Thumb l={best} size={72} />
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 14, fontWeight: 600, opacity: .85 }}>Melhor preço {unitLabel} hoje{flavor ? ` · ${flavor}` : ""}</span>
              <span className="h" style={{ fontWeight: 600, fontSize: 24, lineHeight: 1.2 }}>{best.curated!.marca} · {best.curated!.produto}</span>
              <span style={{ fontSize: 14, opacity: .85 }}>{[best.parsed.flavor, best.seller, best.curated!.verificado ? "rótulo verificado" : "rótulo pendente"].filter(Boolean).join(" · ")}</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span className="big">{brl(val(best))}</span>
            <span style={{ fontSize: 14, opacity: .85 }}>{unitLabel} · pote {brl(best.m.unitPrice)}</span>
          </div>
          <a className="btn" href={best.permalink} rel="nofollow sponsored noopener" target="_blank">Ver no Mercado Livre</a>
        </section>
      ) : <section className="card" style={{ padding: 28 }}><h2>Ainda sem anúncios comparáveis nesta categoria</h2><p className="note">A coleta roda duas vezes por dia. Volte mais tarde ou veja outra categoria.</p></section>}

      <section className="card" style={{ overflow: "hidden" }}>
        <div style={{ padding: "18px 22px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <h2>Ranking completo</h2>
          <div className="seg">
            {def.metricaPrincipal === "proteina" && <Link className={m === "proteina" ? "on" : ""} href={q({ m: undefined })}>por proteína</Link>}
            <Link className={m === "kg" ? "on" : ""} href={q({ m: def.metricaPrincipal === "kg" ? undefined : "kg" })}>por kg</Link>
            <Link className={m === "dose" ? "on" : ""} href={q({ m: "dose" })}>por dose</Link>
            <Link className={m === "pote" ? "on" : ""} href={q({ m: "pote" })}>preço do pote</Link>
          </div>
        </div>
        <div className="rows">
          <div className="row head"><span>#</span><span></span><span>Produto</span><span>Rótulo</span><span>Pote</span><span>Últimos 30 dias</span><span style={{ color: "var(--accent)", textAlign: "right" }}>{m === "proteina" ? "R$ / 100 g prot." : m === "kg" ? "R$ / kg" : m === "dose" ? "R$ / dose" : "R$ / pote"}</span></div>
          {list.slice(0, 40).map((l, i) => <RankRow key={l.item_id} i={i + 1} l={l} value={brl(val(l))} promo={r.promo.get(l.item_id)} hist={histOf(l.item_id, l.parsed.units)} />)}
        </div>
        <div className="note" style={{ padding: "14px 22px", borderTop: "1px solid var(--line2)" }}>Só dado de rótulo, preço e histórico. Proteína por dose varia por sabor; usamos o menor valor da linha. Nada aqui é recomendação nutricional ou de saúde.</div>
      </section>

      {r.excluded.length > 0 && (
        <section className="card" style={{ padding: 24 }}>
          <h2>{r.excluded.length} anúncios fora da comparação</h2>
          <p className="note" style={{ margin: "6px 0 10px" }}>Cada um com o motivo. Preferimos deixar de fora a comparar errado.</p>
          <div>
            {r.excluded.slice(0, 30).map(({ l, reason }) => (
              <div className="excl" key={l.item_id}>
                <span style={{ minWidth: 0 }}><a href={l.permalink} rel="nofollow noopener" target="_blank" style={{ color: "inherit" }}>{l.title}</a> <small style={{ color: "var(--muted)" }}>· {brl(l.price)}</small></span>
                <span className="tag mut" style={{ whiteSpace: "nowrap" }}>{reason}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
