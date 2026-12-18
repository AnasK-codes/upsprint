import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Dashboard | UpSprint",
  description: "Your solved problems, ratings, streaks and topic strengths across LeetCode, Codeforces, CodeChef and AtCoder.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
