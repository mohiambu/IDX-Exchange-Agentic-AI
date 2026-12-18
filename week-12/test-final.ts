import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { onWhatsAppMessage } from "../week-10/whatsapp-handler.ts";
import { createDraft, approveDraft, cancelDraft } from "../week-11/email-agent.ts";
import type { Draft,Mailer } from "../week-11/email-agent.ts";
import type { Listing, Services, Filters } from "../week-9/final-types.ts";

const l:Listing={id:"123",address:"Example Road",city:"Irvine",type:"Condominium",price:600000,beds:2,baths:2,sqft:900,photos:5};
let lastFilters:Filters={};let calls=0;let seenTarget:Listing|undefined;
const svc:Services={
  city:async name=>["Irvine","Pasadena"].find(x=>x.toLowerCase()===name.toLowerCase()),
  search:async f=>{calls++;lastFilters=f;return [l];},
  market:async city=>({latestDate:"2026-09-16",soldCount:10,medianPrice:650000,averagePrice:700000,averagePricePerSqft:700,averageDaysOnMarket:25,listToClosePercent:98,monthlyTrend:[{month:"2026-09",soldCount:10,averagePrice:700000}]}),
  recommend:async (_text,_filters,target)=>{seenTarget=target;return {indexed:100,results:[{...l,id:"456",score:.7,comps:{count:4,estimate:580000,deltaPercent:3.4,through:"2026-09-16"}}]};},
  knowledge:async q=>"DOM = Days on Market [test fixture]",
  comps:async _=>({count:5,estimate:590000,deltaPercent:1.7,through:"2026-09-16"})
};
let sends=0;
const dry:Mailer={mode:"dry-run",validate:()=>{},send:async()=>{throw Error("Dry-run must never send");}};
const mockLive:Mailer={mode:"live",validate:()=>{},send:async()=>{sends++;}};
async function main(){
const dir=await mkdtemp(join(tmpdir(),"idx-final-test-"));
const request=(user:string,msg:string, mailer:Mailer=dry)=>onWhatsAppMessage(msg,user,svc,mailer,dir);
let passed=0;
function check(label:string,condition:unknown){assert.ok(condition,label);console.log("PASS:",label);passed++;}
try{
  let r=await request("sender-a","Find 2 bedroom condos in Irvine under 800k and tell me whether prices are rising");
  check("Mixed query returns listings and market statistics",r.includes("Matching properties")&&r.includes("market report"));
  check("Structured filters retained",lastFilters.city==="Irvine"&&lastFilters.maxPrice===800000&&lastFilters.beds===2&&lastFilters.type==="Condominium");
  r=await request("sender-a","With 2 bathrooms");
  check("Follow-up restores filters across separate handler calls",lastFilters.city==="Irvine"&&lastFilters.maxPrice===800000&&lastFilters.baths===2);
  r=await request("sender-b","With 2 bathrooms");
  check("User isolation",r.includes("Which California city"));
  const before=calls;r=await request("sender-a","What is the median price in Irvine?");
  check("Market-only question does not search",calls===before&&r.includes("Median sale"));
  r=await request("sender-a","What does DOM mean?");
  check("Knowledge routing",r.includes("Days on Market"));
  r=await request("sender-a","Recommend a cozy cabin with mountain views");
  check("Semantic routing and comp assessment",r.includes("580,000")&&r.includes("100-listing"));
  r=await request("sender-a","Show similar listings like this");
  check("Similar-listing routing uses selected target",seenTarget?.id==="456");
  r=await request("sender-a","Draft a weekly market report for Irvine to demo@example.com");
  const id=r.match(/APPROVE ([A-F0-9]{12})/)?.[1]!;
  check("Market email draft contains body, ID and simulation mode",id&&r.includes("650,000")&&r.includes("DRY RUN"));
  r=await request("sender-b","APPROVE "+id);
  check("Other sender cannot approve",r.includes("No pending"));
  r=await request("sender-a","yes send email");
  check("Implicit consent refused",r.includes("cannot send"));
  r=await request("sender-a","APPROVE "+id);
  check("Explicit dry-run approval records no actual send",r.includes("no real email"));
  r=await request("sender-a","APPROVE "+id);
  check("Duplicate approval refused",r.includes("No pending"));
  r=await request("sender-a","Draft a weekly market report for Irvine to demo@example.com",mockLive);
  const liveId=r.match(/APPROVE ([A-F0-9]{12})/)?.[1]!;
  check("Live draft does not call mailer",liveId&&sends===0);
  r=await request("sender-a","APPROVE "+liveId,mockLive);
  check("Exact live approval invokes mocked transport once",r.includes("accepted by SMTP")&&sends===1);
  await request("sender-a","APPROVE "+liveId,mockLive);
  check("Repeat live approval does not call transport",sends===1);
  const drafts:Draft[]=[];
  const d=createDraft("a","a@example.com","Subject","Body","live",drafts,0);
  r=await approveDraft(drafts,"a","APPROVE "+d.id,mockLive,async()=>{},31*60*1000);
  check("Expired draft cannot be sent",r.includes("expired")&&sends===1);
  const d2=createDraft("a","a@example.com","Subject","Body","dry-run",drafts);
  r=await approveDraft(drafts,"a","APPROVE "+d2.id,mockLive,async()=>{});
  check("Changing dry-run to live requires another draft",r.includes("mode changed")&&sends===1);
  check("Cancellation works",cancelDraft(drafts,"a",d2.id).includes("cancelled"));
  const d3=createDraft("a","a@example.com","Subject","Body","live",drafts);
  r=await approveDraft(drafts,"a","APPROVE "+d3.id,{mode:"live",validate:()=>{},send:async()=>{throw Error("SMTP failure");}},async()=>{});
  check("Transport failure is not retried",d3.status==="failed"&&r.includes("No automatic retry"));
  console.log("\n"+passed+" checks passed (mock services; no actual SMTP, WhatsApp, database, or Gemini calls).");
}finally{await rm(dir,{recursive:true,force:true});}

}
main().catch(e=>{console.error(e);process.exitCode=1;});
