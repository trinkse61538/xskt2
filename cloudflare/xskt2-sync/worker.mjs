const BASE='https://api.github.com/repos/';
export function targetDate(ms){const d=new Date(ms+7*3600000);if(d.getUTCHours()*60+d.getUTCMinutes()<1030)d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10)}
export async function sync(env,fetcher=fetch,now=Date.now()){
  if(!env.GITHUB_TOKEN)throw Error('Missing GITHUB_TOKEN secret');
  const repo=env.GITHUB_REPO||'trinkse61538/xskt2', site=env.SITE_URL||'https://xskt2.khaitringuyen.com',target=targetDate(now);
  const headers={Authorization:`Bearer ${env.GITHUB_TOKEN}`,Accept:'application/vnd.github+json','User-Agent':'xskt2-sync-v3121','X-GitHub-Api-Version':'2022-11-28'};
  const workflow=BASE+repo+'/actions/workflows/update-history.yml';
  try{const r=await fetcher(`${site}/data/history/derived/health.json?worker=${now}`,{headers:{'Cache-Control':'no-cache'},cf:{cacheTtl:0,cacheEverything:false}});if(r.ok){const h=await r.json();const c=h.coverage?.[target.slice(0,4)];if(h.updatedThrough===target&&h.expectedThrough===target&&h.revision&&c&&!c.missing?.length&&!c.noDraw)return 'already published';}}catch(e){console.warn('Production probe failed; will check Actions');}
  const runs=await fetcher(workflow+'/runs?branch=main&per_page=20',{headers});if(!runs.ok)throw Error(`List workflow runs: HTTP ${runs.status}`);
  if((await runs.json()).workflow_runs?.some(r=>['queued','in_progress','waiting','pending','requested'].includes(r.status)))return 'workflow already active';
  const response=await fetcher(workflow+'/dispatches',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({ref:'main',inputs:{recovery_batch:'0',force_rebuild:'false'}})});
  if(!response.ok)throw Error(`Dispatch HTTP ${response.status}`);return `dispatched for ${target}`;
}
export default {async scheduled(controller,env){console.log(await sync(env,fetch,Date.now()))},async fetch(){return new Response('Not found',{status:404})}};
