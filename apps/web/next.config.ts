import type { NextConfig } from "next";
import { resolve } from "node:path";

const config: NextConfig = {
  transpilePackages: ["@trb/shared", "@trb/database", "@trb/ranking-engine", "@trb/extraction-engine", "@trb/integrity-engine"],
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  outputFileTracingRoot: resolve(import.meta.dirname, "../.."),
  turbopack: { root: resolve(import.meta.dirname, "../..") },
};
export default config;
