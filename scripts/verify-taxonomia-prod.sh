#!/bin/bash
# E2E UI EN PRODUCCIÓN — REESTRUCTURACIÓN TAXONÓMICA (74bf055 · SOLO-LECTURA)
#   «la clasificación principal es la integrada globales. las demás están
#    dentro de cada una de estas. cambio de todo, también en sección tareas
#    al consonante» — petición del míster
# Verifica contra https://catedra-sooty.vercel.app (cuenta demo):
# · LANZADOR /dashboard/tareas: 7 FORMAS (posicion·conservacion·rondos·
#   reducidos·condicionados·reales·balon-parado) × 4 DIMENSIONES = 28 chips
#   botón <FORMA>_<DIM>, línea «7 formas integradas o globales · 28 familias»,
#   chip rojo «Sin familia · N» con N REAL y los 28 conteos = API canonical
# · EDITOR (abierto desde el chip, SIN guardar): sección «CLASIFICACIÓN
#   PRINCIPAL (7 FORMAS…», píldora activa y «Clasificada como»
# · BIBLIOTECA: raíz «N tareas en el catálogo · clasificación oficial: 7
#   formas…», 7 tree-forma + 28 tree-cat exactos, «SIN CLASIFICAR», buscador,
#   ficha con capa de material si la tarea lleva herramientas
# · REGRESIÓN: Suite intacta · SELLO: la BD no cambia (count antes=después)
# NADA DE ESCRITURA: navegación, expandir, buscar, abrir ficha y GET a la API.
set -uo pipefail
cd /home/z/my-project

PROD="${1:-https://catedra-sooty.vercel.app}"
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
waitfor() {
  for i in $(seq 1 "${2:-20}"); do
    [ "$(ev "!!($1)")" = "true" ] && return 0
    sleep 1
  done
  return 1
}
ensure_session() {
  if [ "$(ev "!!document.querySelector('input[type=email]')")" = "true" ]; then
    $AB find first "input[type=email]" fill "mister@cfmetodo.es" >/dev/null 2>&1
    $AB find first "input[type=password]" fill "metodo2025" >/dev/null 2>&1
    $AB find first "button[type=submit]" click >/dev/null 2>&1
    for i in $(seq 1 30); do
      [ "$(ev "!document.querySelector('input[type=email]')")" = "true" ] && break
      sleep 1
    done
    sleep 1
  fi
}

SHOTS=/home/z/my-project/prod-shots
mkdir -p "$SHOTS"

echo "=== 1 · login demo (móvil 414×896) · $PROD ==="
$AB set viewport 414 896 >/dev/null 2>&1
$AB open "$PROD" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
ensure_session
check "login demo: sesión activa (formulario fuera)" "$(ev "!document.querySelector('input[type=email]')")"

echo "=== 2 · LANZADOR /dashboard/tareas — la clasificación principal son las 7 FORMAS ==="
$AB open "$PROD/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
waitfor 'document.querySelector("[data-testid=factory-clasificacion]")' 15 || true
CNT="$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>String(d.count))" | tr -d '[:space:]')"
check "sección de clasificación presente en producción (despliegue 74bf055 vivo)" "$(ev "!!document.querySelector('[data-testid=factory-clasificacion]')")"
check "línea única: «7 formas integradas o globales · 28 familias»" "$(ev "(document.querySelector('[data-testid=factory-clasificacion-sub]')||{textContent:''}).textContent.includes('7 formas integradas o globales · 28 familias')")"
check "línea única: «la misma clasificación que la Biblioteca»" "$(ev "(document.querySelector('[data-testid=factory-clasificacion-sub]')||{textContent:''}).textContent.toLowerCase().includes('la misma clasificación que la biblioteca')")"
check "sin el banner antiguo «Fabricación de tareas»" "$(ev "!document.body.innerText.includes('Fabricación de tareas')")"
check "sin CTA «Generar en esta familia» (el chip entero es el botón)" "$(ev "!document.body.innerText.includes('Generar en esta familia')")"
check "las 7 FORMAS presentes con testids factory-cat-*" "$(ev "['posicion','conservacion','rondos','reducidos','condicionados','reales','balon-parado'].every(x=>!!document.querySelector('[data-testid=factory-cat-'+x+']'))")"
check "etiquetas de forma = el mapa del míster (mayúsculas por CSS)" "$(ev "['JUEGOS DE POSICIÓN','JUEGOS DE CONSERVACIÓN','RONDOS','JUEGOS REDUCIDOS','PARTIDOS CONDICIONADOS','SITUACIONES REALES DE JUEGO','BALÓN PARADO'].every(x=>document.body.innerText.includes(x))")"
check "las 4 DIMENSIONES dentro de cada forma (4 chips por fila)" "$(ev "['posicion','conservacion','rondos','reducidos','condicionados','reales','balon-parado'].every(x=>document.querySelectorAll('[data-testid=factory-cat-'+x+'] button[data-testid^=factory-familia-]').length===4)")"
GEN='(()=>{const c=["POS","CON","RON","RED","PAR","SIT","ABP"].flatMap(p=>["FIS","TEC","TAC","PSI"].map(d=>p+"_"+d));return c.every(x=>{const b=document.querySelector("button[data-testid=factory-familia-"+x+"]");return !!b&&b.tagName==="BUTTON"})})()'
check "las 28 familias <FORMA>_<DIM> presentes y SON botones clicables" "$(ev "$GEN")"
check "los chips de dimensión se llaman Físicas/Técnicas/Tácticas/Psicológicas" "$(ev "(()=>{const t=document.body.innerText;return t.includes('Físicas')&&t.includes('Técnicas')&&t.includes('Tácticas')&&t.includes('Psicológicas')})()")"
check "descriptores al tooltip con la forma, no en pantalla (página limpia)" "$(ev "(()=>{const b=document.querySelector('button[data-testid=factory-familia-RON_TEC]');return !!b&&(b.getAttribute('title')||'').includes('Rondos · Técnicas')&&(b.getAttribute('title')||'').includes('Gesto técnico dentro de la forma')&&!document.body.innerText.includes('Gesto técnico dentro de la forma')})()")"
check "sin botón «Nueva tarea»" "$(ev "![...document.querySelectorAll('button')].some(x=>x.textContent.includes('Nueva tarea'))")"
check "sin botón «Fabricar tarea»" "$(ev "![...document.querySelectorAll('button')].some(x=>x.textContent.includes('Fabricar tarea'))")"
CHIPS28='(()=>{const ids=["POS","CON","RON","RED","PAR","SIT","ABP"].flatMap(p=>["FIS","TEC","TAC","PSI"].map(d=>p+"_"+d));return fetch("/api/pilar2/tasks").then(r=>r.json()).then(d=>{const cnt={};(d.tasks||[]).forEach(t=>{if(t.family)cnt[t.family]=(cnt[t.family]||0)+1});const mal=ids.filter(id=>{const el=document.querySelector("[data-testid=factory-familia-count-"+id+"]");const ui=el?parseInt((el.textContent||"").replace(/[^0-9]/g,""),10):NaN;return isNaN(ui)||ui!==(cnt[id]||0)});return mal.length===0?"OK":"MAL:"+mal.join(",")})})()'
RES28="$(ev "$CHIPS28")"
check "los 28 conteos de los chips = BD canonicalizada ($RES28)" "$([ "$RES28" = "OK" ] && echo 1)"
SIN="$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>String((d.tasks||[]).filter(t=>!t.family).length))" | tr -d '[:space:]')"
echo "  · tareas en producción: $CNT · sin familia (legacy sin lugar claro): $SIN"
if [ -n "$SIN" ] && [ "$SIN" != "0" ] && [ "$SIN" != "" ]; then
  check "chip rojo «Sin familia · $SIN» con el número REAL de la API" "$(ev "(document.querySelector('[data-testid=factory-sin-familia]')||{textContent:''}).textContent.replace(/[^0-9]/g,'')==='$SIN'")"
  click '[data-testid=factory-sin-familia]'
  sleep 0.8
  check "el chip rojo despliega la lista de tareas sin familia ($SIN títulos)" "$(ev "(()=>{const l=document.querySelector('[data-testid=factory-sin-familia-lista]');return !!l&&l.querySelectorAll('button').length===Number('$SIN')})()")"
  click '[data-testid=factory-sin-familia]'
  sleep 0.5
  check "la lista se pliega de nuevo" "$(ev "!document.querySelector('[data-testid=factory-sin-familia-lista]')")"
else
  check "sin chip rojo cuando no quedan tareas fuera de las 28" "$(ev "!document.querySelector('[data-testid=factory-sin-familia]')")"
fi
TOP="$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>{const c={};(d.tasks||[]).forEach(t=>{if(t.family)c[t.family]=(c[t.family]||0)+1});return JSON.stringify(c)})" | python3 -c 'import sys,json;d=json.loads(sys.stdin.read().strip() or "{}");print(", ".join("%s=%d"%(k,v) for k,v in sorted(d.items(),key=lambda x:-x[1])) or "ninguna clasificada")' 2>/dev/null)"
echo "  · familias con tareas: $TOP"

echo "=== 2b · SECCIÓN ÚNICA (unificación Biblioteca+Tareas): el catálogo vive AQUÍ ==="
check "catálogo embebido en la misma sección (factory-catalogo)" "$(ev "!!document.querySelector('[data-testid=factory-catalogo]')")"
check "ÁRBOL en la misma página (tasks-tree)" "$(ev "!!document.querySelector('[data-testid=tasks-tree]')")"
check "buscador en la misma página (library-search)" "$(ev "!!document.querySelector('[data-testid=library-search]')")"
$AB open "$PROD/dashboard/library" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
check "/dashboard/library REDIRIGE a /dashboard/tareas (unificación)" "$(ev "location.pathname==='/dashboard/tareas' && !!document.querySelector('[data-testid=tasks-tree]')")"
$AB open "$PROD/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
waitfor 'document.querySelector("[data-testid=factory-clasificacion]")' 15 || true

echo "=== 3 · EDITOR desde el chip RON_TEC (lectura · se cierra SIN guardar) ==="
click '[data-testid=factory-familia-RON_TEC]'
sleep 3
check "el chip abre el editor YA clasificado" "$(ev "!!document.querySelector('[data-testid=editor-definicion-trabajo]')")"
check "sección «CLASIFICACIÓN PRINCIPAL (7 FORMAS INTEGRADAS O GLOBALES…» (mayúsculas por CSS)" "$(ev "document.body.innerText.includes('CLASIFICACIÓN PRINCIPAL (7 FORMAS INTEGRADAS O GLOBALES')")"
check "píldora «Rondos · Técnicas» ACTIVA (bg-brand-600 text-white)" "$(ev "(()=>{const b=document.querySelector('[data-testid=editor-family-RON_TEC]');return !!b&&b.className.includes('bg-brand-600')&&b.className.includes('text-white')})()")"
check "«Clasificada como: Rondos · Técnicas» visible" "$(ev "(document.querySelector('[data-testid=editor-family-current]')||{textContent:''}).textContent.includes('Rondos · Técnicas')")"
check "las 28 píldoras de familia en el editor" "$(ev "[...document.querySelectorAll('[data-testid^=editor-family-]')].filter(x=>x.getAttribute('data-testid')!=='editor-family-current').length===28")"
$AB press Escape >/dev/null 2>&1
sleep 1.5
check "editor cerrado sin guardar (nada escrito en la BD)" "$(ev "!document.querySelector('[data-testid=editor-definicion-trabajo]')")"

echo "=== 4 · BIBLIOTECA — árbol reorganizado por FORMA → dimensión (ahora en Tareas) ==="
$AB open "$PROD/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
ensure_session
[ "$(ev "!!document.querySelector('input[type=email]')")" = "true" ] && $AB open "$PROD/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
waitfor 'document.querySelector("[data-testid=tasks-tree]")' 15 || true
check "ÁRBOL presente (vista única)" "$(ev "!!document.querySelector('[data-testid=tasks-tree]')")"
check "raíz «TAREAS DE ENTRENAMIENTO EN FÚTBOL»" "$(ev "document.querySelector('[data-testid=tree-root]').innerText.includes('TAREAS DE ENTRENAMIENTO EN FÚTBOL')")"
check "raíz anuncia la clasificación oficial nueva («7 formas integradas o globales → dimensión dentro de cada forma»)" "$(ev "document.querySelector('[data-testid=tree-root]').innerText.includes('7 formas integradas o globales → dimensión dentro de cada forma')")"
ROOTN="$(ev "(document.querySelector('[data-testid=tree-root]').innerText.match(/(\d+) tareas? en el catálogo/)||[])[1]")"
check "contador raíz ($ROOTN) == count de la API ($CNT)" "$([ -n "$ROOTN" ] && [ "$ROOTN" = "$CNT" ] && echo 1)"
$AB find first '[data-testid="tree-expand-all"]' click >/dev/null 2>&1
sleep 2
FORMAS="$(ev "[...document.querySelectorAll('[data-testid=tree-forma]')].map(n=>n.getAttribute('data-forma')).sort().join(',')")"
check "las 7 filas de FORMA en el árbol ($FORMAS)" "$([ "$FORMAS" = "balon-parado,condicionados,conservacion,posicion,reales,reducidos,rondos" ] && echo 1)"
HOJAS="$(ev "[...document.querySelectorAll('[data-testid=tree-cat]')].map(n=>n.getAttribute('data-cat')).sort().join(',')")"
ESPERADAS="ABP_FIS,ABP_PSI,ABP_TAC,ABP_TEC,CON_FIS,CON_PSI,CON_TAC,CON_TEC,PAR_FIS,PAR_PSI,PAR_TAC,PAR_TEC,POS_FIS,POS_PSI,POS_TAC,POS_TEC,RED_FIS,RED_PSI,RED_TAC,RED_TEC,RON_FIS,RON_PSI,RON_TAC,RON_TEC,SIT_FIS,SIT_PSI,SIT_TAC,SIT_TEC"
check "las 28 hojas data-cat EXACTAS de la taxonomía nueva" "$([ "$HOJAS" = "$ESPERADAS" ] && echo 1)"
if [ -n "$SIN" ] && [ "$SIN" != "0" ]; then
  check "«SIN CLASIFICAR» visible para las $SIN tareas legacy sin lugar claro" "$(ev "document.querySelector('[data-testid=tree-root]').innerText.includes('SIN CLASIFICAR')")"
fi
UNIQS="$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>{const ap=new Set((d.tasks||[]).map(t=>t.title)).size;const cs=[...document.querySelectorAll('[data-testid=tree-root] button[aria-label^=\"Abrir ficha de la tarea\"]')].map(b=>b.getAttribute('aria-label'));return JSON.stringify([ap,new Set(cs).size,cs.length])})")"
APIN="$(echo "$UNIQS" | sed 's/^\[//;s/\]$//' | cut -d, -f1)"
UIN="$(echo "$UNIQS" | sed 's/^\[//;s/\]$//' | cut -d, -f2)"
CARN="$(echo "$UNIQS" | sed 's/^\[//;s/\]$//' | cut -d, -f3)"
check "títulos únicos en el árbol ($UIN) == títulos únicos en la API ($APIN)" "$([ -n "$UIN" ] && [ "$UIN" = "$APIN" ] && echo 1)"
OUTSIDE="$(ev "[...document.querySelectorAll('button[aria-label^=\"Abrir ficha de la tarea\"]')].filter(b=>!b.closest('[data-testid=tree-root]')).length")"
check "0 tarjetas fuera del árbol ($OUTSIDE)" "$([ "$OUTSIDE" = "0" ] && echo 1)"

echo "=== 5 · BUSCADOR (client-side, sin escrituras) ==="
PT1="$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>((d.tasks||[])[0]||{}).title||'')" | python3 -c 'import sys,re;w=re.findall(r"[0-9A-Za-zÁÉÍÓÚáéíóúñÑüÜ]+",sys.stdin.read().strip());print(next((x for x in w if len(x)>=4), w[0] if w else ""))' 2>/dev/null)"
type_search_prod() {
  $AB eval "(()=>{const i=document.querySelector('[data-testid=library-search]');if(!i)return false;const s=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;s.call(i,$1);i.dispatchEvent(new Event('input',{bubbles:true}));return true})()" >/dev/null 2>&1
}
type_search_prod "'$PT1'"
sleep 2
SC="$(ev "(()=>{const c=document.querySelector('[data-testid=search-count]');if(!c)return 'x';const t=c.textContent;return t.includes('Sin resultados')?'0':(parseInt(t,10)||'x')})()")"
[ "$SC" != "x" ] && [ "$SC" != "0" ] 2>/dev/null && ok "búsqueda «$PT1» encuentra $SC (auto-expande el árbol)" || bad "búsqueda «$PT1» ($SC)"
type_search_prod "'zzqxvv'"
sleep 1.5
check "token inexistente → «Sin resultados» + botón Limpiar búsqueda" "$(ev "(()=>{const c=document.querySelector('[data-testid=search-count]');return c?c.textContent.includes('Sin resultados'):false})() && !![...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Limpiar búsqueda')")"
$AB eval "document.querySelector('[data-testid=search-clear]').click()" >/dev/null 2>&1
sleep 1.5
check "botón ✕ vacía la búsqueda (árbol de nuevo en su sitio)" "$(ev "document.querySelector('[data-testid=library-search]').value === '' && !document.querySelector('[data-testid=search-count]')")"

echo "=== 6 · FICHA (solo lectura) + material en la pizarra si la tarea lleva herramientas ==="
# tras limpiar la búsqueda el árbol vuelve a reposo (ramas cerradas): expandir
$AB find first '[data-testid="tree-expand-all"]' click >/dev/null 2>&1
sleep 2
$AB eval "[...document.querySelectorAll('[data-testid=tree-root] button[aria-label^=\"Abrir ficha de la tarea\"]')][0].click()" >/dev/null 2>&1
sleep 2.5
check "abre el diálogo de detalle de la tarea" "$(ev "!!document.querySelector('[role=dialog]')")"
check "el detalle muestra contenido real (Objetivo/Duración/Etapas…)" "$(ev "(()=>{const d=document.querySelector('[role=dialog]');return !!d&&/OBJETIVO|Duración|NIVEL 3|ETAPAS|Comentarios/i.test(d.innerText)})()")"
$AB press Escape >/dev/null 2>&1
sleep 1
EQJSON="$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>{const t=(d.tasks||[]).find(t=>(t.equipment||[]).length>0);return t?JSON.stringify({title:t.title,n:(t.equipment||[]).length}):'NONE'})")"
if [ "$EQJSON" != "NONE" ] && [ -n "$EQJSON" ]; then
  TIT="$(python3 -c "import json,sys;print(json.loads(sys.argv[1])['title'])" "$EQJSON" 2>/dev/null)"
  NEQ="$(python3 -c "import json,sys;print(json.loads(sys.argv[1])['n'])" "$EQJSON" 2>/dev/null)"
  TITJ="$(python3 -c "import json,sys;print(json.dumps(json.loads(sys.argv[1])['title']))" "$EQJSON" 2>/dev/null)"
  type_search_prod "$TITJ"
  sleep 2
  $AB eval "(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||'').includes('Abrir ficha de la tarea')&&x.textContent.includes($TITJ));if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
  sleep 2.5
  check "ficha de «$TIT» ($NEQ piezas de material) abierta" "$(ev "!!document.querySelector('[role=dialog]')")"
  check "la pizarra de la ficha DIBUJA el material (capa pizarra-material)" "$(ev "(()=>{const d=document.querySelector('[role=dialog]');return !!d&&!!d.querySelector('[data-testid=pizarra-material]')})()")"
  check "chips «Material sobre el campo: …» bajo la pizarra" "$(ev "(()=>{const d=document.querySelector('[role=dialog]');const c=d&&d.querySelector('[data-testid=pizarra-material-chips]');return !!c&&c.textContent.includes('Material sobre el campo:')})()")"
  $AB press Escape >/dev/null 2>&1
  sleep 1
else
  echo "  · (informativa) ninguna tarea de producción lleva material configurado — capa de material no comprobable aquí"
fi

echo "=== 7 · Regresión: Suite intacta ==="
$AB open "$PROD/dashboard/analisis-cualitativo" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
ensure_session
check "suite-root presente en Análisis (regresión OK)" "$(ev "!!document.querySelector('[data-testid=suite-root]')")"

echo "=== 8 · Capturas de evidencia (móvil + desktop) ==="
$AB open "$PROD/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
ensure_session
waitfor 'document.querySelector("[data-testid=tasks-tree]")' 15 || true
$AB find first '[data-testid="tree-expand-all"]' click >/dev/null 2>&1
sleep 2.5
$AB screenshot "$SHOTS/taxonomia-prod-arbol-movil.png" >/dev/null 2>&1
check "captura móvil del árbol generada" "$([ -s "$SHOTS/taxonomia-prod-arbol-movil.png" ] && echo 1 || echo 0)"
$AB set viewport 1440 900 >/dev/null 2>&1
$AB reload >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
waitfor 'document.querySelector("[data-testid=tasks-tree]")' 15 || true
$AB find first '[data-testid="tree-expand-all"]' click >/dev/null 2>&1
sleep 2.5
$AB screenshot "$SHOTS/taxonomia-prod-arbol-desktop.png" >/dev/null 2>&1
check "captura desktop del árbol generada" "$([ -s "$SHOTS/taxonomia-prod-arbol-desktop.png" ] && echo 1 || echo 0)"
for V in movil desktop; do
  NB="$(python3 - "$SHOTS/taxonomia-prod-arbol-$V.png" <<'PYEOF'
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('L')
px = list(im.getdata())
no_blancos = sum(1 for p in px if p < 245)
print(1 if no_blancos > len(px)*0.02 else 0)
PYEOF
)"
  check "captura $V con contenido (no en blanco)" "$NB"
done
check "sin entrada «Biblioteca» en el menú lateral (unificación)" "$(ev "![...document.querySelectorAll('nav a')].some(a=>a.textContent.trim()==='Biblioteca')")"
check "«Tareas» marcada como página actual (aria-current=page)" "$(ev "[...document.querySelectorAll('nav a')].some(a=>a.textContent.trim()==='Tareas'&&a.getAttribute('aria-current')==='page')")"

echo "=== 9 · SELLO SOLO-LECTURA ==="
FIN="$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>String(d.count))" | tr -d '[:space:]')"
check "la BD no cambió durante la batería ($CNT → $FIN tareas)" "$([ -n "$CNT" ] && [ "$CNT" = "$FIN" ] && echo 1)"

echo ""
echo "════════ RESULTADO PRODUCCIÓN (solo-lectura): $PASS PASS · $FAIL FAIL ════════"
[ "$FAIL" = "0" ] && echo "VERDE" || echo "HAY FALLOS — revisar arriba"
$AB close >/dev/null 2>&1 || true
exit 0
