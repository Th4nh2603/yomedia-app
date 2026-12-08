import type { ComponentPropsWithoutRef, ReactNode } from "react";
import "./ui.css";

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
    <article className={`ui-stat-card ${tone} ${className}`} {...props}>
      {icon && <span className="ui-stat-card-icon">{icon}</span>}
      <p>{title}</p>
      <strong>{value}</strong>
      {(change != null || comparison) && (
        <div className="ui-stat-card-change">
          {change != null && <span>{change}</span>}
          {comparison && <small>{comparison}</small>}
        </div>
      )}
      {chart && <div className="ui-stat-card-chart" aria-hidden="true">{chart}</div>}
    </article>
  );
}
