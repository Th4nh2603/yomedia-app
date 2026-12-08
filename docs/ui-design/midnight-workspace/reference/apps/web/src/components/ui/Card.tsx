import type { ComponentPropsWithoutRef, ReactNode } from "react";
import "./ui.css";

export type CardProps = ComponentPropsWithoutRef<"section">;

export function Card({ className = "", ...props }: CardProps) {
  return <section className={`ui-card ${className}`} {...props} />;
}

export type CardHeaderProps = ComponentPropsWithoutRef<"div"> & {
  title: string;
  subtitle?: string;
  action?: ReactNode;
};

export function CardHeader({ title, subtitle, action, className = "", ...props }: CardHeaderProps) {
  return (
    <div className={`ui-card-header ${className}`} {...props}>
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
