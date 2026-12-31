#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
    echo "Потрібні Node.js 18+ та npm." >&2
    exit 1
fi

cd "$APP_DIR"

if [ ! -x node_modules/.bin/electron ]; then
    npm install --no-audit --no-fund
fi

exec ./node_modules/.bin/electron .
