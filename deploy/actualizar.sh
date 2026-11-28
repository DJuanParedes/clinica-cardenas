#!/bin/bash
# Si hay cambios nuevos en GitHub: copia la base de datos, descarga el código y reconstruye lo que cambió.
# Lo ejecuta el temporizador clinica-actualizar cada 5 minutos. Manual:  sudo bash deploy/actualizar.sh --forzar
set -euo pipefail
cd "$(dirname "$0")/.."
# El temporizador corre como root y la carpeta es de otro usuario: sin esto git se niega ("dubious ownership")
# y el servidor deja de actualizarse sin avisar.
git config --system --get-all safe.directory 2>/dev/null | grep -qxF "$(pwd)" || git config --system --add safe.directory "$(pwd)" || true
RAMA=$(git rev-parse --abbrev-ref HEAD)
git fetch -q origin "$RAMA"
# Además del código, una vez por semana se vuelven a descargar las imágenes base (Java, Node, Alpine, Nginx,
# MySQL, Caddy) aunque no haya cambios: así llegan los parches de seguridad sin esperar a una versión nueva.
MARCA=/var/lib/clinica-imagenes-actualizadas
SEMANAL=0
if [ ! -f "$MARCA" ] || [ -n "$(find "$MARCA" -mtime +6 2>/dev/null)" ]; then SEMANAL=1; fi
if [ "$(git rev-parse HEAD)" = "$(git rev-parse "origin/$RAMA")" ] && [ "${1:-}" != "--forzar" ] && [ "$SEMANAL" = 0 ]; then exit 0; fi
echo "== $(date '+%F %T') actualizando a $(git rev-parse --short "origin/$RAMA"): $(git log -1 --format=%s "origin/$RAMA")"
bash deploy/respaldo.sh || echo "aviso: no se pudo hacer la copia previa"
ANTES=$(git rev-parse HEAD)
git reset -q --hard "origin/$RAMA"
chown -R "$(getent passwd 1000 | cut -d: -f1 || echo root)": . 2>/dev/null || true
# --pull: descarga la última versión de parche de cada imagen base (antes se reusaba la copia local para siempre).
docker compose -f docker-compose.yml -f deploy/docker-compose.nube.yml build --pull
docker compose -f docker-compose.yml -f deploy/docker-compose.nube.yml pull -q --ignore-buildable
docker compose -f docker-compose.yml -f deploy/docker-compose.nube.yml up -d --remove-orphans
touch "$MARCA" 2>/dev/null || true
# Caddy monta el Caddyfile como archivo suelto: git lo reemplaza por uno nuevo y el contenedor seguiría leyendo
# el viejo. Si cambió, se reinicia Caddy para que tome las rutas nuevas.
if ! git diff --quiet "$ANTES" HEAD -- deploy/Caddyfile; then
  docker compose -f docker-compose.yml -f deploy/docker-compose.nube.yml restart caddy
fi
docker image prune -f > /dev/null
echo "== $(date '+%F %T') listo"
