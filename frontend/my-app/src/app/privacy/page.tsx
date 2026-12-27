import type { Metadata } from "next";
import { ContactLink, LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy | UpSprint",
  description: "What UpSprint collects, why, who can see it and how to have it deleted.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="27 December 2026"
      intro={<p>UpSprint brings your coding practice from several platforms into leaderboards, streaks and study groups. This page explains what we collect, why, and the choices you have.</p>}
      sections={[
        {
          heading: "What we collect",
          body: (
            <>
              <ul>
                <li><strong>Account details:</strong> your name, email address and password. Passwords are stored only as a salted hash.</li>
                <li><strong>Google sign-in:</strong> if you use it, we receive your name, email address, profile picture and Google account ID.</li>
                <li><strong>Profile details you add:</strong> batch, branch, timezone, goals and notification settings.</li>
                <li><strong>Coding accounts you link:</strong> your handles on LeetCode, Codeforces, CodeChef or AtCoder, and the public data on those profiles, such as ratings, solved counts, submissions, contest results and daily activity.</li>
                <li><strong>Activity in UpSprint:</strong> group memberships, streaks, badges, rankings, notifications and contest reminders.</li>
                <li><strong>College interest form:</strong> your name, email address, college and any message you send.</li>
                <li><strong>Technical data:</strong> IP address and request details, used to limit abuse and fix faults.</li>
              </ul>
              <p>We never ask for your password to any coding platform.</p>
            </>
          ),
        },
        {
          heading: "How we use it",
          body: <p>We use it to sign you in, sync your progress, build leaderboards and group boards, send the notifications you choose, reply to you, and keep the service secure. We do not sell your data or show ads.</p>,
        },
        {
          heading: "Who can see your information",
          body: (
            <>
              <p>By default, your name, picture, linked platform progress, scores, streaks and badges are visible to anyone, including people who are not signed in.</p>
              <p>You can switch your visibility to groups only. You then stay off public boards, and members of your groups can still see your progress. Your email address is not shown on leaderboards or to group members.</p>
            </>
          ),
        },
        {
          heading: "Companies that process data for us",
          body: (
            <ul>
              <li>Vercel hosts the website and Render hosts the API.</li>
              <li>Database and cache providers store the data described above.</li>
              <li>Google handles Google sign-in.</li>
              <li>Resend delivers email, when email is enabled.</li>
              <li>Cloudflare provides our domain name service.</li>
            </ul>
          ),
        },
        {
          heading: "Where your data is processed",
          body: <p>These providers may process data outside your country, including in Singapore and the United States.</p>,
        },
        {
          heading: "Cookies and browser storage",
          body: <p>We use a cookie to keep you signed in and a short-lived one to protect Google sign-in. Your browser also holds a group invite code briefly while you sign up through an invite link. We do not use advertising or analytics cookies.</p>,
        },
        {
          heading: "How long we keep it",
          body: <p>We keep your account data while your account exists. Raw copies of platform responses are deleted after about 30 days. Unlinking a coding account stops syncing it, but its history is kept until you ask us to delete it.</p>,
        },
        {
          heading: "Your choices",
          body: <p>You can change your visibility and notification settings, or unlink a coding account, at any time. To get a copy of your data, correct it, or delete your account, email <ContactLink /> from the address on your account.</p>,
        },
        {
          heading: "Children",
          body: <p>If you are under 18, use UpSprint only with the permission of a parent or guardian.</p>,
        },
        {
          heading: "Changes and contact",
          body: <p>We will update the date above when this policy changes. Questions or complaints: <ContactLink />.</p>,
        },
      ]}
    />
  );
}
