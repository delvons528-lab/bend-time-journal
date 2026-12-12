import { notFound } from "next/navigation";
import { ProfileManager } from "@/components/app/profile-manager";
import { calculateTradeMetrics } from "@/lib/calculations";
import { requireUserId } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export default async function ProfilePage() {
  const userId = await requireUserId();
  const [user, accounts, setups, trades] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, createdAt: true } }),
    prisma.tradingAccount.count({ where: { userId } }),
    prisma.playbookSetup.count({ where: { userId } }),
    prisma.trade.findMany({
      where: { account: { is: { userId } } },
      select: { id: true, symbol: true, direction: true, entryAt: true, exitAt: true, actualEntry: true, stopLoss: true, actualExit: true, initialRisk: true, grossPnl: true, netPnl: true, fees: true },
    }),
  ]);
  if (!user) notFound();

  const scored = trades.filter((trade) => trade.exitAt).map((trade) => calculateTradeMetrics(trade)).filter((metrics) => metrics.netPnl !== null);
  const wins = scored.filter((metrics) => (metrics.netPnl ?? 0) > 0).length;
  const symbolCounts = new Map<string, number>();
  for (const trade of trades) symbolCounts.set(trade.symbol, (symbolCounts.get(trade.symbol) ?? 0) + 1);
  const topSymbol = [...symbolCounts.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] ?? null;

  return <ProfileManager
    name={user.name ?? "Trader"}
    email={user.email ?? ""}
    memberSince={new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" }).format(user.createdAt)}
    stats={{ totalTrades: trades.length, closedTrades: trades.filter((trade) => trade.exitAt).length, winRate: scored.length ? wins / scored.length * 100 : null, accounts, setups, topSymbol }}
  />;
}
