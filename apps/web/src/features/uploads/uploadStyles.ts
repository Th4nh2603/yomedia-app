export const uploadStyles = {
  uploadsHeader: "flex items-center justify-between gap-[1rem] mb-[2rem] [&_h1]:[margin:0] [&_h1]:text-[clamp(2rem,_5vw,_3rem)] " +
    "[&_h1]:tracking-[-.04em] [&_p]:text-[color:var(--ws-muted)] [&_p]:[margin:.5rem_0_0]",
  uploadsPage: "[&_h2]:[margin:0] [&_h2]:text-[1.1rem]",
  uploadsDrop: "[&_p]:text-[color:var(--ws-muted)] [&_p]:[margin:0] grid justify-items-center gap-[.75rem] " +
    "[padding:clamp(1.5rem,_6vw,_3.5rem)_1rem] [border:2px_solid_var(--cobalt)] rounded-[.35rem] " +
    "[background:var(--ws-panel)] text-[color:var(--ws-text)] w-full text-center " +
    "[transition:background-color_.2s_ease,_box-shadow_.2s_ease] [&_.uploads-error]:text-[color:var(--alert)] " +
    "[&_.uploads-error_p]:text-[color:var(--alert)] " +
    "[&.dz-drag-hover]:[background:color-mix(in_srgb,_var(--cobalt)_15%,_var(--ws-panel))] " +
    "[&.dz-drag-hover]:[box-shadow:inset_0_0_0_1px_var(--cobalt)] " +
    "[&.dz-drag-hover_.uploads-icon]:[transform:translateY(-4px)] " +
    "motion-safe:[&_.uploads-error]:animate-uploads-appear",
  uploadsPrompt: "[&:not([hidden])]:grid [&:not([hidden])]:justify-items-center [&:not([hidden])]:gap-[.75rem]",
  uploadsSubmit: "flex flex-wrap items-center gap-[.75rem] mt-[1rem] [&_button]:bg-[#3159dc] " +
    "[&_button]:[transition:background-color_.16s_ease,_box-shadow_.16s_ease,_transform_.16s_ease] " +
    "[&_button:hover:not(:disabled)]:[transform:translateY(-2px)] " +
    "[&_button:hover:not(:disabled)]:[box-shadow:0_5px_12px_#0003] " +
    "[&_button:active:not(:disabled)]:[transform:translateY(0)] [&_button:active:not(:disabled)]:[box-shadow:none] " +
    "[&_button:first-child:hover:not(:disabled)]:bg-[#3a5dd9] " +
    "motion-reduce:[&_button:hover:not(:disabled)]:[transform:none] [&_span]:text-[color:var(--ws-muted)] " +
    "[&_.uploads-cancel]:[background:var(--ws-panel)] [&_.uploads-cancel]:[border:1px_solid_var(--line)] " +
    "[&_.uploads-cancel]:text-[color:var(--ws-muted)] " +
    "[&_.uploads-cancel:hover:not(:disabled)]:[background:var(--ws-border)] " +
    "[&_.uploads-cancel:hover:not(:disabled)]:text-[color:var(--ws-text)] " +
    "[&_.uploads-download]:[background:color-mix(in_srgb,_#8b5cf6_22%,_var(--ws-panel))] " +
    "[&_.uploads-download]:[border:1px_solid_color-mix(in_srgb,_#8b5cf6_55%,_var(--ws-border))] " +
    "[&_.uploads-download]:text-[color:var(--ws-text)] " +
    "[&_.uploads-download:hover:not(:disabled)]:[background:color-mix(in_srgb,_#8b5cf6_34%,_var(--ws-panel))] " +
    "[&_button:disabled]:cursor-default",
  uploadsResults: "mt-[1.5rem] [&_details]:mt-[.75rem] [&_summary]:cursor-pointer [&_summary]:[overflow-wrap:anywhere] " +
    "[&_textarea]:block [&_textarea]:w-full [&_textarea]:mt-[.5rem] [&_textarea]:[padding:.75rem] " +
    "[&_textarea]:[background:var(--ws-panel)] [&_textarea]:text-[color:var(--ws-text)] " +
    "[&_textarea]:[border:1px_solid_var(--ws-border)] [&_textarea]:rounded-[.5rem] " +
    "[&_textarea]:font-[family-name:monospace] [&_textarea]:resize-y",
  uploadsError: "uploads-error min-w-[0] [overflow-wrap:anywhere] [&_ul]:[margin:.5rem_0_0] [&_ul]:text-start",
  uploadsIcon: "uploads-icon grid place-items-center w-[3rem] [aspect-ratio:1] rounded-[.8rem] " +
    "[background:color-mix(in_srgb,_var(--cobalt)_22%,_var(--ws-panel))] text-[color:var(--ws-text)] text-[1.6rem] " +
    "[transition:transform_.2s_ease]",
  uploadsPicker: "relative mt-[.5rem] [padding:.75rem_1.25rem] rounded-[.55rem] bg-[#3159dc] text-white " +
    "[&:focus-visible]:[outline:3px_solid_var(--signal)] [&:focus-visible]:[outline-offset:3px]",
  uploadsProcessing: "[&:empty]:absolute",
  uploadsSpinner: "w-[1.25rem] [aspect-ratio:1] border-2 border-solid " +
    "[border-color:currentColor_color-mix(in_srgb,_currentColor_24%,_transparent)_color-mix(in_srgb,_currentColor_24%,_transparent)] rounded-[50%] motion-safe:animate-uploads-spin",
  uploadsPreview: "motion-safe:animate-uploads-appear grid gap-[.25rem] w-[120px] [&>strong]:overflow-hidden " +
    "[&>strong]:text-ellipsis [&>strong]:whitespace-nowrap [&>span]:text-[.75rem] " +
    "[&>span]:text-[color:var(--ws-muted)] [&_button]:justify-self-center [&_button]:text-[color:var(--ws-text)] " +
    "[&_button]:bg-transparent [&_button]:[padding:.25rem_.5rem] [&_button:hover]:[background:var(--ws-border)] " +
    "[&_.uploads-view-code]:absolute [&_.uploads-view-code]:inset-[0] [&_.uploads-view-code]:w-full " +
    "[&_.uploads-view-code]:flex [&_.uploads-view-code]:items-end [&_.uploads-view-code]:justify-center " +
    "[&_.uploads-view-code]:text-[color:var(--ws-text)] " +
    "[&_.uploads-view-code:hover]:[background:color-mix(in_srgb,_var(--cobalt)_16%,_transparent)] " +
    "[&_.uploads-view-code:focus-visible]:[outline-offset:-4px] [&_progress]:absolute [&_progress]:w-[80px] " +
    "[&_progress]:h-[8px] [&_progress]:[border:1px_solid_#ffffff35] [&_progress]:rounded-[999px] " +
    "[&_progress]:overflow-hidden [&_progress]:appearance-none [[data-theme=dark]_&_progress]:bg-[#111827e6] [&_progress]:text-[#f1f5f9] " +
    "[&_progress]:pointer-events-none [[data-theme=dark]_&_progress::-webkit-progress-bar]:bg-transparent " +
    "[&_progress::-webkit-progress-value]:[background:linear-gradient(#fff,_#cbd5e1)] " +
    "[&_progress::-webkit-progress-value]:[transition:width_.12s_linear] " +
    "[&_progress::-moz-progress-bar]:[background:linear-gradient(#fff,_#cbd5e1)] " +
    "motion-safe:[&:hover_.uploads-thumbnail]:[transform:scale(1.08)] " +
    "motion-safe:[&:hover_.uploads-thumbnail]:[filter:blur(5px)] " +
    "motion-safe:[&:focus-within_.uploads-thumbnail]:[transform:scale(1.08)] " +
    "motion-safe:[&:focus-within_.uploads-thumbnail]:[filter:blur(5px)] " +
    "motion-safe:[&_progress]:[transition:opacity_.4s_ease-in]",
  uploadsPreviews: "flex flex-wrap justify-center gap-[1rem] w-full list-none [padding:0] [margin:.5rem_0_0]",
  uploadsCodeDialog: "w-[min(56rem,_calc(100%_-_2rem))] max-h-[calc(100%_-_2rem)] [padding:1rem] [border:1px_solid_var(--line)] " +
    "rounded-[.75rem] [background:var(--ws-panel)] text-[color:var(--ws-text)] [&::backdrop]:bg-[#020617b3] " +
    "[&_header]:flex [&_header]:items-center [&_header]:justify-between [&_header]:gap-[1rem] " +
    "[&_h2]:[overflow-wrap:anywhere] [&_h2]:min-w-[0] [&_pre]:max-h-[65vh] [&_pre]:overflow-auto " +
    "[&_pre]:[padding:1rem] [&_pre]:[background:var(--mist)] [&_pre]:rounded-[.5rem]",
  uploadsPreviewImage: "relative grid place-items-center w-[120px] h-[120px] overflow-hidden rounded-[20px] [background:var(--ws-border)] " +
    "[&.is-complete_progress]:opacity-[0]",
  uploadsPreviewExtension: "font-[750]",
  uploadsThumbnail: "uploads-thumbnail absolute inset-[0] w-full h-full object-cover " +
    "motion-safe:[transition:transform_.2s_ease,_filter_.2s_ease]",
  uploadsFileReady: "absolute z-[1] grid place-items-center w-[40px] h-[40px] rounded-[50%] [border:1px_solid_#a7f3d0] " +
    "bg-[#ecfdf5] text-[#047857] [box-shadow:0_4px_14px_#0f172a55] pointer-events-none motion-safe:animate-uploads-confirm",
  uploadsReadyCheck: "w-[9px] h-[16px] border-solid [border-color:currentColor] [border-width:0_3px_3px_0] " +
    "[transform:translateY(-2px)_rotate(45deg)]",
};
