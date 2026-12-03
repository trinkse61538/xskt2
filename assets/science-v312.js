import {analyze} from './stat-model-v312.js';
const arr=()=>Array(100).fill(0), sum=a=>a.reduce((s,x)=>s+x,0);
const mean=a=>a.length?sum(a)/a.length:null;
function tail(z){const x=Math.abs(z),t=1/(1+.2316419*x),q=Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));return z>=0?q:1-q}
function chiP(x,df){return df>0&&x!==null?tail((Math.cbrt(x/df)-(1-2/(9*df)))/Math.sqrt(2/(9*df))):null}
function hist(rows){const c=arr();for(const r of rows)for(const v of r.vals)c[v]++;return c}
function distribution(c){const n=sum(c),e=n/100;if(!n)return {n,chi:null,p:null,entropy:null};const chi=sum(c.map(x=>(x-e)**2/e));return {n,chi,p:e>=5?chiP(chi,99):null,entropy:Math.max(0,-sum(c.filter(x=>x).map(x=>x/n*Math.log2(x/n))))}}
function serial(rows){const a=rows.map(r=>r.vals[0]%2),n=a.length,n1=sum(a),n0=n-n1;let runs=n?1:0;for(let i=1;i<n;i++)runs+=+(a[i]!==a[i-1]);const mu=n?1+2*n0*n1/n:0,variance=n>1?2*n0*n1*(2*n0*n1-n)/(n*n*(n-1)):0;
 const runsP=n0>=10&&n1>=10&&variance>0?Math.min(1,2*tail(Math.abs(runs-mu)/Math.sqrt(variance))):null;
 // Disjoint consecutive observed pairs; avoids reusing the same observation in MI.
 const c=[0,0,0,0];for(let i=0;i+1<n;i+=2)c[2*a[i]+a[i+1]]++;
 const N=sum(c),r=[c[0]+c[1],c[2]+c[3]],s=[c[0]+c[2],c[1]+c[3]];
 let mi=0,ok=N>0;for(let i=0;i<2;i++)for(let j=0;j<2;j++){const e=N?r[i]*s[j]/N:0,x=c[2*i+j];if(e<5)ok=false;if(x&&e)mi+=x/N*Math.log2(x/e)}
 const den=Math.sqrt(r[0]*r[1]*s[0]*s[1]);return {runs,runsP,lag1:den?(c[0]*c[3]-c[1]*c[2])/den:null,mi:N?mi:null,miP:ok?Math.min(1,2*tail(Math.sqrt(2*N*Math.LN2*mi))):null,pairs:N};
}
function stability(a,b){const n=sum(a),m=sum(b),N=n+m;let chi=0,df=-1,ok=n>0&&m>0;for(let i=0;i<100;i++){const t=a[i]+b[i];if(!t)continue;df++;const ea=t*n/N,eb=t*m/N;if(ea<5||eb<5)ok=false;chi+=(a[i]-ea)**2/ea+(b[i]-eb)**2/eb}return {chi:ok?chi:null,p:ok?chiP(chi,df):null,df,early:n,late:m}}
function adjust(items){const valid=items.filter(x=>Number.isFinite(x.p)).sort((a,b)=>a.p-b.p);let prev=0;valid.forEach((x,i)=>{prev=Math.max(prev,Math.min(1,(valid.length-i)*x.p));x.adjustedP=prev});return valid.length}
function mc(rows,reps=2000){let seed=3122026;const rng=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};if(!rows.length)return null;const hits=[];for(let i=0;i<reps;i++){let h=0;for(const r of rows)h+=+(rng()<r.baseline);hits.push(h/rows.length)}hits.sort((a,b)=>a-b);const q=p=>hits[Math.floor((hits.length-1)*p)];return {reps,seed:3122026,mean:mean(hits),low:q(.025),median:q(.5),high:q(.975),observed:rows.length};}
const validPick=p=>Array.isArray(p)&&p.length===2&&p.every(x=>typeof x==='string'&&/^\d{2}$/.test(x))&&p[0]!==p[1];
function hit(p,r){return p.some(x=>r.vals.includes(Number(x)))}
function comparison(rows,calendar,personal){const common=[];let invalid=0;for(const r of rows){let p;const u=calendar.get(r.date)?.universal;const up=[u?.primary,u?.secondary];try{p=personal?personal(calendar.get(r.date)):null}catch{}const pp=[p?.primary,p?.secondary];if(!validPick(up)||(personal&&!validPick(pp))){invalid++;continue}common.push({...r,extra:[hit(up,r),...(personal?[hit(pp,r)]:[])]})}
 const names=['Frequency','Bayesian','Rolling 104','Universal',...(personal?['Personal']:[])], baseline=mean(common.map(r=>r.baseline)),variance=sum(common.map(r=>r.baseline*(1-r.baseline)));
 const models=names.map((name,i)=>{const h=sum(common.map(r=>+([...r.outcomes,...r.extra][i]))),n=common.length,z=variance?(h-n*baseline)/Math.sqrt(variance):null;return {name,n,hits:h,rate:n?h/n:null,p:z===null?null:tail(z)}});adjust(models);
 let paired=null;if(personal){const onlyU=common.filter(r=>r.extra[0]&&!r.extra[1]).length,onlyP=common.filter(r=>!r.extra[0]&&r.extra[1]).length;paired={onlyU,onlyP,both:common.filter(r=>r.extra.every(Boolean)).length,neither:common.filter(r=>r.extra.every(x=>!x)).length,lift:common.length?(onlyP-onlyU)/common.length:null}}
 return {n:common.length,invalid,baseline,models,paired,personalIncluded:!!personal};}
export function research(dates,schedule,end,{calendar=new Map(),personal=null,liveStart=null,reps=2000}={}){
 const rows=[];const historical=analyze(dates,schedule,end,r=>rows.push(r));
 const groups=new Map([['Toàn bộ đài 1',rows]]);for(const r of rows){if(!groups.has(r.station))groups.set(r.station,[]);groups.get(r.station).push(r)}
 const tests=[],stationAudit=[];for(const [station,rs] of groups){const d=distribution(hist(rs)),s=serial(rs),st=stability(hist(rs.filter(r=>r.date<'2021-01-01')),hist(rs.filter(r=>r.date>='2021-01-01')));const items=[{name:'Chi-square',p:d.p},{name:'Runs',p:s.runsP},{name:'Mutual information',p:s.miP},{name:'Ổn định 2015–20 / 2021+',p:st.p}];tests.push(...items);stationAudit.push({station,draws:rs.length,...d,...s,stability:st,tests:items})}
 const family=adjust(tests), compare=comparison(rows,calendar,personal), monteCarlo=mc(rows,reps);
 const prospective=liveStart?{start:liveStart,...comparison(rows.filter(r=>r.date>=liveStart),calendar,null),status:'Theo dõi tiến cứu theo mốc lưu trên thiết bị; chưa có chứng thực độc lập.'}:null;
 return {protocol:'scientific-v312-fixed',historical,stationAudit,family,compare,monteCarlo,prospective};
}
