import type { ReactNode } from "react";
import { workspaceStyles } from "./workspaceStyles";

export function PageHeading({ title, description, children }: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return <header className={workspaceStyles.wsPageHeading}>
    <div>
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
    {children}
  </header>;
}
