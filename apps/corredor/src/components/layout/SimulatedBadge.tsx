/** Selo fixo: avisa, em todas as páginas, que o site mostra dados de demonstração. */
export function SimulatedBadge() {
  return (
    <p role="note" className="pointer-events-none fixed bottom-3 right-3 z-[45] flex items-center gap-2 bg-black px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-white shadow-[0_6px_20px_rgba(0,0,0,.35)]">
      <span aria-hidden className="inline-block h-2 w-2 animate-pulse bg-acid" />
      demonstração · dados simulados
    </p>
  );
}
