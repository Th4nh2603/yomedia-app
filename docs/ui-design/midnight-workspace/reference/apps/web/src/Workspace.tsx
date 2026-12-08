import { SignOutButton, UserButton, useAuth, useUser } from "@clerk/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { Button } from "./components/ui/Button";
import { Alert } from "./components/ui/Alert";
import { Card, CardHeader } from "./components/ui/Card";
import { StatCard } from "./components/ui/StatCard";
import { Table } from "./components/ui/Table";
import type { TableColumn } from "./components/ui/Table";
import "./Workspace.css";
import Settings from "./Settings";
import Reports from "./Reports";

const projects = [
  { name: "Website Redesign", category: "Marketing", status: "In Progress", progress: 78, due: "May 28, 2026", color: "blue", team: "+2" },
  { name: "Mobile App", category: "Product", status: "Review", progress: 62, due: "Jun 12, 2026", color: "purple", team: "+3" },
  { name: "AI Content Platform", category: "Engineering", status: "Completed", progress: 100, due: "Apr 20, 2026", color: "blue", team: "+4" },
  { name: "Marketing Campaign", category: "Growth", status: "In Progress", progress: 45, due: "Jun 5, 2026", color: "pink", team: "+2" },
];
type Project = (typeof projects)[number];
const team = [
  { name: "Sarah Chen", role: "Product Designer", initials: "SC", done: 24, total: 30, growth: 20, color: "purple" as const },
  { name: "James Wilson", role: "Full Stack Developer", initials: "JW", done: 18, total: 24, growth: 12, color: "blue" as const },
  { name: "Emily Rodriguez", role: "Marketing Lead", initials: "ER", done: 16, total: 20, growth: 8, color: "pink" },
  { name: "Michael Park", role: "AI/ML Engineer", initials: "MP", done: 22, total: 28, growth: 16, color: "green" },
];
const activities = [
  { icon: "project", color: "purple", text: "New project Brand Redesign created", time: "2 minutes ago" },
  { icon: "check", color: "green", text: "Sarah Chen completed Design System", time: "12 minutes ago" },
  { icon: "spark", color: "purple", text: "AI generated 12 product descriptions", time: "28 minutes ago" },
  { icon: "message", color: "blue", text: "James Wilson commented on Mobile App", time: "1 hour ago" },
  { icon: "cloud", color: "blue", text: "System update v2.4.0 deployed", time: "2 hours ago" },
];
const iconPaths: Record<string, ReactNode> = {
  home: <><path d="m3 10 9-7 9 7v10H3Z" /><path d="M9 20v-7h6v7" /></>,
  chart: <><rect x="4" y="12" width="3" height="8" rx="1" /><rect x="10" y="4" width="3" height="16" rx="1" /><rect x="16" y="8" width="3" height="12" rx="1" /></>,
  project: <><rect x="4" y="6" width="16" height="15" rx="3" /><path d="M8 3v6m8-6v6M8 14l3 3 5-6" /></>,
  check: <><rect x="4" y="5" width="16" height="16" rx="3" /><path d="M8 3v4m8-4v4M8 13l3 3 5-5" /></>,
  team: <><circle cx="10" cy="8" r="3" /><path d="M3 20v-2a7 7 0 0 1 14 0v2Zm14-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5" /></>,
  message: <><path d="M4 4h16v13H8l-5 4V5Z" /><path d="m8 12 5-5" /></>,
  report: <><path d="M5 3h9l5 5v13H5Zm9 0v6h5M8 13h8m-8 4h5" /></>,
  link: <><path d="m9 15 6-6m-8 4-2 2a4 4 0 0 0 6 6l3-3M17 11l2-2a4 4 0 0 0-6-6l-3 3" /></>,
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
function Icon({ name, className = "" }: { name: string; className?: string }) {
  return <svg className={`ws-icon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconPaths[name] ?? iconPaths.project}</svg>;
}
function Avatar({ initials, color = "purple" }: { initials: string; color?: string }) {
  return <span className={`ws-avatar ${color}`} aria-hidden="true">{initials}</span>;
}
const projectColumns: readonly TableColumn<Project>[] = [
  {
    key: "name",
    header: "Project",
    render: project => (
      <div className="ws-project-name">
        <span className={`ws-project-icon ${project.color}`}><Icon name={project.name.includes("AI") ? "spark" : "report"} /></span>
        <div><strong>{project.name}</strong><span>{project.category}</span></div>
      </div>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: project => <span className={`ws-status ${project.status === "Completed" ? "green" : project.status === "Review" ? "amber" : "blue"}`}>{project.status}</span>,
  },
  {
    key: "progress",
    header: "Progress",
    render: project => (
      <>
        <span className="ws-progress-value">{project.progress}%</span>
        <progress className={project.status === "Completed" ? "green" : project.color} max="100" value={project.progress} aria-label={`${project.name} progress`} />
      </>
    ),
  },
  {
    key: "team",
    header: "Team",
    render: project => <div className="ws-avatar-stack"><Avatar initials="SC" /><Avatar initials="JW" color="blue" /><Avatar initials="ER" color="pink" /><span>{project.team}</span></div>,
  },
  { key: "due", header: "Due Date", className: "ws-due", render: project => project.due },
];
function RevenueChart({ period }: { period: string }) {
  const points = period === "Monthly" ? [160, 140, 151, 126, 138, 112, 97, 107, 75, 55, 87, 70] : [174, 161, 167, 143, 151, 124, 113, 123, 95, 74, 93, 63];
  const line = points.map((y, i) => `${i * 68},${y}`).join(" ");
  return <div className="ws-chart" role="img" aria-label={`${period} sample revenue trend from January to December. Revenue rises overall across the year.`}>
    <div className="ws-chart-legend"><span><i />Revenue</span><span><i />Previous period</span></div>
    <div className="ws-chart-body"><div className="ws-chart-scale">{["$200K", "$150K", "$100K", "$50K", "$0"].map(v => <span key={v}>{v}</span>)}</div>
      <div className="ws-chart-plot"><svg viewBox="0 0 748 200" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="ws-revenue-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#9865ff" stopOpacity=".3" /><stop offset="1" stopColor="#9865ff" stopOpacity=".02" /></linearGradient></defs>
        {[0, 50, 100, 150, 199].map(y => <line key={y} x1="0" x2="748" y1={y} y2={y} stroke="#243044" strokeWidth="1" />)}
        {points.map((_, i) => <line key={i} x1={i * 68} x2={i * 68} y1="0" y2="200" stroke="#243044" strokeWidth="1" />)}
        <polygon points={`0,200 ${line} 748,200`} fill="url(#ws-revenue-fill)" />
        <polyline points="0,189 68,163 136,166 204,170 272,148 340,153 408,166 476,136 544,140 612,115 680,134 748,118" fill="none" stroke="#7d8dbb" strokeDasharray="4 4" />
        <polyline points={line} fill="none" stroke="#a576ff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {points.map((y, i) => <circle key={i} cx={i * 68} cy={y} r={i === 9 ? 5 : 3} fill="#e3d5ff" stroke="#9865ff" strokeWidth="2" />)}
      </svg><div className="ws-chart-months">{"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ").map(m => <span key={m}>{m}</span>)}</div></div>
    </div>
  </div>;
}

export default function Workspace({ page = "dashboard" }: { page?: "dashboard" | "settings" | "reports" }) {
  const isSettings = page === "settings";
  const isReports = page === "reports";
  const isSubpage = isSettings || isReports;
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState(isReports ? "Reports" : isSettings ? "Settings" : window.location.hash === "#projects" ? "Projects" : "Dashboard");
  const [period, setPeriod] = useState("Monthly");
  const [checking, setChecking] = useState(false);
  const [apiMessage, setApiMessage] = useState("");
  const [apiError, setApiError] = useState(false);
  const [status, setStatus] = useState("All statuses");
  const normalizedQuery = query.trim().toLowerCase();
  const visibleProjects = projects.filter(p => `${p.name} ${p.category}`.toLowerCase().includes(normalizedQuery) && (status === "All statuses" || p.status === status));
  const visibleActivities = activities.filter(a => a.text.toLowerCase().includes(normalizedQuery));
  const visibleTeam = team.filter(t => `${t.name} ${t.role}`.toLowerCase().includes(normalizedQuery));
  const verifyApiSession = async () => {
    setChecking(true); setApiMessage(""); setApiError(false);
    try {
      const token = await getToken();
      if (!token) throw new Error("No Clerk session token is available.");
      const response = await fetch(`${import.meta.env.VITE_API_ORIGIN ?? "http://localhost:3001"}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error("The API could not verify your Clerk session.");
      const result = await response.json() as { userId: string };
      setApiMessage(`API verified user: ${result.userId}`);
    } catch (reason) { setApiError(true); setApiMessage(reason instanceof Error ? reason.message : "Unable to verify the API session."); }
    finally { setChecking(false); }
  };
  if (!isLoaded || !isSignedIn) return null;
  const nav = [
    ["Dashboard", "home", "dashboard"], ["Analytics", "chart", "revenue"], ["Projects", "project", "projects"],
    ["Tasks", "check", "projects"], ["Team", "team", "team"], ["Messages", "message", "activity"],
    ["Reports", "report", "revenue"], ["Integrations", "link", "connection"], ["Settings", "settings", "account"],
  ];
  return <div className="ws-shell">
    <aside className={`ws-sidebar ${menuOpen ? "is-open" : ""}`} aria-label="Workspace navigation">
      <a className="ws-brand" href="/#dashboard"><svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="ws-logo" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#62d9ff" /><stop offset="1" stopColor="#8544fa" /></linearGradient></defs><path d="m6 25 10-19 10 19M11 18h10" fill="none" stroke="url(#ws-logo)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></svg>Nexora</a>
      <nav>{nav.map(([label, icon, target]) => <a key={label} href={label === "Settings" ? "/settings" : label === "Reports" ? "/reports" : `${isSubpage ? "/" : ""}#${target}`} className={activeNav === label ? "active" : ""} aria-current={activeNav === label ? "location" : undefined} onClick={() => { setActiveNav(label); setMenuOpen(false); if (label === "Tasks") setStatus("In Progress"); else if (label === "Projects") setStatus("All statuses"); }}><Icon name={icon} /><span>{label}</span>{label === "Messages" && <span className="ws-badge">3</span>}</a>)}</nav>
      <div className="ws-sidebar-note"><Icon name="spark" /><h3>Your next big idea.</h3><p>A little focus. A fresh perspective. Make it happen here.</p><a href="/#projects">Explore projects <Icon name="arrow" /></a></div>
    </aside>
    {menuOpen && <Button variant="ghost" className="ws-menu-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    <div className="ws-main">
      <header className="ws-topbar" id="account">
        <Button variant="ghost" className="ws-menu-toggle" type="button" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Icon name="menu" /></Button>
        {isSubpage ? <div className="ws-settings-breadcrumb"><a href="/">Workspace</a><span>/</span>{isReports ? "Reports" : "Settings"}</div> : <div className="ws-search"><Icon name="search" /><input aria-label="Search projects, activity and team" placeholder="Search anything..." value={query} onChange={e => setQuery(e.target.value)} />{query && <Button variant="ghost" type="button" onClick={() => setQuery("")} aria-label="Clear search">×</Button>}</div>}
        <a className="ws-notification" href={isSubpage ? "/#activity" : "#activity"} aria-label="View recent activity"><Icon name="bell" /><i /></a>
        <div className="ws-user"><UserButton /><div><strong>{user?.fullName || user?.username || "Your workspace"}</strong><span>{user?.primaryEmailAddress?.emailAddress}</span></div></div>
        <SignOutButton redirectUrl={import.meta.env.VITE_CLERK_SIGN_IN_URL ?? "/sign-in"}><Button className="ws-signout" type="button">Sign out</Button></SignOutButton>
      </header>
      {isReports ? <div className="ws-content"><Reports /></div> : isSettings ? <div className="ws-content"><Settings /></div> : <div className="ws-content" id="dashboard">
        <div className="ws-page-heading"><div><h1>Dashboard</h1><p>Welcome back{user?.firstName ? `, ${user.firstName}` : ""}! Here’s what’s happening with your team today.</p></div><span className="ws-demo-label"><i /> Demo data</span></div>
        {query && <Alert variant="info" title="Search results">Showing results for “{query}”</Alert>}
        <div className="ws-stats">{[
          { title: "Revenue", value: "$128,430", growth: "12.5%", icon: "money", color: "purple" as const },
          { title: "Active Users", value: "24,893", growth: "18.2%", icon: "user", color: "blue" as const },
          { title: "Conversion Rate", value: "3.24%", growth: "0.8%", icon: "filter", color: "purple" as const },
          { title: "AI Tasks", value: "1,428", growth: "28.4%", icon: "bolt", color: "cyan" as const },
        ].map((stat, index) => (
          <StatCard
            key={stat.title}
            title={stat.title}
            value={stat.value}
            tone={stat.color}
            icon={<Icon name={stat.icon} />}
            change={`↑ ${stat.growth}`}
            comparison="vs last month"
            chart={index % 2 === 0
              ? [25, 47, 35, 64, 50, 74, 61, 88].map((height, i) => <i key={i} style={{ height: `${height}%` }} />)
              : <svg viewBox="0 0 120 60"><path d="M2 51C20 48 22 24 40 31S63 55 78 27 99 3 118 20" fill="none" stroke="currentColor" /></svg>}
          />
        ))}</div>
        <div className="ws-middle-grid">
          <Card className="ws-revenue" id="revenue"><div className="ws-revenue-heading"><CardHeader title="Revenue Overview" subtitle="Total revenue and growth trend over the last 12 months." /><label className="ws-sr-only" htmlFor="revenue-period">Revenue period</label><select id="revenue-period" value={period} onChange={e => setPeriod(e.target.value)}><option>Monthly</option><option>Previous year</option></select><div className="ws-revenue-total"><strong>↑ 24.6%</strong><span>Growth rate</span></div><div className="ws-revenue-total"><b>$1.54M</b><span>Total revenue</span></div></div><RevenueChart period={period} /></Card>
          <Card id="activity"><CardHeader title="Recent Activity" subtitle="Live updates from your team and system." action={<a href="#activity-list">View all <Icon name="arrow" /></a>} /><ul className="ws-activity" id="activity-list">{visibleActivities.map(a => <li key={a.text}><span className={`ws-activity-icon ${a.color}`}><Icon name={a.icon} /></span><div><p>{a.text}</p><time>{a.time}</time></div></li>)}</ul>{visibleActivities.length === 0 && <Alert variant="info" title="No matching activity">Try a different search.</Alert>}</Card>
        </div>
        <div className="ws-bottom-grid">
          <Card id="projects"><CardHeader title="Recent Projects" subtitle="Your latest projects and their status." action={<a href="#project-table">View all <Icon name="arrow" /></a>} /><div className="ws-project-filter"><label htmlFor="project-status">Status</label><select id="project-status" value={status} onChange={e => setStatus(e.target.value)}>{["All statuses", "In Progress", "Review", "Completed"].map(s => <option key={s}>{s}</option>)}</select></div><Table
              id="project-table"
              caption="Sample projects, status, progress, team and due dates"
              columns={projectColumns}
              data={visibleProjects}
              getRowKey={project => project.name}
              emptyMessage="No matching projects."
            /></Card>
          <Card id="team"><CardHeader title="Team Performance" subtitle="Task completion and contribution this month." action={<a href="#team-list">View all <Icon name="arrow" /></a>} /><ul className="ws-team" id="team-list">{visibleTeam.map(t => <li key={t.name}><Avatar initials={t.initials} color={t.color} /><div className="ws-team-name"><strong>{t.name}</strong><span>{t.role}</span></div><progress className={t.color} max={t.total} value={t.done} aria-label={`${t.name}: ${t.done} of ${t.total} tasks completed`} /><span className="ws-team-count">{t.done}/{t.total}</span><span className="ws-growth">↑ {t.growth}%</span></li>)}</ul>{visibleTeam.length === 0 && <Alert variant="info" title="No matching team members">Try a different search.</Alert>}</Card>
        </div>
        <footer className="ws-connection" id="connection"><div><span className="ws-connection-dot" /><span>Clerk session connected</span><span className="ws-connection-note">Dashboard figures are sample data.</span></div><Button type="button" onClick={() => void verifyApiSession()} disabled={checking}>{checking ? "Checking API…" : "Verify API session"}</Button>{apiMessage && <Alert variant={apiError ? "error" : "info"} title={apiError ? "API verification failed" : "API session verified"} onClose={() => setApiMessage("")}>{apiMessage}</Alert>}</footer>
      </div>}
    </div>
  </div>;
}
