import { THRESHOLDS } from "@/lib/report";
import { CURATED } from "@/lib/curated";

export const metadata = { title: "Metodologia" };

export default function Method() {
  const verified = CURATED.filter((c) => c.verificado).length;
  return (
    <>
      <section style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 780 }}>
        <h1>Como os números são feitos</h1>
        <p className="lead">Nenhum número aqui é opinião. Cada um sai de três fontes: o anúncio do Mercado Livre, o rótulo físico do produto e o histórico diário de preço que nós mesmos coletamos.</p>
      </section>
      <section className="grid2">
        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
          <h2>1. O anúncio</h2>
          <p style={{ margin: 0 }}>Lemos o título e a ficha técnica: peso líquido, quantidade de potes (kit), sabor e tipo. Quando o anúncio não deixa claro — kit sem número, “sabor a escolher”, sachê, cápsula, combo com outro produto — ele fica <b>fora</b> do ranking e aparece na lista de excluídos com o motivo.</p>
        </div>
        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
          <h2>2. O rótulo</h2>
          <p style={{ margin: 0 }}>Para cada produto da nossa tabela ({CURATED.length} hoje, {verified} conferidos na embalagem), anotamos a dose e a proteína por dose impressas no rótulo. Sabores diferentes têm proteína diferente; usamos o menor valor da linha. Produto sem rótulo lido entra só por preço do pote, nunca por proteína.</p>
        </div>
        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
          <h2>3. A conta</h2>
          <p style={{ margin: 0 }}>Proteína no pote = (peso ÷ dose) × proteína por dose. Preço por 100 g de proteína = preço de um pote ÷ (proteína no pote ÷ 100). Kit de dois potes: o preço é dividido por dois antes.</p>
          <p style={{ margin: 0 }} className="note">Exemplo: 1.000 g, dose 30 g com 24 g → 800 g de proteína. R$ 119,90 ÷ 8 = R$ 14,99.</p>
        </div>
        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
          <h2>4. O histórico</h2>
          <p style={{ margin: 0 }}>Guardamos um preço por anúncio por dia. Um “de/por” é considerado decorativo quando aparece em pelo menos 80% dos dias e o “por” variou menos de 3% em 7 dias ou mais. “Preço inflado” é quando o preço sobe ≥15% e volta, e o “de” coincide com o pico.</p>
        </div>
        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
          <h2>5. Sanidade</h2>
          <p style={{ margin: 0 }}>Preço por kg {THRESHOLDS.outlierHigh}× acima ou {THRESHOLDS.outlierLow}× abaixo da mediana da categoria é tratado como suspeita de kit escondido e revisado à mão.</p>
        </div>
        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
          <h2>O que não fazemos</h2>
          <p style={{ margin: 0 }}>Não recomendamos dose, produto ou marca, não avaliamos qualidade nem resultado. Mostramos o que está impresso no rótulo e o que o anúncio cobra. Links para o Mercado Livre são de afiliado; isso não muda o preço nem a ordem do ranking.</p>
        </div>
      </section>
    </>
  );
}
