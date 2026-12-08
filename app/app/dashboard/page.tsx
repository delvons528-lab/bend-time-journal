import { DashboardContent } from "@/components/app/dashboard-content";
import { getAnalyticsPageData } from "@/lib/analytics/data";
import { searchParamsToQuery, type TradeSearchParams } from "@/lib/trades/query";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<TradeSearchParams> }) {
  const params = await searchParams;
  const data = await getAnalyticsPageData(params);
  return <DashboardContent data={data} queryString={searchParamsToQuery(params).toString()} />;
}
