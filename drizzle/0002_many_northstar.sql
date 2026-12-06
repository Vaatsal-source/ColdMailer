CREATE TABLE "gmail_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"gmail_address" text NOT NULL,
	"refresh_token_enc" text NOT NULL,
	"scope" text NOT NULL,
	"connected_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gmail_connections_userId_unique" UNIQUE("user_id")
);
--> statement-breakpoint
ALTER TABLE "outreach" ADD COLUMN "transport" text;--> statement-breakpoint
ALTER TABLE "outreach" ADD COLUMN "preview_url" text;