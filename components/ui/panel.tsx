import type { ReactNode } from "react";

export function Panel({
  title,
  subtitle,
  actions,
  children,
  className = "",
  headingClassName = "",
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  headingClassName?: string;
}) {
  return <section className={`journal-panel ui-panel ${className}`.trim()}>
    {title || subtitle || actions ? <header className={`journal-panel-heading ui-panel-heading ${headingClassName}`.trim()}>
      <div>{title ? <h2>{title}</h2> : null}{subtitle ? <p>{subtitle}</p> : null}</div>
      {actions ? <div className="ui-panel-actions">{actions}</div> : null}
    </header> : null}
    {children}
  </section>;
}
