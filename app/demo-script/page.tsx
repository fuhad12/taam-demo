import Link from "next/link";
import { ArrowRight, Clock3, ExternalLink } from "lucide-react";

const agenda = [
  ["01", "1 min", "Set the problem", "Scattered broker listings and mixed-quality buyer inquiries are difficult to review and match consistently.", "/"],
  ["02", "1 min", "Import a sample chat", "Load the mixed export. Point out the sender, timestamps, Arabic text and voice-note transcripts.", "/import"],
  ["03", "2 min", "Review extracted opportunities", "Run extraction. Show confidence, source text, duplicate groups, missing-info flags and the two-language follow-up.", "/feed"],
  ["04", "2 min", "Qualify a buyer", "Use the English buyer flow, then start a new Arabic buyer. Confirm the brief is created after the qualification questions.", "/chat"],
  ["05", "1 min", "Show matching", "Switch between property-to-buyer and buyer-to-property. Explain that the scores are decision support for an advisor.", "/match"],
  ["06", "1 min", "Explore public organizations", "Show the fictional public-source list and rank a few prospects for a selected opportunity.", "/prospects"],
  ["07", "1 min", "Check consent and approvals", "Show opted-in, no-record and opted-out channels. Demonstrate a blocked draft and a consented approval. Nothing is sent.", "/contacts"],
  ["08", "1 min", "Explain the connection path", "Review production input channels, voice transcription, webhook examples and the technical checklist.", "/integration"],
  ["09", "2 min", "Close on cost and timing", "Compare the indicative standalone pilot and TAMM-connected rollout. Agree that access and scope determine a final proposal.", "/#implementation-costs"],
];

export default function DemoScriptPage() {
  return <main className="demo-script-page">
    <div className="page-intro"><div><span className="eyebrow">PRESENTER VIEW · 12 MINUTES</span><h1>Client walkthrough</h1><p>A short story from broker intake to buyer fit and advisor-controlled outreach. Use the fictional sample records throughout.</p></div><span className="page-intro-badge"><Clock3 size={16} /> 12 minutes</span></div>
    <section className="talk-track"><div className="talk-track-heading"><div><span className="eyebrow">THE STORY</span><h2>Broker chat → reviewed inventory → buyer action</h2></div><Link href="/import" className="button-primary">Start the demo <ArrowRight size={15} /></Link></div><ol className="agenda-list">{agenda.map(([number, duration, title, description, href]) => <li key={number}><span className="agenda-number">{number}</span><div className="agenda-duration">{duration}</div><div className="agenda-copy"><h3>{title}</h3><p>{description}</p></div><Link href={href} aria-label={`Open ${title}`}><ArrowRight size={15} /></Link></li>)}</ol></section>
    <div className="presenter-grid"><section className="presenter-panel"><span className="eyebrow">SAY THIS EARLY</span><h2>“This demo is standalone and uses fictional data. It shows how TAMM could turn exported chats into reviewed opportunities, then match those to buyer requirements.”</h2><p>Keep the promise precise: there is no live WhatsApp, CRM, assistant or outreach connection.</p></section><section className="presenter-panel"><span className="eyebrow">BEFORE THE CALL</span><ul><li>Run extraction and review the sample output before screen sharing.</li><li>Check that the AI provider key and quota work on the device you will present from.</li><li>Open the import sample, saved buyer brief and approval queue ahead of time.</li><li>Have a short screen recording ready in case the live provider is unavailable.</li></ul></section></div>
    <section className="presenter-costs"><div className="brief-section-heading"><div><span className="eyebrow">DISCUSSION, NOT A QUOTE</span><h2>Two delivery options</h2><p>Indicative ranges shown on the overview. Confirm volumes, data rules and system access before agreeing a price.</p></div><Link href="/#implementation-costs">View costs and third-party fees <ExternalLink size={14} /></Link></div><div className="presenter-options"><article><span>OPTION A</span><b>Standalone pilot</b><p>AED 45k–70k setup · 3–4 weeks</p></article><article><span>OPTION B</span><b>TAMM-connected rollout</b><p>AED 120k–220k setup · 6–10 weeks</p></article></div></section>
  </main>;
}
