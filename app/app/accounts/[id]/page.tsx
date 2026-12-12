import Link from "next/link";
import { ArrowDownRight, ArrowLeft, ArrowUpRight, Plus, ShieldCheck } from "lucide-react";
import { getAccountDetailData } from "@/lib/accounts/data";
import { type TradeSearchParams, searchParamsToQuery } from "@/lib/trades/query";
import { SetupEquityChart } from "@/components/app/setup-equity-chart";

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
}

function percent(value: number | null) { return value === null ? "—" : value.toFixed(1) + "%"; }

export default async function AccountDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<TradeSearchParams> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const data = await getAccountDetailData(id, query);
  const account = data.account;
  const queryString = searchParamsToQuery(query).toString();
  const newTrade = new URLSearchParams(queryString);
  newTrade.set("account", account.id);

  return <div className="app-page account-detail-page">
    <div className="app-page-heading"><div><p className="eyebrow">ACCOUNTS / {account.type.toUpperCase()}{account.isArchived ? " / ARCHIVED" : ""}</p><h1>{account.name}</h1><p>{account.broker ? account.broker + " · " : ""}{account.currency} account rules and journal performance.</p></div><div className="account-detail-heading-actions"><Link className="button button-secondary" href={"/app/accounts" + (queryString ? "?" + queryString : "")}><ArrowLeft size={14} /> Accounts</Link><Link className="button button-primary" href={"/app/trades/new?" + newTrade.toString()}><Plus size={14} /> Log a trade</Link></div></div>
    {account.isArchived ? <p className="analytics-currency-note">This account is archived. Its records remain available, but it is hidden from the account switcher.</p> : null}
    <section className="account-detail-summary">
      <article className="journal-metric-card"><span>Current balance</span><strong className="mono">{money(data.stats.currentBalance, account.currency)}</strong><small>Starting at {money(account.startingBalance, account.currency)}</small></article>
      <article className="journal-metric-card"><span>Selected range P&amp;L</span><strong className={"mono " + (data.summary.netPnl > 0 ? "is-profit" : data.summary.netPnl < 0 ? "is-loss" : "")}>{money(data.summary.netPnl, account.currency)}</strong><small>{data.summary.closedTradeCount} closed trades</small></article>
      <article className="journal-metric-card"><span>Today’s drawdown</span><strong className="mono">{money(data.stats.dailyUsed, account.currency)}</strong><small>Of {money(account.dailyDrawdownLimit, account.currency)} daily limit · {percent(data.stats.dailyProgress)}</small></article>
      <article className="journal-metric-card"><span>Monthly target</span><strong className={"mono " + (data.stats.monthlyPnl >= 0 ? "is-profit" : "is-loss")}>{money(data.stats.monthlyPnl, account.currency)}</strong><small>Of {money(account.monthlyProfitTarget, account.currency)} · {percent(data.stats.monthlyTargetProgress)}</small></article>
    </section>
    <div className="account-detail-two-col">
      <section className="journal-panel"><div className="journal-panel-heading"><div><p className="eyebrow">BALANCE HISTORY</p><h2>Equity curve</h2></div><span>{account.currency}</span></div><SetupEquityChart points={data.equity.points} currency={account.currency} /></section>
      <section className="journal-panel account-rule-status-panel"><div className="journal-panel-heading"><div><p className="eyebrow">ACCOUNT GUARDRAILS</p><h2>Rule status</h2></div><ShieldCheck size={17} /></div>
        <div className="account-rule-status"><div><span>Daily limit used</span><b>{money(data.stats.dailyUsed, account.currency)} of {money(account.dailyDrawdownLimit, account.currency)}</b></div><div className="account-rule-track"><i className={data.stats.dailyProgress !== null && data.stats.dailyProgress >= 90 ? "critical" : data.stats.dailyProgress !== null && data.stats.dailyProgress >= 70 ? "warning" : ""} style={{ width: Math.max(0, Math.min(100, data.stats.dailyProgress ?? 0)) + "%" }} /></div></div>
        <div className="account-rule-status"><div><span>Maximum drawdown</span><b>{money(data.stats.maxDrawdown, account.currency)} of {money(account.maxDrawdownLimit, account.currency)}</b></div><div className="account-rule-track"><i className={data.stats.maxDrawdownProgress !== null && data.stats.maxDrawdownProgress >= 90 ? "critical" : data.stats.maxDrawdownProgress !== null && data.stats.maxDrawdownProgress >= 70 ? "warning" : ""} style={{ width: Math.max(0, Math.min(100, data.stats.maxDrawdownProgress ?? 0)) + "%" }} /></div></div>
        <div className="account-rule-status"><div><span>Monthly target</span><b>{money(data.stats.monthlyPnl, account.currency)} of {money(account.monthlyProfitTarget, account.currency)}</b></div><div className="account-rule-track"><i style={{ width: Math.max(0, Math.min(100, data.stats.monthlyTargetProgress ?? 0)) + "%" }} /></div></div>
      </section>
    </div>
    <div className="account-detail-two-col account-detail-lower">
      <section className="journal-panel"><div className="journal-panel-heading"><div><p className="eyebrow">MONTHLY PERFORMANCE</p><h2>Closed P&amp;L by month</h2></div></div>
        {data.monthlyRows.length ? <div className="analytics-table-scroll"><table className="analytics-data-table"><thead><tr><th>Month</th><th>Trades</th><th>Net P&amp;L</th></tr></thead><tbody>{data.monthlyRows.map((row) => <tr key={row.month}><th scope="row">{new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(row.month + "-01T00:00:00Z"))}</th><td>{row.trades}</td><td className={row.pnl > 0 ? "is-profit" : row.pnl < 0 ? "is-loss" : ""}>{money(row.pnl, account.currency)}</td></tr>)}</tbody></table></div> : <p className="journal-empty-copy">No closed trades in this date range.</p>}
      </section>
      <section className="journal-panel"><div className="journal-panel-heading"><div><p className="eyebrow">TRADE HISTORY</p><h2>Recent trades</h2></div><span>{data.trades.length} shown</span></div>
        {data.trades.length ? <div className="account-trade-list">{data.trades.slice(0, 12).map((trade) => <Link key={trade.id} href={"/app/trades/" + encodeURIComponent(trade.id) + (queryString ? "?" + queryString : "")}><span className={"direction-mark " + (trade.direction === "Long" ? "long" : "short")}>{trade.direction === "Long" ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}</span><span><b>{trade.symbol}</b><small>{new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(trade.entryAt))} · {trade.session}</small></span><strong className={(trade.netPnl ?? 0) > 0 ? "is-profit" : (trade.netPnl ?? 0) < 0 ? "is-loss" : ""}>{money(trade.netPnl ?? 0, account.currency)}</strong></Link>)}</div> : <div className="journal-empty-state compact"><p>No trades recorded for this account in the selected range.</p></div>}
      </section>
    </div>
  </div>;
}
