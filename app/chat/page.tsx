"use client";

import { useState, useEffect, useRef } from "react";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [language, setLanguage] = useState<"en" | "ar">("en");
  const [qualified, setQualified] = useState(false);
  const [dir, setDir] = useState("ltr");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    setDir(language === "ar" ? "rtl" : "ltr");
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = language === "ar" ? "ar" : "en";
  }, [language]);

  function startNewBuyer() {
    setMessages([]);
    setInput("");
    setStreaming(false);
    setQualified(false);
    setLanguage("en");
    document.documentElement.dir = "ltr";
    document.documentElement.lang = "en";
  }
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || streaming) return;

    const userMsg: ChatMessage = { role: "user", content: input };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, userMsg],
          language,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const stage = body.stage ? ` [${body.stage}]` : "";
        const details = body.details ? `\n${typeof body.details === "string" ? body.details : JSON.stringify(body.details)}` : "";
        throw new Error(`${body.error || "Brief generation failed"}${stage}${details}`);
      }
      const data = await res.json();
      window.location.href = `/brief/${data.id}`;
    } catch (err) {
      setStreaming(false);
      alert("Chat error: " + (err instanceof Error ? err.message : "Unknown error"));
    }
  }

  async function generateBrief() {
    try {
      const res = await fetch("/api/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: messages, language }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const stage = body.stage ? ` [${body.stage}]` : "";
        const details = body.details ? `\n${typeof body.details === "string" ? body.details : JSON.stringify(body.details)}` : "";
        throw new Error(`${body.error || "Brief generation failed"}${stage}${details}`);
      }
      const data = await res.json();
      window.location.href = `/brief/${data.id}`;
    } catch (err) {
      alert("Failed to generate brief: " + (err instanceof Error ? err.message : "Unknown error"));
    }
  }

  return (
    <div className="min-h-screen flex flex-col" dir={dir} lang={language}>
      <header className="border-b border-white/10 bg-navy/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gold rounded flex items-center justify-center">
              <span className="text-navy font-bold text-xs">T</span>
            </div>
            <span className="font-bold text-xl tracking-tight">TAMM AI Desk <span className="text-sm text-white/50">(Demo)</span></span>
          </div>
          <nav className="flex gap-6 text-sm text-white/90">
            <a href="/" className="hover:text-gold transition">Home</a>
            <a href="/feed" className="hover:text-gold transition">Feed / Extraction</a>
            <a href="/chat" className="text-gold">Buyer Chat</a>
          </nav>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-8 flex-grow">
        <div className="flex justify-between items-end mb-6">
          <div className="flex items-center gap-3">
            <span className="text-white/70 text-sm">Language:</span>
            <button
              onClick={() => setLanguage("en")}
              className={`px-3 py-1 rounded text-sm font-medium transition ${
                language === "en" ? "bg-gold text-navy" : "bg-white/10 text-white border border-white/10"
              }`}
            >
              EN
            </button>
            <button
              onClick={() => setLanguage("ar")}
              className={`px-3 py-1 rounded text-sm font-medium transition ${
                language === "ar" ? "bg-gold text-navy" : "bg-white/10 text-white border border-white/10"
              }`}
            >
              AR
            </button>
          </div>
          <button
            onClick={startNewBuyer}
            className="bg-white/10 text-white hover:bg-white/20 border border-white/10 px-4 py-2 rounded text-sm transition flex items-center gap-2"
          >
            🔄 New Buyer
          </button>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-xl p-6 flex-grow mb-6 overflow-y-auto max-h-[60vh]">
          <div className="space-y-6">
            {messages.length === 0 && (
              <div className="text-center text-white/60 py-10">
                <span className="text-gold">💬</span>
                <p>Start the conversation in English or Arabic.</p>
              </div>
            )}
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`px-4 py-2 rounded-lg max-w-[85%] inline-block ${
                    msg.role === "user"
                      ? "chat-bubble-user"
                      : "chat-bubble-bot"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {streaming && (
              <div className="flex justify-start">
                <div className="chat-bubble-bot animate-pulse">
                  <span className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-white rounded-full animate-bounce"></span>
                    <span className="w-1.5 h-1.5 bg-white rounded-full animate-bounce" style={{ animationDelay: "0.1s" }}></span>
                    <span className="w-1.5 h-1.5 bg-white rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></span>
                  </span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="border-t border-white/10 pt-6">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={streaming}
            dir={language === "ar" ? "rtl" : "ltr"}
            placeholder={language === "ar" ? "اكتب رسالتك هنا..." : "Type your message..."}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-gold transition disabled:opacity-50"
            style={{ textAlign: language === "ar" ? "right" : "left" }}
          />
          <div className="flex justify-end mt-3">
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              className="px-5 py-2 text-sm font-bold transition disabled:opacity-50 gold-btn"
            >
              {streaming ? "⟳ Sending" : language === "ar" ? "إرسال" : "Send"}
            </button>
          </div>
        </form>

        {qualified && !streaming && (
          <div className="mt-6 flex gap-3">
            <button
              onClick={generateBrief}
              className="gold-btn flex-1"
            >
              Generate Investor Brief
            </button>
            <button
              onClick={startNewBuyer}
              className="bg-white/10 text-white hover:bg-white/20 border border-white/10 px-4 py-2 rounded text-sm transition"
            >
              Start New Buyer
            </button>
          </div>
        )}
      </main>
    </div>
  );
}