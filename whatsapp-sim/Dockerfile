# Simulador de WhatsApp (compatible con WhatsApp Cloud API de Meta), sin dependencias: ~45 MB.
# Ningún mensaje sale a celulares reales: todo se ve en el panel http://localhost:9084
FROM node:24-alpine
WORKDIR /app
COPY server.js .
# Imagen de ejecución sin npm, npx, corepack ni yarn (no se usan al correr y arrastran librerías con fallas)
# y con los parches de seguridad de Alpine aplicados.
RUN apk upgrade --no-cache && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-*
RUN mkdir -p /data && chown node:node /data
USER node
ENV PORT=8094 DATA_FILE=/data/whatsapp.json
EXPOSE 8094
HEALTHCHECK --interval=10s --timeout=3s --retries=5 CMD wget -qO- http://127.0.0.1:8094/health || exit 1
CMD ["node", "server.js"]
