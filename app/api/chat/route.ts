import { NextResponse } from "next/server";
import { llmStream } from "@/lib/llm";
import { QUALIFY_SYSTEM } from "@/lib/prompts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { messages, language = "en" } = (await req.json()) ?? {};
    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: "messages array is required" }, { status: 400 });
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          await llmStream(
            {
              system: `${QUALIFY_SYSTEM}\nBuyer-selected language: ${language}. Switch reply language if the buyer switches.`,
              messages,
              temperature: 0.3,
            },
            (token) => controller.enqueue(encoder.encode(token))
          );
          controller.close();
        } catch (err) {
          controller.enqueue(encoder.encode(`\n[Chat provider error: ${err instanceof Error ? err.message : "Chat provider failed"}]`));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" },
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Chat failed" }, { status: 500 });
  }
}