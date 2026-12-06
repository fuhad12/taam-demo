import { NextResponse } from "next/server";
import { listRawMessages, insertListing, clearListings, countListings } from "@/lib/db";
import { llmJson } from "@/lib/llm";
import { validateListing } from "@/lib/schemas";
import { EXTRACTION_SYSTEM } from "@/lib/prompts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    await req.json().catch(() => ({}));

    const messages = await listRawMessages();
    if (messages.length === 0) {
      return NextResponse.json({ error: "No raw messages found. Run npm run seed first." }, { status: 400 });
    }

    const extracted = [];

    for (const msg of messages) {
      const result = await llmJson(
        { system: EXTRACTION_SYSTEM, messages: [{ role: "user", content: msg.text }], max_tokens: 4000 },
        validateListing,
        `extract message ${msg.id}`,
      );
      extracted.push({ source_message_id: msg.id, ...result });
    }

    await clearListings();
    for (const listing of extracted) await insertListing(listing);

    return NextResponse.json({
      processed: messages.length,
      inserted: extracted.length,
      total: await countListings(),
      errors: [],
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Extraction failed" }, { status: 500 });
  }
}
