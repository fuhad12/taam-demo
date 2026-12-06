"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowRight, Languages, LoaderCircle, MessageCircle, Plus, Send, ShieldCheck } from "lucide-react";

interface ChatMessage { role: "user" | "assistant"; content: string }

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [briefing, setBriefing] = useState(false);
  const [language, setLanguage] = useState<"en" | "ar">("en");
  const [qualified, setQualified] = useState(false);
  const [error, setError] = useState("");
  const [briefId, setBriefId] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  function startNewBuyer() {
    setMessages([]); setInput(""); setStreaming(false); setQualified(false); setError(""); setBriefId(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!input.trim() || streaming || briefing) return;
    const userMessage: ChatMessage = { role: "user", content: input.trim() };
    const conversation = [...messages, userMessage];
    setMessages([...conversation, { role: "assistant", content: "" }]);
    setInput(""); setStreaming(true); setError(""); setQualified(false); setBriefId(null);
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: conversation, language }) });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "The assistant could not reply. Please try again.");
      }
      if (!response.body) throw new Error("The assistant returned an empty response.");
      const reader = response.body.getReader(); const decoder = new TextDecoder(); let reply = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        reply += decoder.decode(value, { stream: true });
        if (reply.includes("[[CHAT_ERROR]]")) throw new Error(reply.slice(reply.indexOf("[[CHAT_ERROR]]") + "[[CHAT_ERROR]]".length).trim() || "The assistant could not reply.");
        const isQualified = reply.includes("[[QUALIFIED]]");
        const visibleReply = reply.replace("[[QUALIFIED]]", "").trim();
        setMessages((current) => current.map((message, index) => index === current.length - 1 ? { role: "assistant", content: visibleReply } : message));
        if (isQualified) setQualified(true);
      }
      if (!reply.trim()) throw new Error("The assistant returned an empty response. Try again.");
      if (reply.includes("[[QUALIFIED]]")) setQualified(true);
    } catch (reason) {
      setMessages((current) => current[current.length - 1]?.content ? current : current.slice(0, -1));
      setError(reason instanceof Error ? reason.message : "The assistant could not reply.");
    } finally { setStreaming(false); }
  }

  async function generateBrief() {
    if (!qualified || briefing) return;
    setBriefing(true); setError("");
    try {
      const response = await fetch("/api/brief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ transcript: messages, language }) });
      const data = await response.json();
      if (!response.ok) {
        const stage = data.stage ? ` · ${data.stage}` : "";
        const details = data.details ? `: ${typeof data.details === "string" ? data.details : JSON.stringify(data.details)}` : "";
        throw new Error(`${data.error || "Brief generation failed"}${stage}${details}`);
      }
      setBriefId(data.id);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Brief generation failed."); }
    finally { setBriefing(false); }
  }

  return <main className="chat-page" dir={language === "ar" ? "rtl" : "ltr"} lang={language}>
    <div className="page-intro"><div><span className="eyebrow">STEP 03 · BUYER QUALIFICATION</span><h1>Build a buyer brief</h1><p>Qualify a fictional investor in English or Arabic. The advisor brief is saved only after the conversation is complete.</p></div><button type="button" onClick={startNewBuyer} className="button-secondary"><Plus size={16} /> New buyer</button></div>
    <div className="chat-layout">
      <aside className="chat-guide"><div className="language-control"><span><Languages size={16} /> Reply language</span><div><button type="button" aria-pressed={language === "en"} onClick={() => setLanguage("en")} className={language === "en" ? "is-selected" : ""}>English</button><button type="button" aria-pressed={language === "ar"} onClick={() => setLanguage("ar")} className={language === "ar" ? "is-selected" : ""}>العربية</button></div></div><span className="eyebrow">WHAT WE’LL CONFIRM</span><ol className="qualification-steps">{(language === "ar" ? ["فئة الأصل والإمارة المفضلة", "الميزانية والجاهزية المالية", "العائد المستهدف أو الحد الأدنى للغرف", "المشتري المباشر أم ممثل عنه", "الجدول الزمني للاستحواذ"] : ["Asset class and preferred emirate", "Budget and capital readiness", "Target yield or minimum key count", "Principal buyer or representative", "Acquisition timeline"]).map((step, index) => <li key={step}><span>{String(index + 1).padStart(2, "0")}</span>{step}</li>)}</ol><div className="privacy-note"><ShieldCheck size={15} /><span>{language === "ar" ? "لن تتم مشاركة أي بيانات اتصال خاصة بالبائعين." : "Seller and broker contacts are never shown to buyers."}</span></div></aside>

      <section className="chat-card" aria-label="Buyer qualification chat">
        <div className="chat-card-head"><div><span className="chat-status-dot" /><span>{language === "ar" ? "جلسة تأهيل جديدة" : "New qualification session"}</span></div><span className="chat-session-tag">{messages.length ? `${Math.ceil(messages.length / 2)} replies` : "Ready"}</span></div>
        <div className="chat-transcript" aria-live="polite">
          {messages.length === 0 && <div className="chat-empty"><span><MessageCircle size={22} /></span><h2>{language === "ar" ? "ابدأ محادثة جديدة" : "Start a new conversation"}</h2><p>{language === "ar" ? "أجب بإيجاز أو أخبرنا عن تفاصيل استثمارك." : "Answer naturally. Share what you know; the advisor can follow up on anything missing."}</p><div className="suggested-prompt">{language === "ar" ? "مثال: أبحث عن فندق في دبي بميزانية ١٠٠ مليون درهم" : "Try: I’m looking for a hotel in Dubai"}</div></div>}
          {messages.map((message, index) => message.content ? <div key={index} className={`chat-message-row ${message.role === "user" ? "from-user" : "from-assistant"}`}><span className="message-role">{message.role === "user" ? language === "ar" ? "المستثمر" : "INVESTOR" : "TAMM AI"}</span><div className={message.role === "user" ? "chat-bubble-user" : "chat-bubble-bot"}>{message.content}</div></div> : streaming && index === messages.length - 1 ? <div key={index} className="chat-thinking"><LoaderCircle className="spin" size={15} />{language === "ar" ? "يكتب المساعد…" : "The assistant is replying…"}</div> : null)}
          <div ref={messagesEndRef} />
        </div>
        {error && <div className="action-feedback feedback-error" role="alert">{error}</div>}
        {qualified && !briefId && <div className="qualified-banner"><div><b>{language === "ar" ? "اكتمل التأهيل" : "Buyer qualification complete"}</b><span>{language === "ar" ? "أنشئ موجز المستثمر للمراجعة." : "Generate the investor brief and review the matching opportunities."}</span></div><button type="button" onClick={generateBrief} disabled={briefing} className="button-primary">{briefing ? <><LoaderCircle className="spin" size={16} /> Preparing…</> : <>{language === "ar" ? "إنشاء موجز" : "Generate brief"}<ArrowRight size={15} /></>}</button></div>}
        {briefId && <div className="qualified-banner"><div><b>{language === "ar" ? "الموجز جاهز" : "Brief ready to review"}</b><span>{language === "ar" ? "تم حفظ الموجز ويمكن مراجعته الآن." : "The brief has been saved with the conversation."}</span></div><a href={`/brief/${briefId}`} className="button-primary">{language === "ar" ? "عرض الموجز" : "Open investor brief"}<ArrowRight size={15} /></a></div>}
        <form onSubmit={handleSubmit} className="chat-composer"><textarea value={input} onChange={(event) => setInput(event.target.value)} disabled={streaming || briefing} dir={language === "ar" ? "rtl" : "ltr"} placeholder={language === "ar" ? "اكتب رد المستثمر هنا…" : "Type the investor’s reply…"} aria-label={language === "ar" ? "رد المستثمر" : "Investor reply"} rows={2} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} /><button type="submit" className="button-primary" disabled={!input.trim() || streaming || briefing} aria-label={language === "ar" ? "إرسال الرد" : "Send reply"}>{streaming ? <LoaderCircle className="spin" size={17} /> : <Send size={16} />}<span>{language === "ar" ? "إرسال" : "Send"}</span></button><small>Enter to send · Shift + Enter for a new line</small></form>
      </section>
    </div>
  </main>;
}
