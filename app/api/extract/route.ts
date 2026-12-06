import { NextResponse } from "next/server";
import { listRawMessages, insertListing, clearListings, countListings } from "@/lib/db";
import { llmJson } from "@/lib/llm";
import { LISTING_RESPONSE_SCHEMA, validateListing } from "@/lib/schemas";
import { EXTRACTION_SYSTEM } from "@/lib/prompts";
import { commitPreparedExtraction, prepareExtractionRows } from "@/lib/extraction";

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

    const prepared = await prepareExtractionRows(
      extractableMessages,
      async (msg: any) => {
        const result = await llmJson(
          { system: EXTRACTION_SYSTEM, messages: [{ role: "user", content: msg.text }], max_tokens: 4000, responseSchema: LISTING_RESPONSE_SCHEMA },
          validateListing,
          `extract message ${msg.id}`,
        );
        return { source_message_id: msg.id, ...result };
      },
      (msg: any, reason: string) => ({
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
      }),
    );

    if (prepared.status === "service_error") {
      const kind = prepared.error.kind;
      const category = kind === "quota" ? "quota" : kind === "missing_key" || kind === "unauthorized" || kind === "forbidden" ? "key or permission" : kind === "timeout" ? "timeout" : kind === "network" ? "network" : "AI service";
      return NextResponse.json({
        error: `AI service unavailable (${category}). Existing listings were kept.`,
        message_id: prepared.message_id,
        detail: prepared.error.message,
      }, { status: 502 });
    }

    if (prepared.status === "too_many_reviews") {
      const reasons = prepared.errors.slice(0, 3);
      return NextResponse.json({
        error: `Extraction stopped: ${prepared.reviewCount} of ${prepared.rowCount} rows need review, which is more than half. Existing listings were kept.`,
        needs_review: prepared.reviewCount,
        total_rows: prepared.rowCount,
        reasons,
      }, { status: 502 });
    }

    // Keep the prior inventory until every source message is prepared and the review rate is safe.
    await commitPreparedExtraction(prepared, clearListings, insertListing);

    return NextResponse.json({
      processed: messages.length,
      inserted: prepared.rows.length,
      extracted: prepared.rows.length - prepared.errors.length,
      needs_review: prepared.errors.length,
      total: await countListings(),
      skipped_voice_notes: skippedVoiceNotes,
      errors: prepared.errors,
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Extraction failed" }, { status: 500 });
  }
}
