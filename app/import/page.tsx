"use client";

import Link from "next/link";
import { ChangeEvent, useState } from "react";
import { ArrowRight, Check, FileArchive, FileText, LoaderCircle, Upload } from "lucide-react";

type ParsedMessage = { id: number; timestamp: string; sender: string; text: string; language: string; media_type?: string };

export default function ImportPage() {
  const [messages, setMessages] = useState<ParsedMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [fileName, setFileName] = useState("");

  async function upload(file: File) {
    setLoading(true); setError(""); setNotice(""); setFileName(file.name);
    try {
      const form = new FormData(); form.append("file", file);
      const response = await fetch("/api/import", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Import failed");
      setMessages(data.messages);
      setNotice(`${data.count} messages imported and ready to review.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Import failed"); }
    finally { setLoading(false); }
  }

  async function loadSample(name: string) {
    setLoading(true); setError(""); setNotice(""); setFileName(name);
    try {
      const response = await fetch(`/api/import/sample?name=${encodeURIComponent(name)}`);
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Sample import failed");
      setMessages(data.messages);
      setNotice(`${data.count} sample messages imported and ready to review.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Sample import failed"); }
    finally { setLoading(false); }
  }

  async function runExtraction() {
    setExtracting(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/extract", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Listing extraction failed");
      const analysisResponse = await fetch("/api/analyze", { method: "POST" });
      const analysis = await analysisResponse.json();
      if (!analysisResponse.ok) throw new Error(analysis.error || "Listing analysis failed");
      setNotice(`Ready for review: ${data.inserted} listings, ${analysis.duplicate_groups ?? 0} duplicate groups and ${analysis.missing_fields ?? 0} missing details.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Extraction failed"); }
    finally { setExtracting(false); }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void upload(file);
    event.target.value = "";
  }

  const arabicCount = messages.filter((message) => message.language === "ar" || message.language === "mixed").length;
  const voiceCount = messages.filter((message) => message.media_type === "voice_note").length;

  return <main className="import-page">
    <div className="page-intro"><div><span className="eyebrow">STEP 01 · BROKER INTAKE</span><h1>Import a broker chat</h1><p>Start with a manually exported WhatsApp conversation. This demo uses sample data and has no live WhatsApp connection.</p></div><div className="page-intro-badge"><FileArchive size={17} /> TXT or ZIP export</div></div>

    <section className="import-workspace">
      <div className="import-source-panel">
        <div className="panel-heading"><span className="panel-icon"><Upload size={18} /></span><div><h2>Choose a chat export</h2><p>TXT exports and ZIP files that contain a TXT export are supported.</p></div></div>
        <label className={`upload-zone ${loading ? "is-loading" : ""}`}>
          {loading ? <LoaderCircle className="spin" size={24} /> : <Upload size={23} />}
          <strong>{loading ? "Reading the chat…" : "Select a WhatsApp export"}</strong>
          <span>Choose a .txt or .zip file from your device</span>
          <input type="file" accept=".txt,.zip,text/plain,application/zip" disabled={loading || extracting} onChange={onFileChange} />
        </label>
        <div className="sample-divider"><span>OR START WITH A FICTIONAL SAMPLE</span></div>
        <div className="sample-options">
          <button type="button" onClick={() => loadSample("tamm-mixed-export.txt")} disabled={loading || extracting} className="sample-option"><FileText size={18} /><span><b>Mixed-language chat</b><small>About 40 lines · Arabic, English and voice notes</small></span><ArrowRight size={16} /></button>
          <button type="button" onClick={() => loadSample("tamm-small-export.txt")} disabled={loading || extracting} className="sample-option"><FileText size={18} /><span><b>Short sample</b><small>Quick preview · Includes a transcribed voice note</small></span><ArrowRight size={16} /></button>
        </div>
        <div className="privacy-note"><Check size={15} /><span>Manual import only. No messages are sent or collected from WhatsApp.</span></div>
      </div>

      <aside className="import-side-panel"><span className="eyebrow">WHAT HAPPENS NEXT</span><h2>From chat text to a clean opportunity list.</h2><ol><li><span>1</span><div><b>Parse the export</b><small>Separate messages, senders and timestamps.</small></div></li><li><span>2</span><div><b>Review the source</b><small>Check voice transcripts and original wording.</small></div></li><li><span>3</span><div><b>Extract and flag</b><small>Structure listings, find duplicates and surface missing details.</small></div></li></ol><div className="scope-note"><b>Demo scope</b><p>Off-market hotels, whole buildings and land. All listed people and properties are fictional.</p></div></aside>
    </section>

    {error && <div role="alert" className="action-feedback feedback-error">{error}</div>}
    {notice && <div role="status" className="action-feedback feedback-success"><Check size={16} />{notice}</div>}

    {messages.length > 0 && <section className="parsed-section">
      <div className="parsed-heading"><div><span className="eyebrow">SOURCE PREVIEW</span><h2>{fileName || "Imported chat"}</h2><p>Review the parsed messages before extracting listing details.</p></div><div className="parsed-actions"><button type="button" onClick={runExtraction} disabled={extracting || loading} className="button-primary">{extracting ? <><LoaderCircle className="spin" size={16} /> Extracting listings…</> : <>Extract listings <ArrowRight size={16} /></>}</button>{notice.startsWith("Ready for review") && <Link href="/feed" className="button-secondary">Open review desk</Link>}</div></div>
      <div className="message-stat-row"><span><b>{messages.length}</b> messages</span><span><b>{arabicCount}</b> Arabic or mixed</span>{voiceCount > 0 && <span><b>{voiceCount}</b> transcribed voice notes</span>}</div>
      <div className="parsed-list">{messages.map((message) => <article key={message.id} className="parsed-message"><div className="parsed-message-meta"><span className="sender-avatar">{message.sender.slice(0, 1).toUpperCase()}</span><b>{message.sender}</b><time>{message.timestamp}</time>{message.language && <span className="language-chip">{message.language.toUpperCase()}</span>}</div><p dir={message.language === "ar" ? "rtl" : "auto"}>{message.text}</p>{message.media_type === "voice_note" && <span className="voice-note-chip">Voice note, transcribed</span>}</article>)}</div>
    </section>}
  </main>;
}
