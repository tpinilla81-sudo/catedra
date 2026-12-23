#!/usr/bin/env bash
# Verificación de la 7ª vuelta: herramientas en UNA SOLA LÍNEA + campo MÁS GRANDE.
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

medir() {
  ev '(() => {
    const banda = document.querySelector("div[class*=overflow-x-auto][class*=flex-none]");
    const tapiz = document.querySelector("div[style*=touch-action]");
    if (!banda || !tapiz) return "SIN_ELEMENTOS";
    const r = banda.getBoundingClientRect();
    const t = tapiz.getBoundingClientRect();
    const botones = banda.querySelectorAll("button").length;
    const alturas = new Set([...banda.querySelectorAll(":scope > *")].map(el => Math.round(el.getBoundingClientRect().height)));
    const dosFilas = banda.scrollHeight - banda.clientHeight > 4;
    return JSON.stringify({
      vw: innerWidth, vh: innerHeight,
      banda_h: Math.round(r.height), banda_clientW: banda.clientWidth, banda_scrollW: banda.scrollWidth,
      botones, alturasUnicas: [...alturas], dosFilas,
      campo_h: Math.round(t.height), campo_w: Math.round(t.width),
      campo_top: Math.round(t.top),
      doc_scrollH: document.documentElement.scrollHeight, doc_clientH: document.documentElement.clientHeight
    });
  })()'
}

echo "=== 1 · login + /dashboard/pizarra (desktop 1280×800) ==="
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
$AB open "$BASE/dashboard/pizarra" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 1.5

M=$(medir)
echo "  · desktop: $M"
python3 - "$M" <<'PY'
import json, sys
raw = sys.argv[1]
if raw in ("SIN_ELEMENTOS", ""): print("  ✗ no se midió (falta banda o tapiz)"); sys.exit(1)
d = json.loads(raw)
fails = []
if d["banda_h"] > 60: fails.append(f"banda_h={d['banda_h']} (>60)")
if d["dosFilas"]: fails.append("la banda envuelve a 2 filas")
if d["botones"] < 15: fails.append(f"botones={d['botones']} (<15: faltan herramientas)")
if d["campo_h"] < 400: fails.append(f"campo_h={d['campo_h']} (<400)")
# campo + banda + marco deben caber en el viewport (sin scroll de página)
if d["doc_scrollH"] > d["doc_clientH"] + 2: fails.append(f"página con scroll: {d['doc_scrollH']}>{d['doc_clientH']}")
# el campo debe ganar ~52px frente a la constante vieja (310): campo_h ≈ min(1280, (800-258)*1.6129=874→1280 cap) → width-capped en desktop 1280
print(f"  ✓ banda {d['banda_h']}px · campo {d['campo_h']}×{d['campo_w']} · botones {d['botones']} · alturas únicas {d['alturasUnicas']}")
if fails:
    for f in fails: print(f"  ✗ FALLO: {f}")
    sys.exit(1)
PY
[ $? -eq 0 ] && ok "desktop: UNA línea (sin envolver) y sin scroll de página" || bad "desktop: métricas"
$AB screenshot /tmp/una-linea-desktop.png >/dev/null 2>&1

echo "=== 2 · móvil 390×844: la banda sigue en UNA línea (se desliza) ==="
$AB set viewport 390 844 >/dev/null 2>&1
sleep 1
M=$(medir)
echo "  · móvil: $M"
python3 - "$M" <<'PY'
import json, sys
raw = sys.argv[1]
if raw in ("SIN_ELEMENTOS", ""): print("  ✗ no se midió"); sys.exit(1)
d = json.loads(raw)
fails = []
if d["banda_h"] > 60: fails.append(f"banda_h={d['banda_h']} (>60: envuelta)")
if d["dosFilas"]: fails.append("la banda envuelve a 2 filas en móvil")
print(f"  ✓ móvil: banda {d['banda_h']}px · campo {d['campo_h']}px · scrollW {d['banda_scrollW']} vs clientW {d['banda_clientW']} ({'se desliza de lado' if d['banda_scrollW'] > d['banda_clientW'] + 2 else 'cabe entera'})")
if fails:
    for f in fails: print(f"  ✗ FALLO: {f}")
    sys.exit(1)
PY
[ $? -eq 0 ] && ok "móvil: UNA línea siempre (deslizable)" || bad "móvil: métricas"
$AB screenshot /tmp/una-linea-movil.png >/dev/null 2>&1

echo "=== 3 · dentro de Partidos (?tab=pizarra) — misma banda ==="
$AB set viewport 1280 800 >/dev/null 2>&1
HREF=$(ev '(document.querySelector("a[href*=tab=pizarra],button.btn-pizarra-partido")?.getAttribute("href")) || ""')
if [ -n "$HREF" ] && [ "$HREF" != "null" ] && [ "${HREF#http}" != "$HREF" ]; then
  $AB open "$HREF" >/dev/null 2>&1
else
  $AB open "$BASE/dashboard/matches?tab=pizarra" >/dev/null 2>&1
fi
$AB wait --load networkidle >/dev/null 2>&1
sleep 1.5
M=$(medir)
echo "  · embebida: $M"
python3 - "$M" <<'PY'
import json, sys
raw = sys.argv[1]
if raw in ("SIN_ELEMENTOS", ""): print("  ✗ no se midió"); sys.exit(1)
d = json.loads(raw)
fails = []
if d["banda_h"] > 60: fails.append(f"banda_h={d['banda_h']}")
if d["dosFilas"]: fails.append("banda envuelta en la embebida")
print(f"  ✓ embebida: banda {d['banda_h']}px · campo {d['campo_h']}px")
if fails:
    for f in fails: print(f"  ✗ FALLO: {f}")
    sys.exit(1)
PY
[ $? -eq 0 ] && ok "embebida en Partidos: UNA línea también" || bad "embebida: métricas"
$AB screenshot /tmp/una-linea-partidos.png >/dev/null 2>&1

echo "───────────────────────────────────"
echo "RESULTADO: PASS=$PASS FAIL=$FAIL"
