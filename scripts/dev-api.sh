#!/bin/sh
# Apple Silicon: npm from nvm is often x86_64 (Rosetta). Universal Python in .venv
# then runs as x86_64 while wheels (pymupdf, pydantic) are arm64 → ImportError.
# Always invoke this venv's Python under arch -arm64 on M-series Macs.
set -e
cd "$(dirname "$0")/.." || exit 1

VENV=".venv"
PY="$VENV/bin/python"
USE_ARM64=false
if [ "$(uname -s)" = "Darwin" ] && [ "$(uname -m)" = "arm64" ]; then
  USE_ARM64=true
fi

run_py() {
  if $USE_ARM64; then
    arch -arm64 "$PY" "$@"
  else
    "$PY" "$@"
  fi
}

# What the API actually needs (not optional transitive deps like mmh3).
venv_ok() {
  run_py -c "import fitz; from supabase import create_client" 2>/dev/null
}

bootstrap_venv() {
  echo "Creating virtualenv in $VENV ..."
  if $USE_ARM64; then
    arch -arm64 python3 -m venv "$VENV"
  else
    python3 -m venv "$VENV"
  fi
  run_py -m pip install --upgrade pip
  run_py -m pip install -r requirements.txt
  echo "Done. Dependencies installed."
}

if [ ! -x "$PY" ]; then
  bootstrap_venv
elif ! venv_ok; then
  echo "Repairing venv (wrong CPU arch or incomplete install) ..."
  rm -rf "$VENV"
  bootstrap_venv
fi

if ! venv_ok; then
  echo ""
  echo "ERROR: Python env still cannot load native extensions."
  echo "Run these commands manually:"
  echo "  cd \"$(pwd)\""
  echo "  rm -rf .venv"
  if $USE_ARM64; then
    echo "  arch -arm64 python3 -m venv .venv"
    echo "  arch -arm64 .venv/bin/python -m pip install -r requirements.txt"
    echo "  arch -arm64 .venv/bin/python -m uvicorn server:app --host 127.0.0.1 --port 8000 --reload"
  else
    echo "  python3 -m venv .venv"
    echo "  .venv/bin/python -m pip install -r requirements.txt"
    echo "  .venv/bin/python -m uvicorn server:app --host 127.0.0.1 --port 8000 --reload"
  fi
  exit 1
fi

echo "Starting API on http://127.0.0.1:8000 ($(
  if $USE_ARM64; then echo 'arm64'; else run_py -c 'import platform; print(platform.machine())'; fi
)) ..."
if $USE_ARM64; then
  exec arch -arm64 "$PY" -m uvicorn server:app --host 127.0.0.1 --port 8000 --reload "$@"
else
  exec "$PY" -m uvicorn server:app --host 127.0.0.1 --port 8000 --reload "$@"
fi
