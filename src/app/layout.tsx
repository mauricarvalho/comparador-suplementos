export const metadata = { title: "protótipo de dados", robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="pt-BR"><body style={{ fontFamily: "system-ui", margin: 40 }}>{children}</body></html>);
}
