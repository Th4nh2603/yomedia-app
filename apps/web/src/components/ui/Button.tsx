import type { ComponentPropsWithRef } from "react";
import { uiStyles } from "./uiStyles";

export type ButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: "primary" | "secondary" | "ghost";
};

const variantStyles = {
  primary: uiStyles.uiButtonPrimary,
  secondary: uiStyles.uiButtonSecondary,
  ghost: uiStyles.uiButtonGhost,
};

export function Button({ variant = "secondary", type = "button", className = "", ...props }: ButtonProps) {
  return <button type={type} className={`${uiStyles.uiButton} ${variantStyles[variant]} ${className}`} {...props} />;
}
