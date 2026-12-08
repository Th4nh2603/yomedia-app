export const uiStyles = {
  uiButton: "ui-button min-h-[36px] [padding:7px_10px] border border-solid [border-color:var(--button-border,transparent)] rounded-[8px] text-[11px] " +
    "font-[500] cursor-pointer [&:disabled]:cursor-wait [&:disabled]:opacity-[.65] " +
    "[&:focus-visible]:[outline:2px_solid_#a390ff] [&:focus-visible]:[outline-offset:4px]",
  uiButtonSecondary: "bg-[#172237] text-[#c9d6ef] [--button-border:var(--ws-border,_#233044)] [&:hover:not(:disabled)]:bg-[#22314b] " +
    "[[data-theme=light]_&]:bg-[#edf2fc] [[data-theme=light]_&]:text-[#304466] " +
    "[[data-theme=light]_&:hover:not(:disabled)]:bg-[#e0e8f9]",
  uiButtonPrimary: "bg-[#587cf5] text-white [&:hover:not(:disabled)]:bg-[#6b8cff] [[data-theme=light]_&]:bg-[#3159dc] " +
    "[[data-theme=light]_&:hover:not(:disabled)]:bg-[#2549bd]",
  uiButtonGhost: "bg-transparent text-[color:inherit] [&.ui-button]:border-0 [&.ui-button]:border-current",
  uiCard: "ui-card [&_a:focus-visible]:[outline:2px_solid_#a390ff] [&_a:focus-visible]:[outline-offset:4px] " +
    "text-[color:var(--ws-text,_#f1f4fc)] min-w-[0] [padding:19px_20px] [border:1px_solid_var(--ws-border,_#233044)] " +
    "rounded-[14px] [background:linear-gradient(115deg,_#131d2b,_#101927_65%)] [&_a]:no-underline " +
    "until720:[padding:18px_15px] [[data-theme=light]_&]:[background:linear-gradient(115deg,_#ffffff,_#fcfdff)]",
  uiStatCard: "ui-stat-card text-[color:var(--ws-text,_#f1f4fc)] relative overflow-hidden [border:1px_solid_#7856bd] " +
    "rounded-[14px] [padding:18px_20px] min-h-[158px] " +
    "[background:radial-gradient(ellipse_at_top_left,_#7054bc44,_transparent_90%),_linear-gradient(155deg,_#252d51,_#101a2b)] " +
    "[box-shadow:inset_0_1px_1px_#ffffff20] [&.blue]:[border-color:#4278ac] " +
    "[&.blue]:[background:radial-gradient(ellipse_at_top_right,_#527fdb44,_transparent_90%),_linear-gradient(155deg,_#153758,_#101a2b)] " +
    "[&.cyan]:[border-color:#377c9d] " +
    "[&.cyan]:[background:radial-gradient(ellipse_at_top_left,_#389eb344,_transparent_90%),_linear-gradient(155deg,_#153247,_#101a2b)] " +
    "[&.blue_.ui-stat-card-icon]:[background:linear-gradient(140deg,_#4eb7ec88,_#3167a955)] " +
    "[&.cyan_.ui-stat-card-icon]:[background:linear-gradient(140deg,_#4eb7ec88,_#3167a955)] [&_p]:text-[13px] " +
    "[&_p]:[margin:0_0_4px] [&_p]:text-[#c8d5f2] [&>strong]:block [&>strong]:relative [&>strong]:z-[1] " +
    "[&>strong]:text-[clamp(23px,_2.2vw,_32px)] [&>strong]:tracking-[-.5px] [&>strong]:text-[#d7e1ff] " +
    "[&.cyan_.ui-stat-card-chart_i]:[background:linear-gradient(#4bc0de,_#4bc0de00)] from1550:min-h-[174px] " +
    "until1250:[padding:16px] until720:min-h-[160px] until720:[&>strong]:text-[26px] until380:[padding:13px] " +
    "until380:[&>strong]:text-[23px] " +
    "[[data-theme=light]_&]:[background:radial-gradient(ellipse_at_top_left,_#e6dcff,_transparent_90%),_linear-gradient(155deg,_#f5f0ff,_#fff)] " +
    "[[data-theme=light]_&]:[border-color:#c9b8eb] [[data-theme=light]_&]:[box-shadow:inset_0_1px_#fff] " +
    "[[data-theme=light]_&.blue]:[background:radial-gradient(ellipse_at_top_right,_#d6e6ff,_transparent_90%),_linear-gradient(155deg,_#eaf4ff,_#fff)] " +
    "[[data-theme=light]_&.blue]:[border-color:#b4cdef] " +
    "[[data-theme=light]_&.cyan]:[background:radial-gradient(ellipse_at_top_left,_#d6f0f6,_transparent_90%),_linear-gradient(155deg,_#eaf8fb,_#fff)] " +
    "[[data-theme=light]_&.cyan]:[border-color:#b0d8e1] [[data-theme=light]_&_p]:text-[#4b5f80] " +
    "[[data-theme=light]_&>strong]:text-[#172641] [[data-theme=light]_&.blue_.ui-stat-card-icon]:text-[#205187] " +
    "[[data-theme=light]_&.cyan_.ui-stat-card-icon]:text-[#205187]",
  uiTable: "text-[color:var(--ws-text,_#f1f4fc)] border-collapse w-full text-left text-[11px] [&_th]:[padding:9px] " +
    "[&_th]:bg-[#1c273b] [&_th]:font-[500] [&_th]:text-[#d0dcf5] [&_th]:whitespace-nowrap " +
    "[&_th:first-child]:[border-radius:6px_0_0_6px] [&_th:last-child]:[border-radius:0_6px_6px_0] [&_td]:[padding:9px] " +
    "[&_td]:[border-bottom:1px_solid_#24304480] [&_tbody_tr:last-child_td]:[border-bottom:0] " +
    "from1550:[&_td]:[padding-block:12px] [[data-theme=light]_&_th]:bg-[#edf1f9] " +
    "[[data-theme=light]_&_th]:text-[#33476a] [[data-theme=light]_&_td]:[border-bottom-color:#e5eaf2]",
  uiSrOnly: "absolute w-[1px] h-[1px] [padding:0] [margin:-1px] overflow-hidden [clip-path:inset(50%)] whitespace-nowrap " +
    "[border:0]",
  uiStatCardIcon: "ui-stat-card-icon grid place-items-center w-[38px] h-[38px] rounded-[50%] " +
    "[background:linear-gradient(140deg,_#9974e180,_#53378455)] text-[#ede6ff] mb-[10px] " +
    "[[data-theme=light]_&]:text-[#52318f]",
  uiStatCardChange: "flex items-center gap-[15px] mt-[7px] relative z-[1] [&>span]:text-[#4cf4a3] [&>span]:font-[600] " +
    "[&_small]:text-[11px] [&_small]:text-[color:var(--ws-muted,_#a4b4d2)] until1250:gap-[7px] " +
    "until1250:[&_small]:text-[9px] until380:flex-wrap until380:gap-[2px_7px] " +
    "[[data-theme=light]_&>span]:text-[#08764d]",
  uiStatCardChart: "ui-stat-card-chart absolute w-[30%] h-[66px] right-[20px] bottom-[44px] flex items-end gap-[5px] text-[#6dbaff] " +
    "opacity-[.9] [&_i]:flex-1 [&_i]:[border-radius:3px_3px_0_0] " +
    "[&_i]:[background:linear-gradient(#9c75f5,_#9c75f500)] [&_svg]:w-full [&_svg]:h-full until1250:right-[12px] " +
    "until1250:w-[27%]",
  uiCardHeader: "ui-card-header flex items-center justify-between gap-[10px] mb-[12px] [&_h2]:[margin:0_0_4px] [&_h2]:text-[17px] " +
    "[&_h2]:tracking-[-.3px] [&_h2]:font-[650] [&_p]:[margin:0] [&_p]:text-[color:var(--ws-muted,_#a4b4d2)] " +
    "[&_p]:text-[12px] [&_p]:leading-[1.5] [&>a]:flex [&>a]:items-center [&>a]:gap-[5px] [&>a]:whitespace-nowrap " +
    "[&>a]:text-[#68aaff] [&>a]:text-[11px] [&>a:hover]:underline [&>a_svg]:w-[14px] [&>a_svg]:h-[14px] " +
    "[[data-theme=light]_&>a]:text-[#3159dc]",
  uiTableScroll: "overflow-x-auto until720:[&_table]:min-w-[600px]",
};
