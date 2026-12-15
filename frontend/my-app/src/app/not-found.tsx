import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader } from "@/components/ui/empty";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-gutter py-12 sm:py-16">
      <Empty className="border border-line bg-surface">
        <EmptyHeader>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Page not found</h1>
          <EmptyDescription>Check the address or return to UpSprint’s homepage.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline"><Link href="/"><ArrowLeft aria-hidden="true" /> Back to home</Link></Button>
        </EmptyContent>
      </Empty>
    </div>
  );
}
