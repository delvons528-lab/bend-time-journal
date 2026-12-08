import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TradeForm, type TradeFormDefaults } from "@/components/trades/trade-form";
import { getTradeForEdit } from "@/lib/trades/data";
import { searchParamsToQuery, type TradeSearchParams } from "@/lib/trades/query";

export default async function EditTradePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<TradeSearchParams>;
}) {
  const [{ id }, queryParams] = await Promise.all([params, searchParams]);
  const queryString = searchParamsToQuery(queryParams).toString();
  const data = await getTradeForEdit(id);
  const trade = data.trade;
  const initialValues: TradeFormDefaults = {
    accountId: trade.accountId,
    symbol: trade.symbol,
    direction: trade.direction === "Short" ? "Short" : "Long",
    session: trade.session === "Asia" || trade.session === "NY AM" || trade.session === "NY PM" ? trade.session : "London",
    entryAt: trade.entryAt.toISOString(),
    exitAt: trade.exitAt?.toISOString() ?? "",
    plannedEntry: trade.plannedEntry,
    actualEntry: trade.actualEntry,
    stopLoss: trade.stopLoss,
    takeProfit: trade.takeProfit,
    actualExit: trade.actualExit,
    lotSize: trade.lotSize,
    initialRisk: trade.initialRisk,
    fees: trade.fees,
    grossPnl: trade.grossPnl,
    exitReason: trade.exitReason,
    setupId: trade.setupId,
    marketCondition: trade.marketCondition,
    preEmotion: trade.preEmotion,
    postEmotion: trade.postEmotion,
    planFollowed: trade.planFollowed,
    executionRating: trade.executionRating,
    mistakeTagIds: trade.mistakeTags.map((item) => item.tag.id),
    preTradeThesis: trade.preTradeThesis ?? "",
    postTradeNotes: trade.postTradeNotes ?? "",
    beforeScreenshotUrl: trade.beforeScreenshotUrl,
    afterScreenshotUrl: trade.afterScreenshotUrl,
  };
  const accounts = data.accounts.map(({ id: accountId, name, currency, isArchived }) => ({ id: accountId, name, currency, isArchived }));
  const setups = data.setups.map((setup) => ({ id: setup.id, name: setup.name, entryCriteria: setup.entryCriteria }));

  return <div className="app-page trade-editor-page">
    <div className="app-page-heading"><div><p className="eyebrow">TRADE LOG · EDIT RECORD</p><h1>Edit {trade.symbol}</h1><p>Update the execution details and keep the review in context.</p></div><Link className="button button-secondary" href={`/app/trades/${trade.id}${queryString ? `?${queryString}` : ""}`}><ArrowLeft size={14} /> Back to case study</Link></div>
    <TradeForm accounts={accounts} setups={setups} mistakeTags={data.mistakeTags} emotionTags={data.emotionTags} initialAccountId={trade.accountId} initialEntryAt={trade.entryAt.toISOString()} initialValues={initialValues} tradeId={trade.id} queryString={queryString} />
  </div>;
}
