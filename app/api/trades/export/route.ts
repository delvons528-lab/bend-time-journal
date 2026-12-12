import { getAllFilteredTrades } from "@/lib/trades/data";
import type { TradeSearchParams } from "@/lib/trades/query";
import { calculateTradeMetrics } from "@/lib/calculations";

function csvCell(value: string | number | null | undefined, text = false) {
  let result = value == null ? "" : String(value);
  if (text && /^[\t\r ]*[=+@-]/.test(result)) result = `'${result}`;
  return `"${result.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const params = Object.fromEntries(url.searchParams.entries()) as TradeSearchParams;
  const trades = await getAllFilteredTrades(params);
  const header = ["Date", "Exit date", "Symbol", "Direction", "Session", "Setup", "Planned entry", "Entry price", "Stop loss", "Take profit", "Exit price", "Lot size", "Initial risk", "Fees", "Gross P&L", "Net P&L", "R-Multiple", "Exit reason", "Market condition", "Pre-trade emotion", "Post-trade emotion", "Plan followed", "Rating", "Pre-trade thesis", "Post-trade notes"];
  const rows = trades.map((trade) => {
    const metrics = calculateTradeMetrics(trade);
    return [
      csvCell(trade.entryAt.toISOString()),
      csvCell(trade.exitAt?.toISOString()),
      csvCell(trade.symbol, true),
      csvCell(trade.direction, true),
      csvCell(trade.session, true),
      csvCell(trade.setup?.name, true),
      csvCell(trade.plannedEntry),
      csvCell(trade.actualEntry),
      csvCell(trade.stopLoss),
      csvCell(trade.takeProfit),
      csvCell(trade.actualExit),
      csvCell(trade.lotSize),
      csvCell(trade.initialRisk),
      csvCell(trade.fees),
      csvCell(trade.grossPnl),
      csvCell(trade.netPnl),
      csvCell(metrics.rMultiple),
      csvCell(trade.exitReason, true),
      csvCell(trade.marketCondition, true),
      csvCell(trade.preEmotion, true),
      csvCell(trade.postEmotion, true),
      csvCell(trade.planFollowed == null ? "" : trade.planFollowed ? "Yes" : "No", true),
      csvCell(trade.executionRating),
      csvCell(trade.preTradeThesis, true),
      csvCell(trade.postTradeNotes, true),
    ].join(",");
  });
  const filename = `bend-time-trades-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response(`\uFEFF${[header.map((cell) => csvCell(cell)).join(","), ...rows].join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
