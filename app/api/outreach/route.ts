import { NextResponse } from "next/server";
import { llmJson } from "@/lib/llm";
import { updateBriefOutreach } from "@/lib/db";
import { validateOutreach } from "@/lib/schemas";
import { OUTREACH_SYSTEM } from "@/lib/prompts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { briefId, targetProfile, criteria } = (await req.json()) ?? {};
    if (!targetProfile) return NextResponse.json({ error: "targetProfile is required" }, { status: 400 });

    const result = await llmJson(
      { system: OUTREACH_SYSTEM, messages: [{ role: "user", content: `Target profile: ${targetProfile}\nBuyer criteria: ${JSON.stringify(criteria ?? {})}` }] },
      validateOutreach,
      "outreach",
    );
    if (briefId) await updateBriefOutreach(briefId, result);
    return NextResponse.json({ outreach: result });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Outreach generation failed" }, { status: 500 });
  }
}