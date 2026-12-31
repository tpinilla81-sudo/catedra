#!/bin/bash
# E2E UI LOCAL — PIZARRA DE ESTADÍSTICA (/dashboard/estadisticas)
#   Mock del míster + doc ESTADISTICA: registro de acciones de partido
# · CAMPO con zonas NUMERADAS 1-16 (4×4, ataque arriba, mock de los borrones)
#   · clic = zona de la acción
# · CRONO 00:00:00 · INICIAR/PAUSAR/reinicio · TRAMO automático (0 A 15 … 76 A 90)
#   · DESCUENTO 1/2 a mano · A (amarillo · propio) / R (rojo · rival)
# · JUGADORES: 16 botones amarillos LIBRES como el mock de los borrones
#   (los 4 primeros nacen escritos 1-4 y los 12 siguientes en blanco para
#   que cada uno les ponga sus dorsales) + Editar nº + Plantilla
# · ACCIONES grises (primer clic REGISTRA la fila; GOLES al frente) +
#   COMPLEMENTOS blancos (completan la FILA ABIERTA, toggleables; errores
#   ejecución/decisión SIN gris, petición del míster) — «Duelos - Ganados -
#   Zona 4 - Jugador 5» y «Pérdidas - Error decisión - Zona 6 - Jugador 8»
#   EXACTOS al mock
# · ZONAS del campo: 16 IGUALES ENTRE SÍ, proporción del mock (campo 3:4)
# · la página COMPLETA como antes (míster 23-12-2026: «estadísticas como
#   antes, con todo igual, mapa de calor… etc, NO QUITES NADA»): KPIs del
#   encabezado (balance/goles/ejecución/pulso vestuario) + paneles de abajo
#   (reparto de goles/eventing/racha y plantilla con semáforos) + pizarra
# · HEAT MAP: matices de color por zona sobre el registro filtrado (solo lectura)
# · GRÁFICOS: paneles recharts del registro filtrado
# · filtros compartidos (tipo de acción + A/R) · ✕ por fila · auto-limpieza BD
set -uo pipefail
cd /home/z/my-project

bash scripts/dev-ensure.sh >/dev/null 2>&1

BASE="${1:-http://localhost:3000}"
DBURL="postgresql://postgres:postgres@localhost:5432/metodo"
RIVAL="EQUIPO-BATERIA-EST"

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

click() { $AB eval "(()=>{const b=document.querySelector('$1');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1; }

lineas() { ev "document.querySelectorAll('[data-testid^=estadistica-linea-]').length"; }

pick_partido() {
  $AB eval "(()=>{const sel=document.querySelector('[data-testid=estadistica-partido]');if(!sel)return 'nosel';const opt=Array.from(sel.options).find(o=>o.textContent.includes('$RIVAL'));if(!opt)return 'noopt';const st=Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set;st.call(sel,opt.value);sel.dispatchEvent(new Event('change',{bubbles:true}));return 'ok'})()" 2>/dev/null | tr -d '"'
}

LINEA_CON() { ev "(()=>{const ls=Array.from(document.querySelectorAll('[data-testid^=estadistica-linea-]'));return ls.some(l=>l.textContent.toLowerCase().includes('$1'))})()"; }

# ---------- partido efímero de la batería (se borra al final, cascada) ----------
# El partido se crea en el EQUIPO QUE VE EL MÍSTER (lastTeamId de la demo),
# no en el primero por createdAt — si no, el selector de la página nunca lo
# mostraría cuando hay varias siembras en la BD local.
export DATABASE_URL="$DBURL"; node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
(async()=>{
  const coach=await p.user.findUnique({where:{email:'mister@cfmetodo.es'}});
  const team=(coach&&coach.lastTeamId)?await p.team.findUnique({where:{id:coach.lastTeamId}}):await p.team.findFirst({orderBy:{createdAt:'asc'}});
  if(!team){console.log('NOTEAM');process.exit(1);}
  await p.match.deleteMany({where:{opponent:'$RIVAL'}});
  await p.match.create({data:{clubId:team.clubId,teamId:team.id,opponent:'$RIVAL',isHome:true,kickoffAt:new Date(),status:'SCHEDULED'}});
  console.log('OK equipo:',team.name);
  await p.\$disconnect();
})().catch(e=>{console.error(e.message);process.exit(1)})" >/dev/null 2>&1 || true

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

# estado limpio de dorsales para ver los BORRONES del mock tal como nacen
$AB eval "(()=>{Object.keys(localStorage).filter(k=>k.startsWith('estadistica-jugadores')).forEach(k=>localStorage.removeItem(k));return 'ok'})()" >/dev/null 2>&1

echo "=== 2 · la pizarra monta con TODO el mock ==="
$AB open "$BASE/dashboard/estadisticas" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=estadistica-root]')" 25
sleep 1.5
check "estadistica-root monta" "$(ev "!!document.querySelector('[data-testid=estadistica-root]')")"
check "selector de partido con el partido de la batería" "$([ "$(pick_partido)" = "ok" ] && echo 1)"
sleep 1
check "campo con zonas numeradas presente" "$(ev "!!document.querySelector('[data-testid=estadistica-pitch]')")"
check "las 16 zonas del campo presentes y numeradas (1-16)" "$(ev "(()=>{for(let n=1;n<=16;n++){const z=document.querySelector('[data-testid=estadistica-zona-'+n+']');if(!z||!z.textContent.includes(String(n)))return false}return true})()")"
check "16 botones amarillos de jugador (mock de los borrones)" "$(ev "(()=>{let c=0;for(let i=1;i<=16;i++){if(document.querySelector('[data-testid=estadistica-jugador-slot-'+i+']'))c++}return c===16})()")"
check "borrones: los slots 1-4 nacen escritos (1-4)" "$(ev "(()=>{return [1,2,3,4].every(n=>{const s=document.querySelector('[data-testid=estadistica-jugador-slot-'+n+']');return !!s&&s.textContent.trim()===String(n)})})()")"
check "borrones: los 12 slots siguientes nacen LIBRES (en blanco)" "$(ev "(()=>{for(let n=5;n<=16;n++){const s=document.querySelector('[data-testid=estadistica-jugador-slot-'+n+']');if(!s)return false;const v=(s.tagName==='INPUT')?s.value:s.textContent;const limpio=v.trim()===''||v.trim()==='—';if(!limpio)return false}return true})()")"
check "CRONO a 00:00:00" "$(ev "(document.querySelector('[data-testid=estadistica-crono]')||{textContent:''}).textContent.includes('00:00:00')")"
check "TRAMO sin definir al inicio («—»)" "$(ev "(document.querySelector('[data-testid=estadistica-tramo]')||{textContent:''}).textContent.includes('—')")"
check "botones A (amarillo) y R (rojo)" "$(ev "!!document.querySelector('[data-testid=estadistica-equipo-a]')&&!!document.querySelector('[data-testid=estadistica-equipo-r]')")"
check "los 17 botones de acción/complemento presentes" "$(ev "(()=>{const c=['DUELOS','TIROS','BALON_AEREO','CENTROS','ATAQUES','PERDIDAS','RECUPERACIONES','GOLES'].every(x=>!!document.querySelector('[data-testid=estadistica-accion-'+x+']'));const d=['GANADOS','PERDIDOS','FAVOR','CONTRA','IZQUIERDA','DERECHA','CENTRO','ERROR_EJECUCION','ERROR_DECISION'].every(x=>!!document.querySelector('[data-testid=estadistica-comp-'+x+']'));return c&&d})()")"
check "GOLES encabeza los grises (el otro extremo de donde estaba)" "$(ev "(()=>{const col=document.querySelector('[data-testid=estadistica-col-acciones]');if(!col)return false;const b=col.querySelectorAll('button')[0];return !!b&&b.getAttribute('data-testid')==='estadistica-accion-GOLES'})()")"
check "errores ejecución/decisión en BLANCO (sin gris)" "$(ev "(()=>{const e=document.querySelector('[data-testid=estadistica-comp-ERROR_EJECUCION]');const d=document.querySelector('[data-testid=estadistica-comp-ERROR_DECISION]');if(!e||!d)return false;return getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)'&&getComputedStyle(d).backgroundColor==='rgb(255, 255, 255)'})()")"
check "las 16 zonas del campo son IGUALES entre sí (proporción del mock)" "$(ev "(()=>{const zs=Array.from(document.querySelectorAll('[data-testid=estadistica-pitch] [data-testid^=estadistica-zona-]'));if(zs.length!==16)return false;const r0=zs[0].getBoundingClientRect();const misma=zs.every(z=>{const r=z.getBoundingClientRect();return Math.abs(r.width-r0.width)<1.5&&Math.abs(r.height-r0.height)<1.5});const ratio=r0.width/r0.height;return misma&&Math.abs(ratio-0.75)<0.06})()")"
check "la página COMPLETA como antes (KPIs + pizarra + paneles, NADA fuera)" "$(ev "(()=>{const t=document.body.textContent||'';return t.includes('Balance (V-E-D)')&&t.includes('Goles (GF - GC)')&&t.includes('Reparto de goles')&&t.includes('Plantilla activa')&&t.includes('Pulso vestuario')&&t.includes('Ejecución / Carga')})()")"
check "8 tramos de partido (0 A 15 … DESCUENTO 2)" "$(ev "(()=>{const c=['0-15','16-30','31-45','46-60','61-75','76-90','D1','D2'];return c.every(x=>!!document.querySelector('[data-testid=estadistica-periodo-'+x+']'))})()")"
check "registro vacío al empezar" "$([ "$(lineas)" = "0" ] && echo 1)"

echo "=== 3 · dorsales LIBRES: slots garantizados 1..16 para la batería ==="
click "[data-testid=estadistica-jugadores-editar]"
sleep 0.4
$AB eval "(()=>{const s=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;let ok=0;for(let i=1;i<=16;i++){const inp=document.querySelector('[data-testid=estadistica-jugador-slot-'+i+']');if(inp){s.call(inp,String(i));inp.dispatchEvent(new Event('input',{bubbles:true}));ok++}}return ok})()" >/dev/null 2>&1
click "[data-testid=estadistica-jugadores-editar]"
sleep 0.4
check "slot 5 muestra el dorsal 5 (editable, guardado)" "$(ev "(document.querySelector('[data-testid=estadistica-jugador-slot-5]')||{textContent:''}).textContent.trim()==='5'")"
check "slot 8 muestra el dorsal 8" "$(ev "(document.querySelector('[data-testid=estadistica-jugador-slot-8]')||{textContent:''}).textContent.trim()==='8'")"

echo "=== 4 · PRIMERA ACCIÓN DEL MOCK: Duelos - Ganados - Zona 4 - Jugador 5 ==="
click "[data-testid=estadistica-jugador-slot-5]"
sleep 0.3
click "[data-testid=estadistica-zona-4]"
sleep 0.3
check "zona 4 queda activa" "$(ev "(document.querySelector('[data-testid=estadistica-zona-activa]')||{textContent:''}).textContent.includes('Zona 4')")"
click "[data-testid=estadistica-accion-DUELOS]"
waitfor "document.querySelectorAll('[data-testid^=estadistica-linea-]').length >= 1" 10
sleep 0.6
click "[data-testid=estadistica-comp-GANADOS]"
sleep 0.8
check "línea EXACTA del mock: «Duelos - Ganados - Zona 4 - Jugador 5»" "$(LINEA_CON "duelos - ganados - zona 4 - jugador 5")"
check "fila abierta marcada (hint + completar)" "$(ev "!!document.querySelector('[data-testid=estadistica-abierta-hint]')")"

echo "=== 5 · PERSISTENCIA: la fila sobrevive a la recarga (API + BD) ==="
$AB open "$BASE/dashboard/estadisticas" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=estadistica-root]')" 25
sleep 1
pick_partido >/dev/null 2>&1
waitfor "document.querySelectorAll('[data-testid^=estadistica-linea-]').length >= 1" 10
sleep 0.5
check "la fila del mock sigue en el registro tras recargar" "$(LINEA_CON "duelos - ganados - zona 4 - jugador 5")"

echo "=== 6 · COMPLEMENTOS toggleables sobre la fila reabierta ==="
click "[data-testid^=estadistica-linea-]"
sleep 0.4
check "fila reabierta (hint visible)" "$(ev "!!document.querySelector('[data-testid=estadistica-abierta-hint]')")"
click "[data-testid=estadistica-comp-GANADOS]"
sleep 0.8
check "repetir GANADOS lo QUITA (corrección al toque): «Duelos - Zona 4 - Jugador 5»" "$(LINEA_CON "duelos - zona 4 - jugador 5")"
click "[data-testid=estadistica-comp-GANADOS]"
sleep 0.8
check "repetir GANADOS lo VUELVE A PONER" "$(LINEA_CON "duelos - ganados - zona 4 - jugador 5")"

echo "=== 7 · SEGUNDA ACCIÓN DEL MOCK: Pérdidas - Error decisión - Zona 6 - Jugador 8 ==="
click "[data-testid=estadistica-accion-PERDIDAS]"
waitfor "document.querySelectorAll('[data-testid^=estadistica-linea-]').length >= 2" 10
sleep 0.6
click "[data-testid=estadistica-comp-ERROR_DECISION]"
sleep 0.6
click "[data-testid=estadistica-zona-6]"
sleep 0.6
click "[data-testid=estadistica-jugador-slot-8]"
sleep 0.8
check "línea EXACTA del mock: «Pérdidas - Error decisión - Zona 6 - Jugador 8»" "$(LINEA_CON "pérdidas - error decisión - zona 6 - jugador 8")"

echo "=== 8 · EQUIPO A/R + FILTROS compartidos ==="
click "[data-testid=estadistica-equipo-a]"
sleep 0.3
click "[data-testid=estadistica-accion-RECUPERACIONES]"
waitfor "document.querySelectorAll('[data-testid^=estadistica-linea-]').length >= 3" 10
sleep 0.8
check "RECUPERACIONES registrada con punto AMARILLO (equipo A)" "$(ev "(()=>{const ls=Array.from(document.querySelectorAll('[data-testid^=estadistica-linea-]'));const l=ls.find(x=>x.textContent.toLowerCase().includes('recuperaciones'));if(!l)return false;const dot=l.querySelector('span');return !!dot&&dot.getAttribute('style').includes('rgb(247, 227, 77)')})()")"
click "[data-testid=estadistica-filtro-equipo-R]"
sleep 0.6
check "filtro R: el registro filtra (0 de 3)" "$(ev "(()=>{const c=document.querySelector('[data-testid=estadistica-registro] p, [data-testid=estadistica-registro] span');const ls=document.querySelectorAll('[data-testid^=estadistica-linea-]').length;return ls===0})()")"
click "[data-testid=estadistica-filtro-equipo-TODOS]"
sleep 0.6
click "[data-testid=estadistica-filtro-RECUPERACIONES]"
sleep 0.6
check "filtro por tipo: solo la recuperaciones (1 de 3)" "$([ "$(lineas)" = "1" ] && echo 1)"
click "[data-testid=estadistica-filtro-todas]"
sleep 0.6
check "filtro Todas: 3 líneas" "$([ "$(lineas)" = "3" ] && echo 1)"

echo "=== 9 · CRONO: INICIAR/PAUSAR/reinicio + TRAMO automático ==="
click "[data-testid=estadistica-iniciar]"
sleep 3
CRONO=$(ev "(document.querySelector('[data-testid=estadistica-crono]')||{textContent:'x'}).textContent")
check "crono corre (≠ 00:00:00): $CRONO" "$([ "$CRONO" != "x" ] && ! echo "$CRONO" | rg -q "00:00:00" && echo 1)"
check "TRAMO automático 0 A 15 con el crono corriendo" "$(ev "(document.querySelector('[data-testid=estadistica-tramo]')||{textContent:''}).textContent.includes('0 A 15')")"
click "[data-testid=estadistica-iniciar]"
click "[data-testid=estadistica-crono-reset]"
sleep 0.8
check "reinicio: crono a 00:00:00 y tramo «—»" "$(ev "(document.querySelector('[data-testid=estadistica-crono]')||{textContent:''}).textContent.includes('00:00:00')&&(document.querySelector('[data-testid=estadistica-tramo]')||{textContent:''}).textContent.includes('—')")"
click "[data-testid=estadistica-periodo-D1]"
sleep 0.4
check "DESCUENTO 1 fijable a mano" "$(ev "(document.querySelector('[data-testid=estadistica-tramo]')||{textContent:''}).textContent.includes('DESCUENTO 1')")"
click "[data-testid=estadistica-periodo-D1]"
sleep 0.4

echo "=== 10 · HEAT MAP: matices de color por zona (solo lectura) ==="
click "[data-testid=estadistica-heat]"
sleep 0.8
check "heat-zona-4 con su contador (1 duelo)" "$(ev "(document.querySelector('[data-testid=estadistica-heat-zona-4]')||{textContent:'x'}).textContent.trim()==='1'")"
check "matiz rojo en la zona caliente" "$(ev "(()=>{const z=document.querySelector('[data-testid=estadistica-zona-4]');return !!z&&!!z.getAttribute('style')&&z.getAttribute('style').includes('rgba(198, 47, 50')})()")"
click "[data-testid=estadistica-zona-9]"
sleep 0.4
check "en heat map el campo NO registra (solo lectura)" "$(ev "!document.querySelector('[data-testid=estadistica-heat-zona-9]')")"
click "[data-testid=estadistica-heat]"
sleep 0.6

echo "=== 11 · GRÁFICOS: paneles del registro filtrado ==="
click "[data-testid=estadistica-graficos]"
waitfor "document.querySelectorAll('[data-testid=estadistica-graficos-panel] svg').length >= 2" 15
check "panel de gráficos montado" "$(ev "!!document.querySelector('[data-testid=estadistica-graficos-panel]')")"
check "gráficos recharts dibujados (≥2 svg)" "$(ev "document.querySelectorAll('[data-testid=estadistica-graficos-panel] svg').length >= 2")"
check "los 4 títulos de paneles presentes" "$(ev "(()=>{const p=document.querySelector('[data-testid=estadistica-graficos-panel]');if(!p)return false;const t=p.textContent;return t.includes('Acciones por tipo')&&t.includes('Ganados vs perdidos')&&t.includes('Por tramo de partido')&&t.includes('Por jugador')})()")"
click "[data-testid=estadistica-graficos]"
sleep 0.5

echo "=== 12 · PLANTILLA: rellena los botones con los dorsales del equipo ==="
click "[data-testid=estadistica-jugadores-plantilla]"
sleep 0.6
check "plantilla cargada: al menos 1 botón con dorsal real" "$(ev "(()=>{const slots=Array.from(document.querySelectorAll('[data-testid^=estadistica-jugador-slot-]'));return slots.some(s=>s.tagName==='INPUT'?(s.value.trim()!==''&&s.value.trim()!=='—'):(s.textContent.trim()!=='—'&&s.textContent.trim()!==''))})()")"
click "[data-testid=estadistica-jugadores-editar]"
sleep 0.4
check "dorsales de plantilla visibles tras salir del modo edición" "$(ev "(()=>{const slots=Array.from(document.querySelectorAll('[data-testid^=estadistica-jugador-slot-]'));return slots.some(s=>s.textContent.trim()!=='—'&&s.textContent.trim()!=='')})()")"

echo "=== 13 · ✕ por fila + auto-limpieza (BD como estaba) ==="
for i in $(seq 1 12); do
  N=$(lineas)
  [ "$N" = "0" ] && break
  $AB eval "(()=>{const b=document.querySelector('[data-testid^=estadistica-borrar-]');if(!b)return 'no';b.click();return 'ok'})()" >/dev/null 2>&1
  sleep 0.7
done
check "todas las filas borradas desde el registro" "$([ "$(lineas)" = "0" ] && echo 1)"
export DATABASE_URL="$DBURL"; node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
(async()=>{
  const del=await p.match.deleteMany({where:{opponent:'$RIVAL'}});
  const resto=await p.statAction.count();
  console.log('partidos de prueba eliminados:', del.count, '· statAction restantes:', resto);
  await p.\$disconnect();
})().catch(e=>{console.error(e.message);process.exit(1)})" 2>&1 | tail -1
STATREST=$(export DATABASE_URL="$DBURL"; node -e "
const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
p.statAction.count().then(c=>{console.log(c);p.\$disconnect()})" 2>/dev/null)
check "BD limpia (0 filas statAction)" "$([ "$STATREST" = "0" ] && echo 1)"
$AB eval "(()=>{try{localStorage.removeItem('estadistica-jugadores-')}catch(e){};return 'ok'})()" >/dev/null 2>&1

echo "=== 14 · ESTADÍSTICAS DENTRO DE PARTIDOS (?tab=estadisticas, la MISMA vista) ==="
# El míster (23-12-2026): «la has sacado otra vez afuera, tiene que estar
# dentro de partidos y tiene que estar en cada partdo en el boton
# estadistica. al pinchar se tiene que abrir la estadistica justo y
# exactamente igual al que esta fuera en el indice».
$AB open "$BASE/dashboard/matches?tab=estadisticas" >/dev/null 2>&1
waitfor "document.querySelector('[data-testid=estadistica-root]')" 25
sleep 1.5
check "la pestaña «Estadísticas» de Partidos monta LA MISMA pizarra (estadistica-root)" "$(ev "!!document.querySelector('[data-testid=estadistica-root]')")"
check "DENTRO de Partidos: EXACTA a la del índice (4 KPIs + pizarra + paneles, NADA fuera)" "$(ev "(()=>{const t=document.body.textContent||'';return t.includes('Balance (V-E-D)')&&t.includes('Goles (GF - GC)')&&t.includes('Reparto de goles')&&t.includes('Plantilla activa')&&t.includes('Pulso vestuario')&&t.includes('Ejecución / Carga')})()")"
check "barra de vistas «Partidos | Análisis previo | Análisis partido | Estadísticas | Pizarra» con la activa" "$(ev "(()=>{const nav=document.querySelector('nav[aria-label=\"Vistas de Partidos\"]');if(!nav)return false;const links=Array.from(nav.querySelectorAll('a'));return links.some(l=>l.getAttribute('href')==='/dashboard/matches')&&links.some(l=>l.getAttribute('href')==='/dashboard/matches?tab=analisis&modo=previo')&&links.some(l=>l.getAttribute('href')==='/dashboard/matches?tab=analisis&modo=partido')&&links.some(l=>l.getAttribute('href')==='/dashboard/matches?tab=pizarra')&&links.some(l=>l.getAttribute('href')==='/dashboard/matches?tab=estadisticas'&&l.getAttribute('aria-current')==='page')})()")"
check "el menú lateral SIN «Estadísticas», SIN «Análisis» y SIN «Pizarra Táctica» (4 entradas: Plantilla, Planificación, Tareas, Partidos — «Calendario» pasó por «Entreno» y queda en «Planificación» por el míster: «cambiar entreno por planificacion en el indice izquierdo»)" "$(ev "(()=>{const nav=document.querySelector('nav[aria-label=\"Navegación principal\"]');if(!nav)return false;const t=nav.textContent||'';return t.includes('Partidos')&&t.includes('Plantilla')&&t.includes('Planificación')&&t.includes('Tareas')&&!t.includes('Pizarra Táctica')&&!t.includes('Calendario')&&!t.includes('Hoy')&&!t.includes('Entreno')&&!t.includes('Estadísticas')&&!t.includes('Análisis')})()")"
check "el selector de partido del board también vive dentro (mismo componente)" "$(ev "!!document.querySelector('[data-testid=estadistica-partido]')")"
$AB open "$BASE/dashboard/estadisticas" >/dev/null 2>&1
sleep 1.5
check "la ruta externa /dashboard/estadisticas sigue montando exactamente igual" "$(ev "(()=>{const t=document.body.textContent||'';return !!document.querySelector('[data-testid=estadistica-root]')&&t.includes('Balance (V-E-D)')&&t.includes('Reparto de goles')&&t.includes('Plantilla activa')})()")"

echo "=== 15 · capturas (móvil + desktop) ==="
sleep 0.5
$AB screenshot /tmp/estadistica-movil.png >/dev/null 2>&1 && ok "captura móvil (pizarra completa)"
$AB set viewport 1440 900 >/dev/null 2>&1
sleep 1
$AB screenshot /tmp/estadistica-desktop.png >/dev/null 2>&1 && ok "captura desktop (pizarra a ancho completo)"
python3 - <<'EOF'
from PIL import Image
bad = []
for p in ["/tmp/estadistica-movil.png", "/tmp/estadistica-desktop.png"]:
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

$AB close >/dev/null 2>&1 || true
echo ""
echo "=============================="
echo "RESULTADO: PASS=$PASS FAIL=$FAIL  ($BASE)"
[ "$FAIL" = "0" ] && echo "PIZARRA DE ESTADÍSTICA VERDE ✓" || echo "PIZARRA DE ESTADÍSTICA CON FALLOS"
exit "$FAIL"
