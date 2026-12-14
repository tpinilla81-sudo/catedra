#!/bin/bash
# E2E UI LOCAL — EL MATERIAL SALE EN EL VÍDEO (pizarra animada)
#   «DONDE ESTAN LAS VALLAS, CONOS..ETC PARA HACER LA TAREA Y Q SALGAN EN
#    EL VIDEO» — petición del míster
# · la pizarra en movimiento (mini en tarjetas + detalle en ficha) dibuja
#   UNA CAPA [data-testid=pizarra-material] con los glifos del material
#   configurado (conos, vallas, picas, escalera, balones…)
# · colocación determinista según la ZONA del campo de la tarea
#   (AREA_RIVAL → el material cae en la zona rival, x > 85 m)
# · cantidades grandes se recortan proporcionalmente para legibilidad
#   (Conos ×20 → 6 dibujados; la cantidad real va en los chips)
# · tarea SIN material → SIN capa (no se estropea lo existente)
# · SOLO-LECTURA EN LA UI (se cierra sin guardar) y AUTO-LIMPIEZA de la
#   tarea de prueba: el recuento de la BD queda igual
set -uo pipefail
cd /home/z/my-project

bash scripts/dev-ensure.sh >/dev/null 2>&1

BASE="${1:-http://localhost:3000}"

PASS=0; FAIL=0
ok()   { PASS=$((PASS+1)); echo "  ✓ $1"; }
bad()  { FAIL=$((FAIL+1)); echo "  ✗ FALLO: $1"; }
check() { if [ "$2" = "1" ] || [ "$2" = "true" ]; then ok "$1"; else bad "$1"; fi }

ev() {
  agent-browser eval "$1" 2>/dev/null | python3 -c '
import sys, json
try:
    v = json.loads(sys.stdin.read().strip())
    if isinstance(v, bool):
        print("true" if v else "false")
    else:
        print(v)
except Exception:
    print("")'
}

AB="agent-browser"
$AB close >/dev/null 2>&1

click() { $AB eval "(()=>{const b=document.querySelector('$1');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1; }
abrirCard() { ev "(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||'').includes('$1'));if(!b)return 'no';b.scrollIntoView({block:'center'});b.click();return 'ok'})()" >/dev/null 2>&1; sleep 1.5; }
# Conteo de glifos de material DENTRO de una tarjeta (o de todo el sheet abierto)
countEn() { ev "(()=>{const raiz=$1;if(!raiz)return -1;return raiz.querySelectorAll('[data-testid=pizarra-material] [data-material-code=$2]').length})()"; }

TITULO="PRUEBA VIDEO MATERIAL"

echo "=== 1 · login demo (móvil 414×896) ==="
$AB set viewport 414 896 >/dev/null 2>&1
$AB open "$BASE" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 1
if [ "$(ev "!!document.querySelector('input[type=email]')")" = "true" ]; then
  $AB find first "input[type=email]" fill "mister@cfmetodo.es" >/dev/null 2>&1
  $AB find first "input[type=password]" fill "metodo2025" >/dev/null 2>&1
  $AB find first "button[type=submit]" click >/dev/null 2>&1
fi
L=""
for i in $(seq 1 30); do
  L=$(ev "!document.querySelector('input[type=email]')")
  [ "$L" = "true" ] && break
  sleep 1
done
check "login completado" "$([ "$L" = "true" ] && echo 1)"

echo "=== 2 · Biblioteca: una tarjeta SIN material NO dibuja capa ==="
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
check "árbol de tareas presente" "$(ev "!!document.querySelector('[data-testid=tasks-tree]')")"
SIN=$(countEn "document.querySelector('[data-testid=tasks-tree]')" 'CONOS')
if [ "$SIN" = "-1" ]; then
  bad "hay tarjetas en el árbol"
else
  check "sin material en tarjetas existentes → sin capa (CONOS=0)" "$([ "$SIN" = "0" ] && echo 1)"
fi

echo "=== 3 · crear tarea de prueba CON material (API, zona ÁREA RIVAL) ==="
ANTES=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>d.count)" | tr -d '[:space:]')
CREADA=$(ev "fetch('/api/pilar2/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'$TITULO E2E',objective:'El material configurado debe salir dibujado sobre el campo en el vídeo',phases:['OFFENSIVE'],fieldZoneLabel:'AREA_RIVAL',equipment:[{code:'CONOS',qty:20},{code:'VALLAS',qty:6},{code:'PICAS',qty:12},{code:'ESCALERA',qty:1},{code:'BALONES',qty:4}]})}).then(r=>r.json()).then(d=>d.task&&d.task.id?d.task.id:'NO')")
CREADA=$(echo "$CREADA" | tr -d '[:space:]')
check "POST con material + zona → tarea creada" "$([ -n "$CREADA" ] && [ "$CREADA" != "NO" ] && echo 1)"

echo "=== 4 · el vídeo (mini pizarra de la tarjeta) dibuja el material ==="
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
# Sin buscador (fuera por el míster 15-12): «Expandir todo» deja el catálogo entero a la vista
buscar() { $AB eval "(()=>{const b=document.querySelector('[data-testid=tree-expand-all]');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1; sleep 1.2; }
buscar "$TITULO"
CARD="(() => { const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('$TITULO')); if(!b) return null; return b; })()"
check "tarjeta de la tarea visible en el árbol" "$(ev "[...document.querySelectorAll('button')].some(x=>x.textContent.includes('$TITULO'))")"
check "capa de material presente en el vídeo mini" "$(ev "(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('$TITULO'));return !!b&&!!b.querySelector('[data-testid=pizarra-material]')})()")"
# Recorte proporcional: 29 objetos → factor 18/29 → CONOS 6 · VALLAS 3 · PICAS 4 · ESCALERA 1 · BALONES 2
check "Conos dibujados = 6 (cap 10 × factor)"  "$([ "$(countEn "$CARD" 'CONOS')"    = "6" ] && echo 1)"
check "Vallas dibujadas = 3"                    "$([ "$(countEn "$CARD" 'VALLAS')"   = "3" ] && echo 1)"
check "Picas dibujadas = 4"                     "$([ "$(countEn "$CARD" 'PICAS')"    = "4" ] && echo 1)"
check "Escalera dibujada = 1"                   "$([ "$(countEn "$CARD" 'ESCALERA')" = "1" ] && echo 1)"
check "Balones dibujados = 2"                   "$([ "$(countEn "$CARD" 'BALONES')"  = "2" ] && echo 1)"
TOTAL=$(ev "(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('$TITULO'));if(!b)return -1;return b.querySelectorAll('[data-material-code]').length})()")
check "total de glifos dentro del cap de legibilidad (≤18): $TOTAL" "$(python3 -c "print(1 if 0 < $TOTAL <= 18 else 0)")"

echo "=== 5 · determinismo: misma colocación tras recargar ==="
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
buscar "$TITULO"
TOTAL2=$(ev "(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('$TITULO'));if(!b)return -1;return b.querySelectorAll('[data-material-code]').length})()")
check "recarga → mismos glifos ($TOTAL = $TOTAL2)" "$([ "$TOTAL" = "$TOTAL2" ] && [ "$TOTAL" != "-1" ] && echo 1)"

echo "=== 6 · la ZONA encuadra el material (ÁREA RIVAL → x > 85 m) ==="
XS=$(ev "(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('$TITULO'));if(!b)return '';return [...b.querySelectorAll('[data-material-code=CONOS]')].map(g=>{const m=g.getAttribute('transform').match(/translate\(([-0-9.]+)/);return m?m[1]:''}).join(',')})()")
check "los conos caen dentro del área rival" "$(python3 -c "xs='''$XS'''.split(',');xs=[float(x) for x in xs if x];print(1 if len(xs)==6 and all(x>85 for x in xs) else 0)")"

echo "=== 7 · ficha (detalle): vídeo con material + chips con cantidades reales ==="
abrirCard "$TITULO"
check "capa de material en la pizarra detalle" "$(ev "(()=>{const d=document.querySelector('[role=dialog]');return !!d&&!!d.querySelector('[data-testid=pizarra-material]')})()")"
CHIPS=$(ev "(document.querySelector('[role=dialog] [data-testid=pizarra-material-chips]')||{textContent:''}).textContent")
check "chips «Material sobre el campo: Conos ×20 · …» (cantidades REALES)" "$(echo "$CHIPS" | grep -q 'Conos ×20' && echo "$CHIPS" | grep -q 'Vallas ×6' && echo "$CHIPS" | grep -q 'Picas ×12' && echo 1)"
$AB key Escape >/dev/null 2>&1; sleep 1

echo "=== 8 · editor: pista «el material sale en el vídeo» ==="
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
ev "(()=>{const t=document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS] button[aria-expanded]');if(!t)return 'no';if(t.getAttribute('aria-expanded')!=='true')t.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.6
ev "(()=>{const b=document.querySelector('button[data-testid=tree-tipo-nueva-RONDOS]');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 2
check "pista de vídeo visible con material vacío" "$(ev "(document.querySelector('[data-testid=editor-gear-videohint]')||{textContent:''}).textContent.includes('vídeo')" )"
click '[data-testid=editor-gear-CONOS-mas]'
sleep 0.3
HINT=$(ev "(document.querySelector('[data-testid=editor-gear-videohint]')||{textContent:''}).textContent")
check "con material marcado la pista menciona DIBUJADO" "$(echo "$HINT" | grep -qi 'DIBUJADO' && echo 1)"
$AB key Escape >/dev/null 2>&1
sleep 1
check "editor cerrado sin guardar nada" "$(ev "!document.querySelector('[data-testid=editor-definicion-trabajo]')")"

echo "=== 9 · auto-limpieza: la BD queda igual ==="
if [ "$CREADA" != "NO" ] && [ -n "$CREADA" ]; then
  node scripts/gear-cleanup.mjs "$CREADA" >/dev/null 2>&1 || true
fi
DESPUES=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>d.count)" | tr -d '[:space:]')
echo "  · tareas antes=$ANTES después=$DESPUES"
check "sello: la BD queda igual (tarea de prueba auto-limpieza)" "$([ -n "$ANTES" ] && [ "$ANTES" = "$DESPUES" ] && echo 1)"

$AB close >/dev/null 2>&1 || true
echo ""
echo "===== RESULTADO: $PASS ✓ · $FAIL ✗ ====="
[ "$FAIL" = "0" ] && exit 0 || exit 1
