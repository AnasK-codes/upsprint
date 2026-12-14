-- Existing users keep their normal sign-in destination. New users start at step zero.
ALTER TABLE "User" ADD COLUMN "onboardingStep" INTEGER NOT NULL DEFAULT 4;
ALTER TABLE "User" ALTER COLUMN "onboardingStep" SET DEFAULT 0;
