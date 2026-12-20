-- Additive migration for Gia Phả v2 features (SQLite-safe for existing desktop family.db)

-- AlterTable: lineages
ALTER TABLE "lineages" ADD COLUMN "origin_story" TEXT;
ALTER TABLE "lineages" ADD COLUMN "origin_location" TEXT;
ALTER TABLE "lineages" ADD COLUMN "privacy_level" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "lineages" ADD COLUMN "settings" TEXT NOT NULL DEFAULT '{}';
ALTER TABLE "lineages" ADD COLUMN "access_code_digest" TEXT;

-- AlterTable: events
ALTER TABLE "events" ADD COLUMN "flexible_dates_json" TEXT;

-- CreateTable: branches
CREATE TABLE "branches" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "lineage_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "founder_person_id" INTEGER,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "branches_lineage_id_fkey" FOREIGN KEY ("lineage_id") REFERENCES "lineages" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: event_participants
CREATE TABLE "event_participants" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "event_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    "role" TEXT,
    CONSTRAINT "event_participants_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "event_participants_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: genealogy_media
CREATE TABLE "genealogy_media" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "lineage_id" INTEGER NOT NULL,
    "mediable_type" TEXT NOT NULL,
    "mediable_id" INTEGER NOT NULL,
    "media_type" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "file_path" TEXT NOT NULL,
    "original_filename" TEXT,
    "mime_type" TEXT NOT NULL,
    "file_size_bytes" INTEGER NOT NULL DEFAULT 0,
    "duration_seconds" REAL,
    "privacy_level" TEXT NOT NULL DEFAULT 'lineage_default',
    "speaker_name" TEXT,
    "recorded_at" TEXT,
    "transcript" TEXT,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "genealogy_media_lineage_id_fkey" FOREIGN KEY ("lineage_id") REFERENCES "lineages" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: lineage_fund_entries
CREATE TABLE "lineage_fund_entries" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "lineage_id" INTEGER NOT NULL,
    "entry_type" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'cong_duc',
    "amount" INTEGER NOT NULL,
    "entry_date" TEXT NOT NULL,
    "contributor_name" TEXT,
    "description" TEXT,
    "receipt_ref" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "lineage_fund_entries_lineage_id_fkey" FOREIGN KEY ("lineage_id") REFERENCES "lineages" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: lineage_announcements
CREATE TABLE "lineage_announcements" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "lineage_id" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'thong_bao',
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "author_name" TEXT,
    "published_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "lineage_announcements_lineage_id_fkey" FOREIGN KEY ("lineage_id") REFERENCES "lineages" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: person_comments
CREATE TABLE "person_comments" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "lineage_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    "parent_id" INTEGER,
    "category" TEXT NOT NULL DEFAULT 'discussion',
    "author_name" TEXT,
    "content" TEXT NOT NULL,
    "is_resolved" BOOLEAN NOT NULL DEFAULT false,
    "resolved_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "person_comments_lineage_id_fkey" FOREIGN KEY ("lineage_id") REFERENCES "lineages" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "person_comments_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: lineage_audit_logs
CREATE TABLE "lineage_audit_logs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "lineage_id" INTEGER NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "actor_name" TEXT,
    "before_snapshot" TEXT,
    "after_snapshot" TEXT,
    "summary" TEXT,
    "rolled_back_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lineage_audit_logs_lineage_id_fkey" FOREIGN KEY ("lineage_id") REFERENCES "lineages" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "branches_lineage_id_idx" ON "branches"("lineage_id");
CREATE INDEX "persons_lineage_id_idx" ON "persons"("lineage_id");
CREATE INDEX "persons_branch_id_idx" ON "persons"("branch_id");
CREATE INDEX "relationships_from_id_idx" ON "relationships"("from_id");
CREATE INDEX "relationships_to_id_idx" ON "relationships"("to_id");
CREATE INDEX "events_lineage_id_idx" ON "events"("lineage_id");
CREATE UNIQUE INDEX "event_participants_event_id_person_id_key" ON "event_participants"("event_id", "person_id");
CREATE INDEX "event_participants_event_id_idx" ON "event_participants"("event_id");
CREATE INDEX "event_participants_person_id_idx" ON "event_participants"("person_id");
CREATE INDEX "genealogy_media_lineage_id_media_type_idx" ON "genealogy_media"("lineage_id", "media_type");
CREATE INDEX "genealogy_media_mediable_type_mediable_id_idx" ON "genealogy_media"("mediable_type", "mediable_id");
CREATE INDEX "lineage_fund_entries_lineage_id_idx" ON "lineage_fund_entries"("lineage_id");
CREATE INDEX "lineage_announcements_lineage_id_idx" ON "lineage_announcements"("lineage_id");
CREATE INDEX "person_comments_lineage_id_idx" ON "person_comments"("lineage_id");
CREATE INDEX "person_comments_person_id_idx" ON "person_comments"("person_id");
CREATE INDEX "lineage_audit_logs_lineage_id_idx" ON "lineage_audit_logs"("lineage_id");
