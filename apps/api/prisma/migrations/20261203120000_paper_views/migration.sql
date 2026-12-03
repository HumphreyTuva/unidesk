-- Count how many times each paper was opened, for the Manage papers filters.
ALTER TABLE "Paper" ADD COLUMN "views" INTEGER NOT NULL DEFAULT 0;
