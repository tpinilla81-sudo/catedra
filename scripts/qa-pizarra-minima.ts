// ============================================================================
// QA — PIZARRA TÁCTICA MÍNIMA (peticiones del míster 22-12-2026)
// ----------------------------------------------------------------------------
// «quitar lo marcado, no sirve. las fichas que no se puedan ni girar ni cambiar
// tamaño, no hace falta ni nombres ni dorsales. falta el volcar once del otro
// equipo, no hacen falta los colores de fichas. dejar solo las herramientas de
// flechas, líneas y figuras sin contorno sombreados».
//
// Verifica ESTRUCTURA del código (invariantes que el build no ve):
//   1. /dashboard/pizarra ya NO muestra la lista de sesiones en directo.
//   2. Las FICHAS no tienen texto (ni dorsal ni apellido) y solo se arrastran:
//      fuera actor-scale / actor-rotate (tiradores) y sublabel.
//   3. NO hay colores de ficha: fuera chips de color y barras de kit.
//   4. Herramientas = flechas + rectas + figuras de CONTORNO (sin relleno).
//   5. NUEVO «Volcar once del rival ⚡» junto al «Volcar once ⚡» propio.
//   6. La cabecera de la página y el montaje de PrepWhiteboard siguen intactos.
// Ejecutar:  bun scripts/qa-pizarra-minima.ts
// ============================================================================
import { readFileSync } from "node:fs";

let fallos = 0;
const ok = (cond: boolean, label: string) => {
  console.log(`${cond ? "✅" : "❌"} ${label}`);
  if (!cond) fallos++;
};

const page = readFileSync("src/app/dashboard/pizarra/page.tsx", "utf8");
const prep = readFileSync("src/components/match/prep-whiteboard.tsx", "utf8");

// ---------- 1) fuera la sección marcada ----------
ok(!page.includes("Sesiones con pizarra en directo"), "página SIN la lista de sesiones en directo (lo marcado en rojo)");
ok(!page.includes("/dashboard/match/live"), "página SIN enlaces a pizarras en directo");
ok(!page.includes("sessions-title") && !page.includes("Radio") && !page.includes("ChevronRight"), "sin imports/iconos de la sección quitada");
ok(page.includes('id="prep-title"'), "la pizarra libre sigue siendo la sección de la página");

// ---------- 2) fichas: sin texto, sin girar, sin escalar ----------
ok(!prep.includes("actor-scale") && !prep.includes("actor-rotate"), "fichas SIN tiradores de escala ni giro");
ok(!prep.includes("sublabelOfActor") && !prep.includes("sublabel={"), "fichas SIN apellido debajo");
ok(!prep.includes("jerseyNumber"), "fichas SIN dorsal en ningún constructor");
ok((prep.match(/label: "",/g) ?? []).length >= 3, "propios, rivales y volcado nacen con label vacío (sin texto)");
ok(prep.includes("ni giran ni\n                          cambian tamaño") || prep.includes("SOLO ARRASTRABLES"), "render documenta fichas solo arrastrables");
// el arrastre de fichas SIGUE existiendo
ok(prep.includes('type: "actor", id: actor.id') && prep.includes('dragTarget.type === "actor"'), "las fichas siguen arrastrables (drag propio)");

// ---------- 3) sin colores de ficha ----------
ok(!prep.includes("addColoredPlayer") && !prep.includes("updateSelectedActorKit"), "fuera el alta de fichas por color y su barra de kit");
ok(!prep.includes("KIT_PALETTE") && !prep.includes("ACTOR_SCALE_PRESETS") && !prep.includes("SHAPE_FILL_PALETTE") && !prep.includes("SHAPE_OPACITY_PRESETS"), "fuera paletas de color/escala/relleno de board-glyphs");
ok(!prep.includes('"azul", "rojo", "amarillo"'), "sin chips de color en la barra de herramientas");
ok(prep.includes('color: "azul"') && prep.includes('color: "rojo"'), "color FIJO por equipo se conserva (propios azul · rivales rojo)");

// ---------- 4) solo flechas, rectas y figuras de contorno ----------
ok(prep.includes("ARROW_STYLE_OPTIONS.map"), "estilos de flecha/recta presentes");
ok(prep.includes('addShape("circle")') && prep.includes('addShape("square")') && prep.includes('addShape("rect")'), "figuras Círculo/Cuadrado/Rect presentes");
ok(prep.includes("fillOpacity: 0,"), "las figuras nacen SIN sombreado (fillOpacity 0)");
ok(prep.includes('fill="none"'), "las figuras se pintan de contorno (fill none)");
ok(!prep.includes("Material:") && !prep.includes("Incorporar al tapiz"), "fuera la fila de MATERIAL y su botón «Incorporar al tapiz»");
ok(!prep.includes("TRAINING_TOOLS") && !prep.includes("ToolPreviewIcon") && !prep.includes("buildToolActors"), "fuera el sistema de material de vestuario");
ok(!prep.includes("noStroke") && !prep.includes("Sin contorno"), "sin toggle «Sin contorno»: el contorno es SIEMPRE visible");

// ---------- 5) volcar el once del OTRO equipo ----------
ok(prep.includes("volcarOnceRival"), "existe volcarOnceRival()");
ok(prep.includes("Volcar once del rival ⚡"), "botón «Volcar once del rival ⚡» junto al propio");
ok(prep.includes('filter((a) => a.kind !== "rival")'), "el volcado rival SOLO toca fichas rivales (no borra las propias)");
ok(prep.includes("100 - pos[0]"), "el once rival sale ESPEJADO en su mitad");

// ---------- 6) la página sigue íntegra ----------
ok(page.includes("Pizarra Táctica") && page.includes("Herramienta activa"), "cabecera de la página intacta");
ok(page.includes("<PrepWhiteboard") && page.includes("lineups={lineups}"), "PrepWhiteboard montado con las alineaciones confirmadas");
ok(page.includes("Volcar once del rival") && page.includes("sin nombres ni dorsales"), "la descripción explica el volcado rival y las fichas limpias");
ok(prep.includes("Alineación sincronizada · los dos onces en su demarcación"), "la caja de alineación anuncia los DOS onces");

console.log(fallos === 0 ? "\nVERDE — pizarra mínima verificada" : `\nROJO — ${fallos} fallos`);
process.exit(fallos === 0 ? 0 : 1);
