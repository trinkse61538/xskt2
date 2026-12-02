import importlib.util
import json
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
import pytest

ROOT = Path(__file__).resolve().parents[1]

def load(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'scripts' / (name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

freeze = load('freeze_predictions')
fresh = load('check_history_freshness_v3101')
VN = ZoneInfo('Asia/Ho_Chi_Minh')

def t(h, m=0):
    return datetime(2026, 12, 2, h, m, tzinfo=VN)

@pytest.fixture
def repo(tmp_path):
    p = tmp_path / 'data/web/universal-2026.json'
    p.parent.mkdir(parents=True)
    p.write_text(json.dumps([{'date': '2026-12-02', 'universal': {'primary': '01', 'secondary': '02', 'top5': ['01','02','03','04','05']}}]))
    return tmp_path

def test_freeze_before_cutoff(repo):
    assert freeze.freeze(repo, lambda: t(9)) == 'created'
    p = repo / 'data/ledger/2026-12-02.json'
    before = p.read_bytes()
    assert freeze.freeze(repo, lambda: t(17)) == 'existing'
    assert p.read_bytes() == before

def test_late_missing_rejected(repo):
    with pytest.raises(SystemExit):
        freeze.freeze(repo, lambda: t(16))
    assert not (repo / 'data/ledger').exists()

def test_cutoff_crossed(repo):
    ticks = iter([t(15,59), t(16)])
    with pytest.raises(SystemExit):
        freeze.freeze(repo, lambda: next(ticks))
    assert not (repo / 'data/ledger').exists()

def test_bad_existing_not_overwritten(repo):
    p = repo / 'data/ledger/2026-12-02.json'
    p.parent.mkdir(parents=True)
    p.write_text('{"date":"2026-12-02","capturedAt":"2026-12-02T17:00:00+07:00"}')
    original = p.read_bytes()
    with pytest.raises(ValueError):
        freeze.freeze(repo, lambda: t(10))
    assert p.read_bytes() == original

def test_completed_date():
    assert fresh.completed_day(t(17,9)) == '2026-12-01'
    assert fresh.completed_day(t(17,10)) == '2026-12-02'

def test_freshness_and_missing():
    h = {'revision':'r','updatedThrough':'2026-12-02','coverage':{'2026':{'missing':[]}},'invalid':[]}
    assert fresh.check(h, {'revision':'r'}, '2026-12-02') == []
    assert fresh.check(h, {'revision':'old'}, '2026-12-02')
    assert fresh.check(h, {'revision':'r'}, '2026-12-03')
    h['coverage']['2026']['missing'] = ['2026-12-02']
    assert fresh.check(h, {'revision':'r'}, '2026-12-02')
