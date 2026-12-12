#!/bin/bash
# Captura de control (local): editor con CARRIL_CENTRAL marcado → /tmp/render
set -uo pipefail
cd /home/z/my-project
AB="agent-browser"
BASE="${1:-http://localhost:3000}"
ev() { $AB eval "$1" 2>/dev/null | python3 -c '
import sys, json
try:
    v = json.loads(sys.stdin.read().strip())
    print("true" if v is True else "false" if v is False else v)
except Exception:
    print("")' 2>/dev/null; }
$AB close >/dev/null 2>&1 || true
$AB set viewport 414 896 >/dev/null 2>&1
$AB open "$BASE" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 1
if [ "$(ev '!!document.querySelector("input[type=email]")')" = "true" ]; then
  $AB find first "input[type=email]" fill "mister@cfmetodo.es" >/dev/null 2>&1
  $AB find first "input[type=password]" fill "metodo2025" >/dev/null 2>&1
  $AB find first "button[type=submit]" click >/dev/null 2>&1
  for i in $(seq 1 30); do
    [ "$(ev '!document.querySelector("input[type=email]")')" = "true" ] && break
    sleep 1
  done
  sleep 1
fi
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
$AB eval "(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Nueva tarea'));if(b){b.click();return 'ok'}return 'no'})()" >/dev/null 2>&1
sleep 2
$AB eval "document.querySelector('[data-testid=editor-zona-CARRIL_CENTRAL]').click()" >/dev/null 2>&1
sleep 0.6
$AB eval "(()=>{const o=document.querySelector('[data-testid=editor-zona-overlay]');if(o)o.scrollIntoView({block:'center'});return 'ok'})()" >/dev/null 2>&1
sleep 0.6
mkdir -p /tmp/render
$AB screenshot /tmp/render/editor-zona-carril-central.png >/dev/null 2>&1
$AB eval "document.querySelector('[data-testid=editor-zona-BANDA_IZQUIERDA]').click()" >/dev/null 2>&1
sleep 0.6
$AB screenshot /tmp/render/editor-zona-banda-izq.png >/dev/null 2>&1
$AB close >/dev/null 2>&1 || true
echo "capturas: /tmp/render/editor-zona-carril-central.png /tmp/render/editor-zona-banda-izq.png"
