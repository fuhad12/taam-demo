import path from "path";
import fs from "fs";
import initSqlJs from "sql.js";

const dataPath = path.join(process.cwd(), "data", "raw_messages.json");
const sqlitePath = process.env.TAMM_DEMO_DB_PATH || path.join(process.cwd(), "data", "tamm_demo.db");
let sqliteDb: any = null;

async function openSQLite() {
  return null;
}

function execSql(sql: string, params: any[] = []) {
  if (!sqliteDb) return;
  const stmt = sqliteDb.prepare(sql);
  try { stmt.bind(params); stmt.step(); } finally { stmt.free(); }
}

async function persistSQLite() {
  const SQL = await initSqlJs({ locateFile: (file) => path.join(process.cwd(), "node_modules", "sql.js", "dist", file) });
  const db = fs.existsSync(sqlitePath)
    ? new SQL.Database(new Uint8Array(fs.readFileSync(sqlitePath)))
    : new SQL.Database();

  db.run(`
    CREATE TABLE IF NOT EXISTS raw_messages(id INTEGER PRIMARY KEY,sender TEXT,group_name TEXT,text TEXT,language TEXT,timestamp TEXT,media_type TEXT,media_id TEXT,media_status TEXT,created_at TEXT);
    CREATE TABLE IF NOT EXISTS listings(id INTEGER PRIMARY KEY,source_message_id INTEGER,asset_type TEXT,emirate TEXT,location TEXT,keys INTEGER,units INTEGER,yield_pct REAL,price_aed INTEGER,contact TEXT,notes TEXT,confidence REAL,summary_en TEXT,summary_ar TEXT,missing_fields TEXT,follow_up_en TEXT,follow_up_ar TEXT,duplicate_group_id INTEGER,created_at TEXT);
    CREATE TABLE IF NOT EXISTS briefs(id INTEGER PRIMARY KEY,buyer_summary TEXT,criteria TEXT,matches TEXT,outreach TEXT,transcript TEXT,red_flags TEXT,recommended_next_step TEXT,created_at TEXT);
    CREATE TABLE IF NOT EXISTS duplicate_groups(id INTEGER PRIMARY KEY,canonical_listing_id INTEGER,reason TEXT,source_listing_ids TEXT,created_at TEXT);
    CREATE TABLE IF NOT EXISTS buyer_briefs(id INTEGER PRIMARY KEY,buyer_name TEXT,buyer_type TEXT,region TEXT,asset_class TEXT,emirate TEXT,budget_aed_min INTEGER,budget_aed_max INTEGER,target_yield_pct REAL,min_keys INTEGER,requirements_en TEXT,requirements_ar TEXT,created_at TEXT);
    CREATE TABLE IF NOT EXISTS prospects(id INTEGER PRIMARY KEY,org_name TEXT,prospect_type TEXT,region TEXT,interest_note TEXT,source_type TEXT,source_url TEXT,status TEXT,discovered_at TEXT);
    CREATE TABLE IF NOT EXISTS contacts(id INTEGER PRIMARY KEY,prospect_id INTEGER,channel TEXT,consent_status TEXT,consent_source TEXT,consent_date TEXT,notes TEXT);
    CREATE TABLE IF NOT EXISTS outreach_drafts(id INTEGER PRIMARY KEY,prospect_id INTEGER,listing_id INTEGER,channel TEXT,message_en TEXT,message_ar TEXT,status TEXT,reason TEXT,created_at TEXT);
    CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY,actor TEXT,action TEXT,entity TEXT,entity_id INTEGER,details TEXT,created_at TEXT);
  `);

  const rawColumns = new Set((db.exec("PRAGMA table_info(raw_messages)")[0]?.values || []).map((row: any[]) => row[1]));
  if (!rawColumns.has("media_id")) db.run("ALTER TABLE raw_messages ADD COLUMN media_id TEXT");
  if (!rawColumns.has("media_status")) db.run("ALTER TABLE raw_messages ADD COLUMN media_status TEXT");

  const insert = (sql: string, params: any[]) => {
    const stmt=db.prepare(sql);
    try{stmt.bind(params.map((value) => value === undefined ? null : value));stmt.step();}
    finally{stmt.free();}
  };
  db.run("DELETE FROM raw_messages"); for(const r of rawMessages) insert("INSERT INTO raw_messages(id,sender,group_name,text,language,timestamp,media_type,media_id,media_status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)",[r.id,r.sender,r.group_name,r.text,r.language,r.timestamp||null,r.media_type||null,r.media_id||null,r.media_status||null,r.created_at||null]);
  db.run("DELETE FROM listings"); for(const l of listings) insert("INSERT INTO listings VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",[l.id,l.source_message_id,l.asset_type,l.emirate,l.location,l.keys,l.units,l.yield_pct,l.price_aed,l.contact,l.notes,l.confidence,l.summary_en||"",l.summary_ar||"",JSON.stringify(l.missing_fields||[]),l.follow_up_en,l.follow_up_ar,l.duplicate_group_id,l.created_at||null]);
  db.run("DELETE FROM briefs"); for(const b of briefs) insert("INSERT INTO briefs VALUES(?,?,?,?,?,?,?,?,?)",[b.id,b.buyer_summary,typeof b.criteria=== "string"?b.criteria:JSON.stringify(b.criteria||{}),typeof b.matches=== "string"?b.matches:JSON.stringify(b.matches||{matches:[]}),b.outreach,typeof b.transcript=== "string"?b.transcript:JSON.stringify(b.transcript||[]),typeof b.red_flags=== "string"?b.red_flags:JSON.stringify(b.red_flags||[]),b.recommended_next_step||"",b.created_at||null]);
  db.run("DELETE FROM duplicate_groups"); for(const d of duplicateGroups) insert("INSERT INTO duplicate_groups VALUES(?,?,?,?,?)",[d.id,d.canonical_listing_id,d.reason,JSON.stringify(d.source_listing_ids||[]),d.created_at||null]);
  db.run("DELETE FROM buyer_briefs"); for(const b of buyerBriefs) insert("INSERT INTO buyer_briefs VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",[b.id,b.buyer_name,b.buyer_type,b.region,b.asset_class,b.emirate,b.budget_aed_min,b.budget_aed_max,b.target_yield_pct,b.min_keys,b.requirements_en,b.requirements_ar,b.created_at||null]);
  db.run("DELETE FROM prospects"); for(const p of prospects) insert("INSERT INTO prospects VALUES(?,?,?,?,?,?,?,?,?)",[p.id,p.org_name,p.prospect_type,p.region,p.interest_note,p.source_type,p.source_url,p.status||"new",p.discovered_at||null]);
  db.run("DELETE FROM contacts"); for(const c of contacts) insert("INSERT INTO contacts VALUES(?,?,?,?,?,?,?)",[c.id,c.prospect_id,c.channel,c.consent_status,c.consent_source,c.consent_date,c.notes]);
  db.run("DELETE FROM outreach_drafts"); for(const d of outreachDrafts) insert("INSERT INTO outreach_drafts VALUES(?,?,?,?,?,?,?,?,?)",[d.id,d.prospect_id,d.listing_id,d.channel,d.message_en,d.message_ar,d.status,d.reason||null,d.created_at||null]);
  db.run("DELETE FROM audit_log"); for(const a of auditLog) insert("INSERT INTO audit_log VALUES(?,?,?,?,?,?,?)",[a.id,a.actor,a.action,a.entity,a.entity_id,typeof a.details=== "string"?a.details:JSON.stringify(a.details||{}),a.created_at||null]);

  fs.mkdirSync(path.dirname(sqlitePath),{recursive:true});
  fs.writeFileSync(sqlitePath,Buffer.from(db.export()));
  db.close();
}

let rawMessages: any[] = [];
let listings: any[] = [];
let briefs: any[] = [];
let buyerBriefs: any[] = [];
let prospects: any[] = [];
let contacts: any[] = [];
let duplicateGroups: any[] = [];
let outreachDrafts: any[] = [];
let auditLog: any[] = [];
let initialized = false;

export async function initDB(): Promise<void> {
  if (initialized) return;
  await loadSQLite();
  if (rawMessages.length === 0) {
    try {
      const data = JSON.parse(fs.readFileSync(dataPath, "utf-8"));
      rawMessages = data.map((m: any, i: number) => ({ id:i+1, ...m, created_at:new Date().toISOString() }));
    } catch {}
  }
  if (buyerBriefs.length) buyerBriefsSeeded=true;
  if (prospects.length) prospectsSeeded=true;
  if (contacts.length) contactsSeeded=true;
  seedExtendedData();
  initialized = true;
  await persistSQLite();
}

let legacyRawMessages: any[] = [];
let legacyListings: any[] = [];
let legacyBriefs: any[] = [];
let legacyBuyerBriefs: any[] = [];
let legacyProspects: any[] = [];
let legacyContacts: any[] = [];
let legacyDuplicateGroups: any[] = [];
let legacyOutreachDrafts: any[] = [];
let legacyAuditLog: any[] = [];
let legacyInitialized = false;

export async function legacyInitDB(): Promise<void> {
  if (legacyInitialized) return;
  try {
    const data = JSON.parse(fs.readFileSync(dataPath, "utf-8"));
    legacyRawMessages = data.map((m: any, i: number) => ({ id:i+1, ...m, created_at:new Date().toISOString() }));
  } catch {}
  legacyInitialized = true;
  seedExtendedData();
  return;
}

// ----- raw_messages -----
export async function insertRawMessage(msg: {
  sender: string;
  group_name: string;
  text: string;
  language: string;
}) {
  await initDB();
  const id =
    rawMessages.length > 0
      ? Math.max(...rawMessages.map((m: any) => m.id)) + 1
      : 1;
  rawMessages.push({ id, ...msg, created_at: new Date().toISOString() });
  await persistSQLite();
  return id;
}

export async function listRawMessages() {
  await initDB();
  return [...rawMessages].sort((a: any, b: any) => b.id - a.id);
}

export async function getRawMessage(id: number) {
  await initDB();
  return rawMessages.find((m: any) => m.id === id);
}

export async function countRawMessages() {
  await initDB();
  return rawMessages.length;
}

export async function clearRawMessages() {
  rawMessages = [];
  listings = [];
  briefs = [];
  await persistSQLite();
}

export async function replaceRawMessages(messages: any[]) {
  await initDB();
  rawMessages = messages.map((m, i) => ({
    id: i + 1,
    sender: m.sender || "Unknown sender",
    group_name: "Imported broker chat",
    text: m.text || "",
    language: m.language || "mixed",
    timestamp: m.timestamp,
    media_type: m.media_type,
    media_id: m.media_id,
    media_status: m.media_status,
    created_at: new Date().toISOString(),
  }));
  listings = [];
  await persistSQLite();
  return rawMessages.length;
}

// ----- listings -----
export async function insertListing(listing: {
  source_message_id: number;
  asset_type: string | null;
  emirate: string | null;
  location: string | null;
  keys: number | null;
  units: number | null;
  yield_pct: number | null;
  price_aed: number | null;
  contact: string | null;
  notes: string | null;
  confidence: number;
}) {
  await initDB();
  const id =
    listings.length > 0 ? Math.max(...listings.map((l: any) => l.id)) + 1 : 1;
  const entry = { id, ...listing, created_at: new Date().toISOString() };
  listings.push(entry);
  await persistSQLite();
  return id;
}

export async function listListings() {
  await initDB();
  return [...listings].sort((a: any, b: any) => b.id - a.id);
}

export async function clearListings() {
  listings = [];
  await persistSQLite();
}

export async function countListings() {
  await initDB();
  return listings.length;
}

export async function updateListing(id: number, patch: any) {
  await initDB();
  const index = listings.findIndex((listing: any) => listing.id === id);
  if (index >= 0) listings[index] = { ...listings[index], ...patch };
  await persistSQLite();
  return listings[index] || null;
}

// ----- briefs -----
export async function insertBrief(brief: {
  buyer_summary: string;
  criteria: Record<string, unknown>;
  matches: Record<string, unknown>;
  outreach: Record<string, unknown> | null;
  transcript: unknown;
  red_flags?: string[];
  recommended_next_step?: string;
}) {
  await initDB();
  const id =
    briefs.length > 0 ? Math.max(...briefs.map((b: any) => b.id)) + 1 : 1;
  briefs.push({
    id,
    buyer_summary: brief.buyer_summary,
    criteria: JSON.stringify(brief.criteria),
    matches: JSON.stringify(brief.matches),
    outreach: brief.outreach ? JSON.stringify(brief.outreach) : null,
    transcript: JSON.stringify(brief.transcript),
    red_flags: JSON.stringify(brief.red_flags ?? []),
    recommended_next_step: brief.recommended_next_step ?? "",
    created_at: new Date().toISOString(),
  });
  await persistSQLite();
  return id;
}

export async function getBrief(id: number) {
  await initDB();
  const brief = briefs.find((b: any) => b.id === id);
  if (!brief) return null;
  return {
    ...brief,
    criteria:
      typeof brief.criteria === "string"
        ? JSON.parse(brief.criteria)
        : brief.criteria,
    matches:
      typeof brief.matches === "string"
        ? JSON.parse(brief.matches)
        : brief.matches,
    outreach:
      typeof brief.outreach === "string"
        ? JSON.parse(brief.outreach)
        : brief.outreach,
    transcript:
      typeof brief.transcript === "string"
        ? JSON.parse(brief.transcript)
        : brief.transcript,
    red_flags:
      typeof brief.red_flags === "string"
        ? JSON.parse(brief.red_flags)
        : brief.red_flags ?? [],
  };
}

export async function listBriefs() {
  await initDB();
  return Promise.all(briefs.map(async (b: any) => getBrief(b.id)));
}

export async function updateBriefOutreach(id: number, outreach: any) {
  await initDB();
  const idx = briefs.findIndex((b: any) => b.id === id);
  if (idx >= 0) briefs[idx].outreach = JSON.stringify(outreach);
  await persistSQLite();
}

export async function updateBriefMatches(id: number, matches: any) {
  await initDB();
  const idx = briefs.findIndex((b: any) => b.id === id);
  if (idx >= 0) briefs[idx].matches = JSON.stringify(matches);
  await persistSQLite();
}

export async function clearBriefs() {
  briefs = [];
  await persistSQLite();
}

// ----- buyer briefs, prospects, and contacts -----
let buyerBriefsSeeded = false;
let prospectsSeeded = false;
let contactsSeeded = false;

function seedExtendedData() {
  if (buyerBriefsSeeded && prospectsSeeded && contactsSeeded) return;

  if (!buyerBriefsSeeded) {
    buyerBriefs = [
      { id:1,buyer_name:"Noor Capital Partners",buyer_type:"private",region:"UAE",asset_class:"hotel",emirate:"Dubai",budget_aed_min:80000000,budget_aed_max:180000000,target_yield_pct:7,min_keys:80,requirements_en:"Seeking a 3-5 star Dubai hotel with stable yield.",requirements_ar:"يبحث عن فندق من ثلاث إلى خمس نجوم في دبي بعائد مستقر." },
      { id:2,buyer_name:"Summit Private Office",buyer_type:"private",region:"GCC",asset_class:"residential_building",emirate:"Dubai",budget_aed_min:45000000,budget_aed_max:120000000,target_yield_pct:6,min_keys:null,requirements_en:"Residential whole building with established tenancy.",requirements_ar:"مبنى سكني كامل بمستأجرين قائمين." },
      { id:3,buyer_name:"Al Joud Family Office",buyer_type:"family_office",region:"GCC",asset_class:"hotel",emirate:"Dubai",budget_aed_min:150000000,budget_aed_max:350000000,target_yield_pct:8,min_keys:150,requirements_en:"Large operating hotel or hospitality asset.",requirements_ar:"فندق تشغيلي كبير أو أصل ضيافة." },
      { id:4,buyer_name:"Atlas Crescent Office",buyer_type:"family_office",region:"Europe",asset_class:"land",emirate:"Abu Dhabi",budget_aed_min:40000000,budget_aed_max:100000000,target_yield_pct:null,min_keys:null,requirements_en:"High-quality zoned land with clear planning potential.",requirements_ar:"أرض مخططة بعناية ذات إمكانات تطوير واضحة." },
      { id:5,buyer_name:"Blue Sky Hospitality Fund",buyer_type:"hospitality_fund",region:"GCC",asset_class:"hotel",emirate:"Dubai",budget_aed_min:100000000,budget_aed_max:300000000,target_yield_pct:7.5,min_keys:120,requirements_en:"Branded or independent hotel in a prime Dubai location.",requirements_ar:"فندق مستقل أو يحمل علامة تجارية في موقع مميز بدبي." },
      { id:6,buyer_name:"Meridian Stay Fund",buyer_type:"hospitality_fund",region:"Europe",asset_class:"commercial_building",emirate:"Dubai",budget_aed_min:60000000,budget_aed_max:150000000,target_yield_pct:6.5,min_keys:null,requirements_en:"Commercial whole building with strong rental visibility.",requirements_ar:"مبنى تجاري كامل بهوضوح في العوائد الإيجارية." },
    ];
    buyerBriefsSeeded = true;
  }

  if (!prospectsSeeded) {
    prospects = [
      {id:1,org_name:"Gulf Horizon Hospitality",prospect_type:"hospitality_fund",region:"GCC",interest_note:"Expanding in premium Dubai hotels.",source_type:"annual_report",source_url:"https://example.com/gulf-horizon/report",status:"new"},
      {id:2,org_name:"Cedar Family Capital",prospect_type:"family_office",region:"UAE",interest_note:"Direct real estate mandate across UAE.",source_type:"company_website",source_url:"https://example.com/cedar-capital",status:"new"},
      {id:3,org_name:"Northstar Stay Group",prospect_type:"hospitality_fund",region:"Europe",interest_note:"Three- to five-star hotel acquisitions.",source_type:"press_release",source_url:"https://example.com/northstar/press",status:"new"},
      {id:4,org_name:"Desert Pearl Investments",prospect_type:"family_office",region:"GCC",interest_note:"Residential whole-building opportunities.",source_type:"public_registry",source_url:"https://example.com/desert-pearl/registry",status:"new"},
      {id:5,org_name:"Atlas Urban Developments",prospect_type:"developer",region:"UAE",interest_note:"Zoned land and mixed-use development.",source_type:"company_website",source_url:"https://example.com/atlas-urban",status:"new"},
      {id:6,org_name:"Redwood Lodging Partners",prospect_type:"hospitality_fund",region:"Europe",interest_note:"Focused on Dubai and Abu Dhabi hotels.",source_type:"annual_report",source_url:"https://example.com/redwood/report",status:"new"},
      {id:7,org_name:"Saffron Private Office",prospect_type:"family_office",region:"GCC",interest_note:"Income-producing whole buildings.",source_type:"company_website",source_url:"https://example.com/saffron-office",status:"new"},
      {id:8,org_name:"Canopy Hotel Ventures",prospect_type:"hospitality_fund",region:"Middle East",interest_note:"Boutique and limited-service hotel deals.",source_type:"press_release",source_url:"https://example.com/canopy/press",status:"new"},
      {id:9,org_name:"Emirates Ridge Capital",prospect_type:"private_investor",region:"UAE",interest_note:"Long-term commercial real estate mandate.",source_type:"public_registry",source_url:"https://example.com/emirates-ridge",status:"new"},
      {id:10,org_name:"Majlis Real Assets",prospect_type:"family_office",region:"GCC",interest_note:"Land and operating real estate in the UAE.",source_type:"annual_report",source_url:"https://example.com/majlis/report",status:"new"},
    ];
    prospectsSeeded = true;
  }

  if (!contactsSeeded) {
    contacts = prospects.map((p, i) => ({
      id:i+1, prospect_id:p.id,
      channel:i%3===0?"email":i%3===1?"linkedin":"whatsapp",
      consent_status:i===2?"opted_out":i===4||i===7?"none":"opted_in",
      consent_source:i===2?"Prospect requested no investment updates":i===4||i===7?null:"met at fictional event; agreed to receive investment updates",
      consent_date:i===2||i===4||i===7?null:"2026-11-15", notes:"Demo fiction",
    }));
    contactsSeeded = true;
  }
}

export async function listBuyerBriefs(){await initDB();seedExtendedData();return buyerBriefs.map(b=>({...b}));}
export async function getBuyerBrief(id:number){await initDB();seedExtendedData();return buyerBriefs.find(b=>b.id===id)||null;}
export async function listProspects(){await initDB();seedExtendedData();return prospects.map(p=>({...p}));}
export async function listContacts(){await initDB();seedExtendedData();return contacts.map(c=>({...c}));}
export async function listDuplicateGroups(){await initDB();return duplicateGroups.map(d=>({...d}));}
export async function addDuplicateGroup(group:any){await initDB();const id=duplicateGroups.length?Math.max(...duplicateGroups.map(d=>d.id))+1:1;duplicateGroups.push({id,...group,created_at:new Date().toISOString()});await persistSQLite();return id;}
export async function clearDuplicateGroups(){duplicateGroups=[];await persistSQLite();}
export async function listOutreachDrafts(){await initDB();return outreachDrafts.map(d=>({...d}));}
export async function insertOutreachDraft(draft:any){await initDB();const id=outreachDrafts.length?Math.max(...outreachDrafts.map(d=>d.id))+1:1;outreachDrafts.push({id,...draft,created_at:new Date().toISOString()});await persistSQLite();return id;}
export async function updateOutreachDraft(id:number, patch:any){await initDB();const idx=outreachDrafts.findIndex(d=>d.id===id);if(idx>=0)outreachDrafts[idx]={...outreachDrafts[idx],...patch};await persistSQLite();}
export async function addAudit(actor:string,action:string,entity:string,entityId:number,details:any){await initDB();const id=auditLog.length?Math.max(...auditLog.map(a=>a.id))+1:1;auditLog.push({id,actor,action,entity,entity_id:entityId,details,created_at:new Date().toISOString()});await persistSQLite();return id;}
export async function listAudit(){await initDB();return auditLog.map(a=>({...a}));}
export async function resetDemoData() {
  await initDB();
  try {
    const data = JSON.parse(fs.readFileSync(dataPath, "utf-8"));
    rawMessages = data.map((m: any, i: number) => ({ id:i+1, ...m, created_at:new Date().toISOString() }));
  } catch { rawMessages=[]; }
  listings=[]; briefs=[]; duplicateGroups=[]; outreachDrafts=[]; auditLog=[];
  buyerBriefs=[]; prospects=[]; contacts=[];
  buyerBriefsSeeded=false; prospectsSeeded=false; contactsSeeded=false;
  seedExtendedData();
  await persistSQLite();
}

async function loadSQLite() {
  if (!fs.existsSync(sqlitePath)) return;
  const SQL = await initSqlJs({ locateFile: (file) => path.join(process.cwd(), "node_modules", "sql.js", "dist", file) });
  const db = new SQL.Database(new Uint8Array(fs.readFileSync(sqlitePath)));
  const rawColumns = new Set((db.exec("PRAGMA table_info(raw_messages)")[0]?.values || []).map((row: any[]) => row[1]));
  if (!rawColumns.has("media_id")) db.run("ALTER TABLE raw_messages ADD COLUMN media_id TEXT");
  if (!rawColumns.has("media_status")) db.run("ALTER TABLE raw_messages ADD COLUMN media_status TEXT");
  const rows = (sql:string) => db.exec(sql)[0]?.values || [];
  const rawRows=rows("SELECT id,sender,group_name,text,language,timestamp,media_type,media_id,media_status,created_at FROM raw_messages");
  rawMessages=rawRows.map((r:any[])=>({id:r[0],sender:r[1],group_name:r[2],text:r[3],language:r[4],timestamp:r[5]||undefined,media_type:r[6]||undefined,media_id:r[7]||undefined,media_status:r[8]||undefined,created_at:r[9]}));
  const listingRows=rows("SELECT id,source_message_id,asset_type,emirate,location,keys,units,yield_pct,price_aed,contact,notes,confidence,summary_en,summary_ar,missing_fields,follow_up_en,follow_up_ar,duplicate_group_id,created_at FROM listings");
  listings=listingRows.map((r:any[])=>({id:r[0],source_message_id:r[1],asset_type:r[2],emirate:r[3],location:r[4],keys:r[5],units:r[6],yield_pct:r[7],price_aed:r[8],contact:r[9],notes:r[10],confidence:r[11],summary_en:r[12]||"",summary_ar:r[13]||"",missing_fields:JSON.parse(r[14]||"[]"),follow_up_en:r[15]||null,follow_up_ar:r[16]||null,duplicate_group_id:r[17]||null,created_at:r[18]}));
  const briefRows=rows("SELECT id,buyer_summary,criteria,matches,outreach,transcript,red_flags,recommended_next_step,created_at FROM briefs");
  briefs=briefRows.map((r:any[])=>({id:r[0],buyer_summary:r[1],criteria:JSON.parse(r[2]||"{}"),matches:JSON.parse(r[3]||"{\"matches\":[]}"),outreach:r[4]?JSON.parse(r[4]):null,transcript:JSON.parse(r[5]||"[]"),red_flags:JSON.parse(r[6]||"[]"),recommended_next_step:r[7]||"",created_at:r[8]}));
  const duplicateRows=rows("SELECT id,canonical_listing_id,reason,source_listing_ids,created_at FROM duplicate_groups");
  duplicateGroups=duplicateRows.map((r:any[])=>({id:r[0],canonical_listing_id:r[1],reason:r[2],source_listing_ids:JSON.parse(r[3]||"[]"),created_at:r[4]}));
  const buyerRows=rows("SELECT id,buyer_name,buyer_type,region,asset_class,emirate,budget_aed_min,budget_aed_max,target_yield_pct,min_keys,requirements_en,requirements_ar,created_at FROM buyer_briefs");
  buyerBriefs=buyerRows.map((r:any[])=>({id:r[0],buyer_name:r[1],buyer_type:r[2],region:r[3],asset_class:r[4],emirate:r[5],budget_aed_min:r[6],budget_aed_max:r[7],target_yield_pct:r[8],min_keys:r[9],requirements_en:r[10],requirements_ar:r[11],created_at:r[12]}));
  const prospectRows=rows("SELECT id,org_name,prospect_type,region,interest_note,source_type,source_url,status,discovered_at FROM prospects");
  prospects=prospectRows.map((r:any[])=>({id:r[0],org_name:r[1],prospect_type:r[2],region:r[3],interest_note:r[4],source_type:r[5],source_url:r[6],status:r[7]||"new",discovered_at:r[8]}));
  const contactRows=rows("SELECT id,prospect_id,channel,consent_status,consent_source,consent_date,notes FROM contacts");
  contacts=contactRows.map((r:any[])=>({id:r[0],prospect_id:r[1],channel:r[2],consent_status:r[3],consent_source:r[4],consent_date:r[5],notes:r[6]}));
  const draftRows=rows("SELECT id,prospect_id,listing_id,channel,message_en,message_ar,status,reason,created_at FROM outreach_drafts");
  outreachDrafts=draftRows.map((r:any[])=>({id:r[0],prospect_id:r[1],listing_id:r[2],channel:r[3],message_en:r[4],message_ar:r[5],status:r[6],reason:r[7],created_at:r[8]}));
  const auditRows=rows("SELECT id,actor,action,entity,entity_id,details,created_at FROM audit_log");
  auditLog=auditRows.map((r:any[])=>({id:r[0],actor:r[1],action:r[2],entity:r[3],entity_id:r[4],details:JSON.parse(r[5]||"{}"),created_at:r[6]}));
  db.close();
}
