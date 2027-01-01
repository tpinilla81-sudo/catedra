#!/bin/bash
# E2E UI LOCAL — LAS TAREAS DE LA SEMANA, DENTRO DE PARTIDOS (?tab=tareas · T2)
# ---------------------------------------------------------------------------
# El míster (vídeo 30-12-2026, T2): «Desde el partido, ir a las TAREAS de su
# microciclo» — «las cuatro tareas del lunes… al viernes para el partido que
# hemos jugado».
#   · QUINTO BOTÓN «Tareas» en cada tarjeta (AZUL, mismo estilo ficha actual)
#     → ?tab=tareas&g=<partido>
#   · PESTAÑA «Tareas» con la MISMA anatomía de las demás vistas: cabecera
#     crema, barra «Vistas de Partidos» (6 entradas), picker de partido
#   · EL MICROCICLO de la semana de Madrid del partido (mondayOf +
#     teamId_weekStart): sesiones ordenadas por fecha con su label MD-,
#     tareas EN SU ORDEN con familia (TASK_TIPOS), duración y rationale
#   · SOLO LECTURA (flujo manual del spec: el Taller crea y edita)
#   · vacíos honestos: sin partido · partido sin microciclo (→ Planificación)
#   · regreso: los CINCO botones por tarjeta y la página de partidos intacta
#   · sin rastro del importador PDF de tareas (utilidades borradas)
# Siembra y limpieza EFÍMERAS vía scripts/verify-tareas-seed.mjs (PostgreSQL).
set -uo pipefail
cd /home/z/ct-wt

BASE="${1:-http://localhost:3100}"
RIVAL="EQUIPO-BATERIA-TAREAS"
RIVAL2="EQUIPO-BATERIA-TAREAS-SIN-MICRO"
T1="Rondo de calentamiento — BATERIA-TAREAS"
T2="Salida de balon 3 zonas — BATERIA-TAREAS"
T3="Finalizacion 2v1 — BATERIA-TAREAS"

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

# ---------- siembra efímera (equipo del míster de la demo) ----------
IDS=$(node scripts/verify-tareas-seed.mjs seed 2>/dev/null)
G1=$(echo "$IDS" | cut -d' ' -f1)
G2=$(echo "$IDS" | cut -d' ' -f2)
check "siembra lista (partidos de batería creados: $G1 $G2)" "$([ -n "$G1" ] && [ -n "$G2" ] && [ "$G1" != "$G2" ] && echo 1)"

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

echo "=== 2 · el QUINTO BOTÓN «Tareas» en la tarjeta de la batería ==="
$AB open "$BASE/dashboard/matches" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=btn-tareas-partido]')" 25
sleep 1
check "botón «Tareas» presente en la página de partidos" "$(ev "!!document.querySelector('[data-testid=btn-tareas-partido]')")"
check "los CINCO testids conviven por tarjeta (pizarra/previo/partido/estadísticas/tareas)" "$(ev "['btn-pizarra-partido','btn-analisis-previo-partido','btn-analisis-partido','btn-estadisticas-partido','btn-tareas-partido'].every(x=>!!document.querySelector('[data-testid='+x+']'))")"
check "el botón azul abre la semana de ESE partido (?tab=tareas&g=)" "$(ev "(()=>{const b=document.querySelector('[data-testid=btn-tareas-partido]');return !!b&&b.getAttribute('href').includes('tab=tareas&g=')})()")"
check "mismo estilo ficha (btn-ficha) y azul de acceso" "$(ev "(()=>{const b=document.querySelector('[data-testid=btn-tareas-partido]');return !!b&&b.className.includes('btn-ficha')&&b.className.includes('bg-blue-600')})()")"
check "título del botón: la semana de ese partido" "$(ev "(()=>{const b=document.querySelector('[data-testid=btn-tareas-partido]');return !!b&&(b.getAttribute('title')||'').includes('Tareas de la semana de este partido')})()")"

echo "=== 3 · clic en el botón de LA BATERÍA → aterriza en SU semana ==="
CLICK=$($AB eval "(()=>{const b=Array.from(document.querySelectorAll('[data-testid=btn-tareas-partido]')).find(x=>(x.getAttribute('aria-label')||'').includes('$RIVAL'));if(!b)return 'no';b.click();return 'ok'})()" 2>/dev/null | tr -d '"')
check "clic en el botón «Tareas» del partido $RIVAL" "$([ "$CLICK" = "ok" ] && echo 1)"
waitfor "document.querySelector('[data-testid=tareas-dentro-partidos]')" 20
sleep 1.5
check "la vista Tareas monta (tareas-dentro-partidos)" "$(ev "!!document.querySelector('[data-testid=tareas-dentro-partidos]')")"
check "URL en ?tab=tareas&g=<partido>" "$(ev "location.search.includes('tab=tareas')&&location.search.includes('g=')")"
check "cabecera con el partido: «Tareas de la semana · vs $RIVAL»" "$(ev "(()=>{const h=document.querySelector('h1');return !!h&&h.textContent.includes('Tareas de la semana')&&h.textContent.includes('$RIVAL')})()")"
check "pill de la semana con el microciclo ACEPTADO" "$(ev "(()=>{const p=document.querySelector('[data-testid=tareas-semana-pill]');return !!p&&p.textContent.includes('Microciclo aceptado')})()")"
check "pill con rango lunes–domingo (guion en medio)" "$(ev "(()=>{const p=document.querySelector('[data-testid=tareas-semana-pill]');return !!p&&p.textContent.includes('–')})()")"

echo "=== 4 · la barra «Vistas de Partidos» con las 6 entradas y Tareas activa ==="
check "seis enlaces en la barra y «Tareas» con aria-current=page" "$(ev "(()=>{const nav=document.querySelector('nav[aria-label=\"Vistas de Partidos\"]');if(!nav)return false;const links=Array.from(nav.querySelectorAll('a'));const hrefs=links.map(l=>l.getAttribute('href'));return links.length===6&&hrefs.includes('/dashboard/matches')&&hrefs.includes('/dashboard/matches?tab=analisis&modo=previo')&&hrefs.includes('/dashboard/matches?tab=analisis&modo=partido')&&hrefs.includes('/dashboard/matches?tab=estadisticas')&&hrefs.includes('/dashboard/matches?tab=pizarra')&&hrefs.includes('/dashboard/matches?tab=tareas')&&links.find(l=>l.getAttribute('href')==='/dashboard/matches?tab=tareas').getAttribute('aria-current')==='page'})()")"

echo "=== 5 · el picker de partido (chips, el de la batería marcado) ==="
check "picker presente con ≥2 chips" "$(ev "document.querySelectorAll('[data-testid=tareas-partido-picker] a').length >= 2")"
check "el chip de $RIVAL sale marcado (aria-current, texto exacto del chip)" "$(ev "(()=>{const c=Array.from(document.querySelectorAll('[data-testid=tareas-partido-picker] a')).find(x=>x.textContent.trim()==='vs $RIVAL');return !!c&&c.getAttribute('aria-current')==='true'})()")"
check "el chip del otro partido NO sale marcado (aria-current ausente)" "$(ev "(()=>{const c=Array.from(document.querySelectorAll('[data-testid=tareas-partido-picker] a')).find(x=>x.textContent.trim()!=='vs $RIVAL'&&x.textContent.trim().includes('$RIVAL'));return !!c&&c.getAttribute('aria-current')!=='true'})()")"

echo "=== 6 · LAS SESIONES DE LA SEMANA (lunes → viernes, labels MD-) ==="
check "3 tarjetas de sesión (MD-5 · MD-3 · MD-1)" "$(ev "document.querySelectorAll('[data-testid=tareas-sesion]').length === 3")"
check "labels del calendario semanal: MD-5, MD-3 y MD-1" "$(ev "(()=>{const t=document.body.textContent||'';return t.includes('MD-5')&&t.includes('MD-3')&&t.includes('MD-1')})()")"
check "días de la semana: lunes, miércoles y viernes" "$(ev "(()=>{const t=(document.body.textContent||'').toLowerCase();return t.includes('lun')&&t.includes('mié')&&t.includes('vie')})()")"
check "la PRIMERA sesión es la del LUNES (MD-5, orden por fecha)" "$(ev "(()=>{const s=document.querySelector('[data-testid=tareas-sesion]');return !!s&&s.textContent.includes('MD-5')})()")"
check "objetivos de sesión visibles («Activar y tocar»)" "$(ev "(document.body.textContent||'').includes('Activar y tocar')")"

echo "=== 7 · LAS TAREAS de cada sesión, en su orden y con su ficha ==="
check "6 tareas prescritas en la semana (2 por sesión)" "$(ev "document.querySelectorAll('[data-testid=tareas-sesion] li').length === 6")"
check "título de la tarea 1 visible" "$(ev "(document.body.textContent||'').includes('$T1')")"
check "título de la tarea 2 visible" "$(ev "(document.body.textContent||'').includes('$T2')")"
check "título de la tarea 3 visible" "$(ev "(document.body.textContent||'').includes('$T3')")"
check "familia etiquetada con la taxonomía oficial (RONDOS)" "$(ev "(document.body.textContent||'').includes('RONDOS')")"
check "familia etiquetada (FASE OFENSIVA)" "$(ev "(document.body.textContent||'').includes('FASE OFENSIVA')")"
check "duración real prescrita (12 minutos)" "$(ev "(document.body.textContent||'').includes('12′')")"
check "rationale del motor visible («ritmo de pase»)" "$(ev "(document.body.textContent||'').includes('ritmo de pase')")"
check "orden numerado dentro de la sesión (1 y 2 en la del lunes)" "$(ev "(()=>{const s=document.querySelector('[data-testid=tareas-sesion]');if(!s)return false;const os=Array.from(s.querySelectorAll('li span')).map(x=>x.textContent.trim());return os[0]==='1'&&os.includes('2')})()")"
check "recordatorio del flujo MANUAL (el Taller crea y edita)" "$(ev "(document.body.textContent||'').includes('/dashboard/tareas')")"

echo "=== 8 · partido SIN microciclo en su semana → vacío honesto + Planificación ==="
$AB open "$BASE/dashboard/matches?tab=tareas&g=$G2" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=tareas-vacio]')" 20
sleep 1
check "vacío honesto cuando la semana no tiene microciclo" "$(ev "!!document.querySelector('[data-testid=tareas-vacio]')")"
check "mensaje: sin microciclo en su semana" "$(ev "(document.body.textContent||'').includes('no tiene microciclo en su semana')")"
check "acceso a Planificación desde el vacío" "$(ev "(()=>{const a=Array.from(document.querySelectorAll('[data-testid=tareas-vacio] a'));return a.some(x=>x.getAttribute('href')==='/dashboard/calendario')})()")"

echo "=== 9 · sin partido elegido → invitación a elegir ==="
$AB open "$BASE/dashboard/matches?tab=tareas" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=tareas-vacio]')" 20
sleep 1
check "sin ?g=: invitación a elegir partido" "$(ev "(document.body.textContent||'').includes('Elige el partido arriba')")"
check "la barra sigue con Tareas activa sin ?g=" "$(ev "(()=>{const l=Array.from(document.querySelectorAll('nav[aria-label=\"Vistas de Partidos\"] a')).find(x=>x.getAttribute('href')==='/dashboard/matches?tab=tareas');return !!l&&l.getAttribute('aria-current')==='page'})()")"

echo "=== 10 · REGRESIÓN: la página de Partidos queda EXACTA (sin tocar nada más) ==="
$AB open "$BASE/dashboard/matches" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=btn-pizarra-partido]')" 20
sleep 1
check "la vista partidos conserva su cabecera y tarjetas" "$(ev "!!document.querySelector('[data-testid=btn-pizarra-partido]')")"
check "el resto de botones sigue igual (4 testids de siempre)" "$(ev "['btn-pizarra-partido','btn-analisis-previo-partido','btn-analisis-partido','btn-estadisticas-partido'].every(x=>!!document.querySelector('[data-testid='+x+']'))")"
check "el menú lateral intacto (4 entradas, sin Pizarra/Estadísticas/Análisis)" "$(ev "(()=>{const nav=document.querySelector('nav[aria-label=\"Navegación principal\"]');if(!nav)return false;const t=nav.textContent||'';return t.includes('Partidos')&&t.includes('Plantilla')&&t.includes('Planificación')&&t.includes('Tareas')&&!t.includes('Pizarra Táctica')&&!t.includes('Estadísticas')&&!t.includes('Análisis')})()")"
$AB open "$BASE/dashboard/matches?tab=pizarra" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=pizarra-dentro-partidos]')" 20
sleep 1
check "la pestaña Pizarra sigue montando (barra con 6 enlaces)" "$(ev "(()=>{const nav=document.querySelector('nav[aria-label=\"Vistas de Partidos\"]');return !!document.querySelector('[data-testid=pizarra-dentro-partidos]')&&nav&&nav.querySelectorAll('a').length===6})()")"

echo "=== 11 · capturas (móvil + desktop) ==="
$AB open "$BASE/dashboard/matches?tab=tareas&g=$G1" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=tareas-sesion]')" 20
sleep 1
$AB screenshot /tmp/tareas-movil.png >/dev/null 2>&1 && ok "captura móvil (semana con tareas)"
$AB set viewport 1440 900 >/dev/null 2>&1
sleep 1
$AB screenshot /tmp/tareas-desktop.png >/dev/null 2>&1 && ok "captura desktop"
python3 - <<'EOF'
from PIL import Image
bad = []
for p in ["/tmp/tareas-movil.png", "/tmp/tareas-desktop.png"]:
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

echo "=== 12 · SIN RASTRO DEL IMPORTADOR PDF (spec FNF, Ciclo 3) ==="
PDFRASTRO=$(rg -l "task-pdf-import|task-pdf-fill" src 2>/dev/null | wc -l)
check "cero ficheros de importación PDF de tareas en src" "$([ "$PDFRASTRO" = "0" ] && echo 1)"
check "el botón «Generar desde PDF» no existe en la app" "$(ev "(document.body.textContent||'').indexOf('Generar desde PDF')===-1")"

echo "=== 13 · limpieza (BD como estaba) ==="
CLEAN=$(node scripts/verify-tareas-seed.mjs clean 2>/dev/null)
ok "limpieza: $CLEAN (cascada de sesiones y prescripciones)"
check "cero partidos de batería restantes" "$([ "$(node scripts/verify-tareas-seed.mjs count 2>/dev/null)" = "0" ] && echo 1)"

$AB close >/dev/null 2>&1 || true
echo ""
echo "=============================="
echo "RESULTADO: PASS=$PASS FAIL=$FAIL  ($BASE)"
[ "$FAIL" = "0" ] && echo "TAREAS DENTRO DE PARTIDOS VERDE ✓" || echo "TAREAS DENTRO DE PARTIDOS CON FALLOS"
exit "$FAIL"
