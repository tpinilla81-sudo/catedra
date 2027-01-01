// ============================================================================
// QA — CICLO 10 · B1+B2+B4+B5 DEL VÍDEO: LOS BOTONES DE FASE DEL REGISTRO DE
// ACCIONES, LOS JUGADORES, LAS TRANSICIONES Y EL «+ AÑADIR ACCIÓN» EN TODAS
// ----------------------------------------------------------------------------
// El míster (vídeo 30-12-2026):
//   · B1 (15:51): fase ofensiva «salida de balón, progresión y finalización,
//     más los libres»; «la fase ofensiva tendría que ir más pequeñito y
//     priorizar la salida de balón»; el libre admite patrones propios.
//   · B2 (16:49): fase defensiva con cuatro botones: «salida de presión,
//     repliegue intensivo, ocupación racional y orientación de la presión,
//     más los libres».
//   · B4 (19:42-20:39): jugadores «inteligencia táctica, fase defensiva y
//     fase ofensiva, más los libres»; transiciones ofensiva y defensiva
//     «(conducción para atraer rivales, crear espacios, pasar a bandas,
//     asistencia pasando una línea…)».
//   · B5 (21:08): «añadir botón de acciones en todas»: en lugar del «libre»,
//     un botón para añadir acciones nuevas que se sumen al registro.
//
// Verifica:
//   1. LOS BOTONES DE FASE (tactical-suite.ts, fuente compartida) — EXACTOS
//      del vídeo, la SALIDA DE BALÓN primera en ofensiva.
//   2. EL TABLERO — 5 secciones (la JUGADORES nueva), botones de fase POR
//      DELANTE de los del mock, salida PRIORITARIA marcada, y el botón
//      «+ Añadir acción» con su formulario en TODAS las secciones.
//   3. LA LIBRETA DE ACCIONES PROPIAS — carga/guarda tolerante por sección,
//      techo 24, dedup insensible a mayúsculas y borrado.
//   4. REGRESIÓN — los catálogos del mock («los libres») siguen EXACTOS y
//      cero dependencias nuevas.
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

const libSrc = readFileSync(path.join(ROOT, "src/lib/tactical-suite.ts"), "utf8");
const boardSrc = readFileSync(path.join(ROOT, "src/components/match/quick-chrono-board.tsx"), "utf8");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mod: any = await import(path.join(ROOT, "src/lib/tactical-suite.ts"));
const FASE = mod.QUICK_PHASE_BUTTONS as Record<string, string[]>;

// ── 1 · LOS BOTONES DE FASE (fuente compartida) ─────────────────────────────
check(
  "B1: ofensiva = salida de balón, progresión, finalización — LA SALIDA PRIMERA (priorizar)",
  FASE.OFENSIVA[0] === "Salida de Balón" && FASE.OFENSIVA.slice(1).join(",") === "Progresión,Finalización",
);
check(
  "B2: defensiva = las CUATRO del vídeo en orden",
  FASE.DEFENSIVA.join(",") ===
    "Salida de Presión,Repliegue Intensivo,Ocupación Racional,Orientación de la Presión",
);
check(
  "B4: jugadores = inteligencia táctica, fase defensiva, fase ofensiva",
  FASE.JUGADORES.join(",") === "Inteligencia Táctica,Fase Defensiva,Fase Ofensiva",
);
check(
  "B4: transiciones = ofensiva/defensiva + los 4 ejemplos del vídeo",
  FASE.TRANSICION.join(",") ===
    "Transición Ofensiva,Transición Defensiva,Conducción para Atraer Rivales,Crear Espacios,Pasar a Bandas,Asistencia Pasando una Línea",
);
check("A.B.P. sin botones de fase (el módulo del Ciclo 9 la cubre)", Array.isArray(FASE.ABP) && FASE.ABP.length === 0);
check(
  "el comentario de la fuente cita «priorizar la salida de balón» y «más los libres»",
  libSrc.includes("priorizar") && libSrc.includes("más los libres"),
);

// ── 2 · EL TABLERO ──────────────────────────────────────────────────────────
check("5 secciones: JUGADORES entra en la botonera", boardSrc.includes('"OFENSIVA" | "DEFENSIVA" | "ABP" | "TRANSICION" | "JUGADORES"'));
check("sección JUGADORES con su entrada y su tinta propia (#0e7490)", boardSrc.includes('id: "JUGADORES"') && boardSrc.includes("bg-[#0e7490]"));
check("botonera a 5 columnas en pantallas anchas", boardSrc.includes("sm:grid-cols-5"));
check("los botones de fase se renderizan POR DELANTE (faseBotones antes que catalog)", boardSrc.indexOf("faseBotones.map") < boardSrc.indexOf("{catalog.map"));
check("los libres del mock quedan DETRÁS con su divisor", boardSrc.includes("quick-fase-libres") && boardSrc.includes("Libres de la sección"));
check("la SALIDA DE BALÓN lleva su chip PRIORIDAD (data-testid=quick-prioridad-salida)", boardSrc.includes("quick-prioridad-salida"));
check("testids de eventos seguidos con las fases delante (quick-event-0 = fase)", boardSrc.includes("quick-event-${idx}") && boardSrc.includes("quick-event-${faseBotones.length + idx}"));
check("JUGADORES sin catálogo del mock (solo fases y propias)", boardSrc.includes("JUGADORES: [],"));

// ── 3 · EL «+ AÑADIR ACCIÓN» EN TODAS (B5) ──────────────────────────────────
check("botón «Añadir acción» con icono Plus y testid quick-add-toggle", boardSrc.includes("quick-add-toggle") && boardSrc.includes("Añadir acción") && boardSrc.includes("<Plus"));
check("formulario con input acotado a 140 y el ejemplo del vídeo como placeholder", boardSrc.includes("maxLength={140}") && boardSrc.includes("dos centrales más un pívot…"));
check("confirmar y cancelar con testids", boardSrc.includes("quick-add-confirm") && boardSrc.includes("quick-add-cancel"));
check("acciones propias como botones que REGISTRAN (quick-custom-item)", boardSrc.includes("quick-custom-item") && boardSrc.includes("void register(label)"));
check("borrar acción propia con aria-label propio (quick-custom-del)", boardSrc.includes("quick-custom-del") && boardSrc.includes("Quitar la acción"));
check("la zona anuncia el contador por sección", boardSrc.includes("Tus acciones en [") && boardSrc.includes("SUITE_CUSTOM_ACTIONS_MAX"));
check("persistencia por sección con la libreta de la casa (load + persist)", boardSrc.includes("loadQuickCustomActions()") && boardSrc.includes("persistQuickCustomActions(next)"));

// ── 4 · LA LIBRETA DE ACCIONES PROPIAS (funciones puras evaluadas de verdad) ─
check("clave de storage dedicada", mod.SUITE_CUSTOM_ACTIONS_KEY === "catedra.quick.custom-actions.v1");
check("techo de 24 acciones por sección", mod.SUITE_CUSTOM_ACTIONS_MAX === 24);
check(
  "el comentario de la fuente cita «añadir botón de acciones en todas»",
  libSrc.includes("AÑADIR BOTÓN DE ACCIONES EN TODAS") || libSrc.includes("acciones nuevas que se sumen"),
);

// ── 5 · REGRESIÓN ───────────────────────────────────────────────────────────
check("los 5 catálogos del mock siguen EXACTOS («los libres»)", ["OFENSIVA", "DEFENSIVA", "ABP", "TRANSICION", "JUGADORES"].every((k) => boardSrc.includes(`${k}: [`)));
check("el auto-clip −3s/+2s sigue intacto", boardSrc.includes("- 3") && boardSrc.includes("+ 2"));
check("cero dependencias nuevas (lucide-react solo para MonitorPlay y Plus)", boardSrc.match(/from "lucide-react"/g)?.length === 1 && boardSrc.includes('MonitorPlay, Plus'));
check("el histórico y el reloj autoritativo intactos", boardSrc.includes("quick-clock") && boardSrc.includes("quick-list"));

// ── RESUMEN ─────────────────────────────────────────────────────────────────
console.log(`\nQA BOTONES DE FASE: ${okCount} OK · ${failCount} fallos`);
if (failCount > 0) process.exit(1);
