import { NextResponse } from "next/server";
import { listBriefs, getBrief } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const briefs = await listBriefs();
    return NextResponse.json(briefs);
  } catch (err) {
    return NextResponse.json({ error: "Failed to load briefs" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    const brief = await getBrief(id);
    if (!brief) {
      return NextResponse.json({ error: "Brief not found" }, { status: 404 });
    }
    return NextResponse.json(brief);
  } catch (err) {
    return NextResponse.json({ error: "Failed to load brief" }, { status: 500 });
  }
}