#!/bin/bash
# E2E UI LOCAL — SECCIÓN TAREAS · ORGANIZACIÓN DEFINITIVA DEL MÍSTER
#   (esquema 14-12-2026: «esta es la organización definitiva, a ver cómo la
#    plasmas» · feedback 15-12: «NO PUEDE HABER SIN CLASIFICAR, AHORA MÉTELAS
#    EN LA MÁS APROPIADA Y ELIMINA SIN CLASIFICAR, NO PUEDE EXISTIR» ·
#    «QUITAR FILTROS DE INTENSIDAD» · «LA BÚSQUEDA TAMPOCO SI NO ES
#    INTELIGENTE»)
# · 9 TIPOS PRINCIPALES a la RAÍZ del árbol, en el orden exacto del esquema:
#   🔥 Tareas de calentamiento / activación · ⚽ FASE OFENSIVA · 🛑 TRANSICIÓN
#   DEFENSIVA · 🛡️ FASE DEFENSIVA · 🚀 TRANSICIÓN OFENSIVA · ⭕ Rondos · ⚔️ SSG ·
#   🚦 Partidos condicionados · 🚩 A.B.P. (fuera la capa de secciones anterior)
# · las 15 SUB-TAREAS PREDEFINIDAS del esquema sembradas como globales de la
#   Cátedra (4 juegos en Fase Ofensiva, 3 zonas en Transición Defensiva, 5
#   tareas en Fase Defensiva, 3 zonas en Transición Ofensiva) y el botón rojo
#   «+ Añadir sub-tarea» (el «SUB-TAREA NUEVA» del esquema) en cada desplegable
# · el botón «+ Tarea» sigue EXTERIOR, junto a cada grupo, visible SIN expandir
# · «SIN CLASIFICAR» NO PUEDE EXISTIR: la BD no tiene NINGUNA tarea sin family
#   (migración 20261215000000 + escritura nunca-nula), la rama desapareció del
#   árbol y la ficha siempre muestra un TIPO oficial
# · FILTROS en el idioma del esquema: TIPO (los 9) → SUB-TAREA dentro del tipo
#   → Origen; fuera Intensidad y fuera los chips de Fase
# · BUSCADOR INTELIGENTE: sin acentos, multi-palabra, singular/plural y
#   sinónimos de fútbol (pressing→presión, calentar→activación, rondos→rondo)
# · EDITOR: clasificación OBLIGATORIA + PRELLENADO por título (escribir
#   «Rondo…» activa la píldora de Rondos)
# · las tareas llevan family=<TIPO> + subTareaId · los ids legacy se
#   canonicalizan (OF_*/DEF_*/TRA_*/TD_*, formas y dimensiones)
# · round-trip completo: sub-tarea en Rondos → tarea creada DENTRO de la
#   sub-tarea → BD family=RONDOS + subTareaId → árbol +1 → ficha muestra la
#   clasificación → limpieza real por UI → BD igual (tareas y sub-tareas)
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

TITULO="Clasificación E2E $(date +%H%M%S) · Rondo en sub-tarea"
SUBNAME="Rondos 5v2+ comodines E2E $(date +%H%M%S)"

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

echo "=== 2 · la sección Tareas monta la ORGANIZACIÓN DEFINITIVA (9 tipos) ==="
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
S_ANTES=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>d.count)")
ANTES=$(echo "$S_ANTES" | tr -d '[:space:]')
SUBS_ANTES=$(node scripts/familia-dbcheck.mjs subs RONDOS | tr -d '[:space:]')
check "árbol oficial presente (tree-root)" "$(ev "!!document.querySelector('[data-testid=tree-root]')")"
check "línea raíz: «9 tipos de tarea → sub-tareas dentro de cada tipo»" "$(ev "document.querySelector('[data-testid=tree-root]').innerText.includes('9 tipos de tarea → sub-tareas dentro de cada tipo')")"
check "sin capa de secciones anterior (tree-seccion)" "$(ev "!document.querySelector('[data-testid=tree-seccion]')")"
$AB find first '[data-testid=tree-expand-all]' click >/dev/null 2>&1
sleep 1.5
NTIPOS=$(ev "[...document.querySelectorAll('[data-testid=tree-tipo]')].length" | tr -d '[:space:]')
check "los 9 TIPOS principales del esquema en el árbol (hay $NTIPOS)" "$([ "$NTIPOS" = "9" ] && echo 1)"
TODOS=$(ev "(()=>{const ids=['CAL','FASE_OFENSIVA','TRANSICION_DEFENSIVA','FASE_DEFENSIVA','TRANSICION_OFENSIVA','RONDOS','SSG','PARTIDOS_CONDICIONADOS','ABP'];return ids.every(x=>!!document.querySelector('[data-testid=tree-tipo][data-tipo='+x+']'))})()")
check "los 9 ids exactos y en el ORDEN del esquema" "$([ "$TODOS" = "true" ] && echo 1)"
ORDEN=$(ev "(()=>{const ids=[...document.querySelectorAll('[data-testid=tree-tipo]')].map(e=>e.getAttribute('data-tipo')).join(',');return ids==='CAL,FASE_OFENSIVA,TRANSICION_DEFENSIVA,FASE_DEFENSIVA,TRANSICION_OFENSIVA,RONDOS,SSG,PARTIDOS_CONDICIONADOS,ABP'})()")
check "orden exacto: CAL → FO → TD → FD → TO → Rondos → SSG → Partidos → ABP" "$([ "$ORDEN" = "true" ] && echo 1)"
ETIQ=$(ev "(()=>{const t=document.body.innerText.toUpperCase();return ['TAREAS DE CALENTAMIENTO / ACTIVACIÓN','FASE OFENSIVA','TRANSICIÓN DEFENSIVA','FASE DEFENSIVA','TRANSICIÓN OFENSIVA','RONDOS','TAREAS EN ESPACIOS REDUCIDOS (SSG)','PARTIDOS CONDICIONADOS','TAREAS PARA A.B.P.'].every(x=>t.includes(x))})()")
check "las 9 etiquetas literales del esquema (renderizadas)" "$([ "$ETIQ" = "true" ] && echo 1)"
SUBT=$(ev "(()=>{const t=document.body.innerText.toUpperCase();return ['JUEGOS DE POSICIÓN','JUEGOS DE POSESIÓN','JUEGOS DE PROGRESIÓN','JUEGOS DE FINALIZACIÓN','ZONA BAJA (ZONA DE INICIO)','ZONA DE CREACIÓN','ZONA DE FINALIZACIÓN','TAREAS POSICIONALES','TAREAS DE REPLIEGUE','TAREAS DE PRESIÓN','TAREAS DE BASCULACIÓN DEFENSIVA','TAREAS DE DEFENSA DEL ÁREA','ZONA DE INICIO RIVAL'].every(x=>t.includes(x))})()")
check "las 15 sub-tareas predefinidas sembradas y visibles" "$([ "$SUBT" = "true" ] && echo 1)"
check "sin rastro del taxón anterior (secciones OF_/TD_ del esquema previo)" "$(ev "!document.body.innerText.includes('TAREAS DE ATAQUE POSICIONAL')&&!document.body.innerText.includes('TAREAS DE PRESSING TRAS PÉRDIDA')&&!document.body.innerText.includes('7 formas integradas o globales')")"
check "sin rastro del lanzador de chips antiguo (factory-clasificacion)" "$(ev "!document.querySelector('[data-testid=factory-clasificacion]')")"
ADDN=$(ev "[...document.querySelectorAll('button[data-testid^=tree-subtarea-add-]')].length" | tr -d '[:space:]')
check "cada tipo tiene su «+ Añadir sub-tarea» roja, el SUB-TAREA NUEVA del esquema ($ADDN)" "$([ "$ADDN" = "9" ] && echo 1)"
NUEVAN=$(ev "[...document.querySelectorAll('button[data-testid^=tree-tipo-nueva-]')].length" | tr -d '[:space:]')
check "cada tipo tiene su «+ Tarea» EXTERIOR ($NUEVAN)" "$([ "$NUEVAN" = "9" ] && echo 1)"
check "descriptores al tooltip del tipo (hint, no en pantalla)" "$(ev "(()=>{const b=document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS] button');return !!b&&(b.getAttribute('title')||'').includes('Circulación y presión en círculo')})()")"
ROOTN=$(ev "((document.querySelector('[data-testid=tree-root-sub]')||{textContent:''}).textContent.match(/(\\d+) tareas? en el catálogo/)||[])[1]" | tr -d '[:space:]')
check "contador del árbol ($ROOTN) = tareas del tenant ($ANTES)" "$([ -n "$ROOTN" ] && [ "$ROOTN" = "$ANTES" ] && echo 1)"
SIN_BD=$(node scripts/familia-dbcheck.mjs sinfamilia | tr -d '[:space:]')
FUERA_BD=$(node scripts/familia-dbcheck.mjs fuera | tr -d '[:space:]')
check "BD: NINGUNA tarea con family NULL (0 != $SIN_BD) — «Sin clasificar» no puede existir" "$([ "$SIN_BD" = "0" ] && echo 1)"
check "BD: NINGUNA tarea fuera de los 9 tipos oficiales (0 != $FUERA_BD)" "$([ "$FUERA_BD" = "0" ] && echo 1)"
SIN_API=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>String((d.tasks||[]).filter(t=>!t.family).length))" | tr -d '[:space:]')
check "API: ninguna tarea con family null (0 != $SIN_API)" "$([ "$SIN_API" = "0" ] && echo 1)"
check "la rama «SIN CLASIFICAR» NO existe en el árbol (eliminada del código y sin nada que caiga en ella)" "$(ev "![...document.querySelectorAll('[data-testid=tree-root] button')].some(x=>x.textContent.includes('SIN CLASIFICAR'))")"
CONTEOS="$(ev "(()=>{return fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>{const cnt={};(d.tasks||[]).forEach(t=>{if(t.family)cnt[t.family]=(cnt[t.family]||0)+1});const mal=[...document.querySelectorAll('[data-testid=tree-tipo]')].map(n=>{const id=n.getAttribute('data-tipo');const s=n.querySelector('span[aria-label\$=\" tareas\"]');const ui=s?parseInt(s.getAttribute('aria-label'),10):NaN;return isNaN(ui)||ui!==(cnt[id]||0)?id:null}).filter(Boolean);return mal.length===0?'OK':'MAL:'+mal.join(',')})})()")"
check "los conteos de los 9 tipos = BD clasificada y cubren TODO el catálogo ($CONTEOS)" "$([ "$CONTEOS" = "OK" ] && echo 1)"

echo "=== 3 · el botón CREAR es EXTERIOR y el árbol es LANZADOR ==="
$AB find first '[data-testid=tree-collapse-all]' click >/dev/null 2>&1
sleep 0.8
check "«+ Tarea» exterior junto al tipo, visible SIN expandir (todo colapsado)" "$(ev "!!document.querySelector('button[data-testid=tree-tipo-nueva-RONDOS]')")"
click 'button[data-testid=tree-tipo-nueva-RONDOS]'
sleep 2
check "editor abierto desde el botón exterior (sin expandir el tipo)" "$(ev "!!document.querySelector('[data-testid=editor-definicion-trabajo]')")"
check "sección «CLASIFICACIÓN PRINCIPAL · OBLIGATORIA (9 TIPOS DE TAREA…» en el editor" "$(ev "document.body.innerText.toUpperCase().includes('CLASIFICACIÓN PRINCIPAL · OBLIGATORIA (9 TIPOS DE TAREA')")"
PILLS=$(ev "[...document.querySelectorAll('[data-testid=editor-family] button[data-testid^=editor-family-]')].length" | tr -d '[:space:]')
check "las 9 píldoras de TIPO en el editor ($PILLS)" "$([ "$PILLS" = "9" ] && echo 1)"
check "píldora «Rondos» ACTIVA en el editor (bg-brand-600)" "$(ev "(()=>{const b=document.querySelector('[data-testid=editor-family-RONDOS]');return !!b&&b.className.includes('bg-brand-600')&&b.className.includes('text-white')})()")"
check "«Clasificada como: Rondos» visible" "$(ev "(document.querySelector('[data-testid=editor-family-current]')||{textContent:''}).textContent.includes('Rondos')")"
check "select «Sub-tarea dentro del tipo» presente (— Sin sub-tarea —)" "$(ev "(document.querySelector('[data-testid=editor-subtarea]')||{textContent:''}).textContent.includes('Sin sub-tarea')")"
click '[data-testid=editor-family-FASE_OFENSIVA]'
sleep 0.5
check "al cambiar de TIPO la sub-tarea se resetea" "$(ev "((document.querySelector('[data-testid=editor-subtarea]')||{value:''}).value)===''")"
check "«Clasificada como: Fase Ofensiva» al cambiar" "$(ev "(document.querySelector('[data-testid=editor-family-current]')||{textContent:''}).textContent.includes('Fase Ofensiva')")"
OPTS=$(ev "[...document.querySelectorAll('[data-testid=editor-subtarea] option')].map(o=>o.textContent.trim()).filter(x=>x&&x!=='— Sin sub-tarea —')" | tr -d '[:space:]' )
check "el select de sub-tarea trae los 4 JUEGOS sembrados" "$(echo "$OPTS" | grep -q "Juegosdeposición" && echo "$OPTS" | grep -q "Juegosdefinalización" && echo 1)"
$AB key Escape >/dev/null 2>&1
sleep 1
check "editor cerrado sin guardar" "$(ev "!document.querySelector('[data-testid=editor-definicion-trabajo]')")"

echo "=== 3b · PRELLENADO POR TÍTULO: escribir «Rondo…» clasifica solo (obligatoria pero sin fricción) ==="
click 'button[data-testid=tree-tipo-nueva-RONDOS]'
sleep 2
check "editor reabierto (con preset Rondos)" "$(ev "!!document.querySelector('[data-testid=editor-definicion-trabajo]')")"
click '[data-testid=editor-family-RONDOS]'
sleep 0.5
check "píldora desactivada: la tarea queda SIN tipo (toggle-off)" "$(ev "(()=>{const b=document.querySelector('[data-testid=editor-family-RONDOS]');return !!b&&!b.className.includes('bg-brand-600')})()")"
$AB find first 'input[placeholder^="Título"]' fill "Rondo prellenado E2E $(date +%H%M%S)" >/dev/null 2>&1
sleep 0.8
check "escribir un título de Rondo ACTIVA la píldora Rondos automáticamente" "$(ev "(()=>{const b=document.querySelector('[data-testid=editor-family-RONDOS]');return !!b&&b.className.includes('bg-brand-600')})()")"
check "«Clasificada como: Rondos» visible (prellenado)" "$(ev "(document.querySelector('[data-testid=editor-family-current]')||{textContent:''}).textContent.includes('Rondos')")"
$AB key Escape >/dev/null 2>&1
sleep 1
check "editor cerrado sin guardar (prellenado no escribe en BD)" "$(ev "!document.querySelector('[data-testid=editor-definicion-trabajo]')")"

echo "=== 4 · SUB-TAREA: alta desde el desplegable del tipo (el «SUB-TAREA NUEVA» rojo) ==="
ev "(()=>{const t=document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS] button[aria-expanded]');if(t&&t.getAttribute('aria-expanded')!=='true')t.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.6
click 'button[data-testid=tree-subtarea-add-RONDOS]'
sleep 0.5
check "aparece el input con el nombre de la nueva sub-tarea" "$(ev "!!document.querySelector('input[data-testid=tree-subtarea-input-RONDOS]')")"
$AB find first 'input[data-testid=tree-subtarea-input-RONDOS]' fill "$SUBNAME" >/dev/null 2>&1
click 'button[data-testid=tree-subtarea-confirm-RONDOS]'
sleep 3
SUBID=$(node scripts/familia-dbcheck.mjs subid RONDOS "$SUBNAME" | tr -d '[:space:]')
echo "  · sub-tarea en BD: ${SUBID:0:12}…"
check "la sub-tarea nace en BD bajo el TIPO Rondos" "$([ -n "$SUBID" ] && [ "$SUBID" != "none" ] && echo 1)"
check "la sub-tarea aparece en el árbol (desplegable del tipo)" "$(ev "[...document.querySelectorAll('[data-testid=tree-subtarea]')].some(s=>s.textContent.includes('$SUBNAME'))")"
SUBS_DB=$(node scripts/familia-dbcheck.mjs subs RONDOS | tr -d '[:space:]')
check "contador de sub-tareas en BD sube ($SUBS_DB)" "$([ "$SUBS_DB" = "$((SUBS_ANTES+1))" ] && echo 1)"

echo "=== 5 · ROUND-TRIP: crear tarea DENTRO de la sub-tarea ==="
# El «+ Nueva tarea» vive DENTRO del desplegable de la sub-tarea: expandirla primero
ev "(()=>{const s=[...document.querySelectorAll('[data-testid=tree-subtarea]')].find(x=>x.textContent.includes('$SUBNAME'));if(!s)return 'no-sub';const b=s.querySelector('button[aria-expanded]');if(!b)return 'no-toggle';if(b.getAttribute('aria-expanded')!=='true')b.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.8
click "button[data-testid=tree-subtarea-nueva-$SUBID]"
sleep 2
check "editor abierto con preset de sub-tarea" "$(ev "!!document.querySelector('[data-testid=editor-definicion-trabajo]')")"
check "«Clasificada como: Rondos · $SUBNAME» en el editor" "$(ev "(document.querySelector('[data-testid=editor-family-current]')||{textContent:''}).textContent.includes('Rondos · $SUBNAME')")"
SELVAL=$(ev "(document.querySelector('[data-testid=editor-subtarea]')||{value:''}).value" | tr -d '[:space:]')
check "el select ya trae la sub-tarea elegida" "$([ "$SELVAL" = "$SUBID" ] && echo 1)"
$AB find first 'input[placeholder^="Título"]' fill "$TITULO" >/dev/null 2>&1
$AB find first "#editor-para-que-sirve" fill "Rondo 5v2 de pases orientados para validar tipos y sub-tareas." >/dev/null 2>&1
ev "(()=>{const ds=[...document.querySelectorAll('[role=dialog]')];const d=ds[ds.length-1];if(!d)return 'no';const b=[...d.querySelectorAll('button')].find(x=>x.textContent.trim()==='Fase Ofensiva');if(!b)return 'no2';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.4
ev "(()=>{const ds=[...document.querySelectorAll('[role=dialog]')];const d=ds[ds.length-1];if(!d)return 'no';const b=[...d.querySelectorAll('button')].find(x=>x.textContent.trim()==='Crear tarea');if(!b)return 'no2';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 4
check "guardado: el editor se cierra" "$(ev "!document.querySelector('[data-testid=editor-definicion-trabajo]')")"
FAM_DB=$(node scripts/familia-dbcheck.mjs family "$TITULO" | tr -d '[:space:]')
SUB_DB=$(node scripts/familia-dbcheck.mjs sub "$TITULO" | tr -d '[:space:]')
echo "  · family en BD = $FAM_DB · subTareaId = ${SUB_DB:0:12}…"
check "la tarea nace con family=RONDOS" "$([ "$FAM_DB" = "RONDOS" ] && echo 1)"
check "la tarea nace DENTRO de la sub-tarea (subTareaId en BD)" "$([ "$SUB_DB" = "$SUBID" ] && echo 1)"
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
$AB find first '[data-testid=tree-expand-all]' click >/dev/null 2>&1
sleep 1.5
check "el árbol cuelga la tarea de su sub-tarea (+1)" "$(ev "(()=>{const s=[...document.querySelectorAll('[data-testid=tree-subtarea]')].find(x=>x.textContent.includes('$SUBNAME'));return !!s&&s.textContent.includes('$TITULO')})()")"
TOTAL_DB=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>d.count)" | tr -d '[:space:]')
check "total BD sube +1 ($ANTES → $TOTAL_DB)" "$([ -n "$TOTAL_DB" ] && [ "$((TOTAL_DB-ANTES))" = "1" ] && echo 1)"

echo "=== 6 · la FICHA muestra la clasificación oficial ==="
ev "(()=>{const b=[...document.querySelectorAll('button[aria-label^=\"Abrir ficha de la tarea\"]')].find(x=>x.textContent.includes('$TITULO'));if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 1.5
check "ficha abierta con MetaBox «CLASIFICACIÓN»" "$(ev "(()=>{const ds=[...document.querySelectorAll('[role=dialog]')];const d=ds[ds.length-1];return !!d&&d.textContent.toUpperCase().includes('CLASIFICACIÓN')})()")"
check "la ficha dice «Rondos · $SUBNAME»" "$(ev "(()=>{const ds=[...document.querySelectorAll('[role=dialog]')];const d=ds[ds.length-1];return !!d&&d.textContent.includes('Rondos · $SUBNAME')})()")"
$AB key Escape >/dev/null 2>&1
sleep 1

echo "=== 7 · el buscador sigue vivo sobre el árbol nuevo ==="
$AB find first '[data-testid=library-search]' fill "$TITULO" >/dev/null 2>&1
sleep 1.5
CNT=$(ev "(document.querySelector('[data-testid=search-count]')||{textContent:''}).textContent")
check "buscador: la tarea creada aparece con contador («$CNT»)" "$(echo "$CNT" | grep -q "tarea encontrada" && echo 1)"
check "con búsqueda activa solo queda el camino con resultados (sub-tarea visible)" "$(ev "[...document.querySelectorAll('[data-testid=tree-subtarea]')].some(s=>s.textContent.includes('$SUBNAME')&&s.textContent.includes('$TITULO'))")"
$AB find first '[data-testid=library-search]' fill "zzqxvv" >/dev/null 2>&1
sleep 1.5
check "sin resultados para absurdo + botón «Limpiar búsqueda»" "$(ev "document.body.innerText.includes('Sin resultados')&&!!document.querySelector('[data-testid=search-clear]')")"
click '[data-testid=search-clear]'
sleep 1.5
check "«Limpiar búsqueda» vacía el buscador" "$(ev "document.querySelector('[data-testid=library-search]').value===''")"

echo "=== 7b · BUSCADOR INTELIGENTE: singular/plural y sinónimos de fútbol ==="
$AB find first '[data-testid=library-search]' fill "rondos" >/dev/null 2>&1
sleep 1.5
check "plural «rondos» encuentra el singular «Rondo 6v2»" "$(ev "[...document.querySelectorAll('button[aria-label^=\"Abrir ficha de la tarea\"]')].some(b=>b.textContent.includes('Rondo 6v2'))")"
$AB find first '[data-testid=library-search]' fill "pressing" >/dev/null 2>&1
sleep 1.5
check "sinónimo «pressing» encuentra «Presión alta sincronizada»" "$(ev "[...document.querySelectorAll('button[aria-label^=\"Abrir ficha de la tarea\"]')].some(b=>b.textContent.includes('Presión alta sincronizada'))")"
$AB find first '[data-testid=library-search]' fill "calentar" >/dev/null 2>&1
sleep 1.5
check "sinónimo «calentar» encuentra «Activación pre-partido»" "$(ev "[...document.querySelectorAll('button[aria-label^=\"Abrir ficha de la tarea\"]')].some(b=>b.textContent.includes('Activación pre-partido'))")"
$AB find first '[data-testid=library-search]' fill "juegos posesion" >/dev/null 2>&1
sleep 1.5
check "multi-palabra inteligente «juegos posesion» (sin acento) encuentra «Posesión 6v6+3»" "$(ev "[...document.querySelectorAll('button[aria-label^=\"Abrir ficha de la tarea\"]')].some(b=>b.textContent.includes('Posesión 6v6+3'))")"
click '[data-testid=search-clear]'
sleep 1.5
check "buscador limpio tras las pruebas inteligentes" "$(ev "document.querySelector('[data-testid=library-search]').value===''")"

echo "=== 7c · FILTROS en el idioma del esquema: TIPO → SUB-TAREA → Origen (fuera Intensidad/Fase) ==="
NCHIPS=$(ev "[...document.querySelectorAll('[data-testid=filtro-tipos] button')].length" | tr -d '[:space:]')
check "chips de filtro por TIPO: «Todos» + los 9 ($NCHIPS)" "$([ "$NCHIPS" = "10" ] && echo 1)"
check "FILTRO DE INTENSIDAD FUERA («Toda intensidad» ya no existe)" "$(ev "!document.body.innerText.includes('Toda intensidad')")"
check "FILTROS DE FASE FUERA («Todas las fases» ya no existe)" "$(ev "!document.body.innerText.includes('Todas las fases')")"
click '[data-testid=filtro-tipo-RONDOS]'
sleep 1
check "filtro TIPO Rondos: solo ese tipo queda visible en el árbol" "$(ev "(()=>{const v=[...document.querySelectorAll('[data-testid=tree-tipo]')];return v.length===1&&v[0].getAttribute('data-tipo')==='RONDOS'})()")"
check "con un tipo con sub-tareas, el select de SUB-TAREA aparece" "$(ev "(()=>{const s=document.querySelector('[data-testid=filtro-subtarea]');return !!s&&s.textContent.includes('Todas las sub-tareas')})()")"
SUBOPT=$(ev "[...document.querySelectorAll('[data-testid=filtro-subtarea] option')].map(o=>o.textContent.trim()).join('|')" | tr -d '[:space:]')
check "el select de sub-tarea trae la E2E del tipo Rondos" "$(echo "$SUBOPT" | grep -q "Rondos5v2" && echo 1)"
click '[data-testid=filtro-tipo-CAL]'
sleep 1
check "tipo SIN sub-tareas (Calentamiento): el select NO aparece" "$(ev "!document.querySelector('[data-testid=filtro-subtarea]')")"
check "y solo queda Calentamiento visible en el árbol" "$(ev "(()=>{const v=[...document.querySelectorAll('[data-testid=tree-tipo]')];return v.length===1&&v[0].getAttribute('data-tipo')==='CAL'})()")"
click '[data-testid=filtro-tipo-ALL]'
sleep 1
NT2=$(ev "[...document.querySelectorAll('[data-testid=tree-tipo]')].length" | tr -d '[:space:]')
check "«Todos los tipos» restaura el árbol ($NT2 tipos)" "$([ "$NT2" = "9" ] && echo 1)"
check "Origen: «Cátedra» y «Mi club» siguen disponibles" "$(ev "[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Cátedra')&&[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Mi club')")"

echo "=== 8 · NAV: UNA sola entrada «Tareas», fuera «Biblioteca» ==="
$AB set viewport 1440 900 >/dev/null 2>&1
$AB open "$BASE/dashboard/library" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
check "/dashboard/library REDIRIGE a /dashboard/tareas (unificación)" "$(ev "location.pathname==='/dashboard/tareas' && !!document.querySelector('[data-testid=tasks-tree]')")"
check "sin entrada «Biblioteca» en el menú lateral" "$(ev "![...document.querySelectorAll('nav a')].some(a=>a.textContent.trim()==='Biblioteca')")"
check "«Tareas» marcada como página actual (aria-current=page)" "$(ev "[...document.querySelectorAll('nav a')].some(a=>a.textContent.trim()==='Tareas'&&a.getAttribute('aria-current')==='page')")"
check "en desktop la sección única muestra árbol + buscador + filtros" "$(ev "!!document.querySelector('[data-testid=tasks-tree]')&&!!document.querySelector('[data-testid=library-search]')")"
$AB set viewport 414 896 >/dev/null 2>&1

echo "=== 9 · auto-limpieza REAL por UI: la BD queda igual ==="
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 3
$AB find first '[data-testid=tree-expand-all]' click >/dev/null 2>&1
sleep 1.5
# Borrar la tarea de prueba (ficha → Eliminar tarea → confirmar en el alertdialog)
ev "(()=>{const b=[...document.querySelectorAll('button[aria-label^=\"Abrir ficha de la tarea\"]')].find(x=>x.textContent.includes('$TITULO'));if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 1.5
ev "(()=>{const ds=[...document.querySelectorAll('[role=dialog]')];const d=ds[ds.length-1];if(!d)return 'no';const b=[...d.querySelectorAll('button')].find(x=>x.textContent.includes('Eliminar tarea'));if(!b)return 'no2';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.8
ev "(()=>{const b=[...document.querySelectorAll('[role=alertdialog] button')].find(x=>x.textContent.trim()==='Eliminar');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 3
TID=$(node scripts/familia-dbcheck.mjs id "$TITULO" | tr -d '[:space:]')
check "la tarea de prueba se borró por UI" "$([ "$TID" = "none" ] && echo 1)"
# Borrar la sub-tarea (ahora vacía): × → confirmar
if [ "$SUBID" != "none" ] && [ -n "$SUBID" ]; then
  $AB find first '[data-testid=tree-expand-all]' click >/dev/null 2>&1
  sleep 1.5
  ev "(()=>{const b=document.querySelector('button[aria-label=\"Borrar la sub-tarea $SUBNAME\"]');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
  sleep 0.5
  click '[data-testid=tree-subtarea-delete-confirm]'
  sleep 3
  SUBID2=$(node scripts/familia-dbcheck.mjs subid RONDOS "$SUBNAME" | tr -d '[:space:]')
  check "la sub-tarea vacía se borró por UI" "$([ "$SUBID2" = "none" ] && echo 1)"
fi
DESPUES=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>d.count)" | tr -d '[:space:]')
SUBS_DESPUES=$(node scripts/familia-dbcheck.mjs subs RONDOS | tr -d '[:space:]')
echo "  · tareas antes=$ANTES después=$DESPUES · sub-tareas Rondos antes=$SUBS_ANTES después=$SUBS_DESPUES"
check "sello tareas: la BD no cambia" "$([ -n "$ANTES" ] && [ "$ANTES" = "$DESPUES" ] && echo 1)"
check "sello sub-tareas: la BD no cambia" "$([ "$SUBS_DESPUES" = "$SUBS_ANTES" ] && echo 1)"

$AB close >/dev/null 2>&1 || true
echo ""
echo "===== RESULTADO: $PASS ✓ · $FAIL ✗ ====="
[ "$FAIL" = "0" ] && exit 0 || exit 1
