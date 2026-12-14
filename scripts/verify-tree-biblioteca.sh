#!/bin/bash
# E2E UI LOCAL — SECCIÓN TAREAS: ÁRBOL OFICIAL NUEVO + BUSCADOR REFORZADO
#   [ TAREAS DE ENTRENAMIENTO EN FÚTBOL ] → ⚽ FASE OFENSIVA (5) · 🛡️ FASE
#   DEFENSIVA (5) · 🚀 TRANSICIÓN OFENSIVA (3) · 🛑 TRANSICIÓN DEFENSIVA (3) ·
#   Rondos · SSG · Partidos condicionados · A.B.P. — y DENTRO de cada tipo el
#   desplegable de SUB-TAREAS del míster con «+ Añadir sub-tarea» y el «+
#   Tarea» EXTERIOR junto al nombre (feedback 14-12-2026; esquema 14-12-2026)
# · SIN pestañas ni cuadros de estadísticas — el árbol ES la vista única
# · BUSCADOR REFORZADO: multi-palabra Y orden libre, sin acentos, en TODA la
#   ficha (task-search.ts) · barra sticky · contador · ✕ · atajo «/» · Esc ·
#   resaltado <mark> · busca por tipo y sub-tarea
# · contadores vivos (raíz = BD) · expandir/colapsar · SIN CLASIFICAR real
# · ficha: CLASIFICACIÓN (tipo · sub-tarea) + «Definición del Trabajo» + «Etapa»
# · creación desde el árbol («+ Nueva tarea en Rondos») → la tarea aterriza
#   bajo el TIPO Rondos (data-tipo=RONDOS) y en BD family=RONDOS
# · Suite (Análisis Cualitativo) intacta · capturas móvil/desktop · auto-limpieza
set -uo pipefail
cd /home/z/my-project

bash scripts/dev-ensure.sh >/dev/null 2>&1

BASE="${1:-http://localhost:3000}"
DBURL="postgresql://postgres:postgres@localhost:5432/metodo"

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

waitfor() {
  for i in $(seq 1 "${2:-15}"); do
    [ "$(ev "!!($1)")" = "true" ] && return 0
    sleep 1
  done
  return 1
}

UNIQ="ARB$(date +%s)"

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

echo "=== 2 · la sección Tareas: el ÁRBOL NUEVO monta DIRECTO (sin pestañas ni cuadros) ==="
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=tasks-tree]')" 20
sleep 1
check "tasks-tree monta SIN pulsar nada (vista única)" "$(ev "!!document.querySelector('[data-testid=tasks-tree]')")"
check "sin cuadros de estadísticas (Subprincipios/Recetas/Fases)" "$(ev "!Array.from(document.querySelectorAll('p')).some(p=>['Subprincipios','Recetas','Fases cubiertas'].includes(p.textContent.trim()))")"
check "sin pestaña Taxonomía" "$(ev "!Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()==='Taxonomía'||b.textContent.trim().startsWith('Taxonomía '))")"
check "sin pestaña Maestra" "$(ev "!Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()==='Maestra'||b.textContent.trim().startsWith('Maestra '))")"
check "buscador reforzado presente (sticky)" "$(ev "!!document.querySelector('[data-testid=library-search]')")"
ROOT=$(ev "((document.querySelector('[data-testid=tree-root]')||{}).textContent||'').toUpperCase()")
echo "$ROOT" | rg -q "TAREAS DE ENTRENAMIENTO EN FÚTBOL" && ok "raíz «TAREAS DE ENTRENAMIENTO EN FÚTBOL»" || bad "raíz ('$ROOT')"
echo "$ROOT" | rg -q "20 TIPOS DE TAREA → SUB-TAREAS DENTRO DE CADA TIPO" && ok "línea raíz con la clasificación oficial nueva (20 tipos)" || bad "línea raíz de la clasificación ausente"
check "sección «FASE OFENSIVA» (5 tipos · faltaba en el esquema)" "$(ev "!!document.querySelector('[data-testid=tree-seccion][data-seccion=fase-ofensiva]')")"
check "sección «FASE DEFENSIVA» (5 tipos)" "$(ev "!!document.querySelector('[data-testid=tree-seccion][data-seccion=fase-defensiva]')")"
check "sección «TRANSICIÓN OFENSIVA» (3 zonas)" "$(ev "!!document.querySelector('[data-testid=tree-seccion][data-seccion=transicion-ofensiva]')")"
check "sección «TRANSICIÓN DEFENSIVA» (3 tipos · faltaba en el esquema)" "$(ev "!!document.querySelector('[data-testid=tree-seccion][data-seccion=transicion-defensiva]')")"
check "el grid plano anterior YA NO existe" "$(ev "!document.querySelector('section[aria-label=\"Catálogo de tareas\"]')")"

echo "=== 3 · contadores vivos (raíz = BD) ==="
ROOTCNT=$(ev "((document.querySelector('[data-testid=tree-root-sub]')||{textContent:''}).textContent.match(/(\\d+) tareas? en el catálogo/)||[])[1]" | tr -d '[:space:]')
DBCNT=$(export DATABASE_URL="$DBURL"; node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
p.task.count().then(c=>{console.log(c);process.exit(0)})" 2>/dev/null)
if [ -n "$ROOTCNT" ] && [ "$ROOTCNT" = "$DBCNT" ]; then ok "contador de la raíz = tareas en BD ($ROOTCNT)"; else bad "contador raíz ($ROOTCNT) vs BD ($DBCNT)"; fi

echo "=== 4 · expansión: secciones, tipos, sub-tareas y controles ==="
ev "(()=>{const t=document.querySelector('[data-testid=tree-seccion][data-seccion=fase-defensiva] button[aria-expanded]');if(t&&t.getAttribute('aria-expanded')!=='true')t.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.5
NTIPO=$(ev "[...document.querySelectorAll('[data-testid=tree-seccion][data-seccion=fase-defensiva] [data-testid=tree-tipo]')].length" | tr -d '[:space:]')
check "FASE DEFENSIVA expandida muestra sus 5 tipos" "$([ "$NTIPO" = "5" ] && echo 1)"
TOG=$(ev "(()=>{const t=document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS] button[aria-expanded]');if(!t)return 'no';const before=t.getAttribute('aria-expanded');t.click();return before})()" )
sleep 0.5
TOGNOW=$(ev "(()=>{const t=document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS] button[aria-expanded]');return t?t.getAttribute('aria-expanded'):'no'})()")
[ "$TOG" = "false" ] && [ "$TOGNOW" = "true" ] && ok "tipo «Rondos» expande/collapse con toggle aria" || bad "toggle tipo Rondos ($TOG→$TOGNOW)"
$AB eval "document.querySelector('[data-testid=tree-expand-all]').click()" >/dev/null 2>&1
sleep 0.8
OPENALL=$(ev "(()=>{const bs=[...document.querySelectorAll('[data-testid=tree-seccion] > div > div > button[aria-expanded]')];return bs.length===4&&bs.every(b=>b.getAttribute('aria-expanded')==='true')})()")
check "«Expandir todo» abre las 4 secciones" "$OPENALL"
NTIPOS=$(ev "[...document.querySelectorAll('[data-testid=tree-tipo]')].length" | tr -d '[:space:]')
check "los 20 tipos visibles al expandir todo ($NTIPOS)" "$([ "$NTIPOS" = "20" ] && echo 1)"
NADD=$(ev "[...document.querySelectorAll('button[data-testid^=tree-subtarea-add-]')].length" | tr -d '[:space:]')
check "20 desplegables con «+ Añadir sub-tarea» ($NADD)" "$([ "$NADD" = "20" ] && echo 1)"
NNUEVA=$(ev "[...document.querySelectorAll('button[data-testid^=tree-tipo-nueva-]')].length" | tr -d '[:space:]')
check "20 «+ Tarea» EXTERIORES (el árbol es el lanzador) ($NNUEVA)" "$([ "$NNUEVA" = "20" ] && echo 1)"
EXTVIS=$(ev "(()=>{const b=document.querySelector('button[data-testid=tree-tipo-nueva-RONDOS]');if(!b)return 'no';const r=b.getBoundingClientRect();return String(r.width>0&&r.height>0)})()")
check "el «+ Tarea» de Rondos es EXTERIOR (visible junto al nombre)" "$EXTVIS"
NTARJ=$(ev "document.querySelectorAll('[data-testid=tasks-tree] button[aria-label^=\"Abrir ficha de la tarea\"]').length" | tr -d '[:space:]')
[ -n "$NTARJ" ] && [ "$NTARJ" -ge 1 ] 2>/dev/null && ok "tarjetas del catálogo colgadas del árbol ($NTARJ visibles)" || bad "sin tarjetas en el árbol"
$AB eval "document.querySelector('[data-testid=tree-collapse-all]').click()" >/dev/null 2>&1
sleep 0.5
COLLAPSED=$(ev "(()=>{const bs=[...document.querySelectorAll('[data-testid=tree-seccion] > div > div > button[aria-expanded]')];return bs.length===4&&bs.every(b=>b.getAttribute('aria-expanded')==='false')})()")
check "«Contraer todo» cierra las secciones" "$COLLAPSED"
EXTCOLL=$(ev "!!document.querySelector('button[data-testid=tree-tipo-nueva-RONDOS]')")
check "colapsado: el «+ Tarea» exterior SIGUE visible (creación sin expandir)" "$EXTCOLL"

echo "=== 5 · tareas sin familia colgadas de SIN CLASIFICAR + ficha abrible ==="
UNC=$(ev "(()=>{const b=[...document.querySelectorAll('[data-testid=tasks-tree] button')].find(x=>x.textContent.includes('SIN CLASIFICAR'));const s=b&&b.querySelector('span[aria-label\$=\" tareas\"]');return s?s.getAttribute('aria-label').replace(/[^0-9]/g,''):'no'})()")
echo "  · SIN CLASIFICAR en el árbol = $UNC · BD = $DBCNT"
check "el nodo SIN CLASIFICAR muestra el conteo REAL (BD)" "$([ "$UNC" != "no" ] && [ "$UNC" = "$DBCNT" ] && echo 1)"
$AB eval "(()=>{const b=[...document.querySelectorAll('[data-testid=tasks-tree] button')].find(x=>x.textContent.includes('SIN CLASIFICAR'));if(b){b.click();return 'ok'}return 'no'})()" >/dev/null 2>&1
sleep 0.6
NTARJ_UNC=$(ev "(()=>{const b=[...document.querySelectorAll('[data-testid=tasks-tree] button')].find(x=>x.textContent.includes('SIN CLASIFICAR'));const grid=b&&b.parentElement.parentElement.querySelector('div[class*=grid]');return grid?grid.querySelectorAll('button[aria-label^=\"Abrir ficha de la tarea\"]').length:-1})()")
[ -n "$NTARJ_UNC" ] && [ "$NTARJ_UNC" -ge 1 ] 2>/dev/null && ok "tareas sin familia colgadas de SIN CLASIFICAR ($NTARJ_UNC visibles)" || bad "sin tarjetas bajo SIN CLASIFICAR ($NTARJ_UNC)"
$AB eval "(()=>{const b=[...document.querySelectorAll('[data-testid=tasks-tree] button')].find(x=>x.textContent.includes('SIN CLASIFICAR'));const card=b&&b.parentElement.parentElement.querySelector('button[aria-label^=\"Abrir ficha de la tarea\"]');if(card){card.click();return 'ok'}return 'no'})()" >/dev/null 2>&1
DET_OPEN=$(waitfor "document.querySelector('[data-testid=task-detail-comentarios], [data-slot=sheet-content]')" 10; echo $?)
check "ficha de la tarea abre desde el árbol" "$([ "$DET_OPEN" = "0" ] && echo 1)"
check "ficha: MetaBox «CLASIFICACIÓN» con «Sin clasificar»" "$(ev "(()=>{const ds=[...document.querySelectorAll('[role=dialog]')];const d=ds[ds.length-1];return !!d&&d.textContent.toUpperCase().includes('CLASIFICACIÓN')&&d.textContent.includes('Sin clasificar')})()")"
check "ficha (tarea sin rellenar): «Definición del Trabajo» visible con «Sin definir»" "$(ev "(()=>{const d=document.querySelector('[data-testid=task-detail-definicion]');return !!d&&d.textContent.includes('Definición del Trabajo')&&d.textContent.includes('Sin definir')})()")"
check "ficha (tarea sin rellenar): «Etapa — Proceso de Formación» visible aunque vacía" "$(ev "(()=>{const e=document.querySelector('[data-testid=task-detail-etapas]');return !!e&&e.textContent.includes('Etapa')})()")"
$AB eval "document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))" >/dev/null 2>&1
sleep 0.8

echo "=== 6 · BUSCADOR REFORZADO: multi-palabra, sin acentos, resaltado, contador ==="
type_search() {
  $AB eval "(()=>{const inp=document.querySelector('[data-testid=library-search]');const s=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;s.call(inp,$1);inp.dispatchEvent(new Event('input',{bubbles:true}));return 'ok'})()" >/dev/null 2>&1
}
TITLE=$(export DATABASE_URL="$DBURL"; node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
p.task.findFirst({where:{title:{contains:'Rondo'}},orderBy:{createdAt:'asc'},select:{title:true}})
.then(r=>{console.log(r?r.title:'NONE');process.exit(0)}).catch(()=>console.log('NONE'))" 2>/dev/null)
if [ -n "$TITLE" ] && [ "$TITLE" != "NONE" ]; then ok "tarea legacy para el buscador (${TITLE:0:36}…)"; else bad "sin tarea legacy en BD"; fi
type_search "${TITLE@Q}"
sleep 1.2
check "contador de resultados visible (search-count)" "$(ev "!!document.querySelector('[data-testid=search-count]')")"
SEARCHHIT=$(ev "(()=>{const cards=[...document.querySelectorAll('[data-testid=tasks-tree] button[aria-label^=\"Abrir ficha de la tarea\"]')];return cards.some(c=>c.getAttribute('aria-label').includes(${TITLE@Q}))})()")
check "búsqueda auto-expande y localiza «${TITLE:0:30}…»" "$SEARCHHIT"
check "coincidencias resaltadas con <mark>" "$(ev "document.querySelectorAll('[data-testid=search-mark]').length > 0")"
# búsqueda por CLASIFICACIÓN: «rondos» encuentra por el tipo oficial (haystack)
type_search "'rondos presion'"
sleep 1.0
BYTIPO=$(ev "(()=>{const c=document.querySelector('[data-testid=search-count]');if(!c)return 'x';const t=c.textContent;return t.includes('Sin resultados')?'0':'n'})()")
check "el buscador ve la clasificación oficial (tipo en el heno)" "$([ "$BYTIPO" != "0" ] && [ "$BYTIPO" != "x" ] && echo 1)"
T1=$(python3 -c "import sys;t=sys.argv[1].split();print(next((w for w in t if len(w)>=4), t[0] if t else ''))" "$TITLE" 2>/dev/null)
O1=$(export DATABASE_URL="$DBURL"; node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
p.task.findFirst({where:{title:{contains:'Rondo'}},orderBy:{createdAt:'asc'},select:{objective:true}})
.then(r=>{const o=r?r.objective:'';const ws=o.split().map(w=>w.replace(/[.,;:()«»\"']/g,'')).filter(w=>w.length>=5);console.log(ws[0]||'conservacion');process.exit(0)}).catch(()=>console.log('conservacion'))" 2>/dev/null)
[ -n "$T1" ] && [ -n "$O1" ] && ok "tokens multi-campo extraídos (título: $T1 · objetivo: $O1)" || bad "sin tokens para multi-palabra"
type_search "'$T1 $O1'"
sleep 1.0
MWC=$(ev "(()=>{const c=document.querySelector('[data-testid=search-count]');if(!c)return 'x';const t=c.textContent;return t.includes('Sin resultados')?'0':parseInt(t,10)||'x'})()")
[ "$MWC" != "x" ] && [ "$MWC" != "0" ] 2>/dev/null && ok "multi-palabra Y: «$T1 $O1» encuentra $MWC" || bad "multi-palabra ($MWC)"
type_search "'$O1 $T1'"
sleep 1.0
MWC2=$(ev "(()=>{const c=document.querySelector('[data-testid=search-count]');if(!c)return 'x';const t=c.textContent;return t.includes('Sin resultados')?'0':parseInt(t,10)||'x'})()")
[ "$MWC2" = "$MWC" ] 2>/dev/null && ok "orden libre: «$O1 $T1» = $MWC2 (igual)" || bad "orden libre ($MWC vs $MWC2)"
type_search "'$T1 zzqxvv'"
sleep 1.0
check "token inexistente → «Sin resultados» + CTA limpiar" "$(ev "(()=>{const c=document.querySelector('[data-testid=search-count]');return c?c.textContent.includes('Sin resultados'):false})() && !!Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Limpiar búsqueda')")"
# sin acentos: palabra ACENTUADA del propio título/objetivo buscada SIN acentos
ACCW=$(export DATABASE_URL="$DBURL"; node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
p.task.findFirst({where:{title:{contains:'Rondo'}},orderBy:{createdAt:'asc'},select:{title:true,objective:true}})
.then(r=>{const txt=((r?r.title:'')+' '+(r&&r.objective?r.objective:''));const ws=txt.split().map(w=>w.replace(/[.,;:()«»\"'?¿]/g,'')).filter(w=>w.length>=5);const st=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'');console.log(ws.find(w=>st(w)!==w)||'');process.exit(0)}).catch(()=>console.log(''))" 2>/dev/null)
if [ -n "$ACCW" ]; then
  ACCS=$(python3 -c "import sys,unicodedata;print(''.join(c for c in unicodedata.normalize('NFD',sys.argv[1]) if not unicodedata.combining(c)))" "$ACCW")
  type_search "'$ACCS'"
  sleep 1.0
  NOACC=$(ev "(()=>{const c=document.querySelector('[data-testid=search-count]');if(!c)return 'x';const t=c.textContent;return t.includes('Sin resultados')?'0':parseInt(t,10)||'x'})()")
  [ "$NOACC" != "x" ] && [ "$NOACC" != "0" ] 2>/dev/null && ok "sin acentos: «$ACCS» encuentra $NOACC" || bad "búsqueda sin acentos ($NOACC)"
else
  type_search "'rondo'"
  sleep 1.0
  NOACC=$(ev "(()=>{const c=document.querySelector('[data-testid=search-count]');if(!c)return 'x';const t=c.textContent;return t.includes('Sin resultados')?'0':parseInt(t,10)||'x'})()")
  [ "$NOACC" != "x" ] && [ "$NOACC" != "0" ] 2>/dev/null && ok "búsqueda de reserva «rondo» encuentra $NOACC (sin palabra acentuada en BD)" || bad "búsqueda de reserva ($NOACC)"
fi
$AB eval "document.querySelector('[data-testid=search-clear]').click()" >/dev/null 2>&1
sleep 0.6
check "botón ✕ vacía la búsqueda (y quita el contador)" "$(ev "document.querySelector('[data-testid=library-search]').value === '' && !document.querySelector('[data-testid=search-count]')")"
FOC=$(ev "(()=>{document.activeElement&&document.activeElement.blur();document.dispatchEvent(new KeyboardEvent('keydown',{key:'/',bubbles:true}));return !!document.activeElement&&document.activeElement.getAttribute('data-testid')==='library-search'})()")
check "atajo «/» enfoca el buscador" "$FOC"
type_search "'$T1'"
sleep 0.6
$AB eval "document.querySelector('[data-testid=library-search]').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))" >/dev/null 2>&1
sleep 0.5
check "Esc vacía la búsqueda" "$(ev "document.querySelector('[data-testid=library-search]').value === '' && !document.querySelector('[data-testid=search-count]')")"

echo "=== 7 · creación desde el ÁRBOL → aterriza bajo su TIPO (Rondos) ==="
NT0=$(export DATABASE_URL="$DBURL"; node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
p.task.count().then(c=>{console.log(c);process.exit(0)})" 2>/dev/null)
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
if [ "$(ev "!!document.querySelector('input[type=email]')")" = "true" ]; then
  $AB find first "input[type=email]" fill "mister@cfmetodo.es" >/dev/null 2>&1
  $AB find first "input[type=password]" fill "metodo2025" >/dev/null 2>&1
  $AB find first "button[type=submit]" click >/dev/null 2>&1
  for i in $(seq 1 20); do [ "$(ev "!document.querySelector('input[type=email]')")" = "true" ] && break; sleep 1; done
  $AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
  $AB wait --load networkidle >/dev/null 2>&1
  sleep 2
fi
ev "(()=>{const t=document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS] button[aria-expanded]');if(t&&t.getAttribute('aria-expanded')!=='true')t.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.6
ev "(()=>{const b=document.querySelector('button[data-testid=tree-tipo-nueva-RONDOS]');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=editor-seccion-trabajo]')" 15
$AB eval "(()=>{const inp=document.querySelector('input[placeholder^=\"Título\"]');const s=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;s.call(inp,'Tarea $UNIQ Árbol');inp.dispatchEvent(new Event('input',{bubbles:true}));return 'ok'})()" >/dev/null 2>&1
$AB eval "(()=>{const ta=document.querySelector('[data-testid=editor-para-que-sirve]');const s=Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set;s.call(ta,'Prueba E2E del árbol $UNIQ: rondo 4v2 con comodines.');ta.dispatchEvent(new Event('input',{bubbles:true}));return 'ok'})()" >/dev/null 2>&1
$AB eval "(()=>{const sc=document.querySelector('[data-slot=sheet-content]');const b=sc&&Array.from(sc.querySelectorAll('button[aria-pressed]')).find(x=>x.textContent.includes('Fase Ofensiva'));if(b){b.click();return 'ok'}return 'nofase'})()" >/dev/null 2>&1
FAMON=$(ev "(()=>{const b=document.querySelector('[data-testid=editor-family-RONDOS]');return !!b&&b.getAttribute('aria-pressed')==='true'})()")
check "editor: TIPO «Rondos» YA marcado (preset desde el árbol)" "$FAMON"
$AB eval "(()=>{const ta=document.querySelector('[data-testid=editor-definicion-trabajo]');if(!ta)return 'nofield';const s=Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set;s.call(ta,'Definición E2E $UNIQ: rondo de conservación con triple orientación.');ta.dispatchEvent(new Event('input',{bubbles:true}));return 'ok'})()" >/dev/null 2>&1
DEFIN=$(ev "(()=>{const ta=document.querySelector('[data-testid=editor-definicion-trabajo]');return !!(ta&&ta.value.includes('Definición E2E'))})()")
check "editor: «Definición del Trabajo» rellenable" "$DEFIN"
ETA_CLICK=$(ev "(()=>{const chips=document.querySelectorAll('[data-testid=editor-etapas] button');const b=chips[0];if(!b||chips.length!==5)return 'no5';b.click();return 'clicked'})()")
sleep 0.4
ETA=$(ev "(()=>{const chips=document.querySelectorAll('[data-testid=editor-etapas] button');return chips.length===5&&chips[0].getAttribute('aria-pressed')==='true'&&'${ETA_CLICK}'==='clicked'})()")
check "editor: «Etapa» — 5 chips del proceso de formación, marquable" "$ETA"
POS=$(ev "(()=>{const def=document.querySelector('[data-testid=editor-definicion-trabajo]');const eta=document.querySelector('[data-testid=editor-etapas]');const inten=Array.from(document.querySelectorAll('button[aria-pressed]')).find(x=>x.textContent.includes('Media'));if(!def||!eta||!inten)return false;const r1=def.getBoundingClientRect(),r2=eta.getBoundingClientRect(),r3=inten.getBoundingClientRect();return r3.top<r1.top&&r1.top<r2.top})()")
check "editor: Definición y Etapa quedan al lado de Intensidad (mismo bloque de ingeniería)" "$POS"
$AB eval "(()=>{const sc=document.querySelector('[data-slot=sheet-content]');const b=sc&&Array.from(sc.querySelectorAll('button')).find(x=>x.textContent.trim()==='Crear tarea');if(b){b.click();return 'ok'}return 'no'})()" >/dev/null 2>&1
waitfor "!document.querySelector('[data-testid=editor-seccion-trabajo]')" 15
sleep 1.5
NT1=$(export DATABASE_URL="$DBURL"; node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
p.task.count().then(c=>{console.log(c);process.exit(0)})" 2>/dev/null)
check "fila Task creada en BD ($NT0 → $NT1)" "$([ -n "$NT0" ] && [ -n "$NT1" ] && [ "$NT1" = "$((NT0+1))" ] && echo 1)"
FAMNEW=$(export DATABASE_URL="$DBURL"; node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
p.task.findFirst({where:{title:{contains:'$UNIQ'}},orderBy:{createdAt:'desc'},select:{family:true}})
.then(r=>{console.log(r?r.family:'none');process.exit(0)})" 2>/dev/null)
check "la tarea nace con family=RONDOS en BD ($FAMNEW)" "$([ "$FAMNEW" = "RONDOS" ] && echo 1)"
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=tasks-tree]')" 20
sleep 1
$AB eval "document.querySelector('[data-testid=tree-expand-all]').click()" >/dev/null 2>&1
sleep 0.8
UNDER_RONDOS=$(ev "(()=>{const t=document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS]');return t?t.textContent.includes('Tarea $UNIQ Árbol'):'notipo'})()")
check "la tarea nueva cuelga del TIPO Rondos (data-tipo=RONDOS)" "$UNDER_RONDOS"
ROOTCNT2=$(ev "((document.querySelector('[data-testid=tree-root-sub]')||{textContent:''}).textContent.match(/(\\d+) tareas? en el catálogo/)||[])[1]" | tr -d '[:space:]')
[ -n "$ROOTCNT" ] && [ -n "$ROOTCNT2" ] && [ "$ROOTCNT2" = "$((ROOTCNT+1))" ] 2>/dev/null && ok "contador de la raíz sube a $ROOTCNT2" || bad "contador raíz tras crear ($ROOTCNT2, antes $ROOTCNT)"
$AB eval "(()=>{const t=document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS]');const b=t&&[...t.querySelectorAll('button')].find(x=>x.textContent.includes('Tarea $UNIQ Árbol'));if(b){b.click();return 'ok'}return 'no'})()" >/dev/null 2>&1
sleep 0.8
FICHA=$(ev "(()=>{const d=document.querySelector('[data-testid=task-detail-definicion]');const e=document.querySelector('[data-testid=task-detail-etapas]');return !!(d&&e&&d.textContent.includes('Definición E2E $UNIQ')&&e.textContent.includes('Fase de Iniciación'))})()")
check "ficha: «Definición del Trabajo» + «Etapa» visibles en el detalle" "$FICHA"
CLAS=$(ev "(()=>{const ds=[...document.querySelectorAll('[role=dialog]')];const d=ds[ds.length-1];return !!d&&d.textContent.includes('Rondos')})()")
check "ficha: la clasificación muestra el TIPO «Rondos»" "$CLAS"
$AB eval "document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))" >/dev/null 2>&1
sleep 0.5

echo "=== 8 · Suite (Análisis Cualitativo) intacta ==="
$AB open "$BASE/dashboard/analisis-cualitativo" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=suite-root]')" 25
check "suite-root monta" "$(ev "!!document.querySelector('[data-testid=suite-root]')")"
NTABS=$(ev "['directo','plantilla','abp'].filter(t=>!!document.querySelector('[data-testid=suite-tab-'+t+']')).length")
check "pestañas de la nav maestra intactas (directo/plantilla/abp)" "$([ "$NTABS" = "3" ] && echo 1)"
check "el acceso a ESTADÍSTICAS sigue en la nav (enlace, no pestaña)" "$(ev "Array.from(document.querySelectorAll('a')).some(a=>a.getAttribute('href')==='/dashboard/estadisticas')")"

echo "=== 9 · capturas (móvil + desktop, árbol nuevo) ==="
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=tasks-tree]')" 20
sleep 1
ev "(()=>{const t=document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS] button[aria-expanded]');if(t&&t.getAttribute('aria-expanded')!=='true')t.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.5
$AB screenshot /tmp/tree-mobile.png >/dev/null 2>&1 && ok "captura móvil (árbol + Fase Defensiva + Rondos abierto)"
$AB set viewport 1440 900 >/dev/null 2>&1
sleep 1
$AB eval "document.querySelector('[data-testid=tree-expand-all]').click()" >/dev/null 2>&1
sleep 0.8
$AB screenshot /tmp/tree-desktop.png >/dev/null 2>&1 && ok "captura desktop (árbol expandido con sub-tareas)"
python3 - <<'EOF'
from PIL import Image
bad = []
for p in ["/tmp/tree-mobile.png", "/tmp/tree-desktop.png"]:
    try:
        im = Image.open(p).convert("L")
        px = list(im.getdata())
        ratio = sum(1 for v in px if v < 245) / len(px)
        if ratio < 0.02:
            bad.append(p)
        else:
            print(f"  · {p}: no-blanco {ratio:.1%}")
    except Exception:
        bad.append(p)
if bad:
    print("FALLO capturas: " + ", ".join(bad))
    raise SystemExit(1)
EOF
[ $? = 0 ] && ok "las 2 capturas tienen contenido" || bad "captura en blanco"

echo "=== 10 · auto-limpieza (BD como estaba) ==="
export DATABASE_URL="$DBURL"; node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
(async()=>{
  const del=await p.task.deleteMany({where:{title:{contains:'$UNIQ'}}});
  console.log('tareas de prueba eliminadas:', del.count);
  await p.\$disconnect();
})()" 2>&1 | tail -1
NT2=$(export DATABASE_URL="$DBURL"; node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
p.task.count().then(c=>{console.log(c);process.exit(0)})" 2>/dev/null)
check "catálogo restaurado ($NT2 tareas)" "$([ "$NT2" = "$NT0" ] && echo 1)"

$AB close >/dev/null 2>&1 || true
echo ""
echo "=============================="
echo "RESULTADO: PASS=$PASS FAIL=$FAIL  ($BASE)"
[ "$FAIL" = "0" ] && exit 0 || exit 1
