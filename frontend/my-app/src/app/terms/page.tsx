import type { Metadata } from "next";
import Link from "next/link";
import { ContactLink, LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Use | UpSprint",
  description: "The rules for using UpSprint.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Use"
      updated="27 December 2026"
      intro={<p>By creating an account or using UpSprint, you agree to these terms. Our <Link href="/privacy" className="font-semibold text-ink underline underline-offset-4">Privacy Policy</Link> explains how we handle your data.</p>}
      sections={[
        {
          heading: "Your account",
          body: <p>Give accurate details, keep your password private and tell us if someone else uses your account. If you are under 18, you need the permission of a parent or guardian.</p>,
        },
        {
          heading: "Fair use",
          body: (
            <ul>
              <li>Link only coding accounts that belong to you.</li>
              <li>Do not fake scores, streaks or ownership checks.</li>
              <li>Do not use offensive names, group names or descriptions, or harass other people.</li>
              <li>Do not scrape, overload, probe or disrupt the service.</li>
            </ul>
          ),
        },
        {
          heading: "Other platforms",
          body: <p>UpSprint is independent. It is not affiliated with or endorsed by LeetCode, Codeforces, CodeChef or AtCoder. You remain bound by their terms, and their data may be late, incomplete or unavailable.</p>,
        },
        {
          heading: "The service",
          body: <p>UpSprint is free and provided as it is. We may change, pause or end features, and we do not promise that it will always be available or that rankings are free of errors.</p>,
        },
        {
          heading: "Suspension and deletion",
          body: <p>We may remove content, or suspend or delete accounts, that break these terms. You may stop using UpSprint at any time and ask us to delete your account.</p>,
        },
        {
          heading: "Liability",
          body: <p>As far as the law allows, we are not liable for indirect losses or for lost data, rankings or opportunities arising from your use of UpSprint.</p>,
        },
        {
          heading: "Law and changes",
          body: <p>These terms are governed by the laws of India. We will update the date above when they change, and continuing to use UpSprint means you accept the new terms.</p>,
        },
        { heading: "Contact", body: <p>Questions about these terms: <ContactLink />.</p> },
      ]}
    />
  );
}
