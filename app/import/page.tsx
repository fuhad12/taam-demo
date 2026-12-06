"use client";

import { useState } from "react";

type ParsedMessage = { id:number; timestamp:string; sender:string; text:string; language:string; media_type?:string; media_id?:string };

export default function ImportPage() {
  const [messages,setMessages]=useState<ParsedMessage[]>([]);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");

  async function upload(file: File) {
    setLoading(true); setError("");
    try {
      const form = new FormData(); form.append("file",file);
      const res=await fetch("/api/import",{method:"POST",body:form});
      const data=await res.json(); if(!res.ok) throw new Error(data.error||"Import failed");
      setMessages(data.messages);
    } catch(err){setError(err instanceof Error?err.message:"Import failed");} finally{setLoading(false);}
  }

  async function loadSample(name:string) {
    setLoading(true); setError("");
    try {
      const res=await fetch(`/api/import/sample?name=${encodeURIComponent(name)}`);
      const data=await res.json();
      if(!res.ok||!data.ok) throw new Error(data.error||"Import failed");
      setMessages(data.messages);
    } catch(err){setError(err instanceof Error?err.message:"Import failed");}
    finally{setLoading(false);}
  }

  return <div className="min-h-screen flex flex-col"><header className="border-b border-white/10 px-6 py-4 flex justify-between"><b>TAMM AI Desk (Demo)</b><nav className="flex gap-4 text-sm"><a href="/feed">Feed</a><a href="/match">Match</a><a href="/prospects">Prospects</a></nav></header>
    <main className="max-w-6xl mx-auto px-6 py-8 w-full"><h1 className="text-3xl font-bold mb-2">Import broker WhatsApp chat</h1><p className="text-white/60 mb-6">Manually exported chat only — no live WhatsApp connection.</p>
      <div className="flex gap-3 mb-6"><label className="gold-btn cursor-pointer">Upload .txt<input type="file" accept=".txt,.zip,text/plain" className="hidden" onChange={(e)=>e.target.files?.[0]&&upload(e.target.files[0])}/></label><button onClick={()=>loadSample("tamm-mixed-export.txt")} className="bg-white/10 px-4 py-2 rounded">Load 40-line sample</button><button onClick={()=>loadSample("tamm-small-export.txt")} className="bg-white/10 px-4 py-2 rounded">Load small sample</button></div>
      {error&&<div className="bg-red-500/10 border border-red-500/20 p-3 rounded mb-4 text-red-200">{error}</div>}{loading&&<p>Parsing export…</p>}
      {messages.length>0&&<><div className="flex justify-between mb-3"><h2 className="font-bold">Parsed messages ({messages.length})</h2><a href="/feed" className="gold-btn">Run extraction</a></div><div className="grid md:grid-cols-2 gap-3">{messages.map(m=><article key={m.id} className="bg-white/5 border border-white/10 rounded p-4"><div className="text-xs text-white/50 flex justify-between"><span>{m.sender}</span><span>{m.timestamp}</span></div><p className="mt-2 text-sm whitespace-pre-line">{m.text}</p>{m.media_type&&<div className="mt-2"><span className="inline-block text-xs bg-amber-500/20 text-amber-200 px-2 py-1 rounded">Voice note, transcribed</span>{m.media_id&&<p className="text-xs text-white/60 mt-2">Stub transcript: {m.media_id.endsWith("01")?"Arabic: 82-key Deira hotel, AED 78M, yield not confirmed.":m.media_id.endsWith("02")?"Arabic: JVC whole building, 72 units, AED 52M.":"English: Meydan G+20 plot, 18,000 sqft, price pending."}</p>}</div>}</article>)}</div></>}</main></div>;
}
