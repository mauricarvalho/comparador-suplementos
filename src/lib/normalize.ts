// Métricas normalizadas. Tudo em centavos inteiros? Não: NUMERIC no banco, number aqui; arredonda só na exibição.
import type { Parsed } from "./parse";
import { curatedById } from "./curated";

export type Metrics = {
  /** preço de UMA unidade (pote) */
  unitPrice: number | null;
  pricePerKg: number | null;
  /** R$ por 100 g de proteína declarada no rótulo (só com produto curado) */
  pricePer100gProtein: number | null;
  /** R$ por dose do rótulo */
  pricePerDose: number | null;
  /** doses por pote */
  dosesPerUnit: number | null;
  /** proteína total declarada no pote (g) */
  proteinPerUnitG: number | null;
  /** métrica usa valor de rótulo ainda não verificado */
  estimated: boolean;
};

export function metrics(price: number | null, p: Parsed, curatedId: string | null): Metrics {
  const none: Metrics = { unitPrice: null, pricePerKg: null, pricePer100gProtein: null, pricePerDose: null, dosesPerUnit: null, proteinPerUnitG: null, estimated: false };
  if (price == null || !(price > 0) || !(p.units >= 1)) return none;
  const unitPrice = price / p.units;
  if (!p.netG) return { ...none, unitPrice };
  const pricePerKg = unitPrice / (p.netG / 1000);
  const c = curatedId ? curatedById(curatedId) : undefined;
  if (!c) return { ...none, unitPrice, pricePerKg };
  const dosesPerUnit = p.netG / c.dose_g;
  const pricePerDose = unitPrice / dosesPerUnit;
  const proteinPerUnitG = c.proteina_g != null ? dosesPerUnit * c.proteina_g : null;
  const pricePer100gProtein = proteinPerUnitG ? unitPrice / (proteinPerUnitG / 100) : null;
  return { unitPrice, pricePerKg, pricePer100gProtein, pricePerDose, dosesPerUnit, proteinPerUnitG, estimated: !c.verificado };
}
