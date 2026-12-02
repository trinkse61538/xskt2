import {readFileSync,writeFileSync} from 'node:fs';
import {analyze} from '../assets/stat-model-v311.js';
import {XSMN_SCHEDULE} from '../assets/history.js';
import {completedISO} from '../assets/data.js';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const h=read('data/history/derived/health.json'),end=h.updatedThrough<completedISO()?h.updatedThrough:completedISO(),dates={};
if(!end||end<'2015-01-01')throw Error('Insufficient history');
for(const y of h.years.filter(y=>+y>=2010&&+y<=+end.slice(0,4))){const shard=read(`data/history/derived/years/${y}.json`);if(shard.revision!==h.revision)throw Error('Revision mismatch: '+y);Object.assign(dates,shard.dates)}
const report={...analyze(dates,XSMN_SCHEDULE,end),revision:h.revision};
const out=process.argv[2]||'xskt2-stat-lab-v311.json';writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.table(report.models.map(m=>({model:m.name,n:m.n,hits:m.hits,rate:m.rate,adjustedP:m.adjustedP,logLoss:m.meanLogLoss})));
console.log(`Revision: ${h.revision}; end: ${end}; eligible: ${report.eligible}; conditional baseline: ${report.conditional}; report: ${out}`);
