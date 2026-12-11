"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, BarChart3, CalendarDays, CircleHelp, DollarSign, Gauge, ListChecks, Plus, Scale, TrendingUp, Trophy } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { getAnalyticsPageData } from "@/lib/analytics/data";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";

type DashboardData = Awaited<ReturnType<typeof getAnalyticsPageData>>;

function money(value: number | null, currency: string | null, digits = 0) {
  if (value === null || !Number.isFinite(value)) return "—";
  const formatted = new Intl.NumberFormat("en-US", {
    ...(currency ? { style: "currency" as const, currency } : { maximumFractionDigits: digits }),
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
  return currency || value === 0 ? formatted : formatted + " units";
}

function signedMoney(value: number, currency: string | null) {
  return (value > 0 ? "+" : "") + money(value, currency);
}

function progressTone(value: number | null) {
  if (value === null) return "neutral";
  if (value >= 90) return "critical";
  if (value >= 70) return "warning";
  return "safe";
}

function MetricCard({ label, value, caption, tone }: { label: string; value: string; caption: string; tone?: string }) {
  const icons: Record<string, ReactNode> = {
    "Net P&L": <DollarSign size={14} />,
    "Win rate": <Trophy size={14} />,
    "Profit factor": <Scale size={14} />,
    Expectancy: <TrendingUp size={14} />,
    "Avg win / loss": <ArrowUpRight size={14} />,
    "Plan compliance": <Gauge size={14} />,
  };
  return <StatCard label={label} value={value} caption={caption} className={tone} icon={icons[label]} />;
}

function RiskCard({ label, amount, limit, progress, currency, note }: { label: string; amount: number; limit: number; progress: number | null; currency: string | null; note: string }) {
  const width = progress === null ? 0 : Math.max(0, Math.min(100, progress));
  const tone = progressTone(progress);
  return <article className={"risk-progress-card " + tone}>
    <div><span>{label}</span><b>{progress === null ? "—" : Math.round(progress) + "%"}</b></div>
    <div className="risk-progress-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress === null ? 0 : Math.min(100, Math.round(progress))}><i style={{ width: width + "%" }} /></div>
    <p>{money(amount, currency)} <span>of</span> {limit > 0 ? money(limit, currency) : "not set"}</p><small>{note}</small>
  </article>;
}

function EquityChart({ data, currency }: { data: DashboardData["equity"]; currency: string | null }) {
  const points = data.points.map((point) => ({
    ...point,
    label: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(point.date)),
  }));
  if (!points.length) return <div className="journal-chart-empty"><TrendingUp size={19} /><p>Closed trades in this date range will build your equity curve.</p></div>;
  return <div className="journal-equity-chart">
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={points} margin={{ top: 12, right: 8, left: 4, bottom: 0 }}>
        <defs><linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity={0.3} /><stop offset="100%" stopColor="var(--accent)" stopOpacity={0.015} /></linearGradient></defs>
        <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
        {data.maxDrawdownStart && data.maxDrawdownEnd ? <ReferenceArea x1={new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(data.maxDrawdownStart))} x2={new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(data.maxDrawdownEnd))} fill="var(--loss)" fillOpacity={0.08} /> : null}
        <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} tick={{ fill: "var(--muted)", fontSize: 10 }} />
        <YAxis tickLine={false} axisLine={false} width={64} tick={{ fill: "var(--muted)", fontSize: 10 }} tickFormatter={(value: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)} />
        <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border-strong)", borderRadius: 10, color: "var(--text)", fontSize: 11 }} formatter={(value) => [money(Number(value), currency), "Equity"]} labelStyle={{ color: "var(--muted)" }} />
        <Area type="monotone" dataKey="equity" stroke="var(--accent-strong)" strokeWidth={2.5} fill="url(#equityFill)" activeDot={{ r: 4, fill: "var(--accent-strong)" }} />
      </AreaChart>
    </ResponsiveContainer>
  </div>;
}

function MiniCalendar({ data, queryString, mixedCurrencies }: { data: DashboardData["miniCalendar"]; queryString: string; mixedCurrencies: boolean }) {
  return <section className="journal-panel dashboard-mini-calendar">
    <div className="journal-panel-heading"><div><p className="eyebrow">MONTH AT A GLANCE</p><h2>{data.label}</h2></div><Link href={"/app/calendar" + (queryString ? "?" + queryString : "")} aria-label="Open full calendar"><CalendarDays size={16} /></Link></div>
    <div className="mini-calendar-grid mini-calendar-weekdays">{["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <span key={day + index}>{day}</span>)}</div>
    <div className="mini-calendar-grid">{data.days.map((day) => <span key={day.key} className={"mini-calendar-day" + (!day.inMonth ? " outside" : "") + (day.pnl > 0 ? " profit" : day.pnl < 0 ? " loss" : "")} title={day.trades ? day.trades + " closed trade(s)" : undefined}>{day.inMonth ? day.day : ""}{day.trades > 0 && !mixedCurrencies ? <i /> : null}</span>)}</div>
    <p className="journal-panel-footnote">{mixedCurrencies ? "Daily P&L is hidden while mixed currencies are selected." : "Each marker represents a day with a closed trade."}</p>
  </section>;
}

export function DashboardContent({ data, queryString }: { data: DashboardData; queryString: string }) {
  const summary = data.summary;
  const currency = data.currency;
  const moneyDisabled = data.mixedCurrencies;
  const recentLink = (id: string) => "/app/trades/" + encodeURIComponent(id) + (queryString ? "?" + queryString : "");
  return <div className="app-page journal-dashboard">
    <PageHeader className="journal-dashboard-heading" eyebrow={`YOUR JOURNAL / ${data.selectedAccountName.toUpperCase()}`} title="Dashboard" description="Review closed-trade performance, execution, and account risk." actions={<Link className="button button-primary app-page-cta" href={"/app/trades/new" + (queryString ? "?" + queryString : "")}><Plus size={15} /> Log a trade</Link>} />

    <section className="journal-metrics-grid ui-staggered" aria-label="Trading performance">
      <MetricCard label="Net P&L" value={moneyDisabled ? "Select one account" : signedMoney(summary.netPnl, currency)} caption={summary.closedTradeCount + " closed trades in range"} tone={summary.netPnl > 0 ? "is-profit" : summary.netPnl < 0 ? "is-loss" : ""} />
      <MetricCard label="Win rate" value={summary.closedTradeCount ? summary.winRate.toFixed(1) + "%" : "—"} caption={summary.closedTradeCount + " closed trades"} />
      <MetricCard label="Profit factor" value={summary.profitFactor === Infinity ? "∞" : summary.profitFactor.toFixed(2)} caption="Net gains ÷ net losses" />
      <MetricCard label="Expectancy" value={summary.expectancyR === null ? "—" : (summary.expectancyR > 0 ? "+" : "") + summary.expectancyR.toFixed(2) + "R"} caption="Average result per closed trade" tone={summary.expectancyR !== null && summary.expectancyR > 0 ? "is-profit" : summary.expectancyR !== null && summary.expectancyR < 0 ? "is-loss" : ""} />
      <MetricCard label="Avg win / loss" value={moneyDisabled ? "Select one account" : money(summary.averageWin, currency) + " / " + money(summary.averageLoss, currency)} caption="Average positive and negative result" />
      <MetricCard label="Plan compliance" value={summary.planCompliance === null ? "—" : summary.planCompliance.toFixed(0) + "%"} caption={summary.planCompliance === null ? "No plan results recorded yet" : "Among trades with a recorded plan result"} />
    </section>

    <div className="dashboard-main-grid">
      <section className="journal-panel dashboard-equity-panel">
        <div className="journal-panel-heading"><div><p className="eyebrow">PERFORMANCE</p><h2>Cumulative equity</h2></div><span className={"journal-range-pill" + (summary.netPnl > 0 ? " is-profit" : summary.netPnl < 0 ? " is-loss" : "")}>{moneyDisabled ? "Mixed currencies" : signedMoney(summary.netPnl, currency)}</span></div>
        {moneyDisabled ? <div className="journal-chart-empty"><CircleHelp size={18} /><p>Select an account to see a currency-based equity curve.</p></div> : <EquityChart data={data.equity} currency={currency} />}
        {data.equity.maxDrawdown > 0 ? <p className="journal-panel-footnote"><span className="drawdown-swatch" /> Maximum drawdown in this range: {money(data.equity.maxDrawdown, currency)}</p> : null}
      </section>

      <MiniCalendar data={data.miniCalendar} queryString={queryString} mixedCurrencies={moneyDisabled} />

      <section className="journal-panel dashboard-risk-panel">
        <div className="journal-panel-heading"><div><p className="eyebrow">LIVE ACCOUNT STATUS</p><h2>Risk guardrails</h2></div><span className="live-indicator">Current</span></div>
        {moneyDisabled ? <div className="journal-chart-empty compact"><CircleHelp size={17} /><p>Select one account to view its risk limits.</p></div> : <div className="risk-progress-grid">
          <RiskCard label="Daily drawdown used" amount={data.risk.dailyUsed} limit={data.risk.dailyLimit} progress={data.risk.dailyProgress} currency={currency} note="Closed P&L today against the account limit" />
          <RiskCard label="Max drawdown used" amount={data.risk.maxDrawdown} limit={data.risk.maxDrawdownLimit} progress={data.risk.maxDrawdownProgress} currency={currency} note="Largest peak-to-trough loss across account history" />
          <RiskCard label="Monthly target" amount={data.risk.monthPnl} limit={data.risk.monthlyTarget} progress={data.risk.monthlyTargetProgress} currency={currency} note="Current month closed P&L against target" />
        </div>}
      </section>

      <section className="journal-panel dashboard-insights-panel">
        <div className="journal-panel-heading"><div><p className="eyebrow">PATTERNS IN YOUR JOURNAL</p><h2>Review insights</h2></div><BarChart3 size={17} /></div>
        <div className="insight-list">
          {data.insights.bestSession ? <article><span className="insight-icon positive"><ArrowUpRight size={15} /></span><p>Your strongest session by average R is <b>{data.insights.bestSession.name}</b> at <strong>{data.insights.bestSession.avgR === null ? "—" : (data.insights.bestSession.avgR > 0 ? "+" : "") + data.insights.bestSession.avgR.toFixed(2) + "R"}</strong> across {data.insights.bestSession.trades} trades.</p></article> : null}
          {data.insights.costliestMistake && !moneyDisabled ? <article><span className="insight-icon negative"><ArrowDownRight size={15} /></span><p><b>{data.insights.costliestMistake.name}</b> is linked to {money(data.insights.costliestMistake.cost, currency)} in losses this month across {data.insights.costliestMistake.count} trades.</p></article> : null}
          {!data.insights.bestSession && !data.insights.costliestMistake ? <p className="journal-empty-copy">Log and review more trades to unlock patterns from your own results.</p> : null}
          {data.mixedCurrencies && data.insights.costliestMistake ? <p className="journal-empty-copy">Choose one account to compare mistake costs in its currency.</p> : null}
        </div>
        <Link className="journal-panel-link" href={"/app/analytics" + (queryString ? "?" + queryString : "")}>Explore analytics <ArrowUpRight size={14} /></Link>
      </section>

      <section className="journal-panel dashboard-recent-panel">
        <div className="journal-panel-heading"><div><p className="eyebrow">LATEST ACTIVITY</p><h2>Recent trades</h2></div><Link href={"/app/trades" + (queryString ? "?" + queryString : "")}>View all</Link></div>
        {data.recentTrades.length ? <div className="recent-trades-list">{data.recentTrades.map((trade) => <Link className="recent-trade-row" href={recentLink(trade.id)} key={trade.id}>
          <span className={"direction-mark " + (trade.direction === "Long" ? "long" : "short")}>{trade.direction === "Long" ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}</span>
          <span className="recent-trade-symbol"><b>{trade.symbol}</b><small>{trade.session} · {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(trade.entryAt))}</small></span>
          <span className={"recent-trade-result" + (trade.netPnl !== null && trade.netPnl > 0 ? " is-profit" : trade.netPnl !== null && trade.netPnl < 0 ? " is-loss" : "")}>{moneyDisabled ? "—" : money(trade.netPnl, currency)}<small>{trade.rMultiple === null ? "Open" : (trade.rMultiple > 0 ? "+" : "") + trade.rMultiple.toFixed(2) + "R"}</small></span>
        </Link>)}</div> : <div className="journal-empty-state compact"><ListChecks size={19} /><p>No trades match this account and date range.</p><Link href={"/app/trades/new" + (queryString ? "?" + queryString : "")}>Log your first trade <ArrowUpRight size={13} /></Link></div>}
      </section>
    </div>
  </div>;
}
