import { SignOutButton, UserButton, useUser } from "@clerk/react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Button } from "../ui/Button";
import { workspaceStyles } from "./workspaceStyles";

declare const __WEB_VERSION__: string;

const iconPaths: Record<string, ReactNode> = {
  upload: <path d="M12 15V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5" />,
  shield: <><path d="M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5Z" /><path d="m8.5 12 2.5 2.5 4.5-5" /></>,
  server: <><rect x="3" y="3" width="18" height="7" rx="2" /><rect x="3" y="14" width="18" height="7" rx="2" /><path d="M7 6.5h1M7 17.5h1" /></>,
  home: <><path d="m3 10 9-7 9 7v10H3Z" /><path d="M9 20v-7h6v7" /></>,
  chart: <><rect x="4" y="12" width="3" height="8" rx="1" /><rect x="10" y="4" width="3" height="16" rx="1" /><rect x="16" y="8" width="3" height="12" rx="1" /></>,
  folder: <path d="M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" fill="currentColor" fillOpacity=".2" />,
  project: <><rect x="4" y="6" width="16" height="15" rx="3" /><path d="M8 3v6m8-6v6M8 14l3 3 5-6" /></>,
  check: <><rect x="4" y="5" width="16" height="16" rx="3" /><path d="M8 3v4m8-4v4M8 13l3 3 5-5" /></>,
  team: <><circle cx="10" cy="8" r="3" /><path d="M3 20v-2a7 7 0 0 1 14 0v2Zm14-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5" /></>,
  message: <><path d="M4 4h16v13H8l-5 4V5Z" /><path d="m8 12 5-5" /></>,
  report: <><path d="M5 3h9l5 5v13H5Zm9 0v6h5M8 13h8m-8 4h5" /></>,
  link: <><path d="m9 15 6-6m-8 4-2 2a4 4 0 0 0 6 6l3-3M17 11l2-2a4 4 0 0 0-6-6l-3 3" /></>,
  adDemo: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m10 9 5 3-5 3Z" /></>,
  settings: <><path d="m9 3-1 3-3 1v4l-2 2 2 3 3 1 1 4h5l1-4 3-1 2-3-2-2V7l-3-1-1-3Z" /><circle cx="11.5" cy="12" r="3" /></>,
  search: <><circle cx="10" cy="10" r="6" /><path d="m15 15 5 5" /></>,
  bell: <><path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5Zm5 3h4" /></>,
  money: <><path d="M12 2v20m5-16H9a4 4 0 0 0 0 8h6a3 3 0 0 1 0 6H6" /></>,
  user: <><circle cx="12" cy="7" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>,
  filter: <path d="M3 4h18l-7 9v7l-4-2v-5Z" />,
  bolt: <path d="m13 2-9 12h7l-1 8 10-13h-8Z" />,
  spark: <path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" />,
  cloud: <path d="M6 19a5 5 0 0 1-1-10 7 7 0 0 1 14 1 4.5 4.5 0 0 1-1 9Z" />,
  arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
};
export function Icon({ name, className = "" }: { name: string; className?: string }) {
  return <svg className={`${workspaceStyles.wsIcon} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconPaths[name] ?? iconPaths.project}</svg>;
}
type WorkspaceLayoutProps = {
  home?: string;
  navigation: (closeMenu: () => void) => ReactNode;
  sidebarFooter?: ReactNode;
  toolbar: ReactNode;
  children: ReactNode;
};

export function WorkspaceLayout({ home = "/#dashboard", navigation, sidebarFooter, toolbar, children }: WorkspaceLayoutProps) {
  const { user } = useUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return <div className={workspaceStyles.wsShell} onKeyDown={event => {
    if (event.key === "Escape") closeMenu();
  }}>
    <aside id="workspace-navigation" className={`${workspaceStyles.wsSidebar} ${menuOpen ? "is-open" : ""}`} aria-label="Workspace navigation">
      <Link className={workspaceStyles.wsBrand} to={home} onClick={closeMenu}><svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="ws-logo" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#62d9ff" /><stop offset="1" stopColor="#8544fa" /></linearGradient></defs><path d="m6 25 10-19 10 19M11 18h10" fill="none" stroke="url(#ws-logo)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></svg>Nexora</Link>
      {navigation(closeMenu)}
      {sidebarFooter}
      <small className="mt-auto pt-4 text-[color:var(--ws-muted)] tabular-nums">Version {__WEB_VERSION__}</small>
    </aside>
    {menuOpen && <Button variant="ghost" className={workspaceStyles.wsMenuBackdrop} type="button" aria-label="Close navigation" onClick={closeMenu} />}
    <div className={workspaceStyles.wsMain}>
      <header className={workspaceStyles.wsTopbar} id="account">
        <Button variant="ghost" className={workspaceStyles.wsMenuToggle} type="button" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-controls="workspace-navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}><Icon name="menu" /></Button>
        {toolbar}
        <div className={workspaceStyles.wsUser}><UserButton /><div><strong>{user?.fullName || user?.username || "Your workspace"}</strong><span>{user?.primaryEmailAddress?.emailAddress}</span></div></div>
        <SignOutButton><Button className={workspaceStyles.wsSignout} type="button">Sign out</Button></SignOutButton>
      </header>
      {children}
    </div>
  </div>;
}
