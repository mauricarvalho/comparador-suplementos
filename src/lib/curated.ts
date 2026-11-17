// Tabela curada (data/curated.json) e o casamento anúncio → produto.
// O casamento é determinístico: marca igual E regex do produto no título E regex de exclusão ausente E categoria igual.
// Mais de um candidato → o mais específico (regex mais longa) vence; empate → nenhum (melhor não casar do que casar errado).
import raw from "../../data/curated.json";
import type { Parsed } from "./parse";

export type Curated = {
  id: string; marca: string; produto: string; categoria: string; tipo: string | null;
  dose_g: number; proteina_g: number | null; pesos_g: number[]; re: string; not?: string;
  verificado: boolean; fonte: string; obs?: string;
  /** Rótulos anteriores (reformulações), do mais antigo para o atual. `desde` = AAAA-MM em que o rótulo passou a valer. */
  revisoes?: { desde: string; dose_g: number; proteina_g: number | null; fonte?: string }[];
};

export const CURATED: Curated[] = (raw as { produtos: Curated[] }).produtos;

export const slugify = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
const compiled = CURATED.map((c) => ({ c, re: new RegExp(c.re), not: c.not ? new RegExp(c.not) : null }));

export type Match = { id: string; weightKnown: boolean | null };

/** Devolve o produto curado do anúncio, ou null. weightKnown: o peso extraído é um tamanho que a linha vende (±5%)?
 *  null quando não há peso. Peso desconhecido para a linha é um sinal forte de parse errado ou kit não detectado. */
export function matchCurated(title: string, p: Parsed): Match | null {
  if (!p.brand) return null;
  const t = norm(title);
  const cands = compiled.filter(({ c, re, not }) => c.marca === p.brand && c.categoria === p.category && re.test(t) && !(not && not.test(t)));
  if (!cands.length) return null;
  // Tipo extraído do título desempata quando a tabela tem mais de um produto da marca (concentrado vs isolado).
  const byType = p.ptype ? cands.filter(({ c }) => c.tipo === p.ptype) : [];
  const pool = byType.length ? byType : cands;
  pool.sort((a, b) => b.c.re.length - a.c.re.length);
  if (pool.length > 1 && pool[0].c.re.length === pool[1].c.re.length) return null;
  const c = pool[0].c;
  const weightKnown = p.netG == null ? null : c.pesos_g.some((w) => Math.abs(w - p.netG!) / w <= 0.05);
  return { id: c.id, weightKnown };
}

export function curatedById(id: string): Curated | undefined { return CURATED.find((c) => c.id === id); }

/** Checagem de integridade da tabela (roda no teste): ids únicos, regex compila, dose > 0, proteína ≤ dose. */
export function validateCurated(): string[] {
  const errs: string[] = [];
  const ids = new Set<string>();
  for (const c of CURATED) {
    if (ids.has(c.id)) errs.push(`id duplicado ${c.id}`); ids.add(c.id);
    try { new RegExp(c.re); if (c.not) new RegExp(c.not); } catch (e) { errs.push(`${c.id}: regex inválida ${e}`); }
    if (!(c.dose_g > 0)) errs.push(`${c.id}: dose_g inválida`);
    if (c.proteina_g != null && c.proteina_g > c.dose_g) errs.push(`${c.id}: proteína maior que a dose`);
    if (c.categoria !== "creatina" && c.proteina_g == null) errs.push(`${c.id}: sem proteína por dose`);
    if (!c.pesos_g.length) errs.push(`${c.id}: sem pesos`);
  }
  return errs;
}
