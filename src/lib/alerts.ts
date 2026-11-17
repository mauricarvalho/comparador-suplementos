// Disparo dos alertas (#5): roda no fim do crawl. Compara o alvo com o melhor R$/100 g proteína (ou R$/kg) do produto hoje.
import { pendingAlerts, markNotified, deleteAlert } from "./db";
import { curatedById } from "./curated";
import { productPage } from "./site";
import { sendEmail } from "./email";

export async function dispatchAlerts(site: string): Promise<{ checked: number; sent: number }> {
  const due = await pendingAlerts();
  const sent: number[] = [];
  for (const a of due) {
    const c = curatedById(a.curated_id);
    if (!c) { await deleteAlert(a.token); continue; }
    const p = await productPage(c.id);
    const best = p?.best; if (!best) continue;
    const v = c.proteina_g != null ? best.m.pricePer100gProtein : best.m.pricePerKg;
    if (v == null || v > Number(a.target)) continue;
    const ok = await sendEmail(a.email, `${c.marca} ${c.produto} baixou: R$ ${v.toFixed(2).replace(".", ",")} ${c.proteina_g != null ? "por 100 g de proteína" : "por kg"}`,
      `<p>${c.marca} ${c.produto} (${best.parsed.netG} g, ${best.seller || "vendedor"}) está a <b>R$ ${v.toFixed(2).replace(".", ",")}</b> ${c.proteina_g != null ? "por 100 g de proteína" : "por kg"} — pote R$ ${best.m.unitPrice!.toFixed(2).replace(".", ",")}.</p><p><a href="${best.permalink}">Ver no Mercado Livre</a> · <a href="${site}/produto/${c.id}">Todos os anúncios</a></p><p><a href="${site}/alerta?token=${a.token}&acao=cancelar">Cancelar alerta</a></p>`);
    if (ok) sent.push(a.id);
  }
  await markNotified(sent);
  return { checked: due.length, sent: sent.length };
}
