"use client";

import Link from "next/link";
import { useState } from "react";

export default function HomePage() {
  const [resetting, setResetting] = useState(false);

  async function resetDemo() {
    setResetting(true);
    try {
      await fetch("/api/reset", { method: "POST" });
      location.reload();
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-white/10 bg-navy/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gold rounded flex items-center justify-center">
              <span className="text-navy font-bold text-xs">T</span>
            </div>
            <span className="font-bold text-xl tracking-tight">
              TAMM AI Desk{" "}
              <span className="text-sm text-white/50">(Demo)</span>
            </span>
          </div>
          <nav className="flex flex-wrap justify-end gap-x-3 gap-y-1 max-w-[720px] text-xs text-white/90 items-center">
            <Link href="/" className="hover:text-gold transition">
              Home
            </Link>
            <Link href="/import" className="hover:text-gold transition">
              Import
            </Link>
            <Link href="/feed" className="hover:text-gold transition">
              Feed
            </Link>
            <Link href="/chat" className="hover:text-gold transition">
              Chat
            </Link>
            <Link href="/match" className="hover:text-gold transition">
              Match
            </Link>
            <Link href="/prospects" className="hover:text-gold transition">
              Prospects
            </Link>
            <Link href="/contacts" className="hover:text-gold transition">
              Contacts
            </Link>
            <Link href="/approvals" className="hover:text-gold transition">
              Approvals
            </Link>
            <Link href="/integration" className="hover:text-gold transition">
              Integration
            </Link>
            <Link href="/demo-script" className="hover:text-gold transition">
              Demo Script
            </Link>
            <button
              onClick={resetDemo}
              disabled={resetting}
              className="border border-gold/40 text-gold px-2 py-1 rounded hover:bg-gold/10 disabled:opacity-50"
            >
              {resetting ? "Resetting…" : "Reset demo data"}
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12 flex-grow">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">
            TAMM Real Estate AI Desk
          </h1>
          <p className="text-white/60 text-lg max-w-2xl mx-auto">
            Turn messy broker WhatsApp listings into searchable data, qualify
            buyers in Arabic and English, match buyers to listings, and draft
            personalized investor outreach. Built for a 10-minute demo.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Tab 1: Feed / Extraction */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-6 hover:bg-white/10 transition group">
            <div className="w-10 h-10 bg-gold/20 rounded-lg flex items-center justify-center mb-4 group-hover:bg-gold transition">
              <span className="text-gold">📋</span>
            </div>
            <h3 className="text-xl font-bold mb-2">1. Feed & Extraction</h3>
            <p className="text-white/60 text-sm mb-4">
              Paste or load raw broker messages, run AI extraction, and review
              structured listings.
            </p>
            <Link
              href="/feed"
              className="gold-btn inline-block"
            >
              Open Feed
            </Link>
          </div>

          {/* Tab 2: Qualification Chat */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-6 hover:bg-white/10 transition group">
            <div className="w-10 h-10 bg-gold/20 rounded-lg flex items-center justify-center mb-4 group-hover:bg-gold transition">
              <span className="text-gold">💬</span>
            </div>
            <h3 className="text-xl font-bold mb-2">2. Buyer Qualification</h3>
            <p className="text-white/60 text-sm mb-4">
              Stream chat with buyers in English or Arabic. The agent asks one
              question at a time.
            </p>
            <Link
              href="/chat"
              className="gold-btn inline-block"
            >
              Open Chat
            </Link>
          </div>

          {/* Tab 3: Brief & Matches */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-6 hover:bg-white/10 transition group">
            <div className="w-10 h-10 bg-gold/20 rounded-lg flex items-center justify-center mb-4 group-hover:bg-gold transition">
              <span className="text-gold">📊</span>
            </div>
            <h3 className="text-xl font-bold mb-2">3. Brief & Matches</h3>
            <p className="text-white/60 text-sm mb-4">
              Generate investor briefs, see top-3 matches with fit scores, and
              preview outreach.
            </p>
            <Link
              href="/chat"
              className="gold-btn inline-block"
            >
              Start Buyer Journey
            </Link>
          </div>
        </div>

        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            ["Import", "/import", "Upload TXT or ZIP broker exports and preview parsed messages."],
            ["Match", "/match", "Rank buyers and listings in both directions."],
            ["Prospects", "/prospects", "Review fictional public-source prospect organizations."],
            ["Contacts", "/contacts", "View channels and consent status."],
            ["Approvals", "/approvals", "Approve, edit or reject preview drafts with audit logs."],
            ["Integration", "/integration", "Review webhook payloads, APIs and CSV exports."],
          ].map(([title, href, copy]) => (
            <Link key={href} href={href} className="bg-white/5 border border-white/10 rounded-xl p-5 hover:border-gold/40 hover:bg-white/10 transition">
              <h3 className="font-bold text-gold mb-2">{title}</h3>
              <p className="text-sm text-white/60">{copy}</p>
            </Link>
          ))}
        </div>

        <div className="mt-16 p-8 bg-white/5 border border-white/10 rounded-xl">
          <h3 className="font-bold mb-4 text-gold">Demo Quick Start</h3>
          <ol className="text-white/70 text-sm space-y-2 text-left">
            <li className="flex gap-3">
              <span className="bg-gold text-navy rounded-full w-5 h-5 text-xs flex-shrink-0 text-center">
                1
              </span>
              Run{" "}
              <code className="text-gold">npm run seed</code> to load 28 sample
              messages.
            </li>
            <li className="flex gap-3">
              <span className="bg-gold text-navy rounded-full w-5 h-5 text-xs flex-shrink-0 text-center">
                2
              </span>
              Visit <code className="text-gold">/feed</code> to extract listings.
            </li>
            <li className="flex gap-3">
              <span className="bg-gold text-navy rounded-full w-5 h-5 text-xs flex-shrink-0 text-center">
                3
              </span>
              Visit <code className="text-gold">/chat</code> to qualify a buyer.
            </li>
            <li className="flex gap-3">
              <span className="bg-gold text-navy rounded-full w-5 h-5 text-xs flex-shrink-0 text-center">
                4
              </span>
              View{" "}
              <code className="text-gold">/brief/[id]</code> for matches and
              outreach.
            </li>
          </ol>
        </div>
      </main>

      <footer className="border-t border-white/10 bg-navy/80 py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-6 text-center text-xs text-white/50">
          TAMM Real Estate (Demo) &bull; All data invented &bull; No messages are
          ever sent
        </div>
      </footer>
    </div>
  );
}