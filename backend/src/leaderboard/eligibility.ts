import { Prisma } from "@prisma/client";

export const verifiedAccount = { verifiedAt: { not: null }, archivedAt: null } as const;

export const eligibleAccount = (alias: "a" | "ac") =>
  Prisma.sql`${Prisma.raw(alias)}."verifiedAt" IS NOT NULL AND ${Prisma.raw(alias)}."archivedAt" IS NULL`;
