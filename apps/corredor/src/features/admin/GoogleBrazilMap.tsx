"use client";
import { useEffect, useRef, useState } from "react";

/** Centro aproximado (capital) de cada estado para os círculos do mapa. */
const UF_POS: Record<string, [number, number, string]> = {
  AC: [-9.97, -67.81, "Acre"], AL: [-9.65, -35.73, "Alagoas"], AM: [-3.12, -60.02, "Amazonas"], AP: [0.03, -51.07, "Amapá"], BA: [-12.97, -38.5, "Bahia"],
  CE: [-3.73, -38.52, "Ceará"], DF: [-15.79, -47.88, "Distrito Federal"], ES: [-20.32, -40.34, "Espírito Santo"], GO: [-16.68, -49.25, "Goiás"], MA: [-2.53, -44.3, "Maranhão"],
  MG: [-19.92, -43.94, "Minas Gerais"], MS: [-20.47, -54.62, "Mato Grosso do Sul"], MT: [-15.6, -56.1, "Mato Grosso"], PA: [-1.46, -48.49, "Pará"], PB: [-7.12, -34.86, "Paraíba"],
  PE: [-8.05, -34.88, "Pernambuco"], PI: [-5.09, -42.8, "Piauí"], PR: [-25.43, -49.27, "Paraná"], RJ: [-22.91, -43.17, "Rio de Janeiro"], RN: [-5.79, -35.21, "Rio Grande do Norte"],
  RO: [-8.76, -63.9, "Rondônia"], RR: [2.82, -60.67, "Roraima"], RS: [-30.03, -51.23, "Rio Grande do Sul"], SC: [-27.6, -48.55, "Santa Catarina"], SE: [-10.91, -37.07, "Sergipe"],
  SP: [-23.55, -46.63, "São Paulo"], TO: [-10.18, -48.33, "Tocantins"],
};

/** Estilo cinza e discreto (sem pontos de interesse), para os dados aparecerem. */
const STYLE = [
  { elementType: "geometry", stylers: [{ color: "#f3f2ef" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#6b6b6b" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#ffffff" }] },
  { featureType: "administrative.province", elementType: "geometry.stroke", stylers: [{ color: "#c9c6bf" }] },
  { featureType: "administrative.country", elementType: "geometry.stroke", stylers: [{ color: "#8f8b83" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "road", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#dfe6ea" }] },
];

type G = { maps: { Map: new (el: HTMLElement, o: object) => object; Circle: new (o: object) => { addListener: (e: string, f: () => void) => void }; InfoWindow: new () => { setContent: (s: string) => void; setPosition: (p: object) => void; open: (m: object) => void } } };
declare global { interface Window { google?: G; __npMapsReady?: () => void; gm_authFailure?: () => void } }

let loading: Promise<void> | null = null;
function loadMaps(key: string) {
  loading ??= new Promise<void>((resolve, reject) => {
    if (window.google?.maps) return resolve();
    window.__npMapsReady = () => resolve();
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&language=pt-BR&region=BR&callback=__npMapsReady`;
    s.async = true;
    s.onerror = () => reject(new Error("maps"));
    document.head.appendChild(s);
  });
  return loading;
}

/** Mapa do Google com um círculo por estado (tamanho = carteirinhas). Falhou (chave/endereço)? mostra o mapa em desenho. */
export function GoogleBrazilMap({ apiKey, counts, fallback }: { apiKey: string; counts: Record<string, number>; fallback: React.ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    window.gm_authFailure = () => setFailed(true); // chave recusada (ex.: restrita a outros sites)
    loadMaps(apiKey).then(() => {
      if (!alive || !el.current || !window.google) return;
      const g = window.google.maps;
      const map = new g.Map(el.current, { center: { lat: -14.5, lng: -52 }, zoom: 4, styles: STYLE, disableDefaultUI: true, zoomControl: true, gestureHandling: "cooperative", backgroundColor: "#f3f2ef" });
      const info = new g.InfoWindow();
      const max = Math.max(1, ...Object.values(counts));
      for (const [uf, n] of Object.entries(counts)) {
        const p = UF_POS[uf];
        if (!p || !n) continue;
        const c = new g.Circle({ map, center: { lat: p[0], lng: p[1] }, radius: 60_000 + 340_000 * Math.sqrt(n / max), strokeColor: "#111111", strokeOpacity: 0.55, strokeWeight: 1, fillColor: "#111111", fillOpacity: 0.18 + 0.32 * (n / max) });
        c.addListener("click", () => { info.setContent(`<strong>${p[2]}</strong><br>${n.toLocaleString("pt-BR")} carteirinha(s)`); info.setPosition({ lat: p[0], lng: p[1] }); info.open(map); });
      }
    }).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [apiKey, counts]);

  if (failed) return <>{fallback}</>;
  return <div ref={el} role="img" aria-label="Mapa do Brasil (Google Maps) com carteirinhas por estado" className="h-[420px] w-full overflow-hidden rounded-lg bg-[#f3f2ef]" />;
}
