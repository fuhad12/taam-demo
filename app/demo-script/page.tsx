export default function DemoScriptPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-white/10 bg-navy/80 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <span className="font-bold text-xl tracking-tight">TAMM AI Desk <span className="text-sm text-white/50">(Demo)</span></span>
          <a href="/" className="hover:text-gold transition">Back to Home</a>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12 flex-grow">
        <h1 className="text-2xl font-bold mb-6 text-gold">Demo Script (12 Minutes)</h1>

        <div className="bg-white/5 border border-white/10 rounded-xl p-6 mb-6">
          <h2 className="font-bold text-white mb-4">Talk Track</h2>
          <ol className="text-white/80 text-sm space-y-4 list-decimal list-inside">
            <li>
              <span className="font-bold text-gold">1. The Problem (30 sec):</span> Ali Salim's brokerage has scattered listings across WhatsApp groups, mixed quality inquiries in Arabic and English, and no system to match buyers to properties.
            </li>
            <li>
              <span className="font-bold text-gold">2. Feed & Extraction (2 min):</span> Show /feed. Load 28 sample broker messages. Run extraction. Show the clean structured table with confidence badges. Point out "Needs review" rows under 0.6. Highlight that Arabic messages extract correctly and messy rows keep nulls (nothing invented).
            </li>
            <li>
              <span className="font-bold text-gold">3. Buyer Qualification (3 min):</span> Show /chat. Chat with the agent in English. Then switch language to Arabic mid-conversation. The agent asks one question at a time. When all 5 criteria are answered, [[QUALIFIED]] appears. Click "Generate Investor Brief."
            </li>
            <li>
              <span className="font-bold text-gold">4. Brief & Matches (2 min):</span> Show /brief/[id]. Buyer summary, criteria chips, red flags, recommended next step. Run matching to see top 3 listings with fit scores. Contact shown as "Released after advisor approval."
            </li>
            <li>
              <span className="font-bold text-gold">5. Outreach Preview (1 min):</span> Click "Draft Investor Outreach." Show EN and AR drafts side by side. Send buttons disabled. Click "Approve (demo)" — toast only, nothing sent.
            </li>
            <li>
              <span className="font-bold text-gold">6. Close (30 sec):</span> Two pricing options and milestone plan.
            </li>
            <li>
              <span className="font-bold text-gold">7. Manual Import (1 min):</span> Show /import, load the mixed export, preview parsed senders and timestamps, and play back the voice-note transcripts.
            </li>
            <li>
              <span className="font-bold text-gold">8. Duplicates and Missing Data (1 min):</span> Point out merged duplicate posts, the false-positive pair, bilingual summaries, amber Needs info badges and broker follow-ups.
            </li>
            <li>
              <span className="font-bold text-gold">9. Buyers and Public Prospects (2 min):</span> Show /match in both directions, then /prospects and explain that every result uses fictional, organization-level public sources.
            </li>
            <li>
              <span className="font-bold text-gold">10. Consent and Integration (2 min):</span> Show /contacts and /approvals, demonstrate a blocked draft and approval audit entry, then explain /integration.
            </li>
            <li>
              <span className="font-bold text-gold">3. Buyer Qualification (3 min):</span> Show /chat. Chat with the agent in English. Then switch language to Arabic mid-conversation. The agent asks one question at a time. When all 5 criteria are answered, [[QUALIFIED]] appears. Click "Generate Investor Brief."
            </li>
            <li>
              <span className="font-bold text-gold">4. Brief & Matches (2 min):</span> Show /brief/[id]. Buyer summary, criteria chips, red flags, recommended next step. Run matching to see top 3 listings with fit scores. Contact shown as "Released after advisor approval."
            </li>
            <li>
              <span className="font-bold text-gold">5. Outreach Preview (1 min):</span> Click "Draft Investor Outreach." Show EN and AR drafts side by side. Send buttons disabled. Click "Approve (demo)" — toast only, nothing sent.
            </li>
            <li>
              <span className="font-bold text-gold">6. Close (30 sec):</span> Two pricing options and milestone plan.
            </li>
            <li>
              <span className="font-bold text-gold">7. Manual Import (1 min):</span> Show /import, load the mixed export, preview parsed senders and timestamps, and play back the voice-note transcripts.
            </li>
            <li>
              <span className="font-bold text-gold">8. Duplicates and Missing Data (1 min):</span> Point out merged duplicate posts, the false-positive pair, bilingual summaries, amber Needs info badges and broker follow-ups.
            </li>
            <li>
              <span className="font-bold text-gold">9. Buyers and Public Prospects (2 min):</span> Show /match in both directions, then /prospects and explain that every result uses fictional, organization-level public sources.
            </li>
            <li>
              <span className="font-bold text-gold">10. Consent and Integration (2 min):</span> Show /contacts and /approvals, demonstrate a blocked draft and approval audit entry, then explain /integration.
            </li>
          </ol>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-xl p-6 mb-6">
          <h2 className="font-bold text-white mb-4">Acceptance Quick Reference</h2>
          <ul className="text-white/80 text-sm space-y-2 list-disc list-inside">
            <li>`npm run seed` loads 28 messages.</li>
            <li>At least 24 of 28 extracted rows have an asset_type.</li>
            <li>Messy rows keep nulls — no invented values.</li>
            <li>Arabic rows extract correctly.</li>
            <li>Agent asks one question at a time, switches language when buyer does.</li>
            <li>Matches only reference real listing IDs.</li>
            <li>Arabic renders RTL in chat and outreach.</li>
            <li>Nothing is ever sent — outreach is preview only.</li>
          </ul>
        </div>
      </main>
    </div>
  );
}