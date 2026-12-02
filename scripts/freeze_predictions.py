#!/usr/bin/env python3
"""Capture today's record only; never backdate or overwrite a ledger."""
import hashlib, json, sys
from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.history.integrity import atomic_json
VN = ZoneInfo('Asia/Ho_Chi_Minh')


def freeze(root=ROOT, clock=lambda: datetime.now(VN)):
    now = clock().astimezone(VN)
    d = now.date().isoformat()
    p = root / f'data/ledger/{d}.json'
    if p.exists():
        existing = json.loads(p.read_text(encoding='utf-8'))
        t = datetime.fromisoformat(existing['capturedAt'])
        if t.tzinfo is None or t.astimezone(VN).date() != now.date() or t.astimezone(VN).hour >= 16 or existing.get('date') != d:
            raise ValueError('Existing ledger has invalid timestamp/date; left untouched')
        print(f'Ledger already exists: {d}; unchanged')
        return 'existing'
    if now.hour >= 16:
        raise SystemExit(f'Missing ledger {d}: refusing to freeze after 16:00 VN; no retroactive record.')
    f = root / f'data/web/universal-{now.year}.json'
    contents = f.read_bytes()
    matches = [r for r in json.loads(contents) if r['date'] == d]
    if len(matches) != 1:
        raise ValueError(f'Expected exactly one calendar record for {d}; got {len(matches)}')
    u = matches[0]['universal']
    captured = clock().astimezone(VN)
    if captured.date() != now.date() or captured.hour >= 16:
        raise SystemExit('Cutoff crossed while preparing ledger; no record written.')
    atomic_json(p, {'date': d, 'capturedAt': captured.isoformat(), 'engine': 'universal-v1.0',
                    'sourceFileSha256': hashlib.sha256(contents).hexdigest(), 'primary': u['primary'],
                    'secondary': u['secondary'], 'top5': u['top5'],
                    'note': 'Capture time is runner time; verify commit timestamp independently.'})
    print(f'Ledger captured: {d} at {captured.isoformat()}')
    return 'created'


if __name__ == '__main__':
    freeze()
