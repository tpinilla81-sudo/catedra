// ============================================================================
// QA — EL TAPIZ DE LAS TAREAS, COMO LA PIZARRA TÁCTICA (míster 24-12-2026)
// ----------------------------------------------------------------------------
// «el tapiz de las tareas tiene que tener el mismo estili de diseño que la
// pizarra taztica en cuanto al estilo como 3d de las fichas y herramientas y
// tambien las fichas se mueven igual sin superponerse, se borran y se ponen
// igual...etc. ademas para hacer la animacion lo que vamos hacer es grabarla
// moviendo y asi se recrea.»
//
// Verifica: ① EL MISMO ESTILO — marco de aluminio, superficie verde y bandeja
// de la línea única importados de la pizarra física, fichas 3D (brillo radial
// en la esquina + sombra + levita al arrastrar); ② LA MISMA FÍSICA — el motor
// resolverChoques de la pizarra se ejecuta en el arrastre de fichas y al
// poner fichas nuevas (nada se superpone nunca); ③ SE BORRAN Y SE PONEN
// IGUAL — herramienta Fichas con color armado: tocar ficha la quita (material
// protegido), tocar espacio libre pone una; ④ LA ANIMACIÓN SE GRABA MOVIENDO
// — REC en el tapiz, muestras delta de 50 ms, tope acotado, la grabación
// viaja en el payload (compileBoardAnimation) y se valida al guardar
// (parseAnimacionGuardada) sin romper la tarea si llega corrupta; ⑤ ASÍ SE
// RECREA — la recreación reconstruye el gesto (estados + interpolación,
// ejecutada con escenarios reales) en el tapiz y en la ficha (PizarraAnimada,
// modo Recreación por defecto). Ejecutar: bun scripts/qa-tapiz-tareas.ts
// ============================================================================
import { readFileSync } from "node:fs";
import {
  aplicarEstado,
  construirEstados,
  estadoEn,
} from "../src/lib/board-grabacion";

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

const sinComentarios = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\n)\s*\/\/[^\n]*/g, "$1");

const EDITOR = "src/components/library/task-editor.tsx";
const GLIFOS = "src/components/library/board-glyphs.tsx";
const VISTA = "src/components/library/pizarra-animada.tsx";
const GRAB = "src/lib/board-grabacion.ts";
const GUARD = "src/lib/animacion-guardada.ts";
const BOARD = "src/lib/board-animation.ts";
const FISICA = "src/components/dashboard/pizarra-fisica.tsx";

const editor = readFileSync(EDITOR, "utf8");
const editorCode = sinComentarios(editor);
const glifos = readFileSync(GLIFOS, "utf8");
const glifosCode = sinComentarios(glifos);
const vista = readFileSync(VISTA, "utf8");
const vistaCode = sinComentarios(vista);
const grab = readFileSync(GRAB, "utf8");
const guard = readFileSync(GUARD, "utf8");
const board = readFileSync(BOARD, "utf8");
const fisica = readFileSync(FISICA, "utf8");

// ───────────── ① EL MISMO ESTILO DE DISEÑO ─────────────
console.log("\n① El tapiz viste como la pizarra táctica — aluminio, verde y bandeja");
CHECK("la pizarra física EXPORTA sus superficies (aluminio, bandeja, verde, blanco)", /export const ALUMINIO/.test(fisica) && /export const BANDEJA/.test(fisica) && /export const FONDO_VERDE/.test(fisica) && /export const FONDO_BLANCO/.test(fisica));
CHECK("el editor importa ALUMINIO, BANDEJA y FONDO_VERDE de la pizarra física", /import \{ ALUMINIO, BANDEJA, FONDO_VERDE \} from "@\/components\/dashboard\/pizarra-fisica"/.test(editor));
CHECK("el tapiz lleva el MARCO DE ALUMINIO (mismo gradiente y sombra del marco)", /background: ALUMINIO,/.test(editorCode) && /rounded-\[20px\] p-\[10px\]/.test(editorCode));
CHECK("la superficie del tapiz es el VERDE radial de la física (adiós al verde plano)", /background: FONDO_VERDE,/.test(editorCode) && !/bg-\[#00a600\]/.test(editorCode));
CHECK("la banda de herramientas usa la BANDEJA de aluminio, con TODO a la vista (flex-wrap, 8ª vuelta)", /background: BANDEJA,/.test(editorCode) && /data-testid="tapiz-banda-herramientas"/.test(editor) && /mt-2 flex flex-none flex-wrap items-center gap-x-1 gap-y-1/.test(editorCode));
CHECK("la ficha 3D compartida: brillo RADIAL en la esquina (el reflejo del imán)", /radialGradient id=\{glossId\} cx="32%" cy="28%"/.test(glifos) && /stopColor="#ffffff" stopOpacity="0\.4"/.test(glifos));
CHECK("LEVITA: al arrastrar, la ficha crece (1.16) y proyecta sombra separada", /levita \? 1\.16 : 1/.test(glifosCode) && /levita \? \(\s*<ellipse cx="0\.5" cy="1\.05" rx="2\.75" ry="2\.5" fill="rgba\(0,0,0,0\.42\)" \/\>/.test(glifos));
CHECK("el tapiz pasa `levita` al glifo de la ficha arrastrada", /levita=\{dragTarget\?\.type === "actor" && dragTarget\.id === actor\.id\}/.test(editor));
CHECK("la vista de la tarea usa el MISMO glifo 3D (ActorGlyph de board-glyphs)", /import \{ ActorGlyph \} from "@\/components\/library\/board-glyphs"/.test(vista) && /<ActorGlyph key=\{actor\.id\}/.test(vista));

// ───────────── ② LA MISMA FÍSICA ─────────────
console.log("\n② Las fichas se mueven IGUAL — sin superponerse nunca");
CHECK("el editor importa el motor de la pizarra (resolverChoques + conversiones)", /import \{ aCampoY, aPctAlto, resolverChoques, type PiezaFisica \} from "@\/lib\/pizarra-fisica"/.test(editor));
CHECK("cada actor es un cuerpo rígido con su radio (ficha 2.2 · material según tamaño)", /radioActor/.test(editorCode) && /2\.2 \* esc/.test(editorCode) && /resolveBoardToolId\(a\.tool \?\? a\.label\)/.test(editorCode));
CHECK("el ARRASTRE pasa por resolverChoques (el agarrado manda, los demás se apartan)", /resolverChoques\(idArrastrada, \{ fx: destino\.x, fy: aCampoY\(destino\.y\) \}, piezas\)/.test(editorCode) && /const corregidos = resolverActores\(frame\.actors, dragTarget\.id, \{ x: pctX, y: pctY \}\);/.test(editorCode));
CHECK("PONER una ficha APARTA a las vecinas (como al colocar un imán)", /const corregidos = resolverActores\(\[\.\.\.frame\.actors, actor\], id, \{ x, y \}\);/.test(editorCode));

// ───────────── ③ SE BORRAN Y SE PONEN IGUAL ─────────────
console.log("\n③ Herramienta Fichas: tocar quita · tocar espacio pone (color armado)");
CHECK("modos Mano y Fichas declarados", /useState<"mano" \| "fichas">\("mano"\)/.test(editorCode));
CHECK("los 6 colores de equipación armables (superset de los rojo/azul de la física)", /\(\["azul", "rojo", "amarillo", "negro", "blanco", "verde"\] as BoardJerseyColor\[\]\)\.map/.test(editorCode));
CHECK("tocar UNA FICHA la QUITA (con la herramienta armada)", /if \(modoTapiz === "fichas" && !grabando\) \{\s*quitarFicha\(actor\.id\);/.test(editorCode));
CHECK("tocar ESPACIO LIBRE PONE una del color armado", /if \(modoTapiz !== "fichas"\) return;\s*const \{ x, y \} = toSvgCoords/.test(editorCode) && /ponerFichaEn\(\s*colorFichas,/.test(editorCode));
CHECK("el MATERIAL queda protegido (no se quita con el toque, como el portero en la física)", /if \(!a \|\| a\.kind === "herramienta"\) return;/ .test(editorCode));
CHECK("el botón de la bandeja abre la herramienta con SU glifo (dos fichas rojo/azul)", /data-testid="tapiz-banda-herramientas"/.test(editor) && /KIT_PALETTE\.rojo\.hex/.test(editorCode) && /KIT_PALETTE\.azul\.hex/.test(editorCode));
CHECK("nada se añade ni se quita mientras se GRABA (el conjunto es fijo)", /if \(!frame \|\| grabando \|\| recreando\) return;/.test(editorCode) && /if \(grabando \|\| recreando\) return;\s*const a = boardFrames\[activeStep\]/.test(editorCode));

// ───────────── ④ LA ANIMACIÓN SE GRABA MOVIENDO ─────────────
console.log("\n④ REC: la jugada se graba moviéndola (muestras delta cada 50 ms)");
CHECK("módulo propio de grabación (src/lib/board-grabacion.ts)", /export type GrabacionBoard/.test(grab) && /export type MuestraGrabacion/.test(grab));
CHECK("delta encoding: la muestra solo trae lo que SE MOVIO (a/s/r)", /a\?: Array<\{ id: string; x: number; y: number \}>/.test(grab) && /r\?: Array<\{ id: string; x1: number; y1: number; x2: number; y2: number \}>/.test(grab));
CHECK("cortador de 50 ms que cierra muestras y cronometra el REC", /}, 50\);/.test(editorCode) && /setGrabMs\(Math\.round\(t\)\)/.test(editorCode));
CHECK("tope acotado (1500 muestras / 2 min) — se corta sola antes de hinchar el JSON", /GRABACION_LIMITES\.muestras \|\| t >= GRABACION_LIMITES\.duracionMsMax/.test(editorCode) && /muestras: 1500/.test(grab) && /duracionMsMax: 120_000/.test(grab));
CHECK("lo empujado por la física TAMBIÉN queda grabado", /for \(const a of corregidos\) \{\s*const antes = frame\.actors\.find/.test(editorCode));
CHECK("cápsula REC sobre el tapiz (punto rojo + cronómetro)", /data-testid="tapiz-rec-capsula"/.test(editor) && /REC · \{\(grabMs \/ 1000\)\.toFixed\(1\)\}s/.test(editor));
CHECK("botones GRABAR y PARAR en la banda", /data-testid="btn-grabar-tapiz"/.test(editor) && /data-testid="btn-parar-grabacion"/.test(editor));
CHECK("la grabación NACE de la fase activa (base.step) y guarda su duración", /base: \{ step: activeStep \}/.test(editorCode) && /Math\.max\(300, Math\.round\(t\)\)/.test(editorCode));
CHECK("viaja en el payload: compileBoardAnimation recibe grabacion", /grabacion: grabacion \?\? undefined,/.test(editorCode) && /grabacion\?: import\("\.\/board-grabacion"\)\.GrabacionBoard;/.test(board));
CHECK("validación al guardar: parseGrabacion dura — corrupta se descarta, la tarea no se rompe", /parseGrabacion\(o\.grabacion\)/.test(guard) && /if \(g\) grabacion = g;/.test(guard));
CHECK("la grabación guardada VUELVE al editor al reabrir la tarea", /raw\?\.source !== "board-frames-v1" \|\| raw\.grabacion === undefined\) return null;\s*return parseGrabacion\(raw\.grabacion\);/.test(editorCode));

// ───────────── ⑤ ASÍ SE RECREA ─────────────
console.log("\n⑤ RECREAR: la jugada grabada se repite tal cual (tapiz y ficha)");
CHECK("estados precomputados desde la base (base + cada muestra aplicada)", /export function construirEstados\(/.test(grab) && /export function estadoEn\(/.test(grab) && /export function aplicarEstado\(/.test(grab));
CHECK("RECREAR en el propio tapiz (rAF, pausa de 400 ms y vuelta a empezar)", /recrearGrabacion/.test(editorCode) && /requestAnimationFrame\(tick\)/.test(editorCode) && /% \(r\.dur \+ 400\)/.test(editorCode));
CHECK("mientras se recrea, el tapiz MUESTRA la recreación (fotograma visible)", /recreando && frameRecreado\s*\? \{\s*\.\.\.boardFrames\[activeStep\],\s*actors: frameRecreado\.actors,/.test(editorCode));
CHECK("cápsula «Recreando la jugada» y botón Recrear/Parar", /data-testid="tapiz-recreando-capsula"/.test(editor) && /data-testid="btn-recrear-grabacion"/.test(editor));
CHECK("la ficha de la tarea RECREA la grabación (modo por defecto cuando existe)", /useState<Mode>\(grabacion \? "rec" : "anim"\)/.test(vistaCode) && /aplicarEstado\(baseRec, estadoEn\(estados, t\)\)/.test(vistaCode));
CHECK("las fases de siempre SIGUEN vivas (Interpolación/Fase 1/Fase 2)", /setMode\("anim"\)/.test(vistaCode) && /setMode\("step0"\)/.test(vistaCode) && /setMode\("step1"\)/.test(vistaCode));

// ───────────── ⑥ EJECUCIÓN REAL DE LA RECREACIÓN ─────────────
console.log("\n⑥ Escenario real: grabar moviendo → recrear (módulo ejecutado)");
{
  const base = {
    step: 0,
    actors: [
      { id: "p1", kind: "propio", color: "azul", x: 10, y: 50, scale: 1, rotation: 0, jerseyNumber: "1", label: "1" },
      { id: "p2", kind: "propio", color: "azul", x: 30, y: 50, scale: 1, rotation: 0, jerseyNumber: "2", label: "2" },
      { id: "p3", kind: "rival", color: "rojo", x: 60, y: 50, scale: 1, rotation: 0, jerseyNumber: "3", label: "3" },
    ],
    shapes: [{ id: "z1", kind: "circle", x: 50, y: 50, w: 10, h: 10, stroke: "#facc15", fillColor: "#facc15", fillOpacity: 0.24, rotation: 0 }],
    arrows: [{ id: "f1", style: "single-end", x1: 30, y1: 50, x2: 40, y2: 50, strokeWidth: 0.55 }],
  } as unknown as Parameters<typeof construirEstados>[0];
  const grabacionPrueba = {
    version: 1 as const,
    duracionMs: 1000,
    base: { step: 0 as const },
    muestras: [
      { t: 250, a: [{ id: "p1", x: 20, y: 50 }] },
      { t: 500, a: [{ id: "p1", x: 30, y: 50 }], r: [{ id: "f1", x1: 30, y1: 50, x2: 50, y2: 50 }] },
      { t: 750, a: [{ id: "p1", x: 40, y: 55 }], s: [{ id: "z1", x: 55, y: 50, rot: 45 }] },
    ],
  };
  const estados = construirEstados(base, grabacionPrueba);
  CHECK("la recreación arranca en la base (3 fichas, 1 dibujo, 1 flecha)", estados.length === 4 && estados[0].a.size === 3 && estados[0].s.size === 1 && estados[0].r.size === 1);
  const fin = aplicarEstado(base, estadoEn(estados, 1000));
  const p1fin = fin.actors.find((a) => a.id === "p1");
  const p2fin = fin.actors.find((a) => a.id === "p2");
  CHECK("al final del gesto, p1 quedó EXACTAMENTE donde la mano la dejó", !!p1fin && p1fin.x === 40 && p1fin.y === 55);
  CHECK("las fichas que NO se movieron no se mueven (p2 immóvil)", !!p2fin && p2fin.x === 30 && p2fin.y === 50);
  const mitad = aplicarEstado(base, estadoEn(estados, 625));
  const p1mitad = mitad.actors.find((a) => a.id === "p1");
  CHECK("la interpolación entre muestras recrea el gesto suave (t=625 → p1 en 35)", !!p1mitad && Math.abs(p1mitad.x - 35) < 0.01);
  const flecha = aplicarEstado(base, estadoEn(estados, 1000)).arrows.find((a) => a.id === "f1");
  CHECK("las flechas arrastradas también se recrean", !!flecha && flecha.x2 === 50);
  const dibujo = aplicarEstado(base, estadoEn(estados, 1000)).shapes.find((s) => s.id === "z1");
  CHECK("los dibujos girados/movidos se recrean (zona a 45°)", !!dibujo && dibujo.x === 55 && dibujo.rotation === 45);
  const otra = aplicarEstado(base, estadoEn(construirEstados(base, grabacionPrueba), 1000));
  CHECK("determinista: recrear dos veces da el MISMO resultado", JSON.stringify(otra.actors.map((a) => [a.id, a.x, a.y])) === JSON.stringify(fin.actors.map((a) => [a.id, a.x, a.y])));
}

// ───────────── ⑦ VALIDACIÓN DE LA GRABACIÓN AL GUARDAR ─────────────
console.log("\n⑦ parseGrabacion: dura con lo corrupto, tú con lo válido");
{
  const buena = {
    version: 1,
    duracionMs: 600,
    base: { step: 0 },
    muestras: [{ t: 100, a: [{ id: "p1", x: 20, y: 50 }] }],
  };
  const mod = (await import("../src/lib/board-grabacion")) as {
    parseGrabacion: (raw: unknown) => unknown;
  };
  CHECK("una grabación bien hecha pasa entera", mod.parseGrabacion(buena) !== null);
  CHECK("tiempos que bajan → null", mod.parseGrabacion({ ...buena, muestras: [{ t: 300, a: [{ id: "p1", x: 20, y: 50 }] }, { t: 200, a: [{ id: "p1", x: 30, y: 50 }] }] }) === null);
  CHECK("duración disparada (>2 min) → null", mod.parseGrabacion({ ...buena, duracionMs: 300_000 }) === null);
  CHECK("coordenadas fuera del tapiz → null", mod.parseGrabacion({ ...buena, muestras: [{ t: 100, a: [{ id: "p1", x: 500, y: 50 }] }] }) === null);
  CHECK("muestra vacía (nada que grabar) → null", mod.parseGrabacion({ ...buena, muestras: [{ t: 100 }] }) === null);
  CHECK("sin muestras → null", mod.parseGrabacion({ ...buena, muestras: [] }) === null);
  const guardMod = (await import("../src/lib/animacion-guardada")) as {
    parseAnimacionGuardada: (raw: unknown) => unknown;
  };
  const payload = {
    version: 1,
    source: "board-frames-v1",
    mode: "interpolated-frames",
    hasContent: true,
    zoneLabel: "Todo el campo",
    fieldShape: "pitch",
    usePlayerSilhouette: false,
    equipment: [],
    equipmentCounts: {},
    frames: [
      { step: 0, actors: [{ id: "p1", kind: "propio", color: "azul", x: 10, y: 50, scale: 1, rotation: 0, jerseyNumber: "1", label: "1" }], shapes: [], arrows: [] },
      { step: 1, actors: [{ id: "p1", kind: "propio", color: "azul", x: 20, y: 50, scale: 1, rotation: 0, jerseyNumber: "1", label: "1" }], shapes: [], arrows: [] },
    ],
    grabacion: buena,
  };
  const conGrab = guardMod.parseAnimacionGuardada(payload) as { grabacion?: unknown } | null;
  CHECK("parseAnimacionGuardada deja PASAR la grabación al guardar", !!conGrab && !!conGrab.grabacion);
  const corrupta = { ...payload, grabacion: { version: 1, duracionMs: 99999, base: { step: 0 }, muestras: [{ t: 5 }] } };
  const sinGrab = guardMod.parseAnimacionGuardada(corrupta) as { grabacion?: unknown } | null;
  CHECK("grabación corrupta se descarta y la tarea SIGUE (las fases quedan)", !!sinGrab && !sinGrab.grabacion);
}

// ───────────── ⑧ LAS FOTOS DEL MÍSTER (24-12-2026): lo tachado en azul,
// BORRADO; lo rodeado en rojo, en la franja de la BANDEJA junto a Mano/Fichas;
// el MATERIAL se queda ARRIBA con diseño 3D ─────────────
console.log("\n⑧ Las fotos del míster: azul fuera · rojo a la bandeja · MATERIAL 3D arriba");

// LO TACHADO EN AZUL, BORRADO:
CHECK("fuera «Sincronizar fichas» (tachado en azul)", !editorCode.includes("Sincronizar fichas") && !editorCode.includes("syncPlayersToBoard"));
CHECK("fuera «Ver animación» y SU diálogo (tachado en azul)", !editorCode.includes("Ver animación") && !editorCode.includes("animationModalOpen"));
CHECK("fuera el selector Fase 1/Fase 2 del EDITOR (tachado en azul; el visor lo conserva)", !editorCode.includes('"Fase 1"') && !editorCode.includes('"Fase 2"') && vistaCode.includes("Fase 1"));
CHECK("fuera la fila de colores de jugadores (tachado en azul)", !editorCode.includes("addColoredPlayer"));
CHECK("fuera el toggle «Ver/Ocultar» — el tapiz SIEMPRE visible", !editorCode.includes("drawingOpen") && !editorCode.includes('"Ocultar"'));
CHECK("fuera el icono RotateCcw (era de Sincronizar)", !editorCode.includes("RotateCcw"));

// LO RODEADO EN ROJO, EN LA BANDEJA (debajo del tapiz, junto a Mano/Fichas):
const bandejaPos = editorCode.indexOf("tapiz-banda-herramientas");
const grabarPos = editorCode.indexOf("btn-grabar-tapiz");
const campoPos = editorCode.indexOf('aria-label="Forma del campo del tapiz"');
CHECK("la BANDEJA contiene las herramientas rodeadas en rojo (entre Mano/Fichas y Grabar)",
  bandejaPos > -1 && grabarPos > -1 && campoPos > bandejaPos && campoPos < grabarPos,
  "la forma del campo debe vivir DENTRO de la bandeja y antes del botón Grabar");
CHECK("el selector de forma del campo (Rect./Cuad./Círc./Campo) bajó a la bandeja", campoPos > -1);
CHECK("las figuras (Círculo/Cuadrado/Rect.) viven en la bandeja",
  /onClick=\{\(\) => addShape\("circle"\)\}/.test(editorCode) &&
  editorCode.indexOf('addShape("circle")') > bandejaPos && editorCode.indexOf('addShape("circle")') < grabarPos);
CHECK("los 8 estilos de flecha/línea (ARROW_STYLE_OPTIONS) viven en la bandeja",
  editorCode.indexOf("ARROW_STYLE_OPTIONS.map") > bandejaPos && editorCode.indexOf("ARROW_STYLE_OPTIONS.map") < grabarPos);
CHECK("el grosor (−/presets/+) vive en la bandeja", editorCode.indexOf('"Aumentar grosor"') > bandejaPos && editorCode.indexOf('"Aumentar grosor"') < grabarPos);
CHECK("el botón «Flecha/Recta» (addArrow) vive en la bandeja",
  editorCode.indexOf("addArrow(arrowStyleDraft)") > bandejaPos && editorCode.indexOf("addArrow(arrowStyleDraft)") < grabarPos);
CHECK("NADA oculto tras el borde: la banda parte en dos cuando no cabe (flex-wrap, SIN overflow-x)", /tapiz-banda-herramientas[\s\S]{0,400}flex-wrap/.test(editor) && !/tapiz-banda-herramientas[\s\S]{0,400}overflow-x-auto/.test(editor));
CHECK("todo lo movido es compacto y no se aplasta (shrink-0)", /aria-label="Forma del campo del tapiz"[\s\S]{0,2000}shrink-0/.test(editorCode.replace(/\n/g, " ")));

// EL MATERIAL, ARRIBA Y EN 3D:
const matPos = editorCode.indexOf("Material:");
CHECK("el MATERIAL se queda ARRIBA (antes del tapiz)", matPos > -1 && editorCode.indexOf("tapiz-banda-herramientas") > matPos);
CHECK("el MATERIAL con diseño 3D (relieve de ficha: sombra + bisel)",
  /bg-gradient-to-b from-\[#2e9654\] to-\[#1f7a3d\]/.test(editorCode) && /shadow-\[0_3px_5px_rgba\(15,23,42,0\.28\)/.test(editorCode));
CHECK("el MATERIAL con el brillo del imán (los botones de la app llevan el brillo global)",
  /rounded-full border border-\[#dcd6be\] bg-white px-2 py-0\.5/.test(editorCode) && /hover:-translate-y-0\.5/.test(editorCode));

// ───────────── ⑨ SIN CONTORNO + NADA OCULTO (8ª vuelta) ─────────────
console.log("\n⑨ 8ª vuelta: «quitar contorno» a la vista y herramientas SIEMPRE visibles");
const contornoPos = editorCode.indexOf("tapiz-btn-sin-contorno");
CHECK("el botón «Sin contorno» vive en la BANDEJA, siempre a la vista (junto a las figuras, antes de los estilos)",
  contornoPos > -1 && contornoPos > bandejaPos && contornoPos < editorCode.indexOf("ARROW_STYLE_OPTIONS.map"),
  "el botón debe estar DENTRO de la bandeja y antes de los estilos de flecha");
CHECK("con figura seleccionada: le quita (o devuelve) el anillo A ESA FIGURA",
  /if \(selectedShape\) \{\s*updateSelectedShape\(\{ noStroke: !\(selectedShape\.noStroke \?\? false\) \}\);/.test(editorCode));
CHECK("sin selección: ARMA el valor por defecto de las figuras nuevas", /setArmarSinContorno\(\(v\) => !v\)/.test(editorCode));
CHECK("addShape respeta el «Sin contorno» armado (noStroke: armarSinContorno)", /noStroke: armarSinContorno,/.test(editorCode));
CHECK("el botón refleja el estado (oscuro cuando sin contorno activo)", /selectedShape \? Boolean\(selectedShape\.noStroke\) : armarSinContorno/.test(editorCode));
CHECK("el panel de la figura seleccionada conserva su «Sin contorno» propio", editorCode.includes("Sin contorno\n") || /updateSelectedShape\(\{ noStroke: !\(selectedShape\.noStroke \?\? false\) \}\)\s*\}\s*className=/.test(editorCode) || editorCode.split("tapiz-btn-sin-contorno").pop()!.includes("Sin contorno"));
CHECK("la GRABACIÓN sigue en la bandeja y A LA VISTA (antes invisible tras el borde)", grabarPos > bandejaPos);

console.log(`\n════════ RESULTADO: ${ok} ✅ / ${ko} ❌ ════════`);
if (ko === 0) console.log("TAPIZ DE TAREAS = PIZARRA TÁCTICA — QA VERDE ✅");
process.exit(ko === 0 ? 0 : 1);
