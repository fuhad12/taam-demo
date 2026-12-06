import { NextResponse } from "next/server";
import { listDuplicateGroups } from "@/lib/db";
export async function GET(){return NextResponse.json(await listDuplicateGroups());}
