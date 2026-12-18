import { randomBytes } from "node:crypto";
import type { Conversation, Services } from "../week-9/final-types.ts";
import { formatListing, formatComps, formatMarket, parseFilters } from "../week-9/final-orchestrator.ts";
export type DraftStatus = "pending_approval" | "sending" | "sent" | "simulated" | "failed" | "cancelled" | "expired";
export type Draft = {
  id: string; user: string; to: string; subject: string; body: string; status: DraftStatus;
  createdAt: string; expiresAt: string; mode:"dry-run"|"live";
};
export type Mailer = { mode: "dry-run"|"live"; validate: (to:string)=>void; send: (draft:Readonly<Draft>)=>Promise<void> };
export const isEmail = (address:string) => address.length<=254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(address);
const expires = 30*60*1000;
export function createDraft(user:string,to:string,subject:string,body:string,mode:Mailer["mode"], drafts:Draft[], now=Date.now()) {
  if(!isEmail(to))throw Error("Provide one valid email address.");
  if(!subject || /[\r\n]/.test(subject) || subject.length>160)throw Error("Invalid subject.");
  if(!body.trim() || body.length>12000)throw Error("Email draft is empty or exceeds size limit.");
  // Cancel previous pending drafts, making the current preview unambiguous.
  for(const d of drafts) if(d.user===user&&d.status==="pending_approval") d.status="cancelled";
  const draft:Draft={id:randomBytes(6).toString("hex").toUpperCase(), user,to,subject,body,status:"pending_approval",createdAt:new Date(now).toISOString(),expiresAt:new Date(now+expires).toISOString(),mode};
  drafts.push(draft);return draft;
}
export function preview(d:Draft) {
  return [`*EMAIL DRAFT — ${d.mode==="live"?"REAL SEND if approved":"DRY RUN, no real email"}*`,`To: ${d.to}`,`Subject: ${d.subject}`,`Draft ID: ${d.id}`,"",d.body,"",`Expires: ${d.expiresAt}`,`To approve this exact draft, reply: APPROVE ${d.id}`,`To cancel: CANCEL ${d.id}`].join("\n");
}
export function cancelDraft(drafts:Draft[], user:string,id:string) {
  const d=drafts.find(x=>x.id===id&&x.user===user);
  if(!d||d.status!=="pending_approval")return "No pending draft with that ID in this session.";
  d.status="cancelled";return "Draft cancelled. No email sent.";
}
export async function approveDraft(drafts:Draft[],user:string,confirmation:string,mailer:Mailer,persist:()=>Promise<void>,now=Date.now()){
  // Only an exact command carrying the random ID can approve. No implicit consent.
  const id=confirmation.match(/^APPROVE ([A-F0-9]{12})$/)?.[1];
  if(!id) return "Approval requires the exact APPROVE command and draft ID shown in the preview.";
  const d=drafts.find(x=>x.id===id&&x.user===user);
  if(!d||d.status!=="pending_approval") return "No pending draft with that ID in this session. Nothing sent.";
  if(Date.parse(d.expiresAt)<=now){d.status="expired";await persist();return "Draft expired. Create and review a new draft. Nothing sent.";}
  if(d.mode!==mailer.mode)return "Email mode changed since preview. Create a new draft. Nothing sent.";
  mailer.validate(d.to);
  if(mailer.mode==="dry-run"){d.status="simulated";await persist();return "Approval recorded. DRY RUN: no real email was sent.";}
  // Persist before the outbound action. If interrupted, never automatically retry.
  d.status="sending";await persist();
  try {await mailer.send(Object.freeze({...d}));}
  catch {d.status="failed";await persist();return "SMTP did not confirm delivery. Check your sent mail before creating a new draft. No automatic retry.";}
  d.status="sent";await persist();
  return `Email accepted by SMTP for ${d.to}. Draft ${d.id} marked sent.`;
}
export async function draftContent(query:string, session:Conversation, services:Services) {
  const topic=query.replace(/\bto\s+[^\s]+@[^\s]+/i,"").trim();
  const isMarket=/\b(?:market|weekly report)\b/i.test(topic);
  if(isMarket){
    const filters=await parseFilters(topic,services);
    const city=filters.city||session.filters.city;
    if(!city)throw Error("Specify a city, e.g. draft a weekly market report for Irvine to your-address@example.com.");
    const report=await services.market(city);
    if(!report)throw Error("No historical market data for this city.");
    return {subject:`Weekly housing market report: ${city}`,body:`Hello,\n\n${formatMarket(city,report)}\n\nBest regards`};
  }
  if(/\b(?:listing alert|new listings)\b/i.test(topic)){
    if(!session.savedFilters?.city||!session.savedAt)throw Error("Find properties and use 'save search' before requesting a listing alert draft.");
    const matches=await services.search(session.savedFilters,session.savedAt);
    return {subject:`Listing alert: ${session.savedFilters.city}`,body:`Hello,\n\nListings with a contract date on or after the saved-search date (${session.savedAt.slice(0,10)}), in the locally loaded data. This is an on-demand check, not a live subscription.\n\n${matches.length?matches.slice(0,5).map(formatListing).join("\n\n"):"No newer matching listings found in the loaded dataset."}\n\nBest regards`};
  }
  if(!session.lastListings.length)throw Error("Find or recommend properties before drafting a property summary or recommendation digest.");
  const entries=await Promise.all(session.lastListings.slice(0,5).map(async(l,i)=>formatListing(l,i)+"\n"+formatComps(await services.comps(l))));
  return {subject:/\b(?:recommendation|digest)\b/i.test(topic)?"Property recommendation digest":"Property summary",body:"Hello,\n\nHere are the selected listings and comparable-sale estimates from our locally loaded dataset:\n\n"+entries.join("\n\n")+"\n\nPhoto counts are listed; request the official listing for photos and verify availability.\n\nBest regards"};
}
