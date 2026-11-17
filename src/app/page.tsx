import { CategoryRanking } from "@/components/Ranking";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ sabor?: string; m?: string }> }) {
  const sp = await searchParams;
  return <CategoryRanking cat="whey" slug="whey" flavor={sp.sabor} metric={sp.m} />;
}
