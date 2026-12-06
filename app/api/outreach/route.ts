import { NextResponse } from "next/server";
import { llmJson } from "@/lib/llm";
import { addAudit, insertOutreachDraft, listContacts, listListings, listProspects, updateBriefOutreach } from "@/lib/db";
import { PROSPECT_OUTREACH_RESPONSE_SCHEMA, validateProspectOutreach } from "@/lib/schemas";
import { PROSPECT_OUTREACH_SYSTEM } from "@/lib/prompts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { briefId, prospectId, listingId, channel } = await req.json();
    if (!prospectId || !channel) return NextResponse.json({ error: "Choose a prospect and an approved outreach channel." }, { status: 400 });
    const prospects = await listProspects();
    const prospect = prospects.find((item: any) => item.id === Number(prospectId));
    if (!prospect) return NextResponse.json({ error: "Prospect not found." }, { status: 404 });
    const contacts = await listContacts();
    const consent = contacts.find((item: any) => item.prospect_id === prospect.id && item.channel === channel);
    const listings = await listListings();
    const listing = listings.find((item: any) => item.id === Number(listingId));
    if (!listing) return NextResponse.json({ error: "Choose an existing listing before drafting outreach." }, { status: 400 });

    const outreach = await llmJson(
      { system: PROSPECT_OUTREACH_SYSTEM, messages: [{ role: "user", content: JSON.stringify({ prospect, listing: { asset_type: listing.asset_type, location: listing.location, emirate: listing.emirate, summary_en: listing.summary_en, summary_ar: listing.summary_ar } }) }], max_tokens: 4000, responseSchema: PROSPECT_OUTREACH_RESPONSE_SCHEMA },
      validateProspectOutreach,
      "prospect outreach",
    );
    const status = consent?.consent_status === "opted_in" ? "pending_approval" : "blocked_no_consent";
    const reason = status === "pending_approval" ? "Opted-in consent is recorded for this channel." : consent?.consent_status === "opted_out" ? "This organization opted out of outreach on this channel." : "No opted-in consent is recorded for this channel.";
    const draftId = await insertOutreachDraft({ prospect_id: prospect.id, listing_id: listing.id, channel, ...outreach, status, reason });
    const savedOutreach = { ...outreach, prospect_id: prospect.id, prospect_name: prospect.org_name, listing_id: listing.id, channel, status, reason, consent_source: consent?.consent_source || null, consent_date: consent?.consent_date || null, draft_id: draftId };
    if (briefId) await updateBriefOutreach(Number(briefId), savedOutreach);
    await addAudit("demo_advisor", "create", "outreach_draft", draftId, { prospect_id: prospect.id, listing_id: listing.id, channel, status });
    return NextResponse.json({ outreach: savedOutreach });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Outreach generation failed" }, { status: 502 });
  }
}
