import { redirect } from "next/navigation";
import { isAdminSession, mockMode } from "@/lib/admin";
import { activeListings, snapshots, lastRuns, getSetting } from "@/lib/db";
import { buildReport } from "@/lib/report";
import { CURATED } from "@/lib/curated";
import { QUERIES } from "@/lib/ml";
import { AdminActions } from "@/components/AdminActions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Painel" };

export default async function Admin() {
  if (!(await isAdminSession())) redirect("/admin/login");
  const mock = await mockMode();
  const [rows, snaps, runs, cursor, mlExp] = await Promise.all([activeListings(7), snapshots(45), lastRuns(8), getSetting("crawl_cursor"), getSetting("ml_expires_at")]);
  const r = buildReport(rows, snaps);
  const mlOk = Number(mlExp || 0) > Date.now();
  const mlRefresh = !!(await getSetting("ml_refresh_token"));
  const pct = (x: { n: number; pct: number }) => `${x.n} (${x.pct}%)`;
  return (
    <>
      <section style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
        <div><h1 style={{ fontSize: 32 }}>Painel</h1><p className="note" style={{ margin: "4px 0 0" }}>Dados reais do banco. O interruptor ao lado troca só a sua visualização do site.</p></div>
        <form method="post" action={`/api/admin/mock?on=${mock ? 0 : 1}&back=/`}>
          <button className={`btn${mock ? "" : " ghost"}`} type="submit">{mock ? "Ver site com dados reais" : "Ver site com dados fictícios (mockup)"}</button>
        </form>
      </section>

      <section className="grid3">
        <div className="card stat"><span className="v">{r.totals.priced}</span><small>anúncios com preço (7 dias) · {r.totals.sellers} vendedores</small></div>
        <div className="card stat"><span className="v">{pct(r.totals.reliable)}</span><small>relevantes com peso e unidades confiáveis (meta ≥ 70%)</small></div>
        <div className="card stat"><span className="v">{pct(r.curated.matchedVolume)}</span><small>do volume casa com a tabela curada (meta ≥ 60%) · {CURATED.filter((c) => c.verificado).length}/{CURATED.length} rótulos verificados</small></div>
        <div className="card stat"><span className="v">{r.promo.daysOfHistory}</span><small>dias de histórico (detector de promoção precisa de {r.promo.minDaysNeeded})</small></div>
        <div className="card stat"><span className="v" style={{ fontSize: 22 }}>{r.decision.verdict}</span><small>decisão do relatório</small></div>
        <div className="card stat"><span className="v" style={{ fontSize: 22, color: mlOk ? "var(--ok)" : "var(--warn)" }}>{mlOk ? "autorizado" : mlRefresh ? "token vencido, renova sozinho" : "não autorizado"}</span><small>Mercado Livre · cursor do rodízio: {cursor ?? 0}/{QUERIES.length}</small></div>
      </section>

      <AdminActions mlAuthorized={mlOk || mlRefresh} />

      <section className="card" style={{ overflow: "hidden" }}>
        <div style={{ padding: "18px 22px" }}><h2>Últimas coletas</h2></div>
        <div className="scroll"><table className="tbl">
          <thead><tr><th>Início</th><th className="num">Anúncios</th><th className="num">Erros</th><th>Detalhe</th></tr></thead>
          <tbody>{runs.map((x) => { const d = x.detail as Record<string, { items?: number; status?: Record<string, number | null>; note?: string } | string>; return (
            <tr key={x.id}><td>{x.started_at.slice(0, 16).replace("T", " ")}</td><td className="num">{x.items}</td><td className="num">{x.errors}</td><td style={{ fontSize: 13 }}>{Object.entries(d || {}).map(([q, v]) => typeof v === "string" ? `${q}: ${v.slice(0, 60)}` : `${q}: ${v.items} (items ${v.status?.item ?? "?"})${v.note ? ` — ${v.note}` : ""}`).join(" · ")}</td></tr>
          ); })}{runs.length === 0 && <tr><td colSpan={4} className="note">Nenhuma coleta ainda.</td></tr>}</tbody>
        </table></div>
      </section>

      {r.failures && (
        <section className="card" style={{ padding: 22 }}>
          <h2>Falhas mais comuns</h2>
          <div style={{ marginTop: 8 }}>{Object.entries(r.failures).filter(([, v]) => v.n).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => <div className="excl" key={k}><span>{k}</span><span>{pct(v)}</span></div>)}</div>
          {r.curated.unmatchedBrands.length > 0 && <p className="note" style={{ marginTop: 12 }}>Marcas sem casar com a tabela: {r.curated.unmatchedBrands.map((b) => `${b.k} (${b.n})`).join(", ")}</p>}
        </section>
      )}
    </>
  );
}
