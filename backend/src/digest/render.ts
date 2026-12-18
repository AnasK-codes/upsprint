import { escapeHtml } from "../notifications/email.js";
import { platformLabel } from "../utils/platformLabel.js";
import type { DigestData } from "./build.js";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export function digestSummary(data: DigestData) {
  const solved = data.solved.thisWeek;
  return solved === null ? "Your week on UpSprint" : `You solved ${plural(solved, "problem")} this week`;
}

/** Plain lines first, so the text and HTML bodies say exactly the same thing. */
export function digestSections(data: DigestData) {
  const { solved, streak } = data;
  const sections: Array<{ heading: string; lines: string[] }> = [];

  const solvedLines: string[] = [];
  if (solved.thisWeek === null) solvedLines.push("We don't have enough history yet to count this week's problems.");
  else {
    solvedLines.push(`${plural(solved.thisWeek, "problem")} solved this week.`);
    if (solved.lastWeek !== null) {
      const diff = solved.thisWeek - solved.lastWeek;
      solvedLines.push(diff === 0 ? `Same as last week (${solved.lastWeek}).` : `${plural(Math.abs(diff), "problem")} ${diff > 0 ? "more" : "fewer"} than last week (${solved.lastWeek}).`);
    }
  }
  solvedLines.push(streak.current > 0 ? `Current streak: ${plural(streak.current, "day")} (longest ${streak.longest}).` : "No active streak right now. Solve one problem to start a new one.");
  sections.push({ heading: "Your week", lines: solvedLines });

  const rankLines = data.rankMoves === null
    ? [data.ranks.global !== null ? `You are #${data.ranks.global} globally. We'll show how that moves from next week.` : "You are not on the leaderboard yet."]
    : data.rankMoves.length === 0 ? ["No change in your ranks this week."]
    : data.rankMoves.map((m) => `${m.board}: #${m.before} to #${m.after} (${m.after < m.before ? "up" : "down"} ${Math.abs(m.before - m.after)}).`);
  sections.push({ heading: "Rank movement", lines: rankLines });

  if (data.ratingChanges.length) {
    sections.push({ heading: "Rating changes", lines: data.ratingChanges.map((c) => `${platformLabel(c.platform)}, ${c.contest}: ${c.oldRating ?? "?"} to ${c.newRating}${c.oldRating !== null && c.newRating !== null ? ` (${signed(c.newRating - c.oldRating)})` : ""}.`) });
  }
  if (data.contests.length) {
    sections.push({ heading: "Contests this week", lines: data.contests.map((c) => `${platformLabel(c.platform)}: ${c.name}, ${new Intl.DateTimeFormat("en-GB", { timeZone: data.user.timezone, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(new Date(c.startsAt))}`) });
  }
  if (data.focusTopic) {
    sections.push({ heading: "Suggested focus", lines: [`${data.focusTopic.tag} is the topic you have practised least (${plural(data.focusTopic.solved, "problem")} solved). A few of those this week would round you out.`] });
  }
  return sections;
}

export function renderDigest(data: DigestData) {
  const base = process.env.FRONTEND_URL ?? "";
  const sections = digestSections(data);
  const title = digestSummary(data);
  const hello = data.user.name ? `Hi ${data.user.name},` : "Hi,";
  const html = `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#2b1710;max-width:560px;margin:auto;padding:24px">
<h1 style="font-size:22px;margin:0 0 4px">${escapeHtml(title)}</h1>
<p style="margin:0 0 20px;color:#7a6358">${escapeHtml(hello)} here is your UpSprint week.</p>
${sections.map((s) => `<h2 style="font-size:15px;margin:18px 0 6px">${escapeHtml(s.heading)}</h2>${s.lines.map((l) => `<p style="font-size:15px;line-height:1.5;margin:0 0 4px">${escapeHtml(l)}</p>`).join("")}`).join("\n")}
<p style="margin-top:22px"><a href="${escapeHtml(`${base}/dashboard`)}" style="background:#2b1710;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none">Open your dashboard</a></p>
<p style="font-size:12px;color:#7a6358;margin-top:24px">You get this because you turned on the weekly digest. <a href="${escapeHtml(`${base}/notifications`)}">Turn it off</a>.</p>
</body></html>`;
  const text = `${title}\n\n${hello} here is your UpSprint week.\n\n${sections.map((s) => `${s.heading}\n${s.lines.map((l) => `- ${l}`).join("\n")}`).join("\n\n")}\n\nDashboard: ${base}/dashboard\nTurn off the digest: ${base}/notifications\n`;
  return { subject: title, html, text };
}
