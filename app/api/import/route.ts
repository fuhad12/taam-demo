import { NextResponse } from "next/server";
import JSZip from "jszip";
import { parseWhatsAppExport } from "@/lib/parseWhatsAppExport";
import { replaceRawMessages } from "@/lib/db";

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
    const parsed = parseWhatsAppExport(text);
    await replaceRawMessages(parsed);
    return NextResponse.json({ count: parsed.length, messages: parsed });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Import failed" }, { status: 500 });
  }
}
