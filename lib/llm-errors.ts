export type LLMServiceErrorKind = "missing_key" | "unauthorized" | "forbidden" | "quota" | "server" | "network" | "timeout" | "http";

export class LLMServiceError extends Error {
  readonly kind: LLMServiceErrorKind;
  readonly status?: number;

  constructor(message: string, kind: LLMServiceErrorKind, status?: number) {
    super(message);
    this.name = "LLMServiceError";
    this.kind = kind;
    this.status = status;
  }
}

export class LLMValidationError extends Error {
  readonly label: string;

  constructor(message: string, label: string) {
    super(message);
    this.name = "LLMValidationError";
    this.label = label;
  }
}
