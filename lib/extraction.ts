import { LLMServiceError, LLMValidationError } from "./llm-errors.ts";

export type ExtractionMessage = { id: number; [key: string]: unknown };
export type ExtractionRow = { source_message_id: number; [key: string]: unknown };
export type ExtractionFailure = { message_id: number; reason: string };
export type ExtractionRunResult =
  | { status: "service_error"; message_id: number; error: LLMServiceError }
  | { status: "too_many_reviews"; reviewCount: number; rowCount: number; errors: ExtractionFailure[] }
  | { status: "complete"; rows: ExtractionRow[]; errors: ExtractionFailure[] };

function shortReason(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.replace(/\s+/g, " ").slice(0, 220) || "Unknown extraction error";
}

export async function prepareExtractionRows<T extends ExtractionRow>(
  messages: ExtractionMessage[],
  extractOne: (message: ExtractionMessage) => Promise<T>,
  reviewRow: (message: ExtractionMessage, reason: string) => T,
): Promise<ExtractionRunResult> {
  const rows: T[] = [];
  const errors: ExtractionFailure[] = [];

  for (const message of messages) {
    try {
      rows.push(await extractOne(message));
    } catch (error) {
      if (error instanceof LLMServiceError) return { status: "service_error", message_id: message.id, error };
      if (!(error instanceof LLMValidationError)) {
        return {
          status: "service_error",
          message_id: message.id,
          error: new LLMServiceError(`Unexpected extraction failure: ${shortReason(error)}`, "network"),
        };
      }
      const reason = shortReason(error);
      errors.push({ message_id: message.id, reason });
      rows.push(reviewRow(message, reason));
    }
  }

  if (errors.length > rows.length / 2) return { status: "too_many_reviews", reviewCount: errors.length, rowCount: rows.length, errors };
  return { status: "complete", rows, errors };
}

export async function commitPreparedExtraction<T extends ExtractionRow>(
  prepared: ExtractionRunResult,
  clearListings: () => Promise<unknown>,
  insertListing: (row: T) => Promise<unknown>,
): Promise<boolean> {
  if (prepared.status !== "complete") return false;
  await clearListings();
  for (const row of prepared.rows as T[]) await insertListing(row);
  return true;
}
