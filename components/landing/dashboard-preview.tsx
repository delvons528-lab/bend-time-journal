"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, ChevronDown, MoreHorizontal } from "lucide-react";
import { dashboardStats, equityData } from "@/lib/mock-data";

const currency = (value: number) => `$${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;

export function DashboardPreview() {
  return (
    <div className="dashboard-window" aria-label="Illustrative trading journal dashboard">
      <div className="dash-topbar">
        <div className="dash-brand"><span className="brand-mark tiny" aria-hidden="true"><span /></span><span>Journal overview</span></div>
        <div className="dash-toolbar"><span className="account-select">Apex evaluation <ChevronDown size={13} /></span><button type="button" aria-label="More dashboard options"><MoreHorizontal size={17} /></button></div>
      </div>
      <div className="dash-context"><div><span className="dash-overline">MONITORING ACCOUNT</span><h3>May 1 — May 31, 2026</h3></div><span className="status-pill"><span /> Within limits</span></div>
      <div className="dash-kpis">
        {dashboardStats.map((stat) => <div className="dash-kpi" key={stat.label}><span>{stat.label}</span><strong className={stat.tone === "profit" ? "profit-text" : ""}>{stat.value}</strong><small>{stat.note}</small></div>)}
      </div>
      <div className="dash-chart-card">
        <div className="chart-card-head"><div><span className="dash-overline">ACCOUNT EQUITY</span><strong>$11,248.00 <small className="profit-text"><ArrowUpRight size={13} /> 12.5%</small></strong></div><span className="chart-range">1M <ChevronDown size={13} /></span></div>
        <div className="dash-chart" role="img" aria-label="Equity curve rising from ten thousand dollars to eleven thousand two hundred forty-eight dollars">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={equityData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <defs><linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#14b8a6" stopOpacity={0.22} /><stop offset="100%" stopColor="#14b8a6" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 9 }} tickLine={false} axisLine={false} interval={3} />
              <YAxis domain={[9900, 11400]} tickFormatter={currency} tick={{ fill: "var(--muted)", fontSize: 9 }} tickLine={false} axisLine={false} width={34} />
              <Tooltip contentStyle={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)", fontSize: 11 }} formatter={(value) => [`$${Number(value).toLocaleString()}`, "Equity"]} />
              <Area type="monotone" dataKey="equity" stroke="#14b8a6" strokeWidth={2.2} fill="url(#equityFill)" activeDot={{ r: 3, fill: "#14b8a6", stroke: "var(--surface)" }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="chart-axis-note"><span>May 01</span><span>Drawdown <b>2.4%</b></span><span>Jun 18</span></div>
      </div>
      <div className="dash-drawdown">
        <div className="drawdown-copy"><span><ArrowDownRight size={14} /> Daily drawdown</span><strong>$286 <small>of $500</small></strong></div>
        <div className="progress-track"><span style={{ width: "57.2%" }} /></div>
        <div className="drawdown-foot"><span>57% used</span><span>$214 remaining today</span></div>
      </div>
    </div>
  );
}
