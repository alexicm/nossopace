import Link from "next/link";
export default function NotFound() {
  return (
    <main className="grid min-h-[100svh] place-items-center bg-black px-[var(--margin)] text-white">
      <div><p className="t-mega">desvio de rota.</p><p className="t-lead mt-6 text-white/70">Essa página não existe ou não está pública.</p><Link href="/" className="mt-8 inline-flex h-14 items-center bg-white px-6 font-bold text-black">Voltar à largada</Link></div>
    </main>
  );
}
