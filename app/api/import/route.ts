import { NextResponse } from "next/server";
import JSZip from "jszip";
import { parseWhatsAppExport } from "@/lib/parseWhatsAppExport";
import { replaceRawMessages } from "@/lib/db";
import { transcribeVoiceNote } from "@/lib/transcribe";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "A .txt export is required" }, { status: 400 });
    let text: string;
    if (file.name.toLowerCase().endsWith(".zip")) {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const txt = Object.values(zip.files).find((entry) => !entry.dir && /\.txt$/i.test(entry.name));
      if (!txt) return NextResponse.json({ error: "No .txt chat export was found inside the ZIP." }, { status: 400 });
      text = await txt.async("text");
    } else {
      text = await file.text();
    }
    const parsed = await Promise.all(parseWhatsAppExport(text).map(async (message) => {
      if (message.media_type !== "voice_note" || !message.media_id) return message;
      const transcript = await transcribeVoiceNote(message.media_id);
      return transcript ? { ...message, text: transcript.transcript, language: transcript.language } : message;
    }));
    if (parsed.length === 0) {
      return NextResponse.json({ error: "No messages were found in the export. Existing raw messages were kept." }, { status: 422 });
    }
    await replaceRawMessages(parsed);
    return NextResponse.json({ count: parsed.length, messages: parsed });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Import failed" }, { status: 500 });
  }
}
