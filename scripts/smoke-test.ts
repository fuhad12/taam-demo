import fs from "fs";
import path from "path";

const baseUrl = process.env.TEST_BASE_URL || "http://localhost:3000";
let failed = 0;

async function request(route: string, init?: RequestInit) {
  const response = await fetch(`${baseUrl}${route}`, init);
  const text = await response.text();
  let data: any = text;
  try { data = text ? JSON.parse(text) : null; } catch {}
  return { response, data, text };
}

function pass(name: string) {
  console.log(`PASS ${name}`);
}

function fail(name: string, details?: unknown) {
  failed++;
  console.log(`FAIL ${name}${details ? ` — ${typeof details === "string" ? details : JSON.stringify(details)}` : ""}`);
}

async function postJson(route: string, body: any) {
  return request(route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

async function uploadFile(fileName: string, text: string) {
  const form = new FormData();
  form.append("file", new Blob([text], { type: "text/plain" }), fileName);
  return request("/api/import", { method: "POST", body: form });
}

async function seedCounts() {
  try {
    await request("/api/reset", { method: "POST" });
    const raw = await request("/api/raw-messages");
    const buyers = await request("/api/buyer-briefs");
    const prospects = await request("/api/prospects");
    const ok = raw.response.ok && buyers.response.ok && prospects.response.ok && Array.isArray(raw.data) && raw.data.length === 28 && Array.isArray(buyers.data) && buyers.data.length === 6 && Array.isArray(prospects.data) && prospects.data.length === 10;
    ok ? pass("Seed counts: 28 raw, 6 buyer briefs, 10 prospects") : fail("Seed counts", { raw: Array.isArray(raw.data) ? raw.data.length : null, buyers: Array.isArray(buyers.data) ? buyers.data.length : null, prospects: Array.isArray(prospects.data) ? prospects.data.length : null });
  } catch (error) { fail("Seed counts", error); }
}

async function extractionCheck() {
  try {
    const result = await postJson("/api/extract", {});
    const listingsResult = await request("/api/listings");
    const listings: any[] = Array.isArray(listingsResult.data) ? listingsResult.data : [];
    const assetCount = listings.filter((l) => l.asset_type != null).length;

    const rawData = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "raw_messages.json"), "utf-8"));
    const known = rawData.slice(0, 5);
    const knownMissing = rawData.filter((m: any) => /no price|price on request|TBA|TBD|DM me|Price TBA/i.test(m.text)).slice(0, 5);
    const knownText = [...known, ...knownMissing];
    let inventedPrice = false;

    for (const message of knownText) {
      const listing = listings.find((l) => l.notes === message.text);
      if (!listing) continue;
      const lacksPrice = /no price|price on request|TBA|TBD|DM me|Price TBA/i.test(message.text);
      if (lacksPrice && listing.price_aed != null) inventedPrice = true;
      const million = message.text.match(/AED\s*([0-9]+(?:\.[0-9]+)?)M/i);
      if (million && listing.price_aed != null && listing.price_aed !== Math.round(Number(million[1]) * 1_000_000)) inventedPrice = true;
    }

    if (result.response.ok && assetCount >= 24 && !inventedPrice) pass("Extraction: 24+ asset types and no invented price in 5 known messages")
    else fail("Extraction", { http: result.response.status, assetCount, inventedPrice, result: result.data });
  } catch (error) { fail("Extraction", error); }
}

async function importCheck() {
  try {
    const mixed = fs.readFileSync(path.join(process.cwd(), "data", "exports", "tamm-mixed-export.txt"), "utf-8");
    const small = fs.readFileSync(path.join(process.cwd(), "data", "exports", "tamm-small-export.txt"), "utf-8");
    const mixedResult = await uploadFile("tamm-mixed-export.txt", mixed);
    const smallResult = await uploadFile("tamm-small-export.txt", small);

    const mixedMessages = mixedResult.data?.messages;
    const smallMessages = smallResult.data?.messages;
    const mixedOk = mixedResult.response.ok && Array.isArray(mixedMessages) && mixedMessages.some((m: any) => m.sender && m.timestamp && m.text.includes("\n"));
    const smallOk = smallResult.response.ok && Array.isArray(smallMessages) && smallMessages.every((m: any) => m.sender && m.timestamp);

    const arabicDigits = "١٢/٦/٢٠٢٦, ٠٩:١٠ - أحمد: أرض في دبي G+8\nمساحة 12000 قدم";
    const arabicResult = await uploadFile("arabic-digits.txt", arabicDigits);
    const arabicOk = arabicResult.response.ok && Array.isArray(arabicResult.data?.messages) && arabicResult.data.messages.some((m: any) => m.sender === "أحمد" && m.timestamp.includes("2026") && m.text.includes("مساحة"));

    if (mixedOk && smallOk && arabicOk) pass("Import: both exports, Arabic digits, senders, timestamps and multiline text")
    else fail("Import", { mixedOk, smallOk, arabicOk, mixedCount: mixedResult.data?.count, smallCount: smallResult.data?.count });
  } catch (error) { fail("Import", error); }
}

async function duplicateCheck() {
  try {
    const mixed = fs.readFileSync(path.join(process.cwd(), "data", "exports", "tamm-mixed-export.txt"), "utf-8");
    await uploadFile("tamm-mixed-export.txt", mixed);
    await postJson("/api/extract", {});
    await postJson("/api/analyze", {});

    const groupsResult = await request("/api/duplicate-groups");
    const listingsResult = await request("/api/listings");
    const groups: any[] = Array.isArray(groupsResult.data) ? groupsResult.data : [];
    const listings: any[] = Array.isArray(listingsResult.data) ? listingsResult.data : [];

    const fourDuplicates = groups.length >= 4;
    const deira90 = listings.find((l) => l.notes?.includes("4-star hotel in Deira, 90 keys"));
    const deira82 = listings.find((l) => l.notes?.includes("3-star hotel in Deira, 82 keys") || l.notes?.includes("82 keys"));
    const falsePairSeparated = !deira90 || !deira82 || deira90.duplicate_group_id !== deira82.duplicate_group_id;

    if (fourDuplicates && falsePairSeparated) pass("Duplicates: 4+ seeded groups merge; Deira 90-key and 82-key pairs remain separate")
    else fail("Duplicates", { groups: groups.length, deira90: deira90?.duplicate_group_id, deira82: deira82?.duplicate_group_id });
  } catch (error) { fail("Duplicates", error); }
}

async function missingInfoCheck() {
  try {
    const listingsResult = await request("/api/listings");
    const listings: any[] = Array.isArray(listingsResult.data) ? listingsResult.data : [];
    let bad = 0;

    for (const listing of listings) {
      if (typeof listing.notes === "string" && listing.notes.startsWith("Extraction failed:")) continue;
      const missing: string[] = [];
      if (!listing.emirate) missing.push("emirate");
      if (!listing.location) missing.push("location");
      if (listing.asset_type === "hotel") {
        if (listing.keys == null) missing.push("keys");
        if (listing.price_aed == null) missing.push("price_aed");
        if (listing.yield_pct == null) missing.push("yield_pct");
        if (!listing.contact) missing.push("contact");
      } else if (listing.asset_type === "residential_building" || listing.asset_type === "commercial_building") {
        if (listing.units == null) missing.push("units");
        if (listing.price_aed == null) missing.push("price_aed");
        if (!listing.contact) missing.push("contact");
      } else if (listing.asset_type === "land") {
        if (listing.price_aed == null) missing.push("price_aed");
        if (!listing.contact) missing.push("contact");
        if (!listing.notes?.toLowerCase().includes("g+") && !listing.notes?.match(/zoning/i)) missing.push("zoning");
      }

      if (missing.length > 0) {
        const saved: string[] = Array.isArray(listing.missing_fields) ? listing.missing_fields : [];
        if (missing.some((field) => !saved.includes(field)) || !listing.follow_up_en || !listing.follow_up_ar) bad++;
      }
    }

    bad === 0 ? pass("Missing info: every null required field is flagged with EN and AR follow-up") : fail("Missing info", { badListings: bad });
  } catch (error) { fail("Missing info", error); }
}

async function briefCheck() {
  try {
    const transcript = [{ role: "user", content: "Asset class hotel, emirate Dubai, budget AED 80M to 120M, family office cash, target yield 30, principal buyer, timeline 2 weeks." }];
    const result = await postJson("/api/brief", { transcript, language: "en" });
    const brief = result.data?.brief;
    const criteria = brief?.criteria;
    const schemaValid = result.response.ok
      && typeof brief?.buyer_summary === "string"
      && Array.isArray(brief?.red_flags)
      && typeof brief?.recommended_next_step === "string"
      && criteria != null
      && typeof criteria.asset_class === "string"
      && typeof criteria.emirate === "string"
      && ["cash", "family_office", "bank_financing", "unknown"].includes(criteria.capital_readiness)
      && ["principal", "representative", "unknown"].includes(criteria.buyer_type)
      && ["en", "ar"].includes(criteria.language);
    const redFlags = JSON.stringify(brief?.red_flags || []).toLowerCase();
    const flagsOk = redFlags.includes("yield") || redFlags.includes("timeline");

    if (schemaValid && flagsOk) pass("Brief: schema-valid response and yield/timeline red flags")
    else fail("Brief", { http: result.response.status, data: result.data });
  } catch (error) { fail("Brief", error); }
}

async function matchCheck() {
  try {
    const listingsResult = await request("/api/listings");
    const listings: any[] = Array.isArray(listingsResult.data) ? listingsResult.data : [];
    if (listings.length === 0) { fail("Match IDs", "No listings to match"); return; }

    const result = await postJson("/api/match", { criteria: { asset_class: "hotel", emirate: "Dubai", budget_aed_min: 80000000, budget_aed_max: 120000000, target_yield_pct: 7, min_keys: 80 } });
    const matches: any[] = Array.isArray(result.data?.matches) ? result.data.matches : [];
    const ids = new Set(listings.map((l) => l.id));
    const invalid = matches.filter((m) => !ids.has(m.listing_id));

    if (result.response.ok && matches.length > 0 && invalid.length === 0) pass("Match: every returned listing_id exists")
    else fail("Match IDs", { http: result.response.status, matches, invalid });
  } catch (error) { fail("Match IDs", error); }
}

async function consentCheck() {
  try {
    const before = await request("/api/approvals");
    const auditBefore = before.data?.audit?.length || 0;
    const blocked = before.data?.drafts?.find((d: any) => d.status === "blocked_no_consent");
    const optedOut = before.data?.contacts?.find((c: any) => c.consent_status === "opted_out");

    let blockedOk = false;
    if (blocked) {
      const approval = await postJson("/api/approvals", { id: blocked.id, action: "approve" });
      blockedOk = approval.response.status === 409;
    }

    let optedOutOk = !optedOut;
    if (optedOut) {
      const draft = before.data?.drafts?.find((d: any) => d.prospect_id === optedOut.prospect_id);
      if (draft) {
        const approval = await postJson("/api/approvals", { id: draft.id, action: "approve" });
        optedOutOk = approval.response.status === 409;
      }
    }

    const pendingDraft = before.data?.drafts?.find((d: any) => d.status === "pending_approval");
    let auditOk = true;
    if (pendingDraft) {
      await postJson("/api/approvals", { id: pendingDraft.id, action: "approve" });
      const after = await request("/api/approvals");
      auditOk = (after.data?.audit?.length || 0) > auditBefore;
    }

    if (blockedOk && optedOutOk && auditOk) pass("Consent: blocked/no-consent rejected and approval writes audit_log")
    else fail("Consent", { blockedOk, optedOutOk, auditOk, auditBefore });
  } catch (error) { fail("Consent", error); }
}

async function safetyCheck() {
  try {
    const packageJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), "package.json"), "utf-8"));
    const deps = { ...packageJson.dependencies, ...packageJson.devDependencies };
    const prohibited = ["baileys", "whatsapp-web.js", "evolution", "waha"];
    const packageOk = prohibited.every((name) => !Object.keys(deps).some((dep) => dep.toLowerCase().includes(name)));

    const scanRoots = [path.join(process.cwd(), "app"), path.join(process.cwd(), "lib")];
    let sendingCode = false;
    for (const root of scanRoots) {
      const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(full);
          else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
            const source = fs.readFileSync(full, "utf-8");
            if (/nodemailer|sendMail|sendMessage|smtp\.|whatsapp.*send|mailto:/i.test(source)) sendingCode = true;
          }
        }
      };
      walk(root);
    }

    if (packageOk && !sendingCode) pass("Safety: no WhatsApp libraries or email/WhatsApp send code")
    else fail("Safety", { packageOk, sendingCode });
  } catch (error) { fail("Safety", error); }
}

async function main() {
  await seedCounts();
  await extractionCheck();
  await importCheck();
  await duplicateCheck();
  await missingInfoCheck();
  await briefCheck();
  await matchCheck();
  await consentCheck();
  await safetyCheck();
  console.log(`Smoke test complete: ${failed === 0 ? "ALL PASS" : `${failed} FAIL`}`);
  if (failed > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
