import { snapshot } from "@/data/snapshots/2026-12-20";
import { callIntake, classifyIntakeError } from "@/intake/call";
import { type IntakeResponse, respond } from "@/intake/respond";
import { checkLimit, clientIp } from "@/server/ratelimit";

// respond() gives the model 10 s; the two rate-limit windows can take up to
// 1.5 s each before that.
export const maxDuration = 15;

const modelIds = snapshot.models.map((m) => m.id);

// POST only: Next.js never caches a POST handler. no-store keeps the answer
// out of any CDN or browser cache as well.
export async function POST(request: Request): Promise<Response> {
  let result: { status: number; body: IntakeResponse };
  try {
    const body: unknown = await request.json().catch(() => null);
    const env = process.env;
    result = await respond(body, {
      enabled:
        env.INTAKE_ENABLED !== "false" &&
        Boolean(env.INTAKE_MODEL) &&
        Boolean(env.AI_GATEWAY_API_KEY),
      allow: () => checkLimit("intake", clientIp(request.headers)),
      call: callIntake,
      classify: classifyIntakeError,
      modelIds,
    });
  } catch {
    // Nothing above is expected to throw; if it does, answer like an outage.
    console.error("Intake request failed");
    result = { status: 500, body: { ok: false, reason: "gateway_error" } };
  }
  return Response.json(result.body, {
    status: result.status,
    headers: { "Cache-Control": "no-store" },
  });
}
