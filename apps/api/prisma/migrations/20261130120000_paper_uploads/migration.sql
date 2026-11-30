-- Past papers shared by students. They wait here, private, until an admin approves them.
CREATE TYPE "UploadStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "PaperUpload" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "unitCode" TEXT NOT NULL,
    "title" TEXT,
    "year" INTEGER NOT NULL,
    "sitting" TEXT,
    "school" TEXT,
    "fileKey" TEXT NOT NULL,
    "fileHash" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "detected" TEXT,
    "status" "UploadStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "paperId" TEXT,
    "rewarded" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    CONSTRAINT "PaperUpload_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PaperUpload_status_createdAt_idx" ON "PaperUpload"("status", "createdAt");
CREATE INDEX "PaperUpload_userId_createdAt_idx" ON "PaperUpload"("userId", "createdAt");
CREATE INDEX "PaperUpload_fileHash_idx" ON "PaperUpload"("fileHash");
CREATE INDEX "PaperUpload_unitCode_year_idx" ON "PaperUpload"("unitCode", "year");

ALTER TABLE "PaperUpload" ADD CONSTRAINT "PaperUpload_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
