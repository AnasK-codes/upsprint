import type { Metadata } from "next";
import { Hero } from "@/components/marketing/landing/Hero";
import { LandingFooter } from "@/components/marketing/landing/LandingFooter";
import { LandingNav } from "@/components/marketing/landing/LandingNav";
import { PlatformTiles } from "@/components/marketing/landing/PlatformTiles";
import { FinalCta, GroupsAndRoadmap, RatingsAndVerification } from "@/components/marketing/landing/Sections";
import { ViewProvider } from "@/components/marketing/landing/view-context";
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

export default function Home() {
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
      <div className="solar-canvas flex min-h-dvh flex-col">
        <div className="hero-curve hero-curve-1" aria-hidden="true" />
        <div className="hero-curve hero-curve-2" aria-hidden="true" />
        <div className="hero-curve hero-curve-3" aria-hidden="true" />
        <LandingNav />
        <div className="relative z-10 flex flex-1 flex-col gap-8 pt-6 pb-4">
          <Hero />
          <PlatformTiles />
          <RatingsAndVerification />
          <GroupsAndRoadmap />
          <FinalCta />
          <LandingFooter />
        </div>
      </div>
    </ViewProvider>
  );
}
