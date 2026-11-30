import "server-only";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";

/**
 * Armazenamento PRIVADO de arquivos. Local: data/uploads-corredor (fora de /public).
 * Produção: Supabase Storage (buckets privados + URLs assinadas). Nada é servido sem checar o dono.
 */
const ROOT = process.env.VERCEL ? "/tmp/uploads-corredor" : resolve(process.cwd(), "../../data/uploads-corredor");

const SIGNATURES: Array<{ mime: string; ext: string; test: (b: Buffer) => boolean }> = [
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/png", ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/webp", ext: "webp", test: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
  { mime: "application/pdf", ext: "pdf", test: (b) => b.subarray(0, 5).toString() === "%PDF-" },
];

/** Valida pelo CONTEÚDO (assinatura), não pela extensão ou MIME declarado. */
export function sniff(buf: Buffer, allowed: string[]): { mime: string; ext: string } | null {
  const hit = SIGNATURES.find((s) => s.test(buf));
  return hit && allowed.includes(hit.mime) ? hit : null;
}

export async function putPrivate(ownerId: string, buf: Buffer, ext: string): Promise<{ path: string; sha256: string }> {
  const path = `${ownerId}/${randomUUID()}.${ext}`;
  const full = resolve(ROOT, path);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, buf, { mode: 0o600 });
  return { path, sha256: createHash("sha256").update(buf).digest("hex") };
}

export async function getPrivate(path: string): Promise<Buffer> {
  const full = resolve(ROOT, path);
  if (!full.startsWith(ROOT + "/")) throw new Error("caminho inválido");
  return readFile(full);
}

export async function deletePrivate(path: string) {
  const full = resolve(ROOT, path);
  if (full.startsWith(ROOT + "/")) await unlink(full).catch(() => {});
}
