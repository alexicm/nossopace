import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { PREVIEW_UNPUBLISHED } from "@/lib/db";

export const metadata: Metadata = {
  title: { default: "TOP RESULTS BR · Resultados e rankings de corrida", template: "%s · TOP RESULTS BR" },
  description: "Resultados de corrida de rua com origem rastreável, integridade verificada e rankings com metodologia pública.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh">
        {PREVIEW_UNPUBLISHED && (
          <div className="bg-warn/15 text-warn text-xs px-4 py-1.5 text-center border-b border-warn/30">
            Prévia local: exibe dados ainda <strong>não publicados</strong> (aguardando revisão e autorização da fonte). Nada aqui está público.
          </div>
        )}
        <header className="border-b border-line">
          <nav className="mx-auto max-w-6xl px-4 h-14 flex items-center gap-6 text-sm">
            <Link href="/" className="font-semibold tracking-tight flex items-center gap-2">
              <span className="inline-block size-2.5 rounded-full bg-volt" aria-hidden />
              TOP RESULTS <span className="text-volt">BR</span>
            </Link>
            <Link href="/ranking/maratona" className="text-mute hover:text-text">Ranking</Link>
            <Link href="/provas" className="text-mute hover:text-text">Provas</Link>
            <Link href="/metodologia" className="text-mute hover:text-text">Metodologia</Link>
            <Link href="/transparencia" className="text-mute hover:text-text">Transparência</Link>
            <Link href="/os" className="ml-auto text-xs px-2.5 py-1 rounded-md border border-line text-mute hover:text-text">Running Data OS</Link>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        <footer className="border-t border-line mt-16">
          <div className="mx-auto max-w-6xl px-4 py-6 text-xs text-mute flex flex-wrap gap-4 justify-between">
            <span>Cada resultado tem fonte e hash do registro original. Correções e remoções: página de Transparência.</span>
            <span>Infraestrutura de dados · v0.1</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
