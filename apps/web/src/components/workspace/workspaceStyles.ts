export const workspaceStyles = {
  wsShell: "[--ws-bg:#0a111d] [--ws-panel:#101a29] [--ws-border:#233044] [--ws-text:#f1f4fc] [--ws-muted:#a4b4d2] min-h-svh " +
    "grid grid-cols-[236px_minmax(0,_1fr)] " +
    "[background:radial-gradient(ellipse_at_85%_0%,_#18243a55,_transparent_50%),_var(--ws-bg)] " +
    "text-[color:var(--ws-text)] text-[13px] [&_:where(a)]:text-[inherit] [&_:where(a)]:no-underline " +
    "[&_button]:[font-family:inherit] [&_button]:[font-size:inherit] [&_button]:[font-style:inherit] [&_button]:[line-height:inherit] [&_button]:min-h-[36px] [&_button]:font-[500] [&_select]:[font-family:inherit] [&_select]:[font-size:inherit] [&_select]:[font-style:inherit] [&_select]:[line-height:inherit] " +
    "[&_select]:bg-[#141f30] [&_select]:text-[color:var(--ws-text)] [&_select]:[border:1px_solid_#2a374b] " +
    "[&_select]:rounded-[9px] [&_select]:[padding:9px_11px] [&_select]:text-[11px] [&_select]:cursor-pointer " +
    "[&_button:focus-visible]:[outline:2px_solid_#a390ff] [&_button:focus-visible]:[outline-offset:4px] " +
    "[&_a:focus-visible]:[outline:2px_solid_#a390ff] [&_a:focus-visible]:[outline-offset:4px] " +
    "[&_select:focus-visible]:[outline:2px_solid_#a390ff] [&_select:focus-visible]:[outline-offset:4px] " +
    "[&_input:focus-visible]:[outline:2px_solid_#a390ff] [&_input:focus-visible]:[outline-offset:4px] " +
    "[&_[id]]:[scroll-margin-top:24px] [&_.ws-search_input:focus]:[outline:none] " +
    "[&_.ws-search_input:focus]:[box-shadow:none] [&_progress]:block [&_progress]:appearance-none [&_progress]:h-[6px] " +
    "[&_progress]:w-full [&_progress]:min-w-[70px] [&_progress]:[border:0] [&_progress]:rounded-[5px] " +
    "[&_progress]:overflow-hidden [&_progress]:bg-[#26334b] [&_progress]:[accent-color:#8d62f4] " +
    "[&_progress::-webkit-progress-bar]:bg-[#26334b] [&_progress::-webkit-progress-bar]:rounded-[5px] " +
    "[&_progress::-webkit-progress-value]:bg-[#8d62f4] [&_progress::-webkit-progress-value]:rounded-[5px] " +
    "[&_progress::-moz-progress-bar]:bg-[#8d62f4] [&_progress::-moz-progress-bar]:rounded-[5px] " +
    "[&_progress.blue::-webkit-progress-value]:bg-[#5799ff] [&_progress.blue::-moz-progress-bar]:bg-[#5799ff] " +
    "[&_progress.pink::-webkit-progress-value]:bg-[#f27abb] [&_progress.pink::-moz-progress-bar]:bg-[#f27abb] " +
    "[&_progress.green::-webkit-progress-value]:bg-[#4ce0ad] [&_progress.green::-moz-progress-bar]:bg-[#4ce0ad] " +
    "until1250:grid-cols-[205px_minmax(0,_1fr)] until720:grid-cols-[minmax(0,_1fr)] [&_.settings-switch]:inline-flex " +
    "[&_.settings-switch]:items-center [&_.settings-switch]:shrink-0 [&_.settings-switch]:w-[42px] " +
    "[&_.settings-switch]:h-[24px] [&_.settings-switch]:min-h-[24px] [&_.settings-switch]:[padding:3px] " +
    "[&_.settings-switch]:[border:1px_solid_#475572] [&_.settings-switch]:rounded-[20px] " +
    "[&_.settings-switch]:bg-[#27344c] [&_.settings-switch.is-on]:bg-[#7954e8] " +
    "[&_.settings-switch.is-on]:[border-color:#9d7bfc] [[data-theme=light]_&]:[--ws-bg:#f4f6fb] " +
    "[[data-theme=light]_&]:[--ws-panel:#ffffff] [[data-theme=light]_&]:[--ws-border:#dce3ee] " +
    "[[data-theme=light]_&]:[--ws-text:#172641] [[data-theme=light]_&]:[--ws-muted:#53657f] " +
    "[[data-theme=light]_&]:[background:radial-gradient(ellipse_at_85%_0%,_#e8eaff,_transparent_50%),_var(--ws-bg)] " +
    "[[data-theme=light]_&_select]:bg-[#fff] [[data-theme=light]_&_select]:text-[#172641] " +
    "[[data-theme=light]_&_select]:[border-color:#ced8e6] [[data-theme=light]_&_progress]:bg-[#e3e9f3] " +
    "[[data-theme=light]_&_progress::-webkit-progress-bar]:bg-[#e3e9f3]",
  wsIcon: "ws-icon w-[21px] h-[21px] flex-none",
  wsSidebar: "sticky top-[0] h-[100svh] [padding:25px_16px] [border-right:1px_solid_var(--ws-border)] flex flex-col " +
    "[background:linear-gradient(120deg,_#111a29,_#0b121e_65%)] [&_nav]:grid [&_nav]:gap-[8px] [&_nav_a]:flex " +
    "[&_nav_a]:items-center [&_nav_a]:gap-[17px] [&_nav_a]:[padding:12px_14px] [&_nav_a]:text-[#bdccec] " +
    "[&_nav_a]:min-h-[44px] [&_nav_a]:[border:1px_solid_transparent] [&_nav_a]:rounded-[11px] " +
    "[&_nav_a]:[transition:background_.15s] [&_nav_a:hover]:bg-[#ffffff07] [&_nav_a:hover]:text-white " +
    "[&_nav_a.active]:text-[#fff] [&_nav_a.active]:[border-color:#6558cb80] " +
    "[&_nav_a.active]:[background:linear-gradient(115deg,_#373064,_#273d96)] " +
    "[&_nav_a.active]:[box-shadow:inset_0_1px_#ffffff0b] [&_nav_a.active_.ws-icon]:[padding:4px] " +
    "[&_nav_a.active_.ws-icon]:w-[28px] [&_nav_a.active_.ws-icon]:h-[28px] [&_nav_a.active_.ws-icon]:[margin:-4px] " +
    "[&_nav_a.active_.ws-icon]:rounded-[7px] " +
    "[&_nav_a.active_.ws-icon]:[background:linear-gradient(135deg,_#6e4cf7,_#435ef1)] until980:[padding-inline:12px] " +
    "until980:[&_nav_a]:gap-[12px] until720:fixed until720:left-[0] until720:top-[0] until720:w-[236px] " +
    "until720:z-[30] until720:[transform:translateX(-100%)] until720:[transition:transform_.2s_ease] " +
    "until720:overflow-y-auto until720:[&.is-open]:[transform:translateX(0)] " +
    "until720:[&:not(.is-open)]:[visibility:hidden] " +
    "[[data-theme=light]_&]:[background:linear-gradient(120deg,_#ffffff,_#f5f7fc)] " +
    "[[data-theme=light]_&_nav_a]:text-[#53657f] [[data-theme=light]_&_nav_a:hover]:bg-[#e9edf8] " +
    "[[data-theme=light]_&_nav_a:hover]:text-[#172641] [[data-theme=light]_&_nav_a.active]:text-[#fff] " +
    "[[data-theme=light]_&_nav_a.active]:[background:linear-gradient(115deg,_#6250bc,_#3659c7)]",
  wsBrand: "flex items-center gap-[13px] [padding:0_11px_31px] text-[21px] font-[750] tracking-[-.5px] [&_svg]:w-[30px] " +
    "[&_svg]:h-[30px]",
  wsBadge: "ml-[auto] grid place-items-center bg-[#332d66] rounded-[7px] min-w-[24px] h-[24px] text-[12px] " +
    "[[data-theme=light]_&]:bg-[#e7e0fc] [[data-theme=light]_&]:text-[#5e3caa]",
  wsSidebarNote: "mt-[auto] [border:1px_solid_#323053] rounded-[14px] [padding:20px] " +
    "[background:linear-gradient(135deg,_#1d1c37,_#101d2e)] [&>.ws-icon]:w-[30px] [&>.ws-icon]:h-[30px] " +
    "[&>.ws-icon]:text-[#aa7bff] [&>.ws-icon]:[filter:drop-shadow(0_0_9px_#8753ff77)] [&_h3]:text-[15px] " +
    "[&_h3]:[margin:10px_0_7px] [&_p]:text-[color:var(--ws-muted)] [&_p]:text-[12px] [&_p]:leading-[1.65] " +
    "[&_p]:[margin:0_0_15px] [&_a]:flex [&_a]:items-center [&_a]:justify-center [&_a]:gap-[10px] [&_a]:[padding:10px] " +
    "[&_a]:rounded-[8px] [&_a]:[background:linear-gradient(100deg,_#7946f7,_#345cf0)] [&_a]:text-[12px] " +
    "[&_a]:font-[650] [&_a_.ws-icon]:w-[16px] [&_a_.ws-icon]:h-[16px] until1250:[padding:15px] until720:mt-[30px] " +
    "[[data-theme=light]_&]:[background:linear-gradient(135deg,_#f0eaff,_#edf4ff)] " +
    "[[data-theme=light]_&]:[border-color:#d8ceef] [[data-theme=light]_&_a]:text-white",
  wsMain: "min-w-[0]",
  wsTopbar: "min-h-[68px] flex items-center gap-[20px] [padding:12px_28px] [border-bottom:1px_solid_var(--ws-border)] " +
    "[background:linear-gradient(110deg,_#151f30b0,_#0b121eb0)] until1250:[padding-inline:20px] until1250:gap-[13px] " +
    "until720:[padding:12px_16px] until720:gap-[10px] until380:[padding-inline:10px] until380:gap-[7px] " +
    "[[data-theme=light]_&]:[background:linear-gradient(110deg,_#ffffff,_#f6f8fd)]",
  wsSearch: "ws-search w-[min(480px,_48%)] flex items-center gap-[12px] [border:1px_solid_#29374e] rounded-[10px] " +
    "[padding:0_12px] bg-[#ffffff04] text-[#b0c0e0] [&:focus-within]:[border-color:#a390ff] " +
    "[&:focus-within]:[outline:2px_solid_#a390ff] [&:focus-within]:[outline-offset:2px] [&_input]:w-full " +
    "[&_input]:min-w-[0] [&_input]:[border:0] [&_input]:bg-transparent [&_input]:[padding:10px_0] " +
    "[&_input]:text-[color:var(--ws-text)] [&_input]:[outline-offset:1px] [&_input]:text-[13px] " +
    "[&_input::placeholder]:text-[#a4b4d2] [&_button]:[padding:0_4px] [&_button]:bg-transparent " +
    "[&_button]:text-[color:var(--ws-muted)] [&_button]:text-[20px] until720:flex-1 until720:w-[auto] " +
    "until720:[&_input]:text-[12px] until380:gap-[5px] until380:[padding-inline:8px] until380:[&>.ws-icon]:w-[16px] " +
    "[[data-theme=light]_&]:[border-color:#ced8e6] [[data-theme=light]_&]:bg-[#f3f6fc] " +
    "[[data-theme=light]_&]:text-[#53657f] [[data-theme=light]_&:focus-within]:[border-color:#7254cf] " +
    "[[data-theme=light]_&:focus-within]:[outline-color:#7254cf] " +
    "[[data-theme=light]_&_input::placeholder]:text-[#62718b]",
  wsNotification: "relative ml-[auto] [padding:7px] !text-[#bccbef] [&_i]:w-[8px] [&_i]:h-[8px] [&_i]:absolute [&_i]:right-[7px] " +
    "[&_i]:top-[5px] [&_i]:rounded-[50%] [&_i]:bg-[#fb557d] until720:hidden [[data-theme=light]_&]:!text-[#53657f]",
  wsUser: "flex items-center gap-[12px] pl-[17px] [border-left:1px_solid_var(--ws-border)] [&>div:last-child]:grid " +
    "[&>div:last-child]:gap-[3px] [&_strong]:text-[13px] [&_strong]:font-[600] [&_span]:text-[11px] " +
    "[&_span]:text-[color:var(--ws-muted)] [&_span]:max-w-[180px] [&_span]:overflow-hidden [&_span]:text-ellipsis " +
    "until1250:[&>div:last-child]:hidden until720:[border:0] until720:[padding:0]",
  wsSignout: "whitespace-nowrap !text-[11px] until720:!text-[10px] until720:[padding-inline:7px]",
  wsMenuToggle: "hidden bg-transparent [&.ui-button]:[padding:6px] until720:grid until720:place-items-center",
  wsContent: "[padding:25px_28px_16px] max-w-[1720px] [margin:auto] until1250:[padding:22px_20px] until720:[padding:22px_16px] " +
    "until380:[padding-inline:12px] [&>.ui-alert]:mb-[18px]",
  wsPageHeading: "ws-page-heading flex items-start justify-between gap-[15px] [margin:0_0_24px] [&_h1]:text-[30px] [&_h1]:font-bold [&_h1]:leading-[1.2] " +
    "[&_h1]:tracking-[-.8px] [&_h1]:[margin:0_0_4px] [&_p]:[margin:0] [&_p]:text-[color:var(--ws-muted)] " +
    "[&_p]:text-[14px] [&_p]:leading-[1.6] until980:[&_p]:text-[12px] until720:[&_h1]:text-[27px] " +
    "until720:flex-col until720:gap-3",
  wsDemoLabel: "flex items-center gap-[8px] shrink-0 [border:1px_solid_var(--ws-border)] rounded-[9px] [padding:11px_15px] " +
    "text-[color:var(--ws-muted)] text-[12px] [&_i]:w-[6px] [&_i]:h-[6px] [&_i]:rounded-[50%] [&_i]:bg-[#a58aff] " +
    "until980:[padding:8px] until980:text-[10px] until720:[padding:6px] until380:hidden " +
    "[[data-theme=light]_&]:bg-[#fff]",
  wsStats: "grid grid-cols-[repeat(4,_minmax(0,_1fr))] gap-[15px] mb-[18px] until980:grid-cols-[repeat(2,_minmax(0,_1fr))] " +
    "until720:gap-[12px]",
  wsMiddleGrid: "grid grid-cols-[minmax(0,_1.65fr)_minmax(320px,_1fr)] gap-[18px] mb-[18px] " +
    "until1250:grid-cols-[minmax(0,_1.4fr)_minmax(280px,_1fr)] until980:grid-cols-[1fr]",
  wsBottomGrid: "grid grid-cols-[minmax(0,_1.55fr)_minmax(360px,_1fr)] gap-[18px] until1250:grid-cols-[1fr]",
  wsRevenueHeading: "flex items-start gap-[18px] [&_.ui-card-header]:flex-1 until1250:flex-wrap until1250:gap-[12px] " +
    "until1250:[&_.ui-card-header]:[flex-basis:60%] until980:[&_.ui-card-header]:[flex-basis:auto] " +
    "until720:[&_.ui-card-header]:[flex-basis:60%]",
  wsRevenueTotal: "grid gap-[7px] [padding:3px_0_0_16px] [border-left:1px_solid_#ffffff06] whitespace-nowrap " +
    "[&_strong]:text-[#4cf4a3] [&_strong]:text-[16px] [&_b]:text-[16px] [&_span]:text-[color:var(--ws-muted)] " +
    "[&_span]:text-[11px] until1250:hidden until980:grid until720:hidden [[data-theme=light]_&_strong]:text-[#08764d]",
  wsChart: "pt-[11px]",
  wsChartLegend: "flex gap-[25px] [padding:0_0_15px_62px] text-[color:var(--ws-muted)] text-[11px] [&>span]:flex " +
    "[&>span]:items-center [&>span]:gap-[6px] [&_i]:w-[9px] [&_i]:h-[9px] [&_i]:rounded-[50%] [&_i]:bg-[#9764ff] " +
    "[&>span:last-child_i]:bg-[#7d8dbb] until720:pl-[45px]",
  wsChartBody: "flex gap-[12px]",
  wsChartScale: "flex flex-col justify-between text-[color:var(--ws-muted)] text-[11px] w-[40px] shrink-0 pb-[26px] text-right " +
    "until720:text-[10px] until720:w-[33px]",
  wsChartPlot: "flex-1 min-w-[0] [&>svg]:block [&>svg]:w-full [&>svg]:h-[190px] [&>svg]:overflow-visible " +
    "from1550:[&>svg]:h-[220px] until980:[&>svg]:h-[210px] [[data-theme=light]_&_line]:[stroke:#dde5f0]",
  wsChartMonths: "flex justify-between text-[10px] text-[#c2cfee] pt-[13px] until720:text-[9px] " +
    "[[data-theme=light]_&]:text-[#53657f]",
  wsActivity: "list-none [padding:0] [margin:0] [&_li]:flex [&_li]:items-center [&_li]:gap-[13px] [&_li]:[padding:10px_0] " +
    "[&_li]:[border-bottom:1px_solid_#24304480] [&_li:last-child]:[border-bottom:0] [&_p]:[margin:0_0_3px] " +
    "[&_p]:text-[11px] [&_p]:leading-[1.5] [&_time]:text-[#93a4c5] [&_time]:text-[10px] " +
    "from1550:[&_li]:[padding:13px_0] [[data-theme=light]_&_li]:[border-bottom-color:#e5eaf2] " +
    "[[data-theme=light]_&_time]:text-[#53657f]",
  wsTeam: "list-none [padding:0] [margin:0] [&_li:last-child]:[border-bottom:0] [&_li]:flex [&_li]:items-center " +
    "[&_li]:gap-[11px] [&_li]:[padding:10px_0] [&_li]:[border-bottom:1px_solid_#24304480] [&_progress]:w-[23%] " +
    "[&_progress]:min-w-[45px] from1550:[&_li]:[padding:13px_0] until720:[&_li]:gap-[8px] " +
    "until720:[&_progress]:w-[18%] until380:[&_progress]:hidden " +
    "[[data-theme=light]_&_li]:[border-bottom-color:#e5eaf2]",
  wsActivityIcon: "grid place-items-center w-[36px] h-[36px] rounded-[50%] shrink-0 bg-[#483574] text-[#dfd2ff] " +
    "[&.green]:bg-[#173d38] [&.green]:text-[#55e5ab] [&.blue]:bg-[#23469d] [&.blue]:text-[#cce2ff]",
  wsProjectFilter: "flex [justify-content:flex-end] items-center gap-[8px] text-[color:var(--ws-muted)] mb-[10px] text-[11px] " +
    "[&_label]:block [&_label]:font-[400] [&_select]:[padding:5px_9px]",
  wsProjectName: "flex items-center gap-[11px] whitespace-nowrap [&_strong]:text-[11px] [&_strong]:font-[500] [&>div]:grid " +
    "[&>div]:gap-[3px] [&>div>span]:text-[color:var(--ws-muted)] [&>div>span]:text-[10px] " +
    "[[data-theme=light]_&>div>span]:text-[#53657f]",
  wsProjectIcon: "grid place-items-center w-[32px] h-[32px] [border:1px_solid_#7c96f34a] rounded-[8px] " +
    "[background:linear-gradient(135deg,_#2258e9,_#3a6cff)] " +
    "[&.purple]:[background:linear-gradient(135deg,_#6736b7,_#9155ed)] " +
    "[&.pink]:[background:linear-gradient(135deg,_#f3657c,_#dc4061)] [&_.ws-icon]:w-[19px] [&_.ws-icon]:h-[19px]",
  wsStatus: "ws-status inline-block rounded-[20px] [padding:5px_10px] text-[10px] whitespace-nowrap [&.blue]:bg-[#173364] " +
    "[&.blue]:text-[#85b7ff] [&.amber]:bg-[#4b3918] [&.amber]:text-[#ffc857] [&.green]:bg-[#143d34] " +
    "[&.green]:text-[#65e4b7] [[data-theme=light]_&.blue]:bg-[#e0ebff] [[data-theme=light]_&.blue]:text-[#2553a4] " +
    "[[data-theme=light]_&.amber]:bg-[#fff0cc] [[data-theme=light]_&.amber]:text-[#865700] " +
    "[[data-theme=light]_&.green]:bg-[#d9f4e8] [[data-theme=light]_&.green]:text-[#08764d]",
  wsProgressValue: "block mb-[4px] text-[10px]",
  wsAvatar: "ws-avatar w-[35px] h-[35px] grid place-items-center shrink-0 [border:2px_solid_#a893ce66] rounded-[50%] " +
    "text-[10px] font-[600] [background:linear-gradient(140deg,_#76558b,_#353755)] text-[#fff] " +
    "[&.blue]:[background:linear-gradient(140deg,_#537b9b,_#243f61)] [&.blue]:[border-color:#86b5d166] " +
    "[&.pink]:[background:linear-gradient(140deg,_#ad6d7c,_#5c395b)] [&.pink]:[border-color:#e2a4c266] " +
    "[&.green]:[background:linear-gradient(140deg,_#588c83,_#254655)] [&.green]:[border-color:#8eceba66]",
  wsAvatarStack: "flex items-center pl-[4px] [&_.ws-avatar]:w-[24px] [&_.ws-avatar]:h-[24px] [&_.ws-avatar]:text-[7px] " +
    "[&_.ws-avatar]:ml-[-5px] [&_.ws-avatar]:[border-color:#152032] [&>span:last-child]:ml-[3px] " +
    "[&>span:last-child]:text-[#becce8] [&>span:last-child]:text-[9px] " +
    "[[data-theme=light]_&>span:last-child]:text-[#53657f] [[data-theme=light]_&_.ws-avatar]:[border-color:white]",
  wsDue: "text-[#b6c5e1] whitespace-nowrap [[data-theme=light]_&]:text-[#53657f]",
  wsTeamName: "flex-1 min-w-[105px] grid gap-[4px] [&_strong]:text-[11px] [&_strong]:font-[500] [&_span]:text-[10px] " +
    "[&_span]:text-[color:var(--ws-muted)] until720:min-w-[100px]",
  wsTeamCount: "text-[10px] text-[#bfcee9] min-w-[32px] text-right [[data-theme=light]_&]:text-[#53657f]",
  wsGrowth: "text-[10px] ml-[auto] whitespace-nowrap text-[#4cf4a3] font-[600] until720:text-[9px] " +
    "[[data-theme=light]_&]:text-[#08764d]",
  wsConnection: "flex flex-wrap items-center justify-between gap-[10px] mt-[18px] text-[#9caecc] text-[10px] [&>div]:flex " +
    "[&>div]:items-center [&>div]:flex-wrap [&>div]:gap-[7px] [&_button]:bg-[#152135] " +
    "[&_button]:[border:1px_solid_var(--ws-border)] [&_button]:rounded-[8px] [&_button]:[padding:6px_11px] " +
    "[&_button]:text-[10px] [&_button]:text-[#c0ceea] [&>p]:w-full [&>p]:[overflow-wrap:anywhere] [&>p]:[margin:0] " +
    "[&>.ui-alert]:[flex-basis:100%] [&>.ui-alert]:items-start [&>.ui-alert]:gap-[12px] " +
    "[[data-theme=light]_&]:text-[#53657f] [[data-theme=light]_&_button]:bg-[#edf2fc] " +
    "[[data-theme=light]_&_button]:text-[#304466]",
  wsConnectionDot: "w-[6px] h-[6px] bg-[#4ce0ad] rounded-[50%]",
  wsConnectionNote: "text-[#899ab8] ml-[10px] until720:ml-[0] [[data-theme=light]_&]:text-[#53657f]",
  wsSrOnly: "absolute w-[1px] h-[1px] [padding:0] [margin:-1px] overflow-hidden [clip-path:inset(50%)] whitespace-nowrap " +
    "[border:0]",
  wsMenuBackdrop: "until720:block until720:fixed until720:inset-[0] until720:z-[20] until720:rounded-[0] until720:bg-[#030712aa] " +
    "until720:[backdrop-filter:blur(3px)]",
  wsSettingsBreadcrumb: "flex items-center gap-[12px] flex-1 text-[#c7d3ed] [&>a]:text-[#93a6c6] [&>span]:text-[#5f718e] " +
    "until480:text-[12px] until480:gap-[7px] [[data-theme=light]_&]:text-[#172641] " +
    "[[data-theme=light]_&>a]:text-[#62718b] [[data-theme=light]_&>span]:text-[#62718b]",
};
