import type { Conversation, Filters, Listing, Market, Recommendation, Services, Comps } from "./final-types.ts";

export const money = (n: number | null | undefined) => n == null || !Number.isFinite(Number(n)) ? "N/A" : "$" + Math.round(Number(n)).toLocaleString("en-US");
const num = (n: number | null | undefined) => n == null ? "N/A" : Number(n).toLocaleString("en-US", {maximumFractionDigits: 1});
const pct = (n: number | null | undefined) => n == null ? "N/A" : Number(n).toFixed(1) + "%";
const clean = (s: string) => String(s).replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();

export function formatListing(l: Listing, i: number) {
  return `${i + 1}. *${clean(l.address)}, ${clean(l.city)}*\n${money(l.price)} | ${num(l.beds)} bd / ${num(l.baths)} ba | ${num(l.sqft)} sqft\n${l.type} | Photos: ${num(l.photos)} | ID: ${l.id}`;
}
export function formatComps(c: Comps | null) {
  if (!c || c.estimate == null) return "Comparable-sale estimate unavailable (insufficient matching sold data).";
  return `Sold-comps estimate: ${money(c.estimate)} | Asking vs estimate: ${pct(c.deltaPercent)} | ${c.count} comparable sales through ${c.through}. Indicative estimate, not an appraisal.`;
}
export function formatMarket(city: string, m: Market | null) {
  if (!m) return `No historical market data found for ${city}.`;
  return [`*${city} market report* (data through ${String(m.latestDate).slice(0,10)})`,
    `Sales: ${m.soldCount.toLocaleString("en-US")}`, `Median sale: ${money(m.medianPrice)}`,
    `Average sale: ${money(m.averagePrice)}`, `Average price/sqft: ${money(m.averagePricePerSqft)}`,
    `Average days on market: ${num(m.averageDaysOnMarket)}`, `List-to-close: ${pct(m.listToClosePercent)}`,
    "Monthly average sale prices (available months):",
    ...m.monthlyTrend.slice(-12).map(x => `${x.month}: ${x.soldCount} sales, ${money(x.averagePrice)}`),
    "Historical dataset, not a live market feed."].join("\n");
}
export function formatRecommendations(items: Recommendation[], indexed: number) {
  const note = `Search limited to the local ${indexed}-listing embedding index; current status/prices checked in the loaded database.`;
  if (!items.length) return "No matching recommendations in the local index. Try a broader preference or budget.\n" + note;
  return ["*Recommendations*", ...items.slice(0,5).map((l,i) => formatListing(l,i) + "\n" + formatComps(l.comps) + (l.remarks ? "\n" + clean(l.remarks).slice(0,180) : "")), note].join("\n\n");
}
function parsePrice(q: string): number | undefined {
  const m = q.match(/\b(?:under|below|up to|budget(?: of| is)?|maximum|max(?:imum)? price)\s*\$?\s*([\d,]+(?:\.\d+)?)\s*(million|thousand|m\b|k\b)?/i);
  if (!m) return undefined;
  const n = Number(m[1].replace(/,/g,"")) * (/^m/i.test(m[2] || "") ? 1e6 : /^k|^thousand/i.test(m[2] || "") ? 1e3 : 1);
  if (!Number.isFinite(n) || n < 1 || n > 1e9) throw Error("Budget must be a positive dollar amount.");
  return n;
}

export async function parseFilters(query: string, services: Services, allowBareCity = false): Promise<Filters> {
  const out: Filters = {};
  const q = query.trim();
  const cityMatch = q.match(/\b(?:in|for|of)\s+([a-z][a-z .'-]*?)(?=\s+(?:under|below|with|at least|and|for|up to|priced|near|that|about|market|home|condos?|houses?|properties|since)\b|[?!,;]|$)/i);
  const leadingCity = q.match(/^([a-z][a-z .'-]{1,55}?)\s+(?:housing|real estate|market|median|average)\b/i);
  const candidate = (cityMatch?.[1] || leadingCity?.[1] || (allowBareCity && /^[a-z][a-z .'-]{1,55}$/i.test(q) ? q : "")).trim();
  if (candidate) {
    const name = await services.city(candidate);
    if (name) out.city = name;
    else if (cityMatch && !/^(?:the|a|this|my|your|with)\b/i.test(candidate)) throw Error(`City not found: ${candidate}. Use an exact California city name.`);
  }
  const price = parsePrice(q); if (price !== undefined) out.maxPrice = price;
  const beds = q.match(/\b(\d+)\s*[- ]?\s*(?:bedrooms?|beds?|bd)\b/i);
  const baths = q.match(/\b(\d+(?:\.\d+)?)\s*[- ]?\s*(?:bathrooms?|baths?|ba)\b/i);
  const sqft = q.match(/\b([\d,]+)\s*(?:sq\s*ft|sqft|square feet)\b/i);
  if (beds) out.beds = Number(beds[1]);
  if (baths) out.baths = Number(baths[1]);
  if (sqft) out.sqft = Number(sqft[1].replace(/,/g,""));
  if (/\bcondo(?:s|miniums?)?\b/i.test(q)) out.type = "Condominium";
  else if (/\btown(?:home|house)s?\b/i.test(q)) out.type = "Townhouse";
  else if (/\bsingle[ -]family\b/i.test(q)) out.type = "SingleFamilyResidence";
  if (/\b(?:without|no) (?:a )?pool\b/i.test(q)) out.pool = false;
  else if (/\bpool\b/i.test(q)) out.pool = true;
  if (/\b(?:without|no) (?:a )?views?\b/i.test(q)) out.view = false;
  else if (/\bviews?\b/i.test(q)) out.view = true;
  return out;
}

export async function orchestrateFinal(query: string, state: Conversation, services: Services): Promise<string> {
  const q = query.trim();
  if (!q) return "Ask about property search, market statistics, recommendations, or real estate terms.";
  if (/^(reset|start over|clear)$/i.test(q)) {
    state.filters = {}; state.lastListings = []; delete state.lastResponse; delete state.pendingCityFor; state.lastSearch = false;
    return "Search reset. Which California city are you interested in?";
  }
  if (/^save (?:this |my )?search$/i.test(q)) {
    if (!state.filters.city) return "Find properties in a city first, then save the search.";
    state.savedFilters = {...state.filters}; state.savedAt = new Date().toISOString();
    return "Search saved locally. You can request a listing alert email draft later.";
  }
  const detail = q.match(/^(?:show |check )?(?:comps|price assessment|comparable sales)\s+(?:for\s+)?(?:listing\s+)?(\d+)$/i);
  if (detail) {
    const l = state.lastListings.find(x => x.id === detail[1]) ?? state.lastListings[Number(detail[1])-1];
    if (!l) return "Choose a listing ID or result number from your last search.";
    return formatListing(l,0) + "\n" + formatComps(await services.comps(l));
  }
  const knowledge = /\b(?:what (?:is|are|does)|define|meaning|explain|columns|schema)\b/i.test(q) && /\b(?:dom|escrow|comps|cap rate|ratio|mls|columns|schema|california_sold|rets_property|hoa|days on market)\b/i.test(q);
  if (knowledge) return await services.knowledge(q);
  const similar = /\b(?:similar|like this|like (?:property|listing))\b/i.test(q);
  const recommend = similar || /\b(?:recommend|recommendations|semantic|cozy|charming|cabin|modern home|spacious home)\b/i.test(q);
  const market = /\b(?:market|median|average|trends?|statistics|prices? (?:are |is )?(?:rising|falling)|days on market)\b/i.test(q);
  const search = /\b(?:find|show|search|homes?|condos?|houses?|properties|under|budget|bedrooms?|beds?|bathrooms?|baths?|pool|sqft|townhomes?)\b/i.test(q);
  const filters = await parseFilters(q.split(/\band (?:tell me|whether|what|is the|how)/i)[0], services, Boolean(state.pendingCityFor) || !state.filters.city);
  if (recommend) {
    let target: Listing | undefined;
    if (similar) {
      const id = q.match(/\b(?:listing|property|result)\s+(\d+)/i)?.[1];
      target = id ? state.lastListings.find(l=>l.id===id) ?? state.lastListings[Number(id)-1] : state.lastListings[0];
      if (!target) return "Find a listing first, then request similar properties.";
    }
    // Free text preference uses explicit filters, not an unrelated previous city.
    // Amenities in a descriptive recommendation are semantic preferences unless made explicit requirements.
    if (!similar && !/\b(?:must have|required|without|no)\b/i.test(q)) { delete filters.view; delete filters.pool; }
    const rf = similar ? {...state.filters, ...filters} : filters;
    const r = await services.recommend(q, rf, target);
    if (r.results.length) { state.lastListings = r.results; state.lastSearch = false; if (!similar) state.filters = {...filters}; }
    const answer = formatRecommendations(r.results, r.indexed); state.lastResponse = answer; return answer;
  }
  const requestedMarket = market || state.pendingCityFor === "market";
  const requestedSearch = search || (!requestedMarket && (state.pendingCityFor === "search" || state.lastSearch || !!filters.city));
  if (!requestedSearch && !requestedMarket) return "Ask me to find properties, compare similar homes, show a market report, or explain an MLS term.";
  if (requestedSearch) {
    if (filters.city && state.filters.city && filters.city !== state.filters.city) state.filters = {}; // new city starts a fresh search
    state.filters = {...state.filters, ...filters};
  }
  const city = filters.city || state.filters.city;
  if (!city) {
    state.pendingCityFor = requestedMarket && !requestedSearch ? "market" : "search";
    return "Which California city are you interested in?";
  }
  delete state.pendingCityFor;
  // For mixed requests, the two read-only agents execute in parallel.
  const results = await Promise.all([
    requestedSearch ? services.search({...state.filters, city}) : Promise.resolve(undefined),
    requestedMarket ? services.market(city) : Promise.resolve(undefined)
  ]);
  const sections: string[] = [];
  if (results[0]) {
    state.lastListings = results[0].slice(0,5);
    state.lastSearch = true;
    sections.push(state.lastListings.length ? "*Matching properties*\n\n" + state.lastListings.map(formatListing).join("\n\n") : "No matching properties in the loaded database. Try changing your filters.");
  }
  if (results[1] !== undefined) sections.push(formatMarket(city, results[1]));
  const answer = sections.join("\n\n");
  state.lastResponse = answer;
  return answer;
}
