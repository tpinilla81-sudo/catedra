#!/bin/bash
# E2E UI LOCAL — SECCIÓN TAREAS · CLASIFICACIÓN PRINCIPAL = FORMAS INTEGRADAS
#   «la clasificación principal es la integrada globales. las demás están
#    dentro de cada una de estas. cambio de todo, también en sección tareas
#    al consonante» — petición del míster (mapa de su método)
# · el lanzador ordena COMO EL MÉTODO: 7 filas = las 7 FORMAS INTEGRADAS O
#   GLOBALES (Juegos de posición · Conservación · Rondos · Reducidos ·
#   Condicionados · Situaciones reales · Balón parado) y DENTRO de cada una
#   sus 4 chips de dimensión (Físicas · Técnicas · Tácticas · Psicológicas)
# · 7 × 4 = 28 familias oficiales <FORMA>_<DIM> — la MISMA clasificación que
#   el árbol de la Biblioteca y la que guarda Task.family / valida el action
# · el chip entero es el botón → editor YA clasificado (presetFamily) y el
#   conteo por familia es REAL (BD canonicalizada) y viaja dentro del chip
# · las tareas sin familia (o con legacy sin lugar claro): UN chip rojo que
#   despliega sus títulos para clasificarlas al editarlas
# · round-trip: crear desde el chip «Rondos · Técnicas» → guardar → la tarea
#   nace con family=RON_TEC en BD → el conteo del chip sube +1 → la tarea se
#   ve en Biblioteca bajo Rondos → Técnicas → auto-limpieza: la BD queda igual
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
$AB close >/dev/null 2>&1 || true
click() { $AB eval "(()=>{const b=document.querySelector('$1');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1; }

TITULO="Clasificación E2E $(date +%H%M%S) · Rondo técnico"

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

echo "=== 2 · Taller de Tareas monta con la CLASIFICACIÓN PRINCIPAL (formas) ==="
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
S_ANTES=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>d.count)")
ANTES=$(echo "$S_ANTES" | tr -d '[:space:]')
check "sección de clasificación presente" "$(ev "!!document.querySelector('[data-testid=factory-clasificacion]')")"
check "línea única: «la misma clasificación que la Biblioteca»" "$(ev "(document.querySelector('[data-testid=factory-clasificacion-sub]')||{textContent:''}).textContent.toLowerCase().includes('la misma clasificación que la biblioteca')")"
check "línea única: «7 formas integradas o globales · 28 familias»" "$(ev "(document.querySelector('[data-testid=factory-clasificacion-sub]')||{textContent:''}).textContent.includes('7 formas integradas o globales · 28 familias')")"
check "sin el banner antiguo «Fabricación de tareas»" "$(ev "!document.body.innerText.includes('Fabricación de tareas')")"
check "sin CTA «Generar en esta familia» (el chip entero es el botón)" "$(ev "!document.body.innerText.includes('Generar en esta familia')")"
check "las 7 FORMAS presentes en orden (testids factory-cat-*)" "$(ev "['posicion','conservacion','rondos','reducidos','condicionados','reales','balon-parado'].every(x=>!!document.querySelector('[data-testid=factory-cat-'+x+']'))")"
check "etiquetas de forma = el mapa del míster (renderizadas en mayúsculas por CSS)" "$(ev "(()=>{const t=document.body.innerText;return ['JUEGOS DE POSICIÓN','JUEGOS DE CONSERVACIÓN','RONDOS','JUEGOS REDUCIDOS','PARTIDOS CONDICIONADOS','SITUACIONES REALES DE JUEGO','BALÓN PARADO'].every(x=>t.includes(x))})()")"
check "las 4 DIMENSIONES dentro de cada forma (4 chips por fila)" "$(ev "['posicion','conservacion','rondos','reducidos','condicionados','reales','balon-parado'].every(x=>document.querySelectorAll('[data-testid=factory-cat-'+x+'] button[data-testid^=factory-familia-]').length===4)")"
GEN='(()=>{const c=["POS","CON","RON","RED","PAR","SIT","ABP"].flatMap(p=>["FIS","TEC","TAC","PSI"].map(d=>p+"_"+d));return c.every(x=>{const b=document.querySelector("button[data-testid=factory-familia-"+x+"]");return !!b&&b.tagName==="BUTTON"})})()'
check "las 28 familias <FORMA>_<DIM> presentes y SON botones clicables" "$(ev "$GEN")"
check "los chips de dimensión se llaman Físicas/Técnicas/Tácticas/Psicológicas" "$(ev "(()=>{const t=document.body.innerText;return t.includes('Físicas')&&t.includes('Técnicas')&&t.includes('Tácticas')&&t.includes('Psicológicas')})()")"
check "descriptores al tooltip con la forma, no en pantalla (página limpia)" "$(ev "(()=>{const b=document.querySelector('button[data-testid=factory-familia-RON_TEC]');return !!b&&(b.getAttribute('title')||'').includes('Rondos · Técnicas')&&(b.getAttribute('title')||'').includes('Gesto técnico dentro de la forma')&&!document.body.innerText.includes('Gesto técnico dentro de la forma')})()")"
check "sin botón «Nueva tarea»" "$(ev "![...document.querySelectorAll('button')].some(x=>x.textContent.includes('Nueva tarea'))")"
check "sin botón «Fabricar tarea»" "$(ev "![...document.querySelectorAll('button')].some(x=>x.textContent.includes('Fabricar tarea'))")"
SIN=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>{const ids=new Set(['POS','CON','RON','RED','PAR','SIT','ABP'].flatMap(p=>['FIS','TEC','TAC','PSI'].map(x=>p+'_'+x)));return d.tasks.filter(t=>!t.family||!ids.has(t.family)).length})" | tr -d '[:space:]')
if [ -n "$SIN" ] && [ "$SIN" != "" ] && [ "$SIN" != "None" ] && [ "$SIN" != "null" ]; then
  if [ "$SIN" = "0" ]; then
    check "sin chip rojo «Sin familia» cuando no quedan tareas fuera" "$(ev "!document.querySelector('[data-testid=factory-sin-familia]')")"
  else
    check "chip rojo «Sin familia · N» con el número REAL de tareas fuera" "$(ev "(document.querySelector('[data-testid=factory-sin-familia]')||{textContent:''}).textContent.replace(/[^0-9]/g,'')==='$SIN'")"
    click '[data-testid=factory-sin-familia]'
    sleep 0.5
    check "el chip rojo despliega la lista de tareas sin familia (N títulos)" "$(ev "(()=>{const l=document.querySelector('[data-testid=factory-sin-familia-lista]');return !!l&&l.querySelectorAll('button').length===Number('$SIN')})()")"
    click '[data-testid=factory-sin-familia]'
    sleep 0.3
    check "la lista se pliega de nuevo" "$(ev "!document.querySelector('[data-testid=factory-sin-familia-lista]')")"
  fi
fi
CNT_DB=$(node scripts/familia-dbcheck.mjs count RON_TEC | tr -d '[:space:]')
CNT_UI=$(ev "(document.querySelector('[data-testid=factory-familia-count-RON_TEC]')||{textContent:''}).textContent.replace(/[^0-9]/g,'')")
echo "  · Rondos · Técnicas: BD=$CNT_DB chip=$CNT_UI"
check "el conteo del chip es REAL (BD canonicalizada = chip)" "$([ -n "$CNT_DB" ] && [ "$CNT_DB" = "$CNT_UI" ] && echo 1)"

echo "=== 2b · SECCIÓN ÚNICA: el catálogo que era Biblioteca vive en la MISMA página ==="
check "catálogo embebido (factory-catalogo)" "$(ev "!!document.querySelector('[data-testid=factory-catalogo]')")"
check "ÁRBOL de tareas en la MISMA página (tasks-tree)" "$(ev "!!document.querySelector('[data-testid=tasks-tree]')")"
check "buscador reforzado en la MISMA página (library-search)" "$(ev "!!document.querySelector('[data-testid=library-search]')")"
check "raíz del árbol con la clasificación oficial nueva (7 formas… dimensión dentro)" "$(ev "document.querySelector('[data-testid=tree-root]').innerText.includes('7 formas integradas o globales → dimensión dentro de cada forma')")"
ROOTN=$(ev "(document.querySelector('[data-testid=tree-root]').innerText.match(/(\\d+) tareas? en el catálogo/)||[])[1]" | tr -d '[:space:]')
check "contador del árbol ($ROOTN) = tareas del tenant ($ANTES)" "$([ -n "$ROOTN" ] && [ "$ROOTN" = "$ANTES" ] && echo 1)"
$AB open "$BASE/dashboard/library" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
check "/dashboard/library REDIRIGE a /dashboard/tareas (unificación)" "$(ev "location.pathname==='/dashboard/tareas' && !!document.querySelector('[data-testid=tasks-tree]')")"
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2

echo "=== 3 · el CHIP abre el editor YA CLASIFICADO (sin guardar) ==="
click '[data-testid=factory-familia-RON_TEC]'
sleep 2
check "editor abierto desde el chip" "$(ev "!!document.querySelector('[data-testid=editor-definicion-trabajo]')")"
check "sección «CLASIFICACIÓN PRINCIPAL (7 formas integradas o globales…» en el editor (mayúsculas por CSS)" "$(ev "document.body.innerText.includes('CLASIFICACIÓN PRINCIPAL (7 FORMAS INTEGRADAS O GLOBALES')")"
check "píldora «Rondos · Técnicas» ACTIVA en el editor (bg-brand-600)" "$(ev "(()=>{const b=document.querySelector('[data-testid=editor-family-RON_TEC]');return !!b&&b.className.includes('bg-brand-600')&&b.className.includes('text-white')})()")"
check "«Clasificada como: Rondos · Técnicas» visible" "$(ev "(document.querySelector('[data-testid=editor-family-current]')||{textContent:''}).textContent.includes('Rondos · Técnicas')")"
$AB key Escape >/dev/null 2>&1
sleep 1
check "editor cerrado sin guardar" "$(ev "!document.querySelector('[data-testid=editor-definicion-trabajo]')")"

echo "=== 4 · ROUND-TRIP: crear desde el chip → la tarea nace clasificada ==="
click '[data-testid=factory-familia-RON_TEC]'
sleep 2
$AB find first 'input[placeholder^="Título"]' fill "$TITULO" >/dev/null 2>&1
$AB find first "#editor-para-que-sirve" fill "Rondo 5v2 de pases orientados para validar la clasificación forma × dimensión." >/dev/null 2>&1
ev "(()=>{const d=document.querySelector('[role=dialog]');if(!d)return 'no';const b=[...d.querySelectorAll('button')].find(x=>x.textContent.trim()==='Organización Ofensiva');if(!b)return 'no2';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.3
ev "(()=>{const d=document.querySelector('[role=dialog]');if(!d)return 'no';const b=[...d.querySelectorAll('button')].find(x=>x.textContent.includes('Crear tarea'));if(!b)return 'no2';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 4
check "guardado: el editor se cierra" "$(ev "!document.querySelector('[data-testid=editor-definicion-trabajo]')")"
FAM_DB=$(node scripts/familia-dbcheck.mjs family "$TITULO" | tr -d '[:space:]')
echo "  · family en BD = $FAM_DB"
check "la tarea nace con family=RON_TEC (no cae a «Sin clasificar»)" "$([ "$FAM_DB" = "RON_TEC" ] && echo 1)"
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
CNT_DB2=$(node scripts/familia-dbcheck.mjs count RON_TEC | tr -d '[:space:]')
CNT_UI2=$(ev "(document.querySelector('[data-testid=factory-familia-count-RON_TEC]')||{textContent:''}).textContent.replace(/[^0-9]/g,'')")
echo "  · Rondos · Técnicas tras crear: BD=$CNT_DB2 chip=$CNT_UI2 (antes $CNT_DB)"
check "el conteo del chip SUBE +1 tras crear" "$([ -n "$CNT_DB2" ] && [ "$CNT_UI2" = "$CNT_DB2" ] && [ "$((CNT_DB2-CNT_DB))" = "1" ] && echo 1)"

echo "=== 5 · la tarea clasificada se ve en el CATÁLOGO de la misma sección (Rondos → Técnicas) ==="
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
# Re-login de seguridad: si la sesión se cayó, la página cae al login.
if [ "$(ev "!!document.querySelector('input[type=email]')")" = "true" ]; then
  $AB find first "input[type=email]" fill "mister@cfmetodo.es" >/dev/null 2>&1
  $AB find first "input[type=password]" fill "metodo2025" >/dev/null 2>&1
  $AB find first "button[type=submit]" click >/dev/null 2>&1
  for i in $(seq 1 20); do
    [ "$(ev "!document.querySelector('input[type=email]')")" = "true" ] && break
    sleep 1
  done
  $AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
  $AB wait --load networkidle >/dev/null 2>&1
  sleep 2
fi
$AB find first '[data-testid=library-search]' fill "$TITULO" >/dev/null 2>&1
sleep 1.5
check "la tarea aparece en la Biblioteca (ficha en resultados)" "$(ev "(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||'').includes('Abrir ficha de la tarea')&&x.textContent.includes('$TITULO'));return !!b})()")"
check "el árbol clasifica la tarea bajo la FORMA Rondos (data-forma=rondos)" "$(ev "(()=>{const f=document.querySelector('[data-testid=tree-forma][data-forma=rondos]');return !!f&&f.textContent.toUpperCase().includes('RONDOS')})()")"
check "y DENTRO de la forma, bajo la dimensión Técnicas (data-cat=RON_TEC)" "$(ev "(()=>{const c=document.querySelector('[data-cat=RON_TEC]');return !!c&&c.textContent.includes('$TITULO')})()")"

echo "=== 5b · NAV: UNA sola entrada «Tareas», fuera «Biblioteca» ==="
$AB set viewport 1440 900 >/dev/null 2>&1
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
check "sin entrada «Biblioteca» en el menú lateral" "$(ev "![...document.querySelectorAll('nav a')].some(a=>a.textContent.trim()==='Biblioteca')")"
check "«Tareas» marcada como página actual (aria-current=page)" "$(ev "[...document.querySelectorAll('nav a')].some(a=>a.textContent.trim()==='Tareas'&&a.getAttribute('aria-current')==='page')")"
check "en desktop el lanzador y el catálogo conviven en la misma sección" "$(ev "!!document.querySelector('[data-testid=factory-clasificacion]')&&!!document.querySelector('[data-testid=tasks-tree]')")"
$AB set viewport 414 896 >/dev/null 2>&1

echo "=== 6 · auto-limpieza: la BD queda igual ==="
TID=$(node scripts/familia-dbcheck.mjs id "$TITULO" | tr -d '[:space:]')
if [ -n "$TID" ] && [ "$TID" != "none" ]; then
  node scripts/gear-cleanup.mjs "$TID" >/dev/null 2>&1 || true
fi
DESPUES=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>d.count)" | tr -d '[:space:]')
echo "  · tareas antes=$ANTES después=$DESPUES"
check "sello: la BD no cambia (tarea de prueba auto-limpieza)" "$([ -n "$ANTES" ] && [ "$ANTES" = "$DESPUES" ] && echo 1)"

$AB close >/dev/null 2>&1 || true
echo ""
echo "===== RESULTADO: $PASS ✓ · $FAIL ✗ ====="
[ "$FAIL" = "0" ] && exit 0 || exit 1
