DO $$
BEGIN
  CREATE TYPE "user_profile" AS ("id" uuid);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "activity" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(120) NOT NULL,
	"description" text NOT NULL,
	"start_at" timestamptz (3) NOT NULL,
	"end_at" timestamptz (3) NOT NULL,
	"status" varchar(20) DEFAULT 'ongoing' NOT NULL,
	"participation_points" integer DEFAULT 0 NOT NULL,
	"excellence_points" integer DEFAULT 0 NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_updated_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "activity_award" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"activity_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"pen_name_id" uuid NOT NULL,
	"pen_name" varchar(40) NOT NULL,
	"points" integer NOT NULL,
	"note" varchar(200) NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admin_audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid NOT NULL,
	"actor_name" varchar(50) NOT NULL,
	"actor_role" varchar(20) DEFAULT 'admin' NOT NULL,
	"module" varchar(30) NOT NULL,
	"action" varchar(20) NOT NULL,
	"target_type" varchar(30) NOT NULL,
	"target_id" uuid,
	"target_title" varchar(200) NOT NULL,
	"reason" varchar(300) NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_created_by" "user_profile" DEFAULT NULL,
	"_updated_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_updated_by" "user_profile" DEFAULT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admin_permission" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"can_review_registrations" boolean DEFAULT false NOT NULL,
	"can_review_articles" boolean DEFAULT false NOT NULL,
	"can_review_subjournals" boolean DEFAULT false NOT NULL,
	"can_moderate_comments" boolean DEFAULT false NOT NULL,
	"granted_by" uuid NOT NULL,
	"granted_by_name" varchar(50) NOT NULL,
	"granted_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_created_by" "user_profile" DEFAULT NULL,
	"_updated_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_updated_by" "user_profile" DEFAULT NULL,
	CONSTRAINT "admin_permission_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "announcement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(120) NOT NULL,
	"content" text NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_updated_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "app_user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" varchar(50) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"nickname" varchar(50) NOT NULL,
	"role" varchar(20) DEFAULT 'user' NOT NULL,
	"email" varchar(120) NOT NULL,
	"account_type" varchar(20) DEFAULT 'browse' NOT NULL,
	"status" varchar(20) DEFAULT 'approved' NOT NULL,
	"reject_reason" varchar(300) NOT NULL,
	"reviewed_at" timestamptz (3),
	"theme" varchar(20) DEFAULT 'default' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_by_name" varchar(50) NOT NULL,
	"contact_info" varchar(120) NOT NULL,
	"show_email" boolean DEFAULT true NOT NULL,
	"show_contact" boolean DEFAULT true NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_created_by" "user_profile" DEFAULT NULL,
	"_updated_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_updated_by" "user_profile" DEFAULT NULL,
	CONSTRAINT "app_user_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "article" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(200) NOT NULL,
	"content" text NOT NULL,
	"excerpt" varchar(300) NOT NULL,
	"column_key" varchar(50) NOT NULL,
	"author_id" uuid NOT NULL,
	"author_name" varchar(50) NOT NULL,
	"is_sample" boolean DEFAULT false NOT NULL,
	"published_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"subjournal_id" uuid NOT NULL,
	"is_taken_down" boolean DEFAULT false NOT NULL,
	"pen_name_id" uuid,
	"pen_name" varchar(40) NOT NULL,
	"category" varchar(40) NOT NULL,
	"cover_url" varchar(500) NOT NULL,
	"status" varchar(20) DEFAULT 'approved' NOT NULL,
	"reject_reason" varchar(300) NOT NULL,
	"view_count" integer DEFAULT 0 NOT NULL,
	"approved_at" timestamptz (3),
	"reviewed_by" uuid,
	"reviewed_by_name" varchar(50) NOT NULL,
	"reviewed_at" timestamptz (3),
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_created_by" "user_profile" DEFAULT NULL,
	"_updated_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_updated_by" "user_profile" DEFAULT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "article_comment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"article_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"author_name" varchar(50) NOT NULL,
	"content" varchar(1000) NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_updated_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "article_like" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"article_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_updated_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "article_view" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"article_id" uuid NOT NULL,
	"viewer_key" varchar(80) NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "invite_code" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(50) NOT NULL,
	"max_uses" integer DEFAULT 1 NOT NULL,
	"used_count" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamptz (3),
	"active" boolean DEFAULT true NOT NULL,
	"note" varchar(200) NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_created_by" "user_profile" DEFAULT NULL,
	"_updated_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_updated_by" "user_profile" DEFAULT NULL,
	CONSTRAINT "invite_code_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "login_record" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"username" varchar(50) NOT NULL,
	"ip" varchar(64) NOT NULL,
	"user_agent" varchar(300) NOT NULL,
	"success" boolean DEFAULT false NOT NULL,
	"reason" varchar(120) NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pen_name" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" varchar(40) NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_updated_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "pen_name_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "site_background_image" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"file_name" varchar(200) NOT NULL,
	"download_url" text NOT NULL,
	"file_path" text NOT NULL,
	"bucket_id" varchar(128) NOT NULL,
	"mime_type" varchar(64) NOT NULL,
	"size_bytes" integer DEFAULT 0 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_created_by" "user_profile" DEFAULT NULL,
	"_updated_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_updated_by" "user_profile" DEFAULT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "site_setting" (
	"key" varchar(50) PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"_updated_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "subjournal" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(60) NOT NULL,
	"tagline" varchar(200) NOT NULL,
	"theme_color" varchar(20) DEFAULT '#000000' NOT NULL,
	"owner_id" uuid NOT NULL,
	"owner_name" varchar(50) NOT NULL,
	"allow_submissions" boolean DEFAULT true NOT NULL,
	"is_sample" boolean DEFAULT false NOT NULL,
	"status" varchar(20) DEFAULT 'approved' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"reject_reason" varchar(300) NOT NULL,
	"cover_url" varchar(500) NOT NULL,
	"reviewed_by" uuid,
	"reviewed_by_name" varchar(50) NOT NULL,
	"reviewed_at" timestamptz (3),
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_created_by" "user_profile" DEFAULT NULL,
	"_updated_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"_updated_by" "user_profile" DEFAULT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "subjournal_editor" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subjournal_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"pen_name_id" uuid,
	"display_name" varchar(60) NOT NULL,
	"_created_at" timestamptz (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "activity_award" ADD CONSTRAINT "activity_award_pen_name_id_fkey" FOREIGN KEY ("pen_name_id") REFERENCES "public"."pen_name"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "activity_award" ADD CONSTRAINT "activity_award_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "activity_award" ADD CONSTRAINT "activity_award_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "public"."activity"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "admin_permission" ADD CONSTRAINT "admin_permission_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "article" ADD CONSTRAINT "article_pen_name_id_fkey" FOREIGN KEY ("pen_name_id") REFERENCES "public"."pen_name"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "article" ADD CONSTRAINT "article_subjournal_id_fkey" FOREIGN KEY ("subjournal_id") REFERENCES "public"."subjournal"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "article" ADD CONSTRAINT "article_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "article_comment" ADD CONSTRAINT "article_comment_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "article_comment" ADD CONSTRAINT "article_comment_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "public"."article"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "article_like" ADD CONSTRAINT "article_like_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "article_like" ADD CONSTRAINT "article_like_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "public"."article"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "article_view" ADD CONSTRAINT "article_view_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "public"."article"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "login_record" ADD CONSTRAINT "login_record_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "pen_name" ADD CONSTRAINT "pen_name_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "subjournal" ADD CONSTRAINT "subjournal_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "subjournal_editor" ADD CONSTRAINT "subjournal_editor_pen_name_id_fkey" FOREIGN KEY ("pen_name_id") REFERENCES "public"."pen_name"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "subjournal_editor" ADD CONSTRAINT "subjournal_editor_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "subjournal_editor" ADD CONSTRAINT "subjournal_editor_subjournal_id_fkey" FOREIGN KEY ("subjournal_id") REFERENCES "public"."subjournal"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_activity_award_activity" ON "activity_award" USING btree ("activity_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_activity_award_pen_name" ON "activity_award" USING btree ("pen_name_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_admin_audit_created" ON "admin_audit_log" USING btree ("_created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_admin_audit_module" ON "admin_audit_log" USING btree ("module","_created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "admin_permission_user_id_key" ON "admin_permission" USING btree ("user_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "app_user_username_key" ON "app_user" USING btree ("username");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_article_published_at" ON "article" USING btree ("published_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_article_column_published" ON "article" USING btree ("column_key","published_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_article_author_published" ON "article" USING btree ("author_id","published_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_article_subjournal_published" ON "article" USING btree ("subjournal_id","published_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_article_status_published" ON "article" USING btree ("status","published_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_article_pen_name" ON "article" USING btree ("pen_name_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_article_comment_article_created" ON "article_comment" USING btree ("article_id","_created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "article_like_article_user_unique" ON "article_like" USING btree ("article_id","user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_article_like_article" ON "article_like" USING btree ("article_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "article_view_article_viewer_unique" ON "article_view" USING btree ("article_id","viewer_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_article_view_article" ON "article_view" USING btree ("article_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "invite_code_code_key" ON "invite_code" USING btree ("code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_login_record_user" ON "login_record" USING btree ("user_id","_created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "pen_name_name_unique" ON "pen_name" USING btree ("name");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_pen_name_user" ON "pen_name" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_site_background_image_order" ON "site_background_image" USING btree ("sort_order","_created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_subjournal_owner" ON "subjournal" USING btree ("owner_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_subjournal_editor_subjournal" ON "subjournal_editor" USING btree ("subjournal_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_subjournal_editor_user" ON "subjournal_editor" USING btree ("user_id");
