import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Button } from "./Button";
import { alertStyles } from "./alertStyles";

export type AlertProps = Omit<ComponentPropsWithoutRef<"div">, "title"> & {
  variant?: "info" | "warning" | "error";
  title?: ReactNode;
  onClose?: () => void;
  closeLabel?: string;
};

const variantStyles = {
  warning: alertStyles.uiAlertWarning,
  error: alertStyles.uiAlertError,
  info: "",
};

export function Alert({ variant = "info", title, children, onClose, closeLabel = "Dismiss notification", className = "", role, ...props }: AlertProps) {
  return (
    <div className={`${alertStyles.uiAlert} ${variantStyles[variant]} ${className}`} role={role ?? (variant === "error" ? "alert" : "status")} {...props}>
      <svg className={alertStyles.uiAlertIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {variant === "warning" ? <path d="m12 3 10 18H2Z" /> : <circle cx="12" cy="12" r="9" />}
        {variant === "info" ? <path d="M12 11v6m0-10h.01" /> : <path d="M12 8v5m0 4h.01" />}
      </svg>
      <div className={alertStyles.uiAlertBody}>
        {title != null && <strong className={alertStyles.uiAlertTitle}>{title}</strong>}
        {children != null && <div className={alertStyles.uiAlertMessage}>{children}</div>}
      </div>
      {onClose && <Button variant="ghost" className={alertStyles.uiAlertDismiss} aria-label={closeLabel} onClick={onClose}><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg></Button>}
    </div>
  );
}
