import { NextResponse } from "next/server";
import { listRawMessages } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const messages = await listRawMessages();
    return NextResponse.json(messages);
  } catch (err) {
    return NextResponse.json({ error: "Failed to load messages" }, { status: 500 });
  }
}