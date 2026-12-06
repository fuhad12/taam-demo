"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";

interface Brief {
  id: number;
  buyer_summary: string;
  criteria: any;
  matches: any;
  outreach: any | null;
  transcript: string;
  created_at: string;
  red_flags?: string[];
  recommended_next_step?: string;
}

interface Match {
  listing_id: number;
  fit_score: number;
  reasons: string[];
  concerns: string[];
}

interface Listing {
  id: number;
  asset_type: string | null;
  emirate: string | null;
  location: string | null;
  keys: number | null;
  units: number | null;
  yield_pct: number | null;
  price_aed: number | null;
  contact: string | null;
  notes: string | null;
  confidence: number;
}

export default function BriefPage() {
  const params = useParams<{ id: string }>();
  const { id } = params;
  const [brief, setBrief] = useState<Brief | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [outreach, setOutreach] = useState<{ message_en: string; message_ar: string } | null>(null);
  const [outreachLoading, setOutreachLoading] = useState(false);
  const [approved, setApproved] = useState(false);

  const briefId = Number.parseInt(params.id ?? "0", 10);

  useEffect(() => {
    loadBrief();
    loadListings();
  }, [briefId]);

  async function loadBrief() {
    try {
      const res = await fetch(`/api/briefs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: briefId }),
      });
      if (!res.ok) throw new Error("Failed to load brief");
      const data = await res.json();
      setBrief(data);
      if (data.matches && data.matches.matches) {
        setMatches(data.matches.matches);
      }
      if (data.outreach) {
        setOutreach(typeof data.outreach === "string" ? JSON.parse(data.outreach) : data.outreach);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function loadListings() {
    try {
      const res = await fetch("/api/listings");
      if (res.ok) setListings(await res.json());
    } catch (err) {
      console.error(err);
    }
  }

  async function runMatch() {
    if (!brief) return;
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ criteria: brief.criteria, briefId }),
      });
      if (!res.ok) throw new Error("Matching failed");
      const data = await res.json();
      setMatches(data.matches);
    } catch (err) {
      alert("Matching failed: " + (err instanceof Error ? err.message : "Unknown error"));
    }
  }

  async function draftOutreach() {
    if (!brief) return;
    setOutreachLoading(true);
    try {
      const targetProfile = "Gulf family office focused on 4-5 star hotels and residential buildings";
      const res = await fetch("/api/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId, targetProfile, criteria: brief.criteria }),
      });
      if (!res.ok) throw new Error("Outreach failed");
      const data = await res.json();
      setOutreach(data.outreach);
    } catch (err) {
      alert("Outreach failed: " + (err instanceof Error ? err.message : "Unknown error"));
    } finally {
      setOutreachLoading(false);
    }
  }

  const listingMap = new Map(listings.map((l) => [l.id, l]));
  if (!brief) return null;
  const criteria = brief.criteria ?? {};

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-white/10 bg-navy/80 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <span className="font-bold text-xl">TAMM AI Desk <span className="text-sm text-white/50">(Demo)</span></span>
          <nav className="flex gap-5 text-sm"><a href="/feed">Feed</a><a href="/chat">Chat</a><a href="/">Home</a></nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-6 py-8 flex-grow">
        <div className="flex justify-between items-center mb-6"><h1 className="text-2xl font-bold">Investor Brief #{brief.id}</h1><button onClick={runMatch} className="gold-btn">Run matching</button></div>
        <section className="bg-white/5 border border-white/10 rounded-xl p-6 mb-6"><h2 className="font-bold text-gold mb-3">Buyer Summary</h2><p className="text-white/80">{brief.buyer_summary}</p></section>
        <section className="bg-white/5 border border-white/10 rounded-xl p-6 mb-6"><h2 className="font-bold text-gold mb-3">Criteria</h2><div className="flex flex-wrap gap-2">{Object.entries(criteria).filter(([,v])=>v!=null).map(([k,v])=><span key={k} className="px-3 py-1 bg-white/10 rounded-full text-sm">{k.replace(/_/g," ")}: {String(v)}</span>)}</div></section>
        {(brief.red_flags?.length ?? 0)>0 && <section className="bg-red-500/10 border border-red-500/20 rounded-xl p-6 mb-6"><h2 className="font-bold text-red-300 mb-3">Red Flags</h2><ul className="list-disc list-inside text-white/80">{brief.red_flags?.map((flag,i)=><li key={i}>{flag}</li>)}</ul></section>}
        {brief.recommended_next_step && <p className="mb-6 text-white/70"><strong className="text-gold">Recommended next step:</strong> {brief.recommended_next_step}</p>}
        <section className="mb-8"><h2 className="font-bold text-gold mb-4">Top matches ({matches.length})</h2><div className="grid md:grid-cols-3 gap-5">{matches.map((match)=>{const listing=listingMap.get(match.listing_id);return <article key={match.listing_id} className="bg-white/5 border border-white/10 rounded-xl p-5"><div className="flex justify-between gap-3"><h3 className="font-bold">{listing?.asset_type?.replace(/_/g," ")||"Unknown"}</h3><span className="bg-gold text-navy px-2 py-1 rounded text-xs font-bold">{match.fit_score}%</span></div><p className="text-sm text-white/60 mt-1">{listing?.emirate||""}{listing?.location?`, ${listing.location}`:""}</p>{listing?.price_aed!=null&&<p className="mt-3 text-sm">AED {listing.price_aed.toLocaleString()}</p>}<div className="mt-4"><b className="text-xs text-white/50">Reasons</b><ul className="text-sm list-disc list-inside">{match.reasons.map((r,i)=><li key={i}>{r}</li>)}</ul></div><div className="mt-3"><b className="text-xs text-red-300">Concerns</b><ul className="text-sm list-disc list-inside">{match.concerns.map((c,i)=><li key={i}>{c}</li>)}</ul></div><p className="mt-4 pt-3 border-t border-white/10 text-xs text-white/40">Contact: Released after advisor approval</p></article>})}</div></section>
        <section className="bg-white/5 border border-white/10 rounded-xl p-6"><h2 className="font-bold text-gold mb-2">Investor Outreach <span className="text-xs text-white/50">Preview only</span></h2><p className="text-sm text-white/60 mb-4">Approval required. Nothing is sent.</p>{outreachLoading?<p>Drafting…</p>:outreach?<div className="grid md:grid-cols-2 gap-5"><div className="bg-white/5 border border-white/10 rounded p-4"><h3 className="font-bold mb-2">English</h3><p>{outreach.message_en}</p><button disabled className="mt-3 px-3 py-1 bg-white/10 rounded opacity-50">Send (disabled)</button></div><div className="bg-white/5 border border-white/10 rounded p-4" dir="rtl"><h3 className="font-bold mb-2">العربية</h3><p className="text-right">{outreach.message_ar}</p><button disabled className="mt-3 px-3 py-1 bg-white/10 rounded opacity-50">إرسال (معطل)</button></div></div>:<button onClick={draftOutreach} className="gold-btn">Draft investor outreach</button>}{outreach&&!approved&&<button onClick={()=>setApproved(true)} className="mt-4 bg-white/10 px-4 py-2 rounded">Approve (demo)</button>}{approved&&<div className="mt-4 p-3 bg-green-500/10 border border-green-500/20 rounded">Approved (demo) — no message was sent.</div>}</section>
      </main>
    </div>
  );
}