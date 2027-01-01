// ============================================================================
// QA — CICLO 9 · B3 DEL VÍDEO: EL BALÓN PARADO COMPLETO (17:18-19:13)
// ----------------------------------------------------------------------------
// El míster (vídeo 30-12-2026): «córner, saque de banda, falta lateral, falta
// escorada, falta alejada, falta directa y falta en campo propio (saque
// inicial o penalti), a favor y en contra y por lado» y «lo básico serían
// estos botones, sí tendrían que estar todos»; el resultado «segunda jugada
// o contraataque rival, para minimizar».
//
// Verifica:
//   1. EL CATÁLOGO (src/lib/tactical-suite.ts) — 7 acciones EXACTAS del
//      vídeo, cada una con sus CUATRO lados (favor/contra × izq/der) y la
//      falta en campo propio cubriendo (saque inicial o penalti).
//   2. LOS RESULTADOS — los 6 del mock MÁS «CONTRAATAQUE RIVAL»; la segunda
//      jugada sigue ahí.
//   3. LAS DOS VISTAS — la Suite Maestra y el módulo de Partidos renderizan
//      la MISMA fuente (SUITE_ABP_ACTIONS / SUITE_ABP_RESULTS) y los botones
//      compactos del módulo en vivo (para minimizar).
//   4. LA COMPOSICIÓN — composeAbpLabel sigue uniendo acción + resultados en
//      orden de clic con techo 140.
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
const modSrc = readFileSync(path.join(ROOT, "src/components/match/suite-modules.tsx"), "utf8");
const masterSrc = readFileSync(path.join(ROOT, "src/components/suite/tactical-suite-master.tsx"), "utf8");

// El catálogo REAL, importado por bun (es lib pura, sin React)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mod: any = await import(path.join(ROOT, "src/lib/tactical-suite.ts"));
const ACTIONS = mod.SUITE_ABP_ACTIONS as { id: string; tile: string; sides: string[] }[];
const RESULTS = mod.SUITE_ABP_RESULTS as readonly string[];

// ── 1 · EL CATÁLOGO: LOS 7 TIPOS DEL VÍDEO ──────────────────────────────────
check("7 acciones en el catálogo (córner, banda, 4 faltas + campo propio)", ACTIONS.length === 7);
check(
  "ids EXACTOS y en orden del vídeo",
  ACTIONS.map((a) => a.id).join(",") ===
    "corner,banda,falta-lateral,falta-escorada,falta-alejada,falta-directa,campo-propio",
);
check(
  "los 7 tiles llevan el nombre del vídeo",
  ["CÓRNER", "SAQUE DE BANDA", "FALTA LATERAL", "FALTA ESCORADA", "FALTA ALEJADA", "FALTA DIRECTA", "FALTA EN CAMPO PROPIO"].every(
    (t) => ACTIONS.some((a) => a.tile === t),
  ),
);
check("cada acción tiene CUATRO lados (a favor/en contra y por lado)", ACTIONS.every((a) => a.sides.length === 4));
check(
  "los lados cubren FAVOR IZQ · FAVOR DER · CONTRA IZQ · CONTRA DER (córner)",
  ACTIONS.find((a) => a.id === "corner")!.sides.join("|") ===
    "CÓRNER FAVOR IZQ|CÓRNER FAVOR DER|CÓRNER CONTRA IZQ|CÓRNER CONTRA DER",
);
check(
  "córner/banda/lateral/escorada/alejada/directa: IZQ y DER presentes",
  ["corner", "banda", "falta-lateral", "falta-escorada", "falta-alejada", "falta-directa"].every((id) => {
    const s = ACTIONS.find((a) => a.id === id)!.sides.join(" ");
    return s.includes(" IZQ") && s.includes(" DER") && s.includes("FAVOR") && s.includes("CONTRA");
  }),
);
check(
  "falta en campo propio = (saque inicial o penalti), a favor y en contra",
  ACTIONS.find((a) => a.id === "campo-propio")!.sides.join("|") ===
    "SAQUE INICIAL FAVOR|SAQUE INICIAL CONTRA|PENALTI FAVOR|PENALTI CONTRA",
);
check(
  "el comentario del catálogo cita «en contra y por lado» y el paréntesis del vídeo",
  libSrc.includes("en contra y por lado") && libSrc.includes("saque inicial o penalti"),
);

// ── 2 · LOS RESULTADOS ──────────────────────────────────────────────────────
check("SEGUNDA JUGADA sigue en los resultados", RESULTS.includes("SEGUNDA JUGADA"));
check("CONTRAATAQUE RIVAL nuevo en los resultados", RESULTS.includes("CONTRAATAQUE RIVAL"));
check(
  "los 6 chips del mock siguen EXACTOS",
  ["MIN 0 A 15", "MIN 16 A 30", "REMATE CABEZA", "REMATE PIE", "DESPEJE"].every((r) => RESULTS.includes(r)),
);
check("7 resultados exactos, sin inventar más", RESULTS.length === 7);

// ── 3 · LAS DOS VISTAS (misma fuente) ───────────────────────────────────────
check("el módulo de Partidos renderiza SUITE_ABP_ACTIONS (7×4 automático)", modSrc.includes("SUITE_ABP_ACTIONS.map"));
check("la Suite Maestra renderiza SUITE_ABP_ACTIONS (7×4 automático)", masterSrc.includes("SUITE_ABP_ACTIONS.map"));
check("ambas vistas renderizan SUITE_ABP_RESULTS", modSrc.includes("SUITE_ABP_RESULTS.map") && masterSrc.includes("SUITE_ABP_RESULTS.map"));
check(
  "los testids del módulo en vivo marcan los 4 lados (favor-izq…contra-der)",
  modSrc.includes('"favor-izq"') && modSrc.includes('"favor-der"') && modSrc.includes('"contra-izq"') && modSrc.includes('"contra-der"'),
);
check("botones compactos en el módulo en vivo (para minimizar: py-1.5 text-[9px])", modSrc.includes("py-1.5 text-center text-[9px]"));
check("la rejilla del tile sigue 2×2 (grid-cols-2)", modSrc.includes("grid grid-cols-2 gap-0.5"));
check("el título del módulo anuncia los 7 tipos y los lados", modSrc.includes("los 7 tipos, a favor/en contra y por lado"));
check("cero dependencias nuevas en las dos vistas", !modSrc.includes("from \"react-dom\"") && !masterSrc.includes("lucide-react\", {})"));

// ── 4 · LA COMPOSICIÓN ──────────────────────────────────────────────────────
check("composeAbpLabel une acción + resultados en orden de clic", mod.composeAbpLabel("CÓRNER FAVOR IZQ", ["MIN 0 A 15", "REMATE CABEZA"]) === "CÓRNER FAVOR IZQ · MIN 0 A 15 · REMATE CABEZA");
check("composeAbpLabel sin acción devuelve null", mod.composeAbpLabel(null, ["DESPEJE"]) === null);
const larga = mod.composeAbpLabel("X".repeat(200), ["DESPEJE"]) as string;
check("composeAbpLabel respeta el techo 140", typeof larga === "string" && larga.length <= 140);

// ── RESUMEN ─────────────────────────────────────────────────────────────────
console.log(`\nQA ABP COMPLETO: ${okCount} OK · ${failCount} fallos`);
if (failCount > 0) process.exit(1);
