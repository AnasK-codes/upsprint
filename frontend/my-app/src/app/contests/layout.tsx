import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Contest calendar | UpSprint",
  description: "Upcoming Codeforces, LeetCode and CodeChef contests in your time zone, with calendar export.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
