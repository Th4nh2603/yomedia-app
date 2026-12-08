import { Link, useLocation } from "react-router";
import { useAuth, useUser } from "@clerk/react";
import { useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Alert } from "../../components/ui/Alert";
import { Card, CardHeader } from "../../components/ui/Card";
import { StatCard } from "../../components/ui/StatCard";
import { Table } from "../../components/ui/Table";
import type { TableColumn } from "../../components/ui/Table";
import { Icon, WorkspaceLayout } from "../../components/workspace/WorkspaceLayout";
import Settings from "../settings";
import Reports from "../reports";
import { workspaceStyles } from "../../components/workspace/workspaceStyles";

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
function Avatar({ initials, color = "purple" }: { initials: string; color?: string }) {
  return <span className={`${workspaceStyles.wsAvatar} ${color}`} aria-hidden="true">{initials}</span>;
}
const projectColumns: readonly TableColumn<Project>[] = [
  {
    key: "name",
    header: "Project",
    render: project => (
      <div className={workspaceStyles.wsProjectName}>
        <span className={`${workspaceStyles.wsProjectIcon} ${project.color}`}><Icon name={project.name.includes("AI") ? "spark" : "report"} /></span>
        <div><strong>{project.name}</strong><span>{project.category}</span></div>
      </div>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: project => <span className={`${workspaceStyles.wsStatus} ${project.status === "Completed" ? "green" : project.status === "Review" ? "amber" : "blue"}`}>{project.status}</span>,
  },
  {
    key: "progress",
    header: "Progress",
    render: project => (
      <>
        <span className={workspaceStyles.wsProgressValue}>{project.progress}%</span>
        <progress className={project.status === "Completed" ? "green" : project.color} max="100" value={project.progress} aria-label={`${project.name} progress`} />
      </>
    ),
  },
  {
    key: "team",
    header: "Team",
    render: project => <div className={workspaceStyles.wsAvatarStack}><Avatar initials="SC" /><Avatar initials="JW" color="blue" /><Avatar initials="ER" color="pink" /><span>{project.team}</span></div>,
  },
  { key: "due", header: "Due Date", className: workspaceStyles.wsDue, render: project => project.due },
];
function RevenueChart({ period }: { period: string }) {
  const points = period === "Monthly" ? [160, 140, 151, 126, 138, 112, 97, 107, 75, 55, 87, 70] : [174, 161, 167, 143, 151, 124, 113, 123, 95, 74, 93, 63];
  const line = points.map((y, i) => `${i * 68},${y}`).join(" ");
  return <div className={workspaceStyles.wsChart} role="img" aria-label={`${period} sample revenue trend from January to December. Revenue rises overall across the year.`}>
    <div className={workspaceStyles.wsChartLegend}><span><i />Revenue</span><span><i />Previous period</span></div>
    <div className={workspaceStyles.wsChartBody}><div className={workspaceStyles.wsChartScale}>{["$200K", "$150K", "$100K", "$50K", "$0"].map(v => <span key={v}>{v}</span>)}</div>
      <div className={workspaceStyles.wsChartPlot}><svg viewBox="0 0 748 200" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="ws-revenue-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#9865ff" stopOpacity=".3" /><stop offset="1" stopColor="#9865ff" stopOpacity=".02" /></linearGradient></defs>
        {[0, 50, 100, 150, 199].map(y => <line key={y} x1="0" x2="748" y1={y} y2={y} stroke="#243044" strokeWidth="1" />)}
        {points.map((_, i) => <line key={i} x1={i * 68} x2={i * 68} y1="0" y2="200" stroke="#243044" strokeWidth="1" />)}
        <polygon points={`0,200 ${line} 748,200`} fill="url(#ws-revenue-fill)" />
        <polyline points="0,189 68,163 136,166 204,170 272,148 340,153 408,166 476,136 544,140 612,115 680,134 748,118" fill="none" stroke="#7d8dbb" strokeDasharray="4 4" />
        <polyline points={line} fill="none" stroke="#a576ff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {points.map((y, i) => <circle key={i} cx={i * 68} cy={y} r={i === 9 ? 5 : 3} fill="#e3d5ff" stroke="#9865ff" strokeWidth="2" />)}
      </svg><div className={workspaceStyles.wsChartMonths}>{"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ").map(m => <span key={m}>{m}</span>)}</div></div>
    </div>
  </div>;
}

export default function Workspace({ page = "dashboard", hasUploads = false }: { page?: "dashboard" | "settings" | "reports"; hasUploads?: boolean }) {
  const isSettings = page === "settings";
  const isReports = page === "reports";
  const isSubpage = isSettings || isReports;
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const [query, setQuery] = useState("");
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  const [activeNav, setActiveNav] = useState(isReports ? "Reports" : isSettings ? "Settings" : hash === "#projects" ? "Projects" : "Dashboard");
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
  return <WorkspaceLayout
    navigation={closeMenu => <>
      <nav>{nav.map(([label, icon, target]) => {
        const destination = label === "Settings" ? "/settings" : label === "Reports" ? "/reports" : `${isSubpage ? "/" : ""}#${target}`;
        const onClick = () => {
          setActiveNav(label);
          closeMenu();
          if (label === "Tasks") setStatus("In Progress");
          else if (label === "Projects") setStatus("All statuses");
        };
        const link = {
          className: activeNav === label ? "active" : "",
          "aria-current": activeNav === label ? "location" as const : undefined,
          onClick,
          children: <><Icon name={icon} /><span>{label}</span>{label === "Messages" && <span className={workspaceStyles.wsBadge}>3</span>}</>,
        };
        return destination.startsWith("#")
          ? <a key={label} href={destination} {...link} />
          : <Link key={label} to={destination} {...link} />;
      })}</nav>
      {hasUploads && <nav aria-label="Files"><Link to="/uploads" onClick={closeMenu}><Icon name="project" /><span>Upload files</span></Link></nav>}
    </>}
    sidebarFooter={<div className={workspaceStyles.wsSidebarNote}><Icon name="spark" /><h3>Your next big idea.</h3><p>A little focus. A fresh perspective. Make it happen here.</p><Link to="/#projects">Explore projects <Icon name="arrow" /></Link></div>}
    toolbar={<>
      {isSubpage ? <div className={workspaceStyles.wsSettingsBreadcrumb}><Link to="/">Workspace</Link><span>/</span>{isReports ? "Reports" : "Settings"}</div> : <div className={workspaceStyles.wsSearch}><Icon name="search" /><input aria-label="Search projects, activity and team" placeholder="Search anything..." value={query} onChange={e => setQuery(e.target.value)} />{query && <Button variant="ghost" type="button" onClick={() => setQuery("")} aria-label="Clear search">×</Button>}</div>}
      <Link className={workspaceStyles.wsNotification} to={isSubpage ? "/#activity" : "#activity"} aria-label="View recent activity"><Icon name="bell" /><i /></Link>
    </>}
  >
      {isReports ? <div className={workspaceStyles.wsContent}><Reports /></div> : isSettings ? <div className={workspaceStyles.wsContent}><Settings /></div> : <div className={workspaceStyles.wsContent} id="dashboard">
        <div className={workspaceStyles.wsPageHeading}><div><h1>Dashboard</h1><p>Welcome back{user?.firstName ? `, ${user.firstName}` : ""}! Here’s what’s happening with your team today.</p></div><span className={workspaceStyles.wsDemoLabel}><i /> Demo data</span></div>
        {query && <Alert variant="info" title="Search results">Showing results for “{query}”</Alert>}
        <div className={workspaceStyles.wsStats}>{[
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
              ? ["h-[25%]", "h-[47%]", "h-[35%]", "h-[64%]", "h-1/2", "h-[74%]", "h-[61%]", "h-[88%]"].map(height => <i key={height} className={height} />)
              : <svg viewBox="0 0 120 60"><path d="M2 51C20 48 22 24 40 31S63 55 78 27 99 3 118 20" fill="none" stroke="currentColor" /></svg>}
          />
        ))}</div>
        <div className={workspaceStyles.wsMiddleGrid}>
          <Card className="ws-revenue" id="revenue"><div className={workspaceStyles.wsRevenueHeading}><CardHeader title="Revenue Overview" subtitle="Total revenue and growth trend over the last 12 months." /><label className={workspaceStyles.wsSrOnly} htmlFor="revenue-period">Revenue period</label><select id="revenue-period" value={period} onChange={e => setPeriod(e.target.value)}><option>Monthly</option><option>Previous year</option></select><div className={workspaceStyles.wsRevenueTotal}><strong>↑ 24.6%</strong><span>Growth rate</span></div><div className={workspaceStyles.wsRevenueTotal}><b>$1.54M</b><span>Total revenue</span></div></div><RevenueChart period={period} /></Card>
          <Card id="activity"><CardHeader title="Recent Activity" subtitle="Live updates from your team and system." action={<a href="#activity-list">View all <Icon name="arrow" /></a>} /><ul className={workspaceStyles.wsActivity} id="activity-list">{visibleActivities.map(a => <li key={a.text}><span className={`${workspaceStyles.wsActivityIcon} ${a.color}`}><Icon name={a.icon} /></span><div><p>{a.text}</p><time>{a.time}</time></div></li>)}</ul>{visibleActivities.length === 0 && <Alert variant="info" title="No matching activity">Try a different search.</Alert>}</Card>
        </div>
        <div className={workspaceStyles.wsBottomGrid}>
          <Card id="projects"><CardHeader title="Recent Projects" subtitle="Your latest projects and their status." action={<a href="#project-table">View all <Icon name="arrow" /></a>} /><div className={workspaceStyles.wsProjectFilter}><label htmlFor="project-status">Status</label><select id="project-status" value={status} onChange={e => setStatus(e.target.value)}>{["All statuses", "In Progress", "Review", "Completed"].map(s => <option key={s}>{s}</option>)}</select></div><Table
              id="project-table"
              caption="Sample projects, status, progress, team and due dates"
              columns={projectColumns}
              data={visibleProjects}
              getRowKey={project => project.name}
              emptyMessage="No matching projects."
            /></Card>
          <Card id="team"><CardHeader title="Team Performance" subtitle="Task completion and contribution this month." action={<a href="#team-list">View all <Icon name="arrow" /></a>} /><ul className={workspaceStyles.wsTeam} id="team-list">{visibleTeam.map(t => <li key={t.name}><Avatar initials={t.initials} color={t.color} /><div className={workspaceStyles.wsTeamName}><strong>{t.name}</strong><span>{t.role}</span></div><progress className={t.color} max={t.total} value={t.done} aria-label={`${t.name}: ${t.done} of ${t.total} tasks completed`} /><span className={workspaceStyles.wsTeamCount}>{t.done}/{t.total}</span><span className={workspaceStyles.wsGrowth}>↑ {t.growth}%</span></li>)}</ul>{visibleTeam.length === 0 && <Alert variant="info" title="No matching team members">Try a different search.</Alert>}</Card>
        </div>
        <footer className={workspaceStyles.wsConnection} id="connection"><div><span className={workspaceStyles.wsConnectionDot} /><span>Clerk session connected</span><span className={workspaceStyles.wsConnectionNote}>Dashboard figures are sample data.</span></div><Button type="button" onClick={() => void verifyApiSession()} disabled={checking}>{checking ? "Checking API…" : "Verify API session"}</Button>{apiMessage && <Alert variant={apiError ? "error" : "info"} title={apiError ? "API verification failed" : "API session verified"} onClose={() => setApiMessage("")}>{apiMessage}</Alert>}</footer>
      </div>}
  </WorkspaceLayout>;
}
