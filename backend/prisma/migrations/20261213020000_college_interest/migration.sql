CREATE TABLE "CollegeInterest" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "college" TEXT NOT NULL,
  "message" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CollegeInterest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CollegeInterest_email_key" ON "CollegeInterest" ("email");
