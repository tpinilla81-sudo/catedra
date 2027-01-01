// ============================================================================
// QA — CICLO 5 · EL PREVIO DEL PARTIDO, CON NÚMEROS (T del vídeo)
// ----------------------------------------------------------------------------
// El míster (vídeo 30-12-2026, [00:58] y [22:06–23:32]): «el previo, que sería
// lo típico: los goles, en qué minutos ha conseguido… la última ratio de
// resultados» · «las frecuencias de ataque: aquí atacamos veintiséis veces,
// aquí tres, aquí dos…» · «en los goles es importante saber en los minutos:
// si es al principio, pues porque no se entra bien en el partido; si es al
// final, a lo mejor es falta de concentración, ansiedad, falta de preparación
// física».
//
// Verifica:
//   1. LÓGICA PURA — tramoDeMinuto/lecturaDeTramo/conteoTramos/
//      frecuenciasDeTipos/faseRivalLabel importadas del componente REAL (bun):
//      tramos ≤15' / 16-74' / ≥75', lectura SOLO con goles en el tramo y con
//      las palabras del míster, frecuencias descendentes con etiqueta honesta.
//   2. PAGE (server) — el bloque previo solo en modo PREVIO con partido
//      válido, últimos 5 ANALYZED ANTES del kickoff de SU equipo (Tenant
//      Guard), goles con minuto, frecuencias de la pizarra, ratio de
//      resultados y scouting del rival; renderizado ENCIMA del tablón.
//   3. VISTA — las 4 secciones + vacío honesto + nota honesta de las
//      tarjetas (no hay registro de tarjetas: se dice tal cual) y cero texto
//      inventado (sin IA, sin predicciones).
//   4. DISEÑO — paleta del vestuario nocturno del análisis y cero
//      dependencias nuevas.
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

// ── 1 · LÓGICA PURA (import del TSX real) ───────────────────────────────────
try {
  const mod = await import(
    path.join(ROOT, "src/components/match/previo-partido-view.tsx")
  );
  const tramoDeMinuto = mod.tramoDeMinuto as (m: number) => string;
  const lecturaDeTramo = mod.lecturaDeTramo as (t: string) => string | null;
  const conteoTramos = mod.conteoTramos as (g: { minuto: number }[]) => Record<string, number>;
  const frecuenciasDeTipos = mod.frecuenciasDeTipos as (rows: { type: string }[]) => { tipo: string; etiqueta: string; count: number }[];
  const faseRivalLabel = mod.faseRivalLabel as (f: string) => string;

  check("tramo ≤15' es inicio (1' y 15')", tramoDeMinuto(1) === "inicio" && tramoDeMinuto(15) === "inicio");
  check("tramo 16-74' es centro", tramoDeMinuto(16) === "centro" && tramoDeMinuto(74) === "centro");
  check("tramo ≥75' es final (75' y 90')", tramoDeMinuto(75) === "final" && tramoDeMinuto(90) === "final");

  const li = lecturaDeTramo("inicio");
  const lf = lecturaDeTramo("final");
  check("lectura inicio con las palabras del míster («no se entra bien en el partido»)", !!li && li.includes("no se entra bien en el partido"));
  check("lectura final («falta de concentración, ansiedad o preparación física»)", !!lf && lf.includes("falta de concentración"));
  check("tramo central SIN lectura (no se inventa patrón de hora)", lecturaDeTramo("centro") === null);

  const t = conteoTramos([
    { minuto: 5 },
    { minuto: 12 },
    { minuto: 45 },
    { minuto: 80 },
    { minuto: 90 },
  ]);
  check("conteo de tramos: 2 inicio · 1 centro · 2 final", t.inicio === 2 && t.centro === 1 && t.final === 2);
  check("sin goles → los tres tramos a cero", JSON.stringify(conteoTramos([])) === JSON.stringify({ inicio: 0, centro: 0, final: 0 }));

  const f = frecuenciasDeTipos([
    { type: "BALL_LOSS" },
    { type: "BALL_LOSS" },
    { type: "BALL_LOSS" },
    { type: "GOAL_FOR" },
    { type: "ATTEMPTED_SHOT" },
    { type: "ATTEMPTED_SHOT" },
    { type: "RARO_NUEVO" },
  ]);
  check("frecuencias descendentes por conteo", f[0].count === 3 && f[0].tipo === "BALL_LOSS" && f[1].count === 2);
  check("etiquetas en lenguaje de míster (Pérdidas / Goles a favor / Remates)", f.some((x) => x.etiqueta === "Pérdidas") && f.some((x) => x.etiqueta === "Goles a favor") && f.some((x) => x.etiqueta === "Remates"));
  check("tipo desconocido cae con su código honesto", f.some((x) => x.tipo === "RARO_NUEVO" && x.etiqueta === "RARO_NUEVO"));

  check("fase del rival traducida (OFF_TRANSITION → Transición ofensiva)", faseRivalLabel("OFF_TRANSITION") === "Transición ofensiva" && faseRivalLabel("SET_PIECE") === "Balón parado");
  check("fase desconocida pasa tal cual (sin inventar)", faseRivalLabel("X_RARA") === "X_RARA");
} catch (e) {
  bad(`no se pudo importar la vista real para la lógica pura: ${e}`);
}

// ── 2 · PAGE (server): el bloque previo con Tenant Guard y ventana honesta ──
const pageSrc = readFileSync(path.join(ROOT, "src/app/dashboard/matches/page.tsx"), "utf8");

check("importa la vista del previo (PrevioPartidoView + frecuenciasDeTipos + DTO)", pageSrc.includes("PrevioPartidoView") && pageSrc.includes("frecuenciasDeTipos") && pageSrc.includes("type PrevioPartidoDTO"));
check("el bloque SOLO en modo previo con partido válido", pageSrc.includes('vista === "analisis" && modoAnalisis === "previo" && selValida'));
check("solo partidos ANALYZED del equipo (Tenant Guard teamId)", pageSrc.includes('status: "ANALYZED"') && pageSrc.includes("teamId: team.id"));
check("solo ANTES del kickoff de este partido (previo = pasado)", pageSrc.includes("kickoffAt: { lt: selValida.kickoffAt }"));
check("ventana de 5 partidos (take: 5)", pageSrc.includes("take: 5"));
check("goles con minuto de la pizarra (GOAL_FOR / GOAL_AGAINST con minute)", pageSrc.includes('e.type === "GOAL_FOR"') && pageSrc.includes('e.type === "GOAL_AGAINST"') && pageSrc.includes("e.minute != null"));
check("scouting del rival por nombre (opponentReport.findFirst)", pageSrc.includes("db.opponentReport.findFirst") && pageSrc.includes("opponentName: selValida.opponent"));
check("debilidades del rival por severidad descendente", pageSrc.includes('orderBy: { severity: "desc" }'));
check("el previo se renderiza SOLO en modo previo", pageSrc.includes('modoAnalisis === "previo" && previoDto'));
check("el previo va ENCIMA del tablón (antes del <LiveMatchBoard> del render)", pageSrc.indexOf("<PrevioPartidoView dto={previoDto}") < pageSrc.indexOf("<LiveMatchBoard\n"));

// ── 3 · VISTA: secciones, honestidad y cero invención ───────────────────────
const viewSrc = readFileSync(path.join(ROOT, "src/components/match/previo-partido-view.tsx"), "utf8");

check("raíz y testids de las 4 secciones + vacío", ["previo-partido-root", "previo-goles", "previo-frecuencias", "previo-resultados", "previo-rival", "previo-vacio"].every((t) => viewSrc.includes(`data-testid="${t}"`)));
check("títulos del vídeo: «El previo, con números» · «Los goles, en qué minuto» · «Las frecuencias de la pizarra»", viewSrc.includes("El previo, con números") && viewSrc.includes("Los goles, en qué minuto") && viewSrc.includes("Las frecuencias de la pizarra"));
check("títulos «La ratio de resultados» y «El rival (scouting)»", viewSrc.includes("La ratio de resultados") && viewSrc.includes("El rival (scouting)"));
check("chips de gol con minuto, a favor / en contra, rival y fecha", viewSrc.includes("min {g.minuto}") && viewSrc.includes('"a favor"') && viewSrc.includes('"en contra"') && viewSrc.includes("g.rival"));
check("tramos visibles: Inicio ≤15' / Centro / Final ≥75'", viewSrc.includes("Inicio ≤15") && viewSrc.includes("Final ≥75") && viewSrc.includes("Centro"));
check("la lectura SOLO aparece si el tramo tiene goles", viewSrc.includes("tramos[t] > 0 ? lecturaDeTramo(t) : null"));
check("vacío honesto cuando no hay nada", viewSrc.includes("Todavía no hay números para este previo") && viewSrc.includes("analiza un partido y este bloque despierta"));
check("vacíos honestos por sección (sin goles / sin toques / sin marcador / sin scouting)", viewSrc.includes("no dejaron goles con minuto") && viewSrc.includes("no tiene toques que contar") && viewSrc.includes("Sin marcadores cerrados aún") && viewSrc.includes("Sin scouting de"));
check("nota honesta de las tarjetas (no hay registro: se dice tal cual)", viewSrc.replace(/\s+/g, " ").includes("Las tarjetas no están en el registro de la pizarra de hoy"));
check("cero invención: sin IA, sin predicciones, sin porcentajes de victoria", !viewSrc.toLowerCase().includes("inteligencia artificial") && !viewSrc.includes("predicci") && !viewSrc.includes("% de victoria"));
check("salida y bloque del rival visibles con «sin anotar» honesto", viewSrc.includes("Salida: ") && viewSrc.includes("Bloque: ") && viewSrc.includes("sin anotar"));
check("debilidades con fase traducida y severidad /5", viewSrc.includes("faseRivalLabel(d.fase)") && viewSrc.includes("{d.severidad}/5"));

// ── 4 · DISEÑO: paleta del vestuario nocturno y cero dependencias nuevas ────
check("paleta del análisis (#0f2317 / #1c3a26 / #071509) intacta", ["#0f2317", "#1c3a26", "#071509"].every((c) => viewSrc.includes(c)));
const imports = (viewSrc.match(/from "[^"]+"/g) || []).map((s) => s.slice(6, -1));
check(`cero dependencias nuevas (${imports.length} import: lucide-react para los iconos)`, imports.length === 1 && imports[0] === "lucide-react");
const pageImports = (pageSrc.match(/from "@\/components\/match\/[^"]+"/g) || []);
check("la página solo añade el import del previo (módulo de la casa)", pageImports.some((i) => i.includes("previo-partido-view")));

console.log("\n════════════════════════════════════════");
console.log(`  QA PREVIO DEL PARTIDO (Ciclo 5): ${okCount} OK · ${failCount} fallos`);
console.log("════════════════════════════════════════");
process.exit(failCount === 0 ? 0 : 1);
