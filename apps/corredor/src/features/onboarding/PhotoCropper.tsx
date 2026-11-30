"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Recorte quadrado no navegador (arrastar + zoom). Exporta JPEG 800x800 sem metadados (o canvas descarta EXIF/GPS).
 * Sem reconhecimento facial.
 */
export function PhotoCropper({ file, onCancel, onConfirm, busy }: { file: File; onCancel: () => void; onConfirm: (blob: Blob) => void; busy?: boolean }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = u;
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const size = 320;
  const base = img ? Math.max(size / img.width, size / img.height) : 1;
  const w = img ? img.width * base * zoom : size;
  const h = img ? img.height * base * zoom : size;
  const clamp = (p: { x: number; y: number }) => ({ x: Math.min(0, Math.max(size - w, p.x)), y: Math.min(0, Math.max(size - h, p.y)) });
  useEffect(() => setPos((p) => clamp(p.x === 0 && p.y === 0 ? { x: (size - w) / 2, y: (size - h) / 2 } : p)), [img, zoom]); // eslint-disable-line

  function exportCrop() {
    if (!img) return;
    const out = 800;
    const c = document.createElement("canvas");
    c.width = out;
    c.height = out;
    const ctx = c.getContext("2d")!;
    const k = out / size;
    ctx.drawImage(img, pos.x * k, pos.y * k, w * k, h * k);
    c.toBlob((b) => b && onConfirm(b), "image/jpeg", 0.88);
  }

  return (
    <div>
      <div ref={box} className="relative mx-auto touch-none select-none overflow-hidden bg-graphite" style={{ width: size, height: size, maxWidth: "100%" }}
        onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y }; }}
        onPointerMove={(e) => { if (drag.current) setPos(clamp({ x: drag.current.px + e.clientX - drag.current.x, y: drag.current.py + e.clientY - drag.current.y })); }}
        onPointerUp={() => (drag.current = null)}
        role="application" aria-label="Arraste para enquadrar a fotografia">
        {url && img && <img src={url} alt="" draggable={false} className="absolute max-w-none grayscale contrast-125" style={{ width: w, height: h, left: pos.x, top: pos.y }} />}
        <div aria-hidden className="pointer-events-none absolute inset-0 border-2 border-acid" />
      </div>
      <label className="mx-auto mt-4 flex max-w-[320px] items-center gap-3 text-sm text-white/70">
        zoom
        <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-[#B8F705]" />
      </label>
      <div className="mt-2 flex justify-center gap-2">
        <button type="button" onClick={() => setPos((p) => clamp({ x: p.x + 10, y: p.y }))} className="min-h-12 px-3 text-sm text-white/70" aria-label="Mover para a direita">→</button>
        <button type="button" onClick={() => setPos((p) => clamp({ x: p.x - 10, y: p.y }))} className="min-h-12 px-3 text-sm text-white/70" aria-label="Mover para a esquerda">←</button>
        <button type="button" onClick={() => setPos((p) => clamp({ x: p.x, y: p.y + 10 }))} className="min-h-12 px-3 text-sm text-white/70" aria-label="Mover para baixo">↓</button>
        <button type="button" onClick={() => setPos((p) => clamp({ x: p.x, y: p.y - 10 }))} className="min-h-12 px-3 text-sm text-white/70" aria-label="Mover para cima">↑</button>
      </div>
      <p className="mt-2 text-center text-xs text-white/50">Prévia em preto e branco, como na carteirinha. A foto é guardada colorida e em arquivo privado.</p>
      <div className="mt-6 flex justify-center gap-3">
        <button type="button" onClick={onCancel} className="min-h-12 px-4 text-sm font-bold text-white/70">trocar foto</button>
        <button type="button" onClick={exportCrop} disabled={!img || busy} className="min-h-12 bg-acid px-6 text-sm font-black text-black disabled:opacity-40">{busy ? "enviando…" : "usar esta foto"}</button>
      </div>
    </div>
  );
}
