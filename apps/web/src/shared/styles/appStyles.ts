export const appStyles = {
  loginPanel: "[&_h2]:tracking-[-0.05em] [&_h2]:leading-[0.96] [&_h2]:text-[clamp(2.4rem,_5vw,_5rem)] [&_h2]:[margin:0] " +
    "[padding:clamp(2rem,_8vw,_8rem)] max-w-[38rem] w-full [margin:auto] until720:[padding:2.5rem_2rem_4rem]",
  loading: "min-h-screen [padding:clamp(2rem,_10vw,_9rem)] grid content-center gap-[1rem]",
  signinInput: "bg-[#0d1728] text-[#edf2fc] min-h-[44px] [border:1px_solid_#30415d] [box-shadow:none] " +
    "[[data-theme=light]_&]:bg-[#fff] [[data-theme=light]_&]:text-[#172641] " +
    "[[data-theme=light]_&]:[border-color:#ced8e6]",
  signinSocial: "[&:hover]:bg-[#1b2940] min-h-[44px] [border:1px_solid_#30415d] [box-shadow:none] text-[#edf2fc] " +
    "[[data-theme=light]_&]:text-[#172641] [[data-theme=light]_&]:[border-color:#ced8e6] " +
    "[[data-theme=light]_&:hover]:bg-[#f1f4fa]",
  signinLayout: "min-h-svh grid grid-cols-[minmax(0,_1fr)_minmax(0,_1fr)] bg-[#0b1220] " +
    "[&_a:focus-visible]:[outline:3px_solid_#54e0b5] [&_a:focus-visible]:[outline-offset:5px] until720:grid-cols-[1fr] " +
    "[[data-theme=light]_&]:bg-[#f8fafc] [[data-theme=light]_&_a:focus-visible]:[outline-color:#3159dc]",
  signinStory: "relative overflow-hidden flex flex-col justify-between [padding:44px_clamp(32px,_5.5vw,_88px)_30px] text-[#fff] " +
    "[background:radial-gradient(ellipse_at_10%_95%,_#244d79_0,_transparent_55%),_radial-gradient(ellipse_at_100%_20%,_#233c6b_0,_transparent_60%),_#10223f] " +
    "[&::before]:[content:''] [&::before]:absolute [&::before]:inset-[0] [&::before]:pointer-events-none " +
    "[&::before]:opacity-[.13] [&::before]:[background-image:radial-gradient(#adc6ec_1px,_transparent_1px)] " +
    "[&::before]:[background-size:26px_26px] [&::before]:[mask-image:linear-gradient(transparent,_#000)] " +
    "[&_h1]:[margin:25px_0_22px] [&_h1]:text-[clamp(48px,_5.4vw,_80px)] [&_h1]:leading-[1.06] [&_h1]:font-[600] " +
    "[&_h1]:tracking-[-4px] [&_h1>span]:text-[#a9ebd9] until1000:[padding-inline:32px] " +
    "until1000:[&_h1]:tracking-[-2.5px] until720:[padding:24px] until720:[&_h1]:text-[44px] " +
    "until720:[&_h1]:[margin:18px_0_12px] until720:[&_h1_br]:hidden",
  signinBrand: "relative flex items-center gap-[12px] w-[fit-content] text-[inherit] no-underline font-[650] text-[21px] " +
    "tracking-[-.8px] until720:text-[18px]",
  brandMark: "grid place-content-center relative w-[36px] h-[36px] [border:1px_solid_#ffffff40] rounded-[11px] bg-[#ffffff0d] " +
    "text-[27px] [&_span]:absolute [&_span]:text-[#9ae8d1] [&_span]:right-[-2px] [&_span]:top-[-6px]",
  signinStoryContent: "relative w-full max-w-[490px] [margin:65px_auto_30px] from1600:[margin-block:auto] until720:[margin:32px_0_12px] " +
    "until720:max-w-[none]",
  workspaceArt: "relative h-[240px] mt-[35px] until720:hidden",
  signinStoryFooter: "relative text-[#93a9c6] text-[11px] tracking-[.4px] until720:hidden",
  signinPanel: "flex flex-col justify-center items-center relative [padding:70px_32px] until720:[padding:36px_20px_64px]",
  signinFormWrap: "w-full max-w-[400px]",
  signinIntro: "mb-[28px] [&_h2]:[margin:12px_0_10px] [&_h2]:text-[#edf2fc] [&_h2]:text-[clamp(30px,_3vw,_39px)] " +
    "[&_h2]:font-[650] [&_h2]:tracking-[-1.5px] [&>p:last-child]:text-[#a4b3cb] [&>p:last-child]:text-[14px] " +
    "until720:mb-[22px] [[data-theme=light]_&>p:last-child]:text-[#53657f] [[data-theme=light]_&_h2]:text-[#172641]",
  signinWave: "grid place-items-center w-[44px] h-[44px] mb-[27px] [border:1px_solid_#30415d] rounded-[14px] bg-[#131e31] " +
    "text-[#8da8ff] text-[26px] [box-shadow:0_4px_10px_#17264105] until720:hidden [[data-theme=light]_&]:bg-[#fff] " +
    "[[data-theme=light]_&]:[border-color:#dfe6f1] [[data-theme=light]_&]:text-[#3159dc]",
  signinKicker: "text-[#a4b3cb] text-[9px] font-[700] tracking-[1.6px] [[data-theme=light]_&]:text-[#53657f]",
  signinClerkRoot: "w-full max-w-[100%]",
  signinClerkCardBox: "w-full max-w-[100%] [border:1px_solid_#30415d] rounded-[18px] [box-shadow:0_12px_40px_#00000030] overflow-hidden " +
    "[[data-theme=light]_&]:[border-color:#dce3ee] [[data-theme=light]_&]:[box-shadow:0_12px_40px_#17264108]",
  signinClerkCard: "w-full [padding:28px] [box-shadow:none] [border-radius:18px_18px_0_0] until720:[padding:24px]",
  signinClerkHeader: "hidden",
  signinPrimary: "min-h-[44px] bg-[#587cf5] text-[14px] font-[600] [box-shadow:0_4px_10px_#3159dc20] " +
    "[[data-theme=light]_&]:bg-[#3159dc]",
  signinClerkFooter: "bg-[#0b1220] [[data-theme=light]_&]:bg-[#f8fafc]",
  signinSecurity: "flex justify-center items-center gap-[7px] text-[#a4b3cb] text-[11px] mt-[24px] [&_svg]:shrink-0 [&_svg]:w-[14px] " +
    "[&_svg]:h-[14px] [[data-theme=light]_&]:text-[#53657f]",
  signinPanelFooter: "absolute bottom-[29px] [margin:0] text-[#a4b3cb] text-[11px] until720:bottom-[20px] " +
    "[[data-theme=light]_&]:text-[#53657f]",
};
