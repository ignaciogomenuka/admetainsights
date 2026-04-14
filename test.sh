#!/bin/bash
ROOT="$(cd "$(dirname "$0")" && pwd)"

cleanup() {
  kill $BACKEND_PID $FRONTEND_PID 2>/dev/null
}
trap cleanup EXIT

echo "→ Iniciando backend..."
cd "$ROOT/backend" && npm run dev &>/tmp/adm-backend.log &
BACKEND_PID=$!

echo "→ Iniciando frontend..."
cd "$ROOT/frontend" && npm run dev &>/tmp/adm-frontend.log &
FRONTEND_PID=$!

echo "→ Esperando servidores (5s)..."
sleep 5

echo "→ Corriendo todos los tests..."
cd "$ROOT/frontend"
env $(cat .env.test) npx playwright test --reporter=list,html

echo ""
echo "→ Abriendo reporte..."
npx playwright show-report
