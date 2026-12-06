import { NextResponse } from "next/server";
import { llmJson } from "@/lib/llm";
import { listListings, updateBriefMatches } from "@/lib/db";
import { validateMatch, MATCH_RESPONSE_SCHEMA } from "@/lib/schemas";
import { MATCH_SYSTEM } from "@/lib/prompts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { criteria, briefId } = (await req.json()) ?? {};
    if (!criteria) return NextResponse.json({ error: "criteria is required" }, { status: 400 });

    const listings = await listListings();
    if (listings.length === 0) return NextResponse.json({ error: "No listings found. Run extraction first." }, { status: 400 });

    const result = await llmJson(
      { system: MATCH_SYSTEM, messages: [{ role: "user", content: `Buyer criteria: ${JSON.stringify(criteria)}\n\nListings: ${JSON.stringify(listings)}` }], max_tokens: 4000, responseSchema: MATCH_RESPONSE_SCHEMA },
      validateMatch,
      "match listings",
    );

    const validIds = new Set(listings.map((l: any) => l.id));
    const invalid = result.matches.filter((m) => !validIds.has(m.listing_id));
    if (invalid.length > 0) return NextResponse.json({ error: `Model returned invalid listing_ids: ${invalid.map((m) => m.listing_id).join(", ")}` }, { status: 500 });

    if (briefId) await updateBriefMatches(Number(briefId), { matches: result.matches });

    return NextResponse.json({ matches: result.matches });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Matching failed" }, { status: 502 });
  }
}
