import fs from "node:fs";
import { analyzeRules, verdictFor } from "../src/engine/rules.js";
import { blendResults } from "../src/engine/blend.js";

const examples = JSON.parse(fs.readFileSync(new URL("../data/examples.json", import.meta.url), "utf8"));

// A separate offline semantic-style baseline keeps evaluation reproducible without a provider key.
// It is explicitly a proxy, not a claim about a real language model.
function localModelProxy(text) {
  const t = text.toLowerCase();
  let score = 7;
  const cues = [
    [/otp|one[- ]time|pin|password|cvv|card details/, 29],
    [/pay|fee|transfer|deposit|upi|gift card|crypto|bitcoin/, 23],
    [/blocked|suspended|arrest|urgent|immediately|today|expires/, 15],
    [/won|prize|guaranteed|zero risk|earn .*daily|double your/, 21],
    [/anydesk|teamviewer|apk|share (?:your )?screen|attachment/, 22],
    [/new number|accident|hospital|bail|do not call|keep .*secret/, 22],
    [/https?:\/\//, 6],
  ];
  for (const [pattern, points] of cues) if (pattern.test(t)) score += points;
  if (/do not share|never share|never ask|do not ask|no payment is due/.test(t)) score -= 23;
  return Math.max(0, Math.min(100, score));
}

function metrics(scores) {
  let scam=0, caught=0, legit=0, falsePositive=0, ambiguous=0, ambiguousHigh=0;
  examples.forEach((e,i) => {
    const risky=scores[i]>=45;
    if(e.label==="scam"){scam++;if(risky)caught++;}
    else if(e.label==="legitimate"){legit++;if(risky)falsePositive++;}
    else {ambiguous++;if(risky)ambiguousHigh++;}
  });
  return { detectionRate: `${(100*caught/scam).toFixed(1)}% (${caught}/${scam})`, falsePositiveRate: `${(100*falsePositive/legit).toFixed(1)}% (${falsePositive}/${legit})`, ambiguousHighRisk: `${ambiguousHigh}/${ambiguous}` };
}

const rulesScores = examples.map(e => analyzeRules(e.text).score);
let llmScores = examples.map(e => localModelProxy(e.text));
let evaluationMode = "offline deterministic proxy";
if (process.env.SCAMSHIELD_LIVE_EVAL === "1") {
  const endpoint = process.env.SCAMSHIELD_API_URL || "http://localhost:8787/api/analyze";
  evaluationMode = "live configured model";
  for (let i = 0; i < examples.length; i++) {
    const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: examples[i].text, type: examples[i].type, region: "India" }) });
    if (!response.ok) throw new Error(`Live evaluation stopped at ${examples[i].id}: ${response.status} ${await response.text()}`);
    llmScores[i] = (await response.json()).score;
  }
}
const blendedScores = examples.map((e,i) => blendResults(analyzeRules(e.text), { score: llmScores[i], red_flags: [] }).score);
console.log(JSON.stringify({
  sampleCount: examples.length,
  threshold: `High risk at 45+ (${verdictFor(45)})`,
  evaluationMode,
  note: evaluationMode === "offline deterministic proxy" ? "Proxy results are a reproducible baseline, not real LLM benchmark results. Set SCAMSHIELD_LIVE_EVAL=1 with the API server and provider configured to evaluate actual model output." : "Live scores came from the configured provider through the ScamShield API. Results depend on provider, model, and settings.",
  results: {
    "rules-only": metrics(rulesScores),
    [`LLM-only (${evaluationMode})`]: metrics(llmScores),
    [`70/30 blend (${evaluationMode})`]: metrics(blendedScores),
  },
}, null, 2));
