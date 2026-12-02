#!/usr/bin/env python3
"""Read-only check of the latest completed draw and derived report consistency."""
import json, sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
ROOT = Path(__file__).resolve().parents[1]


def completed_day(now):
    now = now.astimezone(ZoneInfo('Asia/Ho_Chi_Minh'))
    return (now.date() if (now.hour, now.minute) >= (17, 10) else now.date() - timedelta(days=1)).isoformat()


def check(health, research, target):
    errors = []
    if not health.get('revision') or health['revision'] != research.get('revision'):
        errors.append('History and research revision mismatch')
    if not health.get('updatedThrough') or health['updatedThrough'] < target:
        errors.append(f'History stale: {health.get("updatedThrough")} < {target}')
    coverage = health.get('coverage', {}).get(target[:4], {})
    if not coverage or target in coverage.get('missing', []):
        errors.append(f'Latest completed day missing: {target}')
    invalid = [x['date'] for x in health.get('invalid', []) if x['date'] >= '2026-01-01']
    if invalid:
        errors.append('Invalid recent raw dates: ' + ', '.join(invalid))
    return errors


def main():
    target = completed_day(datetime.now(ZoneInfo('Asia/Ho_Chi_Minh')))
    health = json.loads((ROOT / 'data/history/derived/health.json').read_text())
    research = json.loads((ROOT / 'data/backtest/research-v3.json').read_text())
    errors = check(health, research, target)
    if errors:
        for e in errors:
            print('::error::' + e)
        return 1
    print(f'History fresh through {health["updatedThrough"]}; expected {target}; revision {health["revision"]}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
