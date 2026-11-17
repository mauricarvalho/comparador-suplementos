// Envio de e-mail via Resend (API HTTP). Sem RESEND_API_KEY/EMAIL_FROM, devolve false e o site segue funcionando.
// EMAIL_FROM deve ser o e-mail da marca (nunca pessoal), em domínio verificado no Resend.
export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
  if (!key || !from) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ from, to, subject, html }) });
    return r.ok;
  } catch { return false; }
}
