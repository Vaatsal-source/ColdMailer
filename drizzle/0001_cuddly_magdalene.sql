ALTER TABLE "startups" ADD COLUMN "mx_ok" boolean;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "mx_hosts" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "mx_checked_at" timestamp with time zone;