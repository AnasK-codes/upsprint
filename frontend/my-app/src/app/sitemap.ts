import type { MetadataRoute } from "next";
import { siteUrl } from "@/utils/site";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!siteUrl) return [];
  return ["/", "/leaderboard", "/login", "/signup", "/privacy", "/terms"].map((path) => ({ url: new URL(path, siteUrl).href }));
}
