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

// The Postgres SQLSTATE, five characters. postgres.js puts it on its
// PostgresError as `code`; Drizzle wraps that error as `cause`.
function sqlState(e: unknown): string | undefined {
  if (!(e instanceof Error)) return undefined;
  const code = "code" in e ? e.code : undefined;
  if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
  return sqlState(e.cause);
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
      if (sqlState(e) !== "23505") throw e; // unique violation
      id = deps.newId(); // one retry; a second collision is a server error
      await deps.store.save(id, workload, result);
    }
    return { ok: true, id };
  } catch (e) {
    // Name and SQLSTATE only: a query error's message, query and params
    // carry the user's workload.
    console.error("createReport failed", {
      name: e instanceof Error ? e.name : typeof e,
      code: sqlState(e),
    });
    return { ok: false, error: "server" };
  }
}
