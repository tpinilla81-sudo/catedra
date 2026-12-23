// ============================================================================
// QA — EL ANÁLISIS DE CADA PARTIDO, DENTRO DE PARTIDOS, CON EL DISEÑO QUE HABÍA
// ANTERIORMENTE EN LA PIZARRA EN DIRECTO
// (míster 23-12-2026: «LO ENTENDISTE MAL. LA SECCIÓN ANÁLISIS HAY QUE METERLA
// EN PARTIDOS SIN BORRAR NADA, LUEGO ORGANIZAMOS. EL DISEÑO DE LA INTERFACE
// TIENE QUE SER EL QUE HABÍA ANTERIORMENTE EN PIZARRA EN DIRECTO DENTRO DE
// PARTIDOS»)
// ----------------------------------------------------------------------------
// Verifica (estático):
//   1. DISEÑO RESTAURADO — los 4 ficheros del análisis en directo (live/page +
//      live-match-board + pizarra espacial + análisis dinámico) son IDÉNTICOS
//      byte a byte (SHA-256) al estado que HABÍA ANTERIORMENTE (5c6fb53): el
//      vestuario nocturno vuelve a mandar y no queda ni una clase del
//      re-vestido crema que se aplicó por error.
//   2. EL ANÁLISIS, METIDO EN PARTIDOS — la página /dashboard/matches estrena
//      pestañas «Partidos» y «Análisis»; la pestaña Análisis incrusta el
//      tablón (LiveMatchBoard, el MISMO componente de /dashboard/match/live)
//      con la cabecera del vestuario nocturno, selector de partido y estado
//      vacío honesto. Las consultas son las mismas que las del tablón externo.
//   3. SIN BORRAR NADA — la página de Partidos conserva TODOS sus bloques
//      anteriores intactos: ingesta pendiente, destacado, próximos,
//      analizados, ventana del calendario, nuevo partido, botones hacia el
//      tablón externo y semáforo.
//   4. FUNCIONALIDAD DEL TABLÓN ANCLADA — reloj START/PAUSE/RESUME/FINISH,
//      telemetría, consejero de once + form score, rivales 4-3-3, fichas con
//      pointer capture, pizarra espacial con voz, análisis dinámico con sus 4
//      secciones y vídeo local siguen en los ficheros restaurados.
// Ejecutar:  bun scripts/qa-analisis-diseno.ts
// ============================================================================
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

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
const F_PARTIDOS = `${RAIZ}/src/app/dashboard/matches/page.tsx`;

const pagina = readFileSync(F_PAGINA, "utf8");
const tablero = readFileSync(F_TABLERO, "utf8");
const espacial = readFileSync(F_ESPACIAL, "utf8");
const dinamico = readFileSync(F_DINAMICO, "utf8");
const partidos = readFileSync(F_PARTIDOS, "utf8");

const sha = (txt: string) => createHash("sha256").update(txt).digest("hex");

// ─────────────── 1 · EL DISEÑO QUE HABÍA ANTERIORMENTE ───────────────
console.log("\n──────── 1 · EL DISEÑO QUE HABÍA ANTERIORMENTE (RESTAURADO BYTE A BYTE) ────────");

// SHA-256 de los 4 ficheros en 5c6fb53 — el estado ANTERIOR al re-vestido que
// el míster rechazó. Idénticos = el diseño de la interface es EXACTAMENTE el
// que había anteriormente en la Pizarra en directo dentro de Partidos.
const ANTERIORES: Array<[string, string, string]> = [
  ["src/app/dashboard/match/live/page.tsx", pagina, "1b9c3f04fc25aa6b44560472ad3fe2f87888a745edf8f9c361a37f9a6172aac9"],
  ["src/components/match/live-match-board.tsx", tablero, "e0d9b9867f8a3eb1e032ac28466ff33a8e29e42fe30d728704f4c9a133d3d9cd"],
  ["src/components/match/spatial-event-whiteboard.tsx", espacial, "2352d174bb7bd649eed2bc49a122490e5890ec2144eff6106f0b49e1a958ae77"],
  ["src/components/match/quick-chrono-board.tsx", dinamico, "60ded3d8d10edf3eafcf4723f01ad3ddc0dccc5d7a50a7cffc3c3428ba77037b"],
];
for (const [nombre, contenido, hash] of ANTERIORES) {
  ok(sha(contenido) === hash, `${nombre} — IDÉNTICO al estado anterior (SHA-256 exacto)`);
}

// El vestuario nocturno está presente en la página del tablón
ok(pagina.includes("bg-[#0a1a10]"), "live/page: fondo del vestuario nocturno #0a1a10");
ok(pagina.includes("bg-[#071509]/90 backdrop-blur"), "live/page: cabecera sticky #071509/90 con blur");
ok(pagina.includes("border-[#1c3a26]"), "live/page: borde #1c3a26");
ok(pagina.includes("text-cream"), "live/page: título rival en cream");
ok(pagina.includes("text-brand-400"), "live/page: chip «Directo» en brand-400");
ok(pagina.includes("animate-pulse"), "live/page: Radio del chip «Directo» pulsante");
ok(pagina.includes("hover:text-[#c3d2c2]"), "live/page: enlace «← Partidos» con hover #c3d2c2");

// Y ni una clase del re-vestido crema rechazado en los 4 ficheros
const REVESTIDO = ["bg-white/85", "bg-cream-dark", "border-emerald-500/30", "text-[#8a9a8d]", "text-[#5d7263]"];
for (const token of REVESTIDO) {
  ok(
    !pagina.includes(token) && !tablero.includes(token) && !espacial.includes(token) && !dinamico.includes(token),
    `cero re-vestido crema: «${token}» ausente en los 4 ficheros`,
  );
}

// ─────────────── 2 · EL ANÁLISIS, METIDO EN PARTIDOS ───────────────
console.log("\n──────── 2 · EL ANÁLISIS METIDO EN PARTIDOS (pestaña + tablón embebido) ────────");

// Pestañas
ok(partidos.includes("searchParams: Promise<{ tab?: string; g?: string }>"), "matches/page acepta ?tab= y ?g=");
ok(partidos.includes('tabRaw === "analisis" ? "analisis" : "partidos"'), "la vista se decide por ?tab=analisis");
ok(partidos.includes('const tabActual = (t: "partidos" | "analisis") =>'), "helper aria-current de las pestañas");
ok(
  (partidos.match(/aria-label="Vistas de Partidos"/g) ?? []).length === 2,
  "dos navegaciones de pestañas (una en cada vista) con aria-label",
);
ok(
  (partidos.match(/href="\/dashboard\/matches\?tab=analisis"/g) ?? []).length === 2,
  "la pestaña «Análisis» existe en las dos vistas",
);
ok((partidos.match(/>\s*Análisis\s*</g) ?? []).length >= 2, "etiqueta visible «Análisis» en las pestañas");
ok((partidos.match(/>\s*Partidos\s*</g) ?? []).length >= 3, "etiqueta visible «Partidos» en las pestañas y en la vuelta");

// El shell oscuro del vestuario nocturno, dentro de la página de Partidos
ok(partidos.includes('bg-[#0a1a10]'), "matches/page: la vista Análisis abre el vestuario nocturno #0a1a10");
ok(partidos.includes('bg-[#071509]/90 backdrop-blur'), "matches/page: cabecera oscura sticky con blur");
ok(partidos.includes('border-b border-[#1c3a26]'), "matches/page: borde de cabecera #1c3a26");
ok(partidos.includes('text-[#8aa28d] hover:text-[#c3d2c2]'), "matches/page: enlace «← Partidos» estilo tablón");
ok(partidos.includes("text-2xl font-black text-cream"), "matches/page: título del rival en cream a lo tablón");
ok(partidos.includes("rounded-full border border-brand-600/50 bg-brand-600/10 px-3 py-1 text-xs font-bold text-brand-400"), "matches/page: chip «Directo» EXACTO del tablón");
ok(partidos.includes('<Radio className="w-3.5 h-3.5 animate-pulse" aria-hidden /> Directo'), "matches/page: chip «Directo» con Radio pulsante");
ok(partidos.includes('<ArrowLeft className="w-3.5 h-3.5" aria-hidden /> Partidos'), "matches/page: vuelta a la vista de partidos");

// Selector de partido
ok(partidos.includes('data-testid="analisis-partido-picker"'), "selector de partidos presente (testid)");
ok(partidos.includes("href={`/dashboard/matches?tab=analisis&g=${m.id}`}"), "cada chip del selector lleva a su análisis");
ok(partidos.includes('aria-current={m.id === selValida?.id ? "true" : undefined}'), "el partido elegido queda marcado (aria-current)");
ok(partidos.includes('border border-brand-600/60 bg-brand-600/15 px-2.5 py-1 text-[11px] font-bold text-cream'), "chip del partido seleccionado resaltado");
ok(partidos.includes('border border-[#1c3a26] bg-[#0f2317] px-2.5 py-1 text-[11px] font-bold text-[#8aa28d]'), "chips del resto de partidos en #0f2317/#1c3a26");
ok(partidos.includes('{m.isHome ? "vs" : "@"} {m.opponent}'), "chips con el rival en el formato de la casa");

// Tablón embebido: el MISMO componente
ok(partidos.includes("<LiveMatchBoard"), "matches/page: el tablón LiveMatchBoard vive AQUÍ DENTRO");
ok(partidos.includes("matchId={selValida.id}"), "tablón con el partido elegido");
ok(partidos.includes("players={livePlayers}"), "tablón con la plantilla activa");
ok(partidos.includes("initialEvaluations={liveEvaluations}"), "tablón con evaluaciones y tags previos");
ok(partidos.includes("initialSession={liveSession}"), "tablón con la sesión en directo");
ok(partidos.includes("initialEvents={liveEvents}"), "tablón con la telemetría grabada");

// Consultas idénticas a las del tablón externo
ok(partidos.includes("db.match.findUnique"), "partido elegido cargado por id");
ok(partidos.includes("liveEvaluations: { include: { tags: true } }"), "evaluaciones con sus tags (igual que el tablón)");
ok(partidos.includes("db.matchSession.findUnique"), "sesión en directo (reloj autoritativo del servidor)");
ok(partidos.includes("db.matchTelemetryEvent.findMany"), "telemetría grabada del partido");
ok(partidos.includes("take: 300"), "tope de telemetría igual que el tablón");
ok(partidos.includes("sessionElapsedSeconds(session)"), "minuto calculado con el reloj del servidor");
ok(partidos.includes("seleccionado.teamId === team.id"), "guard de equipo: sólo partidos del equipo activo");
ok(partidos.includes("isActive: true"), "sólo jugadores activos en el tablón");

// Cabecera y estados
ok(partidos.includes('? "vs" : "@"} ${selValida.opponent}`') || partidos.includes('selValida.isHome ? "vs" : "@"'), "título «vs/@ rival» como el tablón");
ok(partidos.includes(': "Análisis en directo"}'), "título por defecto «Análisis en directo»");
ok(partidos.includes('data-testid="analisis-vacio"'), "estado vacío honesto (sin partido elegido)");
ok(partidos.includes("Elige el partido arriba: su pizarra en directo se abre aquí, dentro de Partidos"), "mensaje de bienvenida del estado vacío");
ok(partidos.includes("Ese partido ya no aparece aquí (o no es de este equipo)"), "aviso amable si el ?g= no es válido");
ok(partidos.includes("Cada toque se guarda al instante con el minuto del reloj"), "nota al pie del tablón, tal cual");

// ─────────────── 3 · SIN BORRAR NADA ───────────────
console.log("\n──────── 3 · SIN BORRAR NADA (la página de Partidos íntegra) ────────");

ok(partidos.includes("<CalendarioDialog eventosIniciales={calendario} />"), "ventana emergente del calendario, intacta");
ok(partidos.includes("calendarEvent.findMany"), "carga del calendario del equipo, intacta");
ok(partidos.includes("toEventoDTO"), "DTO del calendario, intacto");
ok(partidos.includes("<NewMatchDialog />"), "botón de nuevo partido, intacto");
ok(partidos.includes("Ingesta pendiente"), "bloque de ingesta pendiente, intacto");
ok(partidos.includes("Registrar ingesta"), "aviso de registro exprés, intacto");
ok(partidos.includes("TriangleAlert"), "icono de alerta de ingesta, intacto");
ok(partidos.includes('"Partido de esta semana" : "Próximo partido"'), "etiqueta del destacado, intacta");
ok(partidos.includes("Otros próximos"), "bloque de otros próximos, intacto");
ok(partidos.includes("Analizados"), "bloque de analizados, intacto");
ok(partidos.includes("SEMAPHORE_META"), "semáforo de sensación, intacto");
ok(partidos.includes("Pizarra en directo"), "botones «Pizarra en directo», intactos");
ok(partidos.includes("`Pizarra en directo vs ${m.opponent}`"), "aria del botón directo, intacta");
ok(partidos.includes("`Análisis en directo vs ${m.opponent}`"), "aria del botón análisis, intacta");
ok((partidos.match(/\/dashboard\/match\/live\?g=\$/g) ?? []).length >= 3, "los 3 accesos al tablón externo /dashboard/match/live siguen");
ok(partidos.includes("mondayOf"), "semana de Madrid, intacta");
ok(partidos.includes("pendingIngest={pending.length}"), "contador de ingesta para el shell, intacto");
ok(partidos.includes('<main className="h-full flex flex-col overflow-hidden bg-cream">'), "la vista de partidos conserva su fondo crema");
ok(partidos.includes("text-[11px] font-black uppercase tracking-widest"), "titulares de sección intactos");
ok(partidos.includes("Pilar 3 · {team.name}"), "cabecera con el equipo, intacta");

// ─────────────── 4 · FUNCIONALIDAD DEL TABLÓN ANCLADA ───────────────
console.log("\n──────── 4 · FUNCIONALIDAD DEL TABLÓN, INTACTA EN EL DISEÑO RESTAURADO ────────");

ok(tablero.includes("export function LiveMatchBoard"), "componente tablón exportado");
ok(tablero.includes('handleClock = async (action: "START" | "PAUSE" | "RESUME" | "FINISH")'), "reloj START/PAUSE/RESUME/FINISH");
ok(tablero.includes("/api/pilar3/matches/${matchId}/telemetry"), "telemetría por API con Tenant Guard");
ok(tablero.includes("export function suggestLineup"), "consejero de once");
ok(tablero.includes("export function computeFormScore"), "form score");
ok(tablero.includes("export function computePitchSlots"), "reparto en el campo");
ok(tablero.includes("4-3-3"), "rivales 4-3-3");
ok(tablero.includes("setPointerCapture") || tablero.includes("touch-action"), "fichas arrastrables (pointer capture)");
ok(tablero.includes('data-testid="btn-dinamico"'), "botón del análisis dinámico");
ok(tablero.includes('data-testid="btn-espacial"'), "botón de la pizarra espacial");
ok(tablero.includes('data-testid="btn-local-video"'), "botón de vídeo local");
ok(tablero.includes('data-testid="local-video-input"'), "selector de MP4 local");
ok(espacial.includes("SpeechRecognition"), "pizarra espacial: Web Speech API");
ok(espacial.includes("voz"), "pizarra espacial: modo voz");
ok(espacial.includes("setPointerCapture") || espacial.includes("touch-action"), "pizarra espacial: arrastre con pointer capture");
ok(dinamico.includes('QuickSectionId = "OFENSIVA" | "DEFENSIVA" | "ABP" | "TRANSICION"'), "análisis dinámico: 4 secciones");
ok(dinamico.includes("sectionLabel"), "análisis dinámico: etiqueta de sección por evento");

// ─────────────── RESUMEN ───────────────
console.log("\n════════════════════════════════════════");
console.log(`  QA ANÁLISIS DENTRO DE PARTIDOS: ${okCount} comprobaciones OK · ${fallos} fallos`);
console.log("════════════════════════════════════════");
if (fallos > 0) process.exit(1);
