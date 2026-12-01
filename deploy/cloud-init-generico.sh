#!/bin/bash
set -eux
exec > /var/log/clinica-instalacion.log 2>&1
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
export DEBIAN_FRONTEND=noninteractive HOME=${HOME:-/root}
apt-get update -y && apt-get install -y git curl openssl
curl -fsSL https://get.docker.com | sh
ADMIN=$(getent passwd 1000 | cut -d: -f1 || true)
[ -n "$ADMIN" ] && usermod -aG docker "$ADMIN"
if command -v ufw >/dev/null && ufw status | grep -q active; then ufw allow 80/tcp; ufw allow 443/tcp; fi
[ -d /opt/clinica ] || git clone -b sprint-final-todas-las-hu https://github.com/DJuanParedes/clinica-cardenas.git /opt/clinica
bash /opt/clinica/deploy/instalar.sh
