// The family a model belongs to, as people pick one: first "Sol" or "Opus",
// then the version. Read from the name, so the price list stays the one place
// models are listed. A leaf; family.test.ts covers every model.
const RULES: [RegExp, string][] = [
  [/\b(Astra|Sol|Terra|Luna)$/, "$1"],
  [/^(GPT-\d)/, "$1"],
  [/^Claude (\w+)/, "$1"],
  [/^Gemini (Carbon|Neon|Helium|Hydrogen)$/, "Gemini 4"],
  [/^Gemini .*(Flash-Lite|Flash|Pro)/, "Gemini $1"],
  [/^(Ministral|Magistral|Mistral \w+)/, "$1"],
  [/^(DeepSeek|Muse|Qwen|GLM|Kimi)/, "$1"],
];

export function familyOf(name: string): string {
  for (const [rule, family] of RULES) {
    const m = rule.exec(name);
    if (m) return family.replace("$1", m[1] ?? "");
  }
  return "Others";
}

// The first number in a name: "Claude Opus 4.8" is 4.8.
export const version = (name: string) =>
  Number(/\d+(?:\.\d+)?/.exec(name)?.[0] ?? 0);

// Models by family, in the order the families come, each newest first.
export function byFamily<T extends { name: string }>(
  models: readonly T[],
): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const m of models) {
    const f = familyOf(m.name);
    groups.set(f, [...(groups.get(f) ?? []), m]);
  }
  const others = groups.get("Others");
  groups.delete("Others");
  for (const list of groups.values())
    list.sort((a, b) => version(b.name) - version(a.name));
  return [...groups, ...(others ? [["Others", others] as [string, T[]]] : [])];
}
