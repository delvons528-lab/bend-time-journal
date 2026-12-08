import { addDays, addMonths, startOfDay, startOfMonth } from "date-fns";

export type TradeCalculationInput = {
  id?: string;
  direction: string;
  entryAt: Date;
  exitAt?: Date | null;
  plannedEntry?: number | null;
  actualEntry: number;
  stopLoss?: number | null;
  takeProfit?: number | null;
  actualExit?: number | null;
  initialRisk: number;
  grossPnl?: number | null;
  netPnl?: number | null;
  fees?: number | null;
  planFollowed?: boolean | null;
};

export type TradeCalculationResult = {
  rMultiple: number | null;
  plannedRR: number | null;
  actualRR: number | null;
  durationMs: number | null;
  durationLabel: string;
  netPnl: number | null;
};

export type EquityPoint = {
  tradeId: string | null;
  date: Date;
  pnl: number;
  equity: number;
  drawdown: number;
  drawdownPercent: number;
};

export type AggregateTradeInput = TradeCalculationInput & {
  grossPnl?: number | null;
  setupId?: string | null;
};

export type AggregateMetrics = {
  closedTradeCount: number;
  currentBalance: number;
  currentDrawdown: number;
  currentDrawdownPercent: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  equityCurve: EquityPoint[];
  winRate: number;
  profitFactor: number;
  expectancy: number;
  expectancyR: number | null;
  averageWin: number | null;
  averageLoss: number | null;
  planCompliance: number;
  todayPnl: number;
  monthlyPnl: number;
  dailyDrawdownUsed: number;
  dailyDrawdownProgress: number | null;
  monthlyTargetProgress: number | null;
};

function nonZeroRatio(numerator: number, denominator: number) {
  return Number.isFinite(numerator) && Number.isFinite(denominator) && denominator !== 0
    ? numerator / denominator
    : null;
}

export function calculateNetPnl(grossPnl: number | null | undefined, fees = 0): number | null {
  return grossPnl == null || !Number.isFinite(grossPnl) || !Number.isFinite(fees)
    ? null
    : grossPnl - fees;
}

export function formatTradeDuration(durationMs: number | null): string {
  if (durationMs == null || !Number.isFinite(durationMs) || durationMs < 0) return "Open";
  const totalMinutes = Math.floor(durationMs / 60_000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  if (days) return `${days}d ${hours}h ${minutes}m`;
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function calculateTradeMetrics(trade: TradeCalculationInput): TradeCalculationResult {
  const netPnl = trade.grossPnl != null
    ? calculateNetPnl(trade.grossPnl, trade.fees ?? 0)
    : trade.netPnl ?? null;
  const rMultiple = netPnl == null ? null : nonZeroRatio(netPnl, trade.initialRisk);

  const plannedRR = trade.plannedEntry == null || trade.stopLoss == null || trade.takeProfit == null
    ? null
    : nonZeroRatio(Math.abs(trade.takeProfit - trade.plannedEntry), Math.abs(trade.plannedEntry - trade.stopLoss));

  let actualRR: number | null = null;
  if (trade.actualExit != null && trade.stopLoss != null) {
    const riskDistance = Math.abs(trade.actualEntry - trade.stopLoss);
    const move = trade.direction.toLowerCase() === "short"
      ? trade.actualEntry - trade.actualExit
      : trade.actualExit - trade.actualEntry;
    const ratio = nonZeroRatio(Math.abs(trade.actualExit - trade.actualEntry), riskDistance);
    actualRR = ratio == null ? null : Math.sign(move) * ratio;
  }

  const durationMs = trade.exitAt == null
    ? null
    : trade.exitAt.getTime() >= trade.entryAt.getTime()
      ? trade.exitAt.getTime() - trade.entryAt.getTime()
      : null;

  return {
    rMultiple,
    plannedRR,
    actualRR,
    durationMs,
    durationLabel: formatTradeDuration(durationMs),
    netPnl,
  };
}

export function calculateAggregateMetrics(
  trades: AggregateTradeInput[],
  startingBalance: number,
  limits: {
    dailyDrawdownLimit?: number;
    monthlyProfitTarget?: number;
    todayStart?: Date;
    tomorrowStart?: Date;
    monthStart?: Date;
    nextMonthStart?: Date;
    now?: Date;
  } = {},
): AggregateMetrics {
  const now = limits.now ?? new Date();
  const todayStart = limits.todayStart ?? startOfDay(now);
  const tomorrowStart = limits.tomorrowStart ?? addDays(todayStart, 1);
  const monthStart = limits.monthStart ?? startOfMonth(now);
  const nextMonthStart = limits.nextMonthStart ?? addMonths(monthStart, 1);
  const closedTrades = trades
    .map((trade) => ({ trade, pnl: trade.grossPnl != null ? calculateNetPnl(trade.grossPnl, trade.fees ?? 0) : trade.netPnl ?? null }))
    .filter((item): item is { trade: AggregateTradeInput; pnl: number } => item.pnl != null && Number.isFinite(item.pnl))
    .sort((a, b) => (a.trade.exitAt ?? a.trade.entryAt).getTime() - (b.trade.exitAt ?? b.trade.entryAt).getTime());

  let equity = Number.isFinite(startingBalance) ? startingBalance : 0;
  let peak = equity;
  let maxDrawdown = 0;
  let maxDrawdownPercent = 0;
  const equityCurve: EquityPoint[] = [];
  for (const { trade, pnl } of closedTrades) {
    equity += pnl;
    peak = Math.max(peak, equity);
    const drawdown = Math.max(0, peak - equity);
    const drawdownPercent = peak > 0 ? drawdown / peak * 100 : 0;
    maxDrawdown = Math.max(maxDrawdown, drawdown);
    maxDrawdownPercent = Math.max(maxDrawdownPercent, drawdownPercent);
    equityCurve.push({
      tradeId: trade.id ?? null,
      date: trade.exitAt ?? trade.entryAt,
      pnl,
      equity,
      drawdown,
      drawdownPercent,
    });
  }

  const totalClosed = closedTrades.length;
  const wins = closedTrades.filter(({ pnl }) => pnl > 0);
  const losses = closedTrades.filter(({ pnl }) => pnl < 0);
  const grossProfit = closedTrades.reduce((sum, { trade }) => sum + Math.max(0, trade.grossPnl ?? trade.netPnl ?? 0), 0);
  const grossLoss = closedTrades.reduce((sum, { trade }) => sum + Math.abs(Math.min(0, trade.grossPnl ?? trade.netPnl ?? 0)), 0);
  const expectancy = totalClosed ? closedTrades.reduce((sum, item) => sum + item.pnl, 0) / totalClosed : 0;
  const riskAdjusted = closedTrades
    .map(({ trade, pnl }) => nonZeroRatio(pnl, trade.initialRisk))
    .filter((value): value is number => value != null);
  const todayPnl = closedTrades.reduce((sum, { trade, pnl }) => {
    const date = trade.exitAt ?? trade.entryAt;
    return date >= todayStart && date < tomorrowStart ? sum + pnl : sum;
  }, 0);
  const monthlyPnl = closedTrades.reduce((sum, { trade, pnl }) => {
    const date = trade.exitAt ?? trade.entryAt;
    return date >= monthStart && date < nextMonthStart ? sum + pnl : sum;
  }, 0);
  const dailyDrawdownUsed = Math.max(0, -todayPnl);
  const currentDrawdown = equityCurve.at(-1)?.drawdown ?? 0;
  const currentDrawdownPercent = equityCurve.at(-1)?.drawdownPercent ?? 0;
  const averageWin = wins.length ? wins.reduce((sum, item) => sum + item.pnl, 0) / wins.length : null;
  const averageLoss = losses.length ? Math.abs(losses.reduce((sum, item) => sum + item.pnl, 0) / losses.length) : null;

  return {
    closedTradeCount: totalClosed,
    currentBalance: equity,
    currentDrawdown,
    currentDrawdownPercent,
    maxDrawdown,
    maxDrawdownPercent,
    equityCurve,
    winRate: totalClosed ? wins.length / totalClosed * 100 : 0,
    profitFactor: grossLoss === 0 ? (grossProfit > 0 ? Number.POSITIVE_INFINITY : 0) : grossProfit / grossLoss,
    expectancy,
    expectancyR: riskAdjusted.length ? riskAdjusted.reduce((sum, value) => sum + value, 0) / riskAdjusted.length : null,
    averageWin,
    averageLoss,
    planCompliance: trades.length ? trades.filter((trade) => trade.planFollowed === true).length / trades.length * 100 : 0,
    todayPnl,
    monthlyPnl,
    dailyDrawdownUsed,
    dailyDrawdownProgress: limits.dailyDrawdownLimit && limits.dailyDrawdownLimit > 0
      ? dailyDrawdownUsed / limits.dailyDrawdownLimit * 100
      : null,
    monthlyTargetProgress: limits.monthlyProfitTarget && limits.monthlyProfitTarget > 0
      ? monthlyPnl / limits.monthlyProfitTarget * 100
      : null,
  };
}
