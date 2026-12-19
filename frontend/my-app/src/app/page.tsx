import type { Metadata } from "next";
import { Hero } from "@/components/marketing/landing/Hero";
import { LandingFooter } from "@/components/marketing/landing/LandingFooter";
import { LandingNav } from "@/components/marketing/landing/LandingNav";
import { MoreReasons, PrivacyChoice, StopStalking } from "@/components/marketing/landing/NewSections";
import { PlatformTiles } from "@/components/marketing/landing/PlatformTiles";
import { FinalCta, GroupsAndRoadmap, RatingsAndVerification } from "@/components/marketing/landing/Sections";
import { ViewProvider } from "@/components/marketing/landing/view-context";
import { API_BASE, type LeaderboardEntry } from "@/services/api";
import { siteUrl } from "@/utils/site";

const title = "UpSprint | Track coding progress and compete with friends";
const description = "Link LeetCode, Codeforces, and CodeChef to track your practice, build streaks, and compete on public and private leaderboards.";

export const metadata: Metadata = {
  title,
  description,
  alternates: siteUrl ? { canonical: siteUrl.href } : undefined,
  openGraph: { title, description, type: "website", ...(siteUrl && { url: siteUrl.href }) },
  twitter: { card: "summary_large_image", title, description },
};

/** Real top coders for the preview. Falls back to the labelled sample when the API is unavailable or the board is still small. */
async function topCoders() {
  try {
    const api = process.env.INTERNAL_API_URL || API_BASE;
    const response = await fetch(`${api}/leaderboard/top/5`, { next: { revalidate: 120 }, signal: AbortSignal.timeout(1_500) });
    if (!response.ok) return undefined;
    const rows = await response.json() as LeaderboardEntry[];
    return Array.isArray(rows) && rows.length >= 3 ? rows.slice(0, 5) : undefined;
  } catch {
    return undefined;
  }
}

export default async function Home() {
  const live = await topCoders();
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "UpSprint",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    description,
    ...(siteUrl && { url: siteUrl.href }),
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };

  return (
    <ViewProvider>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <div className="solar-canvas landing-canvas flex min-h-dvh flex-col">
        <LandingNav />
        <div className="relative z-10 flex flex-1 flex-col gap-5 pt-3 pb-4">
          <Hero live={live} />
          <PlatformTiles />
          <StopStalking />
          <PrivacyChoice />
          <RatingsAndVerification />
          <GroupsAndRoadmap />
          <MoreReasons />
          <FinalCta />
          <LandingFooter />
        </div>
      </div>
    </ViewProvider>
  );
}
