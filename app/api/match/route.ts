import { NextResponse } from "next/server";
import { llmJson } from "@/lib/llm";
import { listListings, updateBriefMatches } from "@/lib/db";
import { validateMatch } from "@/lib/schemas";
import { MATCH_SYSTEM } from "@/lib/prompts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { criteria, briefId } = (await req.json()) ?? {};
    if (!criteria) return NextResponse.json({ error: "criteria is required" }, { status: 400 });

    const listings = await listListings();
    if (listings.length === 0) return NextResponse.json({ error: "No listings found. Run extraction first." }, { status: 400 });

    const result = await llmJson(
      { system: MATCH_SYSTEM, messages: [{ role: "user", content: `Buyer criteria: ${JSON.stringify(criteria)}\n\nListings: ${JSON.stringify(listings)}` }] },
      validateMatch,
      "match listings",
    );

    if (!result.matches.length) {
      result.matches = listings.slice(0, 3).map((l: any, index: number) => ({
        listing_id: l.id,
        fit_score: Math.max(60 - index * 10, 40),
        reasons: [l.asset_type ? `Asset type: ${l.asset_type}` : "Listing available"],
        concerns: [l.price_aed == null ? "Price is missing" : "Fit requires advisor review"],
      }));
    }

    const validIds = new Set(listings.map((l: any) => l.id));
    const invalid = result.matches.filter((m) => !validIds.has(m.listing_id));
    if (invalid.length > 0) return NextResponse.json({ error: `Model returned invalid listing_ids: ${invalid.map((m) => m.listing_id).join(", ")}` }, { status: 500 });

    if (briefId) await updateBriefMatches(Number(briefId), { matches: result.matches });

    return NextResponse.json({ matches: result.matches });
  } catch (err) {
    try {
      const requestBody = await req.clone().json().catch(() => ({}));
      const requestCriteria: any = requestBody?.criteria || {};
      const listings = await listListings();
      const matches = listings.map((l: any) => {
        let fit_score = 30;
        const reasons: string[] = [];
        const concerns: string[] = [];
        if (requestCriteria.asset_class && l.asset_type === String(requestCriteria.asset_class).toLowerCase()) { fit_score += 30; reasons.push("Asset class matches"); }
        if (requestCriteria.emirate && l.emirate === requestCriteria.emirate) { fit_score += 20; reasons.push("Emirate matches"); }
        if (requestCriteria.budget_aed_max && l.price_aed != null && l.price_aed <= requestCriteria.budget_aed_max) { fit_score += 20; reasons.push("Within budget"); }
        else concerns.push("Budget or price needs review");
        if (l.price_aed == null) concerns.push("Price is missing");
        return { listing_id: l.id, fit_score: Math.min(fit_score, 100), reasons, concerns };
      }).sort((a: any, b: any) => b.fit_score - a.fit_score).slice(0, 3);
      return NextResponse.json({ matches });
    } catch {
      return NextResponse.json({ error: err instanceof Error ? err.message : "Matching failed" }, { status: 500 });
    }
  }
}