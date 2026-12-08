import type { ComponentPropsWithRef } from "react";
import "./ui.css";

export type ButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: "primary" | "secondary" | "ghost";
};

export function Button({ variant = "secondary", type = "button", className = "", ...props }: ButtonProps) {
  return <button type={type} className={`ui-button ui-button-${variant} ${className}`} {...props} />;
}
