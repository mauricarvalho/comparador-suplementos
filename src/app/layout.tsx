import "./globals.css";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { CATEGORIES } from "@/lib/site";
import { mockMode, isAdminSession } from "@/lib/admin";

export const metadata = { title: { default: "Rótulo Real", template: "%s · Rótulo Real" }, description: "O preço da proteína, lido do rótulo. Whey, creatina e albumina do Mercado Livre comparados por R$ por 100 g de proteína.", robots: { index: false, follow: false } };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [mock, admin] = await Promise.all([mockMode(), isAdminSession()]);
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@500;600;700&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&display=swap" />
      </head>
      <body>
        {mock && <div style={{ background: "#FDECEA", color: "#B42318", fontSize: 13, fontWeight: 600, textAlign: "center", padding: "6px 12px" }}>Mockup: dados fictícios, só na sua sessão de admin. {admin && <form method="post" action="/api/admin/mock?on=0&back=/" style={{ display: "inline" }}><button type="submit" style={{ background: "none", border: 0, color: "inherit", textDecoration: "underline", font: "inherit", cursor: "pointer" }}>Voltar aos dados reais</button></form>}</div>}
        {admin && !mock && <div style={{ background: "#DCEFF1", color: "#0E7C86", fontSize: 13, fontWeight: 600, textAlign: "center", padding: "6px 12px" }}>Admin · dados reais · <a href="/admin" style={{ color: "inherit" }}>painel</a></div>}
        <header className="top">
          <div className="wrap">
            <Link href="/" className="brand"><Logo size={28} /> Rótulo Real</Link>
            <nav className="main">
              {CATEGORIES.map((c) => <Link key={c.slug} href={`/${c.slug}`}>{c.nome}</Link>)}
              <Link href="/marca">Marcas</Link>
              <Link href="/indice">Índice</Link>
              <Link href="/metodologia">Metodologia</Link>
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <footer><div className="wrap">
          <span>Links para o Mercado Livre são de afiliado; o preço para você não muda.</span>
          <span>Só dado de rótulo, preço e histórico. Nenhuma informação aqui é recomendação nutricional ou de saúde.</span>
          <span>Rótulos fotografados da embalagem e refeitos quando o fabricante muda a fórmula.</span>
        </div></footer>
      </body>
    </html>
  );
}
