import type { GeminiResponseSchema } from "@/lib/schemas";
import { LLMServiceError, LLMValidationError } from "./llm-errors.ts";
export { LLMServiceError, LLMValidationError } from "./llm-errors.ts";
import type { LLMServiceErrorKind } from "./llm-errors.ts";
export type { LLMServiceErrorKind } from "./llm-errors.ts";

const apiKey = process.env.LLM_API_KEY;
const model = process.env.LLM_MODEL || "gemini-2.5-flash";
const baseUrl = (process.env.LLM_BASE_URL || "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, "");

if (!apiKey) console.warn("[llm] LLM_API_KEY is not set. LLM calls will fail.");

export type LLMCallOptions = {
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
  temperature?: number;
  max_tokens?: number;
  responseMimeType?: string;
  responseSchema?: GeminiResponseSchema;
};

export function isLLMServiceError(error: unknown): error is LLMServiceError {
  return error instanceof LLMServiceError;
}

export function isLLMValidationError(error: unknown): error is LLMValidationError {
  return error instanceof LLMValidationError;
}

function serviceErrorForStatus(status: number, detail: string): LLMServiceError {
  const kind: LLMServiceErrorKind = status === 401 ? "unauthorized" : status === 403 ? "forbidden" : status === 429 ? "quota" : status >= 500 ? "server" : "http";
  return new LLMServiceError(`Gemini API error: ${status} ${detail}`, kind, status);
}

async function requestGemini(endpoint: string, body: unknown): Promise<Response> {
  try {
    return await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new LLMServiceError(timedOut ? "Gemini request timed out after 30 seconds." : `Gemini network request failed: ${error instanceof Error ? error.message : String(error)}`, timedOut ? "timeout" : "network");
  }
}

function requireApiKey(): string {
  if (!apiKey) throw new LLMServiceError("LLM_API_KEY is not configured. Add a Gemini API key to .env.local.", "missing_key");
  return apiKey;
}

function geminiContents(messages: LLMCallOptions["messages"]) {
  return messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));
}

async function geminiCall(opts: LLMCallOptions): Promise<string> {
  const key = requireApiKey();

  const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
  const response = await requestGemini(endpoint, {
      systemInstruction: { parts: [{ text: opts.system }] },
      contents: geminiContents(opts.messages),
      generationConfig: {
        temperature: opts.temperature ?? 0.2,
        maxOutputTokens: opts.max_tokens || 4000,
        thinkingConfig: { thinkingBudget: 128 },
        responseMimeType: opts.responseMimeType ?? (/JSON|json/.test(opts.system) ? "application/json" : undefined),
        responseSchema: opts.responseSchema,
      },
  });

  if (!response.ok) throw serviceErrorForStatus(response.status, await response.text());
  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "";
}

export function extractJSONObjectText(text: string): string {
  const withoutFences = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const first = withoutFences.indexOf("{");
  const last = withoutFences.lastIndexOf("}");
  if (first >= 0 && last > first) return withoutFences.slice(first, last + 1);
  return withoutFences;
}

export function parseExtractedJSONObject(text: string): unknown {
  const cleaned = extractJSONObjectText(text);
  if (!cleaned) throw new Error("LLM returned no JSON object");

  let candidate = cleaned
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/,\s*([}\]])/g, "$1")
    .replace(/([{}[,]\s*)([A-Za-z_][A-Za-z0-9_-]*)(\s*:)/g, '$1"$2"$3')
    .replace(/(\"(?:[^\"\\]|\\.)*\"|\b(?:true|false|null|-?\d+(?:\.\d+)?)\b)\s*\n\s*(\"[A-Za-z_][A-Za-z0-9_-]*\"\s*:)/g, "$1,$2");

  try {
    return JSON.parse(candidate);
  } catch {
    candidate = candidate.replace(/'/g, '"');
    return JSON.parse(candidate);
  }
}

export async function llmJson<T>(opts: LLMCallOptions, validateFn: (data: unknown) => T, label: string): Promise<T> {
  let lastError: unknown;
  let correction = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    let text: string;
    try {
      const messages = correction
        ? [...opts.messages, { role: "user" as const, content: `The previous JSON response failed validation: ${correction}. Return corrected JSON that follows the response schema exactly.` }]
        : opts.messages;
      text = await llmText({ ...opts, messages, responseMimeType: "application/json" });
    } catch (err) {
      if (err instanceof LLMServiceError) throw err;
      throw new LLMServiceError(`LLM request failed for ${label}: ${err instanceof Error ? err.message : String(err)}`, "network");
    }

    try {
      return validateFn(parseExtractedJSONObject(text));
    } catch (err) {
      lastError = err;
      correction = err instanceof Error ? err.message : String(err);
    }
  }
  throw new LLMValidationError(`LLM validation failed for ${label}: ${lastError instanceof Error ? lastError.message : String(lastError)}`, label);
}

export async function llmStream(opts: LLMCallOptions, onToken: (token: string) => void): Promise<string> {
  const key = requireApiKey();

  const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`;
  const response = await requestGemini(endpoint, {
      systemInstruction: { parts: [{ text: opts.system }] },
      contents: geminiContents(opts.messages),
      generationConfig: { temperature: opts.temperature ?? 0.2, maxOutputTokens: opts.max_tokens || 1000, thinkingConfig: { thinkingBudget: 128 } },
  });
  if (!response.ok) throw serviceErrorForStatus(response.status, await response.text());
  if (!response.body) throw new Error("Gemini returned no streaming response body");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let full = "";
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      try {
        const data = JSON.parse(trimmed.slice(5).trim());
        const token = data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "";
        if (token) { full += token; onToken(token); }
      } catch { }
    }
  }
  return full;
}

export async function llmText(opts: LLMCallOptions): Promise<string> {
  const key = requireApiKey();

  const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
  const response = await requestGemini(endpoint, {
      systemInstruction: { parts: [{ text: opts.system }] },
      contents: geminiContents(opts.messages),
      generationConfig: {
        temperature: opts.temperature ?? 0.2,
        maxOutputTokens: opts.max_tokens || 4000,
        thinkingConfig: { thinkingBudget: 128 },
        responseMimeType: opts.responseMimeType ?? (/JSON|json/.test(opts.system) ? "application/json" : undefined),
        responseSchema: opts.responseSchema,
      },
  });

  if (!response.ok) throw serviceErrorForStatus(response.status, await response.text());
  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "";
}
