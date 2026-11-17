"use client";
import { useState } from "react";

/** #5 Alerta por preço de proteína. Double opt-in: o e-mail só é usado depois que o link de confirmação é aberto. */
export function AlertForm({ curatedId, current, unit }: { curatedId: string; current: number | null; unit: string }) {
  const [email, setEmail] = useState("");
  const [target, setTarget] = useState(current ? (Math.floor(current * 0.9 * 100) / 100).toFixed(2) : "");
  const [state, setState] = useState<"idle" | "sending" | "ok" | "err">("idle");
  const [msg, setMsg] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    try {
      const r = await fetch("/api/alertas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, curatedId, target: Number(String(target).replace(",", ".")) }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "falhou");
      setState("ok"); setMsg(j.message);
    } catch (err) { setState("err"); setMsg(String((err as Error).message)); }
  }
  if (state === "ok") return <p style={{ margin: 0 }}>{msg}</p>;
  return (
    <form onSubmit={submit} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
      <label style={{ flex: "1 1 220px" }}>Seu e-mail<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" /></label>
      <label style={{ flex: "0 1 180px" }}>Avisar quando {unit} ficar abaixo de<input inputMode="decimal" required value={target} onChange={(e) => setTarget(e.target.value)} /></label>
      <button className="btn" type="submit" disabled={state === "sending"}>{state === "sending" ? "Enviando…" : "Criar alerta"}</button>
      {state === "err" && <small style={{ color: "var(--warn)", flexBasis: "100%" }}>{msg}</small>}
      <small className="note" style={{ flexBasis: "100%" }}>Você recebe um e-mail para confirmar. Sem confirmação, nada é enviado e o cadastro some em 7 dias.</small>
    </form>
  );
}
