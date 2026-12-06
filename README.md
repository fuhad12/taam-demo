# TAMM Real Estate AI Demo

A Dubai brokerage AI system that turns messy broker WhatsApp listings into searchable data, qualifies buyers in Arabic and English, matches buyers to listings, and drafts personalized investor outreach.

**This is a 10-minute sales demo with fake data.** No real people, phones, brands, or listings. No WhatsApp scraping. Nothing is ever sent.

## Stack

- Next.js (App Router) + TypeScript + Tailwind
- SQLite via `sql.js` (data layer behind `lib/db.ts`, persisted to `data/tamm_demo.db`)
- Google Gemini REST API for LLM calls (`lib/llm.ts`)
- zod for strict JSON validation
- Streaming chat via route handler

## Quick Start

```bash
npm install
npm run seed
npm run dev
```

Then open `http://localhost:3000`.

### Voice note ZIP sample

On **Import**, choose **Voice note ZIP sample** or upload a WhatsApp ZIP export containing `_chat.txt`. The sample lists matching `PTT-*.opus` and `.m4a` attachments, uses the pre-written demo transcripts in `data/transcripts`, and leaves one placeholder without audio. The sample audio files are silent fixtures used only to demonstrate attachment matching; they are not decoded into speech. Missing audio is held out of listing extraction and shown on **Imported opportunities** with English and Arabic broker follow-up drafts.

## Environment

Copy `.env.local` from `.env.example` and set `LLM_API_KEY` to a Gemini API key. `LLM_MODEL` defaults to `gemini-2.5-flash`. The demo database is saved to `data/tamm_demo.db`.

## Project Structure

```
app/
  page.tsx                 # Landing / demo home
  feed/page.tsx            # Raw messages -> extracted listings
  chat/page.tsx            # Buyer qualification chat (streaming)
  brief/[id]/page.tsx      # Investor brief + matches + outreach preview
  api/extract/route.ts     # POST: extract listings from raw messages
  api/chat/route.ts        # POST: streaming qualification agent
  api/match/route.ts       # POST: criteria -> top 3 listings
  api/brief/route.ts       # POST: conversation -> brief
  api/outreach/route.ts    # POST: brief -> outreach draft EN + AR
  api/raw-messages/route.ts
  api/listings/route.ts
  api/briefs/route.ts
  demo-script/page.tsx     # Demo talk track
lib/
  db.ts                    # SQLite data layer
  llm.ts                   # Anthropic wrapper + JSON validation
  schemas.ts               # zod schemas
  prompts.ts               # LLM system prompts
data/
  raw_messages.json        # 28 seed messages
  tamm_demo.db             # SQLite database (created on first run)
scripts/
  seed.ts                  # Loads raw_messages.json into DB
```

## Phases

1. **Scaffold and data** — `npm run seed` loads 28 messages; app starts.
2. **Extraction (/feed)** — Raw messages -> structured listings table with confidence badges.
3. **Qualification chat (/chat)** — Streaming EN/AR chat, one question at a time, `[[QUALIFIED]]` token.
4. **Match and brief (/brief/[id])** — Buyer summary, criteria chips, red flags, top-3 matches, contact "released after advisor approval."
5. **Outreach preview** — EN + AR drafts side by side, disabled Send, approve-to-toast.
6. **Polish** — Navy/gold theme, loading states, error toasts, reset button, demo script page.

## Hard Rules

- All data is invented. No real people, phones, brands, or listings.
- No WhatsApp scraping. Messages are pasted or loaded from seed data.
- Outreach is preview only: nothing is ever sent.
- Every LLM call that returns data returns strict JSON, validated with zod. On invalid JSON, retry once, then show a clear error.
- Never invent missing listing fields. Use null.
- Arabic UI text and replies render right-to-left.
- `npm install && npm run dev` must work.

## LLM setup

Google Gemini:

```dotenv
LLM_API_KEY=your_gemini_api_key
LLM_MODEL=gemini-2.5-flash
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta
```

Create a key in Google AI Studio, then restart `npm run dev`. Do not commit `.env.local`.
