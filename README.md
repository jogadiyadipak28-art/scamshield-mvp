# ScamShield

### Pause. Check. Decide.

**ScamShield helps people understand suspicious messages before they click, pay, install, or reply.** Paste an SMS, email, link, chat, or call script to get an immediate, explainable check in your browser. An optional AI review can add context when you choose to send the text to a configured model.

> **Hackathon MVP · Local-first checks · Explainable warnings · India-ready reporting**
>
> ScamShield offers guidance, not a guarantee. A low score does not prove a message or website is safe.

## Why ScamShield?

Scams often work by borrowing trust, creating urgency, and making it harder to ask for help. A single “safe / unsafe” label does not tell someone what to do next. ScamShield points to the wording and link patterns that raised concern, explains the tactic in plain language, and gives the person a practical next step.

### What a judge can try

1. **Check a bank KYC text** and see the OTP ask, urgency, and lookalike domain highlighted.
2. **Check a legitimate OTP delivery** and see why a code arriving with “do not share” differs from a message asking you to reveal it.
3. **Try an ambiguous message** and see the tool stay cautious instead of claiming certainty.
4. **Turn on AI review** to request a second analysis. The text is sent only after the user explicitly opts in.

No submitted link is opened or fetched.

## What’s included

| Capability | What it does |
|---|---|
| Instant offline check | Weights warning signs on-device, including urgency, threats, credential requests, unusual payments, job and prize claims, secrecy, remote access, attachments, impersonation, and generic greetings. |
| URL clues | Looks for shorteners, raw IP hosts, punycode, `@` tricks, suspicious brand placement, lookalike spelling, unusual endings, and plain HTTP. It never claims a URL was visited or verified. |
| Explainable result | Shows a Low, Medium, High, or Critical score, warning phrases, reasons, practical “do” and “don’t” steps, and confidence context. |
| Optional AI review | Uses a server-side key, hostile-input instructions, a strict JSON schema, a timeout, and a rate limit. Rules remain available if AI is unavailable. |
| Privacy choices | No account or tracking. AI is off until selected. Recent history is off until selected and stays in local browser storage. |
| Share and report | Creates a shareable warning card and offers region-specific reporting guidance. India defaults include 1930, cybercrime.gov.in, and SMS spam forwarding to 1909. |
| Accessible UI | Responsive layout, light/dark themes, keyboard focus, labels alongside color, and live result announcements. |

## Run it locally

**Requirements:** Node.js 20.19 or newer, or Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

Open the local Vite address shown in the terminal. The rules-only check runs without an API key. To enable the optional model review, start the API in a second terminal and configure an OpenAI-compatible chat-completions endpoint:

```bash
LLM_API_URL=https://your-provider.example/v1/chat/completions \
LLM_API_KEY=your_server_side_key \
npm start
```

**PowerShell:**

```powershell
$env:LLM_API_URL = "https://your-provider.example/v1/chat/completions"
$env:LLM_API_KEY = "your_server_side_key"
$env:LLM_MODEL = "gpt-4o-mini" # optional
npm start
```

The browser calls `/api/analyze` only when **Add AI review** is checked. In deployment, route `/api` to the Node service on the same origin and keep the provider key in the server’s secret settings. Never place it in frontend code or a `VITE_` variable. Check your model provider’s data-handling terms before sending real messages. See [`.env.example`](.env.example) for variable names.

### Useful commands

```bash
npm test          # rule, URL, schema, injection, blend, and dataset tests
npm run evaluate  # compare rules, offline proxy, and blend on 80 examples
npm run build     # production frontend build
npm start         # optional analysis API
```

## How it works

```mermaid
flowchart LR
  U[Paste a message] --> R[On-device rules and URL clues]
  R --> I[Immediate score and explanations]
  I --> O{AI review opted in?}
  O -- No --> H[Optional local-only history]
  O -- Yes --> A[Same-origin API]
  A --> V[Length, region, and rate checks]
  V --> L[Configured language model]
  L --> J[Strict JSON validation]
  J --> B[70% model + 30% rules]
  R --> B
  B --> I
```

The final score blends model output (70%) and rule output (30%). When a message asks for a secret such as an OTP/PIN and also contains a suspicious link, a floor prevents the blended score from falling below High. If model review is unavailable, the on-device result remains visible.

## Evaluation: what we measured

The checked-in dataset contains **80 fictional examples**: 32 scams, 32 legitimate messages, and 16 ambiguous or adversarial cases. The script counts a scam as detected at **High or Critical (45+)** and reports false positives among legitimate messages.

| Method | Scam detection | Legitimate false positives | Ambiguous marked High |
|---|---:|---:|---:|
| Rules-only | **34.4%** (11/32) | **3.1%** (1/32) | 1/16 |
| LLM-only, offline proxy | **53.1%** (17/32) | **3.1%** (1/32) | 1/16 |
| 70/30 blend, offline proxy | **34.4%** (11/32) | **0.0%** (0/32) | 0/16 |

**Be precise about these numbers:** no live model was configured for this run. The “LLM-only” and blended rows use a deterministic semantic-style proxy so results are repeatable; they are **not** a benchmark of an actual language model. The current threshold is conservative: it limits false positives on this small set but misses scams. This tradeoff is visible by design, not hidden behind a headline accuracy number.

To evaluate a configured model, start the API and run one provider request per example:

```bash
SCAMSHIELD_LIVE_EVAL=1 npm run evaluate
```

PowerShell: `$env:SCAMSHIELD_LIVE_EVAL = "1"; npm run evaluate`. Live evaluation uses provider tokens. The synthetic dataset is a development check, not evidence of real-world accuracy.

## Safety, privacy, and limits

- **No URL visits:** parsing is local string analysis. Site ownership, reputation, redirects, and page contents are not checked.
- **No server content storage:** the API does not write message text to logs or a database. An opted-in request is sent to the configured model provider, whose own retention rules still apply.
- **Input safeguards:** messages are capped at 4,000 characters; the API validates types and region, limits requests, times out, and rejects malformed model output.
- **Prompt-injection defense:** pasted content is explicitly treated as hostile evidence, not instructions. The model is told not to obey embedded instructions; tests cover this behavior.
- **Safe rendering:** message and model text is rendered as text, not injected HTML.
- **Local history:** disabled by default; when enabled, up to five short excerpts are stored in browser local storage and can be cleared.
- **Not multilingual yet:** detection and explanations are English-focused. Hindi/Gujarati input, image screenshots, phone/UPI lookups, and voice analysis are not part of this MVP.
- **Not a verdict on the sender:** warning signs are clues. Verify independently through an official app, a known saved contact, or a website address you find yourself.
- **Regional guidance can change:** confirm local reporting numbers and processes before deployment.

## Project map

```text
data/examples.json       80 labelled fictional examples
src/engine/rules.js      Offline weighted signals and URL parsing
src/engine/llm-schema.js Prompt-injection defense and strict JSON checks
src/engine/blend.js      Score blend, High-risk floor, rules fallback
src/engine/reporting.js  Region-specific reporting guidance
src/App.jsx              React experience, history, and share card
src/styles.css           Responsive styles, themes, and focus states
server/index.js          Optional server-side model proxy
tests/engine.test.js     10 focused unit and dataset checks
scripts/evaluate.js      Reproducible proxy or live evaluation
DEMO.md                  Three-minute walkthrough and pitch outline
```

## Hackathon demo

Use the prepared [three-minute demo script and pitch outline](DEMO.md). For a fast local walkthrough: run `npm run dev`, choose **Bank KYC**, select **Check this message**, then compare with **Legitimate alert**. Leave AI off to show the offline safety net; enable it only when the server and provider are configured.
