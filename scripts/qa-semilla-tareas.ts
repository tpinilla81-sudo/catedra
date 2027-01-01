// ============================================================================
// QA — CICLO 7 · LA BASE DE DATOS DE TAREAS DE EJEMPLO (T vídeo 26:54-27:52)
// ----------------------------------------------------------------------------
// El míster (vídeo 30-12-2026): «tener una base de datos de tareas donde
// hayan al menos [algunas] de ejemplo, no muchas… que luego las meta el que
// tiene la aplicación: la construye y la meta aquí dentro».
//
// Verifica:
//   1. LA SEMILLA — 8 tareas REALES de la casa (títulos, objetivos, familias
//      de la taxonomía OFICIAL vigente, fases del modelo, jugadores,
//      duraciones y dimensiones), cargadas como tareas DEL CLUB (clubId +
//      createdById) — nada global que no se pueda borrar.
//   2. IDEMPOTENCIA — búsqueda insensible a mayúsculas sobre el catálogo
//      VISIBLE del tenant (propio + Cátedra) y salto de las que ya existen:
//      «si una ya existe con el mismo nombre, no se duplica».
//   3. LA ACCIÓN — guard honesto (sin club no se siembra), revalidación del
//      Taller y resultado NUNCA silencioso (toast con sembradas/yaEstaban).
//   4. LA VISTA — banner + botón con testids, gated por canWrite.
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

const actionsSrc = readFileSync(path.join(ROOT, "src/app/dashboard/library/actions.ts"), "utf8");

// ── 1 · LA SEMILLA: contenido real y completo ───────────────────────────────
const iniSemilla = actionsSrc.indexOf("const TAREAS_EJEMPLO");
const finSemilla = actionsSrc.indexOf("export async function sembrarTareasEjemplo");
const semilla = iniSemilla >= 0 && finSemilla > iniSemilla ? actionsSrc.slice(iniSemilla, finSemilla) : "";
check("el bloque TAREAS_EJEMPLO existe y es previo a la acción", semilla.length > 0);

const titulos = (semilla.match(/title: "([^"]+)"/g) || []).map((s) => s.slice(8, -1));
check("8 tareas de ejemplo (ni una más ni una menos)", titulos.length === 8);
check("las 8 cubren la casa: rondos · posesión · salida · 2 transiciones · bloque · SSG · A.B.P.", titulos.some((t) => t.toLowerCase().includes("rondo")) && titulos.some((t) => t.toLowerCase().includes("posesión")) && titulos.some((t) => t.toLowerCase().includes("salida")) && titulos.some((t) => t.toLowerCase().includes("presión tras pérdida")) && titulos.some((t) => t.toLowerCase().includes("robo")) && titulos.some((t) => t.toLowerCase().includes("bloque medio")) && titulos.some((t) => t.toLowerCase().includes("ssg")) && titulos.some((t) => t.toLowerCase().includes("a.b.p.")));

const familias = (semilla.match(/family: "([^"]+)"/g) || []).map((s) => s.slice(9, -1));
check("las 8 tienen familia", familias.length === 8);

// Familias contra la TAXONOMÍA OFICIAL real (import pura)
try {
  const tax = await import(path.join(ROOT, "src/lib/task-taxonomy.ts"));
  const ids = (tax.TASK_FAMILY_IDS ?? []) as string[];
  const canonical = tax.canonicalFamilyId as ((f: string) => string | null) | undefined;
  const todasValidas = familias.every((f) => ids.includes(f) || (canonical ? canonical(f) !== null : false));
  check(`las 8 familias existen en la taxonomía oficial vigente (${ids.length} tipos)`, ids.length >= 8 && todasValidas);
} catch (e) {
  bad(`no se pudo importar la taxonomía real: ${e}`);
}

const fases = semilla.match(/phases: \[([^\]]*)\]/g) || [];
const fasesValores = new Set(["OFFENSIVE", "DEFENSIVE", "OFF_TRANSITION", "DEF_TRANSITION", "SET_PIECE"]);
const fasesOk = fases.length === 8 && fases.every((f) => f.slice(f.indexOf("[") + 1, f.indexOf("]")).split(",").map((s) => s.trim().replace(/"/g, "")).filter(Boolean).every((v) => fasesValores.has(v)));
check("las 8 tienen fases del modelo (GamePhase) válidas", fasesOk);

const objetivos = (semilla.match(/objective:\s*\n\s*"/g) || []).length;
check("las 8 tienen objetivo en lenguaje de míster (sin vacíos)", objetivos === 8 && !semilla.includes('objective: ""'));
const duraciones = (semilla.match(/durationMin: (\d+)/g) || []).map((s) => Number(s.split(": ")[1]));
check("duraciones razonables (10-16 minutos)", duraciones.length === 8 && duraciones.every((d) => d >= 10 && d <= 16));
check("dimensiones del espacio donde toca (rondos 20×20, bloque 40×30; A.B.P. sin campo)", semilla.includes("space: [20, 20]") && semilla.includes("space: [40, 30]") && semilla.includes("space: null"));

// ── 2 · IDEMPOTENCIA + TENANT ────────────────────────────────────────────────
check("busca por título INSENSIBLE a mayúsculas antes de crear", semilla === "" ? false : (actionsSrc.includes('title: { in: titulos, mode: "insensitive" }') && actionsSrc.includes("yaHay.has(t.title.toLowerCase())")));
check("el catálogo visible del tenant: propio + Cátedra global", actionsSrc.includes("OR: [{ clubId }, { clubId: null }]"));
check("las tareas nacen DEL CLUB (clubId) y con autor (createdById: user.id)", actionsSrc.includes("clubId,\n        createdById: user.id,") || (actionsSrc.includes("clubId,") && actionsSrc.includes("createdById: user.id")));

// ── 3 · LA ACCIÓN: guard, campos y revalidación ──────────────────────────────
check("guard honesto: sin club no se siembra", actionsSrc.includes('"Las tareas de ejemplo se siembran en el Taller de un club."'));
check("campos obligatorios del modelo en el create (phases, teamSizes, etapasFormacion, nivel3Ids)", ["phases: t.phases", "teamSizes: []", "etapasFormacion: []", "nivel3Ids: []"].every((s) => actionsSrc.includes(s)));
check("intensidad MEDIA por defecto", actionsSrc.includes('intensity: "MEDIUM"'));
check("revalida el Taller tras sembrar (revalidateLibrary)", (() => { const posAccion = actionsSrc.indexOf("export async function sembrarTareasEjemplo"); const cola = actionsSrc.slice(posAccion); return cola.includes("revalidateLibrary();") && cola.indexOf("revalidateLibrary();") < cola.indexOf("return { ok: true, sembradas, yaEstaban };"); })());
check("resultado con conteo honesto (sembradas · yaEstaban)", actionsSrc.includes("{ ok: true; sembradas: number; yaEstaban: number }"));

// ── 4 · LA VISTA: banner y botón ─────────────────────────────────────────────
const viewSrc = readFileSync(path.join(ROOT, "src/components/library/tareas-factory-view.tsx"), "utf8");
check("la vista importa la acción de siembra", viewSrc.includes("sembrarTareasEjemplo") && viewSrc.includes('from "@/app/dashboard/library/actions"'));
check("banner + botón con testids (sembrar-tareas / btn-sembrar-tareas)", viewSrc.includes('data-testid="sembrar-tareas"') && viewSrc.includes('data-testid="btn-sembrar-tareas"'));
check("gated por canWrite (ANALYST no siembra)", viewSrc.includes("{canWrite && (") && viewSrc.includes("if (!canWrite) return;"));
check("botón con la etiqueta honesta («Sembrar las 8 de ejemplo»)", viewSrc.includes("Sembrar las 8 de ejemplo"));
check("resultado NUNCA silencioso (toast con sembradas · yaEstaban)", viewSrc.includes("sembradas} sembradas · ${res.yaEstaban} ya estaban"));
check("después de sembrar, refresca el árbol (router.refresh)", viewSrc.includes("router.refresh();"));
check("fallo visible (toast destructivo con el error)", viewSrc.includes('"No se pudo sembrar"'));
check("la copia dice la verdad: tuyas, editables, sin duplicar", viewSrc.includes("se siembran como TUYAS") && viewSrc.includes("no se duplica"));

console.log("\n════════════════════════════════════════");
console.log(`  QA SEMILLA DE TAREAS DE EJEMPLO (Ciclo 7): ${okCount} OK · ${failCount} fallos`);
console.log("════════════════════════════════════════");
process.exit(failCount === 0 ? 0 : 1);
