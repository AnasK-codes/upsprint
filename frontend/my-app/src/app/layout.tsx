import { Baloo_2, Plus_Jakarta_Sans, Spline_Sans_Mono } from "next/font/google";
import "../styles/globals.css";
import { AppFrame } from "@/components/AppFrame";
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
  description: "Track your LeetCode, Codeforces and CodeChef progress in one place, with leaderboards, streaks and study groups.",
  applicationName: "UpSprint",
  openGraph: { siteName: "UpSprint", type: "website" },
  twitter: { card: "summary_large_image" },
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
            <AppFrame>{children}</AppFrame>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
