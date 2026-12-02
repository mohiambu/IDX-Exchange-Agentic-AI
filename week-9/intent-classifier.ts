export type Intent='search'|'market'|'recommend'|'knowledge'|'email';
export function classifyIntent(q:string):Intent[]{
 const s=q.toLowerCase(); const result:Intent[]=[];
 const knowledge=/\b(what (does|is|are)|define|meaning|explain|columns|schema)\b/.test(s)&&/\b(dom|escrow|comps|cap rate|ratio|mls|columns|schema|california_sold|rets_property|hoa|days on market)\b/.test(s);
 if(knowledge)result.push('knowledge');
 if(!knowledge&&/market|prices? (are |is )?(rising|falling|trends?)|median|average|statistics|sold prices/.test(s))result.push('market');
 if(/recommend|similar|cozy|charming|like this/.test(s))result.push('recommend');
 else if(/find|show|search|homes|condos|houses|under|budget|bedroom|reset|start over/.test(s)&&!knowledge)result.push('search');
 if(/email|draft/.test(s))result.push('email');return result;
}
