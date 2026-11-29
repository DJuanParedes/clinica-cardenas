# ---------- 1) Compilación de Angular ----------
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund --loglevel=error
COPY . .
RUN npx ng build --configuration production

# ---------- 2) Servidor estático (~20 MB) ----------
FROM nginx:1.30-alpine
# Parches de seguridad de Alpine publicados después de la imagen base
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/clinica/browser /usr/share/nginx/html
EXPOSE 80
