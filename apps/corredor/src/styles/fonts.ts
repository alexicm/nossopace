import localFont from "next/font/local";

/** Be Vietnam Pro (OFL) — primária. Gambetta (Fontshare, ITF Free Font License) — editorial. */
export const vietnam = localFont({
  variable: "--font-vietnam",
  display: "swap",
  src: [
    { path: "../../assets/fonts/BeVietnamPro-Regular.ttf", weight: "400", style: "normal" },
    { path: "../../assets/fonts/BeVietnamPro-Medium.ttf", weight: "500", style: "normal" },
    { path: "../../assets/fonts/BeVietnamPro-Bold.ttf", weight: "700", style: "normal" },
    { path: "../../assets/fonts/BeVietnamPro-BoldItalic.ttf", weight: "700", style: "italic" },
    { path: "../../assets/fonts/BeVietnamPro-ExtraBold.ttf", weight: "800", style: "normal" },
    { path: "../../assets/fonts/BeVietnamPro-ExtraBoldItalic.ttf", weight: "800", style: "italic" },
    { path: "../../assets/fonts/BeVietnamPro-Black.ttf", weight: "900", style: "normal" },
    { path: "../../assets/fonts/BeVietnamPro-BlackItalic.ttf", weight: "900", style: "italic" },
  ],
});

export const gambetta = localFont({
  variable: "--font-gambetta",
  display: "swap",
  src: [
    { path: "../../assets/fonts/Gambetta-300.woff2", weight: "300", style: "normal" },
    { path: "../../assets/fonts/Gambetta-300-italic.woff2", weight: "300", style: "italic" },
    { path: "../../assets/fonts/Gambetta-400.woff2", weight: "400", style: "normal" },
    { path: "../../assets/fonts/Gambetta-400-italic.woff2", weight: "400", style: "italic" },
    { path: "../../assets/fonts/Gambetta-500.woff2", weight: "500", style: "normal" },
    { path: "../../assets/fonts/Gambetta-600.woff2", weight: "600", style: "normal" },
  ],
});

/** Apoio editorial das referências de cartaz: caneta (Permanent Marker, Apache 2.0), manuscrita (Caveat, OFL), máquina de escrever (Courier Prime, OFL). */
export const marker = localFont({ variable: "--font-marker", display: "swap", src: [{ path: "../../assets/fonts/PermanentMarker-Regular.ttf", weight: "400" }] });
export const hand = localFont({ variable: "--font-hand", display: "swap", src: [{ path: "../../assets/fonts/Caveat.ttf", weight: "400 700" }] });
export const mono = localFont({
  variable: "--font-mono",
  display: "swap",
  src: [
    { path: "../../assets/fonts/CourierPrime-Regular.ttf", weight: "400" },
    { path: "../../assets/fonts/CourierPrime-Bold.ttf", weight: "700" },
  ],
});
