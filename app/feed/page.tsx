"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, ChevronDown, CircleAlert, FileText, LoaderCircle, Search, Sparkles } from "lucide-react";
import { Listing } from "@/lib/schemas";

interface RawMessage { id: number; sender: string; group_name: string; text: string; language: string; timestamp?: string; media_type?: string; media_status?: string; created_at: string }
interface ListingRow extends Listing { id: number; source_message_id: number; created_at: string }
type Filter = "all" | "needs_info" | "duplicates" | "review";

export default function FeedPage() {
  const [rawMessages, setRawMessages] = useState<RawMessage[]>([]);
  const [listings, setListings] = useState<ListingRow[]>([]);
  const [duplicateGroups, setDuplicateGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [extracting, setExtracting] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  const fetchData = useCallback(async () => {
    try {
      const [rawResponse, listingResponse, duplicateResponse] = await Promise.all([fetch("/api/raw-messages"), fetch("/api/listings"), fetch("/api/duplicate-groups")]);
      if (!rawResponse.ok || !listingResponse.ok || !duplicateResponse.ok) throw new Error("Could not load the review desk. Refresh and try again.");
      setRawMessages(await rawResponse.json()); setListings(await listingResponse.json()); setDuplicateGroups(await duplicateResponse.json());
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load the review desk."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void fetchData(); }, [fetchData]);

  async function runExtraction() {
    setExtracting(true); setError(""); setSuccess(""); setStage("Reading imported messages and extracting listing fields…");
    try {
      const response = await fetch("/api/extract", { method: "POST" });
      const result = await response.json();
      if (!response.ok) {
        const detail = result.detail ? ` ${result.detail}` : result.reasons?.length ? ` ${result.reasons.map((item: { message_id: number; reason: string }) => `Message ${item.message_id}: ${item.reason}`).join(" · ")}` : "";
        throw new Error(`${result.error || "Extraction failed"}${detail}`);
      }
      await fetchData();
      setStage("Checking likely duplicate posts and writing follow-ups…");
      const analysisResponse = await fetch("/api/analyze", { method: "POST" });
      const analysis = await analysisResponse.json();
      if (!analysisResponse.ok) throw new Error(analysis.error || "Analysis failed");
      setSuccess(`${result.extracted ?? result.inserted} extracted, ${result.needs_review ?? 0} need review. ${analysis.duplicate_groups ?? 0} duplicate groups found; ${analysis.missing_fields ?? 0} required details are missing.`);
      await fetchData();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Extraction failed"); }
    finally { setExtracting(false); setStage(""); }
  }

  const filteredListings = useMemo(() => listings.filter((listing) => {
    if (filter === "needs_info" && !listing.missing_fields?.length) return false;
    if (filter === "duplicates" && !listing.duplicate_group_id) return false;
    if (filter === "review" && (listing.confidence ?? 0) >= .6) return false;
    const source = rawMessages.find((message) => message.id === listing.source_message_id);
    const query = search.trim().toLowerCase();
    return !query || [listing.asset_type, listing.location, listing.emirate, listing.summary_en, listing.summary_ar, source?.sender].some((value) => value?.toLowerCase().includes(query));
  }), [filter, listings, rawMessages, search]);

  const flaggedCount = listings.filter((listing) => listing.missing_fields?.length).length;
  const reviewCount = listings.filter((listing) => (listing.confidence ?? 0) < .6).length;
  const duplicatesCount = new Set(listings.filter((listing) => listing.duplicate_group_id).map((listing) => listing.duplicate_group_id)).size;
  const extractionFailurePrefix = "Extraction failed:";
  const failedExtractionRows = listings.filter((listing) => listing.notes?.startsWith(extractionFailurePrefix));
  const extractedCount = listings.length - failedExtractionRows.length;
  const missingVoiceNotes = rawMessages.filter((message) => message.media_type === "voice_note" && message.media_status === "missing_audio");

  function voiceNoteRequestEnglish(sender: string) {
    return `Hi ${sender}, the chat export shows a voice note, but its audio file was not included. Could you resend the audio or share the property details in text? Thank you.`;
  }

  const voiceNoteRequestArabic = (sender: string) => `مرحباً ${sender}، يظهر في تصدير المحادثة تسجيل صوتي، لكن ملفه غير مرفق. هل يمكنك إعادة إرسال التسجيل أو كتابة تفاصيل العقار؟ شكراً لك.`;

  return <main className="feed-page">
    <div className="page-intro"><div><span className="eyebrow">STEP 02 · REVIEW DESK</span><h1>Imported opportunities</h1><p>Turn broker messages into a source-linked inventory. Missing fields stay blank until a broker confirms them.</p></div><div className="feed-actions"><Link href="/import" className="button-secondary">Import another chat</Link><button type="button" onClick={runExtraction} disabled={extracting || loading || rawMessages.length === 0} className="button-primary">{extracting ? <><LoaderCircle className="spin" size={16} /> Working…</> : <><Sparkles size={16} /> Run extraction</>}</button></div></div>

    {(error || success || stage) && <div role={error ? "alert" : "status"} className={`action-feedback ${error ? "feedback-error" : "feedback-success"}`}>{extracting && <LoaderCircle className="spin" size={16} />}{error || success || stage}{error && <button type="button" className="button-secondary" onClick={runExtraction} disabled={extracting || loading}>{extracting ? <LoaderCircle className="spin" size={14} /> : null}Retry</button>}</div>}
    {stage && <div className="stage-hint">{stage}</div>}

    <section className="feed-metrics"><article><span>Imported messages</span><strong>{loading ? "—" : rawMessages.length}</strong><small>Source chat records</small></article><article><span>Extracted listings</span><strong>{loading ? "—" : listings.length}</strong><small>Hotel · building · land</small></article><article><span>Needs information</span><strong className={flaggedCount ? "metric-amber" : ""}>{loading ? "—" : flaggedCount}</strong><small>Required details not stated</small></article><article><span>Duplicate groups</span><strong>{loading ? "—" : duplicatesCount}</strong><small>Possible repeat posts</small></article></section>

    {!loading && listings.length > 0 && <section className="extraction-review-summary"><b>{extractedCount} extracted, {reviewCount} need review</b>{failedExtractionRows.length > 0 && <div><strong>Failed message IDs and reasons</strong><ul>{failedExtractionRows.map((listing) => <li key={listing.id}><b>Message {listing.source_message_id}:</b> {listing.notes?.slice(extractionFailurePrefix.length).trim()}</li>)}</ul></div>}</section>}

    {missingVoiceNotes.length > 0 && <section className="missing-voice-followups"><div className="review-panel-heading"><div><span className="eyebrow">NEEDS FOLLOW-UP</span><h2>{missingVoiceNotes.length} voice note{missingVoiceNotes.length === 1 ? "" : "s"} missing audio</h2><p>These placeholders were excluded from listing extraction. Copy a draft request for the broker.</p></div></div><div className="missing-voice-cards">{missingVoiceNotes.map((message) => { const requestEn = voiceNoteRequestEnglish(message.sender); const requestAr = voiceNoteRequestArabic(message.sender); return <article key={message.id} className="missing-voice-card"><div className="missing-voice-card-heading"><div><b>{message.sender}</b><small>{message.timestamp || "Time not recorded"}</small></div><span className="review-chip is-missing"><CircleAlert size={12} /> Needs follow-up</span></div><p className="voice-request-en">{requestEn}</p><p className="voice-request-ar" lang="ar" dir="rtl">{requestAr}</p><button type="button" className="copy-link" onClick={() => navigator.clipboard.writeText(`${requestEn}\n${requestAr}`)}>Copy bilingual request</button></article>; })}</div></section>}

    <section className="review-panel">
      <div className="review-panel-heading"><div><span className="eyebrow">LISTING INVENTORY</span><h2>Review extracted fields</h2><p>Open a row to check its bilingual summary, source message and follow-up.</p></div><Link href="/api/export/csv" className="export-link">Export CSV <ArrowRight size={14} /></Link></div>
      <div className="review-tools"><label className="search-field"><Search size={16} /><input aria-label="Search listings" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search location, asset or broker" /></label><div className="filter-row" aria-label="Filter listings">{([ ["all", "All listings"], ["needs_info", "Needs info"], ["duplicates", "Duplicates"], ["review", "Needs review"] ] as [Filter, string][]).map(([value, label]) => <button type="button" key={value} onClick={() => setFilter(value)} className={`filter-chip ${filter === value ? "is-selected" : ""}`}>{label}{value === "all" && <span>{listings.length}</span>}</button>)}</div></div>
      {loading ? <div className="empty-state"><LoaderCircle className="spin" size={20} /> Loading imported data…</div> : listings.length === 0 ? <div className="empty-state"><FileText size={22} /><b>No listings to review yet</b><p>Import a broker chat, then run extraction to create the inventory.</p><Link href="/import" className="button-primary">Import a sample chat <ArrowRight size={15} /></Link></div> : filteredListings.length === 0 ? <div className="empty-state"><Search size={20} /><b>No listings match this view</b><p>Clear the search or choose a different filter.</p></div> : <div className="listing-table-wrap"><table className="listing-table"><thead><tr><th>Opportunity</th><th>Location</th><th>Scale</th><th>Asking price</th><th>AI confidence</th><th>Review status</th><th><span className="sr-only">Details</span></th></tr></thead><tbody>{filteredListings.map((listing) => {
        const source = rawMessages.find((message) => message.id === listing.source_message_id);
        const group = duplicateGroups.find((item) => item.id === listing.duplicate_group_id);
        const lowConfidence = (listing.confidence ?? 0) < .6;
        return <tr key={listing.id}>
          <td><b className="asset-name">{listing.asset_type?.replace(/_/g, " ") || "Unclassified"}</b><small>{source?.sender || "Imported broker"}</small></td>
          <td>{[listing.emirate, listing.location].filter(Boolean).join(", ") || <span className="missing-value">Not stated</span>}</td>
          <td>{listing.keys != null ? `${listing.keys} keys` : listing.units != null ? `${listing.units} units` : <span className="missing-value">Not stated</span>}</td>
          <td>{listing.price_aed != null ? `AED ${listing.price_aed.toLocaleString()}` : <span className="missing-value">Not stated</span>}</td>
          <td><span className={`confidence-chip ${lowConfidence ? "is-low" : ""}`}>{(listing.confidence ?? 0).toFixed(2)}</span></td>
          <td>{listing.missing_fields?.length ? <span className="review-chip is-missing"><CircleAlert size={12} /> {listing.missing_fields.length} missing</span> : lowConfidence ? <span className="review-chip is-review">Needs review</span> : <span className="review-chip is-ready"><Check size={12} /> Ready</span>}</td>
          <td><details className="listing-details"><summary aria-label={`Show details for listing ${listing.id}`}><ChevronDown size={15} /></summary><div className="listing-detail-content"><div className="detail-source"><b>Original message · {source?.sender || "Broker"}</b><p>{source?.text || "Source message unavailable."}</p></div><div className="detail-summaries"><section><b>English summary</b><p>{listing.summary_en || "Summary not generated yet."}</p></section><section dir="rtl"><b>الملخص بالعربية</b><p>{listing.summary_ar || "لم يُنشأ الملخص بعد."}</p></section></div>{listing.missing_fields?.length ? <div className="missing-detail"><b>Broker follow-up · copy only</b><div className="detail-summaries"><p>{listing.follow_up_en}</p><p dir="rtl">{listing.follow_up_ar}</p></div><button type="button" onClick={() => navigator.clipboard.writeText(`${listing.follow_up_en || ""}\n${listing.follow_up_ar || ""}`)} className="copy-link">Copy follow-up</button></div> : null}{group && <div className="duplicate-detail"><b>{group.source_listing_ids?.length || 2} posts grouped as a likely duplicate</b><p>{group.reason}</p><small>Source listing IDs: {group.source_listing_ids?.join(", ")}</small></div>}{(listing.summary_en?.startsWith("Template fallback:") || listing.summary_ar?.startsWith("صياغة احتياطية بالقالب:")) && <span className="fallback-label">Template fallback · verify with an advisor</span>}</div></details></td>
        </tr>;
      })}</tbody></table></div>}
    </section>

    <details className="source-messages-panel"><summary><span><b>Imported broker chat</b><small>{rawMessages.length} source messages · select to inspect</small></span><ChevronDown size={17} /></summary><div className="source-message-list">{rawMessages.map((message) => <article key={message.id}><div><b>{message.sender}</b><span>{message.language?.toUpperCase()} · {message.timestamp || "Imported"}</span></div><p dir={message.language === "ar" ? "rtl" : "auto"}>{message.text}</p>{message.media_type === "voice_note" && <small>{message.media_status === "missing_audio" ? "Voice note not included in export · Needs follow-up" : message.media_status === "audio_included_transcribed" ? "audio included · transcript loaded" : "Voice note · transcript unavailable"}</small>}</article>)}</div></details>
  </main>;
}
