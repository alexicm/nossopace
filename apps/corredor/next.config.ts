import type { NextConfig } from "next";
import { resolve } from "node:path";

const security = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  transpilePackages: ["@trb/shared", "@trb/database", "@trb/ranking-engine", "@trb/extraction-engine", "@trb/adapters", "@trb/integrity-engine"],
  serverExternalPackages: ["@electric-sql/pglite", "postgres", "exceljs", "unpdf"],
  // Migrations entram no bundle das funções (vitrine na Vercel aplica as migrations no PGlite em /tmp).
  outputFileTracingIncludes: { "/**": ["../../supabase/migrations/**", "./assets/demo/**"] },
  outputFileTracingRoot: resolve(import.meta.dirname, "../.."),
  turbopack: { root: resolve(import.meta.dirname, "../..") },
  images: { formats: ["image/avif", "image/webp"] },
  async headers() {
    return [{ source: "/(.*)", headers: security }];
  },
};
export default config;
