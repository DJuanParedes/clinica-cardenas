#!/usr/bin/env bash
# Corre dentro del emulador (android-emulator-runner). Ejecuta los flujos de Maestro y alterna el modo avión con adb.
set -x
export PATH="$PATH:$HOME/.maestro/bin"
OUT=$GITHUB_WORKSPACE/capturas; mkdir -p $OUT; cd $OUT
adb devices
adb shell getprop ro.build.version.release
adb shell getprop ro.product.model
adb install -r $GITHUB_WORKSPACE/movil/androidApp/build/outputs/apk/debug/androidApp-debug.apk
F=$GITHUB_WORKSPACE/.maestro
maestro test $F/01_ingreso.yaml || true
maestro test $F/02_permiso_denegado.yaml || true
adb shell pm grant pe.clinicacardenas.pacientes android.permission.POST_NOTIFICATIONS
adb shell am force-stop pe.clinicacardenas.pacientes
maestro test $F/03_permiso_concedido.yaml || true
echo "== Modo avión ACTIVADO"
adb shell cmd connectivity airplane-mode enable; sleep 8
adb shell settings get global airplane_mode_on
maestro test $F/04_sin_conexion.yaml || true
echo "== Estado de la base local del teléfono (tabla operacion_pendiente) en modo avión"
adb shell "run-as pe.clinicacardenas.pacientes ls databases" || true
echo "== Modo avión DESACTIVADO"
adb shell cmd connectivity airplane-mode disable; sleep 15
maestro test $F/05_sincronizar.yaml || true
ls -la $OUT
