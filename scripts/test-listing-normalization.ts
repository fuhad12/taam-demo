import assert from "node:assert/strict";
import { validateBrief, validateListing } from "../lib/schemas.ts";

const normalize = (asset_type: unknown, confidence = 0.9) => validateListing({ asset_type, confidence });

assert.equal(normalize(" HOTEL ").asset_type, "hotel");
assert.equal(normalize("Residential Building").asset_type, "residential_building");
assert.equal(normalize("COMMERCIAL BUILDING").asset_type, "commercial_building");
assert.equal(normalize("building").asset_type, null);
assert.equal(normalize("building").confidence, 0.25);
assert.equal(normalize("plot").asset_type, "land");
assert.equal(normalize("apartment building").asset_type, "residential_building");
assert.equal(normalize("office").asset_type, "commercial_building");
assert.equal(normalize("hotel apartments").asset_type, "hotel");
assert.throws(() => normalize("warehouse"), /Invalid enum value/);
assert.throws(() => validateBrief({ criteria: { asset_class: "hotel apartments" } }), /Invalid enum value/);
assert.throws(() => validateBrief({ criteria: { min_keys: 80.5 } }), /integer/);

console.log("Listing asset type normalization cases passed");
