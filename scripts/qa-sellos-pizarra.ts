// ============================================================================
// QA — CICLO 8 · LOS SELLOS DE LA PIZARRA: BLOQUE BAJO/MEDIO/ALTO Y EL
// NÚMERO DE PIZARRA (T del vídeo 07:41 y 08:10)
// ----------------------------------------------------------------------------
// El míster (vídeo 30-12-2026): «ir poniendo el crono también para poder
// sincronizarlo y luego poder poner el número de pizarra» y «dónde se
// colocan los jugadores en bloque bajo, en bloque medio o en bloque alto…
// para que se pueda cambiar la disposición».
//
// Verifica:
//   1. LA HERRAMIENTA — modo «sellos» con su botón Stamp en la bandeja, la
//      paleta de los 3 bloques + P# con −/+ (1-99), estampar al tocar
//      espacio libre y QUITAR al tocar un sello.
//   2. EL RENDER — chips de bloque con las tintas de SIEMPRE y P# en negro;
//      los sellos viven sobre el tapiz (data-sello) y salen en toda pantalla.
//   3. PERSISTENCIA — el estado guardado lleva etiquetas OPCIONAL (las
//      pizarras del Ciclo 7 y antes se abren igual), y el servidor valida
//      con LISTA BLANCA: solo los 3 bloques y P1…P99 — el sello no es una
//      nota de texto libre.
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

// ── 1 · LA HERRAMIENTA ──────────────────────────────────────────────────────
check('el modo «sellos» existe en la pizarra', pizSrc.includes('type Modo = "mano" | "rotulador" | "borrador" | "fichas" | "sellos" | TipoTrazo'));
check("los 3 bloques del vídeo con su nombre exacto", ["BLOQUE BAJO", "BLOQUE MEDIO", "BLOQUE ALTO"].every((b) => pizSrc.includes(`nombre: "${b}"`)));
check("botón de la herramienta con icono Stamp y etiqueta «Sellos» (con el crono del Ciclo 11)", pizSrc.includes("<Stamp className=") && pizSrc.includes("Sellos — bloque bajo/medio/alto, número de pizarra y crono"));
check("paleta de sellos SOLO con la herramienta activa", pizSrc.includes('{modo === "sellos" && ('));
check("bloques armables con aria-pressed y anillo al activarse", pizSrc.includes("setSelloArmado(b.clase)") && pizSrc.includes("aria-pressed={selloArmado === b.clase}"));
check("el número de pizarra con stepper −/+ acotado 1-99", pizSrc.includes('aria-label="Bajar el número de pizarra"') && pizSrc.includes('aria-label="Subir el número de pizarra"') && pizSrc.includes("Math.max(1, n - 1)") && pizSrc.includes("Math.min(99, n + 1)"));
check("estampar al tocar espacio libre con el sello armado", pizSrc.includes('modo === "sellos"') && pizSrc.includes("BLOQUES.find((b) => b.clase === selloArmado)") && pizSrc.includes("P${numeroPizarra}"));
check("tocar un sello lo QUITA (mismo canal que las fichas)", pizSrc.includes('objetivo.closest("[data-sello]")') && pizSrc.includes("prev.filter((s) => s.id !== disco.dataset.sello)"));

// ── 2 · EL RENDER ────────────────────────────────────────────────────────────
check("los sellos viven sobre el tapiz con data-sello", pizSrc.includes("data-sello={s.id}"));
check("P# estampado en negro de rotulador (bg-[#2e2c27])", pizSrc.includes("bg-[#2e2c27]/85"));
check("los bloques usan las tintas de SIEMPRE (rojo/ámbar/azul), sin lenguaje nuevo", ["#cf3f36", "#8a6206", "#1d50b5"].every((c) => pizSrc.includes(`text-[${c}]`)));
check("los sellos van bajo los imanes y fuera del svg de tinta", pizSrc.indexOf("{etiquetas.map((s) => (") < pizSrc.indexOf("{imanes.map((m) => {"));

// ── 3 · PERSISTENCIA (guardar / abrir / reinicio) ────────────────────────────
check("el estado guardado lleva los sellos (construirEstado con etiquetas)", pizSrc.includes("figuras,\n      etiquetas,"));
check("abrir una pizarra restaura los sellos si vienen (y [] si no)", pizSrc.includes("setEtiquetas(Array.isArray(e.etiquetas) ? e.etiquetas : [])"));
check("el reinicio limpia los sellos", pizSrc.includes("setSeleccionada(null);\n    setEtiquetas([]);"));

// ── 4 · EL SERVIDOR: lista blanca estricta ───────────────────────────────────
check("EstadoPizarra lleva etiquetas OPCIONAL (compatibilidad con lo guardado antes)", actSrc.includes("etiquetas?: Array<{") && actSrc.includes('"bloque-bajo"') && actSrc.includes('"crono"') && actSrc.includes('"cobertura-2x1"'));
check("tope de sellos por pizarra (MAX_ETIQUETAS = 60)", actSrc.includes("const MAX_ETIQUETAS = 60"));
check("valida clase y texto con LISTA BLANCA (el sello no es una nota libre)", actSrc.includes("TIPOS_ETIQUETA.has(r.clase)") && actSrc.includes("TEXTO_ETIQUETA.test(r.texto.trim())"));
check("las pizarras sin sellos se guardan sin la clave (compatible byte a byte)", actSrc.includes("...(etiquetas.length > 0 ? { etiquetas } : {})"));

// La regex de texto probada de verdad: solo bloques y P1…P99
const mRegex = actSrc.match(/const TEXTO_ETIQUETA = (\/[^\n]+\/);/);
if (mRegex) {
  const re = eval(mRegex[1]) as RegExp;
  const buenas = ["BLOQUE BAJO", "BLOQUE MEDIO", "BLOQUE ALTO", "P1", "P9", "P99"];
  const malas = ["HOLA", "P123", "P", "bloque bajo", "min 43", "BLOQUE  BAJO", ""];
  check(`la lista blanca acepta ${buenas.length} sellos legítimos`, buenas.every((t) => re.test(t)));
  check("y rechaza texto libre, min 43, P123, mayúsculas rotas y vacío", malas.every((t) => !re.test(t)));
} else {
  bad("no se encontró la regex TEXTO_ETIQUETA en actions.ts");
}

console.log("\n════════════════════════════════════════");
console.log(`  QA SELLOS DE LA PIZARRA (Ciclo 8): ${okCount} OK · ${failCount} fallos`);
console.log("════════════════════════════════════════");
process.exit(failCount === 0 ? 0 : 1);
