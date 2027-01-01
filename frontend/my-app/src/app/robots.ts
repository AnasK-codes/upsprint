import type { MetadataRoute } from "next";
import { siteUrl } from "@/utils/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/design", "/profile", "/dashboard", "/notifications", "/onboarding", "/reset-password", "/oauth-success"] },
    ...(siteUrl && { sitemap: new URL("/sitemap.xml", siteUrl).href }),
  };
}
