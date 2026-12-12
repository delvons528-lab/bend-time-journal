"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function SetupEquityChart({ points, currency }: { points: { date: string; equity: number }[]; currency: string | null }) {
  if (!points.length) return <div className="analytics-empty-chart">Closed trades using this setup will build the equity curve.</div>;
  return <div className="setup-equity-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={points} margin={{ top: 10, right: 8, left: 2, bottom: 0 }}>
    <defs><linearGradient id="setupEquityFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} /><stop offset="100%" stopColor="var(--accent)" stopOpacity={0.01} /></linearGradient></defs>
    <CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={24} tick={{ fill: "var(--muted)", fontSize: 9 }} /><YAxis tickLine={false} axisLine={false} width={55} tick={{ fill: "var(--muted)", fontSize: 9 }} />
    <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border-strong)", borderRadius: 8, color: "var(--text)", fontSize: 10 }} formatter={(value) => [currency ? new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(value)) : "—", "Equity"]} />
    <Area type="monotone" dataKey="equity" stroke="var(--accent-strong)" strokeWidth={2} fill="url(#setupEquityFill)" />
  </AreaChart></ResponsiveContainer></div>;
}
