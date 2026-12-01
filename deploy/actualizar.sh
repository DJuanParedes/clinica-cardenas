#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
git config --system --get-all safe.directory 2>/dev/null | grep -qxF "$(pwd)" || git config --system --add safe.directory "$(pwd)" || true
RAMA=$(git rev-parse --abbrev-ref HEAD)
git fetch -q origin "$RAMA"
MARCA=/var/lib/clinica-imagenes-actualizadas
SEMANAL=0
if [ ! -f "$MARCA" ] || [ -n "$(find "$MARCA" -mtime +6 2>/dev/null)" ]; then SEMANAL=1; fi
if [ "$(git rev-parse HEAD)" = "$(git rev-parse "origin/$RAMA")" ] && [ "${1:-}" != "--forzar" ] && [ "$SEMANAL" = 0 ]; then exit 0; fi
echo "== $(date '+%F %T') actualizando a $(git rev-parse --short "origin/$RAMA"): $(git log -1 --format=%s "origin/$RAMA")"
bash deploy/respaldo.sh || echo "aviso: no se pudo hacer la copia previa"
ANTES=$(git rev-parse HEAD)
git reset -q --hard "origin/$RAMA"
chown -R "$(getent passwd 1000 | cut -d: -f1 || echo root)": . 2>/dev/null || true
docker compose -f docker-compose.yml -f deploy/docker-compose.nube.yml build --pull
docker compose -f docker-compose.yml -f deploy/docker-compose.nube.yml pull -q --ignore-buildable
docker compose -f docker-compose.yml -f deploy/docker-compose.nube.yml up -d --remove-orphans
touch "$MARCA" 2>/dev/null || true
if ! git diff --quiet "$ANTES" HEAD -- deploy/Caddyfile; then
  docker compose -f docker-compose.yml -f deploy/docker-compose.nube.yml restart caddy
fi
docker image prune -f > /dev/null
echo "== $(date '+%F %T') listo"
