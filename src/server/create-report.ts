import "server-only";
import type { EngineData } from "@/data/types";
import { runEngine } from "@/engine";
import { workloadSchema } from "@/schema/workload";
import type { ReportStore } from "@/server/reports";

export type CreateReportResult =
  | { ok: true; id: string }
  | { ok: false; error: "invalid" | "rate_limited" | "server" };

export interface CreateReportDeps {
  store: ReportStore;
  allow: () => Promise<boolean>;
  newId: () => string;
  data: EngineData;
}

// Postgres SQLSTATE 23505. Drizzle wraps the driver's error as `cause`.
function isUniqueViolation(e: unknown): boolean {
  if (!(e instanceof Error)) return false;
  return ("code" in e && e.code === "23505") || isUniqueViolation(e.cause);
}

export async function createReportWith(
  input: unknown,
  deps: CreateReportDeps,
): Promise<CreateReportResult> {
  try {
    if (!(await deps.allow())) return { ok: false, error: "rate_limited" };
    const parsed = workloadSchema.safeParse(input);
    const known = new Set(deps.data.snapshot.models.map((m) => m.id));
    // The engine throws on a model it does not know; that is bad input.
    if (
      !parsed.success ||
      !parsed.data.lines.every((l) => known.has(l.modelId))
    )
      return { ok: false, error: "invalid" };
    // Recalculated here from the validated workload; a client result is never used.
    const workload = parsed.data;
    const result = runEngine(workload, deps.data);
    let id = deps.newId();
    try {
      await deps.store.save(id, workload, result);
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
      id = deps.newId(); // one retry; a second collision is a server error
      await deps.store.save(id, workload, result);
    }
    return { ok: true, id };
  } catch (e) {
    console.error("createReport failed", e);
    return { ok: false, error: "server" };
  }
}
