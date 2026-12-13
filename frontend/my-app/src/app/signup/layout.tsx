import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Create an account | UpSprint",
  description: "Create a free UpSprint account to track your coding progress.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
