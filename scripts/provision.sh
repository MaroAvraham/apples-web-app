#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"
cd "$REPO_ROOT"

echo "=== [1/3] Cleaning any previous environment (containers, networks, volumes) ==="
docker compose down -v --remove-orphans

echo "=== [2/3] Building images and provisioning architecture from scratch ==="
docker compose up -d --build --wait

echo "=== [3/3] Provisioning complete. Current container status: ==="
docker compose ps
