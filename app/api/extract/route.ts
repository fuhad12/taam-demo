import { NextResponse } from "next/server";
import { listRawMessages, insertListing, clearListings, countListings } from "@/lib/db";
import { llmJson } from "@/lib/llm";
import { validateListing } from "@/lib/schemas";
import { EXTRACTION_SYSTEM } from "@/lib/prompts";

export const runtime = "nodejs";

const LOCATIONS = ["Downtown","Deira","Marina","JBR","Al Barsha","JVC","Business Bay","Al Furjan","Satwa","Dubai South","Dubai Marina","Al Quoz","Palm Jumeirah","Meydan","Abu Dhabi","Reem Island","Saadiyat","Yas Island"];

function extractFallback(text: string) {
  const lower = text.toLowerCase();
  let asset_type: "hotel" | "residential_building" | "commercial_building" | "land" | null = null;
  if (/hotel|فندق|resort/i.test(text)) asset_type = "hotel";
  else if (/commercial|تجاري|office|مكتب/i.test(text)) asset_type = "commercial_building";
  else if (/building|مبنى|tower|برج|units?|شقق/i.test(text)) asset_type = "residential_building";
  else if (/land|plot|أرض/i.test(text)) asset_type = "land";

  const location = LOCATIONS.find((name) => lower.includes(name.toLowerCase()) || text.includes(name)) ?? null;
  let emirate: string | null = /abu dhabi|أبو ظبي/i.test(text) ? "Abu Dhabi" : (location || /dubai|دبي/i.test(text) ? "Dubai" : null);

  const keysMatch = text.match(/(?:([0-9][0-9,]*)\s*(?:keys?|غرفة|غرف))/i);
  const unitsMatch = text.match(/(?:([0-9][0-9,]*)\s*(?:units?|شقة|محل))/i);
  const keys = keysMatch ? Number(keysMatch[1].replace(/,/g, "")) : null;
  const units = unitsMatch ? Number(unitsMatch[1].replace(/,/g, "")) : null;

  const yieldMatch = text.match(/([0-9]+(?:\.[0-9]+)?)[%]|([0-9]+(?:\.[0-9]+)?)\s*(?:yield)/i);
  const yield_pct = yieldMatch ? Number(yieldMatch[1] || yieldMatch[2]) : null;

  let price_aed: number | null = null;
  const millionMatch = text.match(/(?:AED|درهم|د\.إ)?\s*([0-9]+(?:\.[0-9]+)?)\s*(?:M|million|مليون)/i);
  if (millionMatch) price_aed = Math.round(Number(millionMatch[1]) * 1_000_000);
  else {
    const aedMatch = text.match(/(?:AED|درهم)\s*([0-9][0-9,]*)/i);
    if (aedMatch) price_aed = Number(aedMatch[1].replace(/,/g,""));
  }

  const contactMatch = text.match(/\+971\s*[0-9][0-9\s-]{8,}/);
  const contact = contactMatch ? contactMatch[0].replace(/\s+/g, " ").trim() : null;
  const incomplete = /TBA|TBD|unknown|price on request|no price|DM me|غير معروف|السعر/i.test(text);
  const confidence = incomplete ? 0.45 : (asset_type && (location || emirate) && (price_aed != null || keys != null || units != null) ? 0.82 : 0.55);

  return { asset_type, emirate, location, keys, units, yield_pct, price_aed, contact, notes: text, confidence };
}

export async function POST(req: Request) {
  try {
    await req.json().catch(() => ({}));
    await clearListings();

    const messages = await listRawMessages();
    if (messages.length === 0) {
      return NextResponse.json({ error: "No raw messages found. Run npm run seed first." }, { status: 400 });
    }

    let inserted = 0;
    const fallbackUsed: number[] = [];

    for (let i = 0; i < messages.length; i += 5) {
      const batch = messages.slice(i, i + 5);
      for (const msg of batch) {
        try {
          const result = await llmJson(
            { system: EXTRACTION_SYSTEM, messages: [{ role: "user", content: msg.text }] },
            validateListing,
            `extract message ${msg.id}`,
          );
          await insertListing({ source_message_id: msg.id, ...result });
          inserted++;
        } catch {
          const result = extractFallback(msg.text);
          await insertListing({ source_message_id: msg.id, ...result });
          inserted++;
          fallbackUsed.push(msg.id);
        }
      }
    }

    return NextResponse.json({
      processed: messages.length,
      inserted,
      total: await countListings(),
      errors: [],
      fallbackUsed,
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Extraction failed" }, { status: 500 });
  }
}