import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, CheckCircle2, Circle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/dal";
import { getTradeDateBounds, type TradeSearchParams, searchParamsToQuery } from "@/lib/trades/query";
import { getAnalyticsPageData } from "@/lib/analytics/data";
import { calculateTradeMetrics } from "@/lib/calculations";
import { SetupEquityChart } from "@/components/app/setup-equity-chart";

function money(value: number, currency: string | null) {
  return currency ? new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value) : "—";
}

export default async function SetupDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<TradeSearchParams> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const userId = await requireUserId();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
  const setup = await prisma.playbookSetup.findFirst({
    where: { id, userId },
    include: { entryCriteria: { orderBy: { position: "asc" }, select: { id: true, label: true, position: true } } },
  });
  if (!setup || !user) notFound();
  const accountParam = Array.isArray(query.account) ? query.account[0] : query.account;
  const accountFilter = accountParam ?? "all";
  const bounds = getTradeDateBounds(query, user.timezone);
  const where = {
    setupId: setup.id,
    account: { is: { userId, isArchived: false } },
    ...(accountFilter !== "all" ? { accountId: accountFilter } : {}),
    ...(bounds ? { OR: [{ exitAt: bounds }, { exitAt: null, entryAt: bounds }] } : {}),
  };
  const [rows, data, accounts] = await Promise.all([
    prisma.trade.findMany({ where, include: { account: { select: { name: true, currency: true } } }, orderBy: [{ exitAt: "asc" }, { entryAt: "asc" }] }),
    getAnalyticsPageData(query),
    prisma.tradingAccount.findMany({ where: { userId, isArchived: false, ...(accountFilter !== "all" ? { id: accountFilter } : {}) }, select: { startingBalance: true, currency: true } }),
  ]);
  const summary = data.breakdowns.setup.find((row) => row.name === setup.name);
  const currency = data.currency;
  const startingBalance = accounts.reduce((sum, account) => sum + account.startingBalance, 0);
  const curve = rows.filter((trade) => trade.exitAt !== null).reduce<{ balance: number; points: { date: string; equity: number }[] }>((state, trade) => {
    const balance = state.balance + (calculateTradeMetrics(trade).netPnl ?? 0);
    return {
      balance,
      points: [...state.points, { date: (trade.exitAt ?? trade.entryAt).toISOString().slice(0, 10), equity: balance }],
    };
  }, { balance: startingBalance, points: [] }).points;
  const queryString = searchParamsToQuery(query).toString();

  return <div className="app-page setup-detail-page">
    <div className="app-page-heading"><div><p className="eyebrow">PLAYBOOK / {setup.isActive ? "ACTIVE SETUP" : "INACTIVE SETUP"}</p><h1>{setup.name}</h1><p>{setup.description || "Review this setup's rules and linked trade outcomes."}</p></div><Link className="button button-secondary" href={"/app/playbook" + (queryString ? "?" + queryString : "")}><ArrowLeft size={14} /> Back to playbook</Link></div>
    <section className="journal-panel setup-rules-panel"><div className="journal-panel-heading"><div><p className="eyebrow">ENTRY CRITERIA</p><h2>Rules for this setup</h2></div><Link className="text-link" href={"/app/trades/new?setupId=" + encodeURIComponent(setup.id) + (queryString ? "&" + queryString : "")}>Start a trade <ArrowUpRight size={14} /></Link></div>
      {setup.entryCriteria.length ? <ol className="setup-detail-rules">{setup.entryCriteria.map((criterion) => <li key={criterion.id}><span>{String(criterion.position + 1).padStart(2, "0")}</span><b>{criterion.label}</b></li>)}</ol> : <p className="journal-empty-copy">No entry criteria are recorded for this setup.</p>}
    </section>
    <section className="setup-detail-metrics">
      <article className="journal-metric-card"><span>Trades</span><strong className="mono">{summary?.trades ?? 0}</strong><small>Closed in selected range</small></article>
      <article className="journal-metric-card"><span>Win rate</span><strong className="mono">{summary?.trades ? summary.winRate.toFixed(1) + "%" : "—"}</strong><small>Winning closed trades</small></article>
      <article className="journal-metric-card"><span>Average R</span><strong className="mono">{summary?.avgR == null ? "—" : (summary.avgR > 0 ? "+" : "") + summary.avgR.toFixed(2) + "R"}</strong><small>Risk adjusted outcome</small></article>
      <article className="journal-metric-card"><span>Net P&amp;L</span><strong className="mono">{money(summary?.netPnl ?? 0, currency)}</strong><small>After recorded fees</small></article>
    </section>
    <section className="journal-panel"><div className="journal-panel-heading"><div><p className="eyebrow">SETUP PERFORMANCE</p><h2>Equity curve</h2></div></div><SetupEquityChart points={curve} currency={currency} /></section>
    <section className="journal-panel setup-trades-panel"><div className="journal-panel-heading"><div><p className="eyebrow">LINKED JOURNAL</p><h2>Trades using this setup</h2></div><span>{rows.length} records</span></div>
      {rows.length ? <div className="analytics-table-scroll"><table className="analytics-data-table"><thead><tr><th>Date</th><th>Account</th><th>Symbol</th><th>Result</th><th>R</th><th>Plan</th></tr></thead><tbody>{rows.map((trade) => {
        const metrics = calculateTradeMetrics(trade);
        return <tr key={trade.id}><td><Link className="text-link" href={"/app/trades/" + encodeURIComponent(trade.id) + (queryString ? "?" + queryString : "")}>{new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(trade.entryAt)}</Link></td><td>{trade.account.name}</td><td>{trade.symbol} · {trade.direction}</td><td className={(metrics.netPnl ?? 0) > 0 ? "is-profit" : (metrics.netPnl ?? 0) < 0 ? "is-loss" : ""}>{money(metrics.netPnl ?? 0, trade.account.currency)}</td><td>{metrics.rMultiple === null ? "—" : metrics.rMultiple.toFixed(2) + "R"}</td><td>{trade.planFollowed === true ? <CheckCircle2 size={13} /> : trade.planFollowed === false ? <Circle size={13} /> : "—"}</td></tr>;
      })}</tbody></table></div> : <div className="journal-empty-state compact"><p>No trades use this setup in the selected account and date range.</p></div>}
    </section>
  </div>;
}
