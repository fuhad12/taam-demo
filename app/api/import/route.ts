import { NextResponse } from "next/server";
import { replaceRawMessages } from "@/lib/db";
import { importWhatsAppExport } from "@/lib/importWhatsAppExport";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Choose a .txt export or a .zip WhatsApp export." }, { status: 400 });
    if (!/\.(txt|zip)$/i.test(file.name)) return NextResponse.json({ error: "Only .txt and .zip exports are supported." }, { status: 400 });
    const imported = await importWhatsAppExport(file.name, file.name.toLowerCase().endsWith(".zip") ? await file.arrayBuffer() : await file.text());
    if (imported.messages.length === 0) {
      return NextResponse.json({ error: "No messages were found in the export. Existing raw messages were kept." }, { status: 422 });
    }
    await replaceRawMessages(imported.messages);
    return NextResponse.json({ count: imported.messages.length, ...imported });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Import failed" }, { status: 500 });
  }
}
