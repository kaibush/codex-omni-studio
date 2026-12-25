#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> Building Codex Omni Studio (@codex-omni/plugin-sdk + @omni-studio/packager + web + server)..."
pnpm build

if systemctl list-unit-files | grep -q "^omni-studio.service"; then
  echo "==> Restarting omni-studio.service..."
  systemctl restart omni-studio.service
  systemctl status omni-studio.service --no-pager -n 10
else
  echo "==> Build complete. Start standalone service with: pnpm start (default port 8799)"
fi
