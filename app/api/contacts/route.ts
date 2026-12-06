import { NextResponse } from "next/server";
import { listContacts, listProspects } from "@/lib/db";
export async function GET(){const contacts=await listContacts();const prospects=await listProspects();return NextResponse.json({contacts,prospects});}
