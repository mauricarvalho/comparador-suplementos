import { monthlyIndex, CATEGORIES, brl } from "@/lib/site";
import { Sparkline } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Índice do preço da proteína" };

/** #10 Índice mensal: mediana, dentro do mês, do menor preço diário por 100 g de proteína (ou por kg) da categoria. */
export default async function Index() {
  const idx = await monthlyIndex();
  return (
    <>
      <section style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 780 }}>
        <h1>O preço da proteína no Brasil, mês a mês</h1>
        <p className="lead">Para cada categoria, o menor preço do dia entre os anúncios comparáveis; o índice do mês é a mediana desses mínimos diários. Só anúncios com rótulo lido e dado confiável entram.</p>
      </section>
      <section className="grid2">
        {CATEGORIES.map((c) => {
          const s = idx[c.cat] || [];
          const last = s.at(-1), prev = s.length > 1 ? s[s.length - 2] : null;
          const d = last && prev ? (last.median - prev.median) / prev.median : null;
          return (
            <div className="card" key={c.slug} style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
              <h2>{c.nome}</h2>
              {last ? (<>
                <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
                  <span className="h" style={{ fontWeight: 700, fontSize: 36 }}>{brl(last.median)}</span>
                  <small className="note">{c.metricaPrincipal === "proteina" ? "por 100 g de proteína" : "por kg"} · {last.month} · {last.days} dias</small>
                  {d != null && <span className={`tag ${d > 0.02 ? "warn" : d < -0.02 ? "ok" : "mut"}`}>{d > 0 ? "+" : ""}{Math.round(d * 100)}% vs. mês anterior</span>}
                </div>
                <Sparkline pts={s.map((x) => x.median)} color="#0E7C86" w={320} h={56} />
                <table className="tbl" style={{ fontSize: 14 }}><thead><tr><th>Mês</th><th className="num">Índice</th><th className="num">Dias</th></tr></thead><tbody>{s.slice(-6).reverse().map((x) => <tr key={x.month}><td>{x.month}</td><td className="num" style={{ fontWeight: 600 }}>{brl(x.median)}</td><td className="num">{x.days}</td></tr>)}</tbody></table>
              </>) : <p className="note" style={{ margin: 0 }}>Ainda sem histórico suficiente.</p>}
            </div>
          );
        })}
      </section>
    </>
  );
}
