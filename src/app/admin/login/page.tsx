export const metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function Login({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <section className="card" style={{ padding: 28, maxWidth: 440, display: "flex", flexDirection: "column", gap: 14 }}>
      <h1 style={{ fontSize: 28 }}>Admin</h1>
      <form method="post" action="/api/admin/login" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label>Token<input type="password" name="token" autoComplete="current-password" required /></label>
        {erro && <small style={{ color: "var(--warn)" }}>Token incorreto.</small>}
        <button className="btn" type="submit">Entrar</button>
      </form>
    </section>
  );
}
