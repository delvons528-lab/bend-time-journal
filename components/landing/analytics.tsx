"use client";

import { useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, CalendarDays, Gauge, LineChart } from "lucide-react";
import { breakdowns, calendarDays, equityData } from "@/lib/mock-data";
import { Reveal } from "@/components/landing/reveal";
import { SectionHeading } from "@/components/landing/section-heading";

const tabs = [
  { id: "equity", label: "Equity curve", icon: LineChart, description: "Follow the account's path and spot the pullbacks that shaped the month." },
  { id: "calendar", label: "P&L calendar", icon: CalendarDays, description: "See the rhythm of your trading days at a glance, including flat days." },
  { id: "breakdowns", label: "Breakdowns", icon: BarChart3, description: "Compare what is working across setups, sessions, weekdays, and mistakes." },
  { id: "stats", label: "Key stats", icon: Gauge, description: "Put win rate in context with expectancy, drawdown, and plan compliance." },
] as const;

const breakdownTabs = [
  ["setup", "Setup"], ["session", "Session"], ["day", "Day of week"], ["mistakes", "Mistake cost"],
] as const;

function EquityPanel() {
  return <div className="analytics-chart-area">
    <div className="analytics-chart-summary"><div><span>ENDING EQUITY</span><strong>$11,248.00</strong></div><div><span>NET CHANGE</span><strong className="profit-text">+$1,248 <small>12.48%</small></strong></div><div><span>MAX DRAWDOWN</span><strong className="loss-text">−3.8%</strong></div></div>
    <div className="analytics-chart" role="img" aria-label="Illustrative equity curve from ten thousand to eleven thousand two hundred forty-eight dollars">
      <ResponsiveContainer width="100%" height="100%"><AreaChart data={equityData} margin={{ top: 12, right: 12, left: 8, bottom: 0 }}>
        <defs><linearGradient id="analyticsFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#14b8a6" stopOpacity={0.2} /><stop offset="100%" stopColor="#14b8a6" stopOpacity={0} /></linearGradient></defs>
        <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
        <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 10 }} tickLine={false} axisLine={false} interval={2} />
        <YAxis domain={[9900, 11400]} tickFormatter={(v) => `$${(Number(v) / 1000).toFixed(1)}k`} tick={{ fill: "var(--muted)", fontSize: 10 }} tickLine={false} axisLine={false} width={48} />
        <Tooltip contentStyle={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)", fontSize: 12 }} formatter={(value) => [`$${Number(value).toLocaleString()}`, "Equity"]} />
        <ReferenceLine y={10967} stroke="var(--loss)" strokeDasharray="4 4" label={{ value: "Max DD trough", position: "insideTopRight", fill: "var(--muted)", fontSize: 10 }} />
        <Area type="monotone" dataKey="equity" stroke="#14b8a6" strokeWidth={2.5} fill="url(#analyticsFill)" activeDot={{ r: 4 }} />
      </AreaChart></ResponsiveContainer>
    </div>
  </div>;
}

function CalendarPanel() {
  return <div className="calendar-panel">
    <div className="calendar-top"><div><span className="dash-overline">MONTHLY RESULTS</span><h3>May 2026 <span>·</span> Net +$1,248</h3></div><div className="calendar-legend"><span><i className="heat-positive" /> Profit</span><span><i className="heat-negative" /> Loss</span></div></div>
    <div className="calendar-grid calendar-weekdays">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day}>{day}</span>)}</div>
    <div className="calendar-grid">{Array.from({ length: 4 }, (_, i) => <div className="calendar-empty" key={`empty-${i}`} />)}{calendarDays.map((day) => <div className={`calendar-day ${day.pnl > 0 ? "day-up" : day.pnl < 0 ? "day-down" : "day-flat"}`} key={day.day} title={`${day.pnl > 0 ? "+" : ""}$${day.pnl}`}><span>{day.day}</span>{day.pnl !== 0 ? <b>{day.pnl > 0 ? "+" : "−"}${Math.abs(day.pnl)}</b> : <small>—</small>}</div>)}</div>
    <p className="calendar-note">Each active day shows its closed-trade P&L. Blank sessions are kept visible for context.</p>
  </div>;
}

function BreakdownsPanel() {
  const [selected, setSelected] = useState<keyof typeof breakdowns>("setup");
  const rows = breakdowns[selected];
  return <div className="breakdowns-panel">
    <div className="breakdown-controls" role="tablist" aria-label="Performance breakdown type">
      {breakdownTabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={selected === id} tabIndex={selected === id ? 0 : -1} className={selected === id ? "active" : ""} onClick={() => setSelected(id)}>{label}</button>)}
    </div>
    <div className="breakdown-chart" role="img" aria-label={`Performance in R by ${selected}`}>
      <ResponsiveContainer width="100%" height="100%"><BarChart data={rows} layout="vertical" margin={{ top: 3, right: 22, left: 8, bottom: 0 }}>
        <CartesianGrid stroke="var(--chart-grid)" horizontal={false} />
        <XAxis type="number" tick={{ fill: "var(--muted)", fontSize: 10 }} tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="name" width={118} tick={{ fill: "var(--text-soft)", fontSize: 11 }} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)", fontSize: 12 }} formatter={(value) => [`${Number(value) > 0 ? "+" : ""}${value}R`, "Net result"]} />
        <ReferenceLine x={0} stroke="var(--border-strong)" />
        <Bar dataKey="value" radius={[0, 5, 5, 0]} fill="#14b8a6" />
      </BarChart></ResponsiveContainer>
    </div>
    <p className="breakdown-note">Results are grouped from the illustrative 25-trade sample.</p>
  </div>;
}

function StatsPanel() {
  const stats = [
    ["Win rate", "64%", "16 winners · 9 losers", "up"],
    ["Profit factor", "1.82", "Gross profit ÷ gross loss", "neutral"],
    ["Expectancy", "+0.50R", "Average result per trade", "up"],
    ["Avg win / loss", "+1.73R / −1.69R", "Winners / losers", "neutral"],
    ["Plan compliance", "84%", "21 of 25 trades", "up"],
    ["Current / max DD", "1.2% / 3.8%", "Within account limits", "neutral"],
  ];
  return <div className="key-stats-panel">{stats.map(([label, value, note, tone]) => <div className="key-stat" key={label}><span>{label}</span><strong className={tone === "up" ? "profit-text" : ""}>{value}</strong><small>{note}</small></div>)}</div>;
}

export function Analytics() {
  const [active, setActive] = useState<(typeof tabs)[number]["id"]>("equity");
  const activeTab = tabs.find((tab) => tab.id === active)!;

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    const currentIndex = tabs.findIndex((tab) => tab.id === active);
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabs.length - 1;
    else return;
    event.preventDefault();
    setActive(tabs[nextIndex].id);
    document.getElementById(`analytics-tab-${tabs[nextIndex].id}`)?.focus();
  }

  return (
    <section className="section-pad analytics-section" id="analytics">
      <div className="wrap">
        <Reveal><SectionHeading eyebrow="Make the numbers useful" title="See what your trade history is telling you." centered>Review the account as a whole, then zoom in on the choices that moved it.</SectionHeading></Reveal>
        <Reveal>
          <div className="analytics-shell">
            <div className="analytics-tabs" role="tablist" aria-label="Analytics previews">
              {tabs.map((tab) => <button id={`analytics-tab-${tab.id}`} key={tab.id} type="button" role="tab" aria-selected={active === tab.id} aria-controls={`analytics-panel-${tab.id}`} tabIndex={active === tab.id ? 0 : -1} className={active === tab.id ? "active" : ""} onClick={() => setActive(tab.id)} onKeyDown={handleTabKeyDown}><tab.icon size={16} /><span>{tab.label}</span></button>)}
            </div>
            <div className="analytics-explainer"><span>{activeTab.description}</span><span className="mock-label">MOCK DATA</span></div>
            <div className="analytics-panel" role="tabpanel" id={`analytics-panel-${active}`} aria-labelledby={`analytics-tab-${active}`}>
              {active === "equity" ? <EquityPanel /> : active === "calendar" ? <CalendarPanel /> : active === "breakdowns" ? <BreakdownsPanel /> : <StatsPanel />}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
