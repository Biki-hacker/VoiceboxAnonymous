#!/usr/bin/env bash
set -euo pipefail

echo "=== VoiceBox Local Production-Parity Check ==="

missing=0
for bin in node npm docker supabase; do
  if command -v "$bin" >/dev/null 2>&1; then
    echo "[OK] $bin: $(command -v "$bin")"
  else
    echo "[MISSING] $bin not found in PATH"
    missing=1
  fi
done

if [ "$missing" -ne 0 ]; then
  echo "Install missing host tools (Node.js 20+, Docker Engine, Supabase CLI) before booting local parity."
  exit 1
fi

echo "--- Checking Docker services (MongoDB + Mailpit) ---"
docker compose ps

echo "--- Checking MongoDB replica set rs0 ---"
docker exec voicebox-mongo-local mongosh --quiet --eval "rs.status().set"

echo "--- Checking Mailpit UI/API ---"
curl -sf http://127.0.0.1:8025/api/v1/info >/dev/null && echo "[OK] Mailpit reachable on :8025"

echo "--- Checking Supabase local status ---"
supabase status

echo "--- Checking Brevo mock ---"
curl -sf http://127.0.0.1:4025/health && echo ""

echo "--- Checking Backend /health ---"
curl -sf http://127.0.0.1:5000/health && echo ""

echo "=== All local parity checks passed ==="
