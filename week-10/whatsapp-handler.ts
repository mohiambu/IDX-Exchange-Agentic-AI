import { withState } from "./state.ts";
import { orchestrateFinal } from "../week-9/final-orchestrator.ts";
import type { Services } from "../week-9/final-types.ts";
import { approveDraft, cancelDraft, createDraft, draftContent, preview, isEmail } from "../week-11/email-agent.ts";
import type { Mailer } from "../week-11/email-agent.ts";

/** Channel-neutral handler; OpenClaw supplies the sender identity and typing indicator. */
export async function onWhatsAppMessage(message:string,userId:string,services:Services,mailer:Mailer, directory?:string):Promise<string>{
  const q=message.trim();
  if(!q || q.length>1500)return "Please send a question of 1–1,500 characters.";
  try{
    return await withState(userId,async (state,persist)=>{
      if(/^APPROVE\b/i.test(q))return approveDraft(state.drafts,userId,q,mailer,persist);
      const cancel=q.match(/^CANCEL ([A-F0-9]{12})$/);
      if(cancel)return cancelDraft(state.drafts,userId,cancel[1]);
      if(/^cancel\b/i.test(q))return "Use CANCEL followed by the exact draft ID.";
      if(/^drafts?$/i.test(q)){
        const d=state.drafts.findLast(d=>d.status==="pending_approval");
        return d?preview(d):"There is no pending draft.";
      }
      if(/\b(?:send|approve)\b/i.test(q)&&/\bemail\b/i.test(q)&&!/^draft\b/i.test(q))
        return "I cannot send email without reviewing a draft. Ask me to draft an email, then use its exact approval command.";
      if(/^draft\b/i.test(q)&&/\b(?:email|report|alert|digest|summary)\b/i.test(q)){
        const recipient=q.match(/\bto\s+(\S+@\S+)\s*$/i)?.[1];
        if(!recipient||!isEmail(recipient))return "End the draft request with 'to' followed by one email address.";
        mailer.validate(recipient);
        const content=await draftContent(q,state.conversation,services);
        return preview(createDraft(userId,recipient,content.subject,content.body,mailer.mode,state.drafts));
      }
      return await orchestrateFinal(q,state.conversation,services);
    },directory);
  }catch(e){
    // Only known validation errors are returned. Never expose stacks, SQL, passwords or provider payloads.
    const msg=e instanceof Error?e.message:"";
    if(/^(?:City not found:|Budget must|Another request|Provide one|Recipient is not|Live email credentials|Specify a city|No historical market data|Find properties and use|Find or recommend properties|Email mode|Invalid sender|A city is required)/.test(msg)) return msg;
    return "Sorry, the request could not be completed. Check the local database, embedding index, or email configuration and try again.";
  }
}
