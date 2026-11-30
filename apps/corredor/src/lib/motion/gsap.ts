"use client";
/**
 * Registro ÚNICO dos plugins GSAP (gsap 3.15, 100% gratuito incluindo SplitText/MorphSVG/DrawSVG).
 * Importe gsap e plugins SEMPRE daqui, nunca direto de "gsap".
 */
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { Flip } from "gsap/Flip";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";
import { Observer } from "gsap/Observer";
import { CustomEase } from "gsap/CustomEase";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, Flip, DrawSVGPlugin, MotionPathPlugin, MorphSVGPlugin, Observer, CustomEase, ScrollToPlugin);
  // Curvas proprietárias (ver easings.ts)
  CustomEase.create("race", "M0,0 C0.12,0 0.18,0.06 0.3,0.38 0.42,0.72 0.56,1 1,1");
  CustomEase.create("sprint", "M0,0 C0.7,0 0.2,1 1,1");
  CustomEase.create("stride", "M0,0 C0.25,0.1 0.25,1 1,1");
  gsap.defaults({ ease: "race", duration: 0.8 });
  ScrollTrigger.config({ ignoreMobileResize: true });
  // Fontes mudam métricas: recalcula triggers quando carregarem.
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

export { gsap, useGSAP, ScrollTrigger, SplitText, Flip, DrawSVGPlugin, MotionPathPlugin, MorphSVGPlugin, Observer, CustomEase, ScrollToPlugin };
