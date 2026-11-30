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
adb shell monkey -p pe.clinicacardenas.pacientes -c android.intent.category.LAUNCHER 1; sleep 25
adb exec-out screencap -p > 00_arranque.png
adb exec-out uiautomator dump /dev/tty | tr '>' '\n' | grep -o 'text="[^"]*"' | head -60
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
for d in $HOME/.maestro/tests/*/; do for p in "$d"*.png; do [ -f "$p" ] && cp "$p" "$OUT/fallo_$(basename $(dirname $p))_$(basename $p)"; done; done
ls -la $OUT
