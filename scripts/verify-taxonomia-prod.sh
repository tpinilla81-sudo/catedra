#!/bin/bash
# E2E UI EN PRODUCCIÓN — NUEVA ORGANIZACIÓN DE TAREAS (SOLO-LECTURA)
#   «ahora tareas tiene otra organizacion» + «cada tipo debe tener un
#   desplegable con un botón de añadir sub-tarea» — esquema del míster
# Verifica contra https://catedra-sooty.vercel.app (cuenta demo):
# · ÁRBOL /dashboard/tareas: ⚽ FASE OFENSIVA (5) · 🛡️ FASE DEFENSIVA (5) ·
#   🚀 TRANSICIÓN OFENSIVA (3) · 🛑 TRANSICIÓN DEFENSIVA (3) · Rondos · SSG ·
#   Partidos condicionados · A.B.P. = 20 tipos exactos, línea «20 tipos de
#   tarea → sub-tareas dentro de cada tipo», cada tipo con «+ Añadir
#   sub-tarea» y el «+ Tarea» EXTERIOR, SIN CLASIFICAR real
# · EDITOR (abierto desde el árbol, SIN guardar): sección «CLASIFICACIÓN
#   PRINCIPAL (20 TIPOS…», píldora activa y select «— Sin sub-tarea —»
# · REDIRECCIÓN /dashboard/library → /dashboard/tareas (sección única)
# · BUSCADOR reforzado · ficha con capa de material si lleva herramientas
# · REGRESIÓN: Suite intacta · SELLO: la BD no cambia (count antes=después)
# NADA DE ESCRITURA: navegación, expandir, buscar, abrir ficha/editor y GET a la API.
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

echo "=== 2 · la sección Tareas monta la NUEVA clasificación (esquema del míster) ==="
$AB open "$PROD/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
waitfor 'document.querySelector("[data-testid=tasks-tree]")' 15 || true
CNT="$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>String(d.count))" | tr -d '[:space:]')"
check "árbol oficial presente en producción" "$(ev "!!document.querySelector('[data-testid=tree-root]')")"
check "línea raíz: «20 tipos de tarea → sub-tareas dentro de cada tipo»" "$(ev "document.querySelector('[data-testid=tree-root]').innerText.includes('20 tipos de tarea → sub-tareas dentro de cada tipo')")"
check "sin rastro del taxón anterior («7 formas integradas o globales»)" "$(ev "!document.body.innerText.includes('7 formas integradas o globales')")"
check "sin el lanzador de chips antiguo (factory-clasificacion)" "$(ev "!document.querySelector('[data-testid=factory-clasificacion]')")"
check "SECCIÓN «FASE OFENSIVA» presente (faltaba en el esquema)" "$(ev "!!document.querySelector('[data-testid=tree-seccion][data-seccion=fase-ofensiva]')")"
check "SECCIÓN «FASE DEFENSIVA» presente" "$(ev "!!document.querySelector('[data-testid=tree-seccion][data-seccion=fase-defensiva]')")"
check "SECCIÓN «TRANSICIÓN OFENSIVA» presente" "$(ev "!!document.querySelector('[data-testid=tree-seccion][data-seccion=transicion-ofensiva]')")"
check "SECCIÓN «TRANSICIÓN DEFENSIVA» presente (faltaba en el esquema)" "$(ev "!!document.querySelector('[data-testid=tree-seccion][data-seccion=transicion-defensiva]')")"
$AB find first '[data-testid=tree-expand-all]' click >/dev/null 2>&1
sleep 2
NTIPOS="$(ev "[...document.querySelectorAll('[data-testid=tree-tipo]')].length" | tr -d '[:space:]')"
check "los 20 TIPOS principales en el árbol ($NTIPOS)" "$([ "$NTIPOS" = "20" ] && echo 1)"
IDS="$(ev "(()=>{const ids=['OF_POSICIONALES','OF_CONSTRUCCION','OF_CIRCULACION','OF_AMPLIACION','OF_FINALIZACION','DEF_POSICIONALES','DEF_REPLIEGUE','DEF_PRESION','DEF_BASCULACION','DEF_DEFENSA_AREA','TRA_INICIO_RIVAL','TRA_CREACION','TRA_FINALIZACION','TD_PRESSING','TD_REEQUILIBRIO','TD_REORGANIZACION','RONDOS','SSG','PARTIDOS_CONDICIONADOS','ABP'];const mal=ids.filter(x=>!document.querySelector('[data-testid=tree-tipo][data-tipo='+x+']'));return mal.length===0?'OK':'FALTAN:'+mal.join(',')})()")"
check "los 20 ids EXACTOS (5 OF + 5 DEF + 3 TRA + 3 TD + formas) ($IDS)" "$([ "$IDS" = "OK" ] && echo 1)"
ETIQ="$(ev "(()=>{const t=document.body.innerText.toUpperCase();return ['TAREAS DE ATAQUE POSICIONAL','TAREAS DE CONSTRUCCIÓN','TAREAS DE CIRCULACIÓN','TAREAS DE AMPLIACIÓN','TAREAS DE FINALIZACIÓN','TAREAS POSICIONALES','TAREAS DE REPLIEGUE','TAREAS DE PRESIÓN','TAREAS DE BASCULACIÓN DEFENSIVA','TAREAS DE DEFENSA DEL ÁREA','ZONA DE INICIO RIVAL','ZONA DE CREACIÓN','ZONA DE FINALIZACIÓN','TAREAS DE PRESSING TRAS PÉRDIDA','TAREAS DE REEQUILIBRIO','TAREAS DE REORGANIZACIÓN DEFENSIVA','RONDOS','TAREAS EN ESPACIOS REDUCIDOS (SSG)','PARTIDOS CONDICIONADOS','TAREAS PARA A.B.P.'].every(x=>t.includes(x))})()")"
check "las 20 etiquetas literales (renderizadas)" "$([ "$ETIQ" = "true" ] && echo 1)"
NADD="$(ev "[...document.querySelectorAll('button[data-testid^=tree-subtarea-add-]')].length" | tr -d '[:space:]')"
check "cada tipo tiene «+ Añadir sub-tarea» ($NADD)" "$([ "$NADD" = "20" ] && echo 1)"
NNUEVA="$(ev "[...document.querySelectorAll('button[data-testid^=tree-tipo-nueva-]')].length" | tr -d '[:space:]')"
check "cada tipo tiene su «+ Tarea» EXTERIOR ($NNUEVA)" "$([ "$NNUEVA" = "20" ] && echo 1)"
ROOTN="$(ev "((document.querySelector('[data-testid=tree-root-sub]')||{textContent:''}).textContent.match(/(\\d+) tareas? en el catálogo/)||[])[1]" | tr -d '[:space:]')"
check "contador raíz ($ROOTN) == count de la API ($CNT)" "$([ -n "$ROOTN" ] && [ "$ROOTN" = "$CNT" ] && echo 1)"
CONTEOS="$(ev "(()=>{return fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>{const cnt={};(d.tasks||[]).forEach(t=>{if(t.family)cnt[t.family]=(cnt[t.family]||0)+1});const mal=[...document.querySelectorAll('[data-testid=tree-tipo]')].map(n=>{const id=n.getAttribute('data-tipo');const s=n.querySelector('span[aria-label\$=\" tareas\"]');const ui=s?parseInt(s.getAttribute('aria-label'),10):NaN;return isNaN(ui)||ui!==(cnt[id]||0)?id:null}).filter(Boolean);return mal.length===0?'OK':'MAL:'+mal.join(',')})})()")"
check "los conteos de los 20 tipos = BD canonicalizada ($CONTEOS)" "$([ "$CONTEOS" = "OK" ] && echo 1)"
SIN="$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>String((d.tasks||[]).filter(t=>!t.family).length))" | tr -d '[:space:]')"
echo "  · tareas en producción: $CNT · sin tipo (legacy sin lugar claro): $SIN"
if [ -n "$SIN" ] && [ "$SIN" != "0" ] && [ "$SIN" != "" ]; then
  UNCN="$(ev "(()=>{const b=[...document.querySelectorAll('[data-testid=tree-root] button')].find(x=>x.textContent.includes('SIN CLASIFICAR'));const s=b&&b.querySelector('span[aria-label\$=\" tareas\"]');return s?s.getAttribute('aria-label').replace(/[^0-9]/g,''):'no'})()")"
  check "rama «SIN CLASIFICAR» con el número REAL de la API ($SIN)" "$([ "$UNCN" = "$SIN" ] && echo 1)"
else
  check "sin rama «SIN CLASIFICAR» cuando nada queda fuera" "$(ev "![...document.querySelectorAll('[data-testid=tree-root] button')].some(x=>x.textContent.includes('SIN CLASIFICAR'))")"
fi
UNIQS="$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>{const ap=new Set((d.tasks||[]).map(t=>t.title)).size;const cs=[...document.querySelectorAll('[data-testid=tree-root] button[aria-label^=\"Abrir ficha de la tarea\"]')].map(b=>b.getAttribute('aria-label'));return JSON.stringify([ap,new Set(cs).size,cs.length])})")"
APIN="$(echo "$UNIQS" | sed 's/^\[//;s/\]$//' | cut -d, -f1)"
UIN="$(echo "$UNIQS" | sed 's/^\[//;s/\]$//' | cut -d, -f2)"
check "títulos únicos en el árbol ($UIN) == títulos únicos en la API ($APIN)" "$([ -n "$UIN" ] && [ "$UIN" = "$APIN" ] && echo 1)"

echo "=== 2b · SECCIÓN ÚNICA: redirección y buscador en la misma página ==="
check "buscador en la misma página (library-search)" "$(ev "!!document.querySelector('[data-testid=library-search]')")"
$AB open "$PROD/dashboard/library" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
check "/dashboard/library REDIRIGE a /dashboard/tareas (unificación)" "$(ev "location.pathname==='/dashboard/tareas' && !!document.querySelector('[data-testid=tasks-tree]')")"
$AB open "$PROD/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
ensure_session
waitfor 'document.querySelector("[data-testid=tasks-tree]")' 15 || true

echo "=== 3 · EDITOR desde el árbol (lectura · se cierra SIN guardar) ==="
ev "(()=>{const t=document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS] button[aria-expanded]');if(t&&t.getAttribute('aria-expanded')!=='true')t.click();return 'ok'})()" >/dev/null 2>&1
sleep 1
click 'button[data-testid=tree-tipo-nueva-RONDOS]'
sleep 3
check "el árbol abre el editor YA clasificado" "$(ev "!!document.querySelector('[data-testid=editor-definicion-trabajo]')")"
check "sección «CLASIFICACIÓN PRINCIPAL (20 TIPOS DE TAREA…» (mayúsculas por CSS)" "$(ev "document.body.innerText.toUpperCase().includes('CLASIFICACIÓN PRINCIPAL (20 TIPOS DE TAREA')")"
NPILL="$(ev "[...document.querySelectorAll('[data-testid^=editor-family-]')].filter(x=>x.getAttribute('data-testid')!=='editor-family-current').length" | tr -d '[:space:]')"
check "las 20 píldoras de TIPO en el editor ($NPILL)" "$([ "$NPILL" = "20" ] && echo 1)"
check "píldora «Rondos» ACTIVA (bg-brand-600 text-white)" "$(ev "(()=>{const b=document.querySelector('[data-testid=editor-family-RONDOS]');return !!b&&b.className.includes('bg-brand-600')&&b.className.includes('text-white')})()")"
check "«Clasificada como: Rondos» visible" "$(ev "(document.querySelector('[data-testid=editor-family-current]')||{textContent:''}).textContent.includes('Rondos')")"
check "select «Sub-tarea dentro del tipo» con «— Sin sub-tarea —»" "$(ev "(document.querySelector('[data-testid=editor-subtarea]')||{textContent:''}).textContent.includes('Sin sub-tarea')")"
$AB press Escape >/dev/null 2>&1
sleep 1.5
check "editor cerrado sin guardar (nada escrito en la BD)" "$(ev "!document.querySelector('[data-testid=editor-definicion-trabajo]')")"

echo "=== 4 · BUSCADOR (client-side, sin escrituras) ==="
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

echo "=== 5 · FICHA (solo lectura) + material en la pizarra si la tarea lleva herramientas ==="
$AB find first '[data-testid=tree-expand-all]' click >/dev/null 2>&1
sleep 2
$AB eval "[...document.querySelectorAll('[data-testid=tree-root] button[aria-label^=\"Abrir ficha de la tarea\"]')][0].click()" >/dev/null 2>&1
sleep 2.5
check "abre el diálogo de detalle de la tarea" "$(ev "!!document.querySelector('[role=dialog]')")"
check "el detalle muestra la clasificación (MetaBox CLASIFICACIÓN)" "$(ev "(()=>{const d=document.querySelector('[role=dialog]');return !!d&&d.innerText.toUpperCase().includes('CLASIFICACIÓN')})()")"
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

echo "=== 6 · Regresión: Suite intacta ==="
$AB open "$PROD/dashboard/analisis-cualitativo" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
ensure_session
check "suite-root presente en Análisis (regresión OK)" "$(ev "!!document.querySelector('[data-testid=suite-root]')")"

echo "=== 7 · Capturas de evidencia (móvil + desktop) ==="
$AB open "$PROD/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
ensure_session
waitfor 'document.querySelector("[data-testid=tasks-tree]")' 15 || true
$AB find first '[data-testid=tree-expand-all]' click >/dev/null 2>&1
sleep 2.5
$AB screenshot "$SHOTS/taxonomia-prod-arbol-movil.png" >/dev/null 2>&1
check "captura móvil del árbol generada" "$([ -s "$SHOTS/taxonomia-prod-arbol-movil.png" ] && echo 1 || echo 0)"
$AB set viewport 1440 900 >/dev/null 2>&1
$AB reload >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
ensure_session
waitfor 'document.querySelector("[data-testid=tasks-tree]")' 15 || true
$AB find first '[data-testid=tree-expand-all]' click >/dev/null 2>&1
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

echo "=== 8 · SELLO SOLO-LECTURA ==="
FIN="$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>String(d.count))" | tr -d '[:space:]')"
check "la BD no cambió durante la batería ($CNT → $FIN tareas)" "$([ -n "$CNT" ] && [ "$CNT" = "$FIN" ] && echo 1)"

echo ""
echo "════════ RESULTADO PRODUCCIÓN (solo-lectura): $PASS PASS · $FAIL FAIL ════════"
[ "$FAIL" = "0" ] && echo "VERDE" || echo "HAY FALLOS — revisar arriba"
$AB close >/dev/null 2>&1 || true
exit 0
