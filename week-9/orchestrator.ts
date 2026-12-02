import {classifyIntent} from './intent-classifier';
import {createInterface} from 'node:readline/promises';
import {pathToFileURL} from 'node:url';
import {parsePropertyQuery} from '../week-2/property-search/scripts/property-search';
import {getSession} from '../week-4/session-memory';
import {handleMessage} from '../week-4/conversational-agent';
import {getMarketStats} from '../week-5/market-stats';
import {pool} from '../week-3/db';
const last=new Map<string,string>();
export async function orchestrate(query:string,userId:string){
 const session=getSession(userId);const intents=classifyIntent(query);if(!intents.length&&session.conversationStep>0)intents.push('search');
 if(!intents.length)return 'Ask about properties, market statistics, recommendations, or MLS definitions.';
 const parsed=await parsePropertyQuery(query.split(/\band tell me\b|\band whether\b/i)[0]);
 const city=parsed.city||session.city;
 const results=await Promise.all(intents.filter(i=>i!=='email').map(async intent=>{try{
 switch(intent){
 case 'search':return 'Property search:\n'+await handleMessage(userId,query.split(/\band tell me\b|\band whether\b/i)[0]);
 case 'market':{if(!city)return 'Market: Which California city?';const s=await getMarketStats(city);return 'Historical market statistics (not live):\n'+(s?JSON.stringify(s,null,2):'No data found.');}
 case 'knowledge':return 'Knowledge:\n'+await (await import('../week-8/rag-agent')).ragAgent(query);
 case 'recommend':{const target=session.lastResults?.[0];const similar=/similar|like this/i.test(query);if(similar&&!target)return 'Find a property first, then ask for similar listings.';const r=await (await import('../week-7/hybrid-search')).hybridSearch({city:similar?session.city:undefined,maxPrice:similar?session.maxPrice:undefined,type:similar?session.type:undefined,preferences:similar?JSON.stringify(target):query,limit:6});return 'Recommendations (100-property index; no sold-comps validation):\n'+JSON.stringify(r.filter(x=>!similar||String(x.listingId)!==String(target.L_ListingID)).slice(0,5),null,2);}
 }}catch(e){return `${intent}: Unable to complete this request. Check local configuration.`;}}));
 const body=results.filter(Boolean).join('\n\n');if(body)last.set(userId,body);
 if(intents.includes('email'))return 'EMAIL DRAFT â€” not sent\nSubject: California real estate summary\n\nHello,\n\n'+(body||last.get(userId)||'Please specify a property or market to summarize.')+'\n\nBest regards';return body;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){(async()=>{try{const q=process.argv.slice(2).join(' ');if(q)console.log(await orchestrate(q,'cli'));else{const rl=createInterface({input:process.stdin,output:process.stdout});try{while(true){const q=await rl.question('You: ');if(q==='exit')break;console.log(await orchestrate(q,'cli'));}}finally{rl.close();}}}finally{await pool.end();}})().catch(e=>{console.error(e.message);process.exitCode=1;});}


