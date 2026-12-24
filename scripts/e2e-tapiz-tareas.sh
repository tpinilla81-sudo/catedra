#!/usr/bin/env bash
# ============================================================================
# E2E — EL TAPIZ DE LAS TAREAS, COMO LA PIZARRA TÁCTICA (míster 24-12-2026)
# estilo 3D + física sin solapes + fichas que se quitan/ponen + la animación
# se GRABA moviendo y se RECREA. Browser real con login del míster.
# Ejecutar: bash scripts/e2e-tapiz-tareas.sh http://localhost:3000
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
  $AB eval "$1" 2>/dev/null | python3 -c '
import sys, json
try:
  v = json.loads(sys.stdin.read().strip())
  if isinstance(v, bool): print("true" if v else "false")
  else: print(v)
except Exception: print("")'
}

# get box --json → "x y width height"
bbox() {
  $AB --json get box "$1" 2>/dev/null | python3 -c '
import sys, json
try:
  d = json.loads(sys.stdin.read())["data"]
  print(int(d["x"]), int(d["y"]), int(d["width"]), int(d["height"]))
except Exception:
  print("")'
}

echo "=== 1 · login del míster y editor de tarea abierto ==="
$AB set viewport 1280 800 >/dev/null 2>&1
$AB open "$BASE" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 1
if [ "$(ev "!!document.querySelector('input[type=email]')")" = "true" ]; then
  $AB find first "input[type=email]" fill "mister@cfmetodo.es" >/dev/null 2>&1
  $AB find first "input[type=password]" fill "metodo2025" >/dev/null 2>&1
  $AB find first "button[type=submit]" click >/dev/null 2>&1
  sleep 2.5
fi
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 1.5
$AB eval '(() => { const b = [...document.querySelectorAll("button")].find(x => (x.textContent||"").includes("RONDOS")); if (b) b.click(); return "ok"; })()' >/dev/null 2>&1
sleep 1
$AB eval '(() => { const b = [...document.querySelectorAll("button")].find(x => /\+\s*Tarea/.test(x.textContent||"")); if (b) { b.click(); return "ok"; } return "no"; })()' >/dev/null 2>&1
sleep 2
$AB eval 'document.querySelector("svg[aria-label^=Tapiz]")?.scrollIntoView({block:"center"})' >/dev/null 2>&1
sleep 0.5
check "el editor de tarea abre con el tapiz SVG" "$(ev "!!document.querySelector('svg[aria-label^=Tapiz]')")"
check "la LÍNEA ÚNICA de herramientas (bandeja de aluminio) está" "$(ev "!!document.querySelector('[data-testid=tapiz-banda-herramientas]')")"
check "el botón GRABAR está en la banda" "$(ev "!!document.querySelector('[data-testid=btn-grabar-tapiz]')")"

echo "=== 2 · el estilo: marco de aluminio + superficie verde de la física ==="
check "marco de aluminio (gradiente 135deg de la pizarra física)" "$(ev "(() => { const d = [...document.querySelectorAll('div')].find(x => (x.getAttribute('style')||'').includes('linear-gradient(135deg')); return !!d; })()")"
check "superficie verde radial (FONDO_VERDE, no el verde plano)" "$(ev "(() => { const d = [...document.querySelectorAll('div')].find(x => (x.getAttribute('style')||'').includes('radial-gradient(at 50% 38%')); return !!d; })()")"
check "banda de aluminio (la bandeja de la pizarra física)" "$(ev "(() => { const d = [...document.querySelectorAll('div')].find(x => (x.getAttribute('style')||'').includes('linear-gradient(rgb(201, 205, 211)')); return !!d; })()")"
check "fichas 3D: el glifo lleva el brillo radial en la esquina" "$(ev "(() => { const r = [...document.querySelectorAll('radialGradient')].find(g => g.getAttribute('cx') === '32%' && g.getAttribute('cy') === '28%'); return !!r; })()")"

echo "=== 3 · física: arrastrar una ficha APARTA a la vecina (sin solapes) ==="
BOX=$(bbox "svg[aria-label^=Tapiz]")
read -r BX BY BW BH <<< "$BOX"
# La ficha del índice 0 de la formación (propio-1, cerca de la portería propia)
POS0=$(ev "(() => { const svg = document.querySelector('svg[aria-label^=Tapiz]'); const c = [...svg.querySelectorAll('circle[r=\"2.28\"]')][0]; const r = c.getBoundingClientRect(); return JSON.stringify([Math.round(r.x), Math.round(r.y), Math.round(r.width)]); })()")
POS1=$(ev "(() => { const svg = document.querySelector('svg[aria-label^=Tapiz]'); const c = [...svg.querySelectorAll('circle[r=\"2.28\"]')][1]; const r = c.getBoundingClientRect(); return JSON.stringify([Math.round(r.x), Math.round(r.y)]); })()")
echo "  · ficha0=$POS0 ficha1=$POS1 (caja tapiz: $BX,$BY $BW×$BH)"
read -r F0X F0Y F0W <<< "$(echo "$POS0" | tr -d '[]' | tr ',' ' ')"
read -r F1X F1Y <<< "$(echo "$POS1" | tr -d '[]' | tr ',' ' ')"
# Arrastrar la ficha 0 HACIA la ficha 1 (105% del camino: contacto profundo,
# apenas pasado su centro — el resolver aparta a la vecina SIEMPRE lo mismo
# y el empuje medido es determinista, sin rozar el umbral)
DX=$((F1X - F0X)); DY=$((F1Y - F0Y))
TX=$((F0X + DX * 105 / 100)); TY=$((F0Y + DY * 105 / 100))
$AB mouse move "$((F0X + F0W/2))" "$((F0Y + F0W/2))" >/dev/null 2>&1
$AB mouse down left >/dev/null 2>&1
$AB mouse move "$(( (F0X + F0W/2 + TX) / 2 ))" "$(( (F0Y + F0W/2 + TY) / 2 ))" >/dev/null 2>&1
$AB mouse move "$TX" "$TY" >/dev/null 2>&1
$AB mouse up left >/dev/null 2>&1
sleep 0.5
FIN=$(ev "(() => { const svg = document.querySelector('svg[aria-label^=Tapiz]'); const cs = [...svg.querySelectorAll('circle[r=\"2.28\"]')]; const rs = cs.slice(0,2).map(c => { const r = c.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; }); return JSON.stringify({ n: cs.length, rs }); })()")
echo "  · tras arrastrar: $FIN"
VERED=$(python3 - "$POS0" "$POS1" "$FIN" <<'PY'
import json, sys
p0 = json.loads(sys.argv[1]); p1 = json.loads(sys.argv[2]); fin = json.loads(sys.argv[3])
m0, m1 = fin["rs"][0], fin["rs"][1]
moved0 = abs(m0[0]-p0[0]) + abs(m0[1]-p0[1]) > 30
moved1 = abs(m1[0]-p1[0]) + abs(m1[1]-p1[1]) > 8
dist = ((m0[0]-m1[0])**2 + (m0[1]-m1[1])**2) ** 0.5
print(f"{1 if moved0 else 0} {1 if moved1 else 0} {1 if dist > 18 else 0}")
PY
)
check "la ficha arrastrada sigue al dedo" "$(echo "$VERED" | cut -d' ' -f1)"
check "la vecina RECIBIÓ EL EMPUJE y se apartó" "$(echo "$VERED" | cut -d' ' -f2)"
check "las dos quedan SIN superponerse (distancia > diámetro)" "$(echo "$VERED" | cut -d' ' -f3)"

echo "=== 4 · GRABAR moviendo → la animación queda hecha ==="
$AB eval 'document.querySelector("[data-testid=btn-grabar-tapiz]").click()' >/dev/null 2>&1
sleep 0.6
check "la cápsula REC aparece sobre el tapiz" "$(ev "!!document.querySelector('[data-testid=tapiz-rec-capsula]')")"
REC1=$(ev "(() => { const svg = document.querySelector('svg[aria-label^=Tapiz]'); const c = [...svg.querySelectorAll('circle[r=\"2.28\"]')][0]; const r = c.getBoundingClientRect(); return JSON.stringify([Math.round(r.x), Math.round(r.y)]); })()")
read -r R1X R1Y <<< "$(echo "$REC1" | tr -d '[]' | tr ',' ' ')"
$AB mouse move "$((R1X + 10))" "$((R1Y + 10))" >/dev/null 2>&1
$AB mouse down left >/dev/null 2>&1
$AB mouse move "$((R1X + 90))" "$((R1Y - 40))" >/dev/null 2>&1
sleep 0.4
$AB mouse move "$((R1X + 40))" "$((R1Y - 80))" >/dev/null 2>&1
sleep 0.3
$AB mouse up left >/dev/null 2>&1
sleep 0.5
REC2=$(ev "(() => { const svg = document.querySelector('svg[aria-label^=Tapiz]'); const c = [...svg.querySelectorAll('circle[r=\"2.28\"]')][0]; const r = c.getBoundingClientRect(); return JSON.stringify([Math.round(r.x), Math.round(r.y)]); })()")
GESTO=$(python3 - "$REC1" "$REC2" <<'PY'
import json, sys
a = json.loads(sys.argv[1]); b = json.loads(sys.argv[2])
print(1 if abs(a[0]-b[0]) + abs(a[1]-b[1]) > 30 else 0)
PY
)
check "el gesto durante la grabación mueve la ficha (se graba moviendo)" "$GESTO"
$AB eval 'document.querySelector("[data-testid=btn-parar-grabacion]").click()' >/dev/null 2>&1
sleep 0.8
check "al parar queda la DURACIÓN de la jugada grabada" "$(ev "!!document.querySelector('[data-testid=tapiz-grabacion-duracion]')")"
check "aparece el botón RECREAR" "$(ev "!!document.querySelector('[data-testid=btn-recrear-grabacion]')")"
DUR=$(ev '(document.querySelector("[data-testid=tapiz-grabacion-duracion]")||{textContent:""}).textContent || ""')
echo "  · duración grabada: $DUR"

echo "=== 5 · RECREAR: la jugada grabada se repite ==="
POS1R=$(ev "(() => { const svg = document.querySelector('svg[aria-label^=Tapiz]'); const c = [...svg.querySelectorAll('circle[r=\"2.28\"]')][0]; const r = c.getBoundingClientRect(); return JSON.stringify([Math.round(r.x), Math.round(r.y)]); })()")
$AB eval 'document.querySelector("[data-testid=btn-recrear-grabacion]").click()' >/dev/null 2>&1
sleep 0.5
check "la cápsula «Recreando la jugada» aparece" "$(ev "!!document.querySelector('[data-testid=tapiz-recreando-capsula]')")"
sleep 1.0
POS2R=$(ev "(() => { const svg = document.querySelector('svg[aria-label^=Tapiz]'); const c = [...svg.querySelectorAll('circle[r=\"2.28\"]')][0]; const r = c.getBoundingClientRect(); return JSON.stringify([Math.round(r.x), Math.round(r.y)]); })()")
sleep 1.0
POS3R=$(ev "(() => { const svg = document.querySelector('svg[aria-label^=Tapiz]'); const c = [...svg.querySelectorAll('circle[r=\"2.28\"]')][0]; const r = c.getBoundingClientRect(); return JSON.stringify([Math.round(r.x), Math.round(r.y)]); })()")
SOLO=$(python3 - "$POS1R" "$POS2R" "$POS3R" <<'PY'
import json, sys
p1 = json.loads(sys.argv[1]); p2 = json.loads(sys.argv[2]); p3 = json.loads(sys.argv[3])
d12 = abs(p1[0]-p2[0]) + abs(p1[1]-p2[1])
d23 = abs(p2[0]-p3[0]) + abs(p2[1]-p3[1])
print(1 if d12 > 5 or d23 > 5 else 0)
PY
)
check "las fichas SE MUEVEN SOLAS durante la recreación" "$SOLO"
$AB eval 'document.querySelector("[data-testid=btn-parar-recreacion]")?.click()' >/dev/null 2>&1
sleep 0.5

echo "=== 6 · FICHAS: se quitan y se ponen igual que en la pizarra ==="
$AB eval '(() => { const b = [...document.querySelectorAll("[data-testid=tapiz-banda-herramientas] button")].find(x => (x.textContent||"").includes("Fichas")); b.click(); return "ok"; })()' >/dev/null 2>&1
sleep 0.5
CHIPS=$(ev 'document.querySelectorAll("[data-testid=tapiz-banda-herramientas] button[title^=Armar], [data-testid=tapiz-banda-herramientas] button[title^=Armadas]").length')
check "los chips de color armado aparecen (6 equipaciones)" "$(python3 -c "print(1 if int('$CHIPS' or 0) >= 6 else 0)")"
N0=$(ev 'document.querySelector("svg[aria-label^=Tapiz]").querySelectorAll("circle[r=\"2.28\"]").length')
# PONER: tocar un hueco libre arriba del campo (zona sin fichas ni material)
PX=$((BX + BW * 50 / 100)); PY2=$((BY + BH * 10 / 100))
$AB mouse move "$PX" "$PY2" >/dev/null 2>&1
$AB mouse down left >/dev/null 2>&1
$AB mouse up left >/dev/null 2>&1
sleep 0.6
N1=$(ev 'document.querySelector("svg[aria-label^=Tapiz]").querySelectorAll("circle[r=\"2.28\"]").length')
check "tocar espacio libre PONE una ficha nueva ($N0 → $N1)" "$(python3 -c "print(1 if int('$N1' or 0) == int('$N0' or 0) + 1 else 0)")"
# QUITAR: tocar la ficha recién puesta (la última)
NUEVA=$(ev "(() => { const svg = document.querySelector('svg[aria-label^=Tapiz]'); const cs = [...svg.querySelectorAll('circle[r=\"2.28\"]')]; const r = cs[cs.length-1].getBoundingClientRect(); return JSON.stringify([Math.round(r.x + r.width/2), Math.round(r.y + r.height/2)]); })()")
read -r NX NY <<< "$(echo "$NUEVA" | tr -d '[]' | tr ',' ' ')"
$AB mouse move "$NX" "$NY" >/dev/null 2>&1
$AB mouse down left >/dev/null 2>&1
$AB mouse up left >/dev/null 2>&1
sleep 0.6
N2=$(ev 'document.querySelector("svg[aria-label^=Tapiz]").querySelectorAll("circle[r=\"2.28\"]").length')
check "tocar UNA FICHA la QUITA ($N1 → $N2)" "$(python3 -c "print(1 if int('$N2' or 0) == int('$N1' or 0) - 1 else 0)")"
$AB eval '(() => { const b = [...document.querySelectorAll("[data-testid=tapiz-banda-herramientas] button")].find(x => (x.textContent||"").includes("Mano")); b.click(); return "ok"; })()' >/dev/null 2>&1

echo "=== 6b · SIN CONTORNO: el círculo sombreado sin anillo (8ª vuelta) ==="
# Armar SIN figura seleccionada → el botón de la bandeja queda oscuro
$AB eval '(() => { const b = [...document.querySelectorAll("[data-testid=tapiz-banda-herramientas] button")].find(x => (x.textContent||"").includes("Sin contorno")); b.click(); return "ok"; })()' >/dev/null 2>&1
sleep 0.4
check "el «Sin contorno» de la banda queda ARMADO (oscuro)" "$(ev "(() => { const b = [...document.querySelectorAll('[data-testid=tapiz-banda-herramientas] button')].find(x => (x.textContent||'').includes('Sin contorno')); return String((b.className||'').includes('bg-[#2a4630]')); })()")"
# Añadir un círculo sombreado: hereda el estado armado (el panel lo muestra)
$AB eval '(() => { const b = [...document.querySelectorAll("[data-testid=tapiz-banda-herramientas] button")].find(x => (x.textContent||"").includes("Círculo")); b.click(); return "ok"; })()' >/dev/null 2>&1
sleep 0.5
check "el círculo NUEVO hereda el estado: panel «Sin contorno» oscuro" "$(ev "(() => { const p = [...document.querySelectorAll('button')].find(x => (x.textContent||'').trim() === 'Sin contorno' && !x.closest('[data-testid=tapiz-banda-herramientas]')); return String(!!p && (p.className||'').includes('bg-[#2a4630]')); })()")"
# Deseleccionar (modo Mano + toque en hueco libre) → el anillo DESAPARECE de verdad
$AB eval '(() => { const b = [...document.querySelectorAll("[data-testid=tapiz-banda-herramientas] button")].find(x => (x.textContent||"").includes("Mano")); b.click(); return "ok"; })()' >/dev/null 2>&1
sleep 0.3
$AB mouse move "$PX" "$PY2" >/dev/null 2>&1
$AB mouse down left >/dev/null 2>&1
$AB mouse up left >/dev/null 2>&1
sleep 0.5
check "el círculo sombreado queda SIN contorno (stroke=none en el DOM)" "$(ev '(() => { const svg = document.querySelector("svg[aria-label^=Tapiz]"); const cs = [...svg.querySelectorAll("circle[fill=\"#facc15\"][fill-opacity=\"0.24\"]")]; if (!cs.length) return "false"; return String(cs[cs.length-1].getAttribute("stroke") === "none"); })()')"
# Desde el panel de la figura (sigue seleccionada... la re-seleccionamos por el panel): devolver el contorno
$AB eval '(() => { const b = [...document.querySelectorAll("[data-testid=tapiz-banda-herramientas] button")].find(x => (x.textContent||"").includes("Círculo")); b.click(); return "ok"; })()' >/dev/null 2>&1
sleep 0.4
$AB eval '(() => { const p = [...document.querySelectorAll("button")].find(x => (x.textContent||"").trim() === "Sin contorno" && !x.closest("[data-testid=tapiz-banda-herramientas]")); p.click(); return "ok"; })()' >/dev/null 2>&1
sleep 0.4
$AB mouse move "$PX" "$PY2" >/dev/null 2>&1
$AB mouse down left >/dev/null 2>&1
$AB mouse up left >/dev/null 2>&1
sleep 0.5
check "el panel (o el toque en la figura) le DEVUELVE el contorno (stroke ≠ none)" "$(ev '(() => { const svg = document.querySelector("svg[aria-label^=Tapiz]"); const cs = [...svg.querySelectorAll("circle[fill=\"#facc15\"][fill-opacity=\"0.24\"]")]; if (!cs.length) return "false"; return String(cs[cs.length-1].getAttribute("stroke") !== "none"); })()')"
# Desarmar el default para dejar la banda como estaba
$AB eval '(() => { const b = [...document.querySelectorAll("[data-testid=tapiz-banda-herramientas] button")].find(x => (x.textContent||"").includes("Sin contorno")); if (b && (b.className||"").includes("bg-[#2a4630]")) b.click(); return "ok"; })()' >/dev/null 2>&1

echo "=== 7 · capturas ==="
$AB set viewport 1280 800 >/dev/null 2>&1
sleep 1
$AB screenshot /tmp/tapiz-tareas-desktop.png >/dev/null 2>&1
NB=$(python3 -c "
from PIL import Image
im = Image.open('/tmp/tapiz-tareas-desktop.png').convert('L')
px = im.load(); w,h = im.size
n = sum(1 for y in range(0,h,4) for x in range(0,w,4) if px[x,y] < 200)
print(round(n/((w//4)*(h//4)),3))
")
echo "  · /tmp/tapiz-tareas-desktop.png: no-blanco $NB"
check "captura con contenido" "$(python3 -c "print(1 if float('$NB' or 0) > 0.2 else 0)")"
$AB set viewport 414 896 >/dev/null 2>&1
sleep 1
$AB screenshot /tmp/tapiz-tareas-movil.png >/dev/null 2>&1
VISIBILIDAD=$(ev '(() => { const b = document.querySelector("[data-testid=tapiz-banda-herramientas]"); if (!b) return JSON.stringify({n:0}); const rb = b.getBoundingClientRect(); const bs = [...b.querySelectorAll("button")]; const fuera = bs.filter(x => { const r = x.getBoundingClientRect(); return r.width === 0 || r.right > rb.right + 2 || r.bottom > rb.bottom + 2; }).map(x => (x.textContent||"").trim().slice(0,14)); return JSON.stringify({ n: bs.length, fuera, scrollW: b.scrollWidth, clientW: b.clientWidth }); })()')
echo "  · banda en móvil: $VISIBILIDAD"
check "NADA oculto tras el borde en móvil (flex-wrap: todos los botones dentro de la banda)" "$(python3 -c "
import json
d = json.loads('$VISIBILIDAD' or '{\"n\":0}')
print(1 if d.get('n',0) >= 12 and not d.get('fuera') and d.get('scrollW',0) <= d.get('clientW',0) + 2 else 0)")"
check "GRABAR visible en móvil (antes quedaba tras el borde)" "$(ev "(() => { const b = [...document.querySelectorAll('[data-testid=tapiz-banda-herramientas] button')].find(x => (x.textContent||'').includes('Grabar')); if (!b) return 'false'; const rb = document.querySelector('[data-testid=tapiz-banda-herramientas]').getBoundingClientRect(); const r = b.getBoundingClientRect(); return String(r.width > 0 && r.right <= rb.right + 2); })()")"

echo "───────────────────────────────────"
echo "RESULTADO: PASS=$PASS FAIL=$FAIL"
