#!/usr/bin/env bash

set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "$0")" && pwd)"

if [[ ! -x "$PROJECT_ROOT/.venv/bin/python" ]]; then
  echo "Python environment not found. Run the setup commands in README.md first."
  exit 1
fi

if [[ ! -f "$PROJECT_ROOT/.env" ]]; then
  cp "$PROJECT_ROOT/.env.example" "$PROJECT_ROOT/.env"
fi

if [[ -x "$PROJECT_ROOT/.tools/node/bin/npm" ]]; then
  export PATH="$PROJECT_ROOT/.tools/node/bin:$PATH"
elif ! command -v npm >/dev/null 2>&1; then
  echo "npm was not found. Install Node.js LTS, restart the VS Code terminal, and try again."
  exit 1
fi

echo "Refreshing the analysis from the local MySQL database..."
if ! "$PROJECT_ROOT/.venv/bin/python" "$PROJECT_ROOT/analyze.py" --reuse-db; then
  echo
  echo "The analysis could not connect to MySQL. Start the project database first:"
  echo "  docker compose up -d --wait"
  exit 1
fi

cd "$PROJECT_ROOT/dashboard"
if [[ ! -d node_modules ]]; then
  npm install
fi

echo "Starting Xeta. Open the Local URL printed below."
exec npm run dev -- --host 127.0.0.1
