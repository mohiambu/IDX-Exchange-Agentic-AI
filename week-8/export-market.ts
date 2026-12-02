import {getMarketStats} from '../week-5/market-stats';
import {pool} from '../week-3/db';
import {writeFileSync} from 'node:fs';
(async()=>{try{const cities=process.argv.slice(2);const data=[];for(const city of cities.length?cities:['Irvine','Pasadena','San Diego']){const s=await getMarketStats(city);if(s)data.push(s);}if(!data.length)throw Error('No market data');writeFileSync(new URL('./documents/week5-market.txt',import.meta.url),'Week 5 historical market summaries; 12 months ending at latest available sale per city; all positive-price records, not residential-only.\n'+JSON.stringify(data,null,2));}finally{await pool.end();}})().catch(e=>{console.error(e.message);process.exitCode=1;});
