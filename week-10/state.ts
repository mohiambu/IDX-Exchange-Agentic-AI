import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { freshConversation } from "../week-9/final-types.ts";
import type { Conversation } from "../week-9/final-types.ts";
import type { Draft } from "../week-11/email-agent.ts";

export type State = { conversation: Conversation; drafts: Draft[] };
const root = fileURLToPath(new URL("./.runtime/",import.meta.url));
export const validUser = (user: string) => /^[A-Za-z0-9+_.:@-]{1,120}$/.test(user);
export async function withState<T>(user: string, f: (state:State, persist:()=>Promise<void>)=>Promise<T>, directory=root) {
  if(!validUser(user)) throw Error("Invalid sender/session identifier.");
  await mkdir(directory,{recursive:true,mode:0o700});
  const key=createHash("sha256").update(user).digest("hex");
  const statePath=join(directory,key+".json"), lock=join(directory,key+".lock");
  try{await mkdir(lock,{mode:0o700});}catch(e){if((e as NodeJS.ErrnoException).code==="EEXIST")throw Error("Another request is processing for this session. Try again shortly.");throw e;}
  try{
    let state:State;
    try{state=JSON.parse(await readFile(statePath,"utf8"));}
    catch(e){if((e as NodeJS.ErrnoException).code!=="ENOENT")throw e;state={conversation:freshConversation(),drafts:[]};}
    const persist=async()=>{
      const temp=statePath+"."+randomUUID()+".tmp";
      await writeFile(temp,JSON.stringify(state,null,2),{mode:0o600});
      try{await rename(temp,statePath);}catch(e){await rm(temp,{force:true});throw e;}
    };
    const result=await f(state,persist);await persist();return result;
  }finally{await rm(lock,{recursive:true,force:true});}
}
