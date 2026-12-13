import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Sign in | UpSprint",
  description: "Sign in to UpSprint to view your coding profile and private groups.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
