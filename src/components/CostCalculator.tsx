"use client";
import { useState } from "react";

/** #7 Custo mensal. Só aritmética sobre dose do rótulo e preço: o usuário escolhe quantas doses; nós nunca sugerimos. */
export function CostCalculator({ unitPrice, netG, doseG }: { unitPrice: number; netG: number; doseG: number }) {
  const [perDay, setPerDay] = useState(1);
  const doses = netG / doseG;
  const days = doses / perDay;
  const perDose = unitPrice / doses;
  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <label>Doses por dia (você escolhe)
        <select value={perDay} onChange={(e) => setPerDay(Number(e.target.value))} style={{ maxWidth: 160 }}>
          {[0.5, 1, 1.5, 2, 3].map((v) => <option key={v} value={v}>{v.toLocaleString("pt-BR")}</option>)}
        </select>
      </label>
      <div className="grid3">
        <div className="stat" style={{ padding: 0 }}><span className="v">{brl(perDose)}</span><small>por dose de {doseG} g</small></div>
        <div className="stat" style={{ padding: 0 }}><span className="v">{Math.floor(days)} dias</span><small>dura o pote a {perDay.toLocaleString("pt-BR")} dose(s)/dia</small></div>
        <div className="stat" style={{ padding: 0 }}><span className="v">{brl((unitPrice / days) * 30)}</span><small>por 30 dias</small></div>
      </div>
      <small className="note">Cálculo sobre a dose impressa no rótulo. Não é orientação de consumo.</small>
    </div>
  );
}
