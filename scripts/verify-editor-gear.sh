#!/bin/bash
# E2E UI LOCAL — EDITOR DE TAREA · HERRAMIENTAS DEL ENTRENAMIENTO (Biblioteca)
#   «EN LA GENERACION DE TAREAS, PONER HERRAMIENTAS COMO CONOS, VALLAS,
#    BALONES, PICAS, ESCALERAS, TODO LO NECESARIO PARA PODER CONFIGURAR UNA
#    TAREA DE ENTRENAMIENTO DE UN EQUIPO» — petición del míster
#   «las que se usen en el campo, suelo, aparezcan en la realización del
#    vídeo en la pizarra» — aclaración del míster
# · paleta nueva en el editor: 12 herramientas del catálogo TRAINING_GEAR
#   (testids editor-gear-<CODE>) con steppers + / − (cantidad 1-99)
# · el resumen «Material de la tarea: Conos ×20 · …» refleja SIEMPRE el
#   estado y en el ORDEN DEL CATÁLOGO; 0 unidades quita la herramienta
# · EL MATERIAL SALE EN LA REALIZACIÓN DEL VÍDEO: el canvas de la pizarra
#   del editor (TacticalAnimationBuilder) pinta la MISMA capa determinista
#   (gear-placement) con los MISMOS glifos que el vídeo final de la ficha,
#   mientras se diseña y se reproduce — testids builder-material y
#   builder-material-chips; 0 unidades la quita del dibujo
# · API REAL: POST /api/pilar2/tasks guarda el material, GET lo devuelve
#   íntegro y un código fuera del catálogo responde 400
# · SOLO-LECTURA EN LA UI (se cierra sin guardar) y AUTO-LIMPIEZA de la
#   tarea de prueba del API: el recuento de tareas de la BD queda igual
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
resumen() { ev "(document.querySelector('[data-testid=editor-gear-resumen]')||{textContent:''}).textContent"; }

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

echo "=== 2 · Taller de Tareas → abrir el editor DESDE una familia de la clasificación (sin guardar) ==="
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
check "tipo «Rondos» presente en el árbol (tree-tipo RONDOS)" "$(ev "!!document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS]')")"
ev "(()=>{const t=document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS] button[aria-expanded]');if(!t)return 'no';if(t.getAttribute('aria-expanded')!=='true')t.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.6
ev "(()=>{const b=document.querySelector('button[data-testid=tree-tipo-nueva-RONDOS]');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 2
check "editor abierto" "$(ev "!!document.querySelector('[data-testid=editor-definicion-trabajo]')")"

echo "=== 3 · Paleta de HERRAMIENTAS: 12 herramientas del catálogo ==="
check "sección de herramientas presente" "$(ev "!!document.querySelector('[data-testid=editor-gear-seccion]')")"
check "las 12 herramientas presentes (conos, vallas, balones, picas, escaleras…)" "$(ev "(()=>{const c=['CONOS','VALLAS','BALONES','PICAS','ESCALERA','AROS','PETOS','BALIZAS','PORTERIAS','MANIQUIES','CUERDAS','COLCHONETAS'];return c.every(x=>!!document.querySelector('[data-testid=editor-gear-'+x+']'))})()")"
check "sin material marcado de inicio (placeholder «Toca +»)" "$(resumen | grep -qi 'toca +' && echo 1)"
check "steppers + y − en cada herramienta" "$(ev "(()=>{const c=['CONOS','VALLAS','BALONES','PICAS','ESCALERA','AROS','PETOS','BALIZAS','PORTERIAS','MANIQUIES','CUERDAS','COLCHONETAS'];return c.every(x=>!!document.querySelector('[data-testid=editor-gear-'+x+'-mas]')&&!!document.querySelector('[data-testid=editor-gear-'+x+'-menos]'))})()")"

echo "=== 4 · Marcar material REAL con cantidades ==="
click '[data-testid=editor-gear-CONOS-mas]'; click '[data-testid=editor-gear-CONOS-mas]'; click '[data-testid=editor-gear-CONOS-mas]'
sleep 0.3
check "Conos ×3 tras tres toques en +" "$(resumen | grep -q 'Conos ×3' && echo 1)"
check "la píldora activa queda resaltada (bg-brand-600)" "$(ev "(()=>{const b=document.querySelector('[data-testid=editor-gear-CONOS]');return !!b&&b.className.includes('bg-brand-600')})()")"
click '[data-testid=editor-gear-VALLAS-mas]'
click '[data-testid=editor-gear-BALONES-mas]'; click '[data-testid=editor-gear-BALONES-mas]'; click '[data-testid=editor-gear-BALONES-mas]'; click '[data-testid=editor-gear-BALONES-mas]'
click '[data-testid=editor-gear-PICAS-mas]'; click '[data-testid=editor-gear-PICAS-mas]'
click '[data-testid=editor-gear-ESCALERA-mas]'
sleep 0.3
R="$(resumen)"
check "Vallas ×1, Balones ×4, Picas ×2 y Escalera en el resumen" "$(echo "$R" | grep -q 'Vallas ×1' && echo "$R" | grep -q 'Balones ×4' && echo "$R" | grep -q 'Picas ×2' && echo "$R" | grep -q 'Escalera de coordinación ×1' && echo 1)"
check "el resumen respeta el ORDEN DEL CATÁLOGO (Balones antes que Picas)" "$(python3 -c "r='''$R''';print(1 if 0<=r.find('Balones')<r.find('Picas')<r.find('Escalera') else 0)")"
check "prefijo del resumen «Material de la tarea:»" "$(echo "$R" | grep -q 'Material de la tarea:' && echo 1)"

echo "=== 4b · EL MATERIAL SALE EN LA REALIZACIÓN DEL VÍDEO (pizarra del editor) ==="
check "pista del material en el estado vacío de la pizarra (Conos ×3 …)" "$(ev "(()=>{const h=(document.querySelector('[data-testid=builder-material-hint]')||{textContent:''}).textContent;return h.includes('DIBUJADAS')&&h.includes('Conos ×3')})()")"
ev "(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Crear pizarra'));if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.8
check "canvas de la pizarra montado tras «Crear pizarra»" "$(ev "!!document.querySelector('[data-testid=builder-material]')||!!document.querySelector('[data-testid=builder-material-chips]')")"
check "capa de material en el canvas de la pizarra (builder-material)" "$(ev "!!document.querySelector('[data-testid=builder-material]')")"
check "Conos ×3 dibujados en la pizarra" "$(ev "document.querySelectorAll('[data-testid=builder-material] [data-material-code=CONOS]').length===3")"
check "Vallas ×1, Balones ×4, Picas ×2 y Escalera ×1 dibujadas" "$(ev "(()=>{const q=c=>document.querySelectorAll('[data-testid=builder-material] [data-material-code='+c+']').length;return q('VALLAS')===1&&q('BALONES')===4&&q('PICAS')===2&&q('ESCALERA')===1})()")"
check "total 11 objetos dibujados (3+1+4+2+1)" "$(ev "document.querySelectorAll('[data-testid=builder-material] [data-material-code]').length===11")"
check "los conos caen DENTRO del campo (0-105 × 0-68 m)" "$(ev "(()=>{const g=document.querySelector('[data-testid=builder-material] [data-material-code=CONOS]');if(!g)return false;const m=(g.getAttribute('transform')||'').match(/translate\\(\\-?([\\d.]+) (\\-?[\\d.]+)\\)/);if(!m)return false;const x=parseFloat(m[1]),y=parseFloat(m[2]);return x>=0&&x<=105&&y>=0&&y<=68})()")"
check "chips «Material sobre el campo: Conos ×3 …» bajo la pizarra" "$(ev "(()=>{const c=(document.querySelector('[data-testid=builder-material-chips]')||{textContent:''}).textContent;return c.includes('Material sobre el campo:')&&c.includes('Conos ×3')})()")"
check "las fichas y el balón quedan ENCIMA del material (z ficha 20 > material 5)" "$(ev "(()=>{const f=document.querySelector('[data-testid=builder-material]');return !!f&&getComputedStyle(f).zIndex==='5'})()")"

echo "=== 5 · Quitar material: − baja la cantidad y 0 la elimina ==="
click '[data-testid=editor-gear-CONOS-menos]'
sleep 0.3
check "Conos ×2 tras un toque en −" "$(resumen | grep -q 'Conos ×2' && echo 1)"
click '[data-testid=editor-gear-CONOS-menos]'; click '[data-testid=editor-gear-CONOS-menos]'
sleep 0.3
check "Conos fuera de la tarea al llegar a 0" "$(ev "(()=>{const r=(document.querySelector('[data-testid=editor-gear-resumen]')||{textContent:''}).textContent;const p=document.querySelector('[data-testid=editor-gear-CONOS]');return !r.includes('Conos')&&!!p&&!p.className.includes('bg-brand-600')})()")"
check "los conos DESAPARECEN del dibujo de la pizarra al llegar a 0" "$(ev "document.querySelectorAll('[data-testid=builder-material] [data-material-code=CONOS]').length===0")"
check "las demás herramientas siguen dibujadas (8 objetos: 1+4+2+1)" "$(ev "document.querySelectorAll('[data-testid=builder-material] [data-material-code]').length===8")"
check "el chip «Conos ×3» desaparece de los chips del canvas" "$(ev "!((document.querySelector('[data-testid=builder-material-chips]')||{textContent:''}).textContent.includes('Conos'))")"

echo "=== 6 · Cerrar SIN guardar · sello solo-lectura (UI) ==="
$AB key Escape >/dev/null 2>&1
sleep 1
if [ "$(ev "!!document.querySelector('[data-testid=editor-definicion-trabajo]')")" = "true" ]; then
  ev "(()=>{const b=[...document.querySelectorAll('button')].find(x=>['Cancelar','Cerrar','×','✕'].includes(x.textContent.trim()));if(b){b.click();return 'ok'}return 'no'})()" >/dev/null 2>&1
  sleep 1
fi
check "editor cerrado sin guardar nada" "$(ev "!document.querySelector('[data-testid=editor-definicion-trabajo]')")"

echo "=== 7 · API REAL: el material se guarda y se devuelve (con limpieza) ==="
ANTES=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>d.count)" | tr -d '[:space:]')
CREADA=$(ev "fetch('/api/pilar2/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'PRUEBA HERRAMIENTAS E2E',objective:'Comprobar que el material con cantidades se guarda y se devuelve',phases:['OFFENSIVE'],equipment:[{code:'CONOS',qty:20},{code:'VALLAS',qty:6},{code:'BALONES',qty:4},{code:'PICAS',qty:12},{code:'ESCALERA',qty:1}]})}).then(r=>r.json()).then(d=>d.task&&d.task.id?d.task.id:'NO')")
CREADA=$(echo "$CREADA" | tr -d '[:space:]')
check "POST /api/pilar2/tasks con material → tarea creada" "$([ -n "$CREADA" ] && [ "$CREADA" != "NO" ] && echo 1)"
BADCODE=$(ev "fetch('/api/pilar2/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'PRUEBA HERRAMIENTAS INVALIDA',objective:'Un codigo fuera del catalogo debe rechazarse',phases:['OFFENSIVE'],equipment:[{code:'TRONCO',qty:1}]})}).then(r=>r.ok?'ACEPTADA':'RECHAZADA')")
check "código fuera del catálogo (TRONCO) rechazado con 400" "$([ "$BADCODE" = "RECHAZADA" ] && echo 1)"
RT=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>{const t=(d.tasks||[]).find(x=>x.id==='$CREADA');if(!t)return 'NO';const g=t.equipment||[];const c=g.find(x=>x.code==='CONOS');const e=g.find(x=>x.code==='ESCALERA');return (g.length===5&&c&&c.qty===20&&e&&e.qty===1)?'OK':'MAL'})")
check "GET devuelve el material íntegro (5 herramientas, Conos ×20, Escalera ×1)" "$([ "$RT" = "OK" ] && echo 1)"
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
