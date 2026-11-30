/** Peças de papel do cartaz: faixa com fita, sol de triângulos, ondas do calçadão, "××" da RUNZ. */
export function Strip({ children, className = "", rotate = -2, tone = "paper" }: { children: React.ReactNode; className?: string; rotate?: number; tone?: "paper" | "white" | "sun" | "pink" | "acid" }) {
  const bg = { paper: "bg-paper", white: "bg-white", sun: "bg-sun", pink: "bg-pink", acid: "bg-acid" }[tone];
  return (
    <span className={`paper-cut relative inline-block px-3 py-1.5 font-marker uppercase text-black shadow-[2px_3px_0_rgba(0,0,0,.18)] ${bg} ${className}`} style={{ transform: `rotate(${rotate}deg)` }}>
      {children}
    </span>
  );
}

export function PaperSun({ className = "" }: { className?: string }) {
  const rays = Array.from({ length: 9 }, (_, i) => i * 40);
  return (
    <svg viewBox="0 0 200 200" className={`paper-cut ${className}`} aria-hidden>
      {rays.map((r) => (
        <polygon key={r} points="100,8 114,58 86,58" fill="#FFC629" transform={`rotate(${r} 100 100)`} />
      ))}
      <circle cx="100" cy="100" r="42" fill="#FFC629" />
    </svg>
  );
}

export function Calcadao({ className = "" }: { className?: string }) {
  return (
    <svg className={className} preserveAspectRatio="none" viewBox="0 0 1200 60" aria-hidden>
      <rect width="1200" height="60" fill="url(#calcadao)" />
    </svg>
  );
}

export function RunzStars({ className = "", color = "currentColor" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 120 50" className={className} aria-hidden fill={color}>
      <path d="M8 4 L24 18 L40 4 L44 8 L30 25 L44 42 L40 46 L24 32 L8 46 L4 42 L18 25 L4 8 Z" />
      <path d="M76 4 L92 18 L108 4 L112 8 L98 25 L112 42 L108 46 L92 32 L76 46 L72 42 L86 25 L72 8 Z" />
    </svg>
  );
}
