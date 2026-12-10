-- Enforce at most one Decision per Application at the database level, so a
-- race between two concurrent "decide" requests cannot ever result in two
-- final decisions for the same application, even if application-level
-- guards were somehow bypassed.
DROP INDEX "Decision_applicationId_idx";

CREATE UNIQUE INDEX "Decision_applicationId_key" ON "Decision"("applicationId");
