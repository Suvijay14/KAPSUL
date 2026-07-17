#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [[ -f /etc/secrets/prompts.py ]]; then
  cp /etc/secrets/prompts.py ./prompts.py
  echo "[render_start] Loaded prompts.py from Render secret file"
fi

exec uvicorn server:app --host 0.0.0.0 --port "${PORT:?PORT not set}"
