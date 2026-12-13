import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Coder profile | UpSprint",
  description: "View a coder’s public UpSprint rank and verified handles.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
