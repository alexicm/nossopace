/** Filtros SVG globais: borda de papel recortado (leve) e rasgado (forte). Decorativo. */
export function PaperDefs() {
  return (
    <svg aria-hidden width="0" height="0" style={{ position: "absolute" }}>
      <defs>
        <filter id="paper-edge" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="paper-torn" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="8" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="ink" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="2" result="t" />
          <feColorMatrix in="t" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -2.2 1.35" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="out" />
        </filter>
        <pattern id="calcadao" width="120" height="60" patternUnits="userSpaceOnUse">
          <rect width="120" height="60" fill="#F4EEE2" />
          <path d="M0 30 C 20 0, 40 0, 60 30 S 100 60, 120 30 L120 60 L0 60 Z" fill="#000" />
        </pattern>
      </defs>
    </svg>
  );
}
