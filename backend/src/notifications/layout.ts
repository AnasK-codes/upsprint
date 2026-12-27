import { escapeHtml } from "./email.js";

// Email clients ignore stylesheets and most modern CSS: tables, inline styles and PNG images only.
// Colours and type follow the site (globals.css); web fonts fall back where a client blocks them.
const INK = "#370e13";
const MUTED = "#6b4332";
const DISPLAY = "'Baloo 2','Plus Jakarta Sans','Trebuchet MS',Arial,sans-serif";
const BODY = "'Plus Jakarta Sans','Segoe UI',Helvetica,Arial,sans-serif";

export type BrandedEmail = {
  siteUrl: string;
  /** Shown beside the subject in the inbox list. */
  preview: string;
  title: string;
  body: string;
  action: { label: string; url: string };
  note: string;
  footer: string;
  /** File in the frontend's public/email folder. */
  art?: string;
};

export function brandedHtml(email: BrandedEmail): string {
  const site = email.siteUrl.replace(/\/+$/, "");
  const url = escapeHtml(email.action.url);
  const image = (file: string) => escapeHtml(`${site}/email/${file}`);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(email.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@800&family=Plus+Jakarta+Sans:wght@500;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:#fec577">
<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(email.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#fec577" style="background:#fec577;background-image:linear-gradient(160deg,#ffe4be 0%,#fec577 45%,#fea94d 100%)">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td align="center" style="padding:0 0 20px">
<a href="${escapeHtml(site)}" style="text-decoration:none;color:${INK}">
<img src="${image("logo.png")}" width="40" height="40" alt="" style="vertical-align:middle;border:0">
<span style="font-family:${DISPLAY};font-size:22px;font-weight:800;vertical-align:middle;padding-left:8px">UpSprint</span></a>
</td></tr>
<tr><td align="center" bgcolor="#fff7e8" style="background:#fff7e8;border:1px solid #ffffff;border-radius:28px;padding:36px 28px">
${email.art ? `<img src="${image(email.art)}" width="112" alt="" style="display:block;margin:0 auto 20px;border:0;height:auto">` : ""}
<h1 style="margin:0 0 12px;font-family:${DISPLAY};font-size:30px;line-height:1.1;font-weight:800;color:${INK}">${escapeHtml(email.title)}</h1>
<p style="margin:0 0 28px;font-family:${BODY};font-size:15px;line-height:1.6;font-weight:500;color:${MUTED}">${escapeHtml(email.body)}</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="${INK}" style="background:${INK};border-radius:999px">
<a href="${url}" style="display:inline-block;padding:15px 32px;font-family:${BODY};font-size:15px;font-weight:700;color:#fff0d5;text-decoration:none">${escapeHtml(email.action.label)}</a>
</td></tr></table>
<p style="margin:28px 0 0;padding-top:20px;border-top:1px solid #efc08a;font-family:${BODY};font-size:13px;line-height:1.6;color:${MUTED}">${escapeHtml(email.note)}</p>
<p style="margin:12px 0 0;font-family:${BODY};font-size:12px;line-height:1.6;color:${MUTED}">Button not working? Paste this link into your browser:<br><a href="${url}" style="color:${INK};word-break:break-all">${url}</a></p>
</td></tr>
<tr><td align="center" style="padding:20px 12px 0;font-family:${BODY};font-size:12px;line-height:1.6;color:${INK}">
${escapeHtml(email.footer)}<br><a href="${escapeHtml(site)}" style="color:${INK}">${escapeHtml(site.replace(/^https?:\/\//, ""))}</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
