"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { gsap, ScrollTrigger, SplitText, useGSAP } from "@/lib/motion/gsap";
import { MQ } from "@/lib/motion/breakpoints";
import { BRAND } from "@/config/brand";
import { Logo } from "@/components/ui/Logo";

const NAV = [
  { href: "/ranking", label: "Ranking" },
  { href: "/eventos", label: "Calendário" },
  { href: "/assessorias", label: "Assessorias" },
  { href: "/movimento", label: "O movimento" },
];

/**
 * Header editorial que inverte o tema sobre seções escuras ([data-theme="dark"]).
 * Transparente no topo; depois da rolagem fica fixo com fundo sólido (claro ou escuro conforme a seção).
 */
export function Header({ signedIn }: { signedIn: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [dark, setDark] = useState(false);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useGSAP(() => {
    const sections = gsap.utils.toArray<HTMLElement>("[data-theme='dark']");
    sections.forEach((s) =>
      ScrollTrigger.create({ trigger: s, start: "top 40px", end: "bottom 40px", onToggle: (self) => setDark(self.isActive) }),
    );
    const mm = gsap.matchMedia();
    mm.add(MQ.motionOk, () => {
      gsap.from(ref.current!, { yPercent: -100, duration: 0.8, ease: "race", delay: 0.2 });
    });
    ScrollTrigger.create({ start: 24, end: "max", onToggle: (self) => setScrolled(self.isActive) });
    return () => mm.revert();
  });

  return (
    <header ref={ref} className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${dark ? "text-white" : "text-black"}`}>
      <div aria-hidden className={`absolute inset-0 -z-10 transition-[background-color,box-shadow] duration-300 ${scrolled ? (dark ? "bg-black/92 shadow-[0_1px_0_rgba(255,255,255,.12)] backdrop-blur-md" : "bg-paper/95 shadow-[0_1px_0_rgba(0,0,0,.12)] backdrop-blur-md") : "bg-transparent"}`} />
      <nav aria-label="Principal" className="grid-ed h-[var(--header-h)] items-center">
        <Link href="/" className="col-span-2 flex items-center" aria-label={`${BRAND.name}, página inicial`}>
          <Logo tone={dark ? "light" : "dark"} compact className="text-[19px] lg:text-[22px]" />
        </Link>
        <ul className="col-span-6 hidden justify-center gap-8 text-sm font-medium lg:col-start-4 lg:flex">
          {NAV.map((n) => (
            <li key={n.href}><Link href={n.href} className="relative py-2 after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:origin-left after:scale-x-0 after:bg-acid after:transition-transform after:duration-300 hover:after:scale-x-100">{n.label}</Link></li>
          ))}
        </ul>
        <div className="col-span-2 col-start-3 flex items-center justify-end gap-2 md:col-span-4 md:col-start-5 lg:col-span-3 lg:col-start-10">
          <Link href={signedIn ? "/minha-conta" : "/entrar"} className="hidden px-3 py-2 text-sm font-medium md:inline">{signedIn ? "Minha conta" : "Entrar"}</Link>
          {!signedIn && (
            <Link href="/cadastro" className={`hidden h-10 items-center px-4 text-sm font-bold md:inline-flex ${dark ? "bg-white text-black" : "bg-black text-white"}`}>Quero minha carteirinha</Link>
          )}
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger className="flex h-10 items-center gap-2 px-2 text-sm font-bold lg:hidden" aria-label="Abrir menu">
              menu <span aria-hidden className="flex flex-col gap-1"><span className="block h-[2px] w-5 bg-current" /><span className="block h-[2px] w-3 bg-current" /></span>
            </Dialog.Trigger>
            <Dialog.Portal>
              <MobileMenu signedIn={signedIn} onNavigate={() => setOpen(false)} />
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </nav>
    </header>
  );
}

function MobileMenu({ signedIn, onNavigate }: { signedIn: boolean; onNavigate: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MQ.motionOk, () => {
      gsap.from(ref.current!, { clipPath: "inset(0 0 100% 0)", duration: 0.6, ease: "race" });
      ref.current!.querySelectorAll<HTMLElement>("[data-split]").forEach((el, i) =>
        SplitText.create(el, { type: "chars", mask: "chars", onSplit: (s) => gsap.from(s.chars, { yPercent: 110, stagger: 0.015, duration: 0.6, ease: "sprint", delay: 0.2 + i * 0.07 }) }),
      );
    });
    return () => mm.revert();
  }, { scope: ref });
  const items = [...NAV, signedIn ? { href: "/minha-conta", label: "Minha conta" } : { href: "/entrar", label: "Entrar" }];
  return (
    <Dialog.Content ref={ref} className="fixed inset-0 z-[60] flex flex-col bg-black text-white safe-bottom" aria-describedby={undefined}>
      <Dialog.Title className="sr-only">Menu</Dialog.Title>
      <div className="grid-ed h-[var(--header-h)] items-center">
        <Logo tone="light" compact className="col-span-2 text-[20px]" />
        <Dialog.Close className="col-span-2 col-start-3 justify-self-end px-2 py-2 text-sm font-bold md:col-start-7">fechar ×</Dialog.Close>
      </div>
      <ol className="mt-6 flex-1 space-y-1 px-[var(--margin)]">
        {items.map((n, i) => (
          <li key={n.href} className={i % 2 ? "pl-[18%]" : ""}>
            <Link href={n.href} onClick={onNavigate} className="flex items-baseline gap-3">
              <span className="t-label t-num text-acid">{String(i + 1).padStart(2, "0")}</span>
              <span data-split className="t-h1 block">{n.label.toLowerCase()}</span>
            </Link>
          </li>
        ))}
      </ol>
      {!signedIn && (
        <div className="px-[var(--margin)] pb-6">
          <Link href="/cadastro" onClick={onNavigate} className="flex h-14 items-center justify-between bg-white px-5 font-bold text-black">Quero minha carteirinha grátis <span className="size-2 bg-acid" /></Link>
        </div>
      )}
    </Dialog.Content>
  );
}
