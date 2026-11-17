import { notFound } from "next/navigation";
import { CategoryRanking } from "@/components/Ranking";
import { categoryBySlug } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ categoria: string }> }) {
  const c = categoryBySlug((await params).categoria);
  return { title: c ? `${c.nome} por preço de proteína` : "Categoria" };
}

export default async function Page({ params, searchParams }: { params: Promise<{ categoria: string }>; searchParams: Promise<{ sabor?: string; m?: string }> }) {
  const c = categoryBySlug((await params).categoria);
  if (!c) notFound();
  const sp = await searchParams;
  return <CategoryRanking cat={c.cat} slug={c.slug} flavor={sp.sabor} metric={sp.m} />;
}
