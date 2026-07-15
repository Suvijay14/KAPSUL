#!/usr/bin/env bash
# Headless unit tests.
# When npm/node is running under Rosetta on Apple Silicon, child processes are
# x86_64 and pydantic_core (arm64 wheel) fails to dlopen. Force native arm64.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

is_apple_silicon=0
if [[ "$(uname -s)" == "Darwin" ]] && [[ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" == "1" ]]; then
  is_apple_silicon=1
fi

if [[ "$is_apple_silicon" == "1" ]] && command -v arch >/dev/null 2>&1; then
  exec arch -arm64 python3 -m pytest tests/ -q "$@"
fi
exec python3 -m pytest tests/ -q "$@"
