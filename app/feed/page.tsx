"use client";

import { useState, useEffect } from "react";
import { Listing } from "@/lib/schemas";

interface RawMessage {
  id: number;
  sender: string;
  group_name: string;
  text: string;
  language: string;
  media_type?: string;
  created_at: string;
}

interface ListingRow extends Listing {
  id: number;
  source_message_id: number;
  created_at: string;
}

export default function FeedPage() {
  const [rawMessages, setRawMessages] = useState<RawMessage[]>([]);
  const [listings, setListings] = useState<ListingRow[]>([]);
  const [duplicateGroups,setDuplicateGroups]=useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "info" | "success" | "error" }>({ text: "", type: "info" });

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    const [rawRes, listRes, dupRes] = await Promise.all([
      fetch("/api/raw-messages"),
      fetch("/api/listings"),
      fetch("/api/duplicate-groups"),
    ]);
    if (rawRes.ok) setRawMessages(await rawRes.json());
    if (listRes.ok) setListings(await listRes.json());
    if (dupRes.ok) setDuplicateGroups(await dupRes.json());
  }

  async function runExtraction() {
    setExtracting(true);
    setMessage({ text: "", type: "info" });
    try {
      const res = await fetch("/api/extract", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Extraction failed");
      const analyze=await fetch("/api/analyze",{method:"POST"});
      const analysis=await analyze.json();
      setMessage({ text: `Extracted ${data.inserted} listings; ${analysis.duplicate_groups||0} duplicate groups; ${analysis.missing_fields||0} missing fields`, type: "success" });
      await fetchData();
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Extraction failed", type: "error" });
    } finally {
      setExtracting(false);
    }
  }

  async function resetData() {
    setExtracting(true);
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      if (!res.ok) throw new Error("Reset failed");
      await fetchData();
      setMessage({ text: "Demo data reset. 28 seed messages restored.", type: "success" });
    } catch (err) {
      setMessage({ text: "Reset failed", type: "error" });
    } finally {
      setExtracting(false);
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
            <span className="font-bold text-xl tracking-tight">TAMM AI Desk <span className="text-sm text-white/50">(Demo)</span></span>
          </div>
          <nav className="flex gap-6 text-sm text-white/90">
            <a href="/" className="hover:text-gold transition">Home</a>
            <a href="/feed" className="text-gold">Feed / Extraction</a>
            <a href="/chat" className="hover:text-gold transition">Buyer Chat</a>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 flex-grow">
        <div className="flex flex-col lg:flex-row gap-8">
          <div className="lg:w-1/3 flex flex-col gap-4">
            <div className="bg-white/5 border border-white/10 rounded-xl p-5 shrink-0">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-gold">📋</span>
                <h3 className="font-bold text-white">Raw Messages ({rawMessages.length})</h3>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={runExtraction}
                  disabled={extracting}
                  className="gold-btn flex-1 disabled:opacity-50"
                >
                  {extracting ? "⟳ Running..." : "Run Extraction"}
                </button>
                <button
                  onClick={resetData}
                  className="bg-white/10 text-white hover:bg-white/20 border border-white/10 px-3 py-2 rounded text-sm transition disabled:opacity-50"
                  disabled={extracting}
                >
                  Reset
                </button>
              </div>
              {message.text && (
                <div className={`mt-3 p-3 rounded text-sm ${
                  message.type === "success"
                    ? "bg-green/10 border border-green/20 text-green"
                    : message.type === "error"
                    ? "bg-red/10 border border-red/20 text-red"
                    : "bg-blue/10 border border-blue/20 text-blue"
                }`}>
                  {message.text}
                </div>
              )}
            </div>

            <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex-grow overflow-y-auto max-h-[60vh]">
              <h4 className="font-bold text-white/80 mb-3">Imported broker chat</h4>
              <div className="space-y-3">
                {rawMessages.map((msg) => (
                  <div key={msg.id} className="bg-white/5 border border-white/5 rounded p-3">
                    <div className="flex justify-between text-xs text-white/50 mb-1">
                      <span>{msg.sender}</span>
                      <span>{msg.language}</span>
                    </div>
                    <p className="text-sm text-white leading-relaxed">{msg.text}</p>
                    {msg.media_type === "voice_note" && (
                      <span className="inline-block mt-2 text-xs bg-amber-500/20 text-amber-200 px-2 py-1 rounded">Voice note, transcribed</span>
                    )}
                    {msg.media_type && (
                      <div className="mt-2">
                        {msg.media_type.startsWith("image/") ? (
                          <img src={msg.text} alt="Media" className="max-w-full rounded" />
                        ) : msg.media_type.startsWith("video/") ? (
                          <video controls className="w-full rounded">
                            <source src={msg.text} type={msg.media_type} />
                            Your browser does not support the video tag.
                          </video>
                        ) : (
                          <a href={msg.text} className="text-blue-400 hover:underline" target="_blank" rel="noopener noreferrer">
                            View media
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {rawMessages.length === 0 && (
                  <p className="text-white/50 text-sm italic">No messages. Run seed first.</p>
                )}
              </div>
            </div>
          </div>
          <div className="lg:w-2/3 flex flex-col gap-4">
            <div className="bg-white/5 border border-white/10 rounded-xl p-5 shrink-0">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-gold">📊</span>
                  <h3 className="font-bold text-white">Extracted Listings ({listings.length})</h3>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="text-left pb-2 text-white/60">Asset</th>
                      <th className="text-left pb-2 text-white/60">Location</th>
                      <th className="text-right pb-2 text-white/60">Price</th>
                      <th className="text-right pb-2 text-white/60">Keys/Units</th>
                      <th className="text-right pb-2 text-white/60">Confidence</th>
                      <th className="text-right pb-2 text-white/60">Status</th>
                      <th className="text-left pb-2 text-white/60">EN / AR summary</th>
                      <th className="text-left pb-2 text-white/60">Needs info</th>
                      <th className="text-left pb-2 text-white/60">Sources</th>
                    </tr>
                  </thead>
                  <tbody>
                    {listings.map((l) => (
                      <tr
                        key={l.id}
                        className={`border-b border-white/5 hover:bg-white/5 transition ${
                          l.confidence! < 0.6 ? "bg-red/5" : ""
                        }`}
                      >
                        <td className="py-2 text-white">
                          {l.asset_type ? (
                            <span className="capitalize">{l.asset_type.replace(/_/g, " ")}</span>
                          ) : (
                            <span className="text-white/40">null</span>
                          )}
                        </td>
                        <td className="py-2 text-white">
                          {l.emirate && l.location ? `${l.emirate}, ${l.location}` : l.emirate || l.location || <span className="text-white/40">null</span>}
                        </td>
                        <td className="py-2 text-right text-white">
                          {l.price_aed != null ? `AED ${l.price_aed.toLocaleString()}` : <span className="text-white/40">null</span>}
                        </td>
                        <td className="py-2 text-right text-white">
                          {(l.keys ?? l.units) != null ? `${l.keys ?? l.units}` : <span className="text-white/40">null</span>}
                        </td>
                        <td className="py-2 text-right">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-bold ${
                              l.confidence! >= 0.6 ? "bg-green/20 text-green" : "bg-red/20 text-red"
                            }`}
                          >
                            {(l.confidence ?? 0).toFixed(2)}
                          </span>
                        </td>
                        <td className="py-2 text-right">
                          {l.confidence! < 0.6 ? (
                            <span className="text-red text-xs">Needs review</span>
                          ) : (
                            <span className="text-green text-xs">OK</span>
                          )}
                        </td>
                        <td className="py-2 text-white max-w-[260px]">
                          <p className="text-xs">{l.summary_en || "—"}</p>
                          <p className="text-xs mt-1 text-right" dir="rtl">{l.summary_ar || "—"}</p>
                        </td>
                        <td className="py-2 text-white">
                          {l.missing_fields?.length ? (
                            <div className="flex flex-wrap gap-1">{l.missing_fields.map((field) => <span key={field} className="text-[11px] bg-amber-500/20 text-amber-200 px-2 py-1 rounded">Needs info: {field}</span>)}</div>
                          ) : <span className="text-green text-xs">Complete</span>}
                          {l.follow_up_en && <p className="text-[11px] text-white/60 mt-1">{l.follow_up_en}</p>}
                          {l.follow_up_ar && <p className="text-[11px] text-white/60 mt-1 text-right" dir="rtl">{l.follow_up_ar}</p>}
                          {(l.follow_up_en || l.follow_up_ar) && <button onClick={() => navigator.clipboard.writeText(`${l.follow_up_en||""}\n${l.follow_up_ar||""}`)} className="mt-2 text-[11px] border border-white/20 px-2 py-1 rounded">Copy follow-up</button>}
                        </td>
                        <td className="py-2 text-white">
                          {l.duplicate_group_id ? (
                            (() => { const group=duplicateGroups.find((g:any)=>g.id===l.duplicate_group_id); const sourceCount=group?.source_listing_ids?.length||2; return <div><span className="text-xs bg-gold/20 text-gold px-2 py-1 rounded">{sourceCount} posts merged</span>{group?.source_listing_ids?.length>0&&<p className="text-[10px] text-white/50 mt-1">Sources: {group.source_listing_ids.join(", ")}</p>}</div>; })()
                          ) : <span className="text-white/40 text-xs">Single source</span>}
                        </td>
                      </tr>
                    ))}
                    {listings.length === 0 && (
                      <tr>
                        <td colSpan={9} className="py-4 text-center text-white/50">
                          No listings yet. Run extraction.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex-grow">
              <h4 className="font-bold text-white/80 mb-3">Notes</h4>
              <ul className="text-sm text-white/60 space-y-2">
                <li>Rows under 0.6 confidence are highlighted "Needs review".</li>
                <li>Null values mean the field was not stated — nothing is invented.</li>
                <li>Arabic messages extract to the same schema.</li>
              </ul>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}