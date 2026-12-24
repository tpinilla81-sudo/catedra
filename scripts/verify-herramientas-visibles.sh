#!/usr/bin/env bash
# Verificación de la 8ª vuelta: TODAS LAS HERRAMIENTAS SIEMPRE VISIBLES.
# El míster (24-12-2026): «no se ven todas herramientas en la pizarra taxtica».
# La banda de la 7ª vuelta se deslizaba de lado (overflow-x auto + scrollbar
# escondido) y las herramientas de la derecha quedaban FUERA del borde.
# Ahora la banda parte en dos (flex-wrap) cuando no cabe: NADA queda fuera.
# Métrica dura en DOM: scrollWidth == clientWidth (cero scroll horizontal) y
# TODOS los botones dentro del rectángulo de la banda — en desktop, en móvil
# y embebida en Partidos. Sustituye a verify-una-linea.sh (7ª vuelta).
set -u
BASE="${1:-http://localhost:3000}"
PASS=0; FAIL=0
ok()   { PASS=$((PASS+1)); echo "  ✓ $1"; }
bad()  { FAIL=$((FAIL+1)); echo "  ✗ FALLO: $1"; }

AB="agent-browser"
$AB close >/dev/null 2>&1 || true

ev() {
  $AB eval "$1" 2>/dev/null | python3 -c '
import sys, json
try:
  v = json.loads(sys.stdin.read().strip())
  if isinstance(v, bool): print("true" if v else "false")
  else: print(json.dumps(v, ensure_ascii=False))
except Exception: print("")'
}

# Mide la banda de la pizarra física (div flex-none flex-wrap): sin scroll
# horizontal y con TODOS los botones dentro de su rectángulo.
medir() {
  ev '(() => {
    const banda = document.querySelector("div[class*=flex-none][class*=flex-wrap]");
    if (!banda) return "SIN_ELEMENTOS";
    const rb = banda.getBoundingClientRect();
    const botones = [...banda.querySelectorAll("button")];
    const fuera = botones.filter(b => {
      const r = b.getBoundingClientRect();
      return r.width === 0 || r.right > rb.right + 2 || r.bottom > rb.bottom + 2;
    }).map(b => (b.getAttribute("title") || b.textContent || "").trim().slice(0, 26));
    const pantalla = botones.find(b => (b.getAttribute("title")||"").includes("toda pantalla"));
    const reinicio = botones.find(b => (b.getAttribute("title")||"").includes("Reiniciar"));
    const dentro = (b) => { if (!b) return false; const r = b.getBoundingClientRect(); return r.width > 0 && r.right <= rb.right + 2 && r.bottom <= rb.bottom + 2; };
    return JSON.stringify({
      botones: botones.length,
      scrollW: banda.scrollWidth, clientW: banda.clientWidth,
      filas: Math.round(banda.getBoundingClientRect().height),
      fuera, todaPantalla: dentro(pantalla), reinicio: dentro(reinicio)
    });
  })()'
}

assert_visible() {
  local etiqueta="$1" DATA="$2" MIN_BTNS="$3"
  echo "  · $etiqueta: $DATA"
  python3 - "$DATA" "$MIN_BTNS" <<'PY'
import json, sys
raw = sys.argv[1]; minimo = int(sys.argv[2])
if raw.startswith('"') and raw.endswith('"'): raw = json.loads(raw)  # ev() envuelve en JSON
if raw in ("SIN_ELEMENTOS", ""): print("  ✗ no se midió (falta la banda)"); sys.exit(1)
d = json.loads(raw)
fails = []
if d["botones"] < minimo: fails.append(f"botones={d['botones']} (<{minimo})")
if d["scrollW"] > d["clientW"] + 2: fails.append(f"scroll horizontal {d['scrollW']}>{d['clientW']} (herramientas escondidas)")
if d["fuera"]: fails.append(f"FUERA del borde: {d['fuera']}")
if not d["todaPantalla"]: fails.append("el botón «toda pantalla» no está a la vista")
if not d["reinicio"]: fails.append("el botón «reiniciar» no está a la vista")
print(f"  ✓ {d['botones']} botones · scrollW {d['scrollW']}/{d['clientW']} · banda {d['filas']}px · toda-pantalla y reinicio a la vista")
if fails:
    for f in fails: print(f"  ✗ FALLO: {f}")
    sys.exit(1)
PY
  [ $? -eq 0 ] && ok "$etiqueta: TODAS las herramientas a la vista" || bad "$etiqueta: herramientas ocultas"
}

echo "=== 0 · login del míster ==="
$AB set viewport 1280 800 >/dev/null 2>&1
$AB open "$BASE" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 1
if [ "$(ev "!!document.querySelector('input[type=email]')")" = "true" ]; then
  $AB find first "input[type=email]" fill "mister@cfmetodo.es" >/dev/null 2>&1
  $AB find first "input[type=password]" fill "metodo2025" >/dev/null 2>&1
  $AB find first "button[type=submit]" click >/dev/null 2>&1
  sleep 2
fi

echo "=== 1 · /dashboard/pizarra (desktop 1280×800) ==="
$AB open "$BASE/dashboard/pizarra" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 1.5
D=$(medir); assert_visible "desktop" "$D" 14
$AB screenshot /tmp/herramientas-visibles-desktop.png >/dev/null 2>&1

echo "=== 2 · móvil 390×844 (puede partir en dos filas: nada oculto) ==="
$AB set viewport 390 844 >/dev/null 2>&1
sleep 1
M=$(medir); assert_visible "móvil" "$M" 14
$AB screenshot /tmp/herramientas-visibles-movil.png >/dev/null 2>&1

echo "=== 3 · embebida en Partidos (?tab=pizarra) ==="
$AB set viewport 1280 800 >/dev/null 2>&1
$AB open "$BASE/dashboard/matches?tab=pizarra" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 1.5
E=$(medir); assert_visible "embebida" "$E" 14
$AB screenshot /tmp/herramientas-visibles-partidos.png >/dev/null 2>&1

echo "───────────────────────────────────"
echo "RESULTADO: PASS=$PASS FAIL=$FAIL"
[ "$FAIL" = "0" ]
