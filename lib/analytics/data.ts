import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/dal";
import { calculateTradeMetrics } from "@/lib/calculations";
import { getTradeDateBounds, type TradeSearchParams } from "@/lib/trades/query";

const tradeInclude = {
  account: { select: { id: true, name: true, currency: true } },
  setup: { select: { id: true, name: true } },
  mistakeTags: { include: { tag: { select: { id: true, name: true } } } },
} satisfies Prisma.TradeInclude;

export type AnalyticsTrade = Prisma.TradeGetPayload<{ include: typeof tradeInclude }>;
export type GroupMetric = { name: string; trades: number; wins: number; winRate: number; netPnl: number; avgR: number | null };

function firstParam(params: TradeSearchParams, key: string) {
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}

export function dateKey(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return read("year") + "-" + read("month") + "-" + read("day");
}

function localHour(date: Date, timezone: string) {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: timezone, hour: "2-digit", hourCycle: "h23" }).formatToParts(date).find((item) => item.type === "hour")?.value;
  return Number(part ?? 0);
}

function tradeDate(trade: AnalyticsTrade) { return trade.exitAt ?? trade.entryAt; }
function metrics(trade: AnalyticsTrade) { return calculateTradeMetrics(trade); }
function closed(trade: AnalyticsTrade) { return trade.exitAt !== null && metrics(trade).netPnl !== null; }

function groupMetrics(trades: AnalyticsTrade[], label: (trade: AnalyticsTrade) => string | null) {
  const groups = new Map<string, { trades: number; wins: number; pnl: number; rTotal: number; rCount: number }>();
  for (const trade of trades) {
    if (!closed(trade)) continue;
    const name = label(trade);
    if (!name) continue;
    const result = metrics(trade).netPnl ?? 0;
    const r = metrics(trade).rMultiple;
    const group = groups.get(name) ?? { trades: 0, wins: 0, pnl: 0, rTotal: 0, rCount: 0 };
    group.trades += 1;
    group.wins += result > 0 ? 1 : 0;
    group.pnl += result;
    if (r !== null) { group.rTotal += r; group.rCount += 1; }
    groups.set(name, group);
  }
  return [...groups.entries()].map(([name, group]) => ({
    name, trades: group.trades, wins: group.wins, winRate: group.trades ? group.wins / group.trades * 100 : 0,
    netPnl: group.pnl, avgR: group.rCount ? group.rTotal / group.rCount : null,
  })).sort((a, b) => b.netPnl - a.netPnl);
}

function average(values: number[]) { return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null; }

function summarize(trades: AnalyticsTrade[]) {
  const completed = trades.filter(closed);
  const results = completed.map((trade) => metrics(trade).netPnl ?? 0);
  const wins = results.filter((pnl) => pnl > 0);
  const losses = results.filter((pnl) => pnl < 0);
  const rValues = completed.map((trade) => metrics(trade).rMultiple).filter((r): r is number => r !== null);
  const recordedPlans = trades.filter((trade) => trade.planFollowed !== null);
  const grossResults = completed.map((trade) => trade.grossPnl ?? metrics(trade).netPnl ?? 0);
  const grossProfit = grossResults.filter((pnl) => pnl > 0).reduce((sum, value) => sum + value, 0);
  const grossLoss = Math.abs(grossResults.filter((pnl) => pnl < 0).reduce((sum, value) => sum + value, 0));
  return {
    tradeCount: trades.length,
    closedTradeCount: completed.length,
    netPnl: results.reduce((sum, value) => sum + value, 0),
    winRate: completed.length ? wins.length / completed.length * 100 : 0,
    profitFactor: grossLoss === 0 ? (grossProfit > 0 ? Number.POSITIVE_INFINITY : 0) : grossProfit / grossLoss,
    expectancyR: average(rValues),
    averageWin: average(wins),
    averageLoss: average(losses.map(Math.abs)),
    planCompliance: recordedPlans.length ? recordedPlans.filter((trade) => trade.planFollowed === true).length / recordedPlans.length * 100 : null,
  };
}

function equity(trades: AnalyticsTrade[], startingBalance: number, lowerBound?: Date) {
  const completed = trades.filter(closed).sort((a, b) => tradeDate(a).getTime() - tradeDate(b).getTime());
  let balance = startingBalance;
  if (lowerBound) for (const trade of completed) if (tradeDate(trade) < lowerBound) balance += metrics(trade).netPnl ?? 0;
  let peak = balance;
  let peakDate: Date | null = null;
  let maxDrawdown = 0;
  let maxDrawdownStart: string | null = null;
  let maxDrawdownEnd: string | null = null;
  let currentDrawdown = 0;
  const points: { date: string; netPnl: number; equity: number; drawdown: number }[] = [];
  for (const trade of completed) {
    const date = tradeDate(trade);
    if (lowerBound && date < lowerBound) continue;
    const result = metrics(trade).netPnl ?? 0;
    balance += result;
    if (balance >= peak) { peak = balance; peakDate = date; }
    const drawdown = Math.max(0, peak - balance);
    currentDrawdown = drawdown;
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
      maxDrawdownStart = (peakDate ?? date).toISOString();
      maxDrawdownEnd = date.toISOString();
    }
    points.push({ date: date.toISOString(), netPnl: result, equity: balance, drawdown });
  }
  return { points, endingBalance: balance, currentDrawdown, maxDrawdown, maxDrawdownStart, maxDrawdownEnd };
}

function monthGrid(year: number, month: number) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const leading = (first.getUTCDay() + 6) % 7;
  const count = Math.ceil((leading + new Date(Date.UTC(year, month, 0)).getUTCDate()) / 7) * 7;
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1, 1 - leading + index));
    const key = date.toISOString().slice(0, 10);
    return { key, day: date.getUTCDate(), inMonth: date.getUTCMonth() === month - 1 };
  });
}

function mistakeStats(trades: AnalyticsTrade[], timezone: string) {
  const byTag = new Map<string, { count: number; cost: number; months: Map<string, number> }>();
  for (const trade of trades) {
    if (!closed(trade)) continue;
    const result = metrics(trade).netPnl ?? 0;
    const month = dateKey(tradeDate(trade), timezone).slice(0, 7);
    for (const { tag } of trade.mistakeTags) {
      const row = byTag.get(tag.name) ?? { count: 0, cost: 0, months: new Map<string, number>() };
      row.count += 1;
      if (result < 0) row.cost += Math.abs(result);
      row.months.set(month, (row.months.get(month) ?? 0) + (result < 0 ? Math.abs(result) : 0));
      byTag.set(tag.name, row);
    }
  }
  const monthKeys = Array.from({ length: 6 }, (_, index) => {
    const d = new Date();
    d.setMonth(d.getMonth() - (5 - index));
    return String(d.getFullYear()) + "-" + String(d.getMonth() + 1).padStart(2, "0");
  });
  return {
    months: monthKeys,
    rows: [...byTag.entries()].map(([name, row]) => ({
      name, count: row.count, cost: row.cost,
      trend: monthKeys.map((month) => ({ month, cost: row.months.get(month) ?? 0 })),
    })).sort((a, b) => b.cost - a.cost),
  };
}

function monthName(year: number, month: number) {
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export async function getAnalyticsPageData(params: TradeSearchParams) {
  const userId = await requireUserId();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, timezone: true, defaultAccountId: true, baseCurrency: true } });
  if (!user) throw new Error("The signed-in account could not be found.");
  const accounts = await prisma.tradingAccount.findMany({
    where: { userId, isArchived: false },
    select: { id: true, name: true, currency: true, startingBalance: true, dailyDrawdownLimit: true, maxDrawdownLimit: true, monthlyProfitTarget: true },
    orderBy: { createdAt: "asc" },
  });
  const requestedAccount = firstParam(params, "account") ?? user.defaultAccountId ?? "all";
  const selectedAccountId = requestedAccount || "all";
  const selectedAccount = accounts.find((account) => account.id === selectedAccountId) ?? null;
  const selectedAccounts = selectedAccount ? [selectedAccount] : selectedAccountId === "all" ? accounts : [];
  const rows = await prisma.trade.findMany({
    where: {
      account: { is: { userId, isArchived: false } },
      ...(selectedAccountId !== "all" ? { accountId: selectedAccountId } : {}),
    },
    include: tradeInclude,
    orderBy: { entryAt: "desc" },
  });
  let timezone = user.timezone;
  try { new Intl.DateTimeFormat("en-US", { timeZone: timezone }); } catch { timezone = "UTC"; }
  const bounds = getTradeDateBounds(params, timezone);
  const filtered = bounds ? rows.filter((trade) => tradeDate(trade) >= bounds.gte && tradeDate(trade) < bounds.lt) : rows;
  const currencies = new Set(selectedAccounts.map((account) => account.currency));
  const currency = selectedAccount?.currency ?? (currencies.size === 1 ? [...currencies][0] : currencies.size === 0 ? user.baseCurrency : null);
  const startingBalance = selectedAccounts.reduce((sum, account) => sum + account.startingBalance, 0);
  const rangeSummary = summarize(filtered);
  const periodLength = bounds ? bounds.lt.getTime() - bounds.gte.getTime() : 0;
  const previousSummary = bounds && periodLength > 0
    ? summarize(rows.filter((trade) => tradeDate(trade) >= new Date(bounds.gte.getTime() - periodLength) && tradeDate(trade) < bounds.gte))
    : null;
  const rangeEquity = equity(rows, startingBalance, bounds?.gte);
  const allEquity = equity(rows, startingBalance);
  const now = new Date();
  const today = dateKey(now, timezone);
  const currentMonth = today.slice(0, 7);
  const todayTrades = rows.filter((trade) => closed(trade) && dateKey(tradeDate(trade), timezone) === today);
  const monthTrades = rows.filter((trade) => closed(trade) && dateKey(tradeDate(trade), timezone).startsWith(currentMonth));
  const todayPnl = todayTrades.reduce((sum, trade) => sum + (metrics(trade).netPnl ?? 0), 0);
  const monthPnl = monthTrades.reduce((sum, trade) => sum + (metrics(trade).netPnl ?? 0), 0);
  const dailyLimit = selectedAccounts.reduce((sum, account) => sum + account.dailyDrawdownLimit, 0);
  const maxDrawdownLimit = selectedAccounts.reduce((sum, account) => sum + account.maxDrawdownLimit, 0);
  const monthlyTarget = selectedAccounts.reduce((sum, account) => sum + account.monthlyProfitTarget, 0);

  const dailyRows = new Map<string, { pnl: number; trades: number; wins: number }>();
  for (const trade of filtered) {
    if (!closed(trade)) continue;
    const key = dateKey(tradeDate(trade), timezone);
    const result = metrics(trade).netPnl ?? 0;
    const row = dailyRows.get(key) ?? { pnl: 0, trades: 0, wins: 0 };
    row.pnl += result;
    row.trades += 1;
    row.wins += result > 0 ? 1 : 0;
    dailyRows.set(key, row);
  }
  const thisMonthRows = new Map<string, { pnl: number; trades: number }>();
  for (const trade of monthTrades) {
    const key = dateKey(tradeDate(trade), timezone);
    const row = thisMonthRows.get(key) ?? { pnl: 0, trades: 0 };
    row.pnl += metrics(trade).netPnl ?? 0;
    row.trades += 1;
    thisMonthRows.set(key, row);
  }
  const breakdowns = {
    setup: groupMetrics(filtered, (trade) => trade.setup?.name ?? "No setup"),
    session: groupMetrics(filtered, (trade) => trade.session || "Unknown"),
    weekday: groupMetrics(filtered, (trade) => new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: timezone }).format(tradeDate(trade))),
    symbol: groupMetrics(filtered, (trade) => trade.symbol),
    market: groupMetrics(filtered, (trade) => trade.marketCondition ?? "Not recorded"),
    direction: groupMetrics(filtered, (trade) => trade.direction),
  };
  const emotions = groupMetrics(filtered, (trade) => trade.preEmotion);
  const ratings = [1, 2, 3, 4, 5].map((rating) => {
    const group = groupMetrics(filtered.filter((trade) => trade.executionRating === rating), () => "rating")[0];
    return { name: rating + "/5", trades: group?.trades ?? 0, winRate: group?.winRate ?? 0, netPnl: group?.netPnl ?? 0, avgR: group?.avgR ?? null };
  });
  const planFollowed = [true, false].map((value) => {
    const name = value ? "Plan followed" : "Plan not followed";
    const group = groupMetrics(filtered.filter((trade) => trade.planFollowed === value), () => name)[0];
    return { name, trades: group?.trades ?? 0, winRate: group?.winRate ?? 0, netPnl: group?.netPnl ?? 0, avgR: group?.avgR ?? null };
  });
  const hours = Array.from({ length: 24 }, (_, hour) => {
    const group = groupMetrics(filtered.filter((trade) => localHour(trade.entryAt, timezone) === hour), () => String(hour).padStart(2, "0") + ":00")[0];
    return { name: String(hour).padStart(2, "0") + ":00", trades: group?.trades ?? 0, winRate: group?.winRate ?? 0, netPnl: group?.netPnl ?? 0, avgR: group?.avgR ?? null };
  });
  const durations = [
    { name: "Under 30m", min: 0, max: 30 },
    { name: "30m–2h", min: 30, max: 120 },
    { name: "2–6h", min: 120, max: 360 },
    { name: "6–24h", min: 360, max: 1440 },
    { name: "1d+", min: 1440, max: Number.POSITIVE_INFINITY },
  ].map((bucket) => {
    const subset = filtered.filter((trade) => closed(trade) && (trade.exitAt!.getTime() - trade.entryAt.getTime()) / 60_000 >= bucket.min && (trade.exitAt!.getTime() - trade.entryAt.getTime()) / 60_000 < bucket.max);
    const group = groupMetrics(subset, () => bucket.name)[0];
    return { name: bucket.name, trades: group?.trades ?? 0, winRate: group?.winRate ?? 0, netPnl: group?.netPnl ?? 0, avgR: group?.avgR ?? null };
  });
  const rDistribution = [
    { name: "≤ −3R", min: Number.NEGATIVE_INFINITY, max: -3 },
    { name: "−3 to −2R", min: -3, max: -2 },
    { name: "−2 to −1R", min: -2, max: -1 },
    { name: "−1 to 0R", min: -1, max: 0 },
    { name: "0 to 1R", min: 0, max: 1 },
    { name: "1 to 2R", min: 1, max: 2 },
    { name: "2 to 3R", min: 2, max: 3 },
    { name: "> 3R", min: 3, max: Number.POSITIVE_INFINITY },
  ].map((bucket) => ({
    name: bucket.name,
    count: filtered.filter((trade) => {
      const r = closed(trade) ? metrics(trade).rMultiple : null;
      return r !== null && r >= bucket.min && r < bucket.max;
    }).length,
  }));
  const mistakes = mistakeStats(filtered, timezone);
  const currentMonthMistakes = mistakeStats(monthTrades, timezone).rows;
  const sessionGroups = breakdowns.session;
  const bestSession = [...sessionGroups].sort((a, b) => (b.avgR ?? -Infinity) - (a.avgR ?? -Infinity))[0];
  const costliestMistake = currentMonthMistakes[0];
  const recentTrades = [...filtered].sort((a, b) => b.entryAt.getTime() - a.entryAt.getTime()).slice(0, 5).map((trade) => ({
    id: trade.id, symbol: trade.symbol, direction: trade.direction, session: trade.session,
    entryAt: trade.entryAt.toISOString(), netPnl: metrics(trade).netPnl, rMultiple: metrics(trade).rMultiple,
  }));
  const thisMonthDate = new Date(currentMonth + "-01T00:00:00.000Z");
  const miniDays = monthGrid(thisMonthDate.getUTCFullYear(), thisMonthDate.getUTCMonth() + 1).map((day) => ({
    ...day, pnl: dailyRows.get(day.key)?.pnl ?? 0, trades: dailyRows.get(day.key)?.trades ?? 0, wins: dailyRows.get(day.key)?.wins ?? 0,
  }));

  return {
    timezone, userName: user.name ?? "Trader", greeting: localHour(now, timezone) < 12 ? "morning" : localHour(now, timezone) < 17 ? "afternoon" : "evening",
    currentDateLabel: new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: timezone }).format(now),
    selectedAccountId, selectedAccountName: selectedAccount?.name ?? (selectedAccountId === "all" ? "All accounts" : "Account unavailable"),
    accounts: accounts.map(({ id, name, currency: accountCurrency }) => ({ id, name, currency: accountCurrency })),
    currency, mixedCurrencies: currency === null,
    rangeBounds: bounds ? { start: bounds.gte.toISOString(), end: bounds.lt.toISOString() } : null,
    summary: rangeSummary, previousSummary, currentBalance: allEquity.endingBalance, equity: rangeEquity,
    risk: {
      todayPnl, dailyUsed: Math.max(0, -todayPnl), dailyLimit,
      dailyProgress: dailyLimit > 0 ? Math.max(0, -todayPnl) / dailyLimit * 100 : null,
      maxDrawdown: allEquity.maxDrawdown, maxDrawdownLimit,
      maxDrawdownProgress: maxDrawdownLimit > 0 ? allEquity.maxDrawdown / maxDrawdownLimit * 100 : null,
      monthPnl, monthlyTarget, monthlyTargetProgress: monthlyTarget > 0 ? monthPnl / monthlyTarget * 100 : null,
    },
    recentTrades,
    miniCalendar: { label: monthName(thisMonthDate.getUTCFullYear(), thisMonthDate.getUTCMonth() + 1), todayKey: today, days: miniDays },
    insights: {
      bestSession: bestSession ? { name: bestSession.name, avgR: bestSession.avgR, trades: bestSession.trades } : null,
      costliestMistake: costliestMistake ? { name: costliestMistake.name, cost: costliestMistake.cost, count: costliestMistake.count } : null,
    },
    breakdowns, mistakes, psychology: { emotions, ratings, planFollowed }, time: { hours, durations }, rDistribution,
    calendar: {
      currentMonth,
      dailyRows: [...dailyRows.entries()].map(([date, row]) => ({ date, ...row })),
      trades: filtered.filter(closed).map((trade) => ({
        id: trade.id, symbol: trade.symbol, direction: trade.direction, session: trade.session,
        date: dateKey(tradeDate(trade), timezone), closedAt: tradeDate(trade).toISOString(),
        netPnl: metrics(trade).netPnl, grossPnl: trade.grossPnl ?? metrics(trade).netPnl,
        rMultiple: metrics(trade).rMultiple, planFollowed: trade.planFollowed,
      })),
    },
  };
}

export function calendarMonth(params: TradeSearchParams, timezone: string) {
  const raw = firstParam(params, "month");
  if (raw && /^\d{4}-\d{2}$/.test(raw)) {
    const year = Number(raw.slice(0, 4));
    const month = Number(raw.slice(5, 7));
    if (year >= 1900 && year <= 2200 && month >= 1 && month <= 12) return { year, month };
  }
  const from = firstParam(params, "from");
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
    const year = Number(from.slice(0, 4));
    const month = Number(from.slice(5, 7));
    if (year >= 1900 && year <= 2200 && month >= 1 && month <= 12) return { year, month };
  }
  const today = dateKey(new Date(), timezone);
  return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
}

export function calendarMonthDays(year: number, month: number) { return monthGrid(year, month); }
export function formatMonth(year: number, month: number) { return monthName(year, month); }
