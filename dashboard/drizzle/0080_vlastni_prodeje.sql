CREATE TABLE "seller_sales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seller_user_id" text NOT NULL,
	"sold_on" date NOT NULL,
	"variant_id" uuid,
	"item_name" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price_kc" integer NOT NULL,
	"total_kc" integer NOT NULL,
	"paid_to" text NOT NULL,
	"lead_id" uuid,
	"customer_note" text,
	"note" text,
	"stock_deducted" integer DEFAULT 0 NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"confirmed_at" timestamp with time zone,
	"confirmed_by" text,
	"rejected_at" timestamp with time zone,
	"rejected_by" text,
	CONSTRAINT "seller_sales_quantity_check" CHECK ("seller_sales"."quantity" > 0),
	CONSTRAINT "seller_sales_price_check" CHECK ("seller_sales"."unit_price_kc" >= 0 AND "seller_sales"."total_kc" = "seller_sales"."unit_price_kc" * "seller_sales"."quantity"),
	CONSTRAINT "seller_sales_paid_to_check" CHECK ("seller_sales"."paid_to" IN ('begina', 'bistro')),
	CONSTRAINT "seller_sales_stock_check" CHECK ("seller_sales"."stock_deducted" >= 0 AND "seller_sales"."stock_deducted" <= "seller_sales"."quantity")
);
--> statement-breakpoint
ALTER TABLE "seller_sales" ADD CONSTRAINT "seller_sales_variant_id_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seller_sales" ADD CONSTRAINT "seller_sales_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "seller_sales_seller_date_idx" ON "seller_sales" USING btree ("seller_user_id","sold_on");
