"use client";

import { useState } from "react";
import type { ReactElement } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { getAnalyticsPageData } from "@/lib/analytics/data";

type AnalyticsData = Awaited<ReturnType<typeof getAnalyticsPageData>>;

const tabs = [
  { id: "breakdowns", label: "Breakdowns" },
  { id: "mistakes", label: "Mistakes" },
  { id: "psychology", label: "Psychology" },
  { id: "time", label: "Time" },
  { id: "r", label: "R distribution" },
] as const;

const breakdownLabels = [
  { id: "setup", label: "Setup" },
  { id: "session", label: "Session" },
  { id: "weekday", label: "Day" },
  { id: "symbol", label: "Symbol" },
  { id: "market", label: "Market" },
  { id: "direction", label: "Direction" },
] as const;

const chartColors = ["var(--accent-strong)", "var(--profit)", "#8e9ee8", "#d5a858", "#e181a3"];

function money(value: number, currency: string | null) {
  if (!currency) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
}

function ChartFrame({ children, className = "" }: { children: ReactElement; className?: string }) {
  return <div className={"analytics-data-chart " + className}><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>;
}

function ChartTooltip({ active, payload, label, currency, kind = "r" }: { active?: boolean; payload?: { value?: number; name?: string }[]; label?: string; currency: string | null; kind?: "r" | "money" | "count" }) {
  if (!active || !payload?.length) return null;
  const value = Number(payload[0]?.value ?? 0);
  const formatted = kind === "money" ? money(value, currency) : kind === "count" ? String(value) : (value > 0 ? "+" : "") + value.toFixed(2) + "R";
  return <div className="analytics-tooltip"><b>{label}</b><span>{payload[0]?.name ?? (kind === "r" ? "Average R" : kind === "money" ? "Net P&L" : "Trades")}: {formatted}</span></div>;
}

function EmptyChart({ children = "Add more closed trades to see this breakdown." }: { children?: string }) {
  return <div className="analytics-empty-chart">{children}</div>;
}

export function AnalyticsExplorer({ data }: { data: AnalyticsData }) {
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("breakdowns");
  const [breakdown, setBreakdown] = useState<(typeof breakdownLabels)[number]["id"]>("setup");
  const groups = data.breakdowns[breakdown];
  const labels = breakdownLabels.find((item) => item.id === breakdown)?.label ?? "Setup";
  const descriptions: Record<(typeof tabs)[number]["id"], string> = {
    breakdowns: "Compare realized outcomes across the conditions you record in each trade.",
    mistakes: "See how often tagged mistakes appear and the losses linked to them.",
    psychology: "Compare results with the emotion, plan discipline, and execution rating you recorded.",
    time: "Find the entry hours and holding periods that have worked best in your journal.",
    r: "See how often closed trades landed in each R-multiple band.",
  };
  const breakdownKey = data.mixedCurrencies ? "avgR" : "netPnl";
  const breakdownName = data.mixedCurrencies ? "Average R" : "Net P&L";
  const mistakeTrend = data.mistakes.months.map((month) => {
    const row: Record<string, string | number> = { month };
    data.mistakes.rows.slice(0, 4).forEach((mistake) => {
      row[mistake.name] = mistake.trend.find((point) => point.month === month)?.cost ?? 0;
    });
    return row;
  });
  const plan = data.psychology.planFollowed;
  return <div className="app-page analytics-page">
    <div className="app-page-heading"><div><p className="eyebrow">YOUR JOURNAL / {data.selectedAccountName.toUpperCase()}</p><h1>Analytics</h1><p>Measure the habits and conditions behind your trading results.</p></div></div>
    {data.mixedCurrencies ? <p className="analytics-currency-note">Multiple account currencies are selected. Currency totals are hidden; R-multiple and percentage comparisons remain available.</p> : null}
    <section className="journal-panel analytics-workspace">
      <div className="analytics-tabs" role="tablist" aria-label="Analytics categories">
        {tabs.map((item) => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}>{item.label}</button>)}
      </div>
      <div className="analytics-explainer"><span>{descriptions[tab]}</span><span>{data.summary.closedTradeCount} closed trades in range</span></div>

      {tab === "breakdowns" ? <div className="analytics-view">
        <div className="analytics-breakdown-controls" aria-label="Choose a breakdown">
          {breakdownLabels.map((item) => <button key={item.id} type="button" className={breakdown === item.id ? "active" : ""} aria-pressed={breakdown === item.id} onClick={() => setBreakdown(item.id)}>{item.label}</button>)}
        </div>
        <div className="analytics-view-heading"><div><p className="eyebrow">PERFORMANCE BY {labels.toUpperCase()}</p><h2>{breakdownName} and trade quality</h2></div><span>{groups.length} groups</span></div>
        {groups.length ? <ChartFrame>
          <BarChart data={groups.slice(0, 12)} margin={{ top: 10, right: 8, left: 2, bottom: 20 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={52} tick={{ fill: "var(--muted)", fontSize: 10 }} />
            <YAxis tickLine={false} axisLine={false} width={54} tick={{ fill: "var(--muted)", fontSize: 10 }} />
            <Tooltip content={<ChartTooltip currency={data.currency} kind={breakdownKey === "avgR" ? "r" : "money"} />} />
            <Bar dataKey={breakdownKey} name={breakdownName} fill="var(--accent-strong)" radius={[5, 5, 0, 0]} maxBarSize={52} />
          </BarChart>
        </ChartFrame> : <EmptyChart />}
        <div className="analytics-table-scroll"><table className="analytics-data-table"><thead><tr><th>{labels}</th><th>Trades</th><th>Win rate</th><th>Net P&amp;L</th><th>Avg R</th></tr></thead><tbody>
          {groups.map((row) => <tr key={row.name}><th scope="row">{row.name}</th><td>{row.trades}</td><td>{row.winRate.toFixed(1)}%</td><td className={row.netPnl > 0 ? "is-profit" : row.netPnl < 0 ? "is-loss" : ""}>{money(row.netPnl, data.currency)}</td><td>{row.avgR === null ? "—" : (row.avgR > 0 ? "+" : "") + row.avgR.toFixed(2) + "R"}</td></tr>)}
          {!groups.length ? <tr><td colSpan={5} className="analytics-empty-row">No closed trades to group yet.</td></tr> : null}
        </tbody></table></div>
      </div> : null}

      {tab === "mistakes" ? <div className="analytics-view">
        <div className="analytics-view-heading"><div><p className="eyebrow">REVIEW THE REPEATS</p><h2>Cost and frequency by mistake</h2></div><span>Losses linked to each tag</span></div>
        {data.mistakes.rows.length ? <div className="analytics-dual-chart">
          <section><h3>Loss cost by tag</h3>{data.mixedCurrencies ? <EmptyChart>Choose one account to compare mistake costs in a single currency.</EmptyChart> : <ChartFrame className="short"><BarChart data={data.mistakes.rows.slice(0, 8)} margin={{ top: 6, right: 5, left: 0, bottom: 20 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" tickLine={false} axisLine={false} angle={-18} textAnchor="end" height={54} tick={{ fill: "var(--muted)", fontSize: 9 }} /><YAxis tickLine={false} axisLine={false} width={48} tick={{ fill: "var(--muted)", fontSize: 9 }} /><Tooltip content={<ChartTooltip currency={data.currency} kind="money" />} /><Bar dataKey="cost" name="Loss cost" fill="var(--loss)" radius={[5, 5, 0, 0]} /></BarChart></ChartFrame>}</section>
          <section><h3>Monthly loss trend</h3>{data.mixedCurrencies ? <EmptyChart>Choose one account to compare loss costs in a single currency.</EmptyChart> : <ChartFrame className="short"><LineChart data={mistakeTrend} margin={{ top: 8, right: 7, left: 0, bottom: 5 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 9 }} /><YAxis tickLine={false} axisLine={false} width={48} tick={{ fill: "var(--muted)", fontSize: 9 }} /><Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border-strong)", borderRadius: 8, fontSize: 10 }} />{data.mistakes.rows.slice(0, 4).map((row, index) => <Line key={row.name} type="monotone" dataKey={row.name} name={row.name} stroke={chartColors[index]} strokeWidth={2} dot={false} />)}</LineChart></ChartFrame>}</section>
        </div> : <EmptyChart />}
        <div className="analytics-table-scroll"><table className="analytics-data-table"><thead><tr><th>Mistake tag</th><th>Frequency</th><th>Loss cost</th></tr></thead><tbody>{data.mistakes.rows.map((row) => <tr key={row.name}><th scope="row">{row.name}</th><td>{row.count}</td><td className="is-loss">{money(row.cost, data.currency)}</td></tr>)}{!data.mistakes.rows.length ? <tr><td colSpan={3} className="analytics-empty-row">No mistake tags on closed trades in this range.</td></tr> : null}</tbody></table></div>
      </div> : null}

      {tab === "psychology" ? <div className="analytics-view">
        <div className="analytics-view-heading"><div><p className="eyebrow">DECISION QUALITY</p><h2>Psychology and plan discipline</h2></div></div>
        <div className="analytics-dual-chart">
          <section><h3>Average R by pre-trade emotion</h3>{data.psychology.emotions.length ? <ChartFrame className="short"><BarChart data={data.psychology.emotions} margin={{ top: 7, right: 6, left: 0, bottom: 20 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-14} textAnchor="end" height={47} tick={{ fill: "var(--muted)", fontSize: 9 }} /><YAxis tickLine={false} axisLine={false} width={42} tick={{ fill: "var(--muted)", fontSize: 9 }} /><Tooltip content={<ChartTooltip currency={data.currency} />} /><Bar dataKey="avgR" name="Average R" fill="var(--accent-strong)" radius={[5, 5, 0, 0]} /></BarChart></ChartFrame> : <EmptyChart />}</section>
          <section><h3>Average R by execution rating</h3>{data.psychology.ratings.some((row) => row.trades) ? <ChartFrame className="short"><BarChart data={data.psychology.ratings} margin={{ top: 7, right: 6, left: 0, bottom: 5 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 9 }} /><YAxis tickLine={false} axisLine={false} width={42} tick={{ fill: "var(--muted)", fontSize: 9 }} /><Tooltip content={<ChartTooltip currency={data.currency} />} /><Bar dataKey="avgR" name="Average R" fill="var(--accent-strong)" radius={[5, 5, 0, 0]} /></BarChart></ChartFrame> : <EmptyChart />}</section>
        </div>
        <div className="plan-comparison-grid">{plan.map((row) => <article className="plan-comparison-card" key={row.name}><span>{row.name}</span><strong>{row.trades ? row.winRate.toFixed(1) + "%" : "—"}</strong><small>win rate · {row.trades} closed trades</small><b>{row.avgR === null ? "—" : (row.avgR > 0 ? "+" : "") + row.avgR.toFixed(2) + "R"} average</b></article>)}</div>
      </div> : null}

      {tab === "time" ? <div className="analytics-view">
        <div className="analytics-view-heading"><div><p className="eyebrow">WHEN YOU TRADE</p><h2>Entry hour and duration</h2></div><span>Hours use your profile timezone</span></div>
        <div className="analytics-dual-chart">
          <section><h3>Average R by entry hour</h3>{data.time.hours.some((row) => row.trades) ? <ChartFrame className="short"><BarChart data={data.time.hours} margin={{ top: 6, right: 5, left: 0, bottom: 7 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" tickLine={false} axisLine={false} interval={2} tick={{ fill: "var(--muted)", fontSize: 9 }} /><YAxis tickLine={false} axisLine={false} width={42} tick={{ fill: "var(--muted)", fontSize: 9 }} /><Tooltip content={<ChartTooltip currency={data.currency} />} /><Bar dataKey="avgR" name="Average R" fill="var(--accent-strong)" radius={[4, 4, 0, 0]} /></BarChart></ChartFrame> : <EmptyChart />}</section>
          <section><h3>Average R by holding time</h3>{data.time.durations.some((row) => row.trades) ? <ChartFrame className="short"><BarChart data={data.time.durations} margin={{ top: 6, right: 5, left: 0, bottom: 8 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} tick={{ fill: "var(--muted)", fontSize: 8 }} /><YAxis tickLine={false} axisLine={false} width={42} tick={{ fill: "var(--muted)", fontSize: 9 }} /><Tooltip content={<ChartTooltip currency={data.currency} />} /><Bar dataKey="avgR" name="Average R" fill="var(--accent-strong)" radius={[4, 4, 0, 0]} /></BarChart></ChartFrame> : <EmptyChart />}</section>
        </div>
      </div> : null}

      {tab === "r" ? <div className="analytics-view">
        <div className="analytics-view-heading"><div><p className="eyebrow">RISK-ADJUSTED RESULTS</p><h2>R-multiple distribution</h2></div><span>{data.summary.closedTradeCount} closed trades</span></div>
        {data.summary.closedTradeCount ? <ChartFrame><BarChart data={data.rDistribution} margin={{ top: 10, right: 10, left: 2, bottom: 10 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 10 }} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} tick={{ fill: "var(--muted)", fontSize: 10 }} /><Tooltip content={<ChartTooltip currency={data.currency} kind="count" />} /><Bar dataKey="count" name="Trades" fill="var(--accent-strong)" radius={[5, 5, 0, 0]} maxBarSize={68} /></BarChart></ChartFrame> : <EmptyChart />}
        <p className="analytics-footnote">Each closed trade is counted once by its realized R-multiple. Trades without a valid initial risk value are excluded.</p>
      </div> : null}
    </section>
  </div>;
}
