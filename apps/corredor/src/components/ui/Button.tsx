import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "black" | "white" | "outline" | "outline-light";
const styles: Record<Variant, string> = {
  black: "bg-black text-white hover:bg-graphite",
  white: "bg-white text-black hover:bg-offwhite",
  outline: "border border-black text-black hover:bg-black hover:text-white",
  "outline-light": "border border-white/60 text-white hover:bg-white hover:text-black",
};

/** Botão com rolagem de texto mascarada no hover (dois rótulos sobrepostos). */
export function ButtonLink({ href, children, variant = "black", className = "", ...rest }: { href: string; variant?: Variant } & Omit<ComponentProps<typeof Link>, "href">) {
  return (
    <Link href={href} className={`group relative inline-flex h-14 items-center gap-3 px-6 text-[15px] font-bold transition-colors duration-200 ${styles[variant]} ${className}`} {...rest}>
      <Roll>{children}</Roll>
      <span aria-hidden className="inline-block size-2 bg-acid transition-transform duration-300 ease-[var(--ease-out-race)] group-hover:translate-x-1 group-hover:rotate-45" />
    </Link>
  );
}

export function Button({ variant = "black", className = "", children, ...rest }: { variant?: Variant } & ComponentProps<"button">) {
  return (
    <button className={`group relative inline-flex h-14 items-center justify-center gap-3 px-6 text-[15px] font-bold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]} ${className}`} {...rest}>
      <Roll>{children}</Roll>
    </button>
  );
}

function Roll({ children }: { children: React.ReactNode }) {
  return (
    <span className="relative block overflow-hidden">
      <span className="block transition-transform duration-300 ease-[var(--ease-out-race)] group-hover:-translate-y-full motion-reduce:transition-none">{children}</span>
      <span aria-hidden className="absolute inset-0 block translate-y-full transition-transform duration-300 ease-[var(--ease-out-race)] group-hover:translate-y-0 motion-reduce:hidden">{children}</span>
    </span>
  );
}
