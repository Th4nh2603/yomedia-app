export const settingsStyles = {
  settingsAvatar: "size-14 rounded-full",
  settingsPage: "max-w-[1120px] [margin:0_auto] [&_.ws-page-heading]:mb-[30px]",
  settingsAccountLabel: "flex items-center gap-[8px] [padding:9px_13px] [border:1px_solid_var(--ws-border)] rounded-[9px] " +
    "text-[color:var(--ws-muted)] text-[11px] whitespace-nowrap [&>span]:w-[6px] [&>span]:h-[6px] " +
    "[&>span]:rounded-[50%] [&>span]:bg-[#9b83fb] until480:hidden",
  settingsLayout: "grid grid-cols-[180px_minmax(0,_1fr)] gap-[30px] [align-items:start] until1100:grid-cols-[140px_minmax(0,_1fr)] " +
    "until1100:gap-[20px] until800:grid-cols-[1fr] until800:gap-[16px]",
  settingsNavigation: "grid gap-[6px] sticky top-[24px] [&_a]:flex [&_a]:justify-between [&_a]:[padding:12px_14px] [&_a]:rounded-[9px] " +
    "[&_a]:text-[#bdccec] [&_a]:[border:1px_solid_transparent] [&_a:hover]:bg-[#1c2540] " +
    "[&_a:hover]:[border-color:#3f3a65] [&_a:hover]:text-[#fff] [&_a:focus-visible]:bg-[#1c2540] " +
    "[&_a:focus-visible]:[border-color:#3f3a65] [&_a:focus-visible]:text-[#fff] [&_a>span]:text-[#8c80bd] " +
    "[&>p]:text-[#8596b4] [&>p]:text-[11px] [&>p]:leading-[1.8] [&>p]:[padding-inline:14px] [&>p]:mt-[25px] " +
    "until800:static until800:flex until800:gap-[8px] until800:flex-wrap until800:[&>p]:hidden " +
    "until800:[&_a>span]:hidden until800:[&_a]:[border-color:var(--ws-border)] until800:[&_a]:bg-[#131d2b] " +
    "until800:[&_a]:text-[12px] until800:[&_a]:[padding:9px_14px] [[data-theme=light]_&_a]:text-[#53657f] " +
    "[[data-theme=light]_&_a]:bg-transparent [[data-theme=light]_&_a:hover]:bg-[#eeebfa] " +
    "[[data-theme=light]_&_a:hover]:text-[#4d3394] [[data-theme=light]_&_a:hover]:[border-color:#d7ccee] " +
    "[[data-theme=light]_&_a:focus-visible]:bg-[#eeebfa] [[data-theme=light]_&_a:focus-visible]:text-[#4d3394] " +
    "[[data-theme=light]_&_a:focus-visible]:[border-color:#d7ccee] [[data-theme=light]_&_a>span]:text-[#7254a8] " +
    "[[data-theme=light]_&>p]:text-[#62718b]",
  settingsSections: "grid gap-[20px] min-w-[0] [&>.ui-card]:[padding:25px] until800:[&>.ui-card]:[padding:20px] " +
    "until480:[&_.ui-card-header]:items-start until480:[&>.ui-card]:[padding:18px]",
  settingsChip: "settings-chip inline-block [padding:5px_9px] rounded-[6px] bg-[#25223e] text-[#c4b7f4] text-[10px] " +
    "whitespace-nowrap [&.is-verified]:bg-[#153d34] [&.is-verified]:text-[#74e4ba] until480:text-[9px] " +
    "[[data-theme=light]_&]:bg-[#eee8fb] [[data-theme=light]_&]:text-[#6340a0] " +
    "[[data-theme=light]_&.is-verified]:bg-[#d9f4e8] [[data-theme=light]_&.is-verified]:text-[#08764d]",
  settingsProfileSummary: "flex items-center gap-[16px] [padding:23px_0] [border-bottom:1px_solid_var(--ws-border)] mb-[24px] " +
    "[&>div]:min-w-[0] [&_h3]:text-[16px] [&_h3]:[margin:0_0_5px] [&_h3]:font-[600] [&_p]:[margin:0] " +
    "[&_p]:text-[color:var(--ws-muted)] [&_p]:text-[12px] [&_p]:[overflow-wrap:anywhere] [&>button]:ml-[auto] " +
    "[&>button]:whitespace-nowrap until480:flex-wrap until480:[&>button]:ml-[0] until480:[&>div]:flex-1",
  settingsDetails: "grid grid-cols-[repeat(2,_minmax(0,_1fr))] gap-[24px] [margin:0] [&_dt]:text-[color:var(--ws-muted)] " +
    "[&_dt]:text-[11px] [&_dt]:mb-[9px] [&_dd]:[margin:0] [&_dd]:[padding:11px_12px] [&_dd]:[border:1px_solid_#29374e] " +
    "[&_dd]:rounded-[8px] [&_dd]:bg-[#0d1728] [&_dd]:text-[12px] [&_dd]:min-h-[40px] [&_dd]:[overflow-wrap:anywhere] " +
    "[&_dd:has(.settings-chip)]:[padding-block:7px] until480:grid-cols-[1fr] until480:gap-[16px] " +
    "[[data-theme=light]_&_dd]:bg-[#f6f8fc] [[data-theme=light]_&_dd]:[border-color:#dce3ee]",
  settingsFootnote: "text-[#8d9fbd] text-[11px] [margin:20px_0_0] leading-[1.7] [[data-theme=light]_&]:text-[#62718b]",
  settingsRow: "flex items-center gap-[14px] [padding:22px_0] [border-top:1px_solid_#243044] [&>div]:flex-1 [&>div]:min-w-[0] " +
    "[&_h3]:text-[13px] [&_h3]:[margin:0_0_6px] [&_h3]:font-[500] [&_p]:[margin:0] [&_p]:text-[color:var(--ws-muted)] " +
    "[&_p]:text-[11px] [&_p]:leading-[1.7] [&_p]:max-w-[390px] [&>.ui-button:not(.settings-switch)]:whitespace-nowrap " +
    "[&>.ui-button:not(.settings-switch)]:text-[11px] until1100:flex-wrap " +
    "until1100:[&>.ui-button:not(.settings-switch)]:ml-[50px] until480:[&>.ui-button:not(.settings-switch)]:ml-[0] " +
    "[&>.settings-theme-picker]:inline-flex [&>.settings-theme-picker]:flex-none [&>.settings-theme-picker]:gap-[4px] " +
    "[&>.settings-theme-picker]:[padding:4px] [&>.settings-theme-picker]:[border:1px_solid_var(--ws-border)] " +
    "[&>.settings-theme-picker]:rounded-[10px] [&>.settings-theme-picker]:bg-[#0d1728] " +
    "[[data-theme=light]_&]:[border-top-color:#dce3ee]",
  settingsFeatureIcon: "grid place-items-center shrink-0 w-[36px] h-[36px] text-[#b7a2ff] bg-[#292640] [border:1px_solid_#40365e] " +
    "rounded-[11px] text-[21px] until480:hidden [[data-theme=light]_&]:bg-[#eee8fb] " +
    "[[data-theme=light]_&]:text-[#6543a9] [[data-theme=light]_&]:[border-color:#ddd1f3]",
  settingsSwitch: "settings-switch [&>span]:w-[16px] [&>span]:h-[16px] [&>span]:rounded-[50%] [&>span]:bg-[#e7ecf7] " +
    "[&>span]:[transition:transform_.18s_ease] [&.is-on>span]:[transform:translateX(16px)] " +
    "[[data-theme=light]_&:not(.is-on)]:bg-[#c8d3e5] [[data-theme=light]_&:not(.is-on)]:[border-color:#aabbd2]",
  settingsEndNote: "[margin:2px_0_6px] text-[#8596b4] text-[11px] text-center [[data-theme=light]_&]:text-[#62718b]",
  settingsThemePicker: "settings-theme-picker [&_.ui-button]:inline-flex [&_.ui-button]:items-center [&_.ui-button]:gap-[7px] " +
    "[&_.ui-button]:min-h-[32px] [&_.ui-button]:[padding:6px_12px] [&_.ui-button]:text-[color:var(--ws-muted)] " +
    "[&_.ui-button]:text-[12px] [&_.ui-button]:rounded-[7px] [&_.ui-button[aria-pressed=true]]:bg-[#322c54] " +
    "[&_.ui-button[aria-pressed=true]]:text-[#eee8ff] " +
    "[&_.ui-button[aria-pressed=true]]:[box-shadow:0_1px_4px_#00000020] [[data-theme=light]_&]:bg-[#edf1f9] " +
    "[[data-theme=light]_&_.ui-button[aria-pressed=true]]:bg-[#fff] " +
    "[[data-theme=light]_&_.ui-button[aria-pressed=true]]:text-[#573a9f]",
};
