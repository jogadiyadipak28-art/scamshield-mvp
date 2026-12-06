# ScamShield hackathon demo (3 minutes)

## Timed walkthrough

**0:00–0:25 — Hook**  
“A message says your bank account will be blocked today and asks for your OTP. Most people have seconds to decide. ScamShield gives them a calm second opinion before they click or reply.”

**0:25–1:05 — Live scam check**  
Choose **Bank KYC**, then select **Check this message** with AI off. Point out the immediate device-only score, High/Critical verdict, highlighted OTP and lookalike URL, and why each tactic pressures people. Show that the link is analyzed as text and never opened. Enable AI only if a provider is already configured; explain that the text is sent to that service after opt-in.

**1:05–1:30 — Safer-looking message**  
Choose **Legitimate alert** and check it. Explain that a one-time code delivery with “do not share” is different from a message asking the person to reveal a code. The result still says to verify through a channel the user finds independently.

**1:30–2:00 — Hard case**  
Paste: “Hello, when convenient please review your account details at http://secure-bank-check.example.net. Thank you.” Explain that polite wording can still hide a risky destination, and that unfamiliar links deserve independent verification. Then show the injection test’s example: hostile pasted text cannot change the analysis instructions.

**2:00–2:30 — Evaluation**  
Show the 80 fictional cases: 32 scam, 32 legitimate, 16 ambiguous/adversarial. The current rules-only result catches 11/32 scams (34.4%) with 1/32 legitimate messages marked High (3.1%). The offline model proxy catches 17/32 (53.1%); the blended proxy result catches 11/32 with zero observed legitimate false positives. Be explicit: the model numbers are a deterministic proxy, not a live LLM benchmark.

**2:30–3:00 — Impact and next step**  
“ScamShield combines an offline safety net with explainable warnings and optional AI context. Next we would test with people across age groups, add carefully reviewed Hindi and Gujarati support, expand region-specific reporting, and evaluate against a larger independently labelled dataset.”

## Short pitch outline

- **Problem:** Scam messages create urgency, borrow trusted brands, and target people across SMS, messaging apps, email, and calls.
- **Solution:** Paste the message to receive an immediate local warning, highlighted evidence, and practical next steps; opt into AI review for extra context.
- **Differentiator:** Explainability, offline rules, explicit privacy choice, and a published reproducible evaluation instead of an unexplained “safe/unsafe” label.
- **Impact:** Helps people pause, avoid sharing secrets or sending money, and find a legitimate reporting path.
- **Roadmap:** Multilingual checks, user testing, larger independently labelled evaluation, and verified regional reporting guidance.
