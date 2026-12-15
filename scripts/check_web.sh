#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if ! command -v node >/dev/null 2>&1; then echo 'Node.js required for V3 checks' >&2; exit 2; fi
if command -v node >/dev/null 2>&1; then
  for f in assets/*.js sw.js; do node --check "$f"; done
  node tests/research-v2.test.mjs
  node --test tests/station-v31.test.mjs
  node --test tests/monthly-v32.test.mjs
  node --test tests/guide-v33.test.mjs
  node --test tests/guide-v34.test.mjs
  node --test tests/guide-v35.test.mjs
  node --test tests/guide-v395.test.mjs
  node --test tests/personal-v310.test.mjs
  node --test tests/stat-model-v311.test.mjs
  node --test tests/science-v312.test.mjs
  node --test tests/sync-v3121.test.mjs
  node --test tests/all-days-v36.test.mjs
  node --test tests/lookup-v38.test.mjs
  node --test tests/lookup-v381.test.mjs
  node --test tests/lookup-date-v382.test.mjs
  node --test tests/history-v390.test.mjs
  node --test tests/archive-v391.test.mjs
  node --test tests/archive-v393.test.mjs
  node --test tests/archive-v394.test.mjs
fi
python -m pytest -q
