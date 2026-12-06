"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const primaryLinks = [
  { href: "/import", label: "Import" },
  { href: "/feed", label: "Listings" },
  { href: "/chat", label: "Buyer brief" },
  { href: "/match", label: "Matching" },
];

const moreLinks = [
  { href: "/prospects", label: "Prospects" },
  { href: "/contacts", label: "Consent registry" },
  { href: "/approvals", label: "Approvals" },
  { href: "/integration", label: "Integration plan" },
  { href: "/demo-script", label: "Demo guide" },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState("");
  const allLinks = [...primaryLinks, ...moreLinks];
  const activeLabel = allLinks.find(({ href }) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)))?.label ?? "Overview";

  async function resetDemo() {
    setResetting(true);
    setNotice("");
    try {
      const response = await fetch("/api/reset", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Reset failed. Please try again.");
      setConfirmReset(false);
      setNotice("Sample data restored. You can start the demo again.");
      window.location.reload();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Reset failed. Please try again.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="app-frame">
      <header className="app-header" dir="ltr">
        <div className="app-header-inner">
          <Link href="/" className="brand-lockup" aria-label="TAMM AI Desk home">
            <span className="brand-mark">T</span>
            <span className="brand-copy"><strong>TAMM AI Desk</strong><small>Real estate workflow demo</small></span>
          </Link>
          <nav className="primary-nav" aria-label="Main navigation">
            {primaryLinks.map(({ href, label }) => (
              <Link key={href} href={href} aria-current={activeLabel === label ? "page" : undefined} className={`nav-link ${activeLabel === label ? "is-active" : ""}`}>
                {label}
              </Link>
            ))}
            <details className="more-nav">
              <summary>More <span aria-hidden="true">⌄</span></summary>
              <div className="more-nav-menu">
                {moreLinks.map(({ href, label }) => <Link key={href} href={href}>{label}</Link>)}
              </div>
            </details>
          </nav>
          <div className="header-actions">
            <span className="demo-pill"><span /> DEMO</span>
            <button type="button" className="reset-link" onClick={() => setConfirmReset(true)}>Reset data</button>
          </div>
        </div>
        <div className="workflow-strip" aria-label="Demo workflow">
          <span className="workflow-label">DEMO FLOW</span>
          {primaryLinks.map(({ href, label }, index) => <span key={href} className={`workflow-step ${activeLabel === label ? "is-current" : ""}`}><span>{String(index + 1).padStart(2, "0")}</span>{label}</span>)}
          <span className="workflow-note">Sample records only · Nothing is sent</span>
        </div>
      </header>
      {notice && <div role="status" className="shell-notice"><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss message">×</button></div>}
      {children}
      <footer className="app-footer"><span>TAMM REAL ESTATE · DEMO ENVIRONMENT</span><span>Fictional sample data · No messages are ever sent</span><Link href="/integration">How a production connection would work →</Link></footer>
      {confirmReset && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !resetting) setConfirmReset(false); }}>
        <section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="reset-title">
          <span className="eyebrow">RESET DEMO</span><h2 id="reset-title">Restore the sample workspace?</h2>
          <p>This replaces the current imported chat, listings, briefs and review queue with the fictional starter data.</p>
          <div className="dialog-actions"><button className="button-secondary" onClick={() => setConfirmReset(false)} disabled={resetting}>Keep current data</button><button className="button-primary" onClick={resetDemo} disabled={resetting}>{resetting ? "Restoring…" : "Restore sample data"}</button></div>
        </section>
      </div>}
    </div>
  );
}
