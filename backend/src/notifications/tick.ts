import { dispatchReminders } from "./reminders.js";
import { dispatchEmails } from "./service.js";

/** Runs every minute: send due contest reminders, then queued emails that are outside quiet hours. */
export async function runNotifyTick(now = new Date()) {
  const reminders = await dispatchReminders(now);
  const emails = await dispatchEmails(now);
  return { reminders, ...emails };
}
