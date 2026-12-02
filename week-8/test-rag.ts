import {ragAgent} from './rag-agent';
(async()=>{for(const q of ['What does DOM mean?','What columns are in california_sold?','What is a list-to-close ratio?'])console.log(q+'\n'+await ragAgent(q)+'\n');})().catch(e=>{console.error(e.message);process.exitCode=1;});
