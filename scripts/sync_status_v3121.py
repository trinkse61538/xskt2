#!/usr/bin/env python3
"""Fast gate and honest public status. No lottery engine changes."""
import json, os, sys
from datetime import datetime, date, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
ROOT = Path(__file__).resolve().parents[1]
VN = ZoneInfo('Asia/Ho_Chi_Minh')

def target(now):
    now = now.astimezone(VN)
    return (now.date() if (now.hour, now.minute) >= (17, 10) else now.date()-timedelta(days=1)).isoformat()

def read(root, path):
    try: return json.loads((root/path).read_text(encoding='utf-8'))
    except (OSError, ValueError): return {}

def needs_work(root, now, force=False, recovery=0):
    if force or recovery: return True
    h=read(root,'data/history/derived/health.json'); r=read(root,'data/backtest/research-v3.json'); t=target(now)
    if not h.get('revision') or h['revision']!=r.get('revision') or h.get('updatedThrough')!=t or h.get('expectedThrough')!=t: return True
    if any(x.get('date','')>='2026-01-01' for x in h.get('invalid',[])): return True
    for year in range(2026, int(t[:4])+1):
        c=h.get('coverage',{}).get(str(year))
        if not c or c.get('missing') or c.get('noDraw'): return True
    if not (root/f'data/history/raw/{t}.json').is_file(): return True
    # A new ledger may need inclusion even when the draw was already saved.
    s=read(root,'data/history/derived/sync-v3121.json')
    return s.get('targetDate')!=t or s.get('revision')!=h['revision'] or s.get('state')!='complete' or s.get('ledgerDates')!=ledger_dates(root,t)

def ledger_dates(root,t):
    return sorted(p.stem for p in (root/'data/ledger').glob('*.json') if p.stem<=t)

def make_status(root,now,crawl_outcome):
    t=target(now); h=read(root,'data/history/derived/health.json'); r=read(root,'data/backtest/research-v3.json')
    raw=read(root,f'data/history/raw/{t}.json'); rows=raw.get('draws',[])
    c=h.get('coverage',{}).get(t[:4],{}); expected=4 if date.fromisoformat(t).weekday()==5 else 3
    complete=bool(h.get('revision') and h.get('revision')==r.get('revision') and h.get('updatedThrough')==t and c and t not in c.get('missing',[]) and len(rows)==expected and all(x.get('result_count')==18 and len(x.get('results',[]))==18 for x in rows))
    verified=complete and all(len(x.get('verification',{}).get('sources',[]))==2 for x in rows)
    return {'schema':1,'targetDate':t,'updatedThrough':h.get('updatedThrough'),'revision':h.get('revision'),'checkedAt':now.astimezone(VN).isoformat(),'state':'complete' if complete else 'waiting','crawlOutcome':crawl_outcome,'verifiedStations':len(rows) if verified else 0,'expectedStations':expected,'ledgerDates':ledger_dates(root,t)}

def main():
    now=datetime.now(VN)
    if sys.argv[1]=='plan':
        recovery=int(os.environ.get('RECOVERY_BATCH','0'))
        if not 0<=recovery<=10: raise ValueError('recovery_batch must be 0–10')
        work=needs_work(ROOT,now,os.environ.get('FORCE_REBUILD','false').lower()=='true',recovery)
        print(f'Target {target(now)}; work={work}')
        with open(os.environ['GITHUB_OUTPUT'],'a') as f: f.write(f'work={str(work).lower()}\n')
    elif sys.argv[1]=='status':
        p=ROOT/'data/history/derived/sync-v3121.json'; p.parent.mkdir(parents=True,exist_ok=True)
        tmp=p.with_suffix('.tmp'); tmp.write_text(json.dumps(make_status(ROOT,now,os.environ.get('CRAWL_OUTCOME','unknown')),ensure_ascii=False,indent=2)+'\n'); tmp.replace(p)
    else: raise ValueError('expected plan or status')
if __name__=='__main__': main()
