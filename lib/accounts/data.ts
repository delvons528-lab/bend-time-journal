import "server-only";

import { notFound } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/dal";
import { calculateTradeMetrics } from "@/lib/calculations";
import { dateKey } from "@/lib/analytics/data";
import { getTradeDateBounds, type TradeSearchParams } from "@/lib/trades/query";

const accountTradeInclude = { account: { select: { id: true, name: true, currency: true } } } satisfies Prisma.TradeInclude;
type AccountTrade = Prisma.TradeGetPayload<{ include: typeof accountTradeInclude }>;
type AccountRow = Awaited<ReturnType<typeof prisma.tradingAccount.findMany>>[number];

function net(trade: AccountTrade) { return calculateTradeMetrics(trade).netPnl; }
function isClosed(trade: AccountTrade) { return trade.exitAt !== null && net(trade) !== null; }
function eventDate(trade: AccountTrade) { return trade.exitAt ?? trade.entryAt; }

function equityRows(trades: AccountTrade[], starting: number, lower?: Date) {
  const completed = trades.filter(isClosed).sort((a, b) => eventDate(a).getTime() - eventDate(b).getTime());
  let balance = starting;
  if (lower) for (const trade of completed) if (eventDate(trade) < lower) balance += net(trade) ?? 0;
  let peak = balance;
  let maxDrawdown = 0;
  const points: { date: string; equity: number; drawdown: number }[] = [];
  for (const trade of completed) {
    const date = eventDate(trade);
    if (lower && date < lower) continue;
    balance += net(trade) ?? 0;
    peak = Math.max(peak, balance);
    const drawdown = peak - balance;
    maxDrawdown = Math.max(maxDrawdown, drawdown);
    points.push({ date: dateKey(date, "UTC"), equity: balance, drawdown });
  }
  return { points, balance, maxDrawdown };
}

function stats(account: AccountRow, trades: AccountTrade[], timezone: string, bounds?: { gte: Date; lt: Date } | null) {
  const closed = trades.filter(isClosed);
  const current = equityRows(trades, account.startingBalance);
  const period = closed.filter((trade) => !bounds || (eventDate(trade) >= bounds.gte && eventDate(trade) < bounds.lt));
  const periodPnl = period.reduce((sum, trade) => sum + (net(trade) ?? 0), 0);
  const today = dateKey(new Date(), timezone);
  const month = today.slice(0, 7);
  const dailyPnl = closed.filter((trade) => dateKey(eventDate(trade), timezone) === today).reduce((sum, trade) => sum + (net(trade) ?? 0), 0);
  const monthlyPnl = closed.filter((trade) => dateKey(eventDate(trade), timezone).startsWith(month)).reduce((sum, trade) => sum + (net(trade) ?? 0), 0);
  return {
    startingBalance: account.startingBalance,
    currentBalance: current.balance,
    tradeCount: trades.length,
    closedTradeCount: closed.length,
    dailyPnl,
    dailyUsed: Math.max(0, -dailyPnl),
    dailyProgress: account.dailyDrawdownLimit > 0 ? Math.max(0, -dailyPnl) / account.dailyDrawdownLimit * 100 : null,
    maxDrawdown: current.maxDrawdown,
    maxDrawdownProgress: account.maxDrawdownLimit > 0 ? current.maxDrawdown / account.maxDrawdownLimit * 100 : null,
    monthlyPnl,
    monthlyTargetProgress: account.monthlyProfitTarget > 0 ? monthlyPnl / account.monthlyProfitTarget * 100 : null,
    periodPnl,
    periodTradeCount: period.length,
  };
}

export async function getAccountsOverview() {
  const userId = await requireUserId();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
  if (!user) notFound();
  const accounts = await prisma.tradingAccount.findMany({ where: { userId }, orderBy: [{ isArchived: "asc" }, { createdAt: "asc" }] });
  const trades = accounts.length ? await prisma.trade.findMany({ where: { accountId: { in: accounts.map((account) => account.id) }, account: { is: { userId } } }, include: accountTradeInclude }) : [];
  return accounts.map((account) => ({
    ...account,
    stats: stats(account, trades.filter((trade) => trade.accountId === account.id), user.timezone),
  }));
}

export async function getAccountDetailData(id: string, params: TradeSearchParams) {
  const userId = await requireUserId();
  const [user, account] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    prisma.tradingAccount.findFirst({ where: { id, userId } }),
  ]);
  if (!user || !account) notFound();
  const accountTrades = await prisma.trade.findMany({ where: { accountId: account.id, account: { is: { userId } } }, include: accountTradeInclude, orderBy: [{ exitAt: "asc" }, { entryAt: "asc" }] });
  const bounds = getTradeDateBounds(params, user.timezone);
  const selected = accountTrades.filter((trade) => !bounds || (eventDate(trade) >= bounds.gte && eventDate(trade) < bounds.lt));
  const rangeCurve = equityRows(accountTrades, account.startingBalance, bounds?.gte);
  const currentStats = stats(account, accountTrades, user.timezone);
  const months = new Map<string, { pnl: number; trades: number }>();
  for (const trade of selected.filter(isClosed)) {
    const key = dateKey(eventDate(trade), user.timezone).slice(0, 7);
    const item = months.get(key) ?? { pnl: 0, trades: 0 };
    item.pnl += net(trade) ?? 0;
    item.trades += 1;
    months.set(key, item);
  }
  const completed = selected.filter(isClosed);
  const wins = completed.filter((trade) => (net(trade) ?? 0) > 0).length;
  return {
    account,
    stats: currentStats,
    currency: account.currency,
    summary: {
      closedTradeCount: completed.length,
      netPnl: completed.reduce((sum, trade) => sum + (net(trade) ?? 0), 0),
      winRate: completed.length ? wins / completed.length * 100 : 0,
    },
    equity: rangeCurve,
    monthlyRows: [...months.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([month, row]) => ({ month, ...row })),
    trades: [...selected].sort((a, b) => b.entryAt.getTime() - a.entryAt.getTime()).slice(0, 100).map((trade) => ({
      id: trade.id, symbol: trade.symbol, direction: trade.direction, session: trade.session,
      entryAt: trade.entryAt.toISOString(), exitAt: trade.exitAt?.toISOString() ?? null,
      netPnl: net(trade), rMultiple: calculateTradeMetrics(trade).rMultiple,
    })),
  };
}
