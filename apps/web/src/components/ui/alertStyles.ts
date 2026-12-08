export const alertStyles = {
  uiAlert: "ui-alert [--alert-bg:#132b47] [--alert-border:#315a86] [--alert-text:#c8e2ff] [--alert-accent:#80bdff] flex " +
    "items-start gap-[12px] [padding:14px_16px] [margin:14px_0_0] [border:1px_solid_var(--alert-border)] " +
    "rounded-[10px] [background:var(--alert-bg)] text-[color:var(--alert-text)] text-left text-[12px] leading-[1.65] " +
    "[&_.ui-alert-dismiss]:grid [&_.ui-alert-dismiss]:place-items-center [&_.ui-alert-dismiss]:w-[26px] " +
    "[&_.ui-alert-dismiss]:h-[26px] [&_.ui-alert-dismiss]:min-h-[26px] [&_.ui-alert-dismiss]:flex-none " +
    "[&_.ui-alert-dismiss]:[padding:4px] [&_.ui-alert-dismiss]:[margin:-3px_-5px_0_0] [&_.ui-alert-dismiss]:[border:0] " +
    "[&_.ui-alert-dismiss]:rounded-[6px] [&_.ui-alert-dismiss]:bg-transparent " +
    "[&_.ui-alert-dismiss]:text-[color:var(--alert-accent)] [&_.ui-alert-dismiss:hover]:bg-[#ffffff0d] " +
    "[[data-theme=light]_&]:[--alert-bg:#eef5ff] [[data-theme=light]_&]:[--alert-border:#bad3f4] " +
    "[[data-theme=light]_&]:[--alert-text:#234b7c] [[data-theme=light]_&]:[--alert-accent:#2869bd] " +
    "[[data-theme=light]_&_.ui-alert-dismiss:hover]:bg-[#00000008]",
  uiAlertWarning: "ui-alert-warning [&.ui-alert-warning]:[--alert-bg:#342b17] [&.ui-alert-warning]:[--alert-border:#75602a] " +
    "[&.ui-alert-warning]:[--alert-text:#f8e2ab] [&.ui-alert-warning]:[--alert-accent:#f4c85e] " +
    "[[data-theme=light]_&.ui-alert-warning]:[--alert-bg:#fff8e5] " +
    "[[data-theme=light]_&.ui-alert-warning]:[--alert-border:#e7cc82] " +
    "[[data-theme=light]_&.ui-alert-warning]:[--alert-text:#745308] " +
    "[[data-theme=light]_&.ui-alert-warning]:[--alert-accent:#916600]",
  uiAlertError: "ui-alert-error [&.ui-alert-error]:[--alert-bg:#361f2a] [&.ui-alert-error]:[--alert-border:#814050] " +
    "[&.ui-alert-error]:[--alert-text:#ffd2d6] [&.ui-alert-error]:[--alert-accent:#ff9aab] " +
    "[[data-theme=light]_&.ui-alert-error]:[--alert-bg:#fff0f1] " +
    "[[data-theme=light]_&.ui-alert-error]:[--alert-border:#efb9c1] " +
    "[[data-theme=light]_&.ui-alert-error]:[--alert-text:#922d3d] " +
    "[[data-theme=light]_&.ui-alert-error]:[--alert-accent:#b52f46]",
  uiAlertIcon: "w-[20px] h-[20px] shrink-0 mt-[1px] text-[color:var(--alert-accent)]",
  uiAlertBody: "flex-1 min-w-[0] [overflow-wrap:anywhere]",
  uiAlertTitle: "block text-[12px] font-[650] text-[color:var(--alert-text)] [&+.ui-alert-message]:mt-[3px]",
  uiAlertMessage: "ui-alert-message text-[color:var(--alert-text)]",
  uiAlertDismiss: "ui-alert-dismiss [&_svg]:w-[16px] [&_svg]:h-[16px]",
};
