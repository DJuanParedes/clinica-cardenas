@echo off
title Clinica Cardenas COMPLETO - actualizar
cd /d "%~dp0"
echo Actualizando la aplicacion (se conservan los datos)...
(docker compose build --pull && docker compose pull -q --ignore-buildable && docker compose up -d) > arranque.log 2>&1
if errorlevel 1 (echo FALLO>> arranque.log & pause & exit /b 1)
echo LISTO>> arranque.log
docker compose ps >> arranque.log 2>&1
start http://localhost:9081
