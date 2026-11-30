import type { Metadata, Viewport } from "next";
import { vietnam, gambetta, marker, hand, mono } from "@/styles/fonts";
import { PaperDefs } from "@/components/paper/PaperDefs";
import "@/styles/globals.css";
import { BRAND } from "@/config/brand";
import { Analytics } from "@/components/layout/Analytics";
import { SimulatedBadge } from "@/components/layout/SimulatedBadge";
import { SIMULATED_DATA } from "@/lib/server/simulation";

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.domain),
  title: { default: `${BRAND.name} · o pace é seu. o movimento é nosso.`, template: `%s · ${BRAND.name}` },
  description: "O ranking da corrida de rua do Brasil. Grátis. Coloque suas melhores marcas e veja seu lugar na sua cidade, no seu estado e no Brasil. O pace é seu. O movimento é nosso.",
  openGraph: { type: "website", locale: "pt_BR", siteName: BRAND.name, images: ["/og.png"] },
  icons: { icon: BRAND.logos.icon, apple: BRAND.logos.icon },
};

export const viewport: Viewport = { themeColor: "#000000", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${vietnam.variable} ${gambetta.variable} ${marker.variable} ${hand.variable} ${mono.variable}`}>
      <body>
        <PaperDefs />
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-black focus:px-4 focus:py-2 focus:text-white">Pular para o conteúdo</a>
        {children}
        {SIMULATED_DATA && <SimulatedBadge />}
        <Analytics />
      </body>
    </html>
  );
}
