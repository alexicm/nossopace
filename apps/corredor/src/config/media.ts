/**
 * Matriz de fotografias (direção em docs/CREATIVE_DIRECTION.md › "Matriz de produção").
 * Enquanto `src` for null, o quadro usa a composição gráfica (não é placeholder: é a versão tipográfica).
 * Quando houver foto LICENCIADA, basta preencher o caminho em /public/images/... — o tratamento P&B é automático.
 */
export interface PhotoSlot { id: string; src: string | null; alt: string; brief: string }
export const HERO_PHOTOS: PhotoSlot[] = [
  { id: "HERO-01", src: null, alt: "", brief: "Retrato próximo, grande angular, corredora amadora 30-45 anos, rua de capital, contraluz da manhã. Vertical 4:5." },
  { id: "HERO-02", src: null, alt: "", brief: "Pés e asfalto em movimento, linha de largada pintada, baixa altura. Quadrado." },
  { id: "HERO-03", src: null, alt: "", brief: "Atleta de elite em ritmo de prova, panorâmica com borrão de velocidade. 3:2." },
  { id: "HERO-04", src: null, alt: "", brief: "Corredor 60+ sorrindo após a chegada, medalha, P&B alto contraste. 4:5." },
  { id: "HERO-05", src: null, alt: "", brief: "Grupo de assessoria na periferia, madrugada, luz de poste. 16:9." },
];
