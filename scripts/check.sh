#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

mode=${1:-all}
if [[ $# -gt 1 || ! "$mode" =~ ^(all|backend|frontend)$ ]]; then
  printf 'Usage: %s [all|backend|frontend]\n' "$0" >&2
  exit 2
fi

run() {
  printf '\n>> %s\n' "$*"
  "$@"
}

if [[ "$mode" != frontend ]]; then
  run ruff check .
  run ruff format --check .
fi

if [[ "$mode" != backend ]]; then
  run npm --prefix frontend run lint
  run frontend/node_modules/.bin/tsc --noEmit --project frontend/tsconfig.json
fi

if [[ "$mode" != frontend ]]; then
  run python -m pytest -q --no-header
fi

if [[ "$mode" != backend ]]; then
  run npm --prefix frontend test -- --watch=false
fi

if [[ "$mode" != frontend ]]; then
  run python -m pytest -q backend/tests/test_contract.py
  run python -m openapi_spec_validator docs/openapi.json
fi

if [[ "$mode" != backend ]]; then
  run npm --prefix frontend run build
fi
