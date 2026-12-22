#!/usr/bin/env bash
# Baseline checks; no dependencies beyond Git, Python 3 and Node 20+.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 scripts/check_site.py
while IFS= read -r -d '' file; do
  node --check "$file"
done < <(git ls-files -z --cached --others --exclude-standard -- '*.js' '*.mjs' '*.cjs')
node --test felt/*.test.cjs
node intent-signal/knowledge/tests.js
node intent-signal/knowledge/retrieval-tests.js
node intent-signal/knowledge/investigation-tests.js
node intent-signal/knowledge/capture-tests.mjs
node signal/tests.js
