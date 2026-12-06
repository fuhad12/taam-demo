import { z } from "zod";

const RawListingSchema = z.object({
  asset_type: z.enum(["hotel", "residential_building", "commercial_building", "land"]).nullable().default(null),
  emirate: z.string().nullable().default(null),
  location: z.string().nullable().default(null),
  keys: z.number().int().nullable().default(null),
  units: z.number().int().nullable().default(null),
  yield_pct: z.number().nullable().default(null),
  price_aed: z.number().nullable().default(null),
  contact: z.string().nullable().default(null),
  notes: z.string().nullable().default(null),
  confidence: z.number().min(0).max(1).default(0.5),
  summary_en: z.string().default(""),
  summary_ar: z.string().default(""),
  missing_fields: z.array(z.enum(["emirate", "location", "keys", "units", "yield_pct", "price_aed", "contact", "plot_area", "zoning"])).default([]),
  follow_up_en: z.string().nullable().default(null),
  follow_up_ar: z.string().nullable().default(null),
  duplicate_group_id: z.number().int().nullable().default(null),
});

function normalizeAssetType(value: unknown) {
  if (typeof value !== "string") return { value, ambiguousBuilding: false };
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const aliases: Record<string, string | null> = {
    building: null,
    plot: "land",
    apartment_building: "residential_building",
    office: "commercial_building",
    hotel_apartments: "hotel",
  };
  if (normalized in aliases) return { value: aliases[normalized], ambiguousBuilding: normalized === "building" };
  return { value: normalized || null, ambiguousBuilding: false };
}

export const ListingSchema = z.preprocess((input) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  const listing = { ...(input as Record<string, unknown>) };
  const normalized = normalizeAssetType(listing.asset_type);
  listing.asset_type = normalized.value;
  if (normalized.ambiguousBuilding) listing.confidence = typeof listing.confidence === "number" ? Math.min(listing.confidence, 0.25) : 0.25;
  return listing;
}, RawListingSchema);

export type GeminiResponseSchema = {
  type: "OBJECT" | "ARRAY" | "STRING" | "INTEGER" | "NUMBER" | "BOOLEAN";
  properties?: Record<string, GeminiResponseSchema>;
  required?: string[];
  items?: GeminiResponseSchema;
  enum?: string[];
  nullable?: boolean;
  minimum?: number;
  maximum?: number;
  maxItems?: number;
};

const geminiString: GeminiResponseSchema = { type: "STRING" };
const geminiNullableString: GeminiResponseSchema = { type: "STRING", nullable: true };
const geminiNullableNumber: GeminiResponseSchema = { type: "NUMBER", nullable: true };

export const LISTING_RESPONSE_SCHEMA: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    asset_type: { type: "STRING", nullable: true, enum: ["hotel", "residential_building", "commercial_building", "land"] },
    emirate: geminiNullableString,
    location: geminiNullableString,
    keys: { type: "INTEGER", nullable: true },
    units: { type: "INTEGER", nullable: true },
    yield_pct: geminiNullableNumber,
    price_aed: geminiNullableNumber,
    contact: geminiNullableString,
    notes: geminiNullableString,
    confidence: { type: "NUMBER", minimum: 0, maximum: 1 },
    summary_en: geminiString,
    summary_ar: geminiString,
    missing_fields: { type: "ARRAY", items: geminiString },
    follow_up_en: geminiNullableString,
    follow_up_ar: geminiNullableString,
    duplicate_group_id: { type: "INTEGER", nullable: true },
  },
  required: ["asset_type", "emirate", "location", "keys", "units", "yield_pct", "price_aed", "contact", "notes", "confidence", "summary_en", "summary_ar", "missing_fields", "follow_up_en", "follow_up_ar", "duplicate_group_id"],
};

export const SUMMARY_FLAG_RESPONSE_SCHEMA: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    summary_en: geminiString,
    summary_ar: geminiString,
    missing_fields: { type: "ARRAY", items: { type: "STRING", enum: ["emirate", "location", "keys", "units", "yield_pct", "price_aed", "contact", "plot_area", "zoning"] } },
    follow_up_en: geminiNullableString,
    follow_up_ar: geminiNullableString,
  },
  required: ["summary_en", "summary_ar", "missing_fields", "follow_up_en", "follow_up_ar"],
};

export const DEDUPE_RESPONSE_SCHEMA: GeminiResponseSchema = {
  type: "OBJECT",
  properties: { same_property: { type: "BOOLEAN" }, confidence: { type: "NUMBER", minimum: 0, maximum: 1 }, reason: geminiString },
  required: ["same_property", "confidence", "reason"],
};

export const MATCH_RESPONSE_SCHEMA: GeminiResponseSchema = {
  type: "OBJECT",
  properties: { matches: { type: "ARRAY", maxItems: 3, items: { type: "OBJECT", properties: { listing_id: { type: "INTEGER" }, fit_score: { type: "NUMBER", minimum: 0, maximum: 100 }, reasons: { type: "ARRAY", items: geminiString }, concerns: { type: "ARRAY", items: geminiString } }, required: ["listing_id", "fit_score", "reasons", "concerns"] } } },
  required: ["matches"],
};

export const BRIEF_RESPONSE_SCHEMA: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    buyer_summary: geminiString,
    criteria: { type: "OBJECT", properties: {
      asset_class: { type: "STRING", nullable: true, enum: ["hotel", "residential_building", "commercial_building", "land"] },
      emirate: geminiNullableString,
      budget_aed_min: geminiNullableNumber,
      budget_aed_max: geminiNullableNumber,
      capital_readiness: { type: "STRING", enum: ["cash", "family_office", "bank_financing", "unknown"] },
      target_yield_pct: geminiNullableNumber,
      min_keys: { type: "INTEGER", nullable: true },
      buyer_type: { type: "STRING", enum: ["principal", "representative", "unknown"] },
      timeline: geminiNullableString,
      language: { type: "STRING", enum: ["en", "ar"] },
    }, required: ["asset_class", "emirate", "budget_aed_min", "budget_aed_max", "capital_readiness", "target_yield_pct", "min_keys", "buyer_type", "timeline", "language"] },
    red_flags: { type: "ARRAY", items: geminiString },
    recommended_next_step: geminiString,
  },
  required: ["buyer_summary", "criteria", "red_flags", "recommended_next_step"],
};

export const OUTREACH_RESPONSE_SCHEMA: GeminiResponseSchema = {
  type: "OBJECT", properties: { target_profile: geminiString, message_en: geminiString, message_ar: geminiString }, required: ["target_profile", "message_en", "message_ar"],
};

export const PROSPECT_OUTREACH_RESPONSE_SCHEMA: GeminiResponseSchema = {
  type: "OBJECT", properties: { message_en: geminiString, message_ar: geminiString }, required: ["message_en", "message_ar"],
};

export const MATCH_DIRECTION_RESPONSE_SCHEMA: GeminiResponseSchema = {
  type: "OBJECT",
  properties: { matches: { type: "ARRAY", items: { type: "OBJECT", properties: { listing_id: { type: "INTEGER", nullable: true }, buyer_id: { type: "INTEGER", nullable: true }, fit_score: { type: "NUMBER", minimum: 0, maximum: 100 }, reasons: { type: "ARRAY", items: geminiString }, concerns: { type: "ARRAY", items: geminiString } }, required: ["listing_id", "buyer_id", "fit_score", "reasons", "concerns"] } } },
  required: ["matches"],
};

const nullableString = z.preprocess((value) => {
  if (value == null) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  return String(value);
}, z.string().nullable().default(null));

const nullableNumber = z.preprocess((value) => {
  if (value == null || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const cleaned = value.trim().replace(/,/g, "").replace(/%/g, "");
    if (/M$/i.test(cleaned)) return Number(cleaned.replace(/M$/i, "")) * 1_000_000;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}, z.number().nullable().default(null));

const nullableInteger = z.preprocess((value) => nullableNumber.parse(value), z.number().int().nullable().default(null));

const targetYield = z.preprocess((value) => {
  if (value == null || value === "") return null;
  let parsed: number | null = null;
  if (typeof value === "number") parsed = value;
  if (typeof value === "string") {
    const cleaned = value.trim().replace(/,/g, "").replace(/%/g, "");
    const numeric = Number(cleaned);
    parsed = Number.isFinite(numeric) ? numeric : null;
  }
  if (parsed != null && parsed > 0 && parsed < 1) parsed *= 100;
  return parsed;
}, z.number().nullable().default(null));

const buyerType = z.preprocess((value) => {
  if (typeof value !== "string") return "unknown";
  const normalized = value.toLowerCase();
  if (normalized.includes("principal") || normalized.includes("buyer directly") || normalized === "principal buyer") return "principal";
  if (normalized.includes("representative") || normalized.includes("agent") || normalized.includes("advisor")) return "representative";
  return "unknown";
}, z.enum(["principal", "representative", "unknown"]).default("unknown"));

const capitalReadiness = z.preprocess((value) => {
  if (typeof value !== "string") return "unknown";
  const normalized = value.toLowerCase();
  if (normalized.includes("family") || normalized.includes("office mandate") || normalized.includes("family office cash")) return "family_office";
  if (normalized.includes("bank") || normalized.includes("financ") || normalized.includes("loan")) return "bank_financing";
  if (normalized.includes("cash") || normalized.includes("funded") || normalized === "self funded") return "cash";
  return "unknown";
}, z.enum(["cash", "family_office", "bank_financing", "unknown"]).default("unknown"));

export const BriefSchema = z.object({
  buyer_summary: z.preprocess((value) => typeof value === "string" ? value : "", z.string().default("")),
  criteria: z.preprocess((raw) => {
    const value = raw && typeof raw === "object" ? { ...(raw as Record<string, unknown>) } : {};
    if (value.asset_class == null) value.asset_class = value.asset_type ?? null;
    if (value.emirate == null) value.emirate = value.preferred_emirate ?? value.location ?? null;
    if (value.budget_aed_min == null) value.budget_aed_min = value.budget_min_aed ?? value.budget_aed_min ?? null;
    if (value.budget_aed_max == null) value.budget_aed_max = value.budget_max_aed ?? value.budget_aed_max ?? null;
    if (value.capital_readiness == null) value.capital_readiness = value.capital ?? value.funding ?? "unknown";
    if (value.target_yield_pct == null) value.target_yield_pct = value.target_yield ?? value.yield_pct ?? null;
    if (value.min_keys == null) value.min_keys = value.minimum_keys ?? value.keys ?? null;
    if (value.buyer_type == null) value.buyer_type = value.buyer_role ?? null;
    return value;
  }, z.object({
    asset_class: z.enum(["hotel", "residential_building", "commercial_building", "land"]).nullable().default(null),
    emirate: nullableString,
    budget_aed_min: nullableNumber,
    budget_aed_max: nullableNumber,
    capital_readiness: capitalReadiness,
    target_yield_pct: targetYield,
    min_keys: nullableInteger,
    buyer_type: buyerType,
    timeline: nullableString,
    language: z.preprocess((value) => value === "ar" ? "ar" : "en", z.enum(["en", "ar"]).default("en")),
  }).default({
    asset_class: null, emirate: null, budget_aed_min: null, budget_aed_max: null,
    capital_readiness: "unknown", target_yield_pct: null, min_keys: null,
    buyer_type: "unknown", timeline: null, language: "en",
  })),
  red_flags: z.preprocess((value) => Array.isArray(value) ? value.map(String) : [], z.array(z.string()).default([])),
  recommended_next_step: z.preprocess((value) => typeof value === "string" ? value : "", z.string().default("")),
});

export const MatchSchema = z.object({
  matches: z.array(z.object({
    listing_id: z.number().int(), fit_score: z.number().min(0).max(100),
    reasons: z.array(z.string()), concerns: z.array(z.string()),
  })).max(3),
});

export const OutreachSchema = z.object({
  target_profile: z.string(),
  message_en: z.string(), message_ar: z.string(),
});

export const DedupeSchema = z.object({
  same_property: z.boolean(),
  confidence: z.number().min(0).max(1),
  reason: z.string(),
});

export const ProspectOutreachSchema = z.object({
  message_en: z.string(),
  message_ar: z.string(),
});

export type Listing = z.infer<typeof ListingSchema>;
export type Brief = z.infer<typeof BriefSchema>;
export type Match = z.infer<typeof MatchSchema>;
export type Outreach = z.infer<typeof OutreachSchema>;
export type Dedupe = z.infer<typeof DedupeSchema>;
export type ProspectOutreach = z.infer<typeof ProspectOutreachSchema>;

export function validateListing(data: unknown) { return ListingSchema.parse(data); }
export function validateBrief(data: unknown) { return BriefSchema.parse(data); }
export function validateMatch(data: unknown) {
  const raw = Array.isArray(data) ? data : (data as any)?.matches;
  const matches = Array.isArray(raw) ? raw.map((match: any) => ({
    listing_id: Number(match.listing_id),
    fit_score: Number(match.fit_score),
    reasons: Array.isArray(match.reasons) ? match.reasons : typeof match.reasons === "string" ? [match.reasons] : [],
    concerns: Array.isArray(match.concerns) ? match.concerns : typeof match.concerns === "string" ? [match.concerns] : [],
  })).filter((match: any) => Number.isFinite(match.listing_id) && Number.isFinite(match.fit_score)).slice(0, 3) : [];
  return MatchSchema.parse({ matches });
}
export function validateOutreach(data: unknown) {
  const value = data as Record<string, unknown>;
  return OutreachSchema.parse({
    target_profile: typeof value?.target_profile === "string" ? value.target_profile : "Fictional Gulf investor organization",
    message_en: value?.message_en,
    message_ar: value?.message_ar,
  });
}
export function validateDedupe(data: unknown) { return DedupeSchema.parse(data); }
export function validateProspectOutreach(data: unknown) { return ProspectOutreachSchema.parse(data); }
