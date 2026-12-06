import assert from "node:assert/strict";
import { parseWhatsAppExport } from "../lib/parseWhatsAppExport.ts";

const parsed = parseWhatsAppExport([
  "[06/12/26, 09:15:30] Layla: only 2 floors left",
  "[06/12/26, 09:16:30 AM] Omar: added value",
  "[06/12/26, 09:16:45] Layla: The broker left the building",
  "06/12/2026, 09:17 - Hana: Android format",
  "06/12/2026، 09:18 - Noor: Arabic comma",
  "[06/12/26, 09:19:30] Messages and calls are end-to-end encrypted",
  "06/12/2026, 09:20 - Building Group left",
].join("\n"));

assert.deepEqual(parsed.map(({ sender, text }) => [sender, text]), [
  ["Layla", "only 2 floors left"],
  ["Omar", "added value"],
  ["Layla", "The broker left the building"],
  ["Hana", "Android format"],
  ["Noor", "Arabic comma"],
]);

console.log("WhatsApp parser cases passed");
