import { AnalyticsExplorer } from "@/components/app/analytics-explorer";
import { getAnalyticsPageData } from "@/lib/analytics/data";
import type { TradeSearchParams } from "@/lib/trades/query";

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<TradeSearchParams> }) {
  const data = await getAnalyticsPageData(await searchParams);
  return <AnalyticsExplorer data={data} />;
}
