import { NextResponse } from "next/server";
import { listBriefs } from "@/lib/db";

export async function GET(){
  const briefs=await listBriefs();
  const rows:any[]=[];
  for(const brief of briefs){
    const matches=(brief as any).matches?.matches||[];
    for(const match of matches) rows.push({brief_id:(brief as any).id,listing_id:match.listing_id,fit_score:match.fit_score,reasons:(match.reasons||[]).join(" | "),concerns:(match.concerns||[]).join(" | ")});
  }
  const cols=["brief_id","listing_id","fit_score","reasons","concerns"];
  const esc=(v:any)=>`"${String(v??"").replace(/"/g,'""')}"`;
  const csv=[cols.join(","),...rows.map(r=>cols.map(c=>esc(r[c])).join(","))].join("\n");
  return new NextResponse(csv,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=tamm-matches.csv"}});
}
