import {readFileSync,writeFileSync} from 'node:fs';
import {research} from '../assets/science-v312.js';
import {XSMN_SCHEDULE} from '../assets/history.js';
import {completedISO} from '../assets/data.js';
import {personalRanking} from '../assets/personal.js';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const h=read('data/history/derived/health.json'),end=h.updatedThrough<completedISO()?h.updatedThrough:completedISO(),dates={},calendar=new Map();
if(!end||end<'2015-01-01')throw Error('Insufficient history');
for(const y of h.years.filter(y=>+y>=2010&&+y<=+end.slice(0,4))){const shard=read(`data/history/derived/years/${y}.json`);if(shard.revision!==h.revision)throw Error('Revision mismatch: '+y);Object.assign(dates,shard.dates)}
for(let y=2015;y<=+end.slice(0,4);y++)for(const r of read(`data/web/universal-${y}.json`))calendar.set(r.date,r);
const profile=process.argv[3]?JSON.parse(readFileSync(process.argv[3],'utf8')):null;
const report={...research(dates,XSMN_SCHEDULE,end,{calendar,personal:profile?r=>personalRanking(r,profile):null}),revision:h.revision};
const out=process.argv[2]||'xskt2-science-v312.json';writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.table(report.compare.models.map(m=>({model:m.name,n:m.n,hit:m.hits,rate:m.rate,adjustedP:m.adjustedP})));console.log(`Report ${out}; revision ${h.revision}; ${report.historical.eligible} eligible days; ${report.compare.n} common days`);
