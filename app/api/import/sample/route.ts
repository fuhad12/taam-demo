import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { parseWhatsAppExport } from "@/lib/parseWhatsAppExport";
import { replaceRawMessages } from "@/lib/db";
import { transcribeVoiceNote } from "@/lib/transcribe";

export async function GET(req: Request) {
  const name = new URL(req.url).searchParams.get("name") || "tamm-mixed-export.txt";
  if (!/^tamm-(mixed|small)-export\.txt$/.test(name)) return NextResponse.json({error:"Unknown sample"},{status:400});
  const file = path.join(process.cwd(),"data","exports",name);
  const parsed = await Promise.all(parseWhatsAppExport(fs.readFileSync(file,"utf-8")).map(async (message) => {
    if (message.media_type !== "voice_note" || !message.media_id) return message;
    const transcript = await transcribeVoiceNote(message.media_id);
    return transcript ? { ...message, text: transcript.transcript, language: transcript.language } : message;
  }));
  await replaceRawMessages(parsed);
  return NextResponse.json({ ok:true, count:parsed.length, messages:parsed });
}
