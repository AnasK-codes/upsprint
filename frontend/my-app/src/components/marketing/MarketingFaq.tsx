"use client";

import { Accordion } from "radix-ui";
import { Plus } from "lucide-react";

const questions = [
  ["Is UpSprint free?", "Yes. You can create an account and use the current features for free."],
  ["Which coding platforms can I link?", "You can link accounts from LeetCode, Codeforces, CodeChef and AtCoder. AtCoder shows rating and rank but is not part of the global leaderboard score yet."],
  ["How often do my stats sync?", "Your first sync is queued when you link a handle. Scheduled syncs run every six hours by default."],
  ["Who can see my rankings?", "In Profile, choose whether your verified results appear on public leaderboards and in groups, or in your groups only."],
  ["What data does UpSprint use?", "UpSprint reads public coding statistics from the handles you link. Ownership verification uses a temporary code in a public profile field."],
  ["Can I delete my account?", "You can disconnect individual coding handles from Profile. UpSprint does not currently offer a self-service option to delete your entire account."],
] as const;

export function MarketingFaq() {
  return (
    <Accordion.Root type="single" collapsible className="divide-y divide-line border-y border-line">
      {questions.map(([question, answer]) => (
        <Accordion.Item key={question} value={question}>
          <Accordion.Header>
            <Accordion.Trigger className="group flex w-full items-center justify-between gap-4 px-1 py-4 text-left font-medium text-ink hover:text-accent focus-visible:outline-2 focus-visible:outline-accent">
              {question}
              <Plus aria-hidden className="size-4 shrink-0 text-muted transition-transform group-data-[state=open]:rotate-45 motion-reduce:transition-none" />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="max-w-prose px-1 pb-4 text-muted">{answer}</Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}
