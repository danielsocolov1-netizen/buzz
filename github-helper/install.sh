#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
    echo "Потрібні Node.js 18+ та npm." >&2
    exit 1
fi

cd "$APP_DIR"
chmod +x run.sh
npm install --no-audit --no-fund

APPLICATIONS_DIR="$HOME/.local/share/applications"
mkdir -p "$APPLICATIONS_DIR"
ESCAPED_APP_DIR="${APP_DIR//\\/\\\\}"
ESCAPED_APP_DIR="${ESCAPED_APP_DIR//\"/\\\"}"

cat > "$APPLICATIONS_DIR/github-helper.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=GitHub Helper
Comment=GitHub repositories, pull requests, issues and ZIP downloads
Exec="$ESCAPED_APP_DIR/run.sh"
Icon=utilities-terminal
Terminal=false
Categories=Development;Network;
EOF

echo "Готово. GitHub Helper з'явиться в меню застосунків Linux Mint."
