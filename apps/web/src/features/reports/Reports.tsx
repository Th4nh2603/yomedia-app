import { useState } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { StatCard } from "../../components/ui/StatCard";
import { Table } from "../../components/ui/Table";
import type { TableColumn } from "../../components/ui/Table";
import { reportsStyles } from "./reportsStyles";
import { workspaceStyles } from "../../components/workspace/workspaceStyles";
import { uiStyles } from "../../components/ui/uiStyles";

const periods = [7, 30, 90] as const;
type Period = (typeof periods)[number];
const samples = {
  7: { users: 1248, views: [820, 940, 760, 1120, 1380, 1060, 1540], clicks: 2350, duration: "4m 12s", labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] },
  30: { users: 4820, views: [3840, 4360, 5120, 6080], clicks: 8640, duration: "4m 38s", labels: ["Week 1", "Week 2", "Week 3", "Week 4"] },
  90: { users: 12640, views: [16400, 19400, 22800], clicks: 24360, duration: "4m 51s", labels: ["Month 1", "Month 2", "Month 3"] },
} satisfies Record<Period, { users: number; views: number[]; clicks: number; duration: string; labels: string[] }>;

type PageRow = { path: string; views: number; clicks: number; duration: string };
const columns: readonly TableColumn<PageRow>[] = [
  { key: "page", header: "Page", render: row => <strong>{row.path}</strong> },
  { key: "views", header: "Page views", render: row => row.views.toLocaleString("en-US") },
  { key: "clicks", header: "Clicks", render: row => row.clicks.toLocaleString("en-US") },
  { key: "time", header: "Avg. time", render: row => row.duration },
];
const recentActivity = [
  { user: "Alex Carter", initials: "AC", action: "Viewed Dashboard", page: "/", type: "Page view", minutes: 2 },
  { user: "Sarah Chen", initials: "SC", action: "Opened project details", page: "/#projects", type: "Click", minutes: 8 },
  { user: "James Wilson", initials: "JW", action: "Viewed Reports", page: "/reports", type: "Page view", minutes: 14 },
  { user: "Emily Rodriguez", initials: "ER", action: "Changed appearance to light", page: "/settings", type: "Click", minutes: 26 },
  { user: "Michael Park", initials: "MP", action: "Viewed Settings", page: "/settings", type: "Page view", minutes: 42 },
];

export default function Reports() {
  const [period, setPeriod] = useState<Period>(30);
  const [eventType, setEventType] = useState("All events");
  const data = samples[period];
  const totalViews = data.views.reduce((sum, value) => sum + value, 0);
  const pageViews = [Math.floor(totalViews * .46), Math.floor(totalViews * .28), Math.floor(totalViews * .16)];
  const pageClicks = [Math.floor(data.clicks * .4), Math.floor(data.clicks * .35), Math.floor(data.clicks * .15)];
  const pages = ["/", "/#projects", "/reports", "/settings"].map((path, index) => ({
    path,
    views: pageViews[index] ?? totalViews - pageViews.reduce((sum, n) => sum + n, 0),
    clicks: pageClicks[index] ?? data.clicks - pageClicks.reduce((sum, n) => sum + n, 0),
    duration: ["5m 24s", "3m 48s", "2m 16s", "1m 42s"][index],
  }));
  const events = recentActivity.filter(event => eventType === "All events" || event.type === eventType);
  return <div className={reportsStyles.reportsPage}>
    <div className={workspaceStyles.wsPageHeading}><div><h1>Reports</h1><p>Understand how people move through your workspace.</p></div><span className={workspaceStyles.wsDemoLabel}><i /> Demo data</span></div>
    <div className={reportsStyles.reportsToolbar}><div><span className={reportsStyles.reportsKicker}>USER BEHAVIOR</span><p>Activity overview · Last {period} days</p></div><div className={reportsStyles.reportsPeriods} role="group" aria-label="Report time range">{periods.map(days => <Button key={days} variant={period === days ? "primary" : "ghost"} aria-pressed={period === days} onClick={() => setPeriod(days)}>{days} days</Button>)}</div></div>
    <Alert variant="info" title="Preview with sample data">These reports use fictional users and events. No user behavior is being recorded.</Alert>
    <div className={`${workspaceStyles.wsStats} ${reportsStyles.reportsStats}`} aria-live="polite">
      <StatCard title="Active users" value={data.users.toLocaleString("en-US")} tone="purple" comparison={`in the last ${period} days`} />
      <StatCard title="Page views" value={totalViews.toLocaleString("en-US")} tone="blue" comparison="total page visits" />
      <StatCard title="Clicks" value={data.clicks.toLocaleString("en-US")} tone="cyan" comparison="interactions with controls" />
      <StatCard title="Avg. session time" value={data.duration} tone="purple" comparison="time spent per session" />
    </div>
    <div className={reportsStyles.reportsOverview}>
      <Card><CardHeader title="Activity over time" subtitle={`Sample page views across the last ${period} days.`} action={<span className={reportsStyles.reportsLegend}><i />Page views</span>} />
        <div className={reportsStyles.reportsBars} role="img" aria-label={data.labels.map((label, index) => `${label}: ${data.views[index].toLocaleString("en-US")} page views`).join("; ")}>
          {data.views.map((views, index) => <div className={reportsStyles.reportsBarColumn} key={`${period}-${index}`}><span>{views.toLocaleString("en-US")}</span><div className={reportsStyles.reportsBarTrack}><i style={{ height: `${views / Math.max(...data.views) * 100}%` }} /></div><span>{data.labels[index]}</span></div>)}
        </div>
      </Card>
      <Card><CardHeader title="Engagement snapshot" subtitle="A closer look at the selected period." /><dl className={reportsStyles.reportsEngagement}><div><dt>Views per active user</dt><dd>{(totalViews / data.users).toFixed(1)}</dd></div><div><dt>Clicks per active user</dt><dd>{(data.clicks / data.users).toFixed(1)}</dd></div><div><dt>Most visited page</dt><dd>Dashboard</dd></div></dl><p className={reportsStyles.reportsNote}>Use page views and interactions together to understand which areas attract attention.</p></Card>
    </div>
    <div className={reportsStyles.reportsDetails}>
      <Card><CardHeader title="Top pages" subtitle="Where users spend their time." /><Table caption={`Sample page views, clicks and average time over ${period} days`} columns={columns} data={pages} getRowKey={row => row.path} /></Card>
      <Card><CardHeader title="Recent activity" subtitle="Fictional events from the selected period." action={<><label className={uiStyles.uiSrOnly} htmlFor="report-event-type">Event type</label><select id="report-event-type" value={eventType} onChange={event => setEventType(event.target.value)}><option>All events</option><option>Page view</option><option>Click</option></select></>} /><ul className={reportsStyles.reportsEvents}>{events.map(event => <li key={event.user}><span className={workspaceStyles.wsAvatar}>{event.initials}</span><div><strong>{event.user}</strong><p>{event.action}</p><span>{event.page} · {event.minutes} min ago</span></div><span className={`${workspaceStyles.wsStatus} ${event.type === "Click" ? "amber" : "blue"}`}>{event.type}</span></li>)}</ul><p className={reportsStyles.reportsNote} aria-live="polite">{events.length} sample events shown · Times are illustrative.</p></Card>
    </div>
  </div>;
}
