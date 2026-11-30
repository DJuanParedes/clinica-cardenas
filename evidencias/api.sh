#!/usr/bin/env bash
# Pruebas reales contra el servicio levantado con docker compose (datos semilla).
set -u
B=http://localhost:9081/api/v1
sep(){ echo; echo "===== $1"; }
j(){ python3 -c 'import sys,json;d=json.load(sys.stdin);print(json.dumps(d,ensure_ascii=False)[:600])' 2>/dev/null; }
sep "1. Ruta protegida sin token -> 401"
curl -s -o /tmp/r -w "HTTP %{http_code}\n" $B/appointments; cat /tmp/r | j
sep "2. Login del personal (caja) -> 200 con JWT"
CAJA=$(curl -s -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"username":"caja","password":"Clinica2026"}')
echo "$CAJA" | python3 -c 'import sys,json;d=json.load(sys.stdin);t=d["token"];print("token:",t[:25]+"…", "expira en",d.get("expiresInMinutes"),"min, rol:",d["user"].get("role"))'
TC=$(echo "$CAJA" | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
sep "3. Caja pide la historia clínica (sin HISTORIA_CLINICA) -> 403"
curl -s -o /tmp/r -w "HTTP %{http_code}\n" -H "Authorization: Bearer $TC" $B/patients/1/anamnesis; cat /tmp/r | j
sep "4. La sesión de caja sigue válida después del 403 -> 200"
curl -s -o /dev/null -w "HTTP %{http_code} (GET /patients?size=1)\n" -H "Authorization: Bearer $TC" "$B/patients?size=1"
sep "5. Login del paciente (contraseña errada -> 401, correcta -> 200)"
curl -s -o /tmp/r -w "HTTP %{http_code}\n" -X POST $B/portal/auth/login -H 'Content-Type: application/json' -d '{"docType":"DNI","docNumber":"45872196","password":"Incorrecta99"}'; cat /tmp/r | j
P=$(curl -s -X POST $B/portal/auth/login -H 'Content-Type: application/json' -d '{"docType":"DNI","docNumber":"45872196","password":"Paciente2026"}')
TP=$(echo "$P" | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
echo "token paciente: ${TP:0:25}…"
H=(-H "Authorization: Bearer $TP" -H 'Content-Type: application/json')
sep "6. READ: citas del paciente"
LIST(){ curl -s "${H[@]}" $B/portal/appointments | python3 -c 'import sys,json;d=json.load(sys.stdin);u=d.get("upcoming",[]);print(len(u),"citas próximas");[print(" ",a.get("id"),a.get("startAt"),a.get("status"),a.get("reason")) for a in u]'; }
LIST
sep "7. CREATE con Idempotency-Key (se envía dos veces: misma cita, sin duplicar)"
OPT=$(curl -s "${H[@]}" "$B/portal/booking/options")
read DID RC < <(echo "$OPT" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(d["dentists"][0]["id"],d["reasons"][0]["code"])')
SLOT=""; for i in 1 2 3 4 5 6 7 8 9 10; do D=$(date -d "+$i day" +%F); S=$(curl -s "${H[@]}" "$B/portal/booking/slots?dentistId=$DID&date=$D&reasonCode=$RC" | python3 -c 'import sys,json;s=json.load(sys.stdin).get("slots",[]);print(s[len(s)//2] if s else "")'); [ -n "$S" ] && SLOT=$S && break; done
echo "odontólogo $DID · motivo $RC · horario $SLOT"
K=evidencia-$(date +%s)
for n in 1 2; do curl -s -o /tmp/r -w "envío $n: HTTP %{http_code} -> " "${H[@]}" -H "Idempotency-Key: $K" -X POST $B/portal/appointments -d "{\"dentistId\":$DID,\"startAt\":\"$SLOT\",\"reasonCode\":\"$RC\",\"notes\":\"Prueba E2E del informe\"}"; cat /tmp/r; echo; done
NEW=$(python3 -c 'import json;print(json.load(open("/tmp/r")).get("id",""))')
LIST
sep "8. UPDATE: reprogramar la cita $NEW"
S2=""; for i in 2 3 4 5 6 7 8 9 10 11; do D=$(date -d "+$i day" +%F); S2=$(curl -s "${H[@]}" "$B/portal/booking/slots?dentistId=$DID&date=$D&reasonCode=$RC&excludeId=$NEW" | python3 -c 'import sys,json;s=json.load(sys.stdin).get("slots",[]);print(s[-1] if s else "")'); [ -n "$S2" ] && [ "$S2" != "$SLOT" ] && break; done
curl -s -o /tmp/r -w "HTTP %{http_code} -> " "${H[@]}" -X POST $B/portal/appointments/$NEW/reschedule -d "{\"dentistId\":$DID,\"startAt\":\"$S2\"}"; cat /tmp/r; echo
sep "9. Rechazo de validación con detalle por campo -> 400"
curl -s -o /tmp/r -w "HTTP %{http_code}\n" "${H[@]}" -X PUT $B/portal/me/contact -d '{"phone":"987654321","email":"correo-invalido"}'; cat /tmp/r | j
sep "10. DELETE lógico: cancelar la cita $NEW"
curl -s -o /tmp/r -w "HTTP %{http_code} -> " "${H[@]}" -X POST $B/portal/appointments/$NEW/cancel -d '{"reason":"Prueba del informe"}'; cat /tmp/r; echo
LIST
sep "10b. Cita que queda programada para la prueba sin conexión en el emulador"
S3=""; for i in 1 2 3 4 5 6 7 8; do D=$(date -d "+$i day" +%F); S3=$(curl -s "${H[@]}" "$B/portal/booking/slots?dentistId=$DID&date=$D&reasonCode=$RC" | python3 -c 'import sys,json;s=json.load(sys.stdin).get("slots",[]);print(s[0] if s else "")'); [ -n "$S3" ] && break; done
curl -s -w "  HTTP %{http_code}\n" "${H[@]}" -H "Idempotency-Key: emu-$(date +%s)" -X POST $B/portal/appointments -d "{\"dentistId\":$DID,\"startAt\":\"$S3\",\"reasonCode\":\"$RC\"}"
LIST
sep "11. Ping del servicio"
curl -s -w "  HTTP %{http_code}\n" $B/portal/auth/ping
