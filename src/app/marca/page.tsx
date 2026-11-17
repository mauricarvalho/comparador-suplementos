import Link from "next/link";
import { allBrands, brl } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "Marcas" };

export default async function Brands() {
  const brands = await allBrands();
  return (
    <>
      <section style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 780 }}>
        <h1>Marcas</h1>
        <p className="lead">Por marca: quantos anúncios, quantos entram no ranking (rótulo lido e dado confiável) e o melhor preço por 100 g de proteína hoje.</p>
      </section>
      <section className="card scroll">
        <table className="tbl">
          <thead><tr><th>Marca</th><th className="num">Anúncios</th><th className="num">No ranking</th><th className="num">Melhor R$ / 100 g prot.</th></tr></thead>
          <tbody>
            {brands.map((b) => (
              <tr key={b.slug}>
                <td><Link href={`/marca/${b.slug}`} style={{ fontWeight: 600, textDecoration: "none", color: "inherit" }}>{b.brand}</Link>{b.curated === 0 && <small style={{ color: "var(--muted)" }}> · rótulos ainda não lidos</small>}</td>
                <td className="num">{b.n}</td><td className="num">{b.curated}</td><td className="num h" style={{ fontWeight: 600 }}>{brl(b.best)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
