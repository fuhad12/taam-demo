import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { parseWhatsAppExport } from "@/lib/parseWhatsAppExport";
import { replaceRawMessages } from "@/lib/db";

export async function GET(req: Request) {
  const name = new URL(req.url).searchParams.get("name") || "tamm-mixed-export.txt";
  if (!/^tamm-(mixed|small)-export\.txt$/.test(name)) return NextResponse.json({error:"Unknown sample"},{status:400});
  const file = path.join(process.cwd(),"data","exports",name);
  const parsed = parseWhatsAppExport(fs.readFileSync(file,"utf-8"));
  await replaceRawMessages(parsed);
  return NextResponse.json({ ok:true, count:parsed.length, messages:parsed });
}
