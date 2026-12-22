import { modelChoices } from "@/components/form/draft";
import { snapshot } from "@/data/snapshots/2026-12-22";
import { callIntake, classifyIntakeError, intakeConfig } from "@/intake/call";
import { namedModels } from "@/intake/grounding";
import { type IntakeResponse, respond } from "@/intake/respond";
import { checkIntakeAll, checkLimit, clientIp } from "@/server/ratelimit";

// respond() gives the model 10 s; the three rate-limit windows (the
// visitor's two and the daily total) can take up to 1.5 s each before that.
export const maxDuration = 15;

// A 2,000-character description is far smaller than this even as escaped
// JSON; anything larger is refused before it is parsed or limited.
const MAX_BODY_BYTES = 16_384;
const TOO_LARGE = Symbol("too large");

const models = modelChoices(snapshot);
const modelIds = models.map((m) => m.id);

// The body as JSON (null if it is not JSON, or not sent as JSON), or
// TOO_LARGE. A declared length over the cap is refused unread; an undeclared or
// understated one is read only up to the cap, so an endless body is never
// buffered.
async function readJson(request: Request): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) {
    return TOO_LARGE;
  }
  // Another site can make a visitor's browser send text/plain or a form type
  // without asking first (no preflight); application/json it cannot.
  const type = request.headers.get("content-type") ?? "";
  if (!/^application\/json(?=$|;|\s)/i.test(type)) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => {});
        return TOO_LARGE;
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch {
    return null; // not JSON, or the client went away
  }
}

// POST only: Next.js never caches a POST handler, and answers any other
// method with 405. no-store keeps the answer out of any CDN or browser cache.
export async function POST(request: Request): Promise<Response> {
  let result: { status: number; body: IntakeResponse };
  try {
    const body = await readJson(request);
    const env = process.env;
    result =
      body === TOO_LARGE
        ? { status: 413, body: { ok: false, reason: "too_long" } }
        : await respond(body, {
            enabled: env.INTAKE_ENABLED !== "false" && intakeConfig() !== null,
            allow: () => checkLimit("intake", clientIp(request.headers)),
            allowTotal: () => checkIntakeAll(),
            call: callIntake,
            classify: classifyIntakeError,
            modelIds,
            named: (description) => namedModels(description, models),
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
