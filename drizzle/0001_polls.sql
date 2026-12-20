-- 投票模块（幂等）：poll / poll_option / poll_vote / poll_request
-- 由 scripts/apply-polls.cjs 执行

CREATE TABLE IF NOT EXISTS "poll" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "title" varchar(120) NOT NULL,
  "description" text NOT NULL DEFAULT '',
  "status" varchar(20) NOT NULL DEFAULT 'ongoing',
  "multiple" boolean NOT NULL DEFAULT false,
  "max_choices" integer NOT NULL DEFAULT 1,
  "closes_at" timestamptz(3),
  "created_by_name" varchar(60) NOT NULL DEFAULT '',
  "source_request_id" uuid,
  "_created_at" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "_updated_at" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "poll_option" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "poll_id" uuid NOT NULL,
  "label" varchar(120) NOT NULL,
  "sort_order" integer NOT NULL DEFAULT 0,
  "_created_at" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "poll_vote" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "poll_id" uuid NOT NULL,
  "option_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "_created_at" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "poll_request" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL,
  "applicant_name" varchar(60) NOT NULL DEFAULT '',
  "title" varchar(120) NOT NULL,
  "description" text NOT NULL DEFAULT '',
  "options" text NOT NULL DEFAULT '[]',
  "multiple" boolean NOT NULL DEFAULT false,
  "status" varchar(20) NOT NULL DEFAULT 'pending',
  "review_note" varchar(200) NOT NULL DEFAULT '',
  "reviewed_by_name" varchar(60) NOT NULL DEFAULT '',
  "poll_id" uuid,
  "_created_at" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "_updated_at" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "poll_vote_poll_user_option_key"
  ON "poll_vote" ("poll_id", "user_id", "option_id");

CREATE INDEX IF NOT EXISTS "poll_vote_poll_idx" ON "poll_vote" ("poll_id");
CREATE INDEX IF NOT EXISTS "poll_option_poll_idx" ON "poll_option" ("poll_id", "sort_order");
CREATE INDEX IF NOT EXISTS "poll_request_status_idx" ON "poll_request" ("status", "_created_at");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'poll_option_poll_id_fkey'
  ) THEN
    ALTER TABLE "poll_option"
      ADD CONSTRAINT "poll_option_poll_id_fkey"
      FOREIGN KEY ("poll_id") REFERENCES "poll" ("id") ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'poll_vote_poll_id_fkey'
  ) THEN
    ALTER TABLE "poll_vote"
      ADD CONSTRAINT "poll_vote_poll_id_fkey"
      FOREIGN KEY ("poll_id") REFERENCES "poll" ("id") ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'poll_vote_option_id_fkey'
  ) THEN
    ALTER TABLE "poll_vote"
      ADD CONSTRAINT "poll_vote_option_id_fkey"
      FOREIGN KEY ("option_id") REFERENCES "poll_option" ("id") ON DELETE CASCADE;
  END IF;
END $$;
