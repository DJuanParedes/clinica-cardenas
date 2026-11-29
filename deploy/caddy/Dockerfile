# Caddy 2.11 compilado con las versiones corregidas de dos librerías de Go que la imagen oficial aún no trae
# (golang.org/x/net GO-2026-6860 y klauspost/compress GO-2026-6865), más los parches de Alpine.
FROM caddy:2.11-builder-alpine AS build
RUN xcaddy build \
    --replace golang.org/x/net=golang.org/x/net@v0.62.0 \
    --replace github.com/klauspost/compress=github.com/klauspost/compress@v1.20.2

FROM caddy:2.11-alpine
RUN apk upgrade --no-cache
COPY --from=build /usr/bin/caddy /usr/bin/caddy
