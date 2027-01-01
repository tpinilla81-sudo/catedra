// ============================================================================
// QA — ANÁLISIS DE PARTIDOS · MULTI-HERRAMIENTA EN OSCURO (mock del míster)
// ----------------------------------------------------------------------------
// El míster pidió (23-12-2026), dos tandas:
//   1. «INCLUYE LAS HERRAMIENTAS QUE HAY EN EL MÉTODO / TACTIC SUITE MASTER
//      DENTRO DE LA SECCIÓN ANÁLISIS QUE NO TIENE O FALTAN EN ANÁLISIS EN LA
//      SECCIÓN PARTIDOS MANTENIENDO EL DISEÑO».
//   2. «INCLUYE EN ANALISIS DENTRO DE PARTIDOS LAS IMAGENES ADJUNTAS. QUITA
//      LOS BOTONES EN PARTIDOS DE ANALISIS Y PIZARRA EN DIRECTO. SOLO
//      DEJAMOS ANALISIS AL LADO DE PARTIDOS. QUITAR DEL MENU LATERAL
//      ANALISIS. LA HERRAMIENTA ANALISIS QUE QUEDA DENTRO DE PARTIDOS, EN
//      OSCURO, ES UNA HERRAMIENTA MULTI ANALITICA DE PARTIDOS, EVENTOS, COMO
//      ESTA» (mock: pestañas DIRECTO & VIDEO / ESTADÍSTICAS / PLANTILLA & CAP
//      / MÓDULO A.B.P., 4 categorías con borde verde en la elegida y CRONO
//      con INICIAR + velocidades x1/x2/x4/x8).
//
// Verifica (estático):
//   1. DISEÑO MANTENIDO — la pizarra espacial y el análisis dinámico siguen
//      IDÉNTICOS byte a byte (SHA-256 del estado 0f22b6e); el tablón y sus
//      páginas conservan el vestuario nocturno (#0a1a10/#0f2317/#1c3a26) y
//      ni una clase del vestido crema rechazado; el panel nuevo Suite viste
//      el mismo vestuario nocturno.
//   2. EL ANÁLISIS, METIDO EN PARTIDOS — pestañas «Partidos | Análisis», el
//      tablón LiveMatchBoard embebido con las MISMAS consultas y el mismo
//      marco oscuro, selector de partido y estado vacío honesto.
//   3. SIN BORRAR NADA — la página de Partidos íntegra (calendario, ingesta,
//      destacado, próximos, analizados, semáforo) y el tablón íntegro (todos
//      sus handlers, testids, aria y catálogos siguen).
//   4. FUNCIONALIDAD DEL TABLÓN ANCLADA — reloj autoritativo, telemetría,
//      consejero, rivales 4-3-3, pizarra espacial con voz, análisis dinámico,
//      vídeo local: TODO sigue ahí, y el botón Suite se AÑADE sin reordenar.
//   5. SUITE MASTER EN DIRECTO — botón Suite, panel con las herramientas del
//      Método que faltaban (dibujo de 7 herramientas + 5 colores, velocidad
//      x1-x8, escritura por secciones con Inicio/Fin, presets COMPARTIDOS con
//      la Suite Maestra, libreta por partido, A.B.P. completo y Plantilla &
//      CAP con la ficha vigente), ACTION de telemetría + auto-clip −3s/+2s.
//   6. MULTI-ANALISIS COMO EL MOCK + PANTALLA DE PARTIDOS COMO LA IMAGEN —
//      4 pestañas del análisis (DIRECTO & VIDEO / ESTADÍSTICAS / PLANTILLA &
//      CAP / MÓDULO A.B.P.), las 4 categorías con sus hints EXACTOS, CRONO +
//      velocidades compartidas con el panel, Estadísticas de datos REALES,
//      A.B.P. y CAP como pestañas propias; y ESTADÍSTICAS DENTRO DE PARTIDOS
//      (míster 23-12-2026: «estadistica que la has sacado otra vez afuera,
//      tiene que estar dentro de partidos y tiene que estar en cada partdo en
//      el boton estadistica. al pinchar se tiene que abrir la estadistica
//      justo y exactamente igual al que esta fuera en el indice»): cada
//      tarjeta analizada del listado con su botón «Análisis» (deep-link al
//      tablón del partido) y su botón verde «Estadísticas» que abre la
//      pestaña «Estadísticas» de Partidos (?tab=estadisticas) — LA MISMA
//      vista <EstadisticasView> de /dashboard/estadisticas (KPIs + pizarra
//      con heat map + reparto + plantilla, COMPLETA, no quites nada),
//      compartida por la ruta externa y la pestaña: imposible que se
//      desdiferencien; «Pizarra en directo» y «Directo» siguen FUERA del
//      listado; el menú lateral SIN «Análisis» y SIN «Estadísticas» (5
//      entradas).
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

const leer = (p: string) => readFileSync(`${RAIZ}/${p}`, "utf8");
const sha = (txt: string) => createHash("sha256").update(txt).digest("hex");

const pagina = leer("src/app/dashboard/match/live/page.tsx");
const tablero = leer("src/components/match/live-match-board.tsx");
const espacial = leer("src/components/match/spatial-event-whiteboard.tsx");
const dinamico = leer("src/components/match/quick-chrono-board.tsx");
const partidos = leer("src/app/dashboard/matches/page.tsx");
const panel = leer("src/components/match/suite-master-panel.tsx");
const modulos = leer("src/components/match/suite-modules.tsx");
const estadisticas = leer("src/components/match/analisis-estadisticas.tsx");
const paginaEst = leer("src/app/dashboard/estadisticas/page.tsx");
const vistaEst = leer("src/components/dashboard/estadisticas-view.tsx");
const shell = leer("src/components/dashboard/app-shell.tsx");
const pizarraFisica = leer("src/components/dashboard/pizarra-fisica.tsx");
const paginaPizarra = leer("src/app/dashboard/pizarra/page.tsx");
const motor = leer("src/lib/suite-live.ts");
const cap = leer("src/lib/suite-players.ts");
const suiteMaster = leer("src/components/suite/tactical-suite-master.tsx");

// ─────────────── 1 · EL DISEÑO, MANTENIDO ───────────────
console.log("\n──────── 1 · EL DISEÑO MANTENIDO (vestuario nocturno) ────────");

// Los dos paneles que NO se tocan siguen byte a byte al estado 0f22b6e
ok(sha(espacial) === "4e6ef238229b3e0abca2513efe5a1f0e845aa7d9d5f8ac510bd515a25a753e10",
  "pizarra espacial — SHA-256 fijado (barrido copyright 27-12-2026: sin pictogramas emoji, la herramienta intacta)");
ok(sha(dinamico) === "ff1c79f95e900ca7b0325f48ecec9cb3c05993f39364f98ae53246cc76d5f913",
  "análisis dinámico — SHA-256 fijado (Ciclo 10: fases del vídeo y «+ Añadir acción», sin pictogramas emoji nuevos, la herramienta intacta)");

// El tablón conserva el vestuario nocturno (ahora con el panel Suite dentro)
ok(tablero.includes("bg-[#0a1a10]"), "tablón: fondo #0a1a10 del vestuario");
ok(tablero.includes("bg-[#0f2317]"), "tablón: tarjetas #0f2317");
ok(tablero.includes("border-[#1c3a26]"), "tablón: bordes #1c3a26");
ok(tablero.includes("bg-[#071509]/70 backdrop-blur"), "tablón: velo de diálogos #071509/70 con blur");
ok(tablero.includes("text-cream"), "tablón: textos en cream");
ok(tablero.includes("text-brand-400"), "tablón: acentos brand-400");
ok(tablero.includes("text-lime-brand") || tablero.includes("text-lime-brand/70"), "tablón: cal lima de la casa");
ok(tablero.includes("text-[#dfe9d8]"), "tablón: textos claros #dfe9d8");
ok(tablero.includes("text-[#8aa28d]"), "tablón: textos suaves #8aa28d");
ok(tablero.includes("bg-amber-400"), "tablón: ámbar de selección");
ok(tablero.includes("animate-pulse"), "tablón: radio pulsante del directo");
ok(tablero.includes("rounded-3xl"), "tablón: tarjetas redondas de la casa");
ok(tablero.includes("active:scale-95"), "tablón: micro-feedback táctil de los botones");
ok(tablero.includes("bg-brand-600"), "tablón: botones primarios brand-600 con texto oscuro");
ok(tablero.includes("text-[#0a1a10]"), "tablón: texto oscuro sobre brand");
ok(tablero.includes("bg-[#1c3a26]"), "tablón: superficies #1c3a26");
ok(tablero.includes("hover:bg-[#1c3a26]"), "tablón: hovers de la casa");
ok(tablero.includes("border-[#2a4a34]"), "tablón: bordes suaves #2a4a34");
ok(tablero.includes("tabular-nums"), "tablón: reloj con dígitos tabulares");

// La página del tablón externo sigue vistiendo de noche
ok(pagina.includes("bg-[#0a1a10]"), "live/page: fondo del vestuario nocturno #0a1a10");
ok(pagina.includes("bg-[#071509]/90 backdrop-blur"), "live/page: cabecera sticky #071509/90 con blur");
ok(pagina.includes("border-[#1c3a26]"), "live/page: borde #1c3a26");
ok(pagina.includes("text-cream"), "live/page: título rival en cream");
ok(pagina.includes("text-brand-400"), "live/page: chip «Directo» en brand-400");
ok(pagina.includes("animate-pulse"), "live/page: Radio del chip «Directo» pulsante");
ok(pagina.includes("hover:text-[#c3d2c2]"), "live/page: enlace «← Partidos» con hover #c3d2c2");

// La vista Análisis de Partidos, con su marco oscuro de siempre
ok(partidos.includes("bg-[#0a1a10]"), "matches/page: la vista Análisis abre el vestuario nocturno #0a1a10");
ok(partidos.includes("bg-[#071509]/90 backdrop-blur"), "matches/page: cabecera oscura sticky con blur");
ok(partidos.includes("border-b border-[#1c3a26]"), "matches/page: borde de cabecera #1c3a26");
ok(partidos.includes("bg-[#0f2317]"), "matches/page: chips y huecos en #0f2317");
ok(partidos.includes("text-2xl font-black text-cream"), "matches/page: título del rival en cream a lo tablón");
ok(partidos.includes("rounded-full border border-brand-600/50 bg-brand-600/10 px-3 py-1 text-xs font-bold text-brand-400"), "matches/page: chip «Directo» EXACTO del tablón");
ok(partidos.includes("<Radio className=\"w-3.5 h-3.5 animate-pulse\" aria-hidden /> Directo"), "matches/page: chip «Directo» con Radio pulsante");
ok(partidos.includes("<ArrowLeft className=\"w-3.5 h-3.5\" aria-hidden /> Partidos"), "matches/page: vuelta a la vista de partidos");

// El panel Suite NUEVO viste el MISMO vestuario nocturno
ok(panel.includes("#0a1a10"), "panel Suite: fondo #0a1a10");
ok(panel.includes("#0f2317"), "panel Suite: tarjetas #0f2317");
ok(panel.includes("#1c3a26"), "panel Suite: bordes #1c3a26");
ok(panel.includes("text-[#dfe9d8]"), "panel Suite: textos claros #dfe9d8");
ok(panel.includes("text-[#8aa28d]"), "panel Suite: textos suaves #8aa28d");
ok(panel.includes("bg-brand-600"), "panel Suite: botones primarios brand-600");
ok(panel.includes("text-brand-400"), "panel Suite: acentos brand-400");
ok(panel.includes("rounded-3xl"), "panel Suite: mismo radio de tarjeta que el tablón");
ok(panel.includes("bg-[#e3a93c]"), "panel Suite: ámbar de la casa en activos");
ok(panel.includes("#c62f32"), "panel Suite: rojo defensivo de la casa");
ok(panel.includes("#8b5cf6"), "panel Suite: violeta de transiciones de la casa");
ok(panel.includes("animate-pulse"), "panel Suite: pulso de directo en la cabecera");
const REVESTIDO = ["bg-white/85", "bg-cream-dark", "border-emerald-500/30", "text-[#8a9a8d]", "text-[#5d7263]"];
for (const token of REVESTIDO) {
  ok(
    !pagina.includes(token) && !tablero.includes(token) && !espacial.includes(token) && !dinamico.includes(token),
    `cero re-vestido crema: «${token}» ausente en los ficheros oscuros`,
  );
}
const CREMA_PANEL = ["bg-cream", "cream-dark", "border-cream-border", "bg-white/85", "text-peel", "bg-[#f5f2e4]", "bg-cream/"];
for (const token of CREMA_PANEL) {
  ok(!panel.includes(token), `panel Suite: SIN clases del vestido crema («${token}» ausente)`);
}
ok(!REVESTIDO.some((t) => panel.includes(t)), "panel Suite: cero tokens del re-vestido rechazado");

// ─────────────── 2 · EL ANÁLISIS, METIDO EN PARTIDOS ───────────────
console.log("\n──────── 2 · EL ANÁLISIS METIDO EN PARTIDOS (pestaña + tablón embebido) ────────");

ok(partidos.includes("searchParams: Promise<{ tab?: string; g?: string; m?: string; modo?: string }>"), "matches/page acepta ?tab=, ?g=, ?m= y ?modo= (deep-link del análisis PREVIO/PARTIDO, míster 24-12-2026)");
ok(partidos.includes('tabRaw === "analisis"') && partidos.includes('tabRaw === "estadisticas"'), "la vista se decide por ?tab= (partidos | analisis | estadisticas)");
ok(partidos.includes('const tabActual = (t: "partidos" | "analisis" | "estadisticas" | "pizarra" | "tareas") =>'), "helper aria-current de las pestañas (las 5 vistas, Tareas incluida)");
ok(
  (partidos.match(/aria-label="Vistas de Partidos"/g) ?? []).length === 5,
  "CINCO navegaciones de pestañas con aria-label (vista clara, tablón oscuro, estadísticas dentro, pizarra dentro y tareas dentro — T2 del vídeo)",
);
ok(
  (partidos.match(/hrefAnalisisConModo\("previo"\)/g) ?? []).length === 5,
  "la pestaña «Análisis previo» existe en las CINCO barras de vistas (míster 24-12-2026: «el boton analisis, dividirlo en dos»)",
);
ok(
  (partidos.match(/hrefAnalisisConModo\("partido"\)/g) ?? []).length === 5,
  "la pestaña «Análisis partido» existe en las CINCO barras de vistas (la otra mitad del botón partido en dos)",
);
ok(
  (partidos.match(/href="\/dashboard\/matches\?tab=estadisticas"/g) ?? []).length === 5,
  "la pestaña «Estadísticas» existe en las CINCO barras de vistas (ESTADÍSTICAS DENTRO)",
);
ok(
  (partidos.match(/href="\/dashboard\/matches\?tab=pizarra"/g) ?? []).length === 5,
  "la pestaña «Pizarra» existe en las CINCO barras de vistas (PIZARRA DENTRO)",
);
ok(
  (partidos.match(/href="\/dashboard\/matches\?tab=tareas"/g) ?? []).length === 5,
  "la pestaña «Tareas» existe en las CINCO barras de vistas (T2 del vídeo: LAS TAREAS DE LA SEMANA DENTRO)",
);
ok(
  partidos.includes("tareas-dentro-partidos") && partidos.includes("tareas-semana-pill") && partidos.includes("tareas-partido-picker") && partidos.includes("tareas-vacio"),
  "la vista Tareas lleva sus testids (raíz, pill de la semana, picker de partido y vacío)",
);
ok(
  partidos.includes("teamId_weekStart") && partidos.includes("mondayOf(selTareas.kickoffAt)"),
  "la semana del partido se resuelve con el microciclo de SU semana de Madrid (mondayOf + teamId_weekStart)",
);
ok(
  partidos.includes("TASK_TIPOS"),
  "las familias de las tareas se etiquetan con la taxonomía oficial (TASK_TIPOS)",
);
ok(
  partidos.includes("/dashboard/tareas") && !partidos.includes("Generar desde PDF"),
  "flujo MANUAL: la pestaña remite al Taller y SIN rastro del importador de PDF",
);
ok((partidos.match(/Análisis previo/g) ?? []).length >= 4, "etiqueta visible «Análisis previo» en las pestañas (y en el botón de cada tarjeta)");
ok((partidos.match(/Análisis partido/g) ?? []).length >= 4, "etiqueta visible «Análisis partido» en las pestañas (y en el botón de cada tarjeta)");
ok((partidos.match(/>\s*Partidos\s*</g) ?? []).length >= 3, "etiqueta visible «Partidos» en las pestañas y en la vuelta");

ok(partidos.includes("<LiveMatchBoard"), "matches/page: el tablón LiveMatchBoard vive AQUÍ DENTRO");
ok(partidos.includes("matchId={selValida.id}"), "tablón con el partido elegido");
ok(partidos.includes("players={livePlayers}"), "tablón con la plantilla activa");
ok(partidos.includes("initialEvaluations={liveEvaluations}"), "tablón con evaluaciones y tags previos");
ok(partidos.includes("initialSession={liveSession}"), "tablón con la sesión en directo");
ok(partidos.includes("initialEvents={liveEvents}"), "tablón con la telemetría grabada");
ok(partidos.includes("suitePlayers={suitePlayers}"), "tablón embebido recibe la Plantilla & CAP para la Suite");

ok(partidos.includes("db.match.findUnique"), "partido elegido cargado por id");
ok(partidos.includes("liveEvaluations: { include: { tags: true } }"), "evaluaciones con sus tags (igual que el tablón)");
ok(partidos.includes("db.matchSession.findUnique"), "sesión en directo (reloj autoritativo del servidor)");
ok(partidos.includes("db.matchTelemetryEvent.findMany"), "telemetría grabada del partido");
ok(partidos.includes("take: 300"), "tope de telemetría igual que el tablón");
ok(partidos.includes("sessionElapsedSeconds(session)"), "minuto calculado con el reloj del servidor");
ok(partidos.includes("seleccionado.teamId === team.id"), "guard de equipo: sólo partidos del equipo activo");
ok(partidos.includes("isActive: true"), "sólo jugadores activos en el tablón");

ok(partidos.includes("data-testid=\"analisis-partido-picker\""), "selector de partidos presente (testid)");
ok(partidos.includes("href={`/dashboard/matches?tab=analisis&g=${m.id}&modo=${modoAnalisis}`"), "cada chip del selector lleva a su análisis CON EL MODO que se está viendo (previo|partido)");
ok(partidos.includes("aria-current={m.id === selValida?.id ? \"true\" : undefined}"), "el partido elegido queda marcado (aria-current)");
ok(partidos.includes("border border-brand-600/60 bg-brand-600/15 px-2.5 py-1 text-[11px] font-bold text-cream"), "chip del partido seleccionado resaltado");
ok(partidos.includes("border border-[#1c3a26] bg-[#0f2317] px-2.5 py-1 text-[11px] font-bold text-[#8aa28d]"), "chips del resto de partidos en #0f2317/#1c3a26");
ok(partidos.includes("{m.isHome ? \"vs\" : \"@\"} {m.opponent}"), "chips con el rival en el formato de la casa");
ok(partidos.includes(": \"Análisis en directo\"}"), "título por defecto «Análisis en directo»");
ok(partidos.includes("data-testid=\"analisis-vacio\""), "estado vacío honesto (sin partido elegido)");
ok(partidos.includes("Elige el partido arriba: su pizarra en directo se abre aquí, dentro de Partidos"), "mensaje de bienvenida del estado vacío");
ok(partidos.includes("Ese partido ya no aparece aquí (o no es de este equipo)"), "aviso amable si el ?g= no es válido");
ok(partidos.includes("Cada toque se guarda al instante con el minuto del reloj"), "nota al pie del tablón, tal cual");

// ─────────────── 3 · SIN BORRAR NADA ───────────────
console.log("\n──────── 3 · SIN BORRAR NADA (Partidos íntegro + tablón íntegro) ────────");

ok(partidos.includes("<CalendarioDialog eventosIniciales={calendario} />"), "ventana emergente del calendario, intacta");
ok(partidos.includes("calendarEvent.findMany"), "carga del calendario del equipo, intacta");
ok(partidos.includes("toEventoDTO"), "DTO del calendario, intacto");
ok(partidos.includes("<NewMatchDialog />"), "botón de nuevo partido, intacto");
ok(partidos.includes("Ingesta pendiente"), "bloque de ingesta pendiente, intacto");
ok(partidos.includes("Registrar ingesta"), "aviso de registro exprés, intacto");
ok(partidos.includes("TriangleAlert"), "icono de alerta de ingesta, intacto");
ok(partidos.includes("\"Partido de esta semana\" : \"Próximo partido\""), "etiqueta del destacado, intacta");
ok(partidos.includes("Otros próximos"), "bloque de otros próximos, intacto");
ok(partidos.includes("Analizados"), "bloque de analizados, intacto");
ok(partidos.includes("SEMAPHORE_META"), "semáforo de sensación, intacto");
// PANTALLA DE PARTIDOS COMO LA IMAGEN (23-12-2026) y corrección FINAL del
// mismo día («la has sacado otra vez afuera… al pinchar se tiene que abrir
// la estadistica justo y exactamente igual al que esta fuera en el indice»):
// cada tarjeta analizada abre AQUÍ, en Partidos, la herramienta
// multi-analítica del partido («Análisis» entra al tablón ?tab=analisis&g=)
// y LA ESTADÍSTICA COMPLETA del índice («Estadísticas» → ?tab=estadisticas,
// la MISMA <EstadisticasView>); cero accesos al tablón externo.
ok(partidos.includes('data-testid="btn-analisis-previo-partido"'), "el CUARTETO del míster: botón «Análisis previo» en cada tarjeta (ROJO sin trabajar / VERDE con previoAt)");
ok(partidos.includes('data-testid="btn-analisis-partido"'), "el CUARTETO del míster: botón «Análisis partido» en cada tarjeta (ROJO sin analizar / VERDE analizado)");
ok(partidos.includes('data-testid="btn-estadisticas-partido"'), "el CUARTETO del míster: botón «Estadísticas» en cada tarjeta (a la par del análisis partido)");
ok(partidos.includes("href={`/dashboard/matches?tab=analisis&g=${id}&modo=previo`}"), "«Análisis previo» abre el tablón del partido en MODO PREVIO, DENTRO de Partidos");
ok(partidos.includes("href={`/dashboard/matches?tab=analisis&g=${id}&modo=partido`}"), "«Análisis partido» abre el tablón del partido en MODO PARTIDO, DENTRO de Partidos");
ok(partidos.includes("href={`/dashboard/matches?tab=estadisticas&g=${id}`}"), "«Estadísticas» abre la estadística EXACTA del índice, DENTRO de Partidos (?tab=estadisticas&g=)");
ok(partidos.includes("BarChart3"), "botón «Estadísticas» con el icono de barras del mock");
ok(partidos.includes("aria-label={`Ficha e ingesta del partido"), "la tarjeta conserva su enlace canónico a la ficha e ingesta");
ok(!partidos.includes("Pizarra en directo"), "mock tachado: SIN botón «Pizarra en directo» en el listado");
ok(!partidos.includes("aria-label={`Pizarra en directo vs"), "mock tachado: SIN aria del botón directo por partido");
ok(!partidos.includes(">Directo</span>"), "mock tachado: SIN botón «Directo» por partido");
ok((partidos.match(/\/dashboard\/match\/live\?g=\$/g) ?? []).length === 0, "cero accesos por partido al tablón externo (el Análisis vive en su pestaña)");
ok(partidos.includes('aria-label="Vistas de Partidos"'), "las pestañas «Partidos | Análisis» siguen (el Análisis, al lado de Partidos)");
ok(partidos.includes("initialView={moduloVista}"), "deep-link: la página pasa el módulo de entrada al tablón");
ok(partidos.includes('mRaw === "estadisticas"'), "deep-link: ?m=estadisticas se parsea a ESTADÍSTICAS");
ok(partidos.includes("mondayOf"), "semana de Madrid, intacta");
ok(partidos.includes("pendingIngest={pending.length}"), "contador de ingesta para el shell, intacto");
ok(partidos.includes('<main className="h-full flex flex-col overflow-hidden bg-cream">'), "la vista de partidos conserva su fondo crema");
ok(partidos.includes("Pilar 3 · {team.name}"), "cabecera con el equipo, intacta");
ok(partidos.includes("CalendarDays"), "icono de la cabecera de partidos, intacto");
ok(tablero.includes("export type AnalisisView"), "tablón: módulo de entrada EXPORTADO para el deep-link del listado");
ok(tablero.includes("initialView?: AnalisisView"), "tablón: acepta el módulo de entrada sin romper a quien no lo pasa");
ok(tablero.includes('setAnalisisView(initialView ?? "DIRECTO")'), "tablón: la pestaña activa sigue al deep-link sin perder estado");
ok(tablero.includes("handleClock = async (action: \"START\" | \"PAUSE\" | \"RESUME\" | \"FINISH\")"), "reloj START/PAUSE/RESUME/FINISH");
ok(tablero.includes("handleAction"), "hechos de juego 1-toque");
ok(tablero.includes("handleSetStatus"), "estados 1-toque de la ficha rápida");
ok(tablero.includes("handleAddTag"), "anotaciones tácticas acumulativas");
ok(tablero.includes("handleToggleStarter"), "titular / banquillo");
ok(tablero.includes("handleConsejero"), "consejero de once");
ok(tablero.includes("handleBookmark"), "clips de vídeo manuales");
ok(tablero.includes("handleSpatialSave"), "pizarra espacial: guardado");
ok(tablero.includes("handleQuickSave"), "análisis dinámico: guardado");
ok(tablero.includes("handleSuiteSave"), "Suite Master: guardado (NUEVO, sin tocar lo anterior)");
ok(tablero.includes("postTelemetry"), "telemetría centralizada");
ok(tablero.includes("/api/pilar3/events"), "API de eventos en directo");
ok(tablero.includes("/api/pilar3/video-bookmarks"), "API de clips de vídeo");
ok(tablero.includes("/api/matches/${matchId}/evaluations"), "API de evaluaciones con Tenant Guard");
ok(tablero.includes("/api/pilar3/matches/${matchId}/telemetry"), "telemetría leída con Tenant Guard");
ok(tablero.includes("SET_VIDEO"), "sincronización de vídeo por telemetría");
ok(tablero.includes("VideoSyncPanel"), "panel de sincronización de vídeo");
ok(tablero.includes("parseVideoUrl"), "parser de vídeo (YouTube / mp4 directo)");
ok(tablero.includes("TEAM_ACTION_VALUES"), "hechos colectivos del reloj");
ok(tablero.includes("STATE_DOT"), "estados de la línea temporal con puntos de color CSS (cero emoji, barrido copyright)");
ok(tablero.includes("POSITIVE_CODES") && tablero.includes("CORRECTIVE_CODES"), "tags positivos y correctivos");
ok(tablero.includes("PITCH_LANES") && tablero.includes("LANE_OF") && tablero.includes("BASE_X"), "colocación por demarcación intacta");
ok(tablero.includes("RIVALES_433"), "rivales 4-3-3 arrastrables");
ok(tablero.includes("suppressClickRef"), "clic vs arrastre resuelto (ficha no se abre al soltar)");
ok(tablero.includes("balón"), "balón arrastrable a su pie");
ok(tablero.includes("Ficha de hoy"), "bloque pre-partido Pilar 2 en la ficha");
ok(tablero.includes("rpeLoadLevel"), "carga RPE en la ficha");
ok(tablero.includes("PLAYER_STATUS_META"), "estados de disponibilidad");
ok(tablero.includes("eventDot") && tablero.includes("eventLabel"), "línea temporal legible");
ok(tablero.includes("minuteOfElapsed") && tablero.includes("formatClock"), "minuto y reloj del tablón");
ok(tablero.includes("ACTION_PRESETS") && tablero.includes("actionMeta"), "catálogo de hechos de juego");
ok(tablero.includes("sessionElapsedSeconds") || tablero.includes("clockStartedAt"), "reloj autoritativo del servidor");
ok(tablero.includes("bookmarked"), "marcadores de vídeo restaurados tras recarga");
ok(tablero.includes("Línea del partido"), "línea temporal visible");

// ─────────────── 4 · FUNCIONALIDAD DEL TABLÓN ANCLADA ───────────────
console.log("\n──────── 4 · FUNCIONALIDAD DEL TABLÓN, INTACTA ────────");

ok(tablero.includes("export function suggestLineup"), "consejero de once (exportado y testeable)");
ok(tablero.includes("export function computeFormScore"), "form score (exportado y testeable)");
ok(tablero.includes("export function computePitchSlots"), "reparto en el campo (exportado y testeable)");
ok(tablero.includes("4-3-3"), "rivales 4-3-3");
ok(tablero.includes("setPointerCapture"), "fichas arrastrables (pointer capture)");
ok(tablero.includes("touchAction"), "arrastre táctil sin scroll fantasma");
ok(tablero.includes("requestAnimationFrame"), "arrastre a 60fps con rAF");
ok(tablero.includes('data-testid="btn-dinamico"'), "botón del análisis dinámico");
ok(tablero.includes('data-testid="btn-espacial"'), "botón de la pizarra espacial");
ok(tablero.includes('data-testid="btn-local-video"'), "botón de vídeo local");
ok(tablero.includes('data-testid="local-video-input"'), "selector de MP4 local");
ok(tablero.includes('data-testid="local-video-name"'), "nombre del MP4 cargado");
ok(tablero.includes("URL.createObjectURL"), "blob local del navegador (nada se sube)");
ok(tablero.includes("URL.revokeObjectURL"), "blob liberado al cambiar/desmontar (sin fugas)");
ok(espacial.includes("SpeechRecognition"), "pizarra espacial: Web Speech API");
ok(espacial.includes("voz"), "pizarra espacial: modo voz");
ok(espacial.includes("setPointerCapture") || espacial.includes("touch-action"), "pizarra espacial: arrastre con pointer capture");
ok(dinamico.includes("QuickSectionId = \"OFENSIVA\" | \"DEFENSIVA\" | \"ABP\" | \"TRANSICION\" | \"JUGADORES\""), "análisis dinámico: 5 secciones (Ciclo 10 añade JUGADORES)");
ok(dinamico.includes("sectionLabel"), "análisis dinámico: etiqueta de sección por evento");
ok(dinamico.includes("- 3") && dinamico.includes("+ 2"), "análisis dinámico: clips −3s/+2s");
ok(tablero.includes("quickRows"), "análisis dinámico: historial de filas");
ok(tablero.includes("banqueta") || tablero.includes("Banqueta de suplentes"), "banqueta de suplentes");
ok(tablero.includes("Form {formScores"), "form score visible en la banqueta");
ok(tablero.includes("aria-label"), "accesibilidad del tablón");
ok(tablero.includes("role=\"toolbar\""), "toolbar del material de pizarra");
ok(tablero.includes("aria-pressed"), "botones con estado aria-pressed");
ok(tablero.includes("aria-modal=\"true\""), "diálogos modales accesibles");
ok(tablero.includes("El consejero confirma el once actual"), "consejero honesto cuando nada cambia");

// ─────────────── 5 · SUITE MASTER EN DIRECTO ───────────────
console.log("\n──────── 5 · SUITE MASTER EN DIRECTO (las herramientas que faltaban) ────────");

// Botón Suite (añadido tras Dinámico, sin reordenar)
ok(tablero.includes("Layers"), "tablón: icono Layers para el botón Suite");
ok(tablero.includes('data-testid="btn-suite"'), "tablón: botón Suite (testid btn-suite)");
ok(tablero.includes("aria-expanded={suiteOpen}"), "botón Suite con aria-expanded");
ok(tablero.includes('aria-label="Suite Master en directo'), "botón Suite con aria-label propio");
ok(tablero.indexOf("btn-dinamico") < tablero.indexOf("btn-suite"), "el botón Suite aparece DESPUÉS de Dinámico");
ok(tablero.indexOf("btn-espacial") < tablero.indexOf("btn-dinamico"), "el orden anterior Espacial → Dinámico se conserva");
ok(tablero.includes("suiteOpen") && tablero.includes("setSuiteOpen"), "estado suiteOpen del tablón");
ok(tablero.includes("savingSuite"), "estado savingSuite del tablón");
ok(tablero.includes("<SuiteMasterPanel"), "tablón: renderiza el panel Suite");
ok(tablero.includes("suitePlayers?: SuitePlayerData[]"), "prop suitePlayers opcional (compatibilidad total)");
ok(tablero.includes("suitePlayers = []"), "prop suitePlayers con default []");
ok(tablero.includes("suitePlayers={suitePlayers}"), "panel recibe la Plantilla & CAP");
ok(tablero.includes("onSaveEvent={handleSuiteSave}"), "panel recibe el handler del tablón");
ok(tablero.includes("saving={savingSuite}"), "panel recibe el saving del tablón");
ok(tablero.includes("localVideo={localVideo}"), "panel comparte el MP4 local del tablero");
ok(tablero.includes("onPickLocalVideo={() => localVideoInputRef.current?.click()}"), "panel comparte el picker del tablero (un solo input)");

// Cauce del registro: ACTION + auto-clip + fila de libreta
ok(tablero.includes("playerId: null, type: \"ACTION\", value: input.eventLabel"), "Suite → ACTION de telemetría (texto libre, sin responsable)");
ok(tablero.includes("videoTimestampSeconds: input.videoSeconds"), "auto-clip con el segundo de vídeo del panel");
ok(tablero.includes("annotationCount: input.annotations.length"), "la fila cuenta los dibujos");
ok(tablero.includes("clockText: formatClock(elapsedSeconds)"), "fila sellada con el reloj AUTORITATIVO");
ok(tablero.includes("videoOffsetSec: input.videoSeconds"), "fila con el offset de vídeo para ▶ Clip");
ok(tablero.includes("annotations: input.annotations"), "los trazos viajan CON el evento");
ok(tablero.includes("No se pudo registrar el evento de la Suite"), "error con toast propio (no silencio)");
ok(tablero.includes("SuiteSaveInput") && tablero.includes("SuiteSaveResult"), "tipos del motor en el cauce");

// CAP construido en las DOS páginas (misma ruta que analisis-cualitativo)
ok(partidos.includes("buildSuitePlayers"), "Partidos: CAP con buildSuitePlayers");
ok(partidos.includes("playerEvaluation.findMany"), "Partidos: fichas vigentes en UNA consulta");
ok(partidos.includes("select: { playerId: true, data: true }"), "Partidos: consulta playerId+data (igual que la Suite)");
ok(pagina.includes("buildSuitePlayers"), "tablón externo: CAP con buildSuitePlayers");
ok(pagina.includes("playerEvaluation.findMany"), "tablón externo: fichas vigentes en UNA consulta");
ok(pagina.includes("select: { playerId: true, data: true }"), "tablón externo: consulta playerId+data");
ok(cap.includes("SUITE_CAPACITY_BLOCKS"), "CAP: 4 bloques de la Suite (fisicas/tecnica/inteligencia/psicologicos)");
ok(cap.includes("EVAL_BLOCK_DEFAULTS"), "CAP: etiquetas de la taxonomía como respaldo");
ok(cap.includes("normalizeEvaluationData"), "CAP: el JSON pasa por el normalizador oficial");
ok(cap.includes("blockAverage"), "CAP: Avg por bloque con blockAverage (mismo cálculo)");
ok(cap.includes("parsed ? m.score : null"), "CAP: sin ficha → notas a null (nada inventado)");
ok(cap.includes("hasEval: parsed != null"), "CAP: hasEval fiel a la ficha normalizada");
ok(cap.includes("metrics.slice(0, 6)"), "CAP: 6 métricas por bloque (4×6, como el mock)");

// Herramientas de dibujo (las 7 del mock)
ok(panel.includes("suite-live-tool-none") && panel.includes("Ver"), "Suite: herramienta Ver");
ok(panel.includes("suite-live-tool-move") && panel.includes("Mover / Girar"), "Suite: herramienta Mover / Girar");
ok(panel.includes("suite-live-tool-pass") && panel.includes("Flecha"), "Suite: herramienta Flecha");
ok(panel.includes("suite-live-tool-run") && panel.includes("Carrera"), "Suite: herramienta Carrera");
ok(panel.includes("suite-live-tool-zone") && panel.includes("Zona"), "Suite: herramienta Zona");
ok(panel.includes("suite-live-tool-line") && panel.includes("Línea"), "Suite: herramienta Línea");
ok(panel.includes("suite-live-tool-text") && panel.includes("Texto"), "Suite: herramienta Texto");
ok(panel.includes('aria-label="Grosor del trazo"'), "Suite: grosor accesible");
ok(panel.includes("<option value={2}>Fino</option>") && panel.includes("<option value={3}>Medio</option>") && panel.includes("<option value={6}>Grueso</option>"), "Suite: Fino/Medio/Grueso (2/3/6)");
ok(panel.includes("suite-live-label") && panel.includes("Etiqueta..."), "Suite: etiqueta de texto con placeholder de la Suite");
ok(panel.includes("suite-live-undo") && panel.includes("Deshacer último trazo"), "Suite: deshacer");
ok(panel.includes("suite-live-clear") && panel.includes("Borrar todos los dibujos"), "Suite: borrar todo");
ok(panel.includes("suite-live-png") && panel.includes("PNG"), "Suite: exportar PNG");
ok(panel.includes("exportSnapshot") && panel.includes("futbol-analisis-"), "Suite: PNG con fotograma + dibujos (mismo nombre que la Suite)");
ok(panel.includes("DRAW_COLORS"), "Suite: los 5 colores vienen del motor");
ok(panel.includes("suite-live-color-${ci}"), "Suite: colores parametrizados");
ok(panel.includes('style={{ backgroundColor: c }}'), "Suite: swatch real del color");
ok(panel.includes("setPointerCapture") && panel.includes("touch-none"), "Suite: dibujo con dedo o ratón (pointer capture)");
ok(panel.includes("hitTestSuiteStroke") && panel.includes("hitTestSuiteRotateHandle"), "Suite: mover/golpear con el motor puro");
ok(panel.includes("translateSuiteStroke") && panel.includes("rotateSuiteStrokeToPoint"), "Suite: mover y girar con el motor puro");
ok(panel.includes("#38bdf8") && panel.includes("getSuiteRotateHandlePoint"), "Suite: tirador de rotación celeste (igual que la Suite)");
ok(panel.includes("hexToRgba"), "Suite: zonas con relleno translúcido");
ok(panel.includes("lineDash") || panel.includes("setLineDash"), "Suite: carreras punteadas (igual que la Suite)");
ok(panel.includes("pointer-events-none") && panel.includes("cursor-crosshair") && panel.includes("cursor-grab"), "Suite: cursores por herramienta (Ver/Mover/dibujar)");
ok(panel.includes("h-[calc(100%-44px)]"), "Suite: lienzo SIN tapar los controles del vídeo");
ok(panel.includes("strokes.length === 0") && panel.includes("disabled"), "Suite: deshacer/borrar deshabilitados sin trazos");

// Velocidad sincronizada
ok(panel.includes("SUITE_LIVE_SPEEDS"), "Suite: velocidades del motor");
ok(panel.includes("suite-live-speed-${sp}") && panel.includes("x{sp}"), "Suite: botones x1/x2/x4/x8");
ok(panel.includes("playbackRate = speed"), "Suite: velocidad manda sobre el vídeo");
ok(panel.includes('aria-label="Velocidad sincronizada de vídeo y cronómetro"'), "Suite: mismo aria de velocidad que la Suite Maestra");
ok(panel.includes("{speed}x"), "Suite: la velocidad se muestra junto al vídeo");

// Vídeo
ok(panel.includes("suite-live-video") && panel.includes("suite-live-canvas"), "Suite: vídeo + lienzo con testid");
ok(panel.includes("suite-live-video-empty") && panel.includes("suite-live-video-pick"), "Suite: sin vídeo → hueco amable");
ok(panel.includes("kind === \"youtube\""), "Suite: aviso específico para YouTube (descárgalo como MP4)");
ok(panel.includes("parseVideoUrl") && panel.includes("directUrl"), "Suite: mp4 directo de la sesión + blob local manda");
ok(panel.includes("suite-live-video-name") && panel.includes("Cambiar MP4"), "Suite: nombre del vídeo y cambiar MP4");
ok(panel.includes("onPickLocalVideo"), "Suite: picker compartido del tablero");

// Secciones + escritura libre + intervalos
ok(panel.includes("suite-live-section-${s.id}") && panel.includes("OFENSIVA"), "Suite: sección Ofensiva");
ok(panel.includes("DEFENSIVA"), "Suite: sección Defensiva");
ok(panel.includes("ABP"), "Suite: sección A.B.P.");
ok(panel.includes("TRANSICIONES"), "Suite: sección Transiciones");
ok(panel.includes("Construcción & Ataque") && panel.includes("Pressing & Bloque"), "Suite: hints del mock (Ofensiva/Defensiva)");
ok(panel.includes("Balón Parado") && panel.includes("Ataque-defensa y defensa-ataque"), "Suite: hints del mock (ABP/Transiciones)");
ok(panel.includes("suite-live-text") && panel.includes("suite-live-section-title"), "Suite: escritura libre con título de sección");
ok(panel.includes("suite-live-start") && panel.includes("▶ Inicio"), "Suite: Inicio del intervalo");
ok(panel.includes("suite-live-finish") && panel.includes("Fin"), "Suite: Fin del intervalo");
ok(panel.includes("suite-live-instant") && panel.includes("Registrar"), "Suite: registro instantáneo");
ok(panel.includes("suite-live-start-chip") && panel.includes("Inicio marcado"), "Suite: chip del inicio marcado");
ok(panel.includes("formatSecondsShort(startSec)") && panel.includes("durationSec"), "Suite: rango sellado mm:ss-mm:ss (Ns)");
ok(panel.includes("key === \"Enter\""), "Suite: Enter registra (como en la Suite)");
ok(panel.includes("Evento ${activeSection}"), "Suite: texto vacío → nombre por sección (igual que la Suite)");

// Presets COMPARTIDOS con la Suite Maestra
ok(panel.includes("SECTION_PRESETS_STORAGE_KEY"), "Suite: usa la clave de presets del motor");
ok(motor.includes('"catedra_section_saved_events_v1"'), "motor: la clave EXACTA de la Suite Maestra");
ok(suiteMaster.includes('"catedra_section_saved_events_v1"'), "Suite Maestra: la MISMA clave (libreta compartida)");
ok(panel.includes("toLowerCase() ==="), "Suite: presets sin duplicados (comparación insensible)");
ok(panel.includes("suite-live-presets") && panel.includes("compartidos con la Suite Maestra"), "Suite: presets visibles y etiquetados como compartidos");
ok(panel.includes("handleDeleteSavedSectionEvent"), "Suite: presets borrables (✕)");

// Libreta en directo POR PARTIDO
ok(motor.includes("catedra.suite.live.events.v1"), "motor: libreta POR PARTIDO (clave con matchId)");
ok(motor.includes("libretaKey(matchId)"), "motor: clave derivada del matchId");
ok(panel.includes("loadSuiteLiveRows(matchId)") && panel.includes("persistSuiteLiveRows(matchId, rows)"), "Suite: libreta carga y persiste por partido");
ok(motor.includes("slice(0, SUITE_LIVE_MAX_ROWS)"), "motor: techo de filas en la libreta");
ok(panel.includes("suite-live-history") && panel.includes("suite-live-empty"), "Suite: libreta con estado vacío");
ok(panel.includes("suite-live-row-${r.id}") && panel.includes("suite-live-time-${r.id}") && panel.includes("suite-live-label-${r.id}"), "Suite: filas con hora y etiqueta");
ok(panel.includes("suite-live-section-${r.id}") && panel.includes("sectionLabel"), "Suite: chip de sección por fila");
ok(panel.includes("Palette") && panel.includes("restoreEventAnnotations") && panel.includes("annotationCount"), "Suite: restaurar los dibujos 🎨 del evento");
ok(panel.includes("▶ Clip") && panel.includes("playClip"), "Suite: clip del instante");
ok(panel.includes("Math.max(0, offset - 3)") && panel.includes("offset + 2"), "Suite: ventana del clip −3s/+2s");
ok(panel.includes("handleDeleteRow") && panel.includes("suite-live-del-"), "Suite: borrar fila de la libreta");
ok(panel.includes("se guarda en este navegador"), "Suite: la libreta es local (honesta con el míster)");

// A.B.P. con la MISMA fuente de verdad (el módulo vive en suite-modules.tsx
// y lo usan el panel Y la pestaña MÓDULO A.B.P. del análisis)
ok(modulos.includes("SUITE_ABP_ACTIONS") && modulos.includes("SUITE_ABP_RESULTS") && modulos.includes("composeAbpLabel"), "Suite: catálogo A.B.P. importado de tactical-suite.ts");
ok(modulos.includes("suite-live-abp-tile-${a.id}"), "Suite: tiles A.B.P. parametrizados");
ok(modulos.includes("suite-live-abp-side-${a.id}-${si === 0 ? \"favor-izq\" : si === 1 ? \"favor-der\" : si === 2 ? \"contra-izq\" : \"contra-der\"}"), "Suite: favor/contra IZQ/DER parametrizados (Ciclo 9: 4 lados)");
ok(modulos.includes("suite-live-abp-result-${i}"), "Suite: 6 resultados parametrizados");
ok(modulos.includes("suite-live-abp-compose") && modulos.includes("suite-live-abp-compose-empty"), "Suite: etiqueta compuesta visible (o su hueco honesto)");
ok(modulos.includes("suite-live-abp-register") && modulos.includes("Registrar en directo"), "Suite: registrar A.B.P.");
ok(modulos.includes("3500") && modulos.includes("setAbpFlash"), "Suite: flash de confirmación 3.5s (igual que la Suite)");
ok(panel.includes('section: "ABP"') && panel.includes("registerAbpPanel"), "Suite: el A.B.P. del panel registra en la sección ABP con el cauce real");
ok(modulos.includes("onRegister: (label: string) => Promise<boolean>"), "Suite: el módulo A.B.P. recibe el cauce del padre (tablón o pestaña)");
ok(suiteMaster.includes("composeAbpLabel") && suiteMaster.includes("SUITE_ABP_ACTIONS"), "Suite Maestra: la fuente común sigue intacta");
ok(motor.includes("140") || motor.includes("slice(0, 140)"), "motor: etiqueta con techo 140 (como composeAbpLabel)");

// Plantilla & CAP (módulo compartido: panel + pestaña PLANTILLA & CAP)
ok(modulos.includes("suite-live-players") && modulos.includes("suite-live-player-${i}"), "Suite: selector de jugadores");
ok(modulos.includes("suite-live-player-name-${i}"), "Suite: nombre del jugador visible");
ok(modulos.includes("suite-live-overall") && modulos.includes("Media global"), "Suite: media global del jugador");
ok(modulos.includes("Sin evaluación vigente") && modulos.includes("Sin evaluar"), "Suite: sin ficha → honesto");
ok(modulos.includes("suite-live-bloque-${b.key}") && modulos.includes("suite-live-avg-${b.key}"), "Suite: bloques y Avg por bloque");
ok(modulos.includes("suite-live-metric-${b.key}-${mi}"), "Suite: métricas parametrizadas");
ok(modulos.includes("dashboard/players/${selectedPlayer.id}"), "Suite: enlace a la Ficha de Rendimiento");
ok(modulos.includes("headerClass") && modulos.includes("accent"), "Suite: cabecera y acento por bloque (los de la Suite)");
ok(modulos.includes("score == null ? \"—\""), "Suite: nota vacía → guion (nunca inventa)");
ok(modulos.includes("suite-live-players-empty"), "Suite: plantilla vacía → mensaje honesto");

// El motor y el cauce, coherentes con la Suite Maestra
ok(motor.includes("export function composeSuiteEventLabel"), "motor: etiqueta compuesta exportada");
ok(motor.includes("export function formatSecondsShort"), "motor: mm:ss corto exportado");
ok(motor.includes('padStart(2, "0")'), "motor: mm:ss SIEMPRE con padStart (00:05, no 00:5)");
ok(motor.includes('"#facc15", "#ef4444", "#a8d878", "#38bdf8", "#ffffff"'), "motor: los 5 colores EXACTOS de la Suite Maestra");
ok(motor.includes("[1, 2, 4, 8]"), "motor: velocidades x1/x2/x4/x8 del mock");
ok(motor.includes("export function hitTestSuiteStroke"), "motor: hit-test exportado");
ok(motor.includes("export function translateSuiteStroke"), "motor: traslación exportada");
ok(motor.includes("export function rotateSuiteStrokeToPoint"), "motor: rotación exportada");
ok(motor.includes("if (s.tool !== \"RUN\") return false"), "motor: guard explícito de la unión en el hit-test");
ok(cap.includes("export function buildSuitePlayers"), "CAP: constructor exportado");
ok(motor.includes("SuiteSectionId = \"OFENSIVA\" | \"DEFENSIVA\" | \"ABP\" | \"TRANSICIONES\""), "motor: las 4 secciones de la Suite");
ok(panel.includes('data-testid="suite-live-board"'), "Suite: panel con testid raíz");
ok(panel.includes("suite-live-clock") && panel.includes("formatClock(elapsedSeconds)"), "Suite: reloj del PARTIDO visible (autoritativo, sin cronómetro duplicado)");
ok(modulos.includes('data-testid="suite-live-abp-flash"'), "Suite: flash de A.B.P. con testid");
ok(panel.includes("SuiteAbpModule") && panel.includes("SuiteCapModule"), "Suite: el panel usa los módulos compartidos (una sola fuente)");

// ─────────────── 6 · MULTI-ANÁLISIS COMO EL MOCK ───────────────
console.log("\n──────── 6 · MULTI-ANÁLISIS EN OSCURO (pestañas, categorías, CRONO) ────────");

// Las 4 PESTAÑAS del mock, en la cima de la herramienta
ok(tablero.includes('aria-label="Módulos del análisis"') && tablero.includes('data-testid="analisis-modulos"'), "mock: barra de pestañas del análisis con testid");
ok(tablero.includes("DIRECTO & VIDEO"), "mock: pestaña «DIRECTO & VIDEO»");
ok(tablero.includes("ESTADÍSTICAS"), "mock: pestaña «ESTADÍSTICAS»");
ok(tablero.includes("PLANTILLA & CAP"), "mock: pestaña «PLANTILLA & CAP»");
ok(tablero.includes("MÓDULO A.B.P."), "mock: pestaña «MÓDULO A.B.P.»");
ok(tablero.includes('data-testid={`analisis-tab-${v.id.toLowerCase()}`}'), "mock: pestañas con testid parametrizado");
ok(tablero.includes("aria-pressed={active}"), "mock: pestañas y categorías con aria-pressed");
ok(tablero.includes("bg-[#e3a93c] text-[#0a1a10]"), "mock: pestaña activa ámbar sobre oscuro (como el naranja del mock)");
ok(tablero.includes('type AnalisisView = "DIRECTO" | "ESTADISTICAS" | "CAP" | "ABP"'), "mock: las 4 vistas tipadas");
ok(tablero.includes('analisisView === "DIRECTO" ? "space-y-4" : "hidden"'), "mock: las vistas se MONTAN SIEMPRE (hidden) — cambiar de pestaña no pierde reloj, vídeo ni libreta");

// Las 4 CATEGORÍAS del mock con sus hints EXACTOS
ok(tablero.includes('data-testid="analisis-categorias"'), "mock: rejilla de categorías con testid");
ok(tablero.includes("data-testid={`analisis-categoria-${c.id}`}"), "mock: categorías con testid parametrizado");
ok(tablero.includes('"Ofensiva", hint: "Construcción & Ataque"'), "mock: tarjeta Ofensiva · Construcción & Ataque");
ok(tablero.includes('"Defensiva", hint: "Pressing & Bloque"'), "mock: tarjeta Defensiva · Pressing & Bloque");
ok(tablero.includes('"A.B.P.", hint: "Balón Parado"'), "mock: tarjeta A.B.P. · Balón Parado");
ok(tablero.includes('"TRANSICIONES", hint: "Ataque-defensa y defensa-ataque"'), "mock: tarjeta TRANSICIONES · Ataque-defensa y defensa-ataque");
ok(tablero.includes("border-2 border-brand-400 bg-brand-600/15 shadow-lg"), "mock: la categoría elegida con BORDE VERDE (como la Ofensiva del mock)");
ok(tablero.includes("setSuiteSection(c.id)") && tablero.includes("setSuiteOpen(true)"), "mock: tocar categoría → abre la Suite en ESA sección");

// El CRONO del mock (etiqueta ámbar + velocidades sincronizadas)
ok(tablero.includes('data-testid="crono-label"') && tablero.includes("CRONO"), "mock: etiqueta CRONO junto al reloj");
ok(tablero.includes('data-testid="crono-speeds"'), "mock: grupo de velocidades del CRONO");
ok(tablero.includes("data-testid={`crono-speed-${sp}`}"), "mock: velocidades x1/x2/x4/x8 con testid parametrizado");
ok(tablero.includes("Velocidad del vídeo sincronizada con el cronómetro"), "mock: velocidades accesibles (sincronizadas con el panel)");
ok(tablero.indexOf("btn-suite") < tablero.indexOf("crono-speeds"), "mock: las velocidades entran DESPUÉS del botón Suite (nada se reordena)");
ok(tablero.includes("speed={suiteSpeed}") && tablero.includes("onSpeedChange={setSuiteSpeed}"), "mock: el CRONO y el panel COMPARTEN la velocidad (un solo estado)");
ok(tablero.includes("activeSection={suiteSection}") && tablero.includes("onActiveSectionChange={setSuiteSection}"), "mock: la categoría elegida controla la sección del panel Suite");
ok(panel.includes("speed: speedProp") && panel.includes("activeSection: activeSectionProp"), "panel: sección y velocidad CONTROLABLES con fallback interno (compatibilidad total)");

// Pestaña ESTADÍSTICAS: datos REALES, nada inventado
ok(estadisticas.includes('data-testid="analisis-estadisticas"'), "Estadísticas: pestaña con testid");
ok(estadisticas.includes("actionMeta"), "Estadísticas: hechos de juego con el catálogo oficial");
ok(estadisticas.includes("loadSuiteLiveRows(matchId)") && estadisticas.includes("onSuiteLiveRowsChanged"), "Estadísticas: libreta de la Suite EN VIVO (mismo cauce)");
ok(estadisticas.includes("analisis-est-seccion-${s.id}"), "Estadísticas: recuento por sección (Ofensiva/Defensiva/ABP/Transiciones)");
ok(estadisticas.includes("analisis-est-franja-${f.id}"), "Estadísticas: franjas del partido por minuto autoritativo");
ok(estadisticas.includes("Aún no hay hechos registrados"), "Estadísticas: sin datos → vacío honesto");
ok(!/bg-cream|text-peel|cream-dark/.test(estadisticas), "Estadísticas: en OSCURO, cero crema");

// Pestañas PLANTILLA & CAP y MÓDULO A.B.P. propias
ok(tablero.includes('data-testid="analisis-cap-tab"') && tablero.includes("<SuiteCapModule suitePlayers={suitePlayers} />"), "mock: pestaña PLANTILLA & CAP con el módulo compartido");
ok(tablero.includes('data-testid="analisis-abp-tab"') && tablero.includes("<SuiteAbpModule"), "mock: pestaña MÓDULO A.B.P. con el módulo compartido");
ok(tablero.includes("handleAbpTabRegister"), "mock: el A.B.P. de la pestaña registra por el MISMO cauce (handleSuiteSave)");
ok(tablero.includes("persistSuiteLiveRows(matchId, [row, ...loadSuiteLiveRows(matchId)])"), "mock: el registro de la pestaña cae en la libreta del partido");
ok(modulos.includes("export function SuiteAbpModule") && modulos.includes("export function SuiteCapModule"), "módulos: A.B.P. y CAP viven UNA vez y se usan dos (panel + pestaña)");

// Sincronización de la libreta entre vistas
ok(motor.includes("SUITE_LIVE_ROWS_CHANGED_EVENT") && motor.includes("notifySuiteLiveRowsChanged"), "motor: aviso de libreta cambiada entre vistas");
ok(motor.includes("export function onSuiteLiveRowsChanged"), "motor: suscripción al aviso de libreta");
ok(tablero.includes("notifySuiteLiveRowsChanged()"), "tablón: el cauce avisa a todas las vistas al registrar");
ok(panel.includes("onSuiteLiveRowsChanged"), "panel: la libreta se refresca en vivo cuando otra vista registra");

// MOCK TACHADO: fuera del menú lateral; el Análisis SOLO al lado de Partidos.
// Y ESTADÍSTICAS DENTRO DE PARTIDOS — corrección del míster (23-12-2026:
// «la has sacado otra vez afuera… al pinchar se tiene que abrir la
// estadistica justo y exactamente igual al que esta fuera en el indice»):
// «Estadísticas» NO está en el menú (4 entradas); vive en la pestaña
// «Estadísticas» de Partidos y en el botón verde de cada tarjeta.
// Y LA PIZARRA TÁCTICA TAMBIÉN (míster 23-12-2026: «meter pizarra tactica
// dentro de partidos, un boton en cada partido junto a analisis/estdistica y
// que sea igual. quitala del indice») + «renombrar en el indice calndario»:
// la entrada «Calendario» del índice pasó por «Entreno» (míster 23-12-2026:
// «HOY no se tiene qeu llamar, te dije Entreno») y queda en «Planificación»
// (míster 27-12-2026: «cambiar entreno por planificacion en el indice
// izquierdo»); «Pizarra Táctica» SALE del menú.
ok(!shell.includes('label: "Análisis"'), "mock tachado: «Análisis» NO es píldora principal del NAV_ITEMS — el MODO LIBRE lo ofrece debajo como acceso secundario (míster 27-12-2026)");
ok(!shell.includes('label: "Estadísticas"'), "el míster (23-12-2026): «la has sacado otra vez afuera» — «Estadísticas» NO es píldora principal; el MODO LIBRE la ofrece como acceso secundario «Estadística» (27-12-2026)");
ok(!shell.includes('label: "Pizarra Táctica"'), "el míster (23-12-2026): «quitala del indice» — «Pizarra Táctica» NO es píldora principal; el MODO LIBRE la ofrece como acceso secundario «Pizarra táctica» (27-12-2026)");
ok(!shell.includes('/dashboard/estadisticas", label'), "menú lateral: ninguna entrada apunta a /dashboard/estadisticas");
ok(!shell.includes('/dashboard/analisis-cualitativo", label'), "mock tachado: la entrada al cualitativo fuera del NAV_ITEMS");
ok(!shell.includes('/dashboard/pizarra", label'), "menú lateral: ninguna entrada apunta a /dashboard/pizarra (la herramienta vive dentro de Partidos)");
ok(shell.includes('label: "Plantilla & Cap"') && shell.includes('label: "Planificación"') && shell.includes('label: "Tareas"') && shell.includes('label: "Partidos"'), "menú lateral COMPLETO con sus 4 entradas: Plantilla & Cap (nombre EXACTO del módulo 3 de la spec FNF §4), Planificación, Tareas y Partidos");
ok(!shell.includes('label: "Plantilla"'), "alineación FNF §4: la entrada ya no se llama solo «Plantilla» sino «Plantilla & Cap», como la pestaña «PLANTILLA & CAP» de la Suite");
ok(shell.includes("ALINEACIÓN FNF"), "el shell documenta el mapa de los 5 módulos FNF (DIRECTO & VIDEO, DATOS, PLANTILLA & CAP, MÓDULO A.B.P., PLANIFICACIÓN/BIBLIOTECA) sin romper el índice cerrado por el mock");

// MODO LIBRE (míster 27-12-2026, «máximo 1 archivo»): separador fino + etiqueta
// pequeña + 3 accesos secundarios DEBAJO del índice de 4, sin anidarlos bajo
// Partidos y sin la píldora activa principal.
ok(shell.includes("MODO LIBRE"), "el índice estrena la etiqueta pequeña «MODO LIBRE» bajo los 4 ítems principales");
ok(shell.includes('aria-label="Modo libre"'), "los accesos libres viven en SU nav «Modo libre», separada de la «Navegación principal» (sin anidar bajo Partidos)");
ok(shell.includes('href: "/dashboard/pizarra", name: "Pizarra táctica"') && shell.includes('href: "/dashboard/analisis-cualitativo", name: "Análisis"') && shell.includes('href: "/dashboard/estadisticas", name: "Estadística"'), "los 3 accesos libres con los nombres EXACTOS del míster: Pizarra táctica, Análisis y Estadística (scope=\"free\", sin exigir partido — las tres rutas ya existían y ya eran libres)");
const modoLibre = shell.split('aria-label="Modo libre"')[1]?.split("</nav>")[0] ?? "";
ok(modoLibre.includes("w-[3px] h-5") && !modoLibre.includes("bg-[#1f7a3d]") && !modoLibre.includes("min-h-[52px]"), "los activos del Modo libre llevan SOLO el indicador lateral fino de 3 px — ni píldora principal (bg verde) ni su altura de 52 px");
ok(!shell.includes('label: "Calendario"'), "el míster (23-12-2026): «renombrar en el indice calndario» — la entrada «Calendario» ya NO existe");
ok(shell.includes('{ key: "today", href: "/dashboard/calendario", label: "Planificación", icon: Calendar }'), "la entrada renombrada dice «Planificación» (míster 27-12-2026: «cambiar entreno por planificacion en el indice izquierdo»; antes «Entreno») y sigue llevando al planificador semanal (/dashboard/calendario, AppShell active=\"today\")");
ok(!shell.includes('label: "Hoy"') && !shell.includes('label: "Calendario"') && !shell.includes('label: "Entreno"'), "correcciones del míster («HOY no se tiene qeu llamar, te dije Entreno» + «cambiar entreno por planificacion en el indice izquierdo»): la entrada NO se llama «Hoy» ni «Calendario» ni «Entreno»");
ok(shell.includes("ESTADÍSTICAS, DENTRO DE PARTIDOS"), "estadísticas dentro: la decisión del míster queda documentada en el shell");
ok(shell.includes("QUITAR DEL MENÚ LATERAL ANÁLISIS"), "menú lateral: la decisión del míster queda documentada en el shell");
ok(shell.includes("PIZARRA TÁCTICA, DENTRO DE PARTIDOS"), "pizarra dentro: la decisión del míster queda documentada en el shell");
ok(shell.includes("RENOMBRADO DEL ÍNDICE"), "renombrado del índice: la decisión queda documentada en el shell");
ok(shell.includes("CON TODO IGUAL"), "estadísticas como antes (no quites nada): la corrección del míster queda documentada en el shell");
ok(partidos.includes("hrefAnalisisConModo"), "Análisis SOLO al lado de Partidos: pestañas previo/partido dentro de la sección (míster 24-12-2026)");
ok(partidos.includes('href="/dashboard/matches?tab=estadisticas"'), "«Estadísticas» al lado de Partidos: pestaña dentro de la sección (en la barra clara y en la oscura)");
ok(partidos.includes("<EstadisticasView"), "la pestaña «Estadísticas» de Partidos pinta LA MISMA <EstadisticasView> de la ruta externa");
ok(partidos.includes('tabRaw === "estadisticas"'), "?tab=estadisticas se parsea a la vista de estadísticas dentro de Partidos");
ok(partidos.includes("pestanas={"), "la vista embebida recibe la barra «Partidos | Análisis | Estadísticas»");
ok(vistaEst.includes("pestanas?: React.ReactNode"), "EstadisticasView: la barra es OPCIONAL — la ruta externa no la pasa y queda exactamente como siempre");

// LA PIZARRA TÁCTICA, DENTRO DE PARTIDOS (míster 23-12-2026: «meter pizarra
// tactica dentro de partidos, un boton en cada partido junto a
// analisis/estdistica y que sea igual. quitala del indice»).
console.log("\n──────── 16 · LA PIZARRA TÁCTICA, DENTRO DE PARTIDOS ────────");
ok(partidos.includes('href="/dashboard/matches?tab=pizarra"'), "«Pizarra» al lado de Partidos: pestaña en la barra clara, en la oscura y en la de la estadística");
ok(partidos.includes('tabRaw === "pizarra"'), "?tab=pizarra se parsea a la vista de la pizarra dentro de Partidos");
ok(partidos.includes("<PizarraFisica"), "la pestaña «Pizarra» de Partidos pinta LA MISMA <PizarraFisica> de la ruta externa");
ok(partidos.includes('from "@/components/dashboard/pizarra-fisica"') && paginaPizarra.includes('from "@/components/dashboard/pizarra-fisica"'), "EXACTAMENTE IGUAL por construcción: ruta externa y pestaña de Partidos comparten el MISMO componente");
ok(partidos.includes('data-testid="btn-pizarra-partido"'), "el botón «Pizarra» vive en cada tarjeta, junto a «Análisis» y «Estadísticas»");
ok(partidos.includes("?tab=pizarra&g=${id}"), "el botón «Pizarra» de la tarjeta abre la pizarra DE ESE partido (?tab=pizarra&g=)");
ok(partidos.includes("Pizarra Táctica"), "la vista embebida conserva la cabecera «Pizarra Táctica» de la ruta externa");
ok(partidos.includes("Herramienta activa"), "la vista embebida conserva el sello «Herramienta activa» de la ruta externa");
ok(partidos.includes("pizarrasGuardadas"), "la vista embebida carga los partidos con SUS pizarras guardadas (mismas consultas que la ruta externa)");
ok(pizarraFisica.includes("partidoInicial?: string | null"), "PizarraFisica: prop partidoInicial OPCIONAL — la ruta externa no la pasa y queda exactamente como siempre");
ok(pizarraFisica.includes("partidosOrdenados"), "PizarraFisica: el partido de la tarjeta encabeza la lista de guardar");
ok(pizarraFisica.includes("Tu partido"), "PizarraFisica: el partido de la tarjeta sale marcado («Tu partido»)");
ok(pizarraFisica.includes("@/app/dashboard/pizarra/actions"), "PizarraFisica: MISMAS server actions de guardar/abrir para la ruta externa y la pestaña");
ok(paginaPizarra.includes("<PizarraFisica partidos={partidos} />"), "la ruta /dashboard/pizarra sigue existiendo por URL, EXACTA a la de siempre (la MISMA herramienta, sin partido inicial)");

// LOS CUATRO BOTONES DE CADA PARTIDO (míster 24-12-2026: «el boton analisis,
// dividirlo en dos, analisis previo analisis partido» — sobre el trío de su
// petición del 23-12-2026: «pizarra tactica/analisis/estadisticas… la pizarra
// tactica estara en azul… el analisis estara en rojo si no se ha analizado…
// verde si si. Estadisticas estara en rojo como el analisis, va a la par»).
console.log("\n──────── 17 · CINCO BOTONES EN CADA PARTIDO — AZUL / ROJO / VERDE / AZUL TAREAS ────────");
ok(partidos.includes("function BotonesPartido"), "el cuarteto vive en UNA sola pieza (<BotonesPartido>) compartida por las cuatro secciones");
ok((partidos.match(/<BotonesPartido[\s/>]/g) ?? []).length >= 4, "4 botones en TODAS las tarjetas: ingesta pendiente, destacado, otros próximos y analizados");
ok(partidos.includes("bg-blue-600") && partidos.includes("hover:bg-blue-500"), "PIZARRA TÁCTICA en AZUL (míster: «la pizarra tactica estara en azul para pinchar y utizarla en el partido insitu»)");
ok(partidos.includes('title="Pizarra táctica — úsala en el partido, in situ (se pueden guardar)"'), "la pizarra azul avisa en el título: in situ Y con opción de guardar esas pizarras");
ok(partidos.includes('href={`/dashboard/matches?tab=pizarra&g=${id}`}'), "la pizarra azul abre la herramienta de ESE partido (?tab=pizarra&g=), con guardar/abrir por partido");
ok(partidos.includes("const colorPartido = analizado") && partidos.includes("const colorPrevio = previoAnalizado"), "el color de previo/partido/estadísticas depende de SU estado (previoAt y ANALYZED)");
ok(partidos.includes('? "bg-brand-600 hover:bg-brand-400"') && partidos.includes(': "bg-red-600 hover:bg-red-500"'), "«Análisis previo»/«Análisis partido»/«Estadísticas»: ROJO si no, VERDE (brand) si sí — la estadística «va a la par» del partido");
ok((partidos.match(/data-testid="btn-pizarra-partido"/g) ?? []).length === 1 && (partidos.match(/data-testid="btn-analisis-previo-partido"/g) ?? []).length === 1 && (partidos.match(/data-testid="btn-analisis-partido"/g) ?? []).length === 1 && (partidos.match(/data-testid="btn-estadisticas-partido"/g) ?? []).length === 1 && (partidos.match(/data-testid="btn-tareas-partido"/g) ?? []).length === 1, "los CINCO testids viven UNA vez (en la pieza compartida) y salen por tarjeta");
ok(partidos.includes('href={`/dashboard/matches?tab=tareas&g=${id}`}'), "«Tareas» abre la semana de ESE partido (?tab=tareas&g=) — T2 del vídeo del míster");
ok(partidos.includes("bg-blue-600 px-3 py-1.5"), "«Tareas» en AZUL como la pizarra: ACCESO siempre disponible, sin estado rojo/verde");
ok((partidos.match(/aria-label=\{`Pizarra táctica del partido/g) ?? []).length >= 1, "aria por partido: la pizarra azul se anuncia con SU partido");
ok(!partidos.includes("bg-cream-dark px-3 py-1.5"), "los botones beige de la entrega anterior quedan sustituidos por el cuarteto con color");
ok(partidos.includes("analizado={false}") && partidos.includes('analizado={m.status === "ANALYZED"}') && (partidos.match(/analizado\s*\n\s*previoAnalizado/g) ?? []).length >= 1, "el estado del PARTIDO llega bien: pendiente y próximos rojos, analizados verdes");
ok((partidos.match(/previoAnalizado=\{m\.previoAt != null\}/g) ?? []).length >= 3 && partidos.includes("previoAnalizado={featured.previoAt != null}"), "el estado del PREVIO llega bien: VERDE solo con Match.previoAt (pendiente, próximos, analizados y destacado)");
ok(partidos.includes("btn-ficha"), "los botones de cada tarjeta llevan el estilo FICHA 3D (clase .btn-ficha de globals.css)");

// ESTADÍSTICAS COMO ANTES: UNA sola vista para la ruta externa y la pestaña.
ok(paginaEst.includes("<EstadisticasView />") && paginaEst.includes('active="estadisticas"'), "la ruta /dashboard/estadisticas sigue existiendo, EXACTA a la de siempre (envoltorio de la vista compartida)");
ok(vistaEst.includes("Balance (V-E-D)"), "estadísticas como antes: KPI Balance (V-E-D) en la vista");
ok(vistaEst.includes("Goles (GF - GC)"), "estadísticas como antes: KPI Goles (GF - GC) en la vista");
ok(vistaEst.includes("Ejecución / Carga"), "estadísticas como antes: KPI Ejecución / Carga en la vista");
ok(vistaEst.includes("Pulso vestuario"), "estadísticas como antes: KPI Pulso vestuario en la vista");
ok(vistaEst.includes("Reparto de goles, eventing y racha"), "estadísticas como antes: panel Reparto de goles, eventing y racha");
ok(vistaEst.includes("Plantilla activa"), "estadísticas como antes: panel Plantilla activa con semáforos");
ok(vistaEst.includes("<EstadisticaBoard"), "estadísticas como antes: la pizarra de registro (heat map, gráficos) SIGUE en la vista");
ok(vistaEst.includes("teamPulse.findFirst"), "estadísticas como antes: la query del pulso del vestuario vuelve");
ok(vistaEst.includes('status: { in: ["PLAYED", "ANALYZED"] }'), "estadísticas como antes: partidos jugados/analizados para los KPIs");
ok(vistaEst.includes("const [matches, pulse, players, boardMatchesRaw] = await Promise.all(["), "estadísticas como antes: la Promise.all completa SIN la línea corrupta de la subida a mano");
ok(paginaEst.includes('from "@/components/dashboard/estadisticas-view"') && partidos.includes('from "@/components/dashboard/estadisticas-view"'), "EXACTAMENTE IGUAL por construcción: ruta externa y pestaña de Partidos comparten el MISMO componente");

// ─────────────── RESUMEN ───────────────
console.log("\n════════════════════════════════════════");
console.log(`  QA ANÁLISIS DENTRO DE PARTIDOS: ${okCount} comprobaciones OK · ${fallos} fallos`);
console.log("════════════════════════════════════════");
if (fallos > 0) process.exit(1);
