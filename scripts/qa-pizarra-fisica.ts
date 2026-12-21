// ============================================================================
// QA — PIZARRA TÁCTICA FÍSICA (míster 22-12-2026, 1ª y 2ª vuelta)
// 1ª: «Limpia y simplifica la página de Pizarra Táctica para replicar una
// pizarra metálica analógica real».
// 2ª: «flechas rectas continuas y discontinuas y rectas solo, y círculos
// transparentes... quitar el árbitro, dejar el balón pero que lleve
// pentágonos como si fuese un balón... incorporar estas herramientas a
// continuación del borrador».
// ----------------------------------------------------------------------------
// Verifica: ① la página /dashboard/pizarra no tiene ni sesiones en directo ni
// texto descriptivo ni selector de alineación ni volcar once ni fases ni
// flechas/formas/grosores antiguos ni MATERIAL — solo el tablero físico;
// ② el tablero físico: marco + campo COMPLETO (sin medio campo), 11+11
// imanes + 2 porteros (anillos blanco/negro) + balón CON PENTÁGONOS y SIN
// ÁRBITRO, cero texto, límite físico del borde, efecto despegue (crece +
// sombra separada), reinicio discreto y alternancia verde/blanco; ③ bandeja:
// Mano + 3 rotuladores (negro/rojo/azul) con tinta a mano alzada en <canvas>
// + borrador de fieltro que SOLO borra tinta (nunca mueve imanes) y limpia
// tinta Y trazos con doble clic; ③·bis las 4 herramientas de trazo (flecha
// continua, discontinua, recta y círculo transparente) A CONTINUACIÓN DEL
// BORRADOR, dibujan arrastrando con la tinta del rotulador activo y son
// OBJETOS INDIVIDUALES que se quitan uno a uno (toque → ✕); ④ modos: por
// defecto mano, las herramientas bloquean el arrastre y un clic vuelve a
// mover; ⑤ táctil total (touch-action none + Pointer Events); ⑥ los ficheros
// sustituidos ya no existen. Ejecutar: bun scripts/qa-pizarra-fisica.ts
// ============================================================================
import { existsSync, readFileSync, readdirSync } from "node:fs";

let ok = 0;
let ko = 0;
function CHECK(nombre: string, cond: boolean, detalle = "") {
  if (cond) {
    ok++;
    console.log(`  ✅ ${nombre}`);
  } else {
    ko++;
    console.log(`  ❌ ${nombre}${detalle ? ` — ${detalle}` : ""}`);
  }
}

const PAGE = "src/app/dashboard/pizarra/page.tsx";
const FISICA = "src/components/dashboard/pizarra-fisica.tsx";
const VIEJA = "src/components/match/prep-whiteboard.tsx";
const QA_VIEJO = "scripts/qa-pizarra-minima.ts";

const page = readFileSync(PAGE, "utf8");
const fisica = readFileSync(FISICA, "utf8");

// Código SIN comentarios: las peticiones del míster se citan en los
// comentarios; lo que se verifica es el CÓDIGO, no la documentación.
const sinComentarios = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\n)\s*\/\/[^\n]*/g, "$1");
const pageCode = sinComentarios(page);
const fisicaCode = sinComentarios(fisica);

// ───────────────────────── ① LA PÁGINA, LIMPIA ─────────────────────────
console.log("\n① Página /dashboard/pizarra — solo el tablero físico");
CHECK("sin bloque «SESIONES CON PIZARRA EN DIRECTO»", !/SESIONES CON PIZARRA/i.test(pageCode));
CHECK("sin texto descriptivo largo", !/Pizarra libre|preparación \(nada se sella/i.test(pageCode));
CHECK("sin selector «Alineación sincronizada»", !/lineup|Alineación/i.test(pageCode));
CHECK("sin «Volcar once»", !/Volcar/i.test(pageCode));
CHECK("sin Fases (Fase 1 / Fase 2 / Ocultar)", !/Fase|activeStep|setActiveStep/i.test(pageCode));
CHECK("sin estilos ni grosores de flechas", !/ARROW|arrowStyle|grosores/i.test(pageCode));
CHECK("sin formas geométricas", !/Círculo|Cuadrado|Rectángulo|BoardShape/i.test(pageCode));
CHECK("sin bloque MATERIAL", !/MATERIAL|TRAINING_TOOLS|buildToolActors/i.test(pageCode));
CHECK("sin consultas a la BD (pizarra que no guarda nada)", !/db\.(match|player|liveMatchEvaluation)\.findMany|requireTenantContext\(\)\.db/i.test(page));
CHECK("monta <PizarraFisica />", /<PizarraFisica\s*\/>/.test(pageCode));
CHECK("cabecera compacta (badge Herramienta activa)", /Herramienta activa/.test(pageCode));

// ───────────────────── ② TABLERO FÍSICO REAL ─────────────────────────
console.log("\n② Tablero físico — marco, campo completo, imanes");
CHECK("«use client»", /^"use client";/.test(fisica));
CHECK("marco de aluminio (gradiente metálico)", fisica.includes("ALUMINIO") && /linear-gradient\(135deg/.test(fisica));
CHECK("solo campo COMPLETO — sin opción de medio campo", !/medio campo|half/i.test(fisicaCode));
CHECK("proporción del tapiz 100/62 (una sola)", /aspect-\[100\/62\]/.test(fisica) && (fisica.match(/aspect-\[/g) ?? []).length === 1);
CHECK("fondo verde mate con alternativa a blanco", /FONDO_VERDE/.test(fisica) && /FONDO_BLANCO/.test(fisica) && /setSuperficie/.test(fisica));
CHECK("botón discreto de superficie (Contrast) en esquina", /data-esquina/.test(fisica) && /Contrast/.test(fisica));
CHECK("bandeja inferior fija dentro del marco", /BANDEJA/.test(fisica) && /Bandeja inferior fija/.test(fisica));

// Imanes: inspección REAL del módulo (import ejecutable con bun)
console.log("   — inventario de imanes (import real del módulo) —");
try {
  const mod = (await import("../src/components/dashboard/pizarra-fisica.tsx")) as {
    IMANES_INICIALES: Array<Record<string, unknown>>;
  };
  const imanes = mod.IMANES_INICIALES;
  const tipo = (t: string) => imanes.filter((m) => m.tipo === t).length;
  CHECK("25 imanes en total (11+11+2 porteros+balón, SIN árbitro)", imanes.length === 25, `hay ${imanes.length}`);
  CHECK("11 jugadores azules (propios)", imanes.filter((m) => m.equipo === "propio" && m.tipo === "jugador").length === 11);
  CHECK("11 jugadores rojos (rivales)", imanes.filter((m) => m.equipo === "rival" && m.tipo === "jugador").length === 11);
  CHECK("2 porteros", tipo("portero") === 2);
  CHECK("SIN árbitro (lo quita el míster)", tipo("arbitro") === 0);
  CHECK("1 balón pequeño", tipo("balon") === 1);
  CHECK("cero texto en los imanes (sin label/nombre/dorsal)", imanes.every((m) => !("label" in m || "nombre" in m || "dorsal" in m)));
  CHECK("todos dentro del tapiz (0..100)", imanes.every((m) => (m.x as number) >= 0 && (m.x as number) <= 100 && (m.y as number) >= 0 && (m.y as number) <= 100));
} catch (e) {
  CHECK("import ejecutable del módulo de la pizarra", false, String(e));
  console.log("   (repli: comprobación textual)");
  CHECK("11+11 declarado en el código", /ONCE_PROPIO/.test(fisica) && /ONCE_RIVAL/.test(fisica));
}

CHECK("el código ya no conoce el árbitro", !/arbitro/i.test(fisicaCode));
CHECK("balón con pentágonos (patrón de balón real)", /pentagono\(/.test(fisica) && /PENTAGONOS_BORDE/.test(fisica) && /clipPath="url\(#disco-balon\)"/.test(fisica));
CHECK("pentágono central + 5 del borde", /pentagono\(50, 50, 14\.5, -90\)/.test(fisica) && (fisica.match(/PENTAGONOS_BORDE\.map/g) ?? []).length === 1);
CHECK("porteros con anillo (blanco propio / negro rival)", /anillo blanco/.test(fisica) && /anillo negro/.test(fisica));
CHECK("límite físico: el imán nunca sale del borde (clamp)", /Math\.min\(rect\.width - r, Math\.max\(r,/.test(fisica) && /Math\.min\(rect\.height - r, Math\.max\(r,/.test(fisica));
CHECK("efecto despegue: el imán crece al arrastrar", /scale\(1\.16\)/.test(fisica));
CHECK("efecto despegue: sombra separada al arrastrar", /0 14px 22px rgba\(0,0,0,0\.42\)/.test(fisica) && /0 3px 6px rgba\(0,0,0,0\.35\)/.test(fisica));
CHECK("reinicio discreto en esquina del marco (formación + sin tinta ni trazos)", /RotateCcw/.test(fisica) && /resetTotal/.test(fisica) && /setImanes\(IMANES_INICIALES\)/.test(fisica) && /limpiarTinta\(\)/.test(fisica) && /setFiguraViva\(null\)/.test(fisicaCode));

// ───────────────────── ③ BANDEJA: ROTULADORES Y BORRADOR ─────────────────────
console.log("\n③ Bandeja — 3 rotuladores + borrador de fieltro sobre <canvas>");
CHECK("trazo libre sobre <canvas>", /<canvas/.test(fisica) && /getContext\("2d"\)/.test(fisica));
CHECK("3 rotuladores: negro, rojo y azul", /"negro".*"rojo".*"azul"/s.test(fisica) && /ROTULADORES\.map/.test(fisica));
CHECK("tinta a mano alzada (segmentos con lineCap round)", /lineCap = "round"/.test(fisica));
CHECK("borrador borra SOLO tinta (destination-out, no toca imanes)", (() => {
  const rama = fisica.split("// Segmento en vivo")[1]?.split("enPunteroSuelto")[0] ?? "";
  return /destination-out/.test(rama) && !/setImanes/.test(rama);
})());
CHECK("doble clic en el borrador limpia toda la tinta", /onDoubleClick=\{limpiarTinta\}/.test(fisica));
CHECK("el doble clic limpia TAMBIÉN flechas/rectas/círculos (imanes quietos)", /setFiguras\(\[\]\)/.test(fisicaCode));
CHECK("borrador NO mueve imanes (canvas de tinta, imanes intactos)", /limpiarTinta = useCallback\(\(\) => \{\s*trazosRef\.current = \[\];/.test(fisica));

// ─────────── ③·bis HERRAMIENTAS DE TRAZO INDIVIDUALES (2ª vuelta) ───────────
console.log("\n③·bis — Flechas, recta y círculo: trazos individuales tras el borrador");
CHECK("4 herramientas declaradas: flecha, flecha-discontinua, recta y círculo", /"flecha"\s*\|\s*"flecha-discontinua"\s*\|\s*"recta"\s*\|\s*"circulo"/.test(fisica));
CHECK("van A CONTINUACIÓN DEL BORRADOR en la bandeja", (() => {
  const borrador = fisica.indexOf("Borrador de fieltro");
  const trazos = fisica.indexOf("HERRAMIENTAS_FIGURA.map");
  return borrador >= 0 && trazos > borrador;
})());
CHECK("se dibujan arrastrando (gesto propio «figura» con vista en vivo)", /tipo: "figura"/.test(fisica) && /setFiguraViva/.test(fisica));
CHECK("el trazo nace como objeto con id propio", /id: `trazo-/.test(fisicaCode) && /tipo: modo,/.test(fisicaCode));
CHECK("el trazo se guarda al soltar (y un roce no dibuja)", /setFiguras\(\(prev\) => \[\.\.\.prev, f\]\)/.test(fisica) && /LARGO_MINIMO/.test(fisica));
CHECK("flecha discontinua con guiones", /strokeDasharray/.test(fisica) && /"2 1\.6"/.test(fisica));
CHECK("flecha continua y recta SIN guiones", /f\.tipo === "flecha-discontinua" \? "2 1\.6" : undefined/.test(fisica));
CHECK("círculo transparente (solo contorno, fill none)", /<circle cx=\{x1\} cy=\{y1\} r=\{r\} fill="none"/.test(fisica));
CHECK("la flecha remata en punta sólida", /<polygon/.test(fisicaCode) && /conPunta/.test(fisicaCode));
CHECK("se dibujan con la tinta del rotulador activo", (fisica.match(/ROTULADORES\.find\(\(r\) => r\.id === tinta\)/g) ?? []).length >= 2);
CHECK("los trazos son objetos individuales (data-figura)", (fisica.match(/data-figura=\{f\.id\}/g) ?? []).length === 2);
CHECK("en modo mano, un toque sobre el trazo lo selecciona", /closest\("\[data-figura\]"\)/.test(fisica) && /setSeleccionada/.test(fisica));
CHECK("trazo seleccionado con halo visible", /seleccionada === f\.id/.test(fisica));
CHECK("botón ✕ quita SOLO el trazo seleccionado", /quitarFigura/.test(fisica) && /prev\.filter\(\(f\) => f\.id !== id\)/.test(fisica));
CHECK("la ✕ no arranca gestos del tapiz (data-esquina)", (() => {
  const chip = fisica.indexOf("quitarFigura(f.id)");
  return chip > -1 && fisica.slice(Math.max(0, chip - 400), chip).includes("data-esquina");
})());
CHECK("zona de toque generosa para el dedo (pointer-events stroke)", /pointerEvents: toque/.test(fisica) && /"stroke" : "none"/.test(fisica));

// ───────────────────── ④ MODOS E INTERACCIÓN ─────────────────────
console.log("\n④ Modos — mano por defecto, herramientas que bloquean el arrastre");
CHECK("modo por defecto: mano", /useState<Modo>\("mano"\)/.test(fisica));
CHECK("rotulador/borrador/trazos bloquean el arrastre de imanes", /pointerEvents: modo === "mano" \? "auto" : "none"/.test(fisica));
CHECK("canvas inactivo en modo mano (los imanes mandan)", /pointerEvents: modo === "mano" \? "none" : "auto"/.test(fisica));
CHECK("clic en «Mano» vuelve al modo mover", /onClick=\{\(\) => setModo\("mano"\)\}/.test(fisica));
CHECK("clic en la herramienta activa vuelve al modo mover", /if \(activo\) setModo\("mano"\)/.test(fisica) && /modo === "borrador" \? "mano" : "borrador"/.test(fisica));

// ───────────────────── ⑤ TÁCTIL TOTAL ─────────────────────
console.log("\n⑤ Soporte táctil");
CHECK("touch-action: none en el tapiz", /touchAction: "none"/.test(fisica));
CHECK("Pointer Events (down/move/up/cancel)", /onPointerDown/.test(fisica) && /onPointerMove/.test(fisica) && /onPointerUp/.test(fisica) && /onPointerCancel/.test(fisica));
CHECK("setPointerCapture (el gesto no se pierde fuera)", /setPointerCapture/.test(fisica));

// ───────────────────── ⑥ SUSTITUCIÓN COMPLETA ─────────────────────
console.log("\n⑥ Sustitución de la pizarra anterior");
CHECK("prep-whiteboard.tsx eliminado", !existsSync(VIEJA));
CHECK("qa-pizarra-minima.ts eliminado", !existsSync(QA_VIEJO));
let resto = false;
const acumular = (dir: string) => {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === "node_modules" || ent.name === ".next") continue;
    const p = `${dir}/${ent.name}`;
    if (ent.isDirectory()) acumular(p);
    else if (/\.(tsx?|mjs)$/.test(ent.name) && /PrepWhiteboard/.test(readFileSync(p, "utf8"))) resto = true;
  }
};
acumular("src");
CHECK("sin restos de PrepWhiteboard en src", !resto);

console.log(`\n════════ RESULTADO: ${ok} ✅ / ${ko} ❌ ════════`);
if (ko > 0) process.exit(1);
console.log("PIZARRA FÍSICA v2 — QA VERDE ✅");
