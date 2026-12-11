import type { ReactNode } from "react";

export type BadgeVariant = "long" | "short" | "session" | "win" | "loss" | "exit" | "neutral";

export function Badge({ variant = "neutral", children, className = "" }: {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}) {
  return <span className={`ui-badge ui-badge--${variant} ${className}`.trim()}>{children}</span>;
}
