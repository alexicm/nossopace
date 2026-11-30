import "server-only";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { ImageResponse } from "next/og";
import QRCode from "qrcode";
import { BRAND } from "@/config/brand";
import { db } from "@/lib/server/db";
import { getPrivate } from "@/lib/server/storage";
import type { IssuedIdentity } from "@/features/onboarding/service";

const FONT_DIR = resolve(process.cwd(), "assets/fonts");
const font = (f: string) => readFile(resolve(FONT_DIR, f));

export type CardVariant = "card" | "social";

/**
 * Gera a carteirinha (1012x638, proporção ID-1) ou a versão social (1080x1350).
 * Só dados autorizados: nome esportivo, cidade/UF (se permitido), número, emissão, fundador e QR.
 * Nunca CPF, nascimento ou e-mail.
 */
export async function renderCard(id: IssuedIdentity, variant: CardVariant): Promise<ImageResponse> {
  const d = await db();
  const [pref] = await d.query<{ show_city: boolean }>(`select show_city from privacy_preferences where athlete_id = $1`, [id.athleteId]);
  const [ph] = await d.query<{ storage_path: string; mime: string }>(`select storage_path, mime from athlete_photos where athlete_id = $1 and is_current`, [id.athleteId]);
  const photo = ph ? `data:${ph.mime};base64,${(await getPrivate(ph.storage_path)).toString("base64")}` : null;
  const verifyUrl = `${BRAND.domain}/verificar/${id.verificationToken}`;
  const qr = await QRCode.toDataURL(verifyUrl, { margin: 0, width: 220, color: { dark: "#FFFFFF", light: "#000000" }, errorCorrectionLevel: "M" });
  // Carimbo postal (versão sem texto curvo: o renderizador de imagem não tem as fontes do sistema).
  const waves = [64, 86, 108, 130].map((y) => `<path d="M150 ${y} C190 ${y - 18},220 ${y + 18},260 ${y} S330 ${y - 18},370 ${y} S410 ${y + 10},420 ${y}" stroke="#fff" stroke-width="3" fill="none" stroke-dasharray="30 8"/>`).join("");
  const postmarkSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 200"><circle cx="100" cy="100" r="88" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="14 5 3 5"/><circle cx="100" cy="100" r="54" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="10 4"/><circle cx="100" cy="100" r="46" fill="#0A9A4A"/><polygon points="100,62 140,100 100,138 60,100" fill="#FFC629"/><circle cx="100" cy="100" r="20" fill="#1D3FD8"/><path d="M82 96 Q100 88 118 98" stroke="#F4EEE2" stroke-width="3" fill="none"/>${waves}</svg>`;
  const postmark = `data:image/svg+xml;base64,${Buffer.from(postmarkSvg).toString("base64")}`;
  const place = pref?.show_city !== false && id.city ? `${id.city} · ${id.uf}` : "Brasil";
  const issued = new Date(id.issuedAt).toLocaleDateString("pt-BR");
  const [black, blackItalic, regular, bold] = await Promise.all([font("BeVietnamPro-Black.ttf"), font("BeVietnamPro-BlackItalic.ttf"), font("BeVietnamPro-Regular.ttf"), font("BeVietnamPro-Bold.ttf")]);
  const fonts = [
    { name: "BVP", data: black, weight: 900 as const, style: "normal" as const },
    { name: "BVP", data: blackItalic, weight: 900 as const, style: "italic" as const },
    { name: "BVP", data: regular, weight: 400 as const, style: "normal" as const },
    { name: "BVP", data: bold, weight: 700 as const, style: "normal" as const },
  ];

  const card = (w: number, h: number) => (
    <div style={{ width: w, height: h, display: "flex", background: "#000", color: "#fff", fontFamily: "BVP", position: "relative", overflow: "hidden" }}>
      {/* Race Line */}
      <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }} viewBox={`0 0 ${w} ${h}`}>
        <path d={`M -10 ${h * 0.82} C ${w * 0.25} ${h * 0.6}, ${w * 0.45} ${h * 0.98}, ${w * 0.7} ${h * 0.72} S ${w * 0.95} ${h * 0.5}, ${w + 10} ${h * 0.58}`} stroke="#B8F705" strokeWidth={3} fill="none" />
      </svg>
      <img src={postmark} width={w * 0.44} height={w * 0.21} style={{ position: "absolute", left: w * 0.17, top: h * 0.47, transform: "rotate(-8deg)", opacity: 0.9 }} />
      <div style={{ display: "flex", flexDirection: "column", width: w * 0.36, padding: 36, gap: 18 }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}><span style={{ fontSize: 34, fontWeight: 900, fontStyle: "italic", letterSpacing: -1.5 }}>nosso<span style={{ color: "#B8F705" }}>pace</span><span style={{ color: "#FF025A" }}>.</span></span></div>
        <div style={{ display: "flex", width: w * 0.36 - 72, height: w * 0.36 - 72, background: "#1D1D1D", border: "1px solid #333" }}>
          {photo ? (
            <img src={photo} width={w * 0.36 - 72} height={w * 0.36 - 72} style={{ objectFit: "cover", filter: "grayscale(1) contrast(1.25)" }} />
          ) : (
            <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", fontSize: 120, fontWeight: 900, fontStyle: "italic", color: "#B8F705" }}>
              {id.name.slice(0, 1).toLowerCase()}
            </div>
          )}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "36px 40px 36px 8px", justifyContent: "space-between" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, letterSpacing: 3, textTransform: "uppercase", color: "#BDBDBD" }}>
          <span>{BRAND.credentialName}</span>
          {id.founderNumber ? <span style={{ color: "#000", background: "#FF025A", padding: "4px 10px", letterSpacing: 2 }}>fundador nº {id.founderNumber}</span> : <span />}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: id.name.length > 22 ? 46 : 60, fontWeight: 900, fontStyle: "italic", lineHeight: 0.95, letterSpacing: -2 }}>{id.name.toLowerCase()}</div>
          <div style={{ fontSize: 22, marginTop: 10, color: "#EFE8DA" }}>{place}</div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 13, letterSpacing: 3, color: "#8A8A8A" }}>REGISTRO</span>
            <span style={{ fontSize: 44, fontWeight: 900, letterSpacing: 1, color: "#B8F705" }}>{id.registrationNumber}</span>
            <span style={{ fontSize: 14, color: "#8A8A8A" }}>emitida {issued} · desde {id.entryYear} · ativa</span>
          </div>
          <img src={qr} width={118} height={118} />
        </div>
        <div style={{ fontSize: 11, color: "#6B6B6B" }}>{BRAND.credentialDisclaimer}</div>
      </div>
    </div>
  );

  if (variant === "card") return new ImageResponse(card(1012, 638), { width: 1012, height: 638, fonts });
  // Versão social: composição editorial vertical com a carteirinha + convite (sem dados privados).
  return new ImageResponse(
    <div style={{ width: 1080, height: 1350, display: "flex", flexDirection: "column", background: "#fff", fontFamily: "BVP", padding: 34 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, color: "#000" }}>
        <span style={{ fontWeight: 700 }}>nossopace. · {BRAND.hashtag}</span>
        <span style={{ color: "#FF025A", fontWeight: 700 }}>●</span>
      </div>
      <div style={{ display: "flex", fontSize: 128, fontWeight: 900, fontStyle: "italic", letterSpacing: -6, lineHeight: 0.9, marginTop: 40 }}>o pace é seu. o movimento é nosso.</div>
      <div style={{ display: "flex", marginTop: 60, transform: "rotate(-3deg)" }}>{card(1012, 638)}</div>
      <div style={{ display: "flex", marginTop: "auto", justifyContent: "space-between", fontSize: 24 }}>
        <span>faça sua carteirinha grátis: {BRAND.domain.replace(/^https?:\/\//, "")}</span>
        <span style={{ background: "#B8F705", padding: "2px 10px", fontWeight: 700 }}>gratuito</span>
      </div>
    </div>,
    { width: 1080, height: 1350, fonts },
  );
}
