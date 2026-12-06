import { NextResponse } from "next/server";
import { listListings } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const listings = await listListings();
    return NextResponse.json(listings);
  } catch (err) {
    return NextResponse.json({ error: "Failed to load listings" }, { status: 500 });
  }
}