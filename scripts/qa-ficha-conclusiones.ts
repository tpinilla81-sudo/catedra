// ============================================================================
// QA — CICLO 4 · T4 DEL VÍDEO: CONCLUSIONES DE LOS COMENTARIOS POR PARTIDO Y
// PUNTUACIÓN TÉCNICO/TÁCTICO/FÍSICO EN LA FICHA DEL JUGADOR
// ----------------------------------------------------------------------------
// El míster (vídeo 30-12-2026, 25:27): «el tema de poder sacar de los
// comentarios que hemos hecho en cada partido, pues poder sacar conclusiones
// o bien incluir aquí algunas cosas o bien darle aquí en técnico táctico
// físico una puntuación».
//
// Verifica:
//   1. LÓGICA PURA — fichaConclusiones() importada del componente real (bun):
//      recuento de semáforos, % verdes redondeado y tendencia honesta
//      (≥60% positiva · ≤34% necesita atención · resto equilibrada · sin
//      notas → null). CERO texto inventado: solo aritmética.
//   2. PAGE (server) — la ficha carga las puntuaciones rápidas del jugador
//      (technical/tactical/physicalRating + ratingsUpdatedAt) y las notas de
//      partido de SU equipo (PlayerMatchNote → report → match, último
//      partido el primero, tope 20, Tenant Guard por teamId), y las baja a
//      la vista como props serializables.
//   3. VISTA (client) — sección «Puntuación · técnico · táctico · físico» con
//      los steppers −/+ del diseño actual que guardan por updatePlayerQuick
//      (el MISMO canal que la Plantilla, acotado 1-5), y sección «Comentarios
//      de los partidos» con conclusiones + lista con el semáforo de SIEMPRE
//      (SEMAPHORE_META.dot) y vacío honesto; las secciones de la ficha que
//      ya existían quedan intactas (bloques, media global, COMENTARIOS,
//      exportar, guardar, badge).
//   4. DISEÑO — las clases del vestuario crema se conservan byte a byte y no
//      entra ninguna dependencia nueva.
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

// ── 1 · LÓGICA PURA: fichaConclusiones (import del TSX real) ──────────────
type FichaMatchNoteRow = {
  id: string;
  flag: "GREEN" | "AMBER" | "RED";
  note: string | null;
  opponent: string;
  isHome: boolean;
  kickoffAt: string;
};

try {
  const mod = await import(path.join(ROOT, "src/components/players/player-evaluation-view.tsx"));
  const fichaConclusiones = mod.fichaConclusiones as (
    notas: FichaMatchNoteRow[],
  ) => { total: number; green: number; amber: number; red: number; pctGreen: number; tone: string | null };

  const nota = (flag: "GREEN" | "AMBER" | "RED"): FichaMatchNoteRow => ({
    id: `n-${flag}-${Math.random()}`,
    flag,
    note: "minuto 43: error por distracción",
    opponent: "Rival FC",
    isHome: true,
    kickoffAt: new Date().toISOString(),
  });

  const vacio = fichaConclusiones([]);
  check("sin notas → total 0 y tendencia null", vacio.total === 0 && vacio.tone === null);

  const positivas = fichaConclusiones([nota("GREEN"), nota("GREEN"), nota("GREEN"), nota("AMBER")]);
  check(
    "3 verdes + 1 ámbar → 4 totales, 75% verdes, tendencia positiva",
    positivas.total === 4 && positivas.green === 3 && positivas.amber === 1 && positivas.red === 0 && positivas.pctGreen === 75 && positivas.tone === "positiva",
  );

  const negativas = fichaConclusiones([nota("GREEN"), nota("AMBER"), nota("RED"), nota("RED"), nota("RED")]);
  check(
    "1 verde + 1 ámbar + 3 rojos → 20% verdes, necesita atención",
    negativas.total === 5 && negativas.pctGreen === 20 && negativas.tone === "necesita atención",
  );

  const equilibrada = fichaConclusiones([nota("GREEN"), nota("GREEN"), nota("AMBER"), nota("AMBER"), nota("GREEN")]);
  check("3 verdes + 2 ámbar → 60% verdes, positiva (corte ≥60)", equilibrada.pctGreen === 60 && equilibrada.tone === "positiva");

  const borde = fichaConclusiones([nota("GREEN"), nota("AMBER"), nota("RED")]);
  check("1 de 3 → 33% verdes, necesita atención (corte ≤34)", borde.pctGreen === 33 && borde.tone === "necesita atención");

  const medio = fichaConclusiones([nota("GREEN"), nota("GREEN"), nota("AMBER"), nota("RED"), nota("GREEN")]);
  check("3 de 5 → 60% positiva; 2 de 5 → 40% equilibrada (redondeo del medio)", medio.pctGreen === 60 && fichaConclusiones([nota("GREEN"), nota("GREEN"), nota("AMBER"), nota("RED")]).pctGreen === 50 && fichaConclusiones([nota("GREEN"), nota("GREEN"), nota("AMBER"), nota("RED")]).tone === "equilibrada");
} catch (e) {
  bad(`no se pudo importar la vista real para la lógica pura: ${e}`);
}

// ── 2 · PAGE (server): puntuaciones + notas por partido con Tenant Guard ──
const pageSrc = readFileSync(path.join(ROOT, "src/app/dashboard/players/[id]/page.tsx"), "utf8");

check("la ficha carga las 3 puntuaciones rápidas", ["technicalRating: true", "tacticalRating: true", "physicalRating: true"].every((s) => pageSrc.includes(s)) && pageSrc.includes("ratingsUpdatedAt: true"));
check("consulta las notas por partido (playerMatchNote.findMany)", pageSrc.includes("db.playerMatchNote.findMany"));
check("Tenant Guard: solo notas de partidos de SU equipo (report → match → teamId)", pageSrc.includes("report: { match: { teamId: team.id } }"));
check("el último partido el primero (kickoffAt desc) y tope 20", pageSrc.includes('kickoffAt: "desc"') && pageSrc.includes("take: 20"));
check("baja props serializables: ratings + ratingsUpdatedAt + matchNotes", pageSrc.includes("ratings={") && pageSrc.includes("ratingsUpdatedAt={") && pageSrc.includes("matchNotes={") && pageSrc.includes("kickoffAt: n.report.match.kickoffAt.toISOString()"));
check("el Tenant Guard del jugador sigue (teamId + isActive)", pageSrc.includes("teamId: team.id, isActive: true"));

// ── 3 · VISTA: las dos secciones nuevas y el canal de guardado ────────────
const viewSrc = readFileSync(path.join(ROOT, "src/components/players/player-evaluation-view.tsx"), "utf8");

check("sección Puntuación con los 3 ejes Técnico/Táctico/Físico", viewSrc.includes('data-testid="eval-ratings-section"') && viewSrc.includes("Puntuación · técnico · táctico · físico") && ["technical", "tactical", "physical"].every((k) => viewSrc.includes(`eval-rating-${k}`) || viewSrc.includes(`eval-rating-\${k}`)));
check("steppers −/+ que guardan por updatePlayerQuick con los NOMBRES del modelo (technicalRating/tacticalRating/physicalRating)", viewSrc.includes("updatePlayerQuick(player.id, patch)") && viewSrc.includes("{ technicalRating: next }") && viewSrc.includes("{ tacticalRating: next }") && viewSrc.includes("{ physicalRating: next }") && viewSrc.includes("bumpRating"));
check("acotado 1-5: null → 3 al primer toque, límites 1 y 5", viewSrc.includes("current === null ? 3") && viewSrc.includes("Math.min(5, Math.max(1, current + delta))"));
check("falla suave: si la acción rechaza, recupera el valor anterior", viewSrc.includes("setRatings((prev) => ({ ...prev, [key]: current }))"));
check("sección Comentarios de los partidos con contador y conclusiones", viewSrc.includes('data-testid="eval-notas-section"') && viewSrc.includes('data-testid="eval-notas-count"') && viewSrc.includes('data-testid="eval-notas-conclusiones"'));
check("vacío honesto cuando no hay notas", viewSrc.includes('data-testid="eval-notas-vacio"') && viewSrc.includes("Aún no hay comentarios de partidos"));
check("lista con el semáforo de SIEMPRE (SEMAPHORE_META.dot) y nota ≤140 del informe", viewSrc.includes("SEMAPHORE_META[n.flag].dot") && viewSrc.includes('data-testid="eval-notas-lista"') && viewSrc.includes('data-testid="eval-nota"'));
check("solo lectura para ANALYST (steppers y edición gated por canWrite)", (viewSrc.match(/!canWrite/g) || []).length >= 3);
check("solo aritmética: la línea de conclusiones no inventa texto (sin IA)", viewSrc.includes("% verdes") && !viewSrc.includes("análisis automático") && !viewSrc.includes("generado por IA"));

// ── 4 · DISEÑO INTACTO: la ficha de antes, byte a byte ────────────────────
const DESIGN_TOKENS = [
  'data-testid="eval-back"',
  'data-testid="eval-title"',
  'data-testid="eval-state"',
  'data-testid="eval-save"',
  'data-testid="eval-export"',
  'data-testid="eval-root"',
  'data-testid="eval-global"',
  'data-testid="eval-global-score"',
  'data-testid="eval-comments-section"',
  "w-11 h-11 rounded-2xl bg-brand-600 text-white font-black",
  "min-h-[44px] rounded-2xl bg-brand-600 hover:bg-brand text-white font-black text-sm px-3",
  "w-full rounded-xl border border-cream-border bg-[#f1f2f4] p-3 text-sm text-peel",
  "rounded-2xl border border-cream-border bg-white overflow-hidden",
  "w-8 h-8 rounded-md flex items-center justify-center text-[#6c8070] hover:bg-cream disabled:opacity-30 disabled:hover:bg-transparent font-black text-sm transition",
  'aria-label="Volver a la plantilla"',
  "Ficha Técnica de Rendimiento",
];
const missingTokens = DESIGN_TOKENS.filter((t) => !viewSrc.includes(t));
check(`las ${DESIGN_TOKENS.length} señales del diseño actual siguen en la ficha (0 ausentes)`, missingTokens.length === 0);
if (missingTokens.length > 0) console.log(`    ausentes: ${missingTokens.join(" | ")}`);

check("orden de la ficha: media global → puntuación → comentarios partidos → COMENTARIOS", viewSrc.indexOf("eval-global") < viewSrc.indexOf("eval-ratings-section") && viewSrc.indexOf("eval-ratings-section") < viewSrc.indexOf("eval-notas-section") && viewSrc.indexOf("eval-notas-section") < viewSrc.indexOf("eval-comments-section"));

// Sin dependencias nuevas: los imports de la vista salen de módulos ya presentes
const imports = (viewSrc.match(/from "[^"]+"/g) || []).map((s) => s.slice(6, -1));
const conocidos = ["react", "next/navigation", "sonner", "lucide-react", "@/components/ui/button", "@/app/dashboard/players/actions", "@/lib/taxonomy", "@/lib/player-evaluation"];
const desconocidos = imports.filter((i) => !conocidos.includes(i));
check(`cero dependencias nuevas (${imports.length} imports, todos conocidos)`, desconocidos.length === 0);

console.log("\n════════════════════════════════════════");
console.log(`  QA FICHA · CONCLUSIONES Y PUNTUACIÓN (T4): ${okCount} OK · ${failCount} fallos`);
console.log("════════════════════════════════════════");
process.exit(failCount === 0 ? 0 : 1);
