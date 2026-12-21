import "server-only";
import type { EngineData } from "@/data/types";
import { runEngine } from "@/engine";
import { workloadSchema } from "@/schema/workload";
import { ReportIdTaken, type ReportStore } from "@/server/reports";

export type CreateReportResult =
  | { ok: true; id: string }
  | { ok: false; error: "invalid" | "rate_limited" | "server" };

export interface CreateReportDeps {
  store: ReportStore;
  allow: () => Promise<boolean>;
  newId: () => string;
  data: EngineData;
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
    // A line whose requests do not fit its model is left unassessed (no
    // price, no recommendation). The form refuses it first with the same
    // rule (schema/fit.ts); here it is refused too, so a stored report never
    // holds one and the report needs no state for it.
    if (result.lines.some((l) => l.unassessed))
      return { ok: false, error: "invalid" };
    let id = deps.newId();
    try {
      await deps.store.save(id, workload, result);
    } catch (e) {
      // Only a taken ID is retried: after any other error the insert may
      // have committed, and a retry would store the report twice.
      if (!(e instanceof ReportIdTaken)) throw e;
      id = deps.newId(); // one retry; a second collision is a server error
      await deps.store.save(id, workload, result);
    }
    return { ok: true, id };
  } catch (e) {
    // The name only: an error's message or properties may carry the workload.
    console.error("createReport failed", {
      name: e instanceof Error ? e.name : typeof e,
    });
    return { ok: false, error: "server" };
  }
}
