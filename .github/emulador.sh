#!/bin/bash
# Instala y abre la app en un Android simulado
mkdir -p salida
prueba(){
  adb install -r "$1"
  # Reintenta: en un emulador nuevo se actualizan los servicios de Google y Android cierra las apps que los usan
  for n in 1 2 3 4; do
    adb logcat -c
    adb shell am start -W -n "$2/mx.misapps.MainActivity" > "salida/$3.txt" 2>&1
    sleep 15
    adb exec-out screencap -p > "salida/$3.png"
    adb logcat -d | grep -E "AndroidRuntime|FATAL|Fatal signal|chromium|$2" | tail -80 >> "salida/$3.txt"
    if grep -qE "FATAL EXCEPTION|Fatal signal|Uncaught" "salida/$3.txt"; then break; fi
    if adb shell pidof "$2"; then return; fi
  done
  cat "salida/$3.txt"; mal=1
}
prueba apk/MiServicio.apk mx.miservicio.app app

# ¿Llega el recordatorio de Mi Servicio? Se le deja uno para dentro de 20 segundos y se simula reiniciar el celular
A=mx.miservicio.app
adb root; sleep 5; adb wait-for-device
adb shell pm grant $A android.permission.POST_NOTIFICATIONS
adb shell am force-stop $A
U=$(adb shell stat -c %u /data/data/$A | tr -d '\r')
M=$(( ($(adb shell date +%s | tr -d '\r') + 20) * 1000 ))
printf '<?xml version="1.0" encoding="utf-8" standalone="yes" ?>\n<map><string name="lista">[[%s,&quot;Te toca: Alabanza&quot;,&quot;Domingo a las 10&quot;]]</string></map>' "$M" > avisos.xml
adb push avisos.xml /data/data/$A/shared_prefs/avisos.xml; adb shell chown $U:$U /data/data/$A/shared_prefs/avisos.xml; adb shell restorecon /data/data/$A/shared_prefs/avisos.xml
adb shell am broadcast -a android.intent.action.BOOT_COMPLETED --include-stopped-packages -n $A/mx.misapps.Avisos > salida/aviso.txt 2>&1
adb shell dumpsys alarm | grep -m3 "$A" >> salida/aviso.txt
adb shell input keyevent HOME; sleep 100
adb shell dumpsys notification --noredact | grep -E "Te toca: Alabanza" | head -3 >> salida/aviso.txt
adb shell cmd statusbar expand-notifications; sleep 3; adb exec-out screencap -p > salida/aviso.png
grep -q "Te toca: Alabanza" salida/aviso.txt || mal=1
# ¿Se entera Mi Servicio de un cambio del rol con la app cerrada? Se usa un rol de ejemplo publicado en GitHub
adb shell am force-stop $A
printf '<?xml version="1.0" encoding="utf-8" standalone="yes" ?>\n<map><string name="conf">{&quot;url&quot;:&quot;https://raw.githubusercontent.com/%s/%s/.github/rol-prueba.json&quot;,&quot;yo&quot;:&quot;juliano&quot;,&quot;dia&quot;:1,&quot;hr&quot;:2,&quot;v&quot;:1,&quot;mios&quot;:[]}</string></map>' "$GITHUB_REPOSITORY" "$GITHUB_SHA" > nube.xml
adb push nube.xml /data/data/$A/shared_prefs/nube.xml; adb shell chown $U:$U /data/data/$A/shared_prefs/nube.xml; adb shell restorecon /data/data/$A/shared_prefs/nube.xml
adb shell am broadcast -a android.intent.action.BOOT_COMPLETED --include-stopped-packages -n $A/mx.misapps.Avisos > salida/nube.txt 2>&1
sleep 5; adb shell cmd jobscheduler run -f $A 7 >> salida/nube.txt 2>&1; sleep 15
adb shell dumpsys notification --noredact | grep -E "servicio nuevo|Alabanza: " | head -4 >> salida/nube.txt
adb shell cat /data/data/$A/shared_prefs/avisos.xml >> salida/nube.txt
adb exec-out screencap -p > salida/nube.png
grep -q "Te toca un servicio nuevo" salida/nube.txt || mal=1
# ¿Llegan los mensajes y los cambios del rol al momento, con la app cerrada?
adb shell am force-stop $A
printf '<?xml version="1.0" encoding="utf-8" standalone="yes" ?>\n<map><string name="conf">{&quot;url&quot;:&quot;https://example.com/&quot;,&quot;yo&quot;:&quot;Juliano&quot;,&quot;dia&quot;:1,&quot;hr&quot;:2,&quot;v&quot;:2,&quot;mios&quot;:[&quot;2099-01-08|10:00|Alabanza&quot;]}</string></map>' > nube.xml
adb push nube.xml /data/data/$A/shared_prefs/nube.xml; adb shell chown $U:$U /data/data/$A/shared_prefs/nube.xml; adb shell restorecon /data/data/$A/shared_prefs/nube.xml
CONF=$(node .github/aviso.mjs preparar) || mal=1
adb shell "am start-foreground-service -n $A/mx.misapps.Enlace --es conf '$CONF'" > salida/enlace.txt 2>&1; sleep 15
node .github/aviso.mjs mandar >> salida/enlace.txt 2>&1; node .github/aviso.mjs cambiar >> salida/enlace.txt 2>&1; sleep 8
adb shell dumpsys notification --noredact | grep -E "android.(title|text)=" >> salida/enlace.txt
adb exec-out screencap -p > salida/enlace.png
grep -q "no es el 8, es el 7" salida/enlace.txt && grep -q "Ahora te toca Alabanza: .*7 de enero" salida/enlace.txt || mal=1
adb logcat -d | grep -E "FATAL|AndroidRuntime" | tail -10 >> salida/enlace.txt
[ -z "$mal" ] && echo "::notice title=emulador::$(tail -n 12 salida/enlace.txt | awk '{printf "%s%%0A", $0}')"
[ -n "$mal" ] && echo "::error title=emulador::$(tail -n 25 salida/aviso.txt salida/nube.txt salida/enlace.txt | cut -c1-300 | sed 's/%/%25/g' | awk '{printf "%s%%0A", $0}')"
exit ${mal:-0}
