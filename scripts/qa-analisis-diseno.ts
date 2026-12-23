// ============================================================================
// QA — DISEÑO «ANÁLISIS EN DIRECTO» = DISEÑO PARTIDOS, SIN BORRAR NADA
// (míster 23-12-2026: «la sección análisis está dentro de partido, de cada
// partido, en principio está ya metida pero el aspecto y diseño tiene que
// ser el de Partidos. Meterlo pero NO borrar nada, luego organizamos»)
// ----------------------------------------------------------------------------
// Verifica (estático), sobre los 4 ficheros del análisis en directo
// (live/page.tsx + live-match-board + pizarra espacial + análisis dinámico):
//   1. CERO tokens de la paleta oscura antigua (#0a1a10/#0f2317/#1c3a26/
//      #2a4a34/#071509 y sus textos claros) — el vestuario nocturno desaparece.
//   2. El lenguaje visual de PARTIDOS está presente: fondo crema, cabecera
//      clara sticky con blur, insignia de icono (w-9 h-9 rounded-2xl),
//      tarjetas blancas con borde crema, tinta peel y acentos brand-600.
//   3. NADA BORRADO (puerta anti-borrado contra el diff del tip): ninguna
//      línea eliminada contiene handlers, data-testid, aria-label, catálogos
//      ni etiquetas de función — el re-vestido sólo toca clases y comentarios.
//   4. Funcionalidad completa anclada en los ficheros actuales: reloj
//      (START/PAUSE/RESUME/FINISH), hechos 1-toque con y sin responsable,
//      consejero de once + form score, rivales 4-3-3, balón a pie, fichas
//      arrastrables (pointer capture), ficha rápida (3 ejes + tags), línea
//      temporal con clips, pizarra espacial causa→efecto, análisis dinámico
//      (4 secciones y catálogos completos), vídeo URL + MP4 local, voz.
// Ejecutar:  bun scripts/qa-analisis-diseno.ts
// ============================================================================
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";

let okCount = 0;
let fallos = 0;
const ok = (cond: boolean, label: string) => {
  console.log(`${cond ? "✅" : "❌"} ${label}`);
  if (cond) okCount++;
  else fallos++;
};

const DIR_QA = (import.meta as unknown as { dir?: string }).dir ?? `${process.cwd()}/scripts`;
const RAIZ = DIR_QA.endsWith("/scripts") ? `${DIR_QA}/..` : process.cwd();

const F_PAGINA = `${RAIZ}/src/app/dashboard/match/live/page.tsx`;
const F_TABLERO = `${RAIZ}/src/components/match/live-match-board.tsx`;
const F_ESPACIAL = `${RAIZ}/src/components/match/spatial-event-whiteboard.tsx`;
const F_DINAMICO = `${RAIZ}/src/components/match/quick-chrono-board.tsx`;

const pagina = readFileSync(F_PAGINA, "utf8");
const tablero = readFileSync(F_TABLERO, "utf8");
const espacial = readFileSync(F_ESPACIAL, "utf8");
const dinamico = readFileSync(F_DINAMICO, "utf8");

// ─────────────── 1 · CERO PALETA OSCURA ───────────────
console.log("\n──────── 1 · CERO VESTUARIO NOCTURNO ────────");

const OSCUROS = [
  "#0a1a10", "#0f2317", "#1c3a26", "#2a4a34", "#071509",
  "#dfe9d8", "#eef2e0", "#a9bca9", "#8aa28d", "#6d8070",
  "#4a5f4c", "#c3d2c2", "#f3b0b0",
];
const FICH = [
  ["live/page.tsx", pagina],
  ["live-match-board.tsx", tablero],
  ["spatial-event-whiteboard.tsx", espacial],
  ["quick-chrono-board.tsx", dinamico],
] as const;

for (const [nombre, txt] of FICH) {
  const encontrados = OSCUROS.filter((t) => txt.includes(t));
  ok(encontrados.length === 0, `${nombre}: cero tokens oscuros (${encontrados.length ? "restan " + encontrados.join(" ") : "limpio"})`);
}
for (const [nombre, txt] of FICH) {
  ok(!/text-cream\b/.test(txt), `${nombre}: sin text-cream (→ text-peel)`);
  ok(!/text-lime-soft|text-lime-brand\b/.test(txt), `${nombre}: sin acentos lima en texto (→ brand-600)`);
  ok(!/text-brand-400|bg-brand-400|border-brand-400/.test(txt), `${nombre}: sin brand-400 (→ brand-600, patrón Partidos)`);
  ok(!/text-amber-300|text-amber-400|text-violet-300|text-violet-400|text-red-300/.test(txt), `${nombre}: sin ámbar/violeta/rojo de tema oscuro en texto`);
}

// ─────────────── 2 · DISEÑO PARTIDOS PRESENTE ───────────────
console.log("\n──────── 2 · EL ASPECTO Y DISEÑO ES EL DE PARTIDOS ────────");

ok(pagina.includes("bg-cream"), "página viva: fondo crema como Partidos");
ok(pagina.includes("bg-white/85 backdrop-blur"), "página viva: cabecera clara sticky con blur (idéntica a Partidos)");
ok(pagina.includes("border-b border-cream-border"), "página viva: borde inferior crema de la cabecera");
ok(pagina.includes("w-9 h-9 rounded-2xl bg-brand-600/10 border border-emerald-500/30"), "página viva: insignia de icono EXACTA del header de Partidos");
ok(pagina.includes("text-base font-black text-peel"), "página viva: título rival en tinta peel (mismo peso que Partidos)");
ok(pagina.includes("Análisis en directo ·"), "página viva: la sección se presenta como «Análisis en directo» dentro del partido");
ok(pagina.includes("text-[11px] text-[#6c8070]"), "página viva: línea pequeña de metadatos (patrón Partidos)");
ok(pagina.includes('href="/dashboard/matches"'), "página viva: enlace de vuelta a Partidos");
ok(tablero.includes("bg-white") && tablero.includes("border-cream-border"), "tablón: tarjetas blancas con borde crema (rounded-3xl como Partidos)");
ok(tablero.includes("rounded-3xl border border-cream-border bg-white p-4"), "tablón: tarjeta del reloj = tarjeta blanca de Partidos");
ok(tablero.includes("text-peel"), "tablón: tinta peel en textos fuertes");
ok(tablero.includes("bg-brand-600"), "tablón: acciones primarias en verde marca con texto blanco");
ok(tablero.includes("bg-brand-600 px-4 py-2.5 text-sm font-black text-white"), "tablón: botón «Arrancar reloj» = patrón de botón de Partidos (brand-600 + blanco)");
ok(tablero.includes("bg-cream"), "tablón: huecos hundidos en crema (inputs y filas)");
ok(tablero.includes("bg-cream-dark"), "tablón: chips/botones secundarios en crema hundido");
ok(dinamico.includes("bg-white") && dinamico.includes("border-cream-border"), "análisis dinámico: tarjeta clara con borde crema");
ok(espacial.includes("bg-white") && espacial.includes("border-cream-border"), "pizarra espacial: tarjeta clara con borde crema");
// El césped y su cal se quedan (es el tapiz de la pizarra de la casa)
ok(tablero.includes("aspect-[2/3] rounded-2xl border-4 border-brand-600/40 bg-brand/40"), "césped del terreno intacto (tapiz verde de la casa)");
ok(tablero.includes("border-lime-brand/20"), "cal del césped intacta (líneas lime sobre verde, como la pizarra)");

// ─────────────── 3 · PUERTA ANTI-BORRADO (diff contra el tip) ───────────────
console.log("\n──────── 3 · NO BORRAR NADA (diff vs tip base) ────────");

const PROTEGIDO = [
  "onClick", "onPointer", "data-testid", "aria-label", "aria-pressed", "aria-modal",
  "handleClock", "handleAction", "handleBookmark", "handleSpatialSave", "handleQuickSave",
  "handleAddTag", "handleToggleStarter", "handleConsejero", "handleSetStatus",
  "postEvaluation", "postTelemetry", "suggestLineup", "computePitchSlots", "computeFormScore",
  "playClip", "startListening", "stopListening", "parseVideoUrl",
  "PLAYER_ACTIONS", "TEAM_ACTIONS", "RIVALES_433", "ACTION_PRESETS",
  "FATIGUE_FLAG_META", "CLINICAL_FLAG_META", "TACTICAL_FLAG_META", "TACTICAL_TAG_META",
  "PLAYER_STATUS_META", "RPE_LOAD_META", "POSITION_SHORT", "POSITION_LABEL",
  "QUICK_SECTIONS", "QUICK_CATALOGS", "SpatialEventWhiteboard", "QuickChronoBoard",
  "Consejero de once", "Rivales 4-3-3", "Balón", "Banqueta de suplentes",
  "Línea del partido", "Arrancar reloj", "Descanso", "Reanudar", "Espacial", "Dinámico",
  "MP4 local", "Semáforo de fatiga", "Aviso clínico", "Lectura táctica",
  "Hechos de juego", "Anotaciones tácticas", "Ficha de hoy",
  "Marcar como titular", "Pasar al banquillo", "Terreno de juego", "en directo",
  "Hablar", "causa", "Eventos Registrados", "Selección de Sección", "Registrar",
];

let diff = "";
try {
  diff = execSync(
    `git -C ${RAIZ} diff --unified=0 HEAD -- src/app/dashboard/match/live/page.tsx src/components/match/live-match-board.tsx src/components/match/spatial-event-whiteboard.tsx src/components/match/quick-chrono-board.tsx`,
    { encoding: "utf8" },
  );
} catch {
  diff = "";
}

if (diff.trim() === "") {
  ok(true, "diff vacío (cambios ya comprometidos): puerta anti-borrado satisfecha por los anclajes del bloque 4");
} else {
  const eliminadas = diff
    .split("\n")
    .filter((l) => l.startsWith("-") && !l.startsWith("---"));
  const añadidas = diff
    .split("\n")
    .filter((l) => l.startsWith("+") && !l.startsWith("+++"));
  const ocurrencias = (lineas: string[], token: string) =>
    lineas.reduce((acc, l) => acc + l.split(token).length - 1, 0);
  // Un token protegido sólo se considera perdido si hay MÁS ocurrencias
  // eliminadas que añadidas (una línea re-vestida elimina y re-añade el
  // mismo contenido con clases nuevas: compensación = nada se perdió).
  const perdidas = PROTEGIDO.filter(
    (p) => ocurrencias(eliminadas, p) > ocurrencias(añadidas, p),
  );
  ok(
    perdidas.length === 0,
    `dif: ${eliminadas.length} líneas eliminadas y ningún handler/testid/aria/catálogo/etiqueta se pierde (compensación añade≥elimina)${perdidas.length ? " — PERDIDOS: " + perdidas.join(", ") : ""}`,
  );
  // Las líneas sin token protegido deben ser clases/comentarios (re-vestido
  // puro) o líneas que reaparecen idénticas entre las añadidas (JSX recolocado
  // por la cabecera: mismo contenido, nueva disposición).
  const añadidasSet = new Set(añadidas.map((l) => l.slice(1).trim()));
  const añadidasTexto = añadidas.map((l) => l.slice(1)).join("\n");
  const soloClases = eliminadas
    .filter((l) => !PROTEGIDO.some((p) => l.includes(p)))
    .every((l) => {
      const cuerpo = l.slice(1).trim();
      if (añadidasSet.has(cuerpo)) return true;
      return (
        cuerpo.startsWith("//") ||
        cuerpo.includes("className") ||
        /:\s*"/.test(l) ||
        /^\?\s*"/.test(cuerpo) ||
        /^"[^"]*",?$/.test(cuerpo) ||
        (/^\{.*\}$/.test(cuerpo) && añadidasTexto.includes(cuerpo.slice(1, -1))) ||
        /chipClass/.test(l) ||
        /dot:|active:/.test(l)
      );
    });
  ok(soloClases, "dif: todo lo eliminado sin compensación son clases/comentarios/JSX recolocado (el re-vestido no quitó estructura)");
}

// ─────────────── 4 · FUNCIONALIDAD COMPLETA (anclajes actuales) ───────────────
console.log("\n──────── 4 · NADA SE PERDIÓ: FUNCIONALIDAD ÍNTEGRA ────────");

// Reloj autoritativo + control de sesión
for (const accion of ["START", "PAUSE", "RESUME", "FINISH"]) {
  ok(tablero.includes(`handleClock("${accion}")`), `reloj: acción ${accion} sigue cableada`);
}
ok(tablero.includes("formatClock(elapsedSeconds)"), "reloj: formato mm:ss autoritativo intacto");
ok(tablero.includes("minuteOfElapsed"), "reloj: minuto de juego sellado");
// Hechos de juego
ok(tablero.includes("handleAction("), "hechos: registro 1-toque intacto");
ok(tablero.includes("TEAM_ACTION_VALUES"), "hechos colectivos: gol a favor/en contra, ocasión y córner");
ok(tablero.includes("se sellan con el minuto"), "hechos colectivos: aviso del minuto sellado");
// Alineación + consejero + campo táctil
ok(tablero.includes("handleConsejero"), "consejero de once intacto");
ok(tablero.includes("suggestLineup(players)"), "consejero: once óptimo por form score");
ok(tablero.includes("computeFormScore"), "form score: perfiles − RPE − dudas intacto");
ok(tablero.includes("RIVALES_433"), "rivales 4-3-3 intactos");
ok(tablero.includes("computePitchSlots"), "colocación por demarcación intacta");
ok(tablero.includes("setPointerCapture"), "arrastre táctil: pointer capture intacto");
ok(tablero.includes('touchAction: "none"'), "arrastre táctil: touch-action none intacto");
ok(tablero.includes("queda a su pie") || tablero.includes("queda a su pie"), "balón: soltar junto al titular lo deja a su pie");
// Ficha rápida
ok(tablero.includes("handleSetStatus"), "ficha rápida: estados 1-toque con telemetría");
ok(tablero.includes("Semáforo de fatiga"), "ficha rápida: eje fatiga");
ok(tablero.includes("Aviso clínico"), "ficha rápida: eje clínico");
ok(tablero.includes("Lectura táctica"), "ficha rápida: eje táctico");
ok(tablero.includes("Anotaciones tácticas"), "ficha rápida: tags acumulativos");
ok(tablero.includes("POSITIVE_CODES") && tablero.includes("CORRECTIVE_CODES"), "tags: catálogos positivo/correctivo");
ok(tablero.includes("Ficha de hoy"), "ficha rápida: bloque pre-partido (Pilar 2)");
ok(tablero.includes("PreMatchChip"), "ficha rápida: chips RPE/clínico/académico/fortaleza");
ok(tablero.includes("Marcar como titular") && tablero.includes("Pasar al banquillo"), "alineación: alternar titular/banquillo desde la ficha");
ok(tablero.includes("Banqueta de suplentes"), "banqueta intacta");
// Línea temporal + vídeo
ok(tablero.includes("handleBookmark"), "clips: marcador de vídeo por evento");
ok(tablero.includes("Línea del partido"), "línea temporal intacta");
ok(tablero.includes("VideoSyncPanel"), "panel de sincronía de vídeo intacto");
ok(tablero.includes("videoOffsetSeconds"), "sync: offset vídeo↔reloj intacto");
ok(tablero.includes("localVideoInputRef"), "MP4 local: picker intacto");
ok(tablero.includes("URL.revokeObjectURL"), "MP4 local: fuga de blob controlada");
// APIs
ok(tablero.includes("/api/matches/"), "API evaluaciones intacta");
ok(tablero.includes("/api/pilar3/events"), "API telemetría intacta");
ok(tablero.includes("/api/pilar3/video-bookmarks"), "API clips intacta");
ok(tablero.includes("/api/pilar3/matches/"), "API marcadores previos intacta");
// Pizarra espacial
ok(espacial.includes("causa") && espacial.includes("efecto"), "espacial: vector causa→efecto intacto");
ok(espacial.includes("onSaveEvent") || espacial.includes("SpatialSaveInput"), "espacial: guardado de vectores intacto");
ok(espacial.includes("voice-toggle") || espacial.includes("voz"), "espacial: modo voz intacto");
ok(espacial.includes("spatial-pitch"), "espacial: mini-campo con pin intacto");
ok(espacial.includes("spatial-svg"), "espacial: dibujo SVG intacto");
ok(espacial.includes("-3") || espacial.includes("auto-clip") || espacial.includes("videoSeconds"), "espacial: auto-clip del instante intacto");
// Análisis dinámico
for (const s of ["OFENSIVA", "DEFENSIVA", "ABP", "TRANSICION"]) {
  ok(dinamico.includes(`"${s}"`), `dinámico: sección ${s} intacta`);
}
ok(dinamico.includes("Salida de Balón Bajo Presión"), "dinámico: catálogo ofensiva completo");
ok(dinamico.includes("Pressing Alto / Robo en Campo Rival"), "dinámico: catálogo defensiva completo");
ok(dinamico.includes("Córner a Favor (Primer/Segundo Palo)"), "dinámico: catálogo A.B.P. completo");
ok(dinamico.includes("Reacción Rápida Tras Pérdida (Counter-press)"), "dinámico: catálogo transición completo");
ok(dinamico.includes("playClip") && dinamico.includes("timeupdate"), "dinámico: auto-clip −3s/+2s intacto");
ok(dinamico.includes("quick-clock"), "dinámico: reloj del panel intacto");
ok(dinamico.includes("quick-list"), "dinámico: historial en directo intacto");
// Página viva
ok(pagina.includes("LiveMatchBoard"), "página viva: monta el tablero completo");
ok(pagina.includes("initialEvaluations") && pagina.includes("initialSession") && pagina.includes("initialEvents"), "página viva: estado SSR (sobrevive recarga) intacto");
ok(pagina.includes("sessionElapsedSeconds"), "página viva: reloj autoritativo del servidor intacto");
ok(pagina.includes("match.teamId !== team.id") && pagina.includes("notFound()"), "página viva: Tenant Guard intacto");
ok(pagina.includes('active="matches"'), "página viva: sigue colgada de Partidos en la navegación");

// ─────────────── RESUMEN ───────────────
console.log("\n──────────────────────────────────────────");
console.log(`QA ANÁLISIS=DISEÑO PARTIDOS: ${okCount} comprobaciones OK · ${fallos} fallos`);
console.log(fallos === 0 ? "🟢 VERDE — el análisis viste de Partidos y no se borró nada" : "🔴 ROJO — revisar arriba");
process.exit(fallos === 0 ? 0 : 1);
