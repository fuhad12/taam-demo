import { NextResponse } from "next/server";
import { listListings, updateListing, clearDuplicateGroups, addDuplicateGroup } from "@/lib/db";
import { llmJson } from "@/lib/llm";
import { DedupeSchema, DEDUPE_RESPONSE_SCHEMA, SUMMARY_FLAG_RESPONSE_SCHEMA } from "@/lib/schemas";
import { DEDUPE_SYSTEM } from "@/lib/prompts";
import { SUMMARY_FLAG_SYSTEM } from "@/lib/prompts";
import { z } from "zod";

const SummaryFlagSchema = z.object({
  summary_en: z.string(),
  summary_ar: z.string(),
  missing_fields: z.array(z.enum(["emirate", "location", "keys", "units", "yield_pct", "price_aed", "contact", "plot_area", "zoning"])),
  follow_up_en: z.string().nullable(),
  follow_up_ar: z.string().nullable(),
});

function requiredMissing(l:any) {
  const missing:string[]=[];
  if(!l.emirate) missing.push("emirate");
  if(!l.location) missing.push("location");
  if(l.asset_type=== "hotel") {if(l.keys==null)missing.push("keys");if(l.price_aed==null)missing.push("price_aed");if(l.yield_pct==null)missing.push("yield_pct");if(!l.contact)missing.push("contact");}
  if(l.asset_type=== "residential_building"||l.asset_type=== "commercial_building") {if(l.units==null)missing.push("units");if(l.price_aed==null)missing.push("price_aed");if(!l.contact)missing.push("contact");}
  if(l.asset_type=== "land") {if(l.price_aed==null)missing.push("price_aed");if(!l.contact)missing.push("contact");if(!l.notes?.toLowerCase().includes("g+")&&!l.notes?.match(/zoning/i))missing.push("zoning");}
  return missing;
}

function summary(l:any) {
  const place=[l.emirate,l.location].filter(Boolean).join(" ")||"location not stated";
  const size=l.asset_type=== "hotel"?(l.keys?`${l.keys} keys`:"keys not stated"):l.asset_type=== "land"?(l.notes||"plot size not stated"):(l.units?`${l.units} units`:"unit count not stated");
  const price=l.price_aed?`AED ${l.price_aed.toLocaleString()}`:"price not stated";
  const en=`This ${l.asset_type?.replace(/_/g," ")||"off-market asset"} is located in ${place}. It offers ${size} and an asking amount of ${price}.`;
  const assetAr=l.asset_type=== "hotel"?"فندقي":l.asset_type=== "land"?"أرض":l.asset_type=== "commercial_building"?"مبنى تجاري":"مبنى سكني";
  const ar=`يقع هذا الأصل ${assetAr} في ${place}. ويضم ${size}، فيما يبلغ السعر المطلوب ${price}.`;
  return {summary_en:en,summary_ar:ar};
}

function closePair(a:any,b:any) {
  if(a.asset_type!==b.asset_type || !a.location || !b.location || a.location.toLowerCase()!==b.location.toLowerCase()) return false;
  const sizeA=a.keys||a.units; const sizeB=b.keys||b.units;
  if(sizeA&&sizeB&&sizeA!==sizeB) return false;
  if(a.price_aed&&b.price_aed) return Math.abs(a.price_aed-b.price_aed)/Math.max(a.price_aed,b.price_aed)<=0.05;
  return true;
}

export async function POST(){
  try{
    await clearDuplicateGroups();
    const listings=await listListings();
    for(const l of listings){
      if (typeof l.notes === "string" && l.notes.startsWith("Extraction failed:")) continue;
      let flags;
      try {
        flags=await llmJson(
          {system:SUMMARY_FLAG_SYSTEM,messages:[{role:"user",content:JSON.stringify(l)}],max_tokens:4000,responseSchema:SUMMARY_FLAG_RESPONSE_SCHEMA},
          (data)=>SummaryFlagSchema.parse(data),
          `summary and follow-up for listing ${l.id}`,
        );
      } catch {
        const missing=requiredMissing(l); const s=summary(l);
        flags={
          ...s,
          missing_fields:missing,
          follow_up_en:missing.length?`Template fallback: Could you please confirm the ${missing.join(", ")} for this ${l.asset_type?.replace(/_/g," ")||"listing"}?`:null,
          follow_up_ar:missing.length?"صياغة احتياطية بالقالب: يرجى التكرم بتزويدنا بالمعلومات الناقصة عن هذا العرض.":null,
        };
        flags.summary_en=`Template fallback: ${flags.summary_en}`;
        flags.summary_ar=`صياغة احتياطية بالقالب: ${flags.summary_ar}`;
      }
      await updateListing(l.id,{...flags});
    }

    const updated=await listListings();
    const merged=new Set<number>(); let groups=0;
    for(let i=0;i<updated.length;i++) for(let j=i+1;j<updated.length;j++){
      const a=updated[i],b=updated[j]; if(merged.has(a.id)||merged.has(b.id)||!closePair(a,b))continue;
      let same=true, reason="Cheap match: asset type, location, size and price matched within 5%.";
      try{
        const result=await llmJson({system:DEDUPE_SYSTEM,messages:[{role:"user",content:JSON.stringify([a,b])}],max_tokens:4000,responseSchema:DEDUPE_RESPONSE_SCHEMA},(d)=>DedupeSchema.parse(d),`dedupe ${a.id}/${b.id}`);
        same=result.same_property; reason=result.reason;
      }catch{same=false;}
      if(same){
        const canonical=merged.has(a.id)?b:a;
        const sources=[a,b].map(x=>x.id);
        await addDuplicateGroup({canonical_listing_id:canonical.id,reason,source_listing_ids:sources});
        await updateListing(a.id,{duplicate_group_id:groups+1}); await updateListing(b.id,{duplicate_group_id:groups+1});
        merged.add(a.id);merged.add(b.id);groups++;
      }
    }
    return NextResponse.json({analyzed:updated.length,duplicate_groups:groups,missing_fields:updated.reduce((n:any,l:any)=>n+(l.asset_type?requiredMissing(l).length:0),0)});
  }catch(err){return NextResponse.json({error:err instanceof Error?err.message:"Analysis failed"},{status:500});}
}
