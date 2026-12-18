type Event = { id: number; platform: string; name: string; startsAt: Date; durationSeconds: number; url: string; status?: string };

const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const escapeText = (value: string) => value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** RFC 5545 lines are at most 75 octets. Continuation lines start with one space. */
function fold(line: string) {
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > (out.length ? 74 : 75)) { out.push(current); current = ""; bytes = 0; }
    current += char; bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

export function buildIcs(events: Event[], now = new Date()) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//UpSprint//Contests//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:UpSprint contests"];
  for (const event of events) {
    lines.push(
      "BEGIN:VEVENT", `UID:contest-${event.id}@upsprint`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(event.startsAt)}`,
      `DTEND:${stamp(new Date(event.startsAt.getTime() + event.durationSeconds * 1000))}`,
      `SUMMARY:${escapeText(event.name)}`, `DESCRIPTION:${escapeText(`${event.platform} contest\n${event.url}`)}`, `URL:${event.url}`,
      ...(event.status === "CANCELLED" ? ["STATUS:CANCELLED"] : []), "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
