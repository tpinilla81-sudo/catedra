#!/bin/bash
# E2E UI LOCAL — SECCIÓN TAREAS · LANZADOR A GOLPE DE VISTA
#   «me parece muy complicada y extensa. debe ser más sencilla, a golpe de
#    vista, ya que son accesos a la creación de la tarea pero ya desde su
#    clasificación» — petición del míster (captura del Taller)
# · fuera el banner «Fabricación de tareas», los textos largos y las tarjetas
#   grandes con descriptor y botón «Generar en esta familia»: 5 filas
#   compactas (Físicas · Técnicas · Tácticas · Psicológicas · Integradas) con
#   un chip pequeño por familia oficial — EL CHIP ENTERO ES EL BOTÓN
# · el chip abre el editor YA clasificado (presetFamily, id oficial) y el
#   conteo por familia es REAL (BD) y viaja dentro del chip
# · las tareas sin familia: UN chip rojo que despliega sus títulos para
#   clasificarlas (abre el editor de esa tarea); NO crea tareas sin familia
# · la clasificación sigue siendo LA MISMA QUE BIBLIOTECA (TASK_TAXONOMY:
#   5 categorías × 14 familias — la que guarda Task.family y valida el
#   server action) y siguen sin existir «Nueva tarea» ni «Fabricar tarea»
# · round-trip: crear desde el chip «Pase y Control» → guardar → la tarea
#   nace con family=TEC_PASE_CONTROL en BD → el conteo del chip sube +1 →
#   la tarea se ve en Biblioteca → auto-limpieza: la BD queda igual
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

TITULO="Clasificación E2E $(date +%H%M%S) · Rondo de pases"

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

echo "=== 2 · Taller de Tareas monta con la CLASIFICACIÓN OFICIAL ==="
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
S_ANTES=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>d.count)")
ANTES=$(echo "$S_ANTES" | tr -d '[:space:]')
check "sección de clasificación presente" "$(ev "!!document.querySelector('[data-testid=factory-clasificacion]')")"
check "línea única: «la misma clasificación que la Biblioteca»" "$(ev "(document.querySelector('[data-testid=factory-clasificacion-sub]')||{textContent:''}).textContent.toLowerCase().includes('la misma clasificación que la biblioteca')")"
check "línea única: «5 categorías · 14 familias oficiales»" "$(ev "(document.querySelector('[data-testid=factory-clasificacion-sub]')||{textContent:''}).textContent.includes('5 categorías · 14 familias oficiales')")"
check "sin el banner antiguo «Fabricación de tareas» (página pesada retirada)" "$(ev "!document.body.innerText.includes('Fabricación de tareas')")"
check "sin CTA «Generar en esta familia» (el chip entero es el botón)" "$(ev "!document.body.innerText.includes('Generar en esta familia')")"
check "las 5 categorías oficiales presentes (Físicas, Técnicas, Tácticas, Psicológicas, Integradas)" "$(ev "['fisicas','tecnicas','tacticas','psicologicas','integradas'].every(x=>!!document.querySelector('[data-testid=factory-cat-'+x+']'))")"
check "etiquetas de bloque = árbol de Biblioteca (renderizadas en mayúsculas por CSS)" "$(ev "(()=>{const t=document.body.innerText;return t.includes('FÍSICAS')&&t.includes('TÉCNICAS')&&t.includes('TÁCTICAS')&&t.includes('PSICOLÓGICAS')&&t.includes('INTEGRADAS O GLOBALES')})()")"
check "los 14 chips de familia oficiales presentes (testids factory-familia-*)" "$(ev "(()=>{const c=['FIS_FUERZA','FIS_RESISTENCIA','FIS_VELO_COORD','TEC_PASE_CONTROL','TEC_CONDU_REGATE_TIRO','TEC_PORTERO','TAC_OFENSIVA','TAC_DEFENSIVA','TAC_TRANSICIONES','TAC_ABP','PSI_ATENCION','PSI_EMOCION','INT_RONDOS_POSICION','INT_SSG_CONDICIONADOS'];return c.every(x=>{const b=document.querySelector('button[data-testid=factory-familia-'+x+']');return !!b})})()")"
check "los 14 chips SON botones clicables (acceso directo a creación)" "$(ev "(()=>{const c=['FIS_FUERZA','FIS_RESISTENCIA','FIS_VELO_COORD','TEC_PASE_CONTROL','TEC_CONDU_REGATE_TIRO','TEC_PORTERO','TAC_OFENSIVA','TAC_DEFENSIVA','TAC_TRANSICIONES','TAC_ABP','PSI_ATENCION','PSI_EMOCION','INT_RONDOS_POSICION','INT_SSG_CONDICIONADOS'];return c.every(x=>{const b=document.querySelector('button[data-testid=factory-familia-'+x+']');return !!b&&b.tagName==='BUTTON'})})()")"
check "nombres oficiales = Biblioteca («Pase y Control», «Rondos y Juegos de Posición»…)" "$(ev "(()=>{const t=document.body.innerText;return t.includes('Pase y Control')&&t.includes('Rondos y Juegos de Posición')&&t.includes('Organización Defensiva / Individual')&&t.includes('Juegos Reducidos (SSG) y Partidos Condicionados')})()")"
check "descriptores al tooltip, no en pantalla (página limpia)" "$(ev "(()=>{const b=document.querySelector('button[data-testid=factory-familia-TEC_PASE_CONTROL]');return !!b&&(b.getAttribute('title')||'').includes('Corto, medio, largo')&&!document.body.innerText.includes('Corto, medio, largo')})()")"
check "sin botón «Nueva tarea» (tachado en la captura)" "$(ev "![...document.querySelectorAll('button')].some(x=>x.textContent.includes('Nueva tarea'))")"
check "sin botón «Fabricar tarea» (tachado en la captura)" "$(ev "![...document.querySelectorAll('button')].some(x=>x.textContent.includes('Fabricar tarea'))")"
SIN=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>{const ids=new Set(['FIS_FUERZA','FIS_RESISTENCIA','FIS_VELO_COORD','TEC_PASE_CONTROL','TEC_CONDU_REGATE_TIRO','TEC_PORTERO','TAC_OFENSIVA','TAC_DEFENSIVA','TAC_TRANSICIONES','TAC_ABP','PSI_ATENCION','PSI_EMOCION','INT_RONDOS_POSICION','INT_SSG_CONDICIONADOS']);return d.tasks.filter(t=>!t.family||!ids.has(t.family)).length})" | tr -d '[:space:]')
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
CNT_DB=$(node scripts/familia-dbcheck.mjs count TEC_PASE_CONTROL | tr -d '[:space:]')
CNT_UI=$(ev "(document.querySelector('[data-testid=factory-familia-count-TEC_PASE_CONTROL]')||{textContent:''}).textContent.replace(/[^0-9]/g,'')")
echo "  · Pase y Control: BD=$CNT_DB chip=$CNT_UI"
check "el conteo del chip es REAL (BD = chip)" "$([ -n "$CNT_DB" ] && [ "$CNT_DB" = "$CNT_UI" ] && echo 1)"

echo "=== 3 · el CHIP abre el editor YA CLASIFICADO (sin guardar) ==="
click '[data-testid=factory-familia-TEC_PASE_CONTROL]'
sleep 2
check "editor abierto desde el chip" "$(ev "!!document.querySelector('[data-testid=editor-definicion-trabajo]')")"
check "píldora «Pase y Control» ACTIVA en el editor (bg-brand-600)" "$(ev "(()=>{const b=document.querySelector('[data-testid=editor-family-TEC_PASE_CONTROL]');return !!b&&b.className.includes('bg-brand-600')&&b.className.includes('text-white')})()")"
check "«Clasificada como: Pase y Control» visible" "$(ev "(document.querySelector('[data-testid=editor-family-current]')||{textContent:''}).textContent.includes('Pase y Control')")"
$AB key Escape >/dev/null 2>&1
sleep 1
check "editor cerrado sin guardar" "$(ev "!document.querySelector('[data-testid=editor-definicion-trabajo]')")"

echo "=== 4 · ROUND-TRIP: crear desde el chip → la tarea nace clasificada ==="
click '[data-testid=factory-familia-TEC_PASE_CONTROL]'
sleep 2
$AB find first 'input[placeholder^="Título"]' fill "$TITULO" >/dev/null 2>&1
$AB find first "#editor-para-que-sirve" fill "Rondo de pases 6v2 para validar que la tarea nace dentro de su familia oficial." >/dev/null 2>&1
ev "(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Organización Ofensiva');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.3
ev "(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Crear tarea'));if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 4
check "guardado: el editor se cierra" "$(ev "!document.querySelector('[data-testid=editor-definicion-trabajo]')")"
FAM_DB=$(node scripts/familia-dbcheck.mjs family "$TITULO" | tr -d '[:space:]')
echo "  · family en BD = $FAM_DB"
check "la tarea nace con family=TEC_PASE_CONTROL (no cae a «Sin clasificar»)" "$([ "$FAM_DB" = "TEC_PASE_CONTROL" ] && echo 1)"
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
CNT_DB2=$(node scripts/familia-dbcheck.mjs count TEC_PASE_CONTROL | tr -d '[:space:]')
CNT_UI2=$(ev "(document.querySelector('[data-testid=factory-familia-count-TEC_PASE_CONTROL]')||{textContent:''}).textContent.replace(/[^0-9]/g,'')")
echo "  · Pase y Control tras crear: BD=$CNT_DB2 chip=$CNT_UI2 (antes $CNT_DB)"
check "el conteo del chip SUBE +1 tras crear" "$([ -n "$CNT_DB2" ] && [ "$CNT_UI2" = "$CNT_DB2" ] && [ "$((CNT_DB2-CNT_DB))" = "1" ] && echo 1)"

echo "=== 5 · la tarea clasificada se ve en BIBLIOTECA ==="
$AB open "$BASE/dashboard/library" >/dev/null 2>&1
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
  $AB open "$BASE/dashboard/library" >/dev/null 2>&1
  $AB wait --load networkidle >/dev/null 2>&1
  sleep 2
fi
$AB find first '[data-testid=library-search]' fill "$TITULO" >/dev/null 2>&1
sleep 1.5
echo "  · buscador: $(ev "(()=>{const i=document.querySelector('[data-testid=library-search]');return i?i.value:'no-input'})()" | tr -d '"') · $(ev "(()=>{const c=document.querySelector('[data-testid=search-count]');return c?c.textContent.slice(0,90):'sin-contador'})()" | tr -d '"')"
echo "  · fichas en DOM: $(ev "document.querySelectorAll('button[aria-label]').length") · con título: $(ev "(()=>{const n=[...document.querySelectorAll('button[aria-label]')].filter(x=>x.getAttribute('aria-label').includes('Abrir ficha de la tarea'));return n.length+'·'+(n[0]?n[0].textContent.slice(0,60):'-')})()" | tr -d '"')"
check "la tarea aparece en la Biblioteca (ficha en resultados)" "$(ev "(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||'').includes('Abrir ficha de la tarea')&&x.textContent.includes('$TITULO'));return !!b})()")"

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
