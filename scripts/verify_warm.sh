#!/usr/bin/env bash
# Verify Render backend is warm — run after 20+ minutes idle.
# Usage: ./scripts/verify_warm.sh [health_url]
set -euo pipefail

URL="${1:-https://kapsul.onrender.com/api/health}"
MAX_TIME=3
EXPECT_MAX_SEC=2

start_ms="$(python3 - <<'PY'
import time
print(int(time.time() * 1000))
PY
)"

http_code="$(curl -fsS -o /tmp/kapsul_health_body.txt -w '%{http_code}' \
  --max-time "$MAX_TIME" "$URL" 2>/dev/null || echo "000")"

end_ms="$(python3 - <<'PY'
import time
print(int(time.time() * 1000))
PY
)"
elapsed_ms=$(( end_ms - start_ms ))
elapsed_sec="$(python3 - <<PY
print(f"{${elapsed_ms}/1000:.3f}")
PY
)"

if [[ "$http_code" == "200" ]] && (( elapsed_ms <= EXPECT_MAX_SEC * 1000 )); then
  echo "OK warm: status=$http_code elapsed=${elapsed_sec}s url=$URL"
  exit 0
fi

if [[ "$http_code" == "200" ]]; then
  echo "SLOW: status=$http_code elapsed=${elapsed_sec}s (expected <= ${EXPECT_MAX_SEC}s) url=$URL"
  exit 1
fi

echo "COLD or unreachable: status=$http_code elapsed=${elapsed_sec}s url=$URL"
exit 2
