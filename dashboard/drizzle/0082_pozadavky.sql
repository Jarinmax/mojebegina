CREATE TABLE "team_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"requester_user_id" text NOT NULL,
	"requester_name" text NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"lead_id" uuid,
	"via" text DEFAULT 'app' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by" text,
	"resolved_by_name" text,
	"resolution_note" text,
	CONSTRAINT "team_requests_status_check" CHECK ("team_requests"."status" IN ('open', 'done', 'declined')),
	CONSTRAINT "team_requests_via_check" CHECK ("team_requests"."via" IN ('app', 'assistant')),
	CONSTRAINT "team_requests_resolved_check" CHECK (("team_requests"."status" = 'open') = ("team_requests"."resolved_at" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "team_requests" ADD CONSTRAINT "team_requests_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "team_requests_status_created_idx" ON "team_requests" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "team_requests_requester_idx" ON "team_requests" USING btree ("requester_user_id","created_at");
