import { NextResponse } from "next/server";
import { listOutreachDrafts, insertOutreachDraft, listProspects, listContacts, listListings, updateOutreachDraft, addAudit, listAudit } from "@/lib/db";

export async function GET(){
  let drafts=await listOutreachDrafts();
  if(drafts.length===0){
    const prospects=await listProspects(); const contacts=await listContacts(); const listings=await listListings();
    for(let i=0;i<Math.min(5,prospects.length);i++){
      const p=prospects[i]; const c=contacts.find((x:any)=>x.prospect_id===p.id)||{consent_status:"none",channel:"email"}; const listing=listings[i%Math.max(listings.length,1)];
      let status=c.consent_status=== "opted_in"?"pending_approval": "blocked_no_consent";
      await insertOutreachDraft({prospect_id:p.id,listing_id:listing?.id||null,channel:c.channel,message_en:`Dear ${p.org_name}, TAMM Real Estate would like to share a factual, off-market opportunity in Dubai for your review. If this is relevant, a senior advisor can share further context. Please reply if you prefer to opt out.`,message_ar:`السادة في ${p.org_name} المحترمين، يسر فريق عقارات تامم مشاركة فرصة عقارية مستقلة في السوق بدبي لمراجعتكم إن كانت تهمكم. يمكن لمستشارنا تقديم مزيد من التفاصيل عند الطلب. يرجى الرد إن كنت تفضل عدم الاستلام.`,status,reason:status=== "blocked_no_consent"?"No opted-in consent for this channel. Sample template for demo preview; not AI-generated.":"Consent verified. Sample template for demo preview; not AI-generated."});
    }
    drafts=await listOutreachDrafts();
  }
  const prospects=await listProspects();const contacts=await listContacts();const audit=await listAudit();
  return NextResponse.json({drafts,prospects,contacts,audit});
}

export async function POST(req:Request){
  try{
    const {id,action,message_en,message_ar}=await req.json();
    const drafts=await listOutreachDrafts();const draft=drafts.find((d:any)=>d.id===Number(id));if(!draft)return NextResponse.json({error:"Draft not found"},{status:404});
    const contacts=await listContacts();const consent=contacts.find((c:any)=>c.prospect_id===draft.prospect_id&&c.channel===draft.channel);
    if(action=== "approve"){
      if(draft.status=== "blocked_no_consent"||(consent?.consent_status!== "opted_in"))return NextResponse.json({error:"Blocked: channel has no opted-in consent. Draft cannot be approved."},{status:409});
      await updateOutreachDraft(draft.id,{status:"approved"});await addAudit("demo_advisor","approve","outreach_draft",draft.id,{prospect_id:draft.prospect_id,channel:draft.channel,consent_status:consent?.consent_status});
    }else if(action=== "reject"){
      await updateOutreachDraft(draft.id,{status:"rejected"});await addAudit("demo_advisor","reject","outreach_draft",draft.id,{prospect_id:draft.prospect_id});
    }else if(action=== "edit"){
      await updateOutreachDraft(draft.id,{message_en:message_en||draft.message_en,message_ar:message_ar||draft.message_ar,status:draft.status=== "blocked_no_consent"?"blocked_no_consent":"pending_approval"});await addAudit("demo_advisor","edit","outreach_draft",draft.id,{prospect_id:draft.prospect_id});
    }
    return NextResponse.json({ok:true,drafts:await listOutreachDrafts()});
  }catch(err){return NextResponse.json({error:err instanceof Error?err.message:"Action failed"},{status:500});}
}
