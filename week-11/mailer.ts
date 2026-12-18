import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import type { Mailer } from "./email-agent.ts";
import { isEmail } from "./email-agent.ts";
config({path:fileURLToPath(new URL("./.env",import.meta.url)),quiet:true});
export function makeMailer():Mailer {
  const mode=process.env.EMAIL_MODE||"dry-run";
  if(mode!=="dry-run"&&mode!=="live")throw Error("EMAIL_MODE must be dry-run or live.");
  const validate=(to:string)=>{
    if(!isEmail(to))throw Error("Invalid email recipient.");
    if(mode==="live"){
      const allowed=(process.env.EMAIL_ALLOWED_RECIPIENTS||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
      if(!allowed.includes(to.toLowerCase()))throw Error("Recipient is not explicitly allowlisted for live email.");
      if(!process.env.EMAIL_USER||!process.env.EMAIL_PASSWORD)throw Error("Live email credentials are not configured.");
    }
  };
  return {mode,validate,send:async draft=>{
    // A dry-run never contacts SMTP.
    if(mode!=="live"||draft.status!=="sending"||draft.mode!=="live")throw Error("Send requires a persisted, approval-gated live draft.");
    validate(draft.to);
    const {default:nodemailer}=await import("nodemailer");
    const transporter=nodemailer.createTransport({service:"gmail",auth:{user:process.env.EMAIL_USER,pass:process.env.EMAIL_PASSWORD},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000});
    try{
      const result=await transporter.sendMail({from:process.env.EMAIL_USER,to:draft.to,subject:draft.subject,text:draft.body});
      if(!result.accepted?.length)throw Error("SMTP did not accept recipient.");
    }finally{transporter.close();}
  }};
}
