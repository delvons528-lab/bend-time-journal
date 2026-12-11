"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, BarChart3, CalendarDays, CircleHelp, DollarSign, Gauge, ListChecks, Plus, Scale, TrendingUp, Trophy } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { getAnalyticsPageData } from "@/lib/analytics/data";
import { CountUp } from "@/components/ui/count-up";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatCard } from "@/components/ui/stat-card";

type DashboardData = Awaited<ReturnType<typeof getAnalyticsPageData>>;
type ChartMode = "equity" | "r";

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

function formatDate(date: Date, timezone: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: timezone }).format(date);
}

function progressTone(value: number | null) {
  if (value === null) return "neutral";
  if (value >= 90) return "critical";
  if (value >= 70) return "warning";
  return "safe";
}

function MetricCard({ label, value, caption, tone, delta, sparkline, className = "" }: {
  label: string;
  value: ReactNode;
  caption: string;
  tone?: string;
  delta?: ReactNode;
  sparkline?: readonly number[];
  className?: string;
}) {
  const icons: Record<string, ReactNode> = {
    "Net P&L": <DollarSign size={14} />,
    "Win rate": <Trophy size={14} />,
    "Profit factor": <Scale size={14} />,
    Expectancy: <TrendingUp size={14} />,
    "Avg win / loss": <ArrowUpRight size={14} />,
    "Plan compliance": <Gauge size={14} />,
  };
  return <StatCard label={label} value={value} caption={caption} className={`${tone ?? ""} ${className}`.trim()} icon={icons[label]} delta={delta} sparkline={sparkline} />;
}

function Delta({ current, previous, format, higherIsBetter = true }: {
  current: number;
  previous: number;
  format: (difference: number) => string;
  higherIsBetter?: boolean;
}) {
  if (current === previous) return <span className="dashboard-delta neutral" title="Compared with the previous period">—</span>;
  const difference = current - previous;
  const improved = (difference > 0) === higherIsBetter;
  return <span className={`dashboard-delta ${improved ? "positive" : "negative"}`} title="Compared with the previous period">
    {difference > 0 ? <ArrowUpRight size={12} aria-hidden="true" /> : <ArrowDownRight size={12} aria-hidden="true" />}
    {format(difference)}
  </span>;
}

function signedDifference(value: number, currency: string | null) {
  return (value > 0 ? "+" : value < 0 ? "−" : "") + money(Math.abs(value), currency);
}

function ratioDifference(value: number) {
  return (value > 0 ? "+" : "−") + (Number.isFinite(value) ? Math.abs(value).toFixed(2) : "∞");
}

function buildSparklines(trades: DashboardData["calendar"]["trades"]) {
  const byDate = new Map<string, typeof trades>();
  for (const trade of trades) byDate.set(trade.date, [...(byDate.get(trade.date) ?? []), trade]);
  const dates = [...byDate.keys()].sort();
  let pnl = 0;
  let wins = 0;
  let tradeCount = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let rTotal = 0;
  let rCount = 0;
  let planTotal = 0;
  let planCount = 0;
  let hasComparableProfitFactor = true;
  const series = { pnl: [] as number[], winRate: [] as number[], profitFactor: [] as number[], expectancy: [] as number[], plan: [] as number[] };

  for (const date of dates) {
    for (const trade of byDate.get(date) ?? []) {
      const result = trade.netPnl ?? 0;
      pnl += result;
      wins += result > 0 ? 1 : 0;
      tradeCount += 1;
      const gross = trade.grossPnl ?? result;
      if (gross > 0) grossProfit += gross;
      if (gross < 0) grossLoss += Math.abs(gross);
      if (trade.rMultiple !== null) { rTotal += trade.rMultiple; rCount += 1; }
      if (trade.planFollowed !== null) { planTotal += trade.planFollowed ? 1 : 0; planCount += 1; }
    }
    series.pnl.push(pnl);
    series.winRate.push(wins / tradeCount * 100);
    if (grossLoss === 0) hasComparableProfitFactor = false;
    else series.profitFactor.push(grossProfit / grossLoss);
    if (rCount) series.expectancy.push(rTotal / rCount);
    if (planCount) series.plan.push(planTotal / planCount * 100);
  }
  if (!hasComparableProfitFactor) series.profitFactor = [];
  return series;
}

function buildRSeries(trades: DashboardData["calendar"]["trades"]) {
  let cumulativeR = 0;
  return [...trades]
    .filter((trade) => trade.rMultiple !== null)
    .sort((a, b) => a.closedAt.localeCompare(b.closedAt))
    .map((trade) => {
      cumulativeR += trade.rMultiple ?? 0;
      return { date: trade.closedAt, cumulativeR };
    });
}

function EquityChart({ data, trades, currency, mixedCurrencies, timezone }: {
  data: DashboardData["equity"];
  trades: DashboardData["calendar"]["trades"];
  currency: string | null;
  mixedCurrencies: boolean;
  timezone: string;
}) {
  const [mode, setMode] = useState<ChartMode>("equity");
  const rPoints = useMemo(() => buildRSeries(trades), [trades]);
  const chartPoints = useMemo(() => mode === "equity"
    ? data.points.map((point) => ({ ...point, value: point.equity, label: formatDate(new Date(point.date), timezone) }))
    : rPoints.map((point) => ({ ...point, value: point.cumulativeR, label: formatDate(new Date(point.date), timezone) })), [data.points, mode, rPoints, timezone]);
  const hasData = mode === "equity" ? chartPoints.length > 0 : rPoints.length > 0;
  const latestValue = chartPoints.at(-1)?.value;
  const latestChange = mode === "equity" ? data.points.reduce((sum, point) => sum + point.netPnl, 0) : latestValue ?? 0;
  const toneValue = mode === "r" || !mixedCurrencies ? latestChange : 0;

  return <>
    <div className="dashboard-chart-toolbar">
      <span className={`journal-range-pill${toneValue > 0 ? " is-profit" : toneValue < 0 ? " is-loss" : ""}`}>
        {mode === "r" ? `${latestChange > 0 ? "+" : ""}${latestChange.toFixed(2)}R` : mixedCurrencies ? "Mixed currencies" : signedMoney(latestChange, currency)}
      </span>
      <SegmentedControl
        label="Equity chart units"
        className="dashboard-chart-toggle"
        value={mode}
        onChange={setMode}
        options={[{ value: "equity", label: "$" , disabled: mixedCurrencies }, { value: "r", label: "R" }]}
      />
    </div>
    {mode === "equity" && mixedCurrencies ? <div className="journal-chart-empty"><CircleHelp size={18} /><p>Select one account to see a currency-based equity curve, or switch to R.</p></div> : !hasData ? <div className="journal-chart-empty"><TrendingUp size={19} /><p>Closed trades in this date range will build your {mode === "r" ? "R curve" : "equity curve"}.</p></div> : <div className="journal-equity-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartPoints} margin={{ top: 12, right: 8, left: 4, bottom: 0 }}>
          <defs><linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity={0.3} /><stop offset="100%" stopColor="var(--accent)" stopOpacity={0.015} /></linearGradient></defs>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          {mode === "equity" && data.maxDrawdownStart && data.maxDrawdownEnd ? <ReferenceArea x1={formatDate(new Date(data.maxDrawdownStart), timezone)} x2={formatDate(new Date(data.maxDrawdownEnd), timezone)} fill="var(--loss)" fillOpacity={0.08} /> : null}
          <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} tick={{ fill: "var(--muted)", fontSize: 10 }} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={64}
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            tickFormatter={(value: number) => mode === "r" ? `${Number(value).toFixed(0)}R` : currency ? new Intl.NumberFormat("en-US", { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(value) : new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)}
          />
          <Tooltip
            cursor={{ stroke: "var(--border-strong)", strokeDasharray: "4 4", strokeWidth: 1 }}
            content={({ active, payload, label }) => active && payload?.length ? <div className="dashboard-chart-tooltip">
              <small>{label}</small>
              <strong>{mode === "r" ? `${Number(payload[0].value).toFixed(2)}R` : money(Number(payload[0].value), currency)}</strong>
              <span>{mode === "r" ? "Cumulative R" : "Account equity"}</span>
            </div> : null}
          />
          <Area type="monotone" dataKey="value" stroke="var(--accent-strong)" strokeWidth={2.5} fill="url(#equityFill)" activeDot={{ r: 4, fill: "var(--accent-strong)" }} isAnimationActive animationDuration={620} />
        </AreaChart>
      </ResponsiveContainer>
    </div>}
    {mode === "equity" && data.maxDrawdown > 0 && !mixedCurrencies ? <p className="journal-panel-footnote"><span className="drawdown-swatch" /> Maximum drawdown in this range: {money(data.maxDrawdown, currency)}</p> : null}
  </>;
}

function MiniCalendar({ data, queryString, mixedCurrencies, currency }: { data: DashboardData["miniCalendar"]; queryString: string; mixedCurrencies: boolean; currency: string | null }) {
  const peak = Math.max(0, ...data.days.filter((day) => day.inMonth).map((day) => mixedCurrencies ? day.trades : Math.abs(day.pnl)));
  return <section className="journal-panel dashboard-mini-calendar">
    <div className="journal-panel-heading"><div><p className="eyebrow">MONTH AT A GLANCE</p><h2>{data.label}</h2></div><Link href={"/app/calendar" + (queryString ? "?" + queryString : "")} aria-label="Open full calendar"><CalendarDays size={16} /></Link></div>
    <div className="mini-calendar-grid mini-calendar-weekdays">{["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <span key={day + index}>{day}</span>)}</div>
    <div className="mini-calendar-grid">{data.days.map((day) => {
      const magnitude = mixedCurrencies ? day.trades : Math.abs(day.pnl);
      const intensity = day.trades && peak ? Math.min(4, Math.max(1, Math.ceil(magnitude / peak * 4))) : 0;
      const winRate = day.trades ? Math.round(day.wins / day.trades * 100) : 0;
      const label = day.trades
        ? `${day.key}: ${mixedCurrencies ? `${day.trades} closed trade${day.trades === 1 ? "" : "s"}` : `${money(day.pnl, currency)} net P&L`}, ${day.trades} closed trade${day.trades === 1 ? "" : "s"}, ${winRate}% win rate`
        : `${day.key}: no closed trades`;
      return <span
        key={day.key}
        className={`mini-calendar-day${!day.inMonth ? " outside" : ""}${!mixedCurrencies && day.pnl > 0 ? " profit" : !mixedCurrencies && day.pnl < 0 ? " loss" : mixedCurrencies && day.trades ? " neutral-heat" : ""}${intensity ? ` intensity-${intensity}` : ""}${day.key === data.todayKey ? " is-today" : ""}`}
        title={label}
        aria-label={label}
        tabIndex={day.inMonth && day.trades ? 0 : undefined}
      >
        {day.inMonth ? day.day : ""}
        {day.trades > 0 ? <span className="mini-calendar-tooltip" aria-hidden="true">
          <b>{day.key}</b>
          {!mixedCurrencies ? <strong>{money(day.pnl, currency)}</strong> : null}
          <small>{day.trades} trade{day.trades === 1 ? "" : "s"} · {winRate}% wins</small>
        </span> : null}
      </span>;
    })}</div>
    <p className="journal-panel-footnote">{mixedCurrencies ? "Heat shows trade activity while mixed currencies are selected." : "Cell intensity reflects daily P&L; focus a marked day for its summary."}</p>
  </section>;
}

function RiskCard({ label, amount, limit, progress, currency, note }: { label: string; amount: number; limit: number; progress: number | null; currency: string | null; note: string }) {
  const width = progress === null ? 0 : Math.max(0, Math.min(100, progress));
  const tone = progressTone(progress);
  const status = tone === "critical" ? "Danger" : tone === "warning" ? "Caution" : tone === "safe" ? "Safe" : "Not set";
  return <article className={`risk-progress-card ${tone}`}>
    <div className="risk-progress-heading"><span>{label}</span><b>{status}</b></div>
    <div className="risk-progress-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress === null ? 0 : Math.min(100, Math.round(progress))}>
      <i style={{ width: width + "%" }} />
      <span className="risk-progress-tick tick-50" aria-hidden="true" />
      <span className="risk-progress-tick tick-80" aria-hidden="true" />
    </div>
    <p><strong>{money(amount, currency)}</strong><span> used of </span><strong>{limit > 0 ? money(limit, currency) : "not set"}</strong></p>
    <small>{note}{progress !== null ? ` · ${Math.round(progress)}% used` : ""}</small>
  </article>;
}

function DashboardInsight({ kind, title, headline, supporting }: { kind: "positive" | "negative"; title: string; headline: ReactNode; supporting: ReactNode }) {
  return <article className="dashboard-insight">
    <span className={`insight-icon ${kind}`}>{kind === "positive" ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}</span>
    <div><small>{title}</small><b>{headline}</b><span>{supporting}</span></div>
  </article>;
}

export function DashboardContent({ data, queryString }: { data: DashboardData; queryString: string }) {
  const summary = data.summary;
  const currency = data.currency;
  const moneyDisabled = data.mixedCurrencies;
  const prior = data.previousSummary && data.previousSummary.closedTradeCount > 0 ? data.previousSummary : null;
  const sparks = useMemo(() => buildSparklines(data.calendar.trades), [data.calendar.trades]);
  const firstName = data.userName.trim().split(/\s+/)[0] || "Trader";
  const sessionSummary = summary.closedTradeCount
    ? `${summary.closedTradeCount} closed trade${summary.closedTradeCount === 1 ? "" : "s"} · ${summary.winRate.toFixed(1)}% win rate${moneyDisabled ? "" : ` · ${signedMoney(summary.netPnl, currency)} net`}`
    : "No closed trades in this range yet. Log a trade to start building your performance picture.";
  const recentLink = (id: string) => "/app/trades/" + encodeURIComponent(id) + (queryString ? "?" + queryString : "");
  return <div className="app-page journal-dashboard">
    <PageHeader
      className="journal-dashboard-heading"
      eyebrow={`${data.currentDateLabel} · ${data.selectedAccountName.toUpperCase()}`}
      title={`Good ${data.greeting}, ${firstName}`}
      description={<span className="dashboard-session-summary">{sessionSummary}</span>}
      actions={<Link className="button button-primary app-page-cta" href={"/app/trades/new" + (queryString ? "?" + queryString : "")}><Plus size={15} /> Log a trade</Link>}
    />

    <section className="journal-metrics-grid ui-staggered" aria-label="Trading performance">
      <MetricCard
        label="Net P&L"
        className="metric-card-wide metric-card-hero"
        value={moneyDisabled ? "Select one account" : <CountUp value={summary.netPnl} format={(value) => signedMoney(value, currency)} />}
        caption={`${summary.closedTradeCount} closed trades in range`}
        tone={summary.netPnl > 0 ? "is-profit" : summary.netPnl < 0 ? "is-loss" : ""}
        sparkline={moneyDisabled ? undefined : sparks.pnl}
        delta={prior && !moneyDisabled ? <Delta current={summary.netPnl} previous={prior.netPnl} format={(value) => signedDifference(value, currency)} /> : undefined}
      />
      <MetricCard
        label="Win rate"
        className="metric-card-win-rate"
        value={summary.closedTradeCount ? <CountUp value={summary.winRate} format={(value) => `${value.toFixed(1)}%`} /> : "—"}
        caption={`${summary.closedTradeCount} closed trades`}
        sparkline={sparks.winRate}
        delta={prior ? <Delta current={summary.winRate} previous={prior.winRate} format={(value) => `${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(1)} pp`} /> : undefined}
      />
      <MetricCard
        label="Profit factor"
        className="metric-card-profit-factor"
        value={summary.profitFactor === Infinity ? "∞" : <CountUp value={summary.profitFactor} format={(value) => value.toFixed(2)} />}
        caption="Gross gains ÷ gross losses"
        sparkline={moneyDisabled ? undefined : sparks.profitFactor}
        delta={prior ? <Delta current={summary.profitFactor} previous={prior.profitFactor} format={ratioDifference} /> : undefined}
      />
      <MetricCard
        label="Expectancy"
        className="metric-card-expectancy"
        value={summary.expectancyR === null ? "—" : <CountUp value={summary.expectancyR} format={(value) => `${value > 0 ? "+" : ""}${value.toFixed(2)}R`} />}
        caption="Average result per closed trade"
        tone={summary.expectancyR !== null && summary.expectancyR > 0 ? "is-profit" : summary.expectancyR !== null && summary.expectancyR < 0 ? "is-loss" : ""}
        sparkline={sparks.expectancy}
        delta={prior && prior.expectancyR !== null && summary.expectancyR !== null ? <Delta current={summary.expectancyR} previous={prior.expectancyR} format={(value) => `${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(2)}R`} /> : undefined}
      />
      <MetricCard
        label="Avg win / loss"
        className="metric-card-wide metric-card-average"
        value={moneyDisabled ? "Select one account" : `${money(summary.averageWin, currency)} / ${money(summary.averageLoss, currency)}`}
        caption="Average positive and negative result"
      />
      <MetricCard
        label="Plan compliance"
        className="metric-card-plan"
        value={summary.planCompliance === null ? "—" : <CountUp value={summary.planCompliance} format={(value) => `${value.toFixed(0)}%`} />}
        caption={summary.planCompliance === null ? "No plan results recorded yet" : "Among trades with a recorded plan result"}
        sparkline={sparks.plan}
        delta={prior && prior.planCompliance !== null && summary.planCompliance !== null ? <Delta current={summary.planCompliance} previous={prior.planCompliance} format={(value) => `${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(1)} pp`} /> : undefined}
      />
    </section>

    <div className="dashboard-main-grid">
      <section className="journal-panel dashboard-equity-panel">
        <div className="journal-panel-heading"><div><p className="eyebrow">PERFORMANCE</p><h2>Equity curve</h2></div><span className="dashboard-chart-period">{prior ? "vs previous period" : "Selected range"}</span></div>
        <EquityChart data={data.equity} trades={data.calendar.trades} currency={currency} mixedCurrencies={moneyDisabled} timezone={data.timezone} />
      </section>

      <MiniCalendar data={data.miniCalendar} queryString={queryString} mixedCurrencies={moneyDisabled} currency={currency} />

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
          {data.insights.bestSession ? <DashboardInsight kind="positive" title="Top session" headline={data.insights.bestSession.name} supporting={<>{data.insights.bestSession.avgR === null ? "—" : `${data.insights.bestSession.avgR > 0 ? "+" : ""}${data.insights.bestSession.avgR.toFixed(2)}R`} average · {data.insights.bestSession.trades} trades</>} /> : null}
          {data.insights.costliestMistake && !moneyDisabled ? <DashboardInsight kind="negative" title="Costliest mistake this month" headline={data.insights.costliestMistake.name} supporting={<>{money(data.insights.costliestMistake.cost, currency)} in losses · {data.insights.costliestMistake.count} trades</>} /> : null}
          {!data.insights.bestSession && !data.insights.costliestMistake ? <p className="journal-empty-copy">Log and review more trades to unlock patterns from your own results.</p> : null}
          {moneyDisabled && data.insights.costliestMistake ? <p className="journal-empty-copy">Choose one account to compare mistake costs in its currency.</p> : null}
        </div>
        <Link className="journal-panel-link" href={"/app/analytics" + (queryString ? "?" + queryString : "")}>Explore analytics <ArrowUpRight size={14} /></Link>
      </section>

      <section className="journal-panel dashboard-recent-panel">
        <div className="journal-panel-heading"><div><p className="eyebrow">LATEST ACTIVITY</p><h2>Recent trades</h2></div><Link href={"/app/trades" + (queryString ? "?" + queryString : "")}>View all</Link></div>
        {data.recentTrades.length ? <div className="recent-trades-list">{data.recentTrades.map((trade) => <Link className="recent-trade-row" href={recentLink(trade.id)} key={trade.id}>
          <span className={`direction-mark ${trade.direction === "Long" ? "long" : "short"}`}>{trade.direction === "Long" ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}</span>
          <span className="recent-trade-symbol"><b>{trade.symbol}</b><small>{trade.session} · {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: data.timezone }).format(new Date(trade.entryAt))}</small></span>
          <span className={`recent-trade-result${trade.netPnl !== null && trade.netPnl > 0 ? " is-profit" : trade.netPnl !== null && trade.netPnl < 0 ? " is-loss" : ""}`}>{moneyDisabled ? "—" : money(trade.netPnl, currency)}<small>{trade.rMultiple === null ? "Open" : `${trade.rMultiple > 0 ? "+" : ""}${trade.rMultiple.toFixed(2)}R`}</small></span>
        </Link>)}</div> : <div className="journal-empty-state compact"><ListChecks size={19} /><p>No trades match this account and date range.</p><Link href={"/app/trades/new" + (queryString ? "?" + queryString : "")}>Log your first trade <ArrowUpRight size={13} /></Link></div>}
      </section>
    </div>
  </div>;
}
