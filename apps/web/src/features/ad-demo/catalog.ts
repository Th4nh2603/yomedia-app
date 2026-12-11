export const demoBase = "https://demo.yomedia.vn/yomedia2027/yomedia/";

export const adViews = {
  display: "Display",
  mobile: "Mobile",
  video: "Video",
} as const;

export type AdView = keyof typeof adViews;

export const templates: Record<AdView, [string, string, string][]> = {
  display: [
    ["idpc", "Default", "defaultpc.jpg"],
    ["evapc", "Eva", "evapc.png"],
    ["pnopc", "Phụ Nữ Online", "phunuonlinepc.jpg"],
    ["tt247pc", "Thể Thao 247", "thethao247pc.jpg"],
    ["pntpc", "Phụ Nữ Today", "phunutodaypc.jpg"],
    ["dtpc", "Dân Trí", "dantripc.jpg"],
  ],
  mobile: [
    ["idmb", "Default", "defaultmb.jpg"],
    ["evamb", "Eva", "evamb.png"],
    ["pntmb", "Phụ Nữ Today", "phunutodaymb.jpg"],
    ["pnomb", "Phụ Nữ Online", "phunuonlinemb.jpg"],
    ["tt247mb", "Thể Thao 247", "thethao247mb.jpg"],
    ["dtmb", "Dân Trí", "dantrimb.jpg"],
  ],
  video: [
    ["tiinnon", "Tiin-non-tvc", "tiinvd.jpg"],
    ["tiintvc", "Tiin-tvc", "tiinvd.jpg"],
    ["bd24hvd", "Bóng Đá 24h", "bongda24hvd.jpg"],
    ["idvd", "Default", "defaultvd.jpg"],
  ],
};

export const adFormats: Record<AdView, [string, string][]> = {
  display: [
    ["masthead-pc", "Masthead (Billboard)"],
    ["balloon-pc", "Balloon"],
    ["half-page-pc", "IAB Half Page (300x600)"],
    ["medium-rectangle-pc", "IAB Medium Rectangle (300x250)"],
    ["3d-post-carousel-pc", "3D Post Carousel"],
    ["on-image-pc", "On Image"],
    ["in-inread-pc", "In Image With Inread Video"],
    ["in-interactive-pc", "In Image Interactive"],
    ["in-carousel-pc", "In Image Carousel"],
    ["in-takeover-pc", "In Image Takeover"],
    ["in-native-pc", "In Image Native"],
    ["bottom-up-pc", "Bottom Up"],
    ["masthead-pc_exp", "Masthead (Expandable)"],
    ["big-balloon-pc", "Big Balloon"],
  ],
  mobile: [
    ["masthead-mb", "Masthead"],
    ["inpage-mb", "Interscroller (Inpage)"],
    ["vertical-mb", "Interscroller (Vertical)"],
    ["shoppable-mb", "Shoppable Ads (Inpage)"],
    ["carousels-mb", "Carousels Shoppable Ads (Inpage)"],
    ["spin-plus-mb", "Spin Plus"],
    ["on-image-mb", "On Image"],
    ["in-inread-mb", "In Image With Inread Video"],
    ["in-interactive-mb", "In Image Interactive"],
    ["in-carousel-mb", "In Image Carousel"],
    ["in-takeover-mb", "In Image Takeover"],
    ["in-native-mb", "In Image Native"],
    ["pull-interactive-mb", "Pull Interactive Ads"],
    ["pull-mb", "Pull Ads"],
    ["windmill-mb", "Windmill"],
    ["scratcher-mb", "Scratcher"],
    ["tetris-mb", "Tetris"],
    ["card-mb", "Card"],
    ["wheel-mb", "Wheel"],
    ["footer-interactive-mb", "Footer Interactive Expandable"],
    ["footer-mb", "Footer Expandable"],
    ["3d-footer-mb", "Footer 3D Box Carousel"],
    ["bottom-up-mb", "Bottom Up"],
    ["firstview-mb", "Interstitial (Firstview)"],
    ["half-page-mb", "IAB Half Page (300x600)"],
    ["medium-rectangle-mb", "IAB Medium Rectangle (300x250)"],
    ["3d-post-carousel-mb", "3D Post Carousel"],
  ],
  video: [
    ["outstream", "Outstream (Inread)"],
    ["instream", "Instream (Preroll)"],
  ],
};
