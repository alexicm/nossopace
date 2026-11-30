/**
 * Carimbo postal da identidade (referência do Alex): círculo duplo tracejado com texto em volta,
 * miolo com as cores do Brasil (círculo verde, losango amarelo, disco azul — sem brasão nem lema oficial)
 * e linhas onduladas de obliteração. Tinta "gasta" via filtro #ink.
 */
export function Postmark({ year, city, className = "", tone = "#FFFFFF", waves = true }: { year: number; city?: string | null; className?: string; tone?: string; waves?: boolean }) {
  const top = "BRASIL · CORRE";
  const bottom = (city ? city.toUpperCase().slice(0, 16) : "IDENTIDADE") + ` · ${year}`;
  return (
    <svg viewBox="0 0 420 200" className={className} aria-hidden>
      <g filter="url(#ink)" opacity="0.92">
        <defs>
          <path id="pm-top" d="M 40 100 A 60 60 0 0 1 160 100" />
          <path id="pm-bottom" d="M 30 100 A 70 70 0 0 0 170 100" />
        </defs>
        <circle cx="100" cy="100" r="88" fill="none" stroke={tone} strokeWidth="3" strokeDasharray="14 5 3 5" />
        <circle cx="100" cy="100" r="54" fill="none" stroke={tone} strokeWidth="2" strokeDasharray="10 4" />
        <circle cx="100" cy="100" r="46" fill="#0A9A4A" />
        <polygon points="100,62 140,100 100,138 60,100" fill="#FFC629" />
        <circle cx="100" cy="100" r="20" fill="#1D3FD8" />
        <path d="M 82 96 Q 100 88 118 98" stroke="#F4EEE2" strokeWidth="3" fill="none" />
        <text fontFamily="var(--font-mono), monospace" fontWeight="700" fontSize="17" letterSpacing="6" fill={tone}>
          <textPath href="#pm-top" startOffset="50%" textAnchor="middle" dominantBaseline="text-after-edge">{top}</textPath>
        </text>
        <text fontFamily="var(--font-mono), monospace" fontWeight="700" fontSize="15" letterSpacing="4" fill={tone}>
          <textPath href="#pm-bottom" startOffset="50%" textAnchor="middle" dominantBaseline="hanging">{bottom}</textPath>
        </text>
        {waves && [64, 86, 108, 130].map((y, i) => (
          <path key={y} d={`M 150 ${y} C 190 ${y - 18}, 220 ${y + 18}, 260 ${y} S 330 ${y - 18}, 370 ${y} S 410 ${y + 10}, 420 ${y}`} stroke={tone} strokeWidth="3" fill="none" strokeDasharray={i % 2 ? "26 8" : "40 6 8 6"} />
        ))}
      </g>
    </svg>
  );
}
