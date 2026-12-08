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
  const [user, accounts, setups, mistakeTags, emotionTags] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { defaultAccountId: true } }),
    prisma.tradingAccount.findMany({ where: { userId, isArchived: false }, select: { id: true, name: true, currency: true }, orderBy: { createdAt: "asc" } }),
    prisma.playbookSetup.findMany({ where: { userId, isActive: true }, select: { id: true, name: true, entryCriteria: { select: { id: true, label: true, position: true }, orderBy: { position: "asc" } } }, orderBy: { name: "asc" } }),
    prisma.tag.findMany({ where: { userId, type: "Mistake" }, select: { id: true, name: true }, orderBy: { position: "asc" } }),
    prisma.tag.findMany({ where: { userId, type: "Emotion" }, select: { id: true, name: true }, orderBy: { position: "asc" } }),
  ]);
  const queryAccount = params.account;
  const selectedAccountId = Array.isArray(queryAccount) ? queryAccount[0] : queryAccount;
  const initialAccountId = accounts.find((account) => account.id === selectedAccountId)?.id
    ?? accounts.find((account) => account.id === user?.defaultAccountId)?.id
    ?? accounts[0]?.id
    ?? "";

  return <div className="app-page trade-editor-page">
    <div className="app-page-heading"><div><p className="eyebrow">TRADE LOG</p><h1>New trade</h1><p>Capture the plan, execution, and outcome in one record.</p></div><Link className="button button-secondary" href={`/app/trades${queryString ? `?${queryString}` : ""}`}><ArrowLeft size={14} /> Back to trades</Link></div>
    {accounts.length ? <TradeForm accounts={accounts} setups={setups} mistakeTags={mistakeTags} emotionTags={emotionTags} initialAccountId={initialAccountId} initialEntryAt={new Date().toISOString()} queryString={queryString} /> : <section className="app-coming-card"><span className="coming-icon"><Construction size={20} /></span><h2>Create a trading account first.</h2><p>Your trade needs an account to keep its records and balance together.</p><div><Link className="button button-primary" href="/app/accounts"><Plus size={14} /> Go to accounts</Link></div></section>}
  </div>;
}
