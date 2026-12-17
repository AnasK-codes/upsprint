import { Baloo_2, Plus_Jakarta_Sans, Spline_Sans_Mono } from "next/font/google";
import "../styles/globals.css";
import Navbar from "@/components/Navbar";
import { MarketingFooter } from "@/components/MarketingFooter";
import { ToastProvider } from "@/hooks/useToast";
import { AuthProvider } from "@/hooks/useAuth";
import { siteUrl } from "@/utils/site";
import type { Metadata } from "next";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const baloo = Baloo_2({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-baloo", display: "swap" });
const mono = Spline_Sans_Mono({ subsets: ["latin"], variable: "--font-spline-mono", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: "UpSprint",
  description: "Competitive Programming Leaderboard",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${jakarta.variable} ${baloo.variable} ${mono.variable} flex min-h-dvh flex-col bg-canvas font-sans text-ink`}>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-surface focus:px-3 focus:py-2 focus:text-accent">
          Skip to content
        </a>
        <ToastProvider>
          <AuthProvider>
            <Navbar />
            <main id="main-content" tabIndex={-1} className="w-full flex-1 scroll-mt-20">{children}</main>
            <MarketingFooter />
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
