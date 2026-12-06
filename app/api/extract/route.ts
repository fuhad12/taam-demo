import { NextResponse } from "next/server";
import { listRawMessages, insertListing, clearListings, countListings } from "@/lib/db";
import { llmJson } from "@/lib/llm";
import { validateListing } from "@/lib/schemas";
import { LISTING_RESPONSE_SCHEMA } from "@/lib/schemas";
import { EXTRACTION_SYSTEM } from "@/lib/prompts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    await req.json().catch(() => ({}));

    const messages = await listRawMessages();
    if (messages.length === 0) {
      return NextResponse.json({ error: "No raw messages found. Run npm run seed first." }, { status: 400 });
    }

    const extractableMessages = messages.filter((msg: any) => msg.media_type !== "voice_note" || msg.media_status === "audio_included_transcribed");
    const skippedVoiceNotes = messages.filter((msg: any) => msg.media_type === "voice_note" && msg.media_status !== "audio_included_transcribed").length;
    if (extractableMessages.length === 0) {
      return NextResponse.json({ processed: messages.length, inserted: 0, extracted: 0, needs_review: 0, total: await countListings(), skipped_voice_notes: skippedVoiceNotes, errors: [] });
    }

    const readyRows = [];
    const errors: { message_id: number; reason: string }[] = [];

    for (const msg of extractableMessages) {
      try {
        const result = await llmJson(
          { system: EXTRACTION_SYSTEM, messages: [{ role: "user", content: msg.text }], max_tokens: 4000, responseSchema: LISTING_RESPONSE_SCHEMA },
          validateListing,
          `extract message ${msg.id}`,
        );
        readyRows.push({ source_message_id: msg.id, ...result });
      } catch (err) {
        const fullReason = err instanceof Error ? err.message : String(err);
        const reason = fullReason.replace(/\s+/g, " ").slice(0, 220) || "Unknown extraction error";
        errors.push({ message_id: msg.id, reason });
        readyRows.push({
          source_message_id: msg.id,
          asset_type: null,
          emirate: null,
          location: null,
          keys: null,
          units: null,
          yield_pct: null,
          price_aed: null,
          contact: null,
          notes: `Extraction failed: ${reason}`,
          confidence: 0,
          summary_en: "Extraction failed. An advisor should review the source message.",
          summary_ar: "تعذر استخراج تفاصيل العرض. يرجى مراجعة رسالة المصدر.",
          missing_fields: [],
          follow_up_en: null,
          follow_up_ar: null,
          duplicate_group_id: null,
        });
      }
    }

    // Keep the prior inventory until every source message has a success or review row ready.
    await clearListings();
    for (const listing of readyRows) await insertListing(listing);

    return NextResponse.json({
      processed: messages.length,
      inserted: readyRows.length,
      extracted: readyRows.length - errors.length,
      needs_review: errors.length,
      total: await countListings(),
      skipped_voice_notes: skippedVoiceNotes,
      errors,
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Extraction failed" }, { status: 500 });
  }
}
