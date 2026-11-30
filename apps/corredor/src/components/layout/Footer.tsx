import Link from "next/link";
import { BRAND } from "@/config/brand";
import { Logo } from "@/components/ui/Logo";

export function Footer() {
  return (
    <footer data-theme="dark" className="on-dark bg-black text-white">
      <div className="grid-ed gap-y-10 py-16">
        <div className="col-span-4 md:col-span-4">
          <Logo tone="light" className="text-[30px]" />
          <p className="t-lead mt-6 max-w-sm text-white/70">A carteirinha digital de quem corre no Brasil. Grátis. O pace é seu. O movimento é nosso.</p>
        </div>
        <nav className="col-span-2 md:col-span-2 md:col-start-7 lg:col-start-8" aria-label="Plataforma">
          <p className="t-label text-white/60">plataforma</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link href="/cadastro">Minha carteirinha</Link></li><li><Link href="/ranking">Ranking</Link></li>
            <li><Link href="/eventos">Calendário</Link></li><li><Link href="/assessorias">Assessorias</Link></li><li><Link href="/empresas">Para empresas</Link></li><li><Link href="/movimento">O movimento</Link></li>
          </ul>
        </nav>
        <nav className="col-span-2 md:col-span-2 lg:col-start-10" aria-label="Legal">
          <p className="t-label text-white/60">transparência</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link href="/privacidade">Privacidade</Link></li><li><Link href="/termos">Termos</Link></li>
            <li><a href={`mailto:${BRAND.contact.privacy}`}>Seus dados</a></li>
          </ul>
        </nav>
        <p className="col-span-full border-t border-white/15 pt-6 text-xs text-white/60">
          © {new Date().getFullYear()} {BRAND.legalName}. {BRAND.hashtag}. Lançamento nacional previsto para {BRAND.launch}. {BRAND.credentialDisclaimer}
        </p>
      </div>
    </footer>
  );
}
