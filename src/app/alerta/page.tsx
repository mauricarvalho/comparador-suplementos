import { confirmAlert, deleteAlert } from "@/lib/db";
import { curatedById } from "@/lib/curated";

export const dynamic = "force-dynamic";
export const metadata = { title: "Alerta" };

/** Confirmação (double opt-in) e cancelamento pelo token do e-mail. */
export default async function Alert({ searchParams }: { searchParams: Promise<{ token?: string; acao?: string }> }) {
  const { token, acao } = await searchParams;
  if (!token) return <section className="card" style={{ padding: 28 }}><h1>Link inválido</h1></section>;
  if (acao === "cancelar") {
    const ok = await deleteAlert(token);
    return <section className="card" style={{ padding: 28 }}><h1>{ok ? "Alerta cancelado" : "Alerta não encontrado"}</h1><p className="note">Seu e-mail foi removido deste alerta.</p></section>;
  }
  const a = await confirmAlert(token);
  const c = a ? curatedById(a.curated_id) : null;
  return (
    <section className="card" style={{ padding: 28, display: "flex", flexDirection: "column", gap: 10 }}>
      <h1>{a ? "Alerta confirmado" : "Link inválido ou expirado"}</h1>
      {a && c && <p style={{ margin: 0 }}>Avisaremos quando {c.marca} {c.produto} ficar abaixo de R$ {Number(a.target).toFixed(2).replace(".", ",")} {c.proteina_g != null ? "por 100 g de proteína" : "por kg"}. No máximo um aviso por semana.</p>}
      {a && <p className="note" style={{ margin: 0 }}><a href={`/alerta?token=${a.token}&acao=cancelar`}>Cancelar este alerta</a></p>}
    </section>
  );
}
