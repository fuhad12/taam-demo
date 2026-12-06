import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Building2, FileText, Globe2, MessageSquareText, ShieldCheck, Sparkles } from "lucide-react";

const steps = [
  { n: "01", icon: FileText, title: "Import broker chat", detail: "Upload a manually exported TXT or ZIP. Voice note transcripts are matched before extraction.", href: "/import", action: "Open import" },
  { n: "02", icon: Building2, title: "Review opportunities", detail: "Structure hotels, whole buildings and land. See duplicate posts, missing information and source messages.", href: "/feed", action: "Review listings" },
  { n: "03", icon: MessageSquareText, title: "Qualify a buyer", detail: "Build an English or Arabic buyer brief, then see the closest existing opportunities.", href: "/chat", action: "Start buyer brief" },
  { n: "04", icon: ShieldCheck, title: "Prepare for approval", detail: "Explore public organization prospects, check consent, and review every draft before approval.", href: "/prospects", action: "View outreach workflow" },
];

export default function HomePage() {
  return (
    <main className="home-page">
      <section className="hero-section">
        <div className="hero-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> CLIENT DEMO · FICTIONAL DATA</span>
          <h1>From broker chat to <em>investor-ready</em> opportunities.</h1>
          <p className="hero-lede">See how TAMM can organize off-market hotels, whole buildings and land, then connect each opportunity to the right buyer with an advisor in control.</p>
          <div className="hero-actions">
            <Link className="button-primary" href="/import">Start with a sample chat <ArrowRight size={17} /></Link>
            <Link className="text-link" href="/demo-script">See the 12-minute walkthrough <ArrowUpRight size={15} /></Link>
          </div>
          <div className="hero-proof"><span>EN</span><span>AR</span><span>Manual import</span><span>Nothing sent</span></div>
        </div>
        <aside className="hero-preview" aria-label="Example opportunity summary">
          <div className="preview-head"><span className="preview-icon"><Building2 size={19} /></span><span><small>SAMPLE OPPORTUNITY</small><strong>Operating hotel · Deira</strong></span><span className="status-chip status-review">Needs review</span></div>
          <div className="preview-stats"><div><small>ASKING</small><strong>AED 78M</strong></div><div><small>KEYS</small><strong>82</strong></div><div><small>YIELD</small><strong>Not stated</strong></div></div>
          <div className="preview-note"><span className="note-mark">↳</span><p><b>Broker follow-up</b><br />Confirm the current yield and supporting operating figures.</p></div>
          <div className="preview-language"><span>EN</span><p>Off-market hotel in Deira with 82 keys. Asking price: AED 78M.</p></div>
          <div className="preview-language preview-ar" dir="rtl"><span>AR</span><p>فندق متاح خارج السوق في ديرة يضم ٨٢ غرفة، بسعر مطلوب قدره ٧٨ مليون درهم.</p></div>
          <div className="preview-footer"><span><Sparkles size={13} /> Sample AI workflow</span><span>Advisor review required</span></div>
        </aside>
      </section>

      <section className="proof-strip" aria-label="Sample workspace contents">
        <div><strong>≈40</strong><span>chat lines in sample export</span></div><div><strong>06</strong><span>fictional buyer briefs</span></div><div><strong>10</strong><span>sample organizations</span></div><div className="proof-explainer"><Globe2 size={18} /><span>Standalone demo · No live WhatsApp or CRM connection</span></div>
      </section>

      <section className="journey-section">
        <div className="section-heading"><div><span className="eyebrow">THE WORKFLOW</span><h2>One clear path through the demo</h2></div><p>Follow an opportunity from a broker’s export to an advisor-reviewed investor draft.</p></div>
        <div className="journey-grid">{steps.map(({ n, icon: Icon, title, detail, href, action }) => <article key={n} className="journey-card"><div className="journey-card-top"><span className="step-number">{n}</span><Icon size={20} strokeWidth={1.7} /></div><h3>{title}</h3><p>{detail}</p><Link href={href}>{action}<ArrowDownRight size={15} /></Link></article>)}</div>
      </section>

      <section className="support-grid">
        <article className="support-card"><span className="eyebrow">BUYER & MARKET</span><h2>Match existing demand. Explore new organizations.</h2><p>Use fictional buyer briefs in both directions, then compare sample public-source prospects for a selected listing.</p><div className="support-links"><Link href="/match">Open buyer matching <ArrowRight size={15} /></Link><Link href="/prospects">Explore prospects <ArrowRight size={15} /></Link></div></article>
        <article className="support-card safety-card"><span className="eyebrow">CONTROL STAYS WITH TAMM</span><h2>Consent first. Advisor approval always.</h2><p>Every outreach draft shows its channel and consent evidence. Opted-out and unverified contacts stay blocked. Approving a draft records the decision; it does not send anything.</p><div className="support-links"><Link href="/contacts">Review consent <ArrowRight size={15} /></Link><Link href="/approvals">Open approval queue <ArrowRight size={15} /></Link></div></article>
      </section>

      <section className="planning-section" id="implementation-costs">
        <div className="section-heading"><div><span className="eyebrow">PLANNING DISCUSSION</span><h2>Indicative delivery and running costs</h2></div><p>Early planning ranges only. Confirm scope, access, data volume, hosting region and integration requirements before a proposal.</p></div>
        <div className="planning-cards">
          <article className="plan-card"><div className="plan-label">OPTION A · STANDALONE PILOT</div><h3>Prove the workflow</h3><div className="plan-price">AED 45k–70k <small>one-time setup</small></div><ul><li>Import, extraction, matching and consent review</li><li>Sample data with advisor-controlled approvals</li><li>3–4 weeks after scope and access are agreed</li></ul><div className="plan-running"><span>Monthly software baseline</span><b>From about USD 45 + usage</b></div></article>
          <article className="plan-card plan-featured"><div className="plan-label">OPTION B · TAMM CONNECTED</div><h3>Connect approved systems</h3><div className="plan-price">AED 120k–220k <small>one-time setup</small></div><ul><li>CRM field mapping and agreed assistant handoff</li><li>Business messaging connection after policy review</li><li>6–10 weeks, dependent on TAMM access and approvals</li></ul><div className="plan-running"><span>Monthly software baseline</span><b>USD 45+ hosting/database, AI and channel usage extra</b></div></article>
        </div>
        <div className="cost-footnote"><p><b>Third-party fees:</b> Vercel Pro is listed at USD 20/month and Supabase Pro starts at USD 25/month. Gemini API charges by token use; at current standard Gemini 2.5 Flash rates, text input is USD 0.30 per million tokens and output (including thinking) is USD 2.50 per million. Meta WhatsApp Business Platform fees depend on destination market and message category; confirm after the launch countries and volumes are known. This demo’s SQLite database and sample transcripts do not incur those production channel fees.</p><div><a href="https://vercel.com/pricing" target="_blank" rel="noreferrer">Vercel pricing ↗</a><a href="https://supabase.com/pricing" target="_blank" rel="noreferrer">Supabase pricing ↗</a><a href="https://ai.google.dev/gemini-api/docs/pricing" target="_blank" rel="noreferrer">Gemini pricing ↗</a><a href="https://developers.facebook.com/documentation/business-messaging/whatsapp/overview" target="_blank" rel="noreferrer">WhatsApp platform ↗</a></div></div>
      </section>

      <section className="integration-cta"><div><span className="eyebrow">READY FOR A TECHNICAL DISCUSSION</span><h2>Keep the demo independent. Plan the connection together.</h2><p>Review the future inputs, API events and access checklist before deciding what to integrate.</p></div><Link className="button-secondary" href="/integration">View integration plan <ArrowRight size={16} /></Link></section>
    </main>
  );
}
