// Whether one request fits a model: the rule the engine uses to rule a model
// out (engine/select.ts) and the form uses for its field error
// (components/form/draft.ts), so the two cannot disagree. It lives in
// schema/ because both may import from here: the engine imports only from
// engine/, schema/ and data/, and client files must not import engine/ or
// data/. A leaf with no imports, so it adds nothing to a client bundle.

// The limits a model page publishes for one request (data/types.ts
// `ModelPrice` has these fields).
export interface ModelLimits {
  maxInputTokens?: number; // a published input cap below the window
  contextWindow?: number;
  contextIsInputLimit?: boolean; // the page gives the window as an input limit
}

// The limit one request exceeds on a model, or null when it fits: the model
// page's input cap, then its window (input plus output, or input alone
// where the page gives the window as an input limit).
export function overLimit(
  m: ModelLimits,
  line: { inputTokens: number; outputTokens: number },
): { tokens: number; limit: number; of: string; inputOnly: boolean } | null {
  if (line.inputTokens > (m.maxInputTokens ?? Number.POSITIVE_INFINITY))
    return {
      tokens: line.inputTokens,
      limit: m.maxInputTokens ?? 0,
      of: "maximum input",
      inputOnly: true,
    };
  const inputOnly = m.contextIsInputLimit === true;
  const tokens = line.inputTokens + (inputOnly ? 0 : line.outputTokens);
  if (tokens <= (m.contextWindow ?? Number.POSITIVE_INFINITY)) return null;
  const of = inputOnly ? "input limit" : "context window";
  return { tokens, limit: m.contextWindow ?? 0, of, inputOnly };
}
