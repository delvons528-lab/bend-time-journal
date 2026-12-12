ALTER TABLE "User" ADD COLUMN "defaultRisk" REAL NOT NULL DEFAULT 100;
ALTER TABLE "ImportBatch" ADD COLUMN "skippedCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ImportBatch" ADD COLUMN "errorCount" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "ImportMappingTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "broker" TEXT NOT NULL,
    "mappingJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ImportMappingTemplate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ImportMappingTemplate_userId_broker_key" ON "ImportMappingTemplate"("userId", "broker");
CREATE INDEX "ImportMappingTemplate_userId_idx" ON "ImportMappingTemplate"("userId");
