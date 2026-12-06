import assert from "node:assert/strict";
import { parseWhatsAppExport } from "../lib/parseWhatsAppExport.ts";

const parsed = parseWhatsAppExport([
  "[06/12/26, 09:15:30] Layla: only 2 floors left",
  "[06/12/26, 09:16:30 AM] Omar: added value",
  "[06/12/26, 09:16:45] Layla: The broker left the building",
  "[06/12/26, 1:05:30 PM] Sam: iPhone two-digit year and PM",
  "[06/12/2026, 1:06:30AM] Sam: iPhone four-digit year and compact AM",
  "[٠٦/١٢/٢٠٢٦، ١:٠٧:٣٠ ص] Sam: Arabic digits and spaced ص",
  "[٠٦/١٢/٢٠٢٦, ١:٠٨:٣٠ص] Sam: Arabic digits and compact ص",
  "[۰۶/۱۲/۲۰۲۶, ۱:۰۹:۳۰ م] Sam: Persian digits and spaced م",
  "[۰۶/۱۲/۲۰۲۶, ۱:۱۰:۳۰م] Sam: Persian digits and compact م",
  "06/12/2026, 09:17 - Hana: Android format",
  "06/12/2026، 09:18 - Noor: Arabic comma",
  "[06/12/26, 09:19:30] Messages and calls are end-to-end encrypted",
  "06/12/2026, 09:20 - Building Group left",
].join("\n"));

assert.deepEqual(parsed.map(({ sender, text }) => [sender, text]), [
  ["Layla", "only 2 floors left"],
  ["Omar", "added value"],
  ["Layla", "The broker left the building"],
  ["Sam", "iPhone two-digit year and PM"],
  ["Sam", "iPhone four-digit year and compact AM"],
  ["Sam", "Arabic digits and spaced ص"],
  ["Sam", "Arabic digits and compact ص"],
  ["Sam", "Persian digits and spaced م"],
  ["Sam", "Persian digits and compact م"],
  ["Hana", "Android format"],
  ["Noor", "Arabic comma"],
]);

assert.deepEqual(parsed.slice(3, 9).map(({ timestamp }) => timestamp), [
  "06/12/26 1:05:30 PM",
  "06/12/2026 1:06:30AM",
  "06/12/2026 1:07:30 ص",
  "06/12/2026 1:08:30ص",
  "06/12/2026 1:09:30 م",
  "06/12/2026 1:10:30م",
]);

console.log("WhatsApp parser cases passed");
