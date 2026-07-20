#!/usr/bin/env bash
# R1 anti-seeding gate — forbidden demo strings/arrays in src/ (except demo-gated seedData.js)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PATTERNS=(
  'Thomas Lebrun'
  'Lucas Bernard'
  'Marie Aubert'
  'Charlotte Petit'
  'Camille Durand'
  'Charge cognitive CM3'
  'L3 Sciences Cognitives'
  'Statistiques L3'
  '284'
  '12 480'
  '12\.5k'
  '58% Explication'
  '62% des étudiants'
)

FAIL=0
for p in "${PATTERNS[@]}"; do
  if grep -rn --include='*.js' --include='*.jsx' --include='*.ts' --include='*.tsx' \
      --exclude='seedData.js' "$p" src/ 2>/dev/null; then
    echo "FAIL: forbidden seed pattern: $p"
    FAIL=1
  fi
done

FORBIDDEN_ARRAYS=(
  'KPI_DATA'
  'HEAT_DATA'
  'STUDENT_PROFILES'
  'QUICK_PROMPTS'
  'DOC_SECTIONS_INIT'
)

for a in "${FORBIDDEN_ARRAYS[@]}"; do
  if grep -rn "export const ${a}\|const ${a} =" --include='*.js' --include='*.jsx' \
      --exclude='seedData.js' src/ 2>/dev/null; then
    echo "FAIL: forbidden seed array export: $a"
    FAIL=1
  fi
done

if [[ "$FAIL" -eq 1 ]]; then
  exit 1
fi
echo "check:seeding OK"
