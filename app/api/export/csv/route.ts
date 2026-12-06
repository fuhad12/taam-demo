import { NextResponse } from "next/server";
import { listListings } from "@/lib/db";

export async function GET(){
  const listings=await listListings();
  const columns=["id","asset_type","emirate","location","keys","units","yield_pct","price_aed","contact","missing_fields","duplicate_group_id"];
  const esc=(v:any)=>`"${String(v??"").replace(/"/g,'""')}"`;
  const csv=[columns.join(","),...listings.map((l:any)=>columns.map(c=>esc(Array.isArray(l[c])?l[c].join("|"):l[c])).join(","))].join("\n");
  return new NextResponse(csv,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=tamm-listings.csv"}});
}
