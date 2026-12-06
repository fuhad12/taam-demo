import { NextResponse } from "next/server";
import { listBuyerBriefs } from "@/lib/db";
export async function GET(){return NextResponse.json(await listBuyerBriefs());}
