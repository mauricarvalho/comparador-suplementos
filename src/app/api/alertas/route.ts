import { randomBytes } from "node:crypto";
import { upsertAlert } from "@/lib/db";
import { curatedById } from "@/lib/curated";
import { sendEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

const SITE = process.env.SITE_URL || "";

/** Cria/atualiza o alerta e manda o e-mail de confirmação. Limites simples por IP ficam para quando houver tráfego. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as { email?: string; curatedId?: string; target?: number } | null;
  const email = String(body?.email || "").trim().toLowerCase();
  const c = body?.curatedId ? curatedById(body.curatedId) : null;
  const target = Number(body?.target);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return Response.json({ error: "e-mail inválido" }, { status: 400 });
  if (!c) return Response.json({ error: "produto desconhecido" }, { status: 400 });
  if (!(target > 0 && target < 10000)) return Response.json({ error: "valor inválido" }, { status: 400 });
  const token = randomBytes(24).toString("base64url");
  const row = await upsertAlert(email, c.id, target, token);
  if (!row) return Response.json({ error: "sem banco configurado" }, { status: 503 });
  const confirm = `${SITE}/alerta?token=${row.token}&acao=confirmar`;
  const sent = await sendEmail(email, `Confirme seu alerta: ${c.marca} ${c.produto}`, `<p>Você pediu um aviso quando ${c.marca} ${c.produto} ficar abaixo de R$ ${target.toFixed(2).replace(".", ",")} ${c.proteina_g != null ? "por 100 g de proteína" : "por kg"}.</p><p><a href="${confirm}">Confirmar alerta</a></p><p>Se não foi você, ignore este e-mail.</p>`);
  return Response.json({ ok: true, message: sent ? "Enviamos um e-mail de confirmação. Abra o link para ativar o alerta." : "Alerta registrado. O envio de e-mail ainda não está configurado neste ambiente; o cadastro fica pendente." });
}
