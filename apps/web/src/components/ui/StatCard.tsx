import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { uiStyles } from "./uiStyles";

export type StatCardProps = ComponentPropsWithoutRef<"article"> & {
  title: string;
  value: ReactNode;
  icon?: ReactNode;
  change?: ReactNode;
  comparison?: string;
  tone?: "purple" | "blue" | "cyan";
  chart?: ReactNode;
};

export function StatCard({ title, value, icon, change, comparison, tone = "purple", chart, className = "", ...props }: StatCardProps) {
  return (
    <article className={`${uiStyles.uiStatCard} ${tone} ${className}`} {...props}>
      {icon && <span className={uiStyles.uiStatCardIcon}>{icon}</span>}
      <p>{title}</p>
      <strong>{value}</strong>
      {(change != null || comparison) && (
        <div className={uiStyles.uiStatCardChange}>
          {change != null && <span>{change}</span>}
          {comparison && <small>{comparison}</small>}
        </div>
      )}
      {chart && <div className={uiStyles.uiStatCardChart} aria-hidden="true">{chart}</div>}
    </article>
  );
}
