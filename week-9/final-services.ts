import { pool } from "../week-3/db";
import { getMarketStats } from "../week-5/market-stats";
import { readFileSync } from "node:fs";
import type { RowDataPacket } from "mysql2/promise";
import type { Services, Listing, Filters, Recommendation, Comps, Market } from "./final-types.ts";

const fields = "L_ListingID AS id,L_City AS city,L_Address AS address,L_Type_ AS type,L_SystemPrice AS price,L_Keyword2 AS beds,LM_Dec_3 AS baths,LM_Int2_3 AS sqft,PhotoCount AS photos,ListingContractDate AS listedOn";
const asNum = (v: unknown) => v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v);
const date = (v: unknown) => v instanceof Date ? v.toISOString().slice(0,10) : v == null ? undefined : String(v).slice(0,10);
const listing = (row: RowDataPacket): Listing => ({id:String(row.id),city:String(row.city || ""),address:String(row.address || "Address unavailable"),type:String(row.type || ""),price:Number(row.price),beds:asNum(row.beds),baths:asNum(row.baths),sqft:asNum(row.sqft),photos:asNum(row.photos),listedOn:date(row.listedOn),remarks:row.remarks == null ? undefined : String(row.remarks)});
async function rows(sql: string, params: (string|number)[] = []) {
  const [r] = await pool.query<RowDataPacket[]>(sql, params);
  return r;
}
export async function closeServices() { await pool.end(); }
function sqlFilters(f: Filters) {
  const clauses = ["L_Status = 'Active'", "L_SystemPrice > 0"]; const params: (string|number)[] = [];
  const add = (sql: string,v: string|number|undefined) => { if (v !== undefined) {clauses.push(sql);params.push(v);} };
  add("L_City = ?",f.city); add("L_SystemPrice <= ?",f.maxPrice); add("L_Type_ = ?",f.type);
  add("L_Keyword2 >= ?",f.beds); add("LM_Dec_3 >= ?",f.baths); add("LM_Int2_3 >= ?",f.sqft);
  add("PoolPrivateYN = ?",f.pool === undefined ? undefined : f.pool ? "True" : "False");
  add("ViewYN = ?",f.view === undefined ? undefined : f.view ? "True" : "False");
  return {clauses,params};
}
export async function findCity(name: string) {
  const a = await rows("SELECT L_City AS city FROM rets_property WHERE L_City = ? LIMIT 1",[name]);
  if (a[0]) return String(a[0].city);
  const b = await rows("SELECT City AS city FROM california_sold WHERE City = ? LIMIT 1",[name]);
  return b[0] ? String(b[0].city) : undefined;
}
export async function search(f: Filters, after?: string): Promise<Listing[]> {
  if (!f.city) throw Error("A city is required for property search.");
  const {clauses,params}=sqlFilters(f);
  if (after) {clauses.push("ListingContractDate >= ?"); params.push(after.slice(0,10));}
  return (await rows(`SELECT ${fields} FROM rets_property WHERE ${clauses.join(" AND ")} ORDER BY ${after ? "ListingContractDate DESC, " : ""}L_SystemPrice ASC,L_ListingID ASC LIMIT 5`,params)).map(listing);
}
export async function comps(l: Listing): Promise<Comps | null> {
  if (!l.sqft || l.sqft <= 0 || !l.city || !l.type) return null;
  const [anchor] = await rows("SELECT MAX(CloseDate) AS latest FROM california_sold WHERE PropertyType = 'Residential' AND ClosePrice > 0");
  if (!anchor?.latest) return null;
  const through = date(anchor.latest)!;
  const [r] = await rows(`SELECT COUNT(*) AS n, AVG(ClosePrice / NULLIF(LivingArea,0)) AS ppsf
    FROM california_sold WHERE City = ? AND PropertyType = 'Residential' AND PropertySubType = ?
    AND ClosePrice > 0 AND LivingArea BETWEEN ? AND ? AND CloseDate BETWEEN DATE_SUB(?,INTERVAL 6 MONTH) AND ?`,
    [l.city,l.type,l.sqft*.8,l.sqft*1.2,through,through]);
  const count = Number(r?.n || 0); const average = asNum(r?.ppsf);
  // A small sample is not treated as a reliable price estimate.
  if (count < 3 || average == null || average <= 0) return {count, estimate:null, deltaPercent:null, through};
  const estimate = Math.round(average*l.sqft);
  return {count,estimate,deltaPercent:(l.price-estimate)/estimate*100,through};
}
type Indexed = { L_ListingID: string; embedding: number[] };
function cosine(a: number[],b: number[]) {
  if (a.length !== b.length || !a.length) throw Error("Embedding dimensions do not match. Rebuild the Week 6 index using the same model.");
  let dot=0,x=0,y=0;
  for(let i=0;i<a.length;i++){dot+=a[i]*b[i];x+=a[i]**2;y+=b[i]**2;}
  return x&&y?dot/Math.sqrt(x*y):0;
}
async function embed(text: string, taskType: "RETRIEVAL_QUERY" | "RETRIEVAL_DOCUMENT") {
  const {config}=await import("dotenv");
  const {fileURLToPath}=await import("node:url");
  config({path:fileURLToPath(new URL("../week-6/.env",import.meta.url)),quiet:true});
  const {GoogleGenAI}=await import("@google/genai");
  if (!process.env.GEMINI_API_KEY) throw Error("Gemini API key is missing.");
  const ai=new GoogleGenAI({apiKey:process.env.GEMINI_API_KEY});
  const r=await ai.models.embedContent({model:"gemini-embedding-001",contents:text,config:{taskType}});
  const v=r.embeddings?.[0]?.values;
  if(!v?.length || !v.every(Number.isFinite)) throw Error("Embedding response invalid.");
  return v;
}
function structuredScore(t:Listing,c:Listing) {
  const p=Math.abs(t.price-c.price);
  let s=p<50000?20:p<150000?12:p<300000?5:0;
  if(t.beds!==null && t.beds===c.beds) s+=15;
  if(t.city.toLowerCase()===c.city.toLowerCase()) s+=15;
  if(t.sqft!=null&&c.sqft!=null){const d=Math.abs(t.sqft-c.sqft); s+=d<300?10:d<700?5:0;}
  return s;
}
export async function recommend(text: string, f: Filters, target?: Listing): Promise<{results:Recommendation[];indexed:number}> {
  const index:Indexed[]=JSON.parse(readFileSync(new URL("../week-6/property-embeddings.json",import.meta.url),"utf8"));
  if(!Array.isArray(index)||!index.length) throw Error("Week 6 embedding index is missing or empty.");
  // Use existing local index, no full MLS export. Recheck active metadata in batches of <=50.
  const vectors = new Map(index.map(x=>[String(x.L_ListingID),x.embedding]));
  const ids = [...vectors.keys()].filter(x=>/^\d+$/.test(x));
  const candidates:Listing[]=[];
  const {clauses,params}=sqlFilters(f);
  for(let i=0;i<ids.length;i+=50) {
    const batch=ids.slice(i,i+50);
    const r=await rows(`SELECT ${fields}, LEFT(L_Remarks,500) AS remarks FROM rets_property WHERE ${clauses.join(" AND ")} AND L_ListingID IN (${batch.map(()=>"?").join(",")}) LIMIT 50`,[...params,...batch]);
    candidates.push(...r.map(listing).filter(l=>l.id!==target?.id));
  }
  if(!candidates.length) return {results:[],indexed:index.length};
  let queryVector:number[];
  if(target) {
    const cached=vectors.get(target.id);
    if(cached) queryVector=cached;
    else {
      const [r]=await rows("SELECT L_Remarks AS remarks FROM rets_property WHERE L_ListingID = ? LIMIT 1",[target.id]);
      queryVector=await embed(`${target.type} in ${target.city}. ${target.beds??""} bedrooms. ${r?.remarks||target.address}`.slice(0,8000),"RETRIEVAL_DOCUMENT");
    }
  } else queryVector=await embed(text,"RETRIEVAL_QUERY");
  const ranked=candidates.map(l=>{
    const sem=cosine(queryVector,vectors.get(l.id)!);
    return {...l,score:target?structuredScore(target,l)+40*sem:sem};
  }).sort((a,b)=>b.score-a.score).slice(0,5);
  const results=await Promise.all(ranked.map(async l=>({...l,comps:await comps(l)})));
  return {results,indexed:index.length};
}
export const services:Services={
  city:findCity,search,market:async city=>(await getMarketStats(city)) as Market|null,
  recommend,knowledge:async q=>(await import("../week-8/rag-agent")).ragAgent(q),comps
};
