import { notFound } from "next/navigation";

export default async function DesignPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const { DesignShowcase } = await import("./showcase");
  return <DesignShowcase />;
}
