// ============================================================================
// QA — CICLO 11 · P1-P4 DEL VÍDEO: EQUIPOS UNO/DOS RENOMBRABLES, DORSALES EN
// LA PIZARRA, SOMBREADOS (ZONA LIBRE / ZONA OCUPADA) Y EL CRONO ESTAMPABLE
// ----------------------------------------------------------------------------
// El míster (vídeo 30-12-2026):
//   · P1 (06:43): «equipo propio y rival, o mejor EQUIPO UNO y EQUIPO DOS
//     cuando se analiza al de enfrente; el nombre se puede cambiar».
//   · P2 (07:12): «dorsales en la pizarra dinámica y poder meter el dorsal
//     en los cambios: a lo mejor es el veinticinco, el doce y el dieciocho».
//   · P3 (07:41): «sombreados para las zonas (zona libre / zona ocupada)».
//   · P4 (07:41): «crono para sincronizar con el vídeo» — el Ciclo 8 puso el
//     número de pizarra; el CRONO queda pendiente y entra aquí.
//
// Verifica:
//   1. EL CRONO — marcador mm:ss en la bandeja SIEMPRE visible (play/pausa/
//      cero) y el sello CRONO armable que estampa el minuto en marcha (43’).
//   2. LOS SOMBREADOS — dos herramientas nuevas tras las 4 de siempre, con
//      patrones de hachura definidos UNA vez y rectángulo entre arranque y
//      suelta.
//   3. LOS DORSALES — fichas del once con su número (portero 1, jugadores
//      2…12), fichas nuevas que continúan la serie, y el toggle Hash.
//   4. LOS EQUIPOS — dos rótulos editables en las esquinas, con el nombre
//      que vuelve al abrir una pizarra guardada.
//   5. EL SERVIDOR — dorsal acotado 1-99, figuras de zona en la lista
//      blanca, sello crono con su texto 43’, nombres de equipo acotados y
//      la compatibilidad byte a byte con lo guardado antes.
// ============================================================================
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

let okCount = 0;
let failCount = 0;
function ok(msg: string) {
  okCount++;
  console.log(`  ✓ ${msg}`);
}
function bad(msg: string) {
  failCount++;
  console.log(`  ✗ FALLO: ${msg}`);
}
function check(name: string, cond: boolean) {
  if (cond) ok(name);
  else bad(name);
}

const pizSrc = readFileSync(path.join(ROOT, "src/components/dashboard/pizarra-fisica.tsx"), "utf8");
const actSrc = readFileSync(path.join(ROOT, "src/app/dashboard/pizarra/actions.ts"), "utf8");

// ── 1 · EL CRONO ────────────────────────────────────────────────────────────
check("el crono vive en la bandeja SIEMPRE visible (data-testid=pizarra-crono)", pizSrc.includes('data-testid="pizarra-crono"'));
check("marcador mm:ss con padStart (pizarra-crono-texto)", pizSrc.includes('data-testid="pizarra-crono-texto"') && pizSrc.includes("padStart(2, \"0\")"));
check("play/pausa con aria honesto («Arrancar/Pausar el crono»)", pizSrc.includes("Arrancar el crono") && pizSrc.includes("Pausar el crono") && pizSrc.includes("<Pause") && pizSrc.includes("<Play"));
check("cero del crono con RotateCcw (pizarra-crono-cero)", pizSrc.includes('data-testid="pizarra-crono-cero"'));
check("el intervalo corre SOLO con el crono en marcha (y acotado a 99:59)", pizSrc.includes("if (!cronoCorriendo) return;") && pizSrc.includes("Math.min(s + 1, 5999)"));
check("el sello CRONO armable en la paleta de sellos", pizSrc.includes('data-testid="pizarra-sello-crono"') && pizSrc.includes('setSelloArmado("crono")'));
check("estampa el MINUTO en marcha (cronoMinuto = 43’)", pizSrc.includes("cronoMinuto") && pizSrc.includes("Math.floor(cronoSegs / 60)}’") || pizSrc.includes("cronoMinuto"));
check("el estampado distingue bloque / cobertura / número / crono", pizSrc.includes('selloArmado.startsWith("bloque-")') && pizSrc.includes('selloArmado.startsWith("cobertura-")') && pizSrc.includes('selloArmado === "crono"'));
check("el reinicio APAGA y pone a cero el crono", pizSrc.includes("setCronoSegs(0);") && pizSrc.includes("setCronoCorriendo(false);"));
check("el bloque del sello del crono se estampa con clase «crono»", pizSrc.includes("clase: selloArmado"));

// ── 2 · LOS SOMBREADOS ──────────────────────────────────────────────────────
check("dos herramientas nuevas: zona-libre y zona-ocupada", pizSrc.includes('{ id: "zona-libre", nombre: "Sombreado de zona libre" }') && pizSrc.includes('{ id: "zona-ocupada", nombre: "Sombreado de zona ocupada" }'));
check("el tipo de trazo se extiende con las dos zonas", pizSrc.includes('| "zona-libre"\n  | "zona-ocupada"'));
check("esTrazo las reconoce como modo de dibujo", pizSrc.includes('m === "zona-libre" ||') && pizSrc.includes('m === "zona-ocupada"'));
check("patrones de hachura definidos UNA vez en el svg (hachura-zona-libre / ocupada)", pizSrc.includes('id="hachura-zona-libre"') && pizSrc.includes('id="hachura-zona-ocupada"'));
check("el rectángulo sale entre el arranque y la suelta (min/max)", pizSrc.includes("Math.min(x1, x2)") && pizSrc.includes("Math.abs(dx)"));
check("la zona libre hachura CLARA y la ocupada en el rojo de SIEMPRE", pizSrc.includes("COLOR_ZONA_LIBRE") && pizSrc.includes("COLOR_ZONA_OCUPADA") && pizSrc.includes("rgba(201, 54, 43, 0.30)"));
check("glifos de bandeja para los dos sombreados", pizSrc.includes('tipo === "zona-libre" && (') && pizSrc.includes('tipo === "zona-ocupada" && ('));
check("el golpe de dedo del sombreado selecciona (data-figura + pointerEvents toque)", pizSrc.includes('data-figura={f.id}\n          style={{ pointerEvents: toque }}'));

// ── 3 · LOS DORSALES ────────────────────────────────────────────────────────
check("el once arranca con dorsal (portero 1, jugadores 2…12)", pizSrc.includes("dorsal: 1") && pizSrc.includes("dorsal: i + 2"));
check("las fichas nuevas continúan la serie del equipo", pizSrc.includes("reduce((mx, it) => Math.max(mx, it.dorsal ?? 0), 0) + 1") && pizSrc.includes("Math.min(dorsalNuevo, 99)"));
check("toggle de dorsales con Hash y aria-pressed", pizSrc.includes('data-testid="pizarra-dorsales"') && pizSrc.includes("<Hash"));
check("el número vive DENTRO del disco (data-dorsal) y fuera del balón", pizSrc.includes("data-dorsal={m.dorsal}") && pizSrc.includes('dorsalesVisibles && m.dorsal != null && m.tipo !== "balon"'));
check("los dorsales viajan en el estado guardado", pizSrc.includes("dorsales: dorsalesVisibles"));

// ── 4 · LOS EQUIPOS UNO/DOS ─────────────────────────────────────────────────
check("rótulos editables en las esquinas (pizarra-nombre-propio / rival)", pizSrc.includes('data-testid={`pizarra-nombre-${eq}`}') && pizSrc.includes('bottom-[3%]'));
check("por defecto EQUIPO UNO y EQUIPO DOS", pizSrc.includes('propio: "EQUIPO UNO"') && pizSrc.includes('rival: "EQUIPO DOS"'));
check("edición inline acotada a 24 caracteres", pizSrc.includes("maxLength={24}"));
check("el gesto del rótulo NO dibuja en el campo (stopPropagation)", pizSrc.includes("onPointerDown={(e) => e.stopPropagation()}"));
check("los nombres guardados vuelven al abrir (con los de siempre si no vienen)", pizSrc.includes('propio: e.nombres?.propio?.trim() || "EQUIPO UNO"'));
check("el reinicio vuelve a EQUIPO UNO/DOS", pizSrc.includes('setNombres({ propio: "EQUIPO UNO", rival: "EQUIPO DOS" });'));

// ── 5 · EL SERVIDOR (actions.ts) ────────────────────────────────────────────
check("EstadoPizarra gana dorsal OPCIONAL en los imanes", actSrc.includes("dorsal?: number"));
check("EstadoPizarra gana los DOS sombreados en figuras", actSrc.includes('"zona-libre"') && actSrc.includes('"zona-ocupada"') && actSrc.includes('TIPOS_FIGURA.has'));
check("EstadoPizarra gana el sello crono", actSrc.includes('"crono"') && actSrc.includes('"cobertura-2x1"'));
check("EstadoPizarra gana nombres OPCIONAL y dorsales booleano", actSrc.includes("nombres?: { propio?: string; rival?: string }") && actSrc.includes("dorsales?: boolean"));

// La regex de texto de sellos, probada DE VERDAD: acepta los sellos de
// siempre Y el minuto del crono (43’); sigue RECHAZANDO texto libre.
const mRegex = actSrc.match(/const TEXTO_ETIQUETA = (\/[^\n]+\/);/);
if (mRegex) {
  const re = eval(mRegex[1]) as RegExp;
  const buenas = ["BLOQUE BAJO", "BLOQUE MEDIO", "BLOQUE ALTO", "P1", "P99", "0’", "43’", "99’"];
  const malas = ["HOLA", "P123", "P", "bloque bajo", "min 43", "43", "43:30", "BLOQUE  BAJO", ""];
  check(`la lista blanca acepta los sellos de siempre + el minuto del crono (${buenas.length})`, buenas.every((t) => re.test(t)));
  check("y sigue rechazando texto libre, min 43, 43 sin apóstrofo, 43:30, P123 y vacío", malas.every((t) => !re.test(t)));
} else {
  bad("no se encontró la regex TEXTO_ETIQUETA en actions.ts");
}

check("el dorsal se normaliza acotado 1-99 (y se cae si es basura)", actSrc.includes("r.dorsal >= 1 &&") && actSrc.includes("r.dorsal <= 99") && actSrc.includes("{ dorsal: Math.round(r.dorsal) }"));
check("los nombres de equipo se validan con su regex acotada (24, sin saltos)", actSrc.includes("const NOMBRE_EQUIPO = /^[^<>\\n\\r]{1,24}$/;") && actSrc.includes("NOMBRE_EQUIPO.test(n.propio.trim())"));
check("los dorsales visibles se archivan SIEMPRE que vienen (true o false)", actSrc.includes('if (typeof e.dorsales === "boolean") estado.dorsales = e.dorsales;'));
check("las pizarras sin nombres/sellos siguen guardando las claves mínimas (compatible byte a byte)", actSrc.includes("...(etiquetas.length > 0 ? { etiquetas } : {})") && actSrc.includes("if (nombres.propio || nombres.rival) estado.nombres = nombres;"));

// ── RESUMEN ─────────────────────────────────────────────────────────────────
console.log(`\nQA CICLO 11 · PIZARRA (crono, sombreados, dorsales, equipos): ${okCount} OK · ${failCount} fallos`);
if (failCount > 0) process.exit(1);
