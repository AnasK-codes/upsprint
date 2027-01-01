import prisma from "../config/db.js";

/**
 * Addresses are stored in lower case. A few older accounts may keep capitals, because another account
 * already had the lower-case form, so an exact match wins.
 */
export async function findUserByEmail(email: string) {
  const typed = email.trim();
  const rows = await prisma.user.findMany({ where: { email: { in: [typed, typed.toLowerCase()] } } });
  return rows.find((row) => row.email === typed) ?? rows[0] ?? null;
}
