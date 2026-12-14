#!/bin/bash
# E2E UI LOCAL — EDITOR DE TAREA · ZONA DEL CAMPO DONDE SE HACE (Biblioteca)
#   «que cuando pulse cualquier botón de los marcados, sea real y que el
#    campo del dibujo sea lo que indica el botón» — petición del míster
# · las 11 píldoras (TODO_EL_CAMPO…CARRIL_CENTRAL + CAMPO_EN_BLANCO) con
#   testids editor-zona-*
# · el mini-campo DIBUJA la zona activa: overlay sombreado + etiqueta
#   (geometría exacta en % del dibujo, FIELD_ZONE_RECTS)
# · convención del dibujo: campo propio a la IZQUIERDA, ataque a la derecha;
#   banda izquierda = carril superior (parado en tu portería, tu izquierda es
#   la parte de arriba); tres cuartos = entre medio campo y área rival
# · el pin exacto SIGUE funcionando con el overlay puesto (pointer-events-none)
# · cambiar de zona NO borra el pin
# · CAMPO EN BLANCO (definición del míster): sin porterías/áreas y sin línea
#   y círculo de medio campo — el perímetro se conserva; el pin sigue
#   funcionando y volver a una zona restituye las marcas y pinta de nuevo
# · SOLO-LECTURA: se abre el editor, se marca y se cierra SIN guardar — sello
#   final: el recuento de tareas de la BD no cambia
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

# Geometría del overlay en % del mini-campo frente a la esperada (±2.5%)
zona_geo() {
  ev "(()=>{const p=document.querySelector('[data-testid=editor-mini-campo]');const o=document.querySelector('[data-testid=editor-zona-overlay]');if(!p||!o)return '0|sin-nodos';const pr=p.getBoundingClientRect();const or=o.getBoundingClientRect();const L=(or.left-pr.left)/pr.width*100,T=(or.top-pr.top)/pr.height*100,W=or.width/pr.width*100,H=or.height/pr.height*100;const ok=Math.abs(L-$1)<=2.5&&Math.abs(T-$2)<=2.5&&Math.abs(W-$3)<=2.5&&Math.abs(H-$4)<=2.5;return (ok?'1':'0')+'|'+L.toFixed(1)+','+T.toFixed(1)+','+W.toFixed(1)+','+H.toFixed(1)})()"
}
click() { $AB eval "(()=>{const b=document.querySelector('$1');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1; }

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

echo "=== 2 · Taller de Tareas → abrir el editor DESDE una familia (sin guardar) ==="
$AB open "$BASE/dashboard/tareas" >/dev/null 2>&1
$AB wait --load networkidle >/dev/null 2>&1
sleep 2
S_ANTES=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>d.tasks.length)")
ANTES=$(echo "$S_ANTES" | tr -d '[:space:]')
check "el Taller de Tareas monta (cabecera «Taller de tareas», sección única)" "$(ev "document.body.innerText.toLowerCase().includes('taller de tareas · tipos de tarea con sus sub-tareas dentro')")"
check "«Tareas» del sidebar queda ACTIVA (aria-current, fix active=tareas)" "$(ev "(()=>{const a=document.querySelector('nav a[aria-current=page]');return !!a&&a.textContent.includes('Tareas')})()")"
check "tipo «Rondos» presente en el árbol (tree-tipo RONDOS)" "$(ev "!!document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS]')")"
check "«+ Tarea» EXTERIOR junto al tipo Rondos, visible SIN expandir" "$(ev "!!document.querySelector('button[data-testid=tree-tipo-nueva-RONDOS]')")"
ev "(()=>{const t=document.querySelector('[data-testid=tree-tipo][data-tipo=RONDOS] button[aria-expanded]');if(!t)return 'no';if(t.getAttribute('aria-expanded')!=='true')t.click();return 'ok'})()" >/dev/null 2>&1
sleep 0.6
check "el botón exterior sigue visible con el tipo abierto" "$(ev "!!document.querySelector('button[data-testid=tree-tipo-nueva-RONDOS]')")"
ev "(()=>{const b=document.querySelector('button[data-testid=tree-tipo-nueva-RONDOS]');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
sleep 2
check "editor abierto" "$(ev "!!document.querySelector('[data-testid=editor-definicion-trabajo]')")"

echo "=== 3 · Sección ZONA DEL CAMPO: 11 píldoras + mini-campo ==="
check "sección «Zona del campo donde se hace» presente" "$(ev "!!document.querySelector('[data-testid=editor-zona-seccion]')")"
check "las 11 píldoras de zona presentes (testids editor-zona-*)" "$(ev "(()=>{const c=['TODO_EL_CAMPO','MEDIO_CAMPO','CAMPO_PROPIO','CAMPO_RIVAL','TRES_CUARTOS','AREA_PROPIA','AREA_RIVAL','BANDA_IZQUIERDA','BANDA_DERECHA','CARRIL_CENTRAL','CAMPO_EN_BLANCO'];return c.every(x=>!!document.querySelector('[data-testid=editor-zona-'+x+']'))})()")"
check "mini-campo presente" "$(ev "!!document.querySelector('[data-testid=editor-mini-campo]')")"
check "overlay del dibujo presente por defecto" "$(ev "!!document.querySelector('[data-testid=editor-zona-overlay]')")"
check "zona por defecto = TODO_EL_CAMPO" "$(ev "(document.querySelector('[data-testid=editor-zona-overlay]')||{getAttribute:()=>''}).getAttribute('data-zona')==='TODO_EL_CAMPO'")"
R="$(zona_geo 0 0 100 100)"; check "por defecto el dibujo cubre TODO el campo" "$([ "${R%%|*}" = "1" ] && echo 1)"; echo "    · overlay: ${R#*|}%"
check "etiqueta del dibujo = «Todo el campo»" "$(ev "(document.querySelector('[data-testid=editor-zona-overlay]')||{textContent:''}).textContent.includes('Todo el campo')")"
check "marcas del campo presentes por defecto (perímetro, círculo, línea y porterías)" "$(ev "['editor-campo-perimetro','editor-campo-circulo','editor-campo-medio','editor-campo-area-izq','editor-campo-area-der'].every(x=>!!document.querySelector('[data-testid='+x+']'))")"

echo "=== 4 · Pulsar CARRIL_CENTRAL → el campo DIBUJA el carril ==="
click '[data-testid=editor-zona-CARRIL_CENTRAL]'
sleep 0.5
check "overlay pasa a CARRIL_CENTRAL" "$(ev "(document.querySelector('[data-testid=editor-zona-overlay]')||{getAttribute:()=>''}).getAttribute('data-zona')==='CARRIL_CENTRAL'")"
R="$(zona_geo 0 32 100 36)"; check "el dibujo pinta el carril central (0,32 · 100×36)" "$([ "${R%%|*}" = "1" ] && echo 1)"; echo "    · overlay: ${R#*|}%"
check "etiqueta del dibujo = «Carril central»" "$(ev "(document.querySelector('[data-testid=editor-zona-overlay]')||{textContent:''}).textContent.includes('Carril central')")"
check "la píldora activa queda resaltada (bg-brand-600)" "$(ev "(()=>{const b=document.querySelector('[data-testid=editor-zona-CARRIL_CENTRAL]');return !!b&&b.className.includes('bg-brand-600')&&b.className.includes('text-white')})()")"
check "las píldoras inactivas NO llevan el resaltado" "$(ev "(()=>{const b=document.querySelector('[data-testid=editor-zona-CARRIL_CENTRAL]');const n=document.querySelector('[data-testid=editor-zona-TODO_EL_CAMPO]');return !!b&&!!n&&!n.className.includes('bg-brand-600')})()")"

echo "=== 5 · Cada botón dibuja SU región ==="
click '[data-testid=editor-zona-BANDA_IZQUIERDA]'; sleep 0.4
R="$(zona_geo 0 0 100 32)"; check "BANDA_IZQUIERDA → carril superior (0,0 · 100×32)" "$([ "${R%%|*}" = "1" ] && echo 1)"; echo "    · overlay: ${R#*|}%"
click '[data-testid=editor-zona-AREA_PROPIA]'; sleep 0.4
R="$(zona_geo 0 25 16 50)"; check "ÁREA_PROPIA → caja izquierda (0,25 · 16×50)" "$([ "${R%%|*}" = "1" ] && echo 1)"; echo "    · overlay: ${R#*|}%"
click '[data-testid=editor-zona-AREA_RIVAL]'; sleep 0.4
R="$(zona_geo 84 25 16 50)"; check "ÁREA_RIVAL → caja derecha (84,25 · 16×50)" "$([ "${R%%|*}" = "1" ] && echo 1)"; echo "    · overlay: ${R#*|}%"
click '[data-testid=editor-zona-CAMPO_PROPIO]'; sleep 0.4
R="$(zona_geo 0 0 50 100)"; check "CAMPO_PROPIO → mitad izquierda (0,0 · 50×100)" "$([ "${R%%|*}" = "1" ] && echo 1)"; echo "    · overlay: ${R#*|}%"
click '[data-testid=editor-zona-CAMPO_RIVAL]'; sleep 0.4
R="$(zona_geo 50 0 50 100)"; check "CAMPO_RIVAL → mitad derecha (50,0 · 50×100)" "$([ "${R%%|*}" = "1" ] && echo 1)"; echo "    · overlay: ${R#*|}%"
click '[data-testid=editor-zona-TRES_CUARTOS]'; sleep 0.4
R="$(zona_geo 50 0 34 100)"; check "TRES_CUARTOS → zona de creación (50,0 · 34×100)" "$([ "${R%%|*}" = "1" ] && echo 1)"; echo "    · overlay: ${R#*|}%"
click '[data-testid=editor-zona-MEDIO_CAMPO]'; sleep 0.4
R="$(zona_geo 30 0 40 100)"; check "MEDIO_CAMPO → franja central (30,0 · 40×100)" "$([ "${R%%|*}" = "1" ] && echo 1)"; echo "    · overlay: ${R#*|}%"
click '[data-testid=editor-zona-BANDA_DERECHA]'; sleep 0.4
R="$(zona_geo 0 68 100 32)"; check "BANDA_DERECHA → carril inferior (0,68 · 100×32)" "$([ "${R%%|*}" = "1" ] && echo 1)"; echo "    · overlay: ${R#*|}%"

echo "=== 6 · El pin exacto sigue funcionando CON el overlay puesto ==="
ev "(()=>{const el=document.querySelector('[data-testid=editor-mini-campo]');if(!el)return 'no';const r=el.getBoundingClientRect();const x=r.left+r.width*0.3,y=r.top+r.height*0.6;el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,clientX:x,clientY:y}));return 'ok'})()" >/dev/null 2>&1
sleep 0.5
check "pin colocado al 30% / 60% del campo" "$(ev "(()=>{const p=document.querySelector('[data-testid=editor-mini-campo]');const d=document.querySelector('[data-testid=editor-zona-pin]');if(!p||!d)return '0';const pr=p.getBoundingClientRect();const dr=d.getBoundingClientRect();const L=((dr.left+dr.width/2)-pr.left)/pr.width*100;const T=((dr.top+dr.height/2)-pr.top)/pr.height*100;return (Math.abs(L-30)<=2.5&&Math.abs(T-60)<=2.5)+'|'+L.toFixed(1)+','+T.toFixed(1)})()" | python3 -c 'import sys;print(sys.stdin.read().split("|")[0])')"
click '[data-testid=editor-zona-CARRIL_CENTRAL]'; sleep 0.4
check "cambiar de zona NO borra el pin" "$(ev "!!document.querySelector('[data-testid=editor-zona-pin]')")"

echo "=== 7 · CAMPO EN BLANCO: sin porterías ni líneas de medio campo (definición del míster) ==="
click '[data-testid=editor-zona-CAMPO_EN_BLANCO]'; sleep 0.4
check "overlay del dibujo AUSENTE (campo en blanco real)" "$(ev "!document.querySelector('[data-testid=editor-zona-overlay]')")"
check "SIN porterías/áreas ni línea ni círculo de medio campo" "$(ev "!document.querySelector('[data-testid=editor-campo-circulo]')&&!document.querySelector('[data-testid=editor-campo-medio]')&&!document.querySelector('[data-testid=editor-campo-area-izq]')&&!document.querySelector('[data-testid=editor-campo-area-der]')")"
check "el perímetro del campo se conserva" "$(ev "!!document.querySelector('[data-testid=editor-campo-perimetro]')")"
check "píldora «Campo en blanco» activa (bg-brand-600)" "$(ev "(()=>{const b=document.querySelector('[data-testid=editor-zona-CAMPO_EN_BLANCO]');return !!b&&b.className.includes('bg-brand-600')&&b.className.includes('text-white')})()")"
check "ayuda cambia a «Campo en blanco: sin porterías ni líneas de medio campo…»" "$(ev "(document.querySelector('[data-testid=editor-zona-ayuda]')||{textContent:''}).textContent.toLowerCase().includes('sin porterías')")"
check "cambiar a campo en blanco NO borra el pin" "$(ev "!!document.querySelector('[data-testid=editor-zona-pin]')")"
ev "(()=>{const el=document.querySelector('[data-testid=editor-mini-campo]');if(!el)return 'no';const r=el.getBoundingClientRect();const x=r.left+r.width*0.7,y=r.top+r.height*0.3;el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,clientX:x,clientY:y}));return 'ok'})()" >/dev/null 2>&1
sleep 0.5
check "pin SIGUE colocándose sobre el campo en blanco (70%/30%)" "$(ev "(()=>{const p=document.querySelector('[data-testid=editor-mini-campo]');const d=document.querySelector('[data-testid=editor-zona-pin]');if(!p||!d)return '0';const pr=p.getBoundingClientRect();const dr=d.getBoundingClientRect();const L=((dr.left+dr.width/2)-pr.left)/pr.width*100;const T=((dr.top+dr.height/2)-pr.top)/pr.height*100;return (Math.abs(L-70)<=2.5&&Math.abs(T-30)<=2.5)+'|'+L.toFixed(1)+','+T.toFixed(1)})()" | python3 -c 'import sys;print(sys.stdin.read().split("|")[0])')"
click '[data-testid=editor-zona-AREA_RIVAL]'; sleep 0.4
check "volver a una zona vuelve a PINTAR el overlay (ÁREA_RIVAL)" "$(ev "(document.querySelector('[data-testid=editor-zona-overlay]')||{getAttribute:()=>''}).getAttribute('data-zona')==='AREA_RIVAL'")"
check "las marcas del campo VUELVEN con una zona normal (círculo, línea y porterías)" "$(ev "['editor-campo-circulo','editor-campo-medio','editor-campo-area-izq','editor-campo-area-der'].every(x=>!!document.querySelector('[data-testid='+x+']'))")"

echo "=== 8 · Cerrar SIN guardar · sello solo-lectura ==="
$AB key Escape >/dev/null 2>&1
sleep 1
if [ "$(ev "!!document.querySelector('[data-testid=editor-definicion-trabajo]')")" = "true" ]; then
  ev "(()=>{const b=[...document.querySelectorAll('button')].find(x=>['Cancelar','Cerrar','×','✕'].includes(x.textContent.trim()));if(b){b.click();return 'ok'}return 'no'})()" >/dev/null 2>&1
  sleep 1
fi
check "editor cerrado sin guardar nada" "$(ev "!document.querySelector('[data-testid=editor-definicion-trabajo]')")"
S_DESPUES=$(ev "fetch('/api/pilar2/tasks').then(r=>r.json()).then(d=>d.tasks.length)")
DESPUES=$(echo "$S_DESPUES" | tr -d '[:space:]')
echo "  · tareas antes=$ANTES después=$DESPUES"
check "sello: la BD no cambia (solo lectura)" "$([ -n "$ANTES" ] && [ "$ANTES" = "$DESPUES" ] && echo 1)"

$AB close >/dev/null 2>&1 || true
echo ""
echo "===== RESULTADO: $PASS ✓ · $FAIL ✗ ====="
[ "$FAIL" = "0" ] && exit 0 || exit 1
