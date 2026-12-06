import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { replaceRawMessages } from "@/lib/db";
import { importWhatsAppExport } from "@/lib/importWhatsAppExport";

export async function GET(req: Request) {
  const name = new URL(req.url).searchParams.get("name") || "tamm-mixed-export.txt";
  if (!/^tamm-(mixed|small)-export\.txt$/.test(name) && name !== "voice-note-demo-export.zip") return NextResponse.json({error:"Unknown sample"},{status:400});
  const file = path.join(process.cwd(),"data","exports",name);
  const content = name.endsWith(".zip") ? fs.readFileSync(file) : fs.readFileSync(file,"utf-8");
  const imported = await importWhatsAppExport(name, content);
  if (imported.messages.length === 0) return NextResponse.json({ok:false,error:"The sample export did not contain any chat messages."},{status:422});
  await replaceRawMessages(imported.messages);
  return NextResponse.json({ ok:true, count:imported.messages.length, ...imported });
}
