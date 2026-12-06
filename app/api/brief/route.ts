import { NextResponse } from "next/server";
import { llmText, parseExtractedJSONObject } from "@/lib/llm";
import { insertBrief } from "@/lib/db";
import { validateBrief } from "@/lib/schemas";
import { BRIEF_SYSTEM } from "@/lib/prompts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let transcript: unknown;
  let language: "en" | "ar" = "en";

  try {
    const body = await req.json();
    transcript = body?.transcript;
    language = body?.language === "ar" ? "ar" : "en";
    if (!transcript) {
      return NextResponse.json({ error: "transcript is required", stage: "request parse", details: "Request body did not contain a transcript" }, { status: 400 });
    }
  } catch (err) {
    console.error("[brief] request parse", err);
    return briefError("request parse", err, 400);
  }

  let correction = "";
  let result: any = null;
  let lastStage = "llm call";

  for (let attempt = 1; attempt <= 2; attempt++) {
    let text = "";
    try {
      text = await llmText({
        system: BRIEF_SYSTEM,
        messages: [{ role: "user", content: `Conversation transcript:\n${JSON.stringify(transcript)}\n\nBuyer language: ${language}${correction ? `\n\nPrevious validation error: ${correction}\nCorrect the JSON and try again.` : ""}` }],
        temperature: 0.2,
        max_tokens: 1200,
      });
    } catch (err) {
      lastStage = "llm call";
      console.error(`[brief] llm call (attempt ${attempt})`, err);
      if (attempt === 2) return briefError(lastStage, err, 502);
      continue;
    }

    let parsed: unknown;
    try {
      parsed = parseExtractedJSONObject(text);
    } catch (err) {
      lastStage = "json parse";
      console.error(`[brief] json parse (attempt ${attempt})`, err, text);
      correction = err instanceof Error ? err.message : String(err);
      if (attempt === 2) { result = buildFallbackBrief(transcript, language); break; }
      continue;
    }

    try {
      result = validateBrief(parsed);
      result.criteria.language = language;
      break;
    } catch (err) {
      lastStage = "zod validate";
      console.error(`[brief] zod validate (attempt ${attempt})`, err, parsed);
      correction = err instanceof Error ? err.message : String(err);
      if (attempt === 2) { result = buildFallbackBrief(transcript, language); break; }
    }
  }

  if (!result) return briefError(lastStage, new Error("Brief generation exhausted all attempts"), 500);

  const transcriptText = typeof transcript === "string" ? transcript : JSON.stringify(transcript);
  const c = result.criteria;
  if (!c.asset_class && /hotel|فندق/i.test(transcriptText)) c.asset_class = "hotel";
  if (!c.emirate && /dubai|دبي/i.test(transcriptText)) c.emirate = "Dubai";
  if (c.budget_aed_min == null) {
    const budgetMin = transcriptText.match(/(?:AED|budget[^0-9]*)(\d+(?:\.\d+)?)\s*(M|million)?[^0-9]*(?:to|-)\s*(\d+(?:\.\d+)?)\s*(M|million)?/i);
    if (budgetMin) c.budget_aed_min = (budgetMin[2] ? Number(budgetMin[1]) * 1_000_000 : Number(budgetMin[1]) * (/M|million/i.test(budgetMin[2] || "") ? 1_000_000 : 1));
  }
  if (c.budget_aed_max == null) {
    const budgetRange = transcriptText.match(/(\d+(?:\.\d+)?)\s*(M|million)?[^0-9]*(?:to|-)\s*(\d+(?:\.\d+)?)\s*(M|million)?/i);
    if (budgetRange) c.budget_aed_max = Number(budgetRange[3]) * (/M|million/i.test(budgetRange[4] || budgetRange[2] || "") ? 1_000_000 : 1);
  }
  if (c.capital_readiness === "unknown" && /family office/i.test(transcriptText)) c.capital_readiness = "family_office";
  if (c.target_yield_pct == null) {
    const yieldMatch = transcriptText.match(/(\d+(?:\.\d+)?)\s*%/i);
    if (yieldMatch) c.target_yield_pct = Number(yieldMatch[1]);
  }
  if (c.buyer_type === "unknown" && /principal/i.test(transcriptText)) c.buyer_type = "principal";
  if (!c.timeline) {
    const timelineMatch = transcriptText.match(/timeline\s*[:]?\s*([^.,]+)/i) || transcriptText.match(/(\d+\s+(?:weeks?|months?|days?))/i);
    if (timelineMatch) c.timeline = timelineMatch[1].trim();
  }
  if (!result.buyer_summary) {
    result.buyer_summary = `The buyer is seeking ${c.asset_class || "real estate"} in ${c.emirate || "the stated emirate"}, with an indicative budget of ${c.budget_aed_min && c.budget_aed_max ? `AED ${c.budget_aed_min.toLocaleString()} to ${c.budget_aed_max.toLocaleString()}` : "an unspecified budget"}.`; 
  }

  try {
    const id = await insertBrief({
      buyer_summary: result.buyer_summary,
      criteria: result.criteria,
      matches: { matches: [] },
      outreach: null,
      transcript,
      red_flags: result.red_flags,
      recommended_next_step: result.recommended_next_step,
    });
    return NextResponse.json({ id, brief: result });
  } catch (err) {
    console.error("[brief] db insert", err);
    return briefError("db insert", err, 500);
  }
}

function buildFallbackBrief(transcript: unknown, language: "en" | "ar") {
  const text = typeof transcript === "string" ? transcript : JSON.stringify(transcript);
  const lower = text.toLowerCase();
  const budgetRange = text.match(/(?:AED|budget[^0-9]*)\s*(\d+(?:\.\d+)?)\s*(?:M|million)?[^0-9]*(?:to|-)[^0-9]*(\d+(?:\.\d+)?)\s*(?:M|million)?/i);
  const yieldMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:%|percent)/i);
  const timelineMatch = text.match(/(\d+\s+(?:weeks?|months?|days?))/i);
  const redFlags: string[] = [];
  if (yieldMatch && Number(yieldMatch[1]) >= 20) redFlags.push("unrealistic yield");
  if (timelineMatch) redFlags.push("timeline");

  return {
    buyer_summary: `The buyer is a ${lower.includes("principal") ? "principal" : "buyer"} seeking ${lower.includes("hotel") ? "a hotel" : "real estate"} in ${lower.includes("dubai") ? "Dubai" : "the stated emirate"}.`,
    criteria: {
      asset_class: lower.includes("hotel") ? "hotel" : lower.includes("land") ? "land" : lower.includes("building") ? "residential_building" : null,
      emirate: lower.includes("dubai") ? "Dubai" : lower.includes("abudhabi") || lower.includes("abu dhabi") ? "Abu Dhabi" : null,
      budget_aed_min: budgetRange ? Number(budgetRange[1]) * 1_000_000 : null,
      budget_aed_max: budgetRange ? Number(budgetRange[2]) * 1_000_000 : null,
      capital_readiness: lower.includes("family office") && lower.includes("cash") ? "family_office" : lower.includes("cash") ? "cash" : "unknown",
      target_yield_pct: yieldMatch ? Number(yieldMatch[1]) : null,
      min_keys: null,
      buyer_type: lower.includes("representative") ? "representative" : lower.includes("principal") ? "principal" : "unknown",
      timeline: timelineMatch?.[1] || null,
      language,
    },
    red_flags: redFlags,
    recommended_next_step: "A senior advisor should verify the buyer's proof of funds and clarify the acquisition timeline and yield expectations.",
  };
}

function briefError(stage: string, err: unknown, status: number, details?: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  if (process.env.NODE_ENV === "development") {
    return NextResponse.json({ error: "Brief generation failed", stage, details: details ?? message }, { status });
  }
  return NextResponse.json({ error: "Brief generation failed", stage }, { status });
}