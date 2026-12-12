import Link from "next/link";
import { ArrowLeft, Construction, Plus } from "lucide-react";
import { TradeForm } from "@/components/trades/trade-form";
import { requireUserId } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { searchParamsToQuery, type TradeSearchParams } from "@/lib/trades/query";

export default async function NewTradePage({ searchParams }: { searchParams: Promise<TradeSearchParams> }) {
  const params = await searchParams;
  const queryString = searchParamsToQuery(params).toString();
  const userId = await requireUserId();
  const [user, accountRows, closedTrades, setups, mistakeTags, emotionTags] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { defaultAccountId: true, defaultRisk: true, riskUnit: true } }),
    prisma.tradingAccount.findMany({ where: { userId, isArchived: false }, select: { id: true, name: true, currency: true, startingBalance: true }, orderBy: { createdAt: "asc" } }),
    prisma.trade.findMany({ where: { account: { is: { userId, isArchived: false } }, exitAt: { not: null } }, select: { accountId: true, netPnl: true } }),
    prisma.playbookSetup.findMany({ where: { userId, isActive: true }, select: { id: true, name: true, entryCriteria: { select: { id: true, label: true, position: true }, orderBy: { position: "asc" } } }, orderBy: { name: "asc" } }),
    prisma.tag.findMany({ where: { userId, type: "Mistake" }, select: { id: true, name: true }, orderBy: { position: "asc" } }),
    prisma.tag.findMany({ where: { userId, type: "Emotion" }, select: { id: true, name: true }, orderBy: { position: "asc" } }),
  ]);
  const realizedPnl = new Map<string, number>();
  for (const trade of closedTrades) if (trade.netPnl !== null) realizedPnl.set(trade.accountId, (realizedPnl.get(trade.accountId) ?? 0) + trade.netPnl);
  const accounts = accountRows.map((account) => ({ ...account, riskBalance: account.startingBalance + (realizedPnl.get(account.id) ?? 0) }));
  const queryAccount = params.account;
  const selectedAccountId = Array.isArray(queryAccount) ? queryAccount[0] : queryAccount;
  const querySetup = params.setupId;
  const selectedSetupId = Array.isArray(querySetup) ? querySetup[0] : querySetup;
  const initialSetupId = setups.find((setup) => setup.id === selectedSetupId)?.id;
  const initialAccountId = accounts.find((account) => account.id === selectedAccountId)?.id
    ?? accounts.find((account) => account.id === user?.defaultAccountId)?.id
    ?? accounts[0]?.id
    ?? "";

  return <div className="app-page trade-editor-page">
    <div className="app-page-heading"><div><p className="eyebrow">TRADE LOG</p><h1>New trade</h1><p>Capture the plan, execution, and outcome in one record.</p></div><Link className="button button-secondary" href={`/app/trades${queryString ? `?${queryString}` : ""}`}><ArrowLeft size={14} /> Back to trades</Link></div>
    {accounts.length ? <TradeForm accounts={accounts} setups={setups} mistakeTags={mistakeTags} emotionTags={emotionTags} initialAccountId={initialAccountId} initialSetupId={initialSetupId} initialEntryAt={new Date().toISOString()} defaultRisk={user?.defaultRisk ?? 100} riskUnit={user?.riskUnit === "PERCENT" ? "PERCENT" : "USD"} queryString={queryString} /> : <section className="app-coming-card"><span className="coming-icon"><Construction size={20} /></span><h2>Create a trading account first.</h2><p>Your trade needs an account to keep its records and balance together.</p><div><Link className="button button-primary" href="/app/accounts"><Plus size={14} /> Go to accounts</Link></div></section>}
  </div>;
}
