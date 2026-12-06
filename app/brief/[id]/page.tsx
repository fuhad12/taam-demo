"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, CircleAlert, Clipboard, LoaderCircle, ShieldCheck, Sparkles } from "lucide-react";

interface Brief { id: number; buyer_summary: string; criteria: any; matches: any; outreach: any | null; transcript: unknown; created_at: string; red_flags?: string[]; recommended_next_step?: string }
interface Listing { id: number; asset_type: string | null; emirate: string | null; location: string | null; keys: number | null; units: number | null; yield_pct: number | null; price_aed: number | null; summary_en?: string; summary_ar?: string; confidence: number }
const fieldLabels: Record<string, string> = { asset_class: "Asset class", emirate: "Emirate", budget_aed_min: "Budget from", budget_aed_max: "Budget to", capital_readiness: "Funding", target_yield_pct: "Target yield", min_keys: "Minimum keys", buyer_type: "Buyer role", timeline: "Timeline" };

export default function BriefPage() {
  const params = useParams<{ id: string }>(); const briefId = Number.parseInt(params.id ?? "0", 10);
  const [brief, setBrief] = useState<Brief | null>(null); const [listings, setListings] = useState<Listing[]>([]); const [matches, setMatches] = useState<any[]>([]); const [prospects, setProspects] = useState<any[]>([]); const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true); const [matching, setMatching] = useState(false); const [drafting, setDrafting] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [prospectId, setProspectId] = useState(""); const [listingId, setListingId] = useState(""); const [channel, setChannel] = useState(""); const [outreach, setOutreach] = useState<any>(null);
  const listingMap = useMemo(() => new Map(listings.map((listing) => [listing.id, listing])), [listings]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [briefResponse, listingResponse, prospectResponse, contactResponse] = await Promise.all([
        fetch("/api/briefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: briefId }) }), fetch("/api/listings"), fetch("/api/prospects"), fetch("/api/contacts"),
      ]);
      const data = await briefResponse.json();
      if (!briefResponse.ok) throw new Error(data.error || "Could not load this investor brief.");
      setBrief(data); setMatches(data.matches?.matches || []); setOutreach(data.outreach || null);
      setListings(listingResponse.ok ? await listingResponse.json() : []);
      setProspects(prospectResponse.ok ? await prospectResponse.json() : []);
      const contactData = contactResponse.ok ? await contactResponse.json() : { contacts: [] };
      setContacts(contactData.contacts || []);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load this investor brief."); }
    finally { setLoading(false); }
  }, [briefId]);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!prospectId && prospects.length) setProspectId(String(prospects[0].id));
    if (!listingId && matches.length) setListingId(String(matches[0].listing_id));
    else if (!listingId && listings.length) setListingId(String(listings[0].id));
  }, [prospects, listings, matches, prospectId, listingId]);

  const availableChannels = contacts.filter((contact) => contact.prospect_id === Number(prospectId));
  useEffect(() => { if (availableChannels.length && !availableChannels.some((item) => item.channel === channel)) setChannel(availableChannels[0].channel); }, [availableChannels, channel]);
  const chosenConsent = availableChannels.find((contact) => contact.channel === channel);

  async function runMatch() {
    if (!brief) return; setMatching(true); setError(""); setNotice("");
    try { const response = await fetch("/api/match", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ criteria: brief.criteria, briefId }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Matching failed"); setMatches(data.matches || []); setNotice(`${data.matches?.length || 0} matching opportunities found.`); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Matching failed"); }
    finally { setMatching(false); }
  }

  async function draftOutreach() {
    if (!brief || !prospectId || !listingId || !channel) return; setDrafting(true); setError(""); setNotice("");
    try { const response = await fetch("/api/outreach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ briefId, prospectId: Number(prospectId), listingId: Number(listingId), channel }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not draft outreach"); setOutreach(data.outreach); setNotice(data.outreach.status === "pending_approval" ? "Draft saved in the approval queue. Nothing was sent." : "Draft saved but blocked because this channel has no recorded opt-in."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not draft outreach"); }
    finally { setDrafting(false); }
  }

  if (loading) return <main className="brief-page"><div className="empty-state"><LoaderCircle className="spin" size={20} /> Loading saved investor brief…</div></main>;
  if (!brief) return <main className="brief-page"><div role="alert" className="action-feedback feedback-error">{error || "This saved brief could not be found."}</div><Link href="/chat" className="button-secondary">Start a new buyer brief</Link></main>;

  const criteria = brief.criteria ?? {};
  const formatValue = (key: string, value: unknown) => key.startsWith("budget_aed_") ? `AED ${Number(value).toLocaleString()}` : key === "target_yield_pct" ? `${value}%` : key === "capital_readiness" ? String(value).replace(/_/g, " ") : key === "asset_class" || key === "buyer_type" ? String(value).replace(/_/g, " ") : String(value);

  return <main className="brief-page">
    <div className="page-intro"><div><span className="eyebrow">INVESTOR BRIEF · SAVED RECORD #{brief.id}</span><h1>Buyer profile & opportunities</h1><p>Review the qualified requirements, matching inventory and the advisor-controlled outreach workflow.</p></div><button type="button" onClick={runMatch} disabled={matching || listings.length === 0} className="button-primary">{matching ? <><LoaderCircle className="spin" size={16} /> Matching…</> : <><Sparkles size={16} /> Refresh matches</>}</button></div>
    {(error || notice) && <div role={error ? "alert" : "status"} className={`action-feedback ${error ? "feedback-error" : "feedback-success"}`}>{error || notice}</div>}

    <section className="brief-summary-card"><div className="brief-card-label"><span className="eyebrow">BUYER SUMMARY</span><span className="language-chip">{criteria.language === "ar" ? "العربية" : "ENGLISH"}</span></div><p dir={criteria.language === "ar" ? "rtl" : "auto"}>{brief.buyer_summary}</p><div className="criteria-chips">{Object.entries(criteria).filter(([key, value]) => value != null && key !== "language").map(([key, value]) => <span key={key}><small>{fieldLabels[key] || key.replace(/_/g, " ")}</small><b>{formatValue(key, value)}</b></span>)}</div></section>

    <div className="brief-two-column">{brief.red_flags?.length ? <section className="brief-alert-card"><div><CircleAlert size={17} /><h2>Advisor checks</h2></div><ul>{brief.red_flags.map((flag, index) => <li key={index}>{flag}</li>)}</ul></section> : <section className="brief-next-step"><div><Check size={17} /><h2>Recommended next step</h2></div><p>{brief.recommended_next_step || "An advisor should confirm the brief and funding details before sharing opportunities."}</p></section>}
      {brief.red_flags?.length ? <section className="brief-next-step"><div><Check size={17} /><h2>Recommended next step</h2></div><p>{brief.recommended_next_step || "An advisor should confirm the brief and funding details before sharing opportunities."}</p></section> : <section className="brief-next-step"><div><ShieldCheck size={17} /><h2>Information handling</h2></div><p>Broker and seller contact information remains hidden from the buyer at this stage.</p></section>}</div>

    <section className="matches-section"><div className="brief-section-heading"><div><span className="eyebrow">EXISTING BUYER DEMAND</span><h2>Best matching opportunities <span>{matches.length}</span></h2></div><Link href="/match" className="export-link">Open matching desk <ArrowRight size={14} /></Link></div>
      {matches.length ? <div className="brief-match-grid">{matches.map((match: any) => { const listing = listingMap.get(match.listing_id); if (!listing) return null; return <article key={match.listing_id} className="brief-match-card"><div className="match-card-head"><div><span className="eyebrow">{listing.asset_type?.replace(/_/g, " ") || "PROPERTY"}</span><h3>{[listing.location, listing.emirate].filter(Boolean).join(" · ") || "Location not stated"}</h3></div><span className="fit-score">{match.fit_score}<small>% fit</small></span></div><div className="match-card-facts"><span>{listing.keys != null ? `${listing.keys} keys` : listing.units != null ? `${listing.units} units` : "Size not stated"}</span><span>{listing.price_aed != null ? `AED ${listing.price_aed.toLocaleString()}` : "Price not stated"}</span></div><div className="bilingual-summaries"><p>{listing.summary_en || "English summary pending."}</p><p dir="rtl">{listing.summary_ar || "الملخص العربي غير متاح بعد."}</p></div><div className="match-reasons"><div><b>Why it fits</b><p>{match.reasons?.join(" · ") || "Review the criteria with an advisor."}</p></div>{match.concerns?.length > 0 && <div className="match-concerns"><b>Needs review</b><p>{match.concerns.join(" · ")}</p></div>}</div><div className="contact-gate"><ShieldCheck size={14} /><span>Broker contact released only after advisor approval</span></div></article>; })}</div> : <div className="empty-state"><Sparkles size={20} /><b>No matches saved yet</b><p>Refresh matches to rank this buyer against the current inventory.</p></div>}
    </section>

    <section className="outreach-section"><div className="brief-section-heading"><div><span className="eyebrow">CONSENT-GATED OUTREACH</span><h2>Prepare an investor draft</h2><p>Choose a fictional organization, opportunity and channel. The system checks consent before it enters the approval queue.</p></div></div>
      <div className="outreach-config"><label>Sample organization<select value={prospectId} onChange={(event) => { setProspectId(event.target.value); setChannel(""); }}><option value="">Choose an organization</option>{prospects.map((prospect) => <option key={prospect.id} value={prospect.id}>{prospect.org_name} · {prospect.region}</option>)}</select></label><label>Opportunity<select value={listingId} onChange={(event) => setListingId(event.target.value)}><option value="">Choose a listing</option>{listings.map((listing) => <option key={listing.id} value={listing.id}>{listing.asset_type?.replace(/_/g, " ")} · {listing.location || listing.emirate || "Location not stated"}</option>)}</select></label><label>Channel<select value={channel} onChange={(event) => setChannel(event.target.value)}><option value="">Choose a channel</option>{availableChannels.map((contact) => <option key={contact.id} value={contact.channel}>{contact.channel}</option>)}</select></label></div>
      <div className={`consent-proof ${chosenConsent?.consent_status === "opted_in" ? "has-consent" : "no-consent"}`}><ShieldCheck size={16} /><div><b>{chosenConsent?.consent_status === "opted_in" ? "Opt-in recorded" : chosenConsent?.consent_status === "opted_out" ? "This organization opted out" : "No opt-in recorded"}</b><span>{chosenConsent?.consent_source || "No consent evidence for the selected channel."}{chosenConsent?.consent_date ? ` · ${chosenConsent.consent_date}` : ""}</span></div></div>
      <button type="button" onClick={draftOutreach} disabled={drafting || !prospectId || !listingId || !channel} className="button-primary">{drafting ? <><LoaderCircle className="spin" size={16} /> Drafting in English and Arabic…</> : <>Create bilingual draft <ArrowRight size={15} /></>}</button>
      {outreach && <div className="outreach-result"><div className="outreach-result-status"><span className={outreach.status === "pending_approval" ? "status-chip is-pending" : "status-chip is-blocked"}>{outreach.status === "pending_approval" ? "Pending advisor approval" : "Blocked · no consent"}</span><p>{outreach.reason}</p></div><div className="bilingual-summaries"><article><b>English · {outreach.channel}</b><p>{outreach.message_en}</p></article><article dir="rtl"><b>العربية</b><p>{outreach.message_ar}</p></article></div><div className="outreach-result-footer"><span><ShieldCheck size={14} /> Demo only · Nothing is sent</span><Link href="/approvals">Review in approval queue <ArrowRight size={14} /></Link></div></div>}
    </section>
    <details className="brief-source"><summary><Clipboard size={15} /> Review qualification transcript</summary><pre>{typeof brief.transcript === "string" ? brief.transcript : JSON.stringify(brief.transcript, null, 2)}</pre></details>
  </main>;
}
