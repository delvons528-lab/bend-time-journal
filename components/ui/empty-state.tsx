import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: {
  icon?: ReactNode;
  title: string;
  description: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return <div className={`journal-empty-state ui-empty-state ${className}`.trim()}>
    {icon ? <span className="ui-empty-state-icon" aria-hidden="true">{icon}</span> : null}
    <h2>{title}</h2>
    <p>{description}</p>
    {action ? <div className="ui-empty-state-action">{action}</div> : null}
  </div>;
}
