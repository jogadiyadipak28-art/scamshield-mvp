import { useMemo, useState } from "react";
import { analyzeRules, MAX_INPUT_LENGTH } from "./engine/rules.js";
import { blendResults } from "./engine/blend.js";
import { REPORTING } from "./engine/reporting.js";

const samples = [
  { title: "Bank KYC", type: "sms", text: "SBI alert: Your account will be blocked today. Complete KYC at http://sbi-kyc-update.example.net and reply with your OTP." },
  { title: "Prize offer", type: "sms", text: "Congratulations! You won ₹25,00,000. Pay a ₹499 processing fee by UPI today to claim your prize." },
  { title: "Job offer", type: "chat", text: "Earn ₹8,000 daily from home with no experience. Send ₹1,200 registration fee on UPI to start today." },
  { title: "Legitimate alert", type: "sms", text: "Your login verification code is 482916. It expires in 5 minutes. Do not share this code with anyone." },
];
const blankHistory = () => { try { return JSON.parse(localStorage.getItem("scamshield-history") || "[]"); } catch { return []; } };

function HighlightedText({ text, ranges }) {
  const ordered = [...ranges].sort((a, b) => a.start - b.start);
  const parts = []; let cursor = 0;
  for (const r of ordered) { if (r.start < cursor) continue; if (r.start > cursor) parts.push(text.slice(cursor, r.start)); parts.push(<mark key={`${r.start}-${r.end}`}>{text.slice(r.start, r.end)}</mark>); cursor = r.end; }
  parts.push(text.slice(cursor));
  return <div className="highlighted" aria-label="Message with highlighted warning signs">{parts}</div>;
}

export default function App() {
  const [text, setText] = useState("");
  const [type, setType] = useState("sms");
  const [region, setRegion] = useState("India");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [dark, setDark] = useState(false);
  const [historyEnabled, setHistoryEnabled] = useState(false);
  const [useAI, setUseAI] = useState(false);
  const [history, setHistory] = useState(blankHistory);
  const rules = useMemo(() => text.trim() ? analyzeRules(text) : null, [text]);

  const saveHistory = (item, checkedText) => {
    if (!historyEnabled) return;
    const next = [{ id: Date.now(), score: item.score, verdict: item.verdict, text: checkedText.slice(0, 180), date: new Date().toLocaleString() }, ...history].slice(0, 5);
    try { setHistory(next); localStorage.setItem("scamshield-history", JSON.stringify(next)); }
    catch { setNotice("Browser storage is unavailable; this check was not saved."); }
  };
  const analyze = async (value = text, kind = type) => {
    const input = value.trim(); if (!input) return;
    const instant = analyzeRules(input);
    setResult({ ...blendResults(instant), content: input }); setNotice("Instant on-device check. Links were not opened or verified.");
    if (!useAI) { saveHistory(instant, input); return; }
    setLoading(true);
    try {
      const response = await fetch("/api/analyze", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: input, type: kind, region }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI service unavailable.");
      const combined = { ...blendResults(instant, data), content: input }; setResult(combined); setNotice("AI and on-device checks are combined. Links were not opened or verified."); saveHistory(combined, input);
    } catch (error) { setResult({ ...blendResults(instant), content: input }); setNotice(`${error.message} Showing rules-only guidance.`); saveHistory(instant, input); }
    finally { setLoading(false); }
  };
  const chooseSample = (sample) => { setText(sample.text); setType(sample.type); setResult(null); setNotice("Sample loaded. Select Check message to see its warning signs."); };
  const share = async () => {
    if (!result) return;
    const card = `ScamShield warning: ${result.verdict} risk (${result.score}/100). ${result.llm?.summary || result.flags[0]?.reason || "No obvious red flags found, but verify through an official channel you look up yourself."} Check independently; links were not visited.`;
    try { if (navigator.share) await navigator.share({ title: "ScamShield warning", text: card }); else { await navigator.clipboard.writeText(card); setNotice("Warning card copied to clipboard."); } } catch { setNotice("Share was cancelled."); }
  };
  const clearHistory = () => { setHistory([]); try { localStorage.removeItem("scamshield-history"); } catch { setNotice("Browser storage could not be cleared here."); } };

  return <main className={dark ? "app dark" : "app"}>
    <header className="topbar"><a className="brand" href="#top" aria-label="ScamShield home"><span className="brand-icon" aria-hidden="true">S</span><span>ScamShield</span></a><div className="top-actions"><span className="privacy-label"><span aria-hidden="true">●</span> Private by default</span><button className="theme-button" onClick={() => setDark(!dark)} aria-label={dark ? "Use light theme" : "Use dark theme"}>{dark ? "☀ Light" : "◐ Dark"}</button></div></header>
    <section className="hero" id="top"><p className="eyebrow">PAUSE · CHECK · DECIDE</p><h1>Not sure about a message?</h1><p className="lede">Check the warning signs before you click, pay, or reply. Your message stays in this browser unless you choose AI analysis.</p></section>
    <div className="layout">
      <section className="panel input-panel" aria-labelledby="check-title"><div className="panel-heading"><div><p className="eyebrow">MESSAGE CHECK</p><h2 id="check-title">What did you receive?</h2></div><span className="local-tag">Runs on your device</span></div>
        <div className="form-row"><label htmlFor="content-type">Content type</label><select id="content-type" value={type} onChange={e => setType(e.target.value)}><option value="sms">Text / SMS</option><option value="email">Email</option><option value="url">Website link</option><option value="chat">Chat message</option><option value="call_script">Call script</option></select><label htmlFor="region">Region</label><select id="region" value={region} onChange={e => setRegion(e.target.value)}>{Object.keys(REPORTING).map(x => <option key={x}>{x}</option>)}</select></div>
        <label className="sr-only" htmlFor="message">Paste a message, link, email, or call script</label><textarea id="message" value={text} maxLength={MAX_INPUT_LENGTH} onChange={e => setText(e.target.value)} placeholder="Paste a message, website link, email, or call script here…" aria-describedby="privacy-note char-count" />
        <div className="input-meta"><span id="privacy-note">No links are opened. Text is not saved by default.</span><span id="char-count">{text.length}/{MAX_INPUT_LENGTH}</span></div>
        <div className="sample-label">Try a sample</div><div className="samples">{samples.map(s => <button key={s.title} className="sample" onClick={() => chooseSample(s)}>{s.title}</button>)}</div>
        <label className="ai-optin"><input type="checkbox" checked={useAI} onChange={e => setUseAI(e.target.checked)} /><span><strong>Add AI review</strong><small>Optional. Sends this text to your configured AI service for extra context.</small></span></label>
        <button className="primary-button" onClick={() => analyze()} disabled={!text.trim() || loading}>{loading ? "Checking…" : "Check this message"}<span aria-hidden="true">→</span></button>
        <p className="disclaimer">Guidance, not a guarantee. Always verify by contacting the organisation through a channel you find yourself.</p>
      </section>

      <section className="result-column" aria-live="polite" aria-busy={loading}>
        {result ? <>
          <div className={`verdict-card ${result.verdict.toLowerCase()}`}><div className="score-wrap"><div className="score-ring" aria-label={`Risk score ${result.score} out of 100`}><strong>{result.score}</strong><span>of 100</span></div></div><div className="verdict-copy"><span className="verdict-label">{result.verdict} risk</span><h2>{result.verdict === "Low" ? "No obvious red flags" : result.verdict === "Medium" ? "Take a closer look" : "Pause before you act"}</h2><p>{result.llm?.summary || (result.flags[0]?.reason ?? "No obvious warning signs were detected. Verify through an official channel you look up yourself.")}</p><span className="source-label">{result.source === "blended" ? "Rules + AI review" : "On-device rules only"} · {result.confidence}</span></div></div>
          {result.floorApplied && <p className="floor-note" role="status">High-risk floor applied because this asks for a secret and includes a suspicious link.</p>}
          <div className="panel result-panel"><h3>Message with warning signs</h3><HighlightedText text={result.content} ranges={result.ranges} /><p className="small-note">Highlighted phrases may need context. This check does not open or verify links.</p></div>
          <div className="panel result-panel"><h3>Why it may be risky</h3>{result.flags.length ? <ol className="flag-list">{result.flags.map((f,i)=><li key={`${f.id}-${i}`}><span className={`severity ${f.severity || "medium"}`}>{f.severity || "review"}</span><div><strong>{f.phrase || f.id.replaceAll("_", " ")}</strong><p>{f.reason}</p></div></li>)}</ol> : <p>No obvious red flags found. This does not prove the message is genuine; check using an official channel.</p>}</div>
          {result.llm && result.llm.reassuring_signs.length > 0 && <div className="panel result-panel"><h3>Context to consider</h3><ul>{result.llm.reassuring_signs.map((x,i)=><li key={i}>{x}</li>)}</ul></div>}
          <div className="panel action-grid"><div><h3>Do this now</h3><ul>{(result.llm?.do_steps || ["Pause and check the sender through a trusted channel.", "Open the official app or type the known website address yourself.", "Ask someone you trust to review it."]).map((x,i)=><li key={i}>{x}</li>)}</ul></div><div><h3>Don't do this</h3><ul>{(result.llm?.dont_steps || ["Do not share OTPs, PINs, passwords, or card details.", "Do not pay unexpected fees or approve payment requests.", "Do not install apps or open files at the sender's request."]).map((x,i)=><li key={i}>{x}</li>)}</ul></div></div>
          <div className="panel reporting"><h3>Report or get help · {region}</h3><ul>{REPORTING[region].map((x,i)=><li key={i}>{x}</li>)}</ul><button className="secondary-button" onClick={share}>Share warning card</button></div>
        </> : <div className="empty-result"><div className="shield-art" aria-hidden="true">✓</div><p className="eyebrow">YOUR CHECK WILL APPEAR HERE</p><h2>A moment to check can make a difference.</h2><p>We’ll show a clear risk level, highlight suspicious wording, and suggest a safe next step.</p><div className="empty-points"><span>✦ No link visits</span><span>✦ Explainable signals</span><span>✦ Private by default</span></div></div>}
        {notice && <p className="notice" role="status">{notice}</p>}
      </section>
    </div>
    <section className="history-section"><div><p className="eyebrow">YOUR DEVICE ONLY</p><h2>Recent checks</h2><p>Optional. History stays in this browser and is off by default.</p></div><label className="switch-label"><input type="checkbox" checked={historyEnabled} onChange={e => setHistoryEnabled(e.target.checked)} /> Save recent checks</label>{historyEnabled && <div className="history-list">{history.length ? history.map(item=><button key={item.id} className="history-item" onClick={()=>{setText(item.text);setResult(null);}}><span>{item.verdict} · {item.score}/100</span><span>{item.date}</span></button>) : <span>No saved checks yet.</span>}<button className="text-button" onClick={clearHistory}>Clear history</button></div>}</section>
    <footer><span>ScamShield</span><span>Built to help you pause, check, and decide.</span><span>Messages are not sent to a server unless you choose AI analysis.</span></footer>
  </main>;
}
