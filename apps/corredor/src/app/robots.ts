import type { MetadataRoute } from "next";
import { BRAND } from "@/config/brand";
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/minha-conta", "/cadastro", "/entrar", "/verificar", "/admin", "/api"] }], sitemap: `${BRAND.domain}/sitemap.xml` };
}
