import importlib.util,json
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
spec=importlib.util.spec_from_file_location('sync',Path(__file__).resolve().parents[1]/'scripts/sync_status_v3121.py'); sync=importlib.util.module_from_spec(spec);spec.loader.exec_module(sync)
VN=ZoneInfo('Asia/Ho_Chi_Minh')
def t(h,m):return datetime(2026,12,15,h,m,tzinfo=VN)
def write(root,path,obj):
    p=root/path;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(obj))
def fixture(root):
    h={'revision':'r','updatedThrough':'2026-12-15','expectedThrough':'2026-12-15','coverage':{'2026':{'missing':[],'noDraw':0}},'invalid':[]}
    write(root,'data/history/derived/health.json',h);write(root,'data/backtest/research-v3.json',{'revision':'r'})
    row={'result_count':18,'results':[{}]*18,'verification':{'sources':[{},{}]}}
    write(root,'data/history/raw/2026-12-15.json',{'draws':[row]*3})
    status=sync.make_status(root,t(17,30),'success');write(root,'data/history/derived/sync-v3121.json',status);return h,status

def test_cutoff():
    assert sync.target(t(17,9))=='2026-12-14';assert sync.target(t(17,10))=='2026-12-15'
def test_gate(tmp_path):
    assert sync.needs_work(tmp_path,t(17,30));h,s=fixture(tmp_path);assert s['state']=='complete';assert s['verifiedStations']==3
    assert not sync.needs_work(tmp_path,t(17,30));assert sync.needs_work(tmp_path,t(17,30),force=True);assert sync.needs_work(tmp_path,t(17,30),recovery=1)
    write(tmp_path,'data/ledger/2026-12-15.json',{});assert sync.needs_work(tmp_path,t(17,30))
def test_gap_and_mismatch(tmp_path):
    h,_=fixture(tmp_path);h['coverage']['2026']['missing']=['2026-12-14'];write(tmp_path,'data/history/derived/health.json',h);assert sync.needs_work(tmp_path,t(17,30))
    write(tmp_path,'data/backtest/research-v3.json',{'revision':'old'});assert sync.make_status(tmp_path,t(17,30),'failure')['state']=='waiting'
def test_partial_not_complete(tmp_path):
    fixture(tmp_path);write(tmp_path,'data/history/raw/2026-12-15.json',{'draws':[{'result_count':18,'results':[{}]*18}]});assert sync.make_status(tmp_path,t(17,30),'failure')['state']=='waiting'
