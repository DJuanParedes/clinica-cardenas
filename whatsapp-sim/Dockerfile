FROM node:24-alpine
WORKDIR /app
COPY server.js .
RUN apk upgrade --no-cache && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-*
RUN mkdir -p /data && chown node:node /data
USER node
ENV PORT=8094 DATA_FILE=/data/whatsapp.json
EXPOSE 8094
HEALTHCHECK --interval=10s --timeout=3s --retries=5 CMD wget -qO- http://127.0.0.1:8094/health || exit 1
CMD ["node", "server.js"]
