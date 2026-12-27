import type { ReactNode } from "react";

export const CONTACT_EMAIL = "privacy@upsprint.dev";

export function ContactLink() {
  return <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-ink underline underline-offset-4">{CONTACT_EMAIL}</a>;
}

export function LegalPage({ title, updated, intro, sections }: {
  title: string;
  updated: string;
  intro: ReactNode;
  sections: { heading: string; body: ReactNode }[];
}) {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 pt-6 pb-12 sm:px-6 sm:pt-8">
      <div className="solar-panel !rounded-[2rem] px-6 py-8 sm:px-10 sm:py-10">
        <h1 className="text-4xl font-bold tracking-tight text-ink">{title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated {updated}</p>
        <div className="mt-5 text-base leading-relaxed text-ink/85">{intro}</div>
        {sections.map(({ heading, body }) => (
          <section key={heading} className="mt-8">
            <h2 className="text-xl font-bold text-ink">{heading}</h2>
            <div className="mt-3 grid gap-3 text-base leading-relaxed text-ink/85 [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-1.5 [&_ul]:pl-5">{body}</div>
          </section>
        ))}
      </div>
    </article>
  );
}
