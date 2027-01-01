// ============================================================================
// QA — CICLO 12 · P6-P8 DEL VÍDEO: LAS ILUSTRACIONES DE COBERTURAS Y MARCAJES,
// LOS CAMBIOS CON SU COMENTARIO Y LAS FICHAS QUE SIGUEN AL DEDO
// ----------------------------------------------------------------------------
// El míster (vídeo 30-12-2026):
//   · P6 (09:08): «ilustrar coberturas y marcajes: un dos contra uno bien
//     resuelto, la cobertura con tercer hombre y el aviso del fallo de
//     marcaje (cuatro contra dos aparente con peligro)».
//   · P7 (10:05-11:03): «clicar el cambio (el 8 por el 15) y escribir
//     «minuto 73: cambio al jugador 8 por el 15; pasa a ocupar la posición
//     de central y el 16 pasará al medio centro» — es importante porque los
//     cambios son frecuentes».
//   · P8 (11:32): «mover jugadores sin animación obligatoria: el entrenador
//     coloca el patrón del momento».
//
// Verifica:
//   1. LOS SELLOS DE COBERTURA — 3 ilustraciones armables con las tintas de
//      SIEMPRE y texto EXACTO del vídeo.
//   2. LOS CAMBIOS — riel en la bandeja, tarjeta con el formulario (sale /
//      entra / minuto del crono / comentario ≤280), lista, y el chip 8↔15
//      estampado al guardar (y re-estampable, y borrado con su chip).
//   3. EL SERVIDOR — cambios con dorsales acotados, minuto 0-130, comentario
//      de una línea sin caracteres de control, tope 30, y la lista blanca
//      que acepta 8↔15 y las 3 ilustraciones sin abrir la puerta al texto.
//   4. P8 — el disco deja la transición: sigue al dedo EXACTO.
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

// ── 1 · LOS SELLOS DE COBERTURA (P6) ────────────────────────────────────────
check("las 3 ilustraciones del vídeo con su texto EXACTO", ["2×1 BIEN RESUELTO", "COBERTURA 3ER HOMBRE", "FALLO DE MARCAJE"].every((t) => pizSrc.includes(`nombre: "${t}"`)));
check("armables con aria-pressed y testid propio", pizSrc.includes("pizarra-sello-${c.clase}") && pizSrc.includes("aria-pressed={selloArmado === c.clase}"));
check("las tintas de SIEMPRE (verde/azul/rojo de la casa, nada nuevo)", pizSrc.includes('"cobertura-2x1": "text-[#1f7a3d] border-[#1f7a3d]/45"') && pizSrc.includes('"cobertura-tercer-hombre": "text-[#1d50b5] border-[#1d50b5]/45"') && pizSrc.includes('"fallo-marcaje": "text-[#cf3f36] border-[#cf3f36]/45"'));
check("el estampado distingue bloque / cobertura con find", pizSrc.includes("esCobertura") && pizSrc.includes("COBERTURAS.find((c) => c.clase === selloArmado)!.nombre"));
check("el chip estampado lleva su tinta (ESTILO_COBERTURA en el render)", pizSrc.includes("s.clase.startsWith(\"cobertura-\")"));

// ── 2 · LOS CAMBIOS CON COMENTARIO (P7) ─────────────────────────────────────
check("riel en la bandeja con ArrowLeftRight y testid pizarra-cambios", pizSrc.includes('data-testid="pizarra-cambios"') && pizSrc.includes("<ArrowLeftRight"));
check("tarjeta sobre el tablero (aria-modal, igual que Guardar/Abrir)", pizSrc.includes('aria-label="Cambios del partido"') && pizSrc.includes("aria-modal=\"true\""));
check("el formulario tiene sale / entra / minuto con sus aria-labels", pizSrc.includes('aria-label="Dorsal que sale"') && pizSrc.includes('aria-label="Dorsal que entra"') && pizSrc.includes("Minuto del cambio (sale del crono)"));
check("el MINUTO sale del crono al abrir el formulario", pizSrc.includes("setCambioMinuto(String(Math.floor(cronoSegs / 60)))"));
check("el comentario acotado a 280 con el ejemplo del vídeo como placeholder", pizSrc.includes("maxLength={280}") && pizSrc.includes("minuto 73: el 8 pasa al central y el 16 al medio centro…"));
check("«clicar el cambio»: el lápiz de cada fila abre SU edición", pizSrc.includes("abrirFormCambio(c)") && pizSrc.includes("pizarra-cambio-editar"));
check("al guardar se estampa el chip 8↔15 (texto con la flecha del vídeo)", pizSrc.includes("texto: `${sale}↔${entra}`") && pizSrc.includes("clase: \"cambio\" as ClaseSello"));
check("el chip del cambio va enlazado por id (cambio-<id>) para re-estampar y tirar", pizSrc.includes("s.id === `cambio-${cambioEditando}`") && pizSrc.includes("s.id !== `cambio-${id}`"));
check("re-estampable SIN duplicar (some antes de añadir)", pizSrc.includes("prev.some((s) => s.id === `cambio-${c.id}`)"));
check("borrar el cambio quita TAMBIÉN su chip", pizSrc.includes("setEtiquetas((prev) => prev.filter((s) => s.id !== `cambio-${id}`));"));
check("tope de 30 cambios en el cliente", pizSrc.includes(".slice(0, 30)"));
check("lista con vacío honesto («Los cambios son frecuentes»)", pizSrc.includes("pizarra-cambios-vacio") && pizSrc.includes("Los cambios son frecuentes"));
check("el comentario del cambio se muestra en su fila", pizSrc.includes("pizarra-cambio-texto") && pizSrc.includes("{c.comentario && ("));
check("los cambios viajan en el estado guardado y vuelven al abrir", pizSrc.includes("cambios,\n      nombres,") && pizSrc.includes("setCambios(Array.isArray(e.cambios) ? e.cambios : [])"));
check("el reinicio limpia los cambios", pizSrc.includes("setCambios([]);"));

// ── 3 · EL SERVIDOR (actions.ts) ────────────────────────────────────────────
check("EstadoPizarra gana cambios?: con comentario OPCIONAL", actSrc.includes("cambios?: Array<{") && actSrc.includes("comentario?: string; // ≤ 280"));
check("tope del servidor: MAX_CAMBIOS = 30", actSrc.includes("const MAX_CAMBIOS = 30"));
check("dorsales acotados 1-99 y minuto 0-130", actSrc.includes("num(r.sale, 1, 99, 0)") && actSrc.includes("num(r.minuto, 0, 130, 0)"));
check("el comentario se limpia de caracteres de control y recorta a 280", actSrc.includes("replace(/[\\u0000-\\u001f\\u007f]/g, \" \").trim().slice(0, 280)"));
check("un cambio sin dorsales legítimos NO pasa", actSrc.includes("if (sale < 1 || entra < 1) continue;"));
check("los cambios solo se guardan si hay (compatible byte a byte)", actSrc.includes("if (cambios.length > 0) estado.cambios = cambios;"));

// La lista blanca de sellos, probada DE VERDAD: acepta el chip del cambio
// (8↔15) y las 3 ilustraciones; sigue RECHAZANDO texto libre.
const mRegex = actSrc.match(/const TEXTO_ETIQUETA =\s*(\/[\s\S]+?\/);/);
if (mRegex) {
  const re = eval(mRegex[1]) as RegExp;
  const buenas = ["BLOQUE BAJO", "P99", "43’", "8↔15", "25↔12", "2×1 BIEN RESUELTO", "COBERTURA 3ER HOMBRE", "FALLO DE MARCAJE"];
  const malas = ["HOLA", "P123", "min 43", "43:30", "8-15", "8→15", "cambio al 8 por el 15", ""];
  check(`la lista blanca acepta los sellos de siempre + cambio + coberturas (${buenas.length})`, buenas.every((t) => re.test(t)));
  check("y sigue rechazando texto libre, 8-15, 8→15, P123, min 43 y vacío", malas.every((t) => !re.test(t)));
} else {
  bad("no se encontró la regex TEXTO_ETIQUETA en actions.ts");
}

// ── 4 · P8: FICHAS QUE SIGUEN AL DEDO ──────────────────────────────────────
check("el disco YA no lleva transition-transform (sin animación obligatoria)", !pizSrc.includes("className=\"absolute transition-transform duration-150\""));
check("el arrastre sigue con pointer capture y física real", pizSrc.includes("resolverImanes(") && pizSrc.includes("setPointerCapture"));

// ── RESUMEN ─────────────────────────────────────────────────────────────────
console.log(`\nQA CICLO 12 · PIZARRA (coberturas, cambios, al dedo): ${okCount} OK · ${failCount} fallos`);
if (failCount > 0) process.exit(1);
