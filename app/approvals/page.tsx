"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, CircleAlert, Clock3, LoaderCircle, Pencil, ShieldCheck, X } from "lucide-react";

type QueueFilter = "all" | "pending_approval" | "blocked_no_consent" | "completed";

export default function ApprovalsPage() {
  const [drafts, setDrafts] = useState<any[]>([]); const [prospects, setProspects] = useState<any[]>([]); const [contacts, setContacts] = useState<any[]>([]); const [audit, setAudit] = useState<any[]>([]);
  const [loading, setLoading] = useState(true); const [busyId, setBusyId] = useState<number | null>(null); const [error, setError] = useState(""); const [notice, setNotice] = useState(""); const [filter, setFilter] = useState<QueueFilter>("all");
  const [editingId, setEditingId] = useState<number | null>(null); const [editEn, setEditEn] = useState(""); const [editAr, setEditAr] = useState("");

  const load = useCallback(async () => {
    try { const response = await fetch("/api/approvals"); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not load the approval queue."); setDrafts(data.drafts || []); setProspects(data.prospects || []); setContacts(data.contacts || []); setAudit(data.audit || []); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load the approval queue."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const counts = { pending_approval: drafts.filter((draft) => draft.status === "pending_approval").length, blocked_no_consent: drafts.filter((draft) => draft.status === "blocked_no_consent").length, completed: drafts.filter((draft) => ["approved", "rejected"].includes(draft.status)).length };
  const visibleDrafts = useMemo(() => drafts.filter((draft) => filter === "all" || (filter === "completed" ? ["approved", "rejected"].includes(draft.status) : draft.status === filter)), [drafts, filter]);
  const getConsent = (draft: any) => contacts.find((contact) => contact.prospect_id === draft.prospect_id && contact.channel === draft.channel);
  const getName = (id: number) => prospects.find((prospect) => prospect.id === id)?.org_name || `Sample organization ${id}`;

  async function action(id: number, kind: string, message_en?: string, message_ar?: string) {
    setBusyId(id); setError(""); setNotice("");
    try { const response = await fetch("/api/approvals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action: kind, message_en, message_ar }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Action failed."); setDrafts(data.drafts || drafts); setEditingId(null); setNotice(kind === "approve" ? "Approved and recorded in the audit log. Nothing was sent." : kind === "reject" ? "Draft rejected and recorded in the audit log." : "Draft updated and recorded in the audit log."); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Action failed."); }
    finally { setBusyId(null); }
  }

  function beginEdit(draft: any) { setEditingId(draft.id); setEditEn(draft.message_en); setEditAr(draft.message_ar); }

  return <main className="approvals-page">
    <div className="approval-safety-banner"><span><ShieldCheck size={18} /></span><div><b>Demo: nothing is sent</b><p>Approval records the advisor’s decision only. This queue has no email, LinkedIn or WhatsApp send function.</p></div><span className="safety-banner-tag">ADVISOR CONTROL</span></div>
    <div className="page-intro"><div><span className="eyebrow">OUTREACH GOVERNANCE</span><h1>Advisor approval queue</h1><p>Check the consent evidence beside each bilingual draft. A draft without channel-specific opt-in is blocked before it can be approved.</p></div><Link href="/contacts" className="button-secondary">Open consent registry <ArrowRight size={15} /></Link></div>
    {(error || notice) && <div role={error ? "alert" : "status"} className={`action-feedback ${error ? "feedback-error" : "feedback-success"}`}>{error || notice}</div>}
    <section className="queue-metrics"><article><span>Needs approval</span><b>{loading ? "—" : counts.pending_approval}</b></article><article><span>Blocked by consent</span><b className="queue-blocked-count">{loading ? "—" : counts.blocked_no_consent}</b></article><article><span>Completed actions</span><b>{loading ? "—" : counts.completed}</b></article><article><span>Audit entries</span><b>{loading ? "—" : audit.length}</b></article></section>
    <div className="queue-toolbar"><div><span className="eyebrow">DRAFTS</span><h2>Review queue</h2></div><div className="filter-row">{([ ["all", "All drafts"], ["pending_approval", "Needs approval"], ["blocked_no_consent", "Blocked"], ["completed", "Completed"] ] as [QueueFilter, string][]).map(([value, label]) => <button type="button" key={value} className={`filter-chip ${filter === value ? "is-selected" : ""}`} onClick={() => setFilter(value)}>{label}</button>)}</div></div>
    {loading ? <div className="empty-state"><LoaderCircle className="spin" size={20} /> Loading consent and draft records…</div> : visibleDrafts.length === 0 ? <div className="empty-state"><Check size={21} /><b>No drafts in this view</b><p>Choose a different filter, or create a bilingual draft from an investor brief.</p><Link href="/chat" className="button-secondary">Start a buyer brief <ArrowRight size={15} /></Link></div> : <div className="approval-list">{visibleDrafts.map((draft) => {
      const consent = getConsent(draft); const blocked = draft.status === "blocked_no_consent"; const editing = editingId === draft.id; const busy = busyId === draft.id;
      return <article key={draft.id} className={`approval-card ${blocked ? "is-blocked" : ""}`}>
        <div className="approval-card-head"><div><span className="eyebrow">{draft.channel?.toUpperCase() || "OUTREACH"} · {draft.listing_id ? `LISTING #${draft.listing_id}` : "SAMPLE DRAFT"}</span><h3>{getName(draft.prospect_id)}</h3></div><span className={`approval-status status-${draft.status}`}>{blocked ? <CircleAlert size={13} /> : draft.status === "pending_approval" ? <Clock3 size={13} /> : <Check size={13} />}{draft.status.replace(/_/g, " ")}</span></div>
        <div className={`consent-proof ${consent?.consent_status === "opted_in" ? "has-consent" : "no-consent"}`}><ShieldCheck size={15} /><div><b>{consent?.consent_status === "opted_in" ? "Opt-in recorded for this channel" : consent?.consent_status === "opted_out" ? "Contact opted out" : "No consent recorded"}</b><span>{consent?.consent_source || "No evidence is recorded for this organization and channel."}{consent?.consent_date ? ` · ${consent.consent_date}` : ""}</span></div></div>
        {blocked && <div className="blocked-reason"><CircleAlert size={15} /><span>{draft.reason || "This draft cannot be approved until channel consent is documented."}</span></div>}
        <div className="approval-copy-grid">{editing ? <><label>English draft<textarea rows={5} value={editEn} onChange={(event) => setEditEn(event.target.value)} /></label><label dir="rtl">النص العربي<textarea rows={5} dir="rtl" value={editAr} onChange={(event) => setEditAr(event.target.value)} /></label></> : <><div><b>English</b><p>{draft.message_en}</p></div><div dir="rtl"><b>العربية</b><p>{draft.message_ar}</p></div></>}</div>
        {draft.reason?.includes("Sample template") && <span className="fallback-label">Sample template · not an AI-generated draft</span>}
        <div className="approval-card-actions">{editing ? <><button type="button" className="button-primary" onClick={() => action(draft.id, "edit", editEn, editAr)} disabled={busy || !editEn.trim() || !editAr.trim()}>{busy ? "Saving…" : <><Check size={14} /> Save edits</>}</button><button type="button" className="button-secondary" onClick={() => setEditingId(null)} disabled={busy}><X size={14} /> Cancel</button></> : <><button type="button" className="button-primary" onClick={() => action(draft.id, "approve")} disabled={busy || blocked || draft.status === "approved" || draft.status === "rejected"}>{busy ? <LoaderCircle className="spin" size={15} /> : <Check size={14} />} Approve · nothing sent</button><button type="button" className="button-secondary" onClick={() => beginEdit(draft)} disabled={busy || ["approved", "rejected"].includes(draft.status)}><Pencil size={14} /> Edit draft</button><button type="button" className="reject-button" onClick={() => action(draft.id, "reject")} disabled={busy || ["approved", "rejected"].includes(draft.status)}>Reject</button></>}</div>
      </article>;
    })}</div>}
    <section className="audit-section"><div className="brief-section-heading"><div><span className="eyebrow">ACCOUNTABILITY</span><h2>Advisor action log <span>{audit.length}</span></h2></div></div>{audit.length ? <div className="audit-list">{audit.map((entry) => <article key={entry.id}><span className="audit-icon"><Check size={13} /></span><div><b>{entry.action.replace(/_/g, " ")} · {entry.entity?.replace(/_/g, " ")}</b><small>{entry.actor} · record #{entry.entity_id}</small></div><time>{new Date(entry.created_at).toLocaleString()}</time></article>)}</div> : <div className="empty-state">Advisor actions will appear here as they are recorded.</div>}</section>
  </main>;
}
