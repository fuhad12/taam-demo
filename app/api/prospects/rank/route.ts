import { NextResponse } from "next/server";
import { listListings, listProspects } from "@/lib/db";

export async function POST(req:Request){
  try{const {listingId}=await req.json();const listings=await listListings();const listing=listings.find((l:any)=>l.id===Number(listingId));if(!listing)return NextResponse.json({error:"Listing not found"},{status:404});const prospects=await listProspects();
    const ranked=prospects.map((p:any)=>{let score=45;const reasons:string[]=[];
      if(p.region=== "GCC"&&listing.emirate=== "Dubai") {score+=15;reasons.push("GCC capital may fit UAE property demand");}
      if(p.prospect_type=== "hospitality_fund"&&listing.asset_type=== "hotel") {score+=30;reasons.push("Fund mandate matches hotel asset");}
      if(p.prospect_type=== "family_office"&&listing.asset_type!== "hotel") {score+=15;reasons.push("Family-office mandate can consider direct real estate");}
      if(p.region=== "Europe") {score+=5;reasons.push("International property appetite");}
      if(p.source_type=== "annual_report") reasons.push("Validated through a published annual report");
      return {prospect:p,fit_score:Math.min(score,100),reason:reasons.join(". ")};
    }).sort((a:any,b:any)=>b.fit_score-a.fit_score);
    return NextResponse.json({ranked});
  }catch(err){return NextResponse.json({error:err instanceof Error?err.message:"Ranking failed"},{status:500});}
}
