// ============================================================================
// QA — CICLO 6 · EL COMENTARIO CON MINUTO + EL «ERROR RECURRENTE» (T vídeo)
// ----------------------------------------------------------------------------
// El míster (vídeo 30-12-2026, [12:00] y [12:58-13:27]): «cada vez que haga
// clic en un jugador te salga una pantalla en la que puedas hacer un
// comentario de este partido… minuto cuarenta y tres error por distracción»
// y «a la hora de ver en todos los partidos, puede decir: "oye, esto si es un
// error recurrente"… lo tienes aquí en este partido, en ese otro, en ese
// otro. Esto es importante porque es automático».
//
// Verifica:
//   1. LÓGICA PURA — minutoDeNota/composeNotaConMinuto/recurrenciaPendiente
//      importadas de la ficha REAL (bun): convención «min N — texto» SIN
//      migración (el minuto vive dentro de la nota, tope 140 de siempre),
//      round-trip compose→parse, minuto raro nunca corrompe la nota, y la
//      recurrencia es SOLO aritmética (partidos DISTINTOS con ámbar/rojo).
//   2. INGESTA — la casilla de minuto por jugador (data-testid=nota-minuto,
//      numérica, tope 3) y el payload que compone al guardar.
//   3. FICHA — chip del minuto (eval-nota-minuto), texto sin el prefijo
//      crudo, y el sello «Recurrente en N partidos» (eval-notas-recurrente)
//      SOLO con ≥2 partidos distintos pendientes.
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

// ── 1 · LÓGICA PURA (import de la ficha real) ──────────────────────────────
type FichaMatchNoteRow = {
  id: string;
  flag: "GREEN" | "AMBER" | "RED";
  note: string | null;
  opponent: string;
  isHome: boolean;
  kickoffAt: string;
};

try {
  const mod = await import(
    path.join(ROOT, "src/components/players/player-evaluation-view.tsx")
  );
  const minutoDeNota = mod.minutoDeNota as (n: string) => { minuto: number; texto: string | null } | null;
  const composeNotaConMinuto = mod.composeNotaConMinuto as (m: string, n: string) => string | null;
  const recurrenciaPendiente = mod.recurrenciaPendiente as (n: FichaMatchNoteRow[]) => number;

  const p = minutoDeNota("min 43 — error por distracción");
  check("«min 43 — error por distracción» → minuto 43 + texto limpio", !!p && p.minuto === 43 && p.texto === "error por distracción");
  const solo = minutoDeNota("min 43");
  check("«min 43» sin texto → minuto 43, texto null", !!solo && solo.minuto === 43 && solo.texto === null);
  check("nota sin minuto → null (no pilla nada raro)", minutoDeNota("error sin minuto") === null);
  check("minuto 0 o 999 → null (fuera de 1-130)", minutoDeNota("min 0 — x") === null && minutoDeNota("min 999 — x") === null);
  check("«MIN 43» NO pilla (la convención es min minúscula)", minutoDeNota("MIN 43 — x") === null);
  check("tolera espacios alrededor (trim)", (minutoDeNota("  min 12 — corte  ")?.minuto ?? 0) === 12);

  check("compose: («43», «error…») → «min 43 — error…»", composeNotaConMinuto("43", "error por distracción") === "min 43 — error por distracción");
  check("compose: minuto sin texto → «min 43»", composeNotaConMinuto("43", "") === "min 43");
  check("compose: sin minuto → nota tal cual", composeNotaConMinuto("", "texto limpio") === "texto limpio");
  check("compose: nada de nada → null", composeNotaConMinuto("", "") === null);
  check("compose: minuto basura NO corrompe la nota", composeNotaConMinuto("abc", "nota sana") === "nota sana" && composeNotaConMinuto("999", "nota sana") === "nota sana");
  const larga = composeNotaConMinuto("90", "x".repeat(200));
  check("compose respeta el tope 140 de siempre", (larga?.length ?? 0) <= 140);

  const ida = composeNotaConMinuto("77", "balón perdido a la espalda");
  const vuelta = minutoDeNota(ida ?? "");
  check("round-trip compose → parse (minuto 77 + texto íntegro)", vuelta?.minuto === 77 && vuelta?.texto === "balón perdido a la espalda");

  const nota = (flag: "GREEN" | "AMBER" | "RED", opponent: string, kickoffAt: string): FichaMatchNoteRow => ({
    id: `n-${flag}-${opponent}-${Math.random()}`,
    flag,
    note: null,
    opponent,
    isHome: true,
    kickoffAt,
  });
  check("sin notas → 0 partidos pendientes", recurrenciaPendiente([]) === 0);
  check("2 ámbar del MISMO partido → 1 (no recurrente)", recurrenciaPendiente([nota("AMBER", "Rival", "2026-12-20"), nota("AMBER", "Rival", "2026-12-20")]) === 1);
  check("ámbar en un partido + rojo en otro → 2 (RECURRENTE)", recurrenciaPendiente([nota("AMBER", "Rival A", "2026-12-20"), nota("RED", "Rival B", "2026-12-27")]) === 2);
  check("los VERDES no cuentan como pendiente", recurrenciaPendiente([nota("GREEN", "Rival A", "2026-12-20"), nota("GREEN", "Rival B", "2026-12-27")]) === 0);
  check("ámbar+rojo del mismo partido → 1 partido (no 2)", recurrenciaPendiente([nota("AMBER", "Rival", "2026-12-20"), nota("RED", "Rival", "2026-12-20")]) === 1);
} catch (e) {
  bad(`no se pudo importar la ficha real para la lógica pura: ${e}`);
}

// ── 2 · INGESTA: la casilla de minuto y el payload compuesto ────────────────
const ingestSrc = readFileSync(path.join(ROOT, "src/components/match/ingest-flow.tsx"), "utf8");

check("la ingesta usa la MISMA convención (composeNotaConMinuto importada de la ficha)", ingestSrc.includes('import { composeNotaConMinuto } from "@/components/players/player-evaluation-view"'));
check("el estado de la nota lleva el minuto (PlayerNoteState con minute)", ingestSrc.includes("type PlayerNoteState = { flag: string | null; note: string; minute: string }"));
check("casilla de minuto por jugador (data-testid=nota-minuto, numérica, tope 3)", ingestSrc.includes('data-testid="nota-minuto"') && ingestSrc.includes('inputMode="numeric"') && ingestSrc.includes("maxLength={3}"));
check("la casilla es accesible (aria-label con el nombre del jugador)", ingestSrc.includes("aria-label={`Minuto de la nota de ${p.firstName} ${p.lastName}`}"));
check("solo dígitos en la casilla (filtro en el onChange)", ingestSrc.includes('e.target.value.replace(/[^\\d]/g, "")'));
check("el payload compone al guardar (composeNotaConMinuto(n.minute, n.note))", ingestSrc.includes("note: composeNotaConMinuto(n.minute, n.note)"));
check("el ejemplo del míster en la copia («min 43 — error por distracción»)", ingestSrc.includes("min 43 — error por distracción"));

// ── 3 · FICHA: chip del minuto y sello de recurrente ────────────────────────
const fichaSrc = readFileSync(path.join(ROOT, "src/components/players/player-evaluation-view.tsx"), "utf8");

check("chip del minuto en la lista (data-testid=eval-nota-minuto con min N')", fichaSrc.includes('data-testid="eval-nota-minuto"') && fichaSrc.includes("min {conMin.minuto}"));
check("el texto se enseña SIN el prefijo crudo (conMin ? conMin.texto : n.note)", fichaSrc.includes("conMin ? conMin.texto : n.note"));
check("el minuto se pilla también de notas escritas a mano (minutoDeNota en el render)", fichaSrc.includes("const conMin = n.note ? minutoDeNota(n.note) : null"));
check("sello «Recurrente en N partidos» (data-testid=eval-notas-recurrente)", fichaSrc.includes('data-testid="eval-notas-recurrente"') && fichaSrc.includes("Recurrente en {pendientesRecurrentes} partido"));
check("el sello SOLO con ≥2 partidos distintos pendientes", fichaSrc.includes("pendientesRecurrentes >= 2"));
check("la recurrencia es aritmética del componente (recurrenciaPendiente(matchNotes))", fichaSrc.includes("const pendientesRecurrentes = recurrenciaPendiente(matchNotes)"));
check("el tooltip del sello cita al míster («error recurrente»)", fichaSrc.includes("«error recurrente» (el míster)"));

// Regresión: las convenciones del Ciclo 4 siguen intactas
check("la ficha no gana imports nuevos (convención Ciclo 4 intacta)", !fichaSrc.includes('from "@/components/match/'));
check("«Solo semáforo» sigue en la lista de notas", fichaSrc.includes("Solo semáforo ("));

console.log("\n════════════════════════════════════════");
console.log(`  QA COMENTARIO CON MINUTO + RECURRENTE (Ciclo 6): ${okCount} OK · ${failCount} fallos`);
console.log("════════════════════════════════════════");
process.exit(failCount === 0 ? 0 : 1);
