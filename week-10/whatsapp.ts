import { onWhatsAppMessage } from "./whatsapp-handler.ts";
import { makeMailer } from "../week-11/mailer.ts";
import { services,closeServices } from "../week-9/final-services.ts";
import { validUser } from "./state.ts";
async function main(){
  const [user,message,...extra] = process.argv.slice(2);
  if(!user||!validUser(user)||!message||extra.length)throw Error('Usage: npx.cmd tsx week-10/whatsapp.ts "sender-id" "message"');
  console.log(await onWhatsAppMessage(message,user,services,makeMailer()));
}
main().catch(()=>{console.error("Could not start the IDX assistant. Check local setup and arguments.");process.exitCode=1;}).finally(()=>closeServices());
