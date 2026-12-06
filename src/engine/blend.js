import { verdictFor } from "./rules.js";

export function blendResults(rules, llm = null) {
  if (!llm) return { ...rules, source: "rules-only", llmAvailable: false };
  let score = Math.round(llm.score * 0.7 + rules.score * 0.3);
  const credentialAsked = rules.flags.some(f => f.id === "credential_request");
  const suspiciousLink = rules.urls.some(u => u.flags.length > 0);
  const floorApplied = credentialAsked && suspiciousLink && score < 45;
  if (floorApplied) score = 45;
  return { ...rules, score, verdict: verdictFor(score), source: "blended", llmAvailable: true, floorApplied, llm, flags: [...llm.red_flags.map(f => ({ ...f, id: "llm_flag" })), ...rules.flags].slice(0, 8) };
}
