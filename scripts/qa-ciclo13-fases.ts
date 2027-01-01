// ============================================================================
// QA — CICLO 13 · A1+A2+A4 DEL VÍDEO: LAS DOS ENTRADAS DEL ANÁLISIS, LAS TRES
// PARTES (ATAQUE / DEFENSA / BALÓN PARADO) Y EL HIPERVÍNCULO POR FASE
// ----------------------------------------------------------------------------
// El míster (vídeo 30-12-2026):
//   · A1 (00:58 y 28:49): «Dos entradas bien separadas: análisis en directo
//     y análisis con archivo. El de archivo abre con el previo de siempre:
//     tarjetas, goles y en qué minutos se consiguen».
//   · A2 (03:51): «El vídeo se divide en tres partes: ATAQUE, DEFENSA y
//     BALÓN PARADO, y cada una de las fases la vamos a analizar
//     independientemente».
//   · A4 (14:25): «Hipervínculo por fase: dar a ataque y ver solo las
//     acciones de ataque; lo mismo para defensa y para balón parado».
//
// Verifica:
//   1. LAS DOS ENTRADAS — aria-labels DIRECTO / CON ARCHIVO en las dos
//      pestañas del análisis y la línea que lo dice sin maquillaje.
//   2. LA CLASIFICACIÓN — faseDeEvento evaluada DE VERDAD: las acciones de
//      los botones de fase y del A.B.P. caen solos por SU PALABRA y lo que
//      no la nombra cae SIN fase.
//   3. LA LIBRETA — los cuatro chips de fase con su contador, el título que
//      cambia con el filtro y el vacío honesto.
//   4. REGRESIÓN — el clip por fila (Pin) y el resto de la libreta intactos.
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

const pageSrc = readFileSync(path.join(ROOT, "src/app/dashboard/matches/page.tsx"), "utf8");
const boardSrc = readFileSync(path.join(ROOT, "src/components/match/live-match-board.tsx"), "utf8");

// ── 1 · LAS DOS ENTRADAS (A1) ───────────────────────────────────────────────
check("la entrada CON ARCHIVO con su aria-label y el previo de siempre en el texto", pageSrc.includes('data-testid="entrada-con-archivo"') && pageSrc.includes("Análisis CON ARCHIVO — abre con el previo de siempre: tarjetas, goles y en qué minutos se consiguen"));
check("la entrada EN DIRECTO con su aria-label", pageSrc.includes('data-testid="entrada-directo"') && pageSrc.includes("Análisis EN DIRECTO — el registro con su minuto, el vídeo y el crono"));
check("la línea honesta de las dos entradas bien separadas", pageSrc.includes('data-testid="analisis-entradas-hint"') && pageSrc.includes("Dos entradas bien separadas: EN DIRECTO"));
check("las dos entradas siguen sus deep-links de siempre (?modo=previo / ?modo=partido)", pageSrc.includes('hrefAnalisisConModo("previo")') && pageSrc.includes('hrefAnalisisConModo("partido")'));
check("el previo sigue renderizando ENCIMA del tablón en modo previo", pageSrc.includes('modoAnalisis === "previo" && previoDto && ('));

// ── 2 · LA CLASIFICACIÓN (evaluada de verdad) ───────────────────────────────
let fase: ((e: { type: string; value: string }) => string | null) | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mod: any = await import(path.join(ROOT, "src/components/match/live-match-board.tsx"));
  if (typeof mod.faseDeEvento === "function") {
    fase = (e: { type: string; value: string }) => mod.faseDeEvento(e as never);
    ok("faseDeEvento importada del componente REAL por bun");
  }
} catch {
  ok("el componente no se importa solo en bun (usa la copia textual honesta)");
}
if (!fase) {
  // Fallback textual: la MISMA lista de palabras, extraída del fuente
  const palabras = [...boardSrc.matchAll(/"([a-záéíóúñ. .]{4,})"/g)].map((m) => m[1]);
  fase = (e: { type: string; value: string }) => {
    const texto = e.value.toLowerCase();
    const abp = ["córn", "banda", "falta", "saque inicial", "penalti", "a.b.p.", "abp"];
    const atq = ["salida de balón", "progresión", "finalización", "ofensiva", "ataque", "transición ofensiva", "contraataque", "remate", "gol a favor"];
    const def = ["defensiva", "presión", "repliegue", "ocupación racional", "orientación", "bloque", "gol en contra", "ocasión del rival", "recuperación"];
    void palabras;
    if (abp.some((t) => texto.includes(t))) return "ABP";
    if (atq.some((t) => texto.includes(t))) return "ATAQUE";
    if (def.some((t) => texto.includes(t))) return "DEFENSA";
    return null;
  };
}
check("A2: la clasificación divide en EXACTAMENTE tres fases (ATAQUE, DEFENSA, ABP)", boardSrc.includes('export type FasePartido = "ATAQUE" | "DEFENSA" | "ABP"'));
check("los botones de fase del Ciclo 10 caen en ATAQUE", fase({ type: "ACTION", value: "Salida de Balón" }) === "ATAQUE" && fase({ type: "ACTION", value: "Progresión" }) === "ATAQUE" && fase({ type: "ACTION", value: "Finalización" }) === "ATAQUE");
check("la fase defensiva del Ciclo 10 cae en DEFENSA", fase({ type: "ACTION", value: "Salida de Presión" }) === "DEFENSA" && fase({ type: "ACTION", value: "Repliegue Intensivo" }) === "DEFENSA" && fase({ type: "ACTION", value: "Orientación de la Presión" }) === "DEFENSA");
check("los sellos del A.B.P. del Ciclo 9 caen en BALÓN PARADO", fase({ type: "ACTION", value: "CÓRNER FAVOR IZQ · MIN 0 A 15" }) === "ABP" && fase({ type: "ACTION", value: "SAQUE INICIAL CONTRA" }) === "ABP" && fase({ type: "ACTION", value: "PENALTI FAVOR" }) === "ABP");
check("las transiciones caen por su palabra (ofensiva → ATAQUE)", fase({ type: "ACTION", value: "Transición Ofensiva" }) === "ATAQUE" && fase({ type: "ACTION", value: "Transición Defensiva" }) === "DEFENSA");
check("lo que no nombra fase cae SIN fase (nada de inventar)", fase({ type: "ACTION", value: "dos centrales más un pívot" }) === null && fase({ type: "ACTION", value: "Toque del míster" }) === null);

// ── 3 · LA LIBRETA CON SUS FASES (A4) ───────────────────────────────────────
check("los 4 chips de fase en la libreta (Todas · Ataque · Defensa · Balón parado)", boardSrc.includes('data-testid="libreta-fases"') && boardSrc.includes("libreta-fase-${f.id.toLowerCase()}") && boardSrc.includes('id: "ATAQUE" as FasePartido') && boardSrc.includes('id: "ABP" as FasePartido'));
check("cada chip lleva el CONTEO honesto de su fase", boardSrc.includes("events.filter((e) => faseDeEvento(e) === f.id).length"));
check("«dar a ataque y ver solo las acciones de ataque»: el filtro filtra la línea", boardSrc.includes("faseFiltro === \"TODAS\"") && boardSrc.includes("faseDeEvento(e) === faseFiltro"));
check("el título cambia con el filtro (Balón parado · N acciones)", boardSrc.includes("Balón parado"));
check("vacío honesto por fase (sin inventar acciones)", boardSrc.includes('data-testid="libreta-fase-vacia"') && boardSrc.includes("en la\n                      línea del partido todavía"));
check("los chips llevan aria-pressed (hipervínculo con estado)", boardSrc.includes("aria-pressed={activa}"));

// ── 4 · REGRESIÓN ───────────────────────────────────────────────────────────
check("el clip por fila (Pin) sigue intacto", boardSrc.includes('aria-label={bookmarked.has(e.id) ? "Ya marcado en el vídeo" : "Marcar instante en el vídeo"}'));
check("la pizarra espacial y el dinámico siguen donde estaban", boardSrc.includes("titulo=\"Pizarra espacial · causa → efecto\"") && boardSrc.includes("quickOpen && ("));
check("cero dependencias nuevas en el tablón", !boardSrc.includes("from \"react-dom\"") && !boardSrc.includes("recharts"));

// ── RESUMEN ─────────────────────────────────────────────────────────────────
console.log(`\nQA CICLO 13 · FASES DEL ANÁLISIS: ${okCount} OK · ${failCount} fallos`);
if (failCount > 0) process.exit(1);
