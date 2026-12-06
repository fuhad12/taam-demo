import { readFileSync } from "fs";
import path from "path";
import { initDB, countRawMessages } from "../lib/db.ts";

async function main() {
  await initDB();
  const before = await countRawMessages();
  console.log(`Loaded ${before} raw messages from seed data.`);
}

main().catch(console.error);