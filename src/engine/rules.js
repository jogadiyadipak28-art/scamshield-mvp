export const MAX_INPUT_LENGTH = 4000;

const SIGNALS = [
  ["urgency", 15, /\b(urgent|immediately|right now|today only|within \d+ minutes|expires? today|final notice|act now|transfer now|reply now)\b/gi, "Creates pressure to act before checking."],
  ["threat", 17, /\b(account (?:will be )?(?:blocked|suspended|closed)|arrest|legal action|penalty|lose access|will be (?:locked|disabled)|parcel will be destroyed)\b/gi, "Threats make people fear a loss and skip normal checks."],
  ["secret", 15, /\b(keep (?:this|it) (?:secret|private)|don't tell|do not tell|tell no one|between us)\b/gi, "Secrecy can stop a person from asking someone they trust."],
  ["credential_request", 48, /\b(?:share|send|tell|reply with|provide|enter|confirm)\s+(?:(?:me|the)\s+)?(?:your\s+)?(?:(?:upi|card|bank|account)\s+)?(?:otp|one[- ]time (?:passcode|password)|pin|password|cvv|card details|card number|bank login|aadhaar number)\b|\b(?:otp|pin|password|cvv)\s+(?:is )?required\b/gi, "A real support agent should not ask you to share a one-time code or secret."],
  ["payment_request", 24, /\b(?:pay|send|transfer|deposit|buy)\s+(?:₹|rs\.?\s*)?\d[\d,.]*\s*(?:fee|charge|tax|to claim|to unlock|now|today)?|\b(?:gift cards?|bitcoin|crypto|upi (?:id|qr|collect request)|processing fee|release fee|joining fee|upfront fee|tax upfront)\b/gi, "Unexpected upfront payments and hard-to-reverse methods are common scam tactics."],
  ["too_good", 20, /\b(guaranteed?\s+(?:\d+%|returns?|profit)|zero risk|double your (?:money|savings)|won?\s+(?:₹|rs\.?\s*)?[\d,.]+|free (?:iphone|phone)|prize|cash bonus)\b/gi, "Unexpected rewards or guaranteed returns can lure people into paying or sharing details."],
  ["easy_job", 18, /\b(earn\s+(?:₹|rs\.?\s*)?\d[\d,.]*\s*(?:daily|weekly)|easy (?:part[- ]time )?work|no experience|like \w+ videos|unlock your (?:bigger )?payout)\b/gi, "Unusually high pay for little work can be a setup for advance fees or deposits."],
  ["remote_access", 30, /\b(anydesk|teamviewer|remote access|share (?:your|the) screen|screen sharing|install (?:this )?(?:apk|app)|\.apk\b)\b/gi, "Remote access can let another person control your device or view private information."],
  ["risky_attachment", 22, /\b(enable macros|open this attachment|download (?:the )?(?:file|attachment)|\.exe\b|\.scr\b|\.apk\b)\b/gi, "Unexpected files or macros can install harmful software."],
  ["new_number_emergency", 24, /\b(new (?:number|phone)|changed phones?|in an accident|urgent (?:hospital|bail) money|do not call|can't call)\b/gi, "A sudden number change and urgent money request can impersonate a family member."],
  ["generic_greeting", 4, /\b(dear customer|dear account holder|hello user|valued customer)\b/gi, "A generic greeting gives little proof that the sender knows you."],
  ["suspicious_brand_claim", 10, /\b(?:from|calling from|support at|a)\s+(?:sbi|bank|customs|police|microsoft|courier|post office)(?:\s+officer)?\b/gi, "Scammers often borrow a trusted organisation's name to sound official."],
];

const SHORTENERS = new Set(["bit.ly", "t.co", "tinyurl.com", "goo.gl", "ow.ly", "is.gd", "cutt.ly", "rb.gy"]);
const RISKY_TLDS = new Set(["zip", "mov", "top", "xyz", "click", "country", "gq", "tk"]);
const BRANDS = ["sbi", "hdfc", "icici", "axis", "google", "microsoft", "amazon", "fedex", "dhl", "indiapost"];

export function analyzeUrls(input) {
  const matches = input.match(/\b(?:https?:\/\/)?(?:(?:\d{1,3}\.){3}\d{1,3}|(?:[a-z0-9-]+\.)+[a-z]{2,})(?:[^\s<]*)?/gi) || [];
  const urls = [];
  for (const raw of matches) {
    let parsed;
    try { parsed = new URL(raw.includes("://") ? raw : `https://${raw}`); } catch { continue; }
    const host = parsed.hostname.toLowerCase();
    const flags = [];
    if (SHORTENERS.has(host)) flags.push(["shortened_url", 18, "Short links hide the destination until opened."]);
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) flags.push(["raw_ip_host", 25, "A numeric address does not identify an organisation in a familiar way."]);
    if (host.includes("xn--")) flags.push(["punycode", 22, "Punycode can make a lookalike domain resemble a trusted name."]);
    if (parsed.username || parsed.password || raw.includes("@")) flags.push(["at_trick", 27, "Text before @ in a link may imitate a trusted site while the real host is elsewhere."]);
    if (host.split(".").length >= 5 || (host.match(/-/g) || []).length >= 3) flags.push(["complex_host", 12, "Many subdomains or hyphens can hide the actual site owner."]);
    const labels = host.split(".");
    const registrable = labels.slice(-2).join(".");
    if (BRANDS.some(b => host.includes(b)) && !BRANDS.some(b => registrable.startsWith(`${b}.`) || registrable === `${b}.com`)) {
      if (BRANDS.some(b => host.includes(b) && !registrable.startsWith(`${b}.`))) flags.push(["brand_in_unrelated_domain", 22, "A brand name inside another organisation's domain does not make that site official."]);
    }
    const tld = labels.at(-1);
    if (RISKY_TLDS.has(tld)) flags.push(["unusual_tld", 9, "This ending is less common and deserves an extra check."]);
    if (/^http:\/\//i.test(raw)) flags.push(["non_https", 8, "This link does not use an encrypted HTTPS connection."]);
    const normalizedHost = host.replace(/0/g, "o").replace(/1/g, "l").replace(/rn/g, "m");
    if (BRANDS.some(b => normalizedHost.includes(b) && !host.includes(b))) flags.push(["typo_squatting", 20, "The domain uses characters that can imitate a trusted brand name."]);
    urls.push({ raw, host, flags });
  }
  return urls;
}

export function analyzeRules(input) {
  const text = String(input || "").slice(0, MAX_INPUT_LENGTH);
  const flags = [];
  const ranges = [];
  let rawScore = 0;
  for (const [id, weight, regex, reason] of SIGNALS) {
    regex.lastIndex = 0;
    const match = regex.exec(text);
    if (match) {
      rawScore += weight;
      flags.push({ id, severity: weight >= 24 ? "high" : weight >= 14 ? "medium" : "low", reason, phrase: match[0] });
      regex.lastIndex = 0;
      for (let m; (m = regex.exec(text));) ranges.push({ start: m.index, end: m.index + m[0].length });
    }
  }
  const urls = analyzeUrls(text);
  for (const url of urls) for (const [id, weight, reason] of url.flags) {
    rawScore += weight;
    flags.push({ id, severity: weight >= 22 ? "high" : "medium", reason, phrase: url.raw });
    const start = text.indexOf(url.raw);
    if (start >= 0) ranges.push({ start, end: start + url.raw.length });
  }
  const score = Math.min(100, Math.round(rawScore));
  return { score, verdict: verdictFor(score), flags: flags.slice(0, 12), urls, ranges, confidence: flags.length ? "Some warning signs found" : "Limited evidence in this message" };
}

export function verdictFor(score) {
  return score < 20 ? "Low" : score < 45 ? "Medium" : score < 70 ? "High" : "Critical";
}
