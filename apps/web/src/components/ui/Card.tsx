import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { uiStyles } from "./uiStyles";

export type CardProps = ComponentPropsWithoutRef<"section">;

export function Card({ className = "", ...props }: CardProps) {
  return <section className={`${uiStyles.uiCard} ${className}`} {...props} />;
}

export type CardHeaderProps = ComponentPropsWithoutRef<"div"> & {
  title: string;
  subtitle?: string;
  action?: ReactNode;
};

export function CardHeader({ title, subtitle, action, className = "", ...props }: CardHeaderProps) {
  return (
    <div className={`${uiStyles.uiCardHeader} ${className}`} {...props}>
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
