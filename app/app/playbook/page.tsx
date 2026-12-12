import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/dal";
import { getAnalyticsPageData } from "@/lib/analytics/data";
import { PlaybookManager } from "@/components/app/playbook-manager";
import { type TradeSearchParams, searchParamsToQuery } from "@/lib/trades/query";

export default async function PlaybookPage({ searchParams }: { searchParams: Promise<TradeSearchParams> }) {
  const params = await searchParams;
  const userId = await requireUserId();
  const [data, rows] = await Promise.all([
    getAnalyticsPageData(params),
    prisma.playbookSetup.findMany({
      where: { userId },
      include: { entryCriteria: { orderBy: { position: "asc" }, select: { id: true, label: true, position: true } } },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    }),
  ]);
  const setups = rows.map((setup) => ({
    ...setup,
    stats: data.breakdowns.setup.find((row) => row.name === setup.name) ?? null,
  }));
  return <PlaybookManager setups={setups} currency={data.currency} queryString={searchParamsToQuery(params).toString()} />;
}
