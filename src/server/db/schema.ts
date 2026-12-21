import {
  boolean,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { EngineResult } from "@/engine";
import type { Workload } from "@/schema/workload";

// Both tables enable RLS with no policies, so Supabase's Data API (anon key)
// can neither read nor write them. The server connects as the role that ran
// the migration, which owns the tables, and RLS does not restrict an owner.

// Public: the report page reads only this table. No personal data ever goes here.
export const reports = pgTable("reports", {
  id: text("id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  // $type is compile-time only; getReport validates what comes back.
  workload: jsonb("workload").$type<Workload>().notNull(),
  result: jsonb("result").$type<EngineResult>().notNull(),
  priceSnapshot: text("price_snapshot").notNull(),
  engineVersion: text("engine_version").notNull(),
}).enableRLS();

// Private: email and company live only here, never on the report page.
export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reportId: text("report_id")
      .notNull()
      .references(() => reports.id),
    email: text("email").notNull(),
    company: text("company"),
    role: text("role"),
    spendBand: text("spend_band"),
    kind: text("kind").notNull(),
    wantsCall: boolean("wants_call").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Set only when the email provider accepted the report email; null
    // means a repeat submission may try again.
    emailedAt: timestamp("emailed_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("leads_report_email_kind").on(t.reportId, t.email, t.kind),
  ],
).enableRLS();
