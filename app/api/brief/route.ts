import { NextResponse } from "next/server";
import { llmText, parseExtractedJSONObject } from "@/lib/llm";
import { insertBrief } from "@/lib/db";
import { BRIEF_RESPONSE_SCHEMA, validateBrief } from "@/lib/schemas";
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
        max_tokens: 4000,
        responseMimeType: "application/json",
        responseSchema: BRIEF_RESPONSE_SCHEMA,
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
      if (attempt === 2) return briefError(lastStage, err, 422, text);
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
      if (attempt === 2) return briefError(lastStage, err, 422, parsed);
    }
  }

  if (!result) return briefError(lastStage, new Error("Brief generation exhausted all attempts"), 500);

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

function briefError(stage: string, err: unknown, status: number, details?: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  if (process.env.NODE_ENV === "development") {
    return NextResponse.json({ error: "Brief generation failed", stage, details: details ?? message }, { status });
  }
  return NextResponse.json({ error: "Brief generation failed", stage }, { status });
}
