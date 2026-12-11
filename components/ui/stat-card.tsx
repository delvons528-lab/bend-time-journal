import type { ReactNode } from "react";

type StatTone = "positive" | "negative" | "neutral";

function sparklinePoints(values: readonly number[]) {
  if (!values.length) return "";
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  return values.map((value, index) => {
    const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
    const y = 24 - ((value - min) / span) * 19;
    return `${x},${y}`;
  }).join(" ");
}

export function StatCard({
  label,
  value,
  caption,
  delta,
  deltaTone = "neutral",
  sparkline,
  icon,
  className = "",
}: {
  label: string;
  value: ReactNode;
  caption?: string;
  delta?: ReactNode;
  deltaTone?: StatTone;
  sparkline?: readonly number[];
  icon?: ReactNode;
  className?: string;
}) {
  const toneClass = delta ? ` ui-stat-card-delta--${deltaTone}` : "";
  return <article className={`journal-metric-card ui-stat-card ${className}`.trim()}>
    <div className="ui-stat-card-top">
      <span className="ui-stat-card-icon" aria-hidden="true">{icon}</span>
      <span className="ui-stat-card-label">{label}</span>
      {delta ? <span className={`ui-stat-card-delta${toneClass}`}>{delta}</span> : null}
    </div>
    <strong className="ui-stat-card-value">{value}</strong>
    {caption ? <small className="ui-stat-card-caption">{caption}</small> : null}
    {sparkline && sparkline.length > 1 ? <svg className="ui-stat-card-sparkline" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={sparklinePoints(sparkline)} />
    </svg> : null}
  </article>;
}
