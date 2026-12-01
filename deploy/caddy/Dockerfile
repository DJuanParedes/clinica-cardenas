FROM caddy:2.11-builder-alpine AS build
RUN xcaddy build \
    --replace golang.org/x/net=golang.org/x/net@v0.62.0 \
    --replace github.com/klauspost/compress=github.com/klauspost/compress@v1.20.2

FROM caddy:2.11-alpine
RUN apk upgrade --no-cache
COPY --from=build /usr/bin/caddy /usr/bin/caddy
