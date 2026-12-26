#!/usr/bin/env bash
# ============================================================================
# E2E — LA PIZARRA TÁCTICA, DENTRO DE PARTIDOS (míster 23-12-2026)
# «meter pizarra tactica dentro de partidos, un boton en cada partido junto a
# analisis/estdistica y que sea igual. quitala del indice»
# + «renombrar en el indice calndario»
# Ejecutar: bash scripts/e2e-pizarra-partidos.sh http://localhost:3000
# ============================================================================
set -u
BASE="${1:-http://localhost:3000}"
PASS=0; FAIL=0
ok()   { PASS=$((PASS+1)); echo "  ✓ $1"; }
bad()  { FAIL=$((FAIL+1)); echo "  ✗ FALLO: $1"; }
check(){ if [ "$2" = "1" ] || [ "$2" = "true" ]; then ok "$1"; else bad "$1"; fi }

AB="agent-browser"
$AB close >/dev/null 2>&1 || true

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

waitfor() {
  for i in $(seq 1 "${2:-15}"); do
    [ "$(ev "!!($1)")" = "true" ] && return 0
    sleep 1
  done
  return 1
}

echo "=== 1 · login del míster (desktop) ==="
$AB set viewport 1280 800 >/dev/null 2>&1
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
check "login completado" "$L"

echo "=== 2 · el ÍNDICE: 4 entradas, «Calendario» renombrado a «Planificación» (antes «Entreno»), «Pizarra Táctica» fuera ==="
$AB open "$BASE/dashboard/matches" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 1.5
NAVTXT=$(ev "document.querySelector('nav[aria-label=\"Navegación principal\"]')?.textContent||''")
echo "  · índice: $NAVTXT"
check "índice sin «Calendario» ni «Pizarra Táctica»" "$(ev "(()=>{const t=document.querySelector('nav[aria-label=\"Navegación principal\"]')?.textContent||'';return !t.includes('Calendario')&&!t.includes('Pizarra Táctica')&&!t.includes('Análisis')&&!t.includes('Estadísticas')})()")"
check "índice con Plantilla · Planificación · Tareas · Partidos" "$(ev "(()=>{const t=document.querySelector('nav[aria-label=\"Navegación principal\"]')?.textContent||'';return t.includes('Plantilla')&&t.includes('Planificación')&&t.includes('Tareas')&&t.includes('Partidos')&&!t.includes('Hoy')&&!t.includes('Entreno')})()")"
check "la entrada «Planificación» apunta a /dashboard/calendario (el planificador semanal; míster 27-12-2026: «cambiar entreno por planificacion en el indice izquierdo»)" "$(ev "(()=>{const a=Array.from(document.querySelectorAll('nav[aria-label=\"Navegación principal\"] a')).find(l=>l.textContent.trim()==='Planificación');return !!a&&a.getAttribute('href')==='/dashboard/calendario'})()")"

echo "=== 3 · cada tarjeta con sus 4 botones: pizarra AZUL, previo/partido/estadísticas ROJO/VERDE ==="
HREF=$(ev "(()=>{const b=document.querySelector('a[data-testid=btn-pizarra-partido]');return b?b.getAttribute('href'):''})()")
check "existe el botón «Pizarra» (btn-pizarra-partido)" "$([ -n "$HREF" ] && echo 1)"
echo "  · href: $HREF"
check "el botón cae en ?tab=pizarra&g=<partido>" "$(echo "$HREF" | grep -q 'tab=pizarra&g=' && echo 1)"
check "el botón «Pizarra» está en AZUL (bg-blue-600, «la pizarra tactica estara en azul»)" "$(ev "(()=>{const bs=Array.from(document.querySelectorAll('a[data-testid=btn-pizarra-partido]'));return bs.length>=1&&bs.every(b=>b.className.includes('bg-blue-600'))})()")"
PREVIO=$(ev "!!document.querySelector('a[data-testid=btn-analisis-previo-partido]')")
ANALISIS=$(ev "!!document.querySelector('a[data-testid=btn-analisis-partido]')")
ESTADIST=$(ev "!!document.querySelector('a[data-testid=btn-estadisticas-partido]')")
check "los CUATRO botones conviven en cada tarjeta (Pizarra + Análisis previo + Análisis partido + Estadísticas)" "$([ "$PREVIO" = "true" ] && [ "$ANALISIS" = "true" ] && [ "$ESTADIST" = "true" ] && [ -n "$HREF" ] && echo 1)"
check "«Análisis previo» abre el tablón en MODO PREVIO (?modo=previo)" "$(ev "(()=>{const b=document.querySelector('a[data-testid=btn-analisis-previo-partido]');return !!b&&b.getAttribute('href').includes('modo=previo')})()")"
check "«Análisis partido» abre el tablón en MODO PARTIDO (?modo=partido)" "$(ev "(()=>{const b=document.querySelector('a[data-testid=btn-analisis-partido]');return !!b&&b.getAttribute('href').includes('modo=partido')})()")"
check "previo/partido/estadísticas pintan su estado: ROJO sin trabajar / VERDE sí (a la par)" "$(ev "(()=>{const gs=Array.from(document.querySelectorAll('a[data-testid=btn-analisis-previo-partido],a[data-testid=btn-analisis-partido],a[data-testid=btn-estadisticas-partido]'));const estado=b=>b.className.includes('bg-red-600')||b.className.includes('bg-brand-600');return gs.length>=3&&gs.every(estado)&&(gs.some(b=>b.className.includes('bg-brand-600'))||gs.some(b=>b.className.includes('bg-red-600')))})()")"
check "el cuarteto sale en VARIAS tarjetas (pendiente/destacado/próximos/analizados)" "$(ev "(()=>{return Array.from(document.querySelectorAll('a[data-testid=btn-pizarra-partido]')).length>=2})()")"

echo "=== 4 · al pinchar: LA MISMA pizarra táctica, aquí dentro ==="
$AB open "$BASE$HREF" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=pizarra-dentro-partidos]')" 20
sleep 1.5
check "la pizarra embebida monta (pizarra-dentro-partidos)" "$(ev "!!document.querySelector('[data-testid=pizarra-dentro-partidos]')")"
check "cabecera «Pizarra Táctica» dentro de Partidos" "$(ev "(()=>{const t=document.body.textContent||'';return t.includes('Pizarra Táctica')&&t.includes('Herramienta activa')})()")"
check "la barra de vistas con «Pizarra» activa (aria-current=page)" "$(ev "(()=>{const l=Array.from(document.querySelectorAll('nav[aria-label=\"Vistas de Partidos\"] a')).find(x=>x.getAttribute('href')==='/dashboard/matches?tab=pizarra');return !!l&&l.getAttribute('aria-current')==='page'})()")"
check "EL TABLERO físico real: marco + tapiz + imanes del componente" "$(ev "(()=>{const w=document.querySelector('[data-testid=pizarra-dentro-partidos]');return !!w&&!!w.querySelector('canvas')&&!!w.querySelector('button[title=\"Guardar pizarra — elige el partido; el nombre sale de la app de partidos\"]')&&!!w.querySelector('button[title=\"Abrir una pizarra guardada para seguir editándola\"]')})()")"
check "la herramienta completa: mano/rotuladores/borrador/regla/fichas/toda pantalla" "$(ev "(()=>{const w=document.querySelector('[data-testid=pizarra-dentro-partidos]');return !!w&&!!w.querySelector('button[title^=\"Mano\"]')&&!!w.querySelector('button[title^=\"Rotulador\"]')&&!!w.querySelector('button[title^=\"Borrador\"]')&&!!w.querySelector('button[title^=\"Flecha continua\"]')&&!!w.querySelector('button[title^=\"Fichas\"]')&&!!w.querySelector('button[title^=\"Pizarra a toda pantalla\"]')})()")"

echo "=== 5 · guardar: SU partido encabeza y sale marcado («Tu partido») ==="
$AB eval "(()=>{const b=document.querySelector('[data-testid=pizarra-dentro-partidos] button[title^=\"Guardar pizarra\"]');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 2.5
PANEL=$(ev "(()=>{const w=document.querySelector('[data-testid=pizarra-dentro-partidos]');return w&&w.textContent.includes('Guardar nueva')?'si':'no'})()")
check "la tarjeta de guardar se abre" "$([ "$PANEL" = "si" ] && echo 1)"
PRIMERO=$(ev "(()=>{const w=document.querySelector('[data-testid=pizarra-dentro-partidos]');if(!w)return '';const cards=Array.from(w.querySelectorAll('div')).filter(d=>d.className.includes('rounded-xl')&&d.textContent.includes('Guardar nueva'));return cards.length&&cards[0].textContent.includes('Tu partido')?'ok':'no'})()")
check "la PRIMERA tarjeta de guardar es SU partido (el del botón azul, con «Tu partido»)" "$([ "$PRIMERO" = "ok" ] && echo 1)"
check "marcaje visual (anillo brand) en el partido de la tarjeta" "$(ev "(()=>{const w=document.querySelector('[data-testid=pizarra-dentro-partidos]');if(!w)return false;const c=Array.from(w.querySelectorAll('div')).find(d=>d.className.includes('ring-2')&&d.className.includes('ring-brand-600'));return !!c&&c.textContent.includes('Tu partido')})()")"
GUARDAR=$(ev "(()=>{const w=document.querySelector('[data-testid=pizarra-dentro-partidos]');if(!w)return 'no';const c=Array.from(w.querySelectorAll('div')).find(d=>d.className.includes('ring-2')&&d.className.includes('ring-brand-600'));const b=c&&Array.from(c.querySelectorAll('button')).find(b=>b.textContent.includes('Guardar nueva'));if(!b)return 'no';b.click();return 'ok'})()")
check "«Guardar nueva» sobre SU partido dispara el guardado" "$([ "$GUARDAR" = "ok" ] && echo 1)"
sleep 3
# Recarga completa: la pizarra guardada vive en el servidor (prop RSC), así
# que la prueba definitiva es volver a abrir la herramienta y ver SU chip.
$AB open "$BASE$HREF" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=pizarra-dentro-partidos]')" 20
sleep 2
$AB eval "(()=>{const b=document.querySelector('[data-testid=pizarra-dentro-partidos] button[title^=\"Guardar pizarra\"]');b&&b.click();return 'ok'})()" >/dev/null 2>&1
for i in $(seq 1 10); do
  EST=$(ev "(()=>{const w=document.querySelector('[data-testid=pizarra-dentro-partidos]');if(!w)return 'x';if(!w.textContent.includes('Guardar nueva')){const b=w.querySelector('button[title^=\"Guardar pizarra\"]');b&&b.click();return 'reabriendo'}return w.textContent.includes('Reemplazar «')?'si':'no'})()")
  [ "$EST" = "si" ] && break
  sleep 1
done
CHIP=$(ev "(()=>{const w=document.querySelector('[data-testid=pizarra-dentro-partidos]');return w&&w.textContent.includes('Reemplazar «')?'si':'no'})()")
check "la pizarra QUEDA guardada para SU partido (chip «Reemplazar ·» tras recargar)" "$([ "$CHIP" = "si" ] && echo 1)"

echo "=== 6 · abrir: la pizarra guardada de ese partido, con su marcaje ==="
$AB eval "(()=>{const w=document.querySelector('[data-testid=pizarra-dentro-partidos]');const x=w?Array.from(w.querySelectorAll('button')).find(b=>b.getAttribute('title')==='Cerrar'):null;x&&x.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.5
$AB eval "(()=>{const b=document.querySelector('[data-testid=pizarra-dentro-partidos] button[title^=\"Abrir una pizarra guardada\"]');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 1
ABRE=$(ev "(()=>{const w=document.querySelector('[data-testid=pizarra-dentro-partidos]');if(!w)return '';const bs=Array.from(w.querySelectorAll('button')).filter(b=>b.textContent.includes('Guardada ·'));return bs.length?'ok':'nada'})()")
check "la pizarra guardada de SU partido está (chip «Guardada ·»)" "$([ "$ABRE" = "ok" ] && echo 1)"
check "en el panel de abrir, SU partido sale marcado con el anillo" "$(ev "(()=>{const w=document.querySelector('[data-testid=pizarra-dentro-partidos]');if(!w)return false;const c=Array.from(w.querySelectorAll('button')).find(d=>d.className.includes('ring-2')&&d.className.includes('ring-brand-600'));return !!c&&c.textContent.includes('Guardada ·')})()")"
$AB eval "(()=>{const w=document.querySelector('[data-testid=pizarra-dentro-partidos]');const x=w?Array.from(w.querySelectorAll('button')).find(b=>b.getAttribute('title')==='Cerrar'):null;x&&x.click();return 'ok'})()" >/dev/null 2>&1

echo "=== 7 · la ruta externa /dashboard/pizarra queda EXACTA (sin marca de partido) ==="
$AB open "$BASE/dashboard/pizarra" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 1.5
check "la pizarra externa sigue montando el mismo tablero" "$(ev "(()=>{return !!document.querySelector('canvas')&&!!document.querySelector('button[title^=\"Guardar pizarra\"]')})()")"
check "SIN «Tu partido» fuera (partidoInicial por defecto null)" "$(ev "(()=>{return !(document.body.textContent||'').includes('Tu partido')})()")"

echo "=== 8 · capturas ==="
$AB open "$BASE$HREF" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=pizarra-dentro-partidos]')" 20
sleep 2
$AB set viewport 414 896 >/dev/null 2>&1
sleep 1.5
$AB screenshot /tmp/pizarra-partidos-movil.png >/dev/null 2>&1
$AB set viewport 1280 800 >/dev/null 2>&1
sleep 1.5
$AB screenshot /tmp/pizarra-partidos-desktop.png >/dev/null 2>&1
for F in /tmp/pizarra-partidos-movil.png /tmp/pizarra-partidos-desktop.png; do
  if [ -s "$F" ]; then
    NB=$(python3 -c "
from PIL import Image
im = Image.open('$F').convert('L')
px = list(im.getdata())
print(round(100*sum(1 for p in px if p < 245)/len(px),1))" 2>/dev/null)
    echo "  · $F: no-blanco ${NB:-?}%"
    check "captura con contenido ($F)" "$(python3 -c "print(1 if float('${NB:-0}')>10 else 0)" 2>/dev/null)"
  else
    bad "captura no generada ($F)"
  fi
done
$AB close >/dev/null 2>&1 || true

echo ""
echo "───────────────────────────────────"
echo "RESULTADO: PASS=$PASS FAIL=$FAIL ($BASE)"
if [ "$FAIL" -gt 0 ]; then exit 1; fi
