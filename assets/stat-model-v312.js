export function analyze(dates,schedule,end,onDay=()=>{}){
 const start='2010-01-01',testStart='2015-01-01',p0=1-.98**18;
 const make=()=>({n:0,hits:0,expected:0,variance:0,logLoss:0});
 const models=['Tần suất toàn miền','Bayesian theo đài','Rolling 104 kỳ theo đài'].map(name=>({name,...make(),years:{}}));
 const total=Array(100).fill(0),station=new Map(),counts=Array(100).fill(0);
 let totalN=0,eligible=0,excluded=0,warmup=0,missing=0,days=0,train=0,validDraws=0,conditional=0;
 function get(s){if(!station.has(s))station.set(s,{counts:Array(100).fill(0),rolling:Array(100).fill(0),queue:[],n:0});return station.get(s)}
 function valid(d){return d&&typeof d.station==='string'&&Array.isArray(d.tails)&&d.tails.length===18&&d.tails.every(x=>typeof x==='string'&&/^\d{2}$/.test(x))}
 function top(p){return Array.from({length:100},(_,i)=>i).sort((a,b)=>p[b]-p[a]||a-b).slice(0,2)}
 function add(m,hit,b,ll){m.n++;m.hits+=Number(hit);m.expected+=b;m.variance+=b*(1-b);m.logLoss+=ll}
 for(let t=Date.parse(start);t<=Date.parse(end);t+=86400000){
  const date=new Date(t).toISOString().slice(0,10),testing=date>=testStart,day=dates[date];
  if(testing)days++;
  if(!day||!Array.isArray(day.draws)){if(testing)missing++;continue}
  const freq=new Map();for(const d of day.draws)if(d)freq.set(d.station,(freq.get(d.station)||0)+1);
  const good=day.draws.filter(d=>valid(d)&&freq.get(d.station)===1);
  const firstName=schedule[(new Date(t).getUTCDay()+6)%7]?.[0],first=good.find(d=>d.station===firstName);
  if(testing){
   if(!first)excluded++;
   else if(get(firstName).queue.length<30||totalN===0)warmup++;
   else{
    eligible++;const st=get(firstName),vals=first.tails.map(Number),unique=new Set(vals),u=unique.size;
    const b=1-((100-u)*(99-u))/(100*99);conditional+=b;
    const probs=[total.map(v=>(v+1)/(totalN+100)),st.counts.map(v=>(v+10)/(st.n+1000)),st.rolling.map(v=>(v+10)/(st.queue.length*18+1000))];
    for(const v of vals)counts[v]++;
    const outcomes=[];
    probs.forEach((p,i)=>{const hit=top(p).some(v=>unique.has(v)),ll=vals.reduce((s,v)=>s-Math.log(p[v]),0)/18,m=models[i],y=date.slice(0,4);if(!m.years[y])m.years[y]=make();add(m,hit,b,ll);add(m.years[y],hit,b,ll);outcomes.push(hit)});
    onDay({date,station:firstName,vals,baseline:b,outcomes});
   }
  }else if(first)train++;
  // Update only after scoring; all results of the target date remain unseen during evaluation.
  for(const d of good){const st=get(d.station),vs=d.tails.map(Number);for(const v of vs){total[v]++;st.counts[v]++;st.rolling[v]++}totalN+=18;st.n+=18;validDraws++;st.queue.push(vs);if(st.queue.length>104)for(const v of st.queue.shift())st.rolling[v]--}
 }
 function tail(z){const x=Math.abs(z),t=1/(1+.2316419*x),q=Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));return z>=0?q:1-q}
 function finish(m){const z=m.variance>0?(m.hits-m.expected)/Math.sqrt(m.variance):null,p=z===null?null:tail(z);return {...m,rate:m.n?m.hits/m.n:null,baseline:m.n?m.expected/m.n:null,z,p,adjustedP:p===null?null:Math.min(1,p*3),meanLogLoss:m.n?m.logLoss/m.n:null}}
 const nTails=eligible*18,e=nTails/100,chi=e?counts.reduce((s,x)=>s+(x-e)**2/e,0):null;
 const chiZ=chi===null?null:((chi/99)**(1/3)-(1-2/(9*99)))/Math.sqrt(2/(9*99));
 return {start,testStart,end,days,eligible,excluded,missing,warmup,train,validDraws,p0,conditional:eligible?conditional/eligible:null,chi,chiP:chiZ===null?null:tail(chiZ),counts,models:models.map(m=>({...finish(m),years:Object.fromEntries(Object.entries(m.years).map(([y,v])=>[y,finish(v)]))}))};
}
