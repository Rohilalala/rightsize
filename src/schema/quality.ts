// Words that sound like a quality requirement but do not say which models are
// acceptable: "medium", "high effort", "GPT-6.2 at high". Low, medium and high
// are settings of one model (its reasoning effort). A leaf, shared by the
// home page's checklist (components/home/spot.ts) and the AI helper's
// clean-up (intake/normalize.ts), which marks the quality to be checked.
const LEVEL = "(?:x?high|medium|low|max(?:imum)?)";
const VAGUE = new RegExp(
  [
    String.raw`\b${LEVEL}[- ](?:quality|effort|reasoning|thinking)\b`,
    String.raw`\b(?:quality|effort|reasoning|thinking)\b[^.;,\n]{0,30}\b${LEVEL}\b`,
    String.raw`\b(?:at|on|use|using|set to)\s+${LEVEL}\b(?!\s+(?:volume|traffic|load|speed|scale|season|times?|priority))`,
  ].join("|"),
  "iu",
);
export const vagueQuality = (text: string): boolean => VAGUE.test(text);
