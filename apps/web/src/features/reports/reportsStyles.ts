export const reportsStyles = {
  reportsPage: "min-w-[0]",
  reportsToolbar: "flex justify-between items-center gap-[18px] [margin:24px_0_18px] [&_p]:[margin:7px_0_0] [&_p]:text-[14px] " +
    "until600:items-start until600:flex-col",
  reportsKicker: "text-[color:var(--ws-muted)] text-[10px] tracking-[1.8px]",
  reportsPeriods: "flex gap-[5px] [padding:4px] [border:1px_solid_var(--ws-border)] rounded-[11px] " +
    "[&_.ui-button]:[padding-inline:15px]",
  reportsStats: "mt-[20px] [&_.ui-stat-card]:flex [&_.ui-stat-card]:flex-col [&_.ui-stat-card]:justify-center",
  reportsOverview: "grid grid-cols-[minmax(0,_1.6fr)_minmax(0,_1fr)] gap-[20px] mt-[20px] until1100:grid-cols-[1fr]",
  reportsDetails: "grid grid-cols-[minmax(0,_1.6fr)_minmax(0,_1fr)] gap-[20px] mt-[20px] until1100:grid-cols-[1fr] " +
    "until600:[&_.ui-card-header]:flex-wrap",
  reportsLegend: "flex items-center gap-[7px] text-[color:var(--ws-muted)] text-[11px] whitespace-nowrap [&_i]:w-[8px] " +
    "[&_i]:h-[8px] [&_i]:rounded-[50%] [&_i]:bg-[#9865ff]",
  reportsBars: "flex gap-[18px] h-[230px] [padding:20px_8px_0] until600:gap-[7px] until600:[padding-inline:0] until600:h-[200px]",
  reportsBarColumn: "flex-1 min-w-[0] flex flex-col items-center gap-[10px] text-[color:var(--ws-muted)] text-[11px] " +
    "until600:text-[9px]",
  reportsBarTrack: "flex items-end flex-1 w-full max-w-[65px] [border-bottom:1px_solid_var(--ws-border)] [&_i]:w-full " +
    "[&_i]:[background:linear-gradient(#a486ff,_#6846cf55)] [&_i]:[border-radius:6px_6px_0_0]",
  reportsEngagement: "[margin:20px_0] [&>div]:flex [&>div]:justify-between [&>div]:items-center [&>div]:gap-[15px] " +
    "[&>div]:[padding:18px_0] [&>div]:[border-bottom:1px_solid_var(--ws-border)] [&_dt]:text-[12px] " +
    "[&_dt]:text-[color:var(--ws-muted)] [&_dd]:[margin:0] [&_dd]:font-[600] [&_dd]:text-[17px]",
  reportsNote: "text-[color:var(--ws-muted)] text-[11px] leading-[1.7] [margin:14px_0_0]",
  reportsEvents: "[padding:0] [margin:0] list-none [&_li]:flex [&_li]:items-center [&_li]:gap-[12px] [&_li]:[padding:14px_0] " +
    "[&_li]:[border-bottom:1px_solid_var(--ws-border)] [&_li:last-child]:[border-bottom:0] [&_li>div]:flex-1 " +
    "[&_li>div]:min-w-[0] [&_li>div]:[overflow-wrap:anywhere] [&_strong]:text-[12px] [&_strong]:font-[500] " +
    "[&_p]:[margin:4px_0] [&_p]:text-[11px] [&_li>div>span]:text-[color:var(--ws-muted)] [&_li>div>span]:text-[10px] " +
    "[&_.ws-status]:shrink-0 until600:[&_.ws-avatar]:hidden",
};
