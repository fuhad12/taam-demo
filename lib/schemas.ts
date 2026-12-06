import { z } from "zod";

export const ListingSchema = z.object({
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
  missing_fields: z.array(z.string()).default([]),
  follow_up_en: z.string().nullable().default(null),
  follow_up_ar: z.string().nullable().default(null),
  duplicate_group_id: z.number().nullable().default(null),
});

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
    asset_class: nullableString,
    emirate: nullableString,
    budget_aed_min: nullableNumber,
    budget_aed_max: nullableNumber,
    capital_readiness: capitalReadiness,
    target_yield_pct: targetYield,
    min_keys: nullableNumber,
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
    listing_id: z.number(), fit_score: z.number().min(0).max(100),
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