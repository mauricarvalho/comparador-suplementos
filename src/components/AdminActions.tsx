"use client";
import { useState } from "react";

/** Botões de operação. As rotas aceitam o cookie de sessão, então nenhum token aparece no HTML. */
export function AdminActions({ mlAuthorized }: { mlAuthorized: boolean }) {
  const [out, setOut] = useState<string>("");
  const [busy, setBusy] = useState<string | null>(null);
  async function run(label: string, url: string) {
    setBusy(label); setOut(`${label}…`);
    try { const r = await fetch(url, { credentials: "same-origin" }); const t = await r.text(); setOut(`${label}: HTTP ${r.status}\n${t.slice(0, 4000)}`); }
    catch (e) { setOut(`${label}: ${String(e)}`); }
    finally { setBusy(null); }
  }
  return (
    <section className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
      <h2>Operações</h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {!mlAuthorized && <a className="btn" href="/api/admin/authorize">Autorizar Mercado Livre</a>}
        <button className="btn ghost" disabled={!!busy} onClick={() => run("Coleta (todas as queries, até 4 min)", "/api/cron/crawl")}>Rodar coleta</button>
        <button className="btn ghost" disabled={!!busy} onClick={() => run("Coleta rápida (whey, 1 página)", "/api/cron/crawl?q=whey+protein&pages=1")}>Coleta rápida de teste</button>
        <button className="btn ghost" disabled={!!busy} onClick={() => run("Re-parse", "/api/admin/reparse")}>Re-parsear sem recrawl</button>
        <a className="btn ghost" href="/api/admin/report?format=md">Baixar relatório (.md)</a>
        <a className="btn ghost" href="/api/admin/export">Exportar anúncios (.csv)</a>
        <a className="btn ghost" href="/api/admin/export?what=snapshots">Exportar histórico (.csv)</a>
        <form method="post" action="/api/admin/login" onSubmit={(e) => { e.preventDefault(); fetch("/api/admin/login", { method: "DELETE" }).then(() => location.assign("/")); }}><button className="btn ghost" type="submit">Sair</button></form>
      </div>
      {out && <pre style={{ margin: 0, background: "#F1F2EE", borderRadius: 12, padding: 14, fontSize: 12, whiteSpace: "pre-wrap", maxHeight: 360, overflow: "auto" }}>{out}</pre>}
    </section>
  );
}
