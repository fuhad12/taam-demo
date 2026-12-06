import { NextResponse } from "next/server";
import { resetDemoData } from "@/lib/db";

export const runtime = "nodejs";

export async function POST() {
  await resetDemoData();
  return NextResponse.json({ reset: true });
}
