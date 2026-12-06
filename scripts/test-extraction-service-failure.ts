import assert from "node:assert/strict";

process.env.LLM_API_KEY = "unit-test-key";
const [{ llmJson, LLMServiceError, LLMValidationError }, { commitPreparedExtraction, prepareExtractionRows }] = await Promise.all([
  import("../lib/llm.ts"),
  import("../lib/extraction.ts"),
]);
const originalFetch = globalThis.fetch;
const existingListings: any[] = [{ id: 77, source_message_id: 700, notes: "existing demo listing" }];
const before = structuredClone(existingListings);
let clearCalls = 0;
let insertCalls = 0;
let requests = 0;

try {
  globalThis.fetch = async () => {
    requests++;
    return new Response(JSON.stringify({ error: { message: "quota exceeded" } }), { status: 429, statusText: "Too Many Requests" });
  };

  const prepared = await prepareExtractionRows(
    [{ id: 42, text: "Listing source" }],
    async (message) => llmJson(
      { system: "Return JSON.", messages: [{ role: "user", content: String(message.text) }] },
      (data) => data as { source_message_id: number },
      `extract message ${message.id}`,
    ),
    (message) => ({ source_message_id: message.id }),
  );

  assert.equal(prepared.status, "service_error");
  if (prepared.status !== "service_error") throw new Error("Expected the API 429 to stop extraction");
  assert(prepared.error instanceof LLMServiceError);
  assert.equal(prepared.error.kind, "quota");
  assert.equal(prepared.message_id, 42);
  assert.match(prepared.error.message, /429/);
  assert.equal(requests, 1, "service errors must not be retried as validation errors");

  const committed = await commitPreparedExtraction(prepared, async () => {
    clearCalls++;
    existingListings.length = 0;
  }, async (row) => {
    insertCalls++;
    existingListings.push(row);
  });

  assert.equal(committed, false);
  assert.equal(clearCalls, 0);
  assert.equal(insertCalls, 0);
  assert.deepEqual(existingListings, before, "existing listings remain untouched after a 429");

  const reviewHeavy = await prepareExtractionRows(
    [{ id: 11 }, { id: 12 }, { id: 13 }],
    async () => { throw new LLMValidationError("invalid JSON after retry", "test"); },
    (message, reason) => ({ source_message_id: message.id, notes: reason }),
  );
  assert.equal(reviewHeavy.status, "too_many_reviews");
  assert.equal(await commitPreparedExtraction(reviewHeavy, async () => { clearCalls++; }, async () => { insertCalls++; }), false);
  assert.equal(clearCalls, 0, "review safety net must not clear existing listings");
  assert.equal(insertCalls, 0, "review safety net must not insert partial rows");
  assert.deepEqual(existingListings, before);
  console.log("429 extraction preservation case passed");
} finally {
  globalThis.fetch = originalFetch;
}
