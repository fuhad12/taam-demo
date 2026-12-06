import assert from "node:assert/strict";
import type { GeminiResponseSchema } from "../lib/schemas.ts";

process.env.LLM_API_KEY = "unit-test-key";
const { LLMServiceError, llmJson } = await import("../lib/llm.ts");
const responseSchema: GeminiResponseSchema = { type: "OBJECT", properties: { value: { type: "INTEGER" } }, required: ["value"] };
const originalFetch = globalThis.fetch;
const requests: any[] = [];

try {
  globalThis.fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body));
    requests.push(body);
    const text = requests.length === 1 ? '{"value":"wrong"}' : '{"value":42}';
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
  };

  const result = await llmJson(
    { system: "Return JSON.", messages: [{ role: "user", content: "test" }], responseSchema },
    (data) => {
      if (!data || typeof data !== "object" || typeof (data as any).value !== "number") throw new Error("value must be a number");
      return data as { value: number };
    },
    "unit test",
  );
  assert.deepEqual(result, { value: 42 });
  assert.equal(requests.length, 2);
  assert.equal(requests[0].generationConfig.responseMimeType, "application/json");
  assert.deepEqual(requests[0].generationConfig.responseSchema, responseSchema);
  assert.match(requests[1].contents.at(-1).parts[0].text, /value must be a number/);

  let failedCalls = 0;
  globalThis.fetch = async () => {
    failedCalls++;
    return new Response(JSON.stringify({ error: { message: "quota exceeded" } }), { status: 429, statusText: "Too Many Requests" });
  };
  await assert.rejects(
    () => llmJson({ system: "Return JSON.", messages: [{ role: "user", content: "test" }], responseSchema }, (data) => data, "provider failure"),
    (error: unknown) => error instanceof LLMServiceError && error.kind === "quota" && error.status === 429,
  );
  assert.equal(failedCalls, 1, "provider errors are not retried as validation errors");
  console.log("JSON schema and validation retry cases passed");
} finally {
  globalThis.fetch = originalFetch;
}
