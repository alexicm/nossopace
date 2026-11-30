/** Condições para gsap.matchMedia (sempre separar desktop/mobile e movimento reduzido). */
export const MQ = {
  desktop: "(min-width: 1100px) and (prefers-reduced-motion: no-preference)",
  tablet: "(min-width: 768px) and (max-width: 1099px) and (prefers-reduced-motion: no-preference)",
  mobile: "(max-width: 767px) and (prefers-reduced-motion: no-preference)",
  motionOk: "(prefers-reduced-motion: no-preference)",
  reduce: "(prefers-reduced-motion: reduce)",
  fineHover: "(hover: hover) and (pointer: fine)",
} as const;
