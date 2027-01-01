import axios from "axios";
import { HTTP_TIMEOUT_MS } from "../utils/http.js";

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function renderEmail(input: { title: string; body: string; url?: string | null }) {
  const base = process.env.FRONTEND_URL ?? "";
  const link = input.url ? (input.url.startsWith("http") ? input.url : `${base}${input.url}`) : null;
  const settings = `${base}/notifications`;
  const html = `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#2b1710;max-width:560px;margin:auto;padding:24px">
<h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(input.title)}</h1>
<p style="font-size:15px;line-height:1.5;margin:0 0 16px">${escapeHtml(input.body)}</p>
${link ? `<p><a href="${escapeHtml(link)}" style="background:#2b1710;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none">Open UpSprint</a></p>` : ""}
<p style="font-size:12px;color:#7a6358;margin-top:24px">You get this because of your UpSprint notification settings. <a href="${escapeHtml(settings)}">Change them</a>.</p>
</body></html>`;
  const text = `${input.title}\n\n${input.body}\n${link ? `\n${link}\n` : ""}\nChange your notification settings: ${settings}\n`;
  return { subject: input.title, html, text };
}

/**
 * Sends through Resend's HTTP API. Throws on failure so the caller keeps the row pending. The idempotency key
 * makes a retry after a lost answer, or a second worker, harmless: Resend sends each key once within a day.
 */
export async function sendEmail(to: string, message: { subject: string; html: string; text: string }, idempotencyKey?: string) {
  await axios.post("https://api.resend.com/emails",
    { from: process.env.EMAIL_FROM, to: [to], subject: message.subject, html: message.html, text: message.text },
    { timeout: HTTP_TIMEOUT_MS, headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`, ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    } });
}
