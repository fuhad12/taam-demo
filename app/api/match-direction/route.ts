import { NextResponse } from "next/server";
import { listListings, listBuyerBriefs } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { direction, id }=await req.json();
    const listings=await listListings(); const buyers=await listBuyerBriefs();
    if(direction=== "property"){
      const listing=listings.find((l:any)=>l.id===Number(id)); if(!listing)return NextResponse.json({error:"Listing not found"},{status:404});
      const matches=buyers.map((b:any)=>{
        let score=25;const reasons:string[]=[];const concerns:string[]=[];
        if(b.asset_class===listing.asset_type){score+=30;reasons.push("Asset class matches");}else concerns.push("Asset class differs");
        if(b.emirate===listing.emirate){score+=20;reasons.push("Emirate matches");}else concerns.push("Location differs");
        if(listing.price_aed!=null&&listing.price_aed>=b.budget_aed_min&&listing.price_aed<=b.budget_aed_max){score+=25;reasons.push("Within budget range");}else concerns.push("Budget requires review");
        if(b.target_yield_pct&&listing.yield_pct&&listing.yield_pct>=b.target_yield_pct){score+=15;reasons.push("Yield meets target");}
        return {buyer_id:b.id,fit_score:Math.min(score,100),reasons,concerns};
      }).sort((a:any,b:any)=>b.fit_score-a.fit_score).slice(0,3);
      return NextResponse.json({matches});
    }
    const buyer=buyers.find((b:any)=>b.id===Number(id)); if(!buyer)return NextResponse.json({error:"Buyer not found"},{status:404});
    const matches=listings.map((l:any)=>{
      let score=25;const reasons:string[]=[];const concerns:string[]=[];
      if(buyer.asset_class===l.asset_type){score+=30;reasons.push("Asset class matches");}else concerns.push("Asset class differs");
      if(buyer.emirate===l.emirate){score+=20;reasons.push("Emirate matches");}else concerns.push("Location differs");
      if(l.price_aed!=null&&l.price_aed>=buyer.budget_aed_min&&l.price_aed<=buyer.budget_aed_max){score+=25;reasons.push("Within budget range");}else concerns.push("Budget requires review");
      if(buyer.target_yield_pct&&l.yield_pct&&l.yield_pct>=buyer.target_yield_pct){score+=15;reasons.push("Yield meets target");}
      return {listing_id:l.id,fit_score:Math.min(score,100),reasons,concerns};
    }).sort((a:any,b:any)=>b.fit_score-a.fit_score).slice(0,3);
    return NextResponse.json({matches});
  } catch(err){return NextResponse.json({error:err instanceof Error?err.message:"Matching failed"},{status:500});}
}
