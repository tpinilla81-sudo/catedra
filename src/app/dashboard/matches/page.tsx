// ============================================================================
// PILAR 3 — PARTIDOS /dashboard/matches — STICKY MASTER (Modo Vestuario)
// ----------------------------------------------------------------------------
// Anatomía ultra-compacta: zona FIJA arriba (cabecera) y calendario con scroll
// propio debajo. El próximo partido manda en una tarjeta destacada (VS), los
// siguientes van en filas compactas y el historial analizados concentrado.
// El flujo exprés post-pitido sigue intacto: los partidos con ingesta
// pendiente encabezan SIEMPRE la lista con anillo ámbar pulsante.
//
// ESTADÍSTICAS, DENTRO DE PARTIDOS (míster 23-12-2026: «estadistica que la
// has sacado otra vez afuera, tiene que estar dentro de partidos y tiene que
// estar en cada partdo en el boton estadistica. al pinchar se tiene que
// abrir la estadistica justo y exactamente igual al que esta fuera en el
// indice»): la pestaña «Estadísticas» de esta página incrusta LA MISMA vista
// <EstadisticasView> de /dashboard/estadisticas — los 4 KPIs, la pizarra de
// estadística (heat map, 12 zonas, crono+tramos), el reparto de
// goles/eventing/racha y la plantilla activa, EXACTAMENTE IGUAL — y el botón
// «Estadísticas» de CADA tarjeta cae aquí dentro
// (?tab=estadisticas&g=<partido>). «Estadísticas» ya NO está en el menú
// lateral; la ruta externa sigue existiendo por URL con el mismo contenido.
//
// LOS TRES BOTONES DE CADA PARTIDO (míster 23-12-2026: «al lado de cada
// partido, en partidos, tienen qeu estar 3 botones. pizarra tactica/
// analisis/estadisticas. la pizarra tactica estara en azul para pinchar y
// utizarla en el partido insitu, habra una opcion para guardar esas
// pizarras. el analisis estara en rojo si no se ha analizado el partido con
// la herramienta de analisis, verde si si. Estadisticas estara en rojo como
// el analisis, va a la par»): TODAS las tarjetas — ingesta pendiente,
// destacado, otros próximos y analizados — llevan EL MISMO trío
// <BotonesPartido>: «Pizarra» AZUL SIEMPRE (la herramienta táctica in situ
// con su opción de guardar las pizarras), «Análisis» ROJO→VERDE (verde solo
// con el partido ANALYZED) y «Estadísticas» ROJO→VERDE a la par.
// Y EL ÍNDICE: la entrada del planificador del menú lateral dice
// «Planificación» (míster 27-12-2026: «cambiar entreno por planificacion
// en el indice izquierdo»; app-shell).
// ============================================================================
import Link from "next/link";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  ClipboardList,
  Clock,
  MapPin,
  Presentation,
  Radio,
  TriangleAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AppShell } from "@/components/dashboard/app-shell";
import { EstadisticasView } from "@/components/dashboard/estadisticas-view";
import {
  PizarraFisica,
  type PartidoPizarra,
} from "@/components/dashboard/pizarra-fisica";
import { NewMatchDialog } from "@/components/match/new-match-dialog";
import { CalendarioDialog } from "@/components/match/calendario-dialog";
import {
  LiveMatchBoard,
  type AnalisisView,
  type LiveEvaluationData,
  type LivePlayerData,
} from "@/components/match/live-match-board";
import {
  PrevioPartidoView,
  frecuenciasDeTipos,
  type PrevioPartidoDTO,
} from "@/components/match/previo-partido-view";
import { mondayOf } from "@/lib/utils/dates";
import { SEMAPHORE_META } from "@/lib/taxonomy";
import { TASK_TIPOS } from "@/lib/task-taxonomy";
import { buildSuitePlayers, type SuitePlayerData } from "@/lib/suite-players";
import { requireTenantContext } from "@/lib/session";
import { toEventoDTO, type CalendarEventoDTO } from "@/lib/calendar-persist";
import {
  sessionElapsedSeconds,
  type MatchSessionDTO,
  type TelemetryEventDTO,
} from "@/lib/pilar3";

// ─────────────────────────────────────────────────────────────────────────────
// LAS TAREAS DE LA SEMANA DEL PARTIDO (T2 — vídeo del míster 30-12-2026:
// «Desde el partido, ir a las TAREAS de su microciclo» — «las cuatro tareas
// del lunes… al viernes para el partido que hemos jugado»). La pestaña
// «Tareas» de esta página (?tab=tareas&g=<partido>) lee el microciclo de la
// semana de Madrid de SU fecha (mondayOf) con sus sesiones y las tareas de
// cada sesión en su orden — SOLO LECTURA: las tareas se crean y editan a
// mano en el Taller, como manda la especificación (sin importador de PDF).
// ─────────────────────────────────────────────────────────────────────────────
const FAMILIA_LABEL = new Map<string, string>(TASK_TIPOS.map((t) => [t.id, t.name]));
const ESTADO_MICRO: Record<string, string> = {
  PROPOSED: "propuesta",
  ACCEPTED: "aceptado",
  ADJUSTED: "retocado",
  COMPLETED: "cerrado",
};

type TareaSesionDTO = {
  id: string;
  fecha: string;
  label: string;
  objetivo: string | null;
  tareas: {
    orden: number;
    titulo: string;
    familia: string | null;
    duracion: number | null;
    rationale: string | null;
  }[];
};

type TareasSemanaDTO = {
  rivo: string;
  rangoSemana: string;
  estado: string;
  sesiones: TareaSesionDTO[];
};

export const dynamic = "force-dynamic";

// ─────────────────────────────────────────────────────────────────────────────
// LOS CINCO BOTONES DE CADA PARTIDO — UNA SOLA PIEZA para las cuatro secciones
// (míster 24-12-2026: «el boton analisis, dividirlo en dos, analisis previo
// analisis partido» — y antes: «pizarra tactica/analisis/estadisticas… la
// pizarra tactica estara en azul…»). En ESTE orden y con ESTOS colores:
//   • «Pizarra» en AZUL SIEMPRE — la pizarra táctica para pinchar y usarla
//     EN EL PARTIDO, IN SITU (?tab=pizarra&g=), con su opción de guardar.
//   • «Análisis previo» en ROJO→VERDE (?tab=analisis&g=&modo=previo): VERDE
//     cuando el míster marcó el previo como trabajado (Match.previoAt).
//   • «Análisis partido» en ROJO→VERDE (?tab=analisis&g=&modo=partido):
//     verde solo con el partido ANALYZED (la ingesta).
//   • «Estadísticas» en ROJO→VERDE A LA PAR del análisis partido
//     (?tab=estadisticas&g=).
//   • «Tareas» en AZUL SIEMPRE (quinta pieza, T2 del vídeo del míster
//     30-12-2026: «Desde el partido, ir a las TAREAS de su microciclo») —
//     ACCESO sin estado (como la pizarra azul): abre la pestaña «Tareas»
//     (?tab=tareas&g=) con las sesiones y tareas de la SEMANA del partido.
// Todos los botones llevan el estilo FICHA 3D de la app (globals.css:
// brillo del imán + bisel + hundirse al pulsar).
// ─────────────────────────────────────────────────────────────────────────────
function BotonesPartido({
  id,
  isHome,
  opponent,
  analizado,
  previoAnalizado,
}: {
  id: string;
  isHome: boolean;
  opponent: string;
  analizado: boolean;
  previoAnalizado: boolean;
}) {
  const rivo = `${isHome ? "vs" : "@"} ${opponent}`;
  const colorPartido = analizado
    ? "bg-brand-600 hover:bg-brand-400"
    : "bg-red-600 hover:bg-red-500";
  const colorPrevio = previoAnalizado
    ? "bg-brand-600 hover:bg-brand-400"
    : "bg-red-600 hover:bg-red-500";
  const tituloPrevio = previoAnalizado
    ? "Análisis previo trabajado — el plan y el rival, marcados"
    : "Análisis previo aún sin trabajar — pínchalo para preparar el partido";
  const tituloPartido = analizado
    ? "Partido analizado con la herramienta de análisis"
    : "Aún sin análisis — pínchalo para analizarlo";
  const tituloEstadisticas = analizado
    ? "Estadísticas del partido listas"
    : "Sin estadísticas aún — a la par del análisis del partido";
  return (
    <>
      <Link
        href={`/dashboard/matches?tab=pizarra&g=${id}`}
        data-testid="btn-pizarra-partido"
        title="Pizarra táctica — úsala en el partido, in situ (se pueden guardar)"
        aria-label={`Pizarra táctica del partido ${rivo}`}
        className="btn-ficha shrink-0 inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3 py-1.5 text-xs font-black text-white shadow-sm transition hover:bg-blue-500 active:scale-[0.97]"
      >
        <Presentation className="w-3.5 h-3.5" aria-hidden /> Pizarra
      </Link>
      <Link
        href={`/dashboard/matches?tab=analisis&g=${id}&modo=previo`}
        data-testid="btn-analisis-previo-partido"
        title={tituloPrevio}
        aria-label={`Análisis previo del partido ${rivo}${previoAnalizado ? " (trabajado)" : " (sin trabajar)"}`}
        className={`btn-ficha shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-black text-white shadow-sm transition active:scale-[0.97] ${colorPrevio}`}
      >
        <ClipboardList className="w-3.5 h-3.5" aria-hidden /> Análisis previo
      </Link>
      <Link
        href={`/dashboard/matches?tab=analisis&g=${id}&modo=partido`}
        data-testid="btn-analisis-partido"
        title={tituloPartido}
        aria-label={`Análisis del partido ${rivo}${analizado ? " (analizado)" : " (sin analizar)"}`}
        className={`btn-ficha shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-black text-white shadow-sm transition active:scale-[0.97] ${colorPartido}`}
      >
        <Radio className="w-3.5 h-3.5" aria-hidden /> Análisis partido
      </Link>
      <Link
        href={`/dashboard/matches?tab=estadisticas&g=${id}`}
        data-testid="btn-estadisticas-partido"
        title={tituloEstadisticas}
        aria-label={`Estadísticas del partido ${rivo}${analizado ? " (analizado)" : " (sin analizar)"}`}
        className={`btn-ficha shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-black text-white shadow-sm transition active:scale-[0.97] ${colorPartido}`}
      >
        <BarChart3 className="w-3.5 h-3.5" aria-hidden /> Estadísticas
      </Link>
      <Link
        href={`/dashboard/matches?tab=tareas&g=${id}`}
        data-testid="btn-tareas-partido"
        title="Tareas de la semana de este partido — el microciclo del lunes al viernes"
        aria-label={`Tareas de la semana del partido ${rivo}`}
        className="btn-ficha shrink-0 inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3 py-1.5 text-xs font-black text-white shadow-sm transition hover:bg-blue-500 active:scale-[0.97]"
      >
        <CheckSquare className="w-3.5 h-3.5" aria-hidden /> Tareas
      </Link>
    </>
  );
}

export default async function MatchesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; g?: string; m?: string; modo?: string }>;
}) {
  // EL ANÁLISIS, DENTRO DE PARTIDOS (míster 23-12-2026: «LA SECCIÓN ANÁLISIS
  // HAY QUE METERLA EN PARTIDOS SIN BORRAR NADA… EL DISEÑO DE LA INTERFACE
  // TIENE QUE SER EL QUE HABÍA ANTERIORMENTE EN PIZARRA EN DIRECTO»): la
  // pestaña «Análisis» de esta página incrusta la pizarra en directo del
  // partido elegido (?g=) aquí dentro, con el vestuario nocturno de siempre.
  // Y la corrección FINAL (23-12-2026: «al pinchar se tiene que abrir la
  // estadistica justo y exactamente igual al que esta fuera en el indice»):
  // el botón verde de cada tarjeta abre la pestaña «Estadísticas» de esta
  // página (?tab=estadisticas&g=), que incrusta LA MISMA <EstadisticasView>
  // de /dashboard/estadisticas — no el módulo ESTADÍSTICAS del tablón (que
  // sigue existiendo como pestaña de la herramienta).
  //
  // Y LA PIZARRA TÁCTICA, DENTRO DE PARTIDOS (míster 23-12-2026: «meter
  // pizarra tactica dentro de partidos, un boton en cada partido junto a
  // analisis/estdistica y que sea igual. quitala del indice»): la pestaña
  // «Pizarra» de esta página incrusta LA MISMA <PizarraFisica> de
  // /dashboard/pizarra — el tablero físico entero, rotuladores, imanes,
  // guardar/abrir — y el botón «Pizarra» de cada tarjeta analizada cae aquí
  // (?tab=pizarra&g=<partido>) con SU partido marcado. «Pizarra Táctica» ya
  // NO está en el menú lateral; la ruta externa sigue existiendo por URL con
  // el mismo contenido, línea por línea.
  const { tab: tabRaw, g: gRaw, m: mRaw, modo: modoRaw } = await searchParams;
  const vista: "partidos" | "analisis" | "estadisticas" | "pizarra" | "tareas" =
    tabRaw === "analisis"
      ? "analisis"
      : tabRaw === "estadisticas"
        ? "estadisticas"
        : tabRaw === "pizarra"
          ? "pizarra"
          : tabRaw === "tareas"
            ? "tareas"
            : "partidos";
  // MODO DEL ANÁLISIS (24-12-2026: «analisis previo analisis partido»): el
  // botón Análisis se partió en DOS — el tablón se abre en modo PREVIO (el
  // plan y el rival, ANTES del partido) o en modo PARTIDO (lo que pasó).
  const modoAnalisis: "previo" | "partido" =
    vista === "analisis" && modoRaw === "previo" ? "previo" : "partido";
  // Módulo del análisis con el que entra el tablón (deep-link por URL; el
  // botón verde de las tarjetas ya abre la Estadística COMPLETA del índice).
  const moduloVista: AnalisisView =
    mRaw === "estadisticas"
      ? "ESTADISTICAS"
      : mRaw === "cap"
        ? "CAP"
        : mRaw === "abp"
          ? "ABP"
          : "DIRECTO";
  const tabActual = (t: "partidos" | "analisis" | "estadisticas" | "pizarra" | "tareas") =>
    vista === t ? "page" : undefined;
  const tabAnalisisActual = (modo: "previo" | "partido") =>
    vista === "analisis" && modoAnalisis === modo ? "page" : undefined;
  const hrefAnalisisConModo = (modo: "previo" | "partido") =>
    `/dashboard/matches?tab=analisis&modo=${modo}`;
  const { db, team, user } = await requireTenantContext();
  const now = new Date();

  const matches = await db.match.findMany({
    where: { teamId: team.id },
    orderBy: { kickoffAt: "desc" },
    take: 15,
    include: { report: { select: { id: true, sensation: true } } },
  });

  // CALENDARIO DE TEMPORADA (ventana emergente): partidos, entrenamientos,
  // pretemporada y amistosos del equipo — el importador del PDF los crea y
  // esta página los sirve al diálogo ya listos (la ventana también puede
  // recargarlos por /api/calendar/events tras cada importación).
  const calendarioRows = await db.calendarEvent.findMany({
    where: { teamId: team.id },
    orderBy: { startsAt: "asc" },
    take: 500,
    select: {
      id: true,
      kind: true,
      title: true,
      label: true,
      startsAt: true,
      location: true,
      notes: true,
      matchId: true,
      source: true,
    },
  });
  const calendario: CalendarEventoDTO[] = calendarioRows.map(toEventoDTO);

  // ─── LA PIZARRA TÁCTICA EMBEBIDA ───
  // MISMAS consultas y Mismo recorte que /dashboard/pizarra (los partidos de
  // la app: los PRÓXIMOS primero, luego el histórico reciente, 20 al tope,
  // cada uno con la lista de sus pizarras guardadas). La herramienta entera
  // se pinta con esto y con NADA más — igual que fuera del índice.
  let pizarraPartidos: PartidoPizarra[] = [];
  if (vista === "pizarra") {
    const filasPizarra = await db.match.findMany({
      where: { teamId: team.id },
      orderBy: { kickoffAt: "desc" },
      take: 20,
      select: {
        id: true,
        opponent: true,
        isHome: true,
        kickoffAt: true,
        competition: true,
        pizarrasGuardadas: {
          select: { id: true, nombre: true, updatedAt: true },
          orderBy: { updatedAt: "desc" },
        },
      },
    });
    const ahoraPizarra = new Date();
    const ordenadosPizarra = [
      ...filasPizarra
        .filter((m) => m.kickoffAt >= ahoraPizarra)
        .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime()),
      ...filasPizarra.filter((m) => m.kickoffAt < ahoraPizarra),
    ];
    pizarraPartidos = ordenadosPizarra.map((m) => ({
      id: m.id,
      nombre: `${m.isHome ? "vs" : "@"} ${m.opponent}`,
      fecha: format(m.kickoffAt, "EEE d MMM · HH:mm'h'", { locale: es }),
      competencia: m.competition ?? null,
      guardadas: m.pizarrasGuardadas.map((g) => ({
        id: g.id,
        nombre: g.nombre,
        el: format(g.updatedAt, "d MMM · HH:mm", { locale: es }),
        iso: g.updatedAt.toISOString(),
      })),
    }));
  }

  // ─── LAS TAREAS DE LA SEMANA DEL PARTIDO (T2, vídeo del míster 30-12-2026) ───
  // «Desde el partido, ir a las TAREAS de su microciclo»: la semana del
  // partido es la que empieza el LUNES de Madrid de SU fecha (mondayOf); el
  // microciclo de esa semana trae sus sesiones (labels MD- del calendario
  // semanal) y cada sesión sus tareas en orden. Flujo MANUAL del spec: el
  // Taller crea y edita; aquí solo se lee. Sin microciclo, vacío honesto.
  let tareasSemana: TareasSemanaDTO | null = null;
  if (vista === "tareas" && gRaw) {
    const selTareas = await db.match.findFirst({
      where: { id: gRaw, teamId: team.id },
      select: { opponent: true, isHome: true, kickoffAt: true },
    });
    if (selTareas) {
      const lunes = mondayOf(selTareas.kickoffAt);
      const micro = await db.microcycle.findUnique({
        where: { teamId_weekStart: { teamId: team.id, weekStart: lunes } },
        include: {
          sessions: {
            orderBy: [{ date: "asc" }, { createdAt: "asc" }],
            include: {
              tasks: {
                orderBy: { order: "asc" },
                include: {
                  task: { select: { title: true, family: true, durationMin: true } },
                },
              },
            },
          },
        },
      });
      if (micro) {
        const domingo = new Date(lunes.getTime() + 6 * 24 * 60 * 60 * 1000);
        tareasSemana = {
          rivo: `${selTareas.isHome ? "vs" : "@"} ${selTareas.opponent}`,
          rangoSemana: `${format(lunes, "d MMM", { locale: es })} – ${format(domingo, "d MMM", { locale: es })}`,
          estado: ESTADO_MICRO[micro.status] ?? micro.status,
          sesiones: micro.sessions.map((s) => ({
            id: s.id,
            fecha: format(s.date, "EEE d MMM", { locale: es }),
            label: s.label,
            objetivo: s.objective,
            tareas: s.tasks.map((st) => ({
              orden: st.order,
              titulo: st.task.title,
              familia: st.task.family
                ? FAMILIA_LABEL.get(st.task.family) ?? st.task.family
                : null,
              duracion: st.durationMin ?? st.task.durationMin,
              rationale: st.rationale,
            })),
          })),
        };
      }
    }
  }

  // ─── SELECCIÓN DEL ANÁLISIS EMBEBIDO ───
  // Mismas consultas que /dashboard/match/live (el tablón de toda la vida):
  // el partido con sus evaluaciones y tags, la plantilla activa, la SESIÓN EN
  // DIRECTO (reloj autoritativo del servidor) y la telemetría grabada.
  // <LiveMatchBoard> es EL MISMO componente; aquí sólo cambia el marco: vive
  // DENTRO de la página de Partidos, y nada de fuera se toca ni se borra.
  const seleccionado =
    vista === "analisis" && gRaw
      ? await db.match.findUnique({
          where: { id: gRaw },
          include: { liveEvaluations: { include: { tags: true } } },
        })
      : null;
  const selValida =
    seleccionado && seleccionado.teamId === team.id ? seleccionado : null;

  let livePlayers: LivePlayerData[] = [];
  let liveEvaluations: LiveEvaluationData[] = [];
  let liveSession: MatchSessionDTO | null = null;
  let liveEvents: TelemetryEventDTO[] = [];
  // Plantilla & CAP para la Suite Master en directo (misma ruta de datos que
  // /dashboard/analisis-cualitativo: fichas vigentes → 4 bloques × 6 métricas)
  let suitePlayers: SuitePlayerData[] = [];
  if (selValida) {
    const [players, session, events] = await Promise.all([
      db.player.findMany({
        where: { teamId: team.id, isActive: true },
        orderBy: [{ shirtNumber: "asc" }, { lastName: "asc" }],
      }),
      db.matchSession.findUnique({ where: { matchId: selValida.id } }),
      db.matchTelemetryEvent.findMany({
        where: { matchId: selValida.id },
        orderBy: [{ minute: "asc" }, { timestamp: "asc" }],
        take: 300,
        select: {
          id: true,
          playerId: true,
          minute: true,
          timestamp: true,
          type: true,
          value: true,
          coordinatesX: true,
          coordinatesY: true,
          coordinatesX2: true,
          coordinatesY2: true,
        },
      }),
    ]);

    // Fichas vigentes de toda la plantilla en UNA consulta (misma ruta que
    // /dashboard/analisis-cualitativo: 1 evaluación por jugador, @@unique)
    const evalRows = await db.playerEvaluation.findMany({
      where: { playerId: { in: players.map((p) => p.id) } },
      select: { playerId: true, data: true },
    });

    suitePlayers = buildSuitePlayers(
      players.map((p) => ({
        id: p.id,
        firstName: p.firstName,
        lastName: p.lastName,
        shirtNumber: p.shirtNumber,
        primaryPosition: p.primaryPosition,
      })),
      evalRows,
    );

    livePlayers = players.map((p) => ({
      id: p.id,
      firstName: p.firstName,
      lastName: p.lastName,
      shirtNumber: p.shirtNumber,
      primaryPosition: p.primaryPosition,
      secondaryPositions: p.secondaryPositions,
      fatigueRPE: p.fatigueRPE,
      medicalNotes: p.medicalNotes,
      academicStress: p.academicStress,
      tacticalStrength: p.tacticalStrength || null,
      status: p.status,
      statusNote: p.statusNote,
      technicalRating: p.technicalRating,
      tacticalRating: p.tacticalRating,
      physicalRating: p.physicalRating,
    }));

    liveEvaluations = selValida.liveEvaluations.map((e) => ({
      playerId: e.playerId,
      isStarter: e.isStarter,
      fatigueFlag: e.fatigueFlag,
      clinicalFlag: e.clinicalFlag,
      tacticalFlag: e.tacticalFlag,
      statusUpdatedAt: e.statusUpdatedAt?.toISOString() ?? null,
      tags: e.tags.map((t) => ({
        id: t.id,
        code: t.code,
        type: t.type,
        createdAt: t.createdAt.toISOString(),
      })),
    }));

    liveSession = session
      ? {
          id: session.id,
          matchId: session.matchId,
          status: session.status,
          clockBaseSeconds: session.clockBaseSeconds,
          clockStartedAt: session.clockStartedAt?.toISOString() ?? null,
          videoUrl: session.videoUrl,
          videoOffsetSeconds: session.videoOffsetSeconds,
          elapsedSeconds: sessionElapsedSeconds(session),
        }
      : null;

    liveEvents = events.map((e) => ({
      id: e.id,
      playerId: e.playerId,
      minute: e.minute,
      timestamp: e.timestamp.toISOString(),
      type: e.type,
      value: e.value,
      coordinatesX: e.coordinatesX,
      coordinatesY: e.coordinatesY,
      coordinatesX2: e.coordinatesX2,
      coordinatesY2: e.coordinatesY2,
    }));
  }

  // ─── EL PREVIO, CON NÚMEROS (T del vídeo del míster 30-12-2026) ───
  // «Los goles, en qué minutos ha conseguido… la última ratio de resultados»
  // y «las frecuencias de ataque… en los goles es importante saber en los
  // minutos». En modo PREVIO, encima del tablón: los últimos 5 partidos
  // ANALIZADOS del equipo ANTES del kickoff de este (el pasado manda en un
  // previo), sus goles con minuto, las frecuencias de la pizarra, la ratio
  // de resultados y el scouting del rival si existe. Solo aritmética sobre
  // lo registrado — vacío honesto cuando no hay nada.
  let previoDto: PrevioPartidoDTO | null = null;
  if (vista === "analisis" && modoAnalisis === "previo" && selValida) {
    const recientes = await db.match.findMany({
      where: {
        teamId: team.id,
        status: "ANALYZED",
        kickoffAt: { lt: selValida.kickoffAt },
      },
      orderBy: { kickoffAt: "desc" },
      take: 5,
      select: {
        opponent: true,
        isHome: true,
        kickoffAt: true,
        goalsFor: true,
        goalsAgainst: true,
        report: {
          select: { events: { select: { type: true, minute: true } } },
        },
      },
    });
    const goles = recientes.flatMap((m) =>
      (m.report?.events ?? [])
        .filter(
          (e) =>
            (e.type === "GOAL_FOR" || e.type === "GOAL_AGAINST") &&
            e.minute != null,
        )
        .map((e) => ({
          minuto: e.minute as number,
          esNuestro: e.type === "GOAL_FOR",
          rival: m.opponent,
          fecha: format(m.kickoffAt, "d MMM", { locale: es }),
        })),
    );
    const eventos = recientes.flatMap((m) => m.report?.events ?? []);
    const conMarcador = recientes.filter(
      (m) => m.goalsFor != null && m.goalsAgainst != null,
    );
    const scouting = await db.opponentReport.findFirst({
      where: { teamId: team.id, opponentName: selValida.opponent },
      orderBy: { updatedAt: "desc" },
      select: {
        buildUpType: true,
        defensiveBlock: true,
        weaknesses: {
          orderBy: { severity: "desc" },
          select: { phase: true, description: true, severity: true },
        },
      },
    });
    previoDto = {
      rivo: `${selValida.isHome ? "vs" : "@"} ${selValida.opponent}`,
      fecha: format(selValida.kickoffAt, "EEE d MMM · HH:mm'h'", { locale: es }),
      ventana:
        recientes.length > 0
          ? recientes.length === 5
            ? "los últimos 5 partidos analizados"
            : `los ${recientes.length} partidos analizados antes de este`
          : "",
      partidosContados: recientes.length,
      goles,
      frecuencias: frecuenciasDeTipos(eventos),
      toquesTotales: eventos.length,
      resultados:
        conMarcador.length > 0
          ? {
              v: conMarcador.filter((m) => m.goalsFor! > m.goalsAgainst!).length,
              e: conMarcador.filter((m) => m.goalsFor === m.goalsAgainst).length,
              d: conMarcador.filter((m) => m.goalsFor! < m.goalsAgainst!).length,
              partidos: conMarcador.length,
            }
          : null,
      rival: scouting
        ? {
            salida: scouting.buildUpType,
            bloque: scouting.defensiveBlock,
            debilidades: scouting.weaknesses.map((w) => ({
              fase: w.phase as string,
              texto: w.description,
              severidad: w.severity,
            })),
          }
        : null,
    };
  }

  const pending = matches.filter(
    (m) => m.kickoffAt < now && m.status !== "ANALYZED",
  );
  const upcoming = matches
    .filter((m) => m.kickoffAt >= now)
    .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());
  const analyzed = matches
    .filter((m) => m.status === "ANALYZED")
    .slice(0, 5);

  // El partido destacado: el próximo. Si cae dentro de la semana en curso
  // (lunes a domingo de Madrid), la etiqueta manda "Esta semana".
  const featured = upcoming[0] ?? null;
  const weekEnd = mondayOf(new Date()).getTime() + 7 * 24 * 60 * 60 * 1000;
  const featuredLabel =
    featured && featured.kickoffAt.getTime() < weekEnd ? "Partido de esta semana" : "Próximo partido";

  return (
    <AppShell
      active="matches"
      userName={user.name}
      role={user.role}
      pendingIngest={pending.length}
    >
    {vista === "analisis" ? (
    <main className="h-full flex flex-col overflow-hidden bg-[#0a1a10]">
      {/* ============ EL ANÁLISIS, DENTRO DE PARTIDOS ============ */}
      {/* El mismo tablón de siempre (<LiveMatchBoard>) con el vestuario
          nocturno #0a1a10/#0f2317/#1c3a26, convertido en HERRAMIENTA MULTI
          ANALÍTICA del mock del míster: pestañas DIRECTO & VIDEO /
          ESTADÍSTICAS / PLANTILLA & CAP / MÓDULO A.B.P., 4 categorías y
          CRONO con velocidades. Puertas: esta pestaña al lado de «Partidos»
          y, desde el listado, los botones «Análisis» y «Estadísticas» de
          cada tarjeta (deep-links ?g= y ?tab=estadisticas). La vista de
          partidos sigue entera en la otra pestaña. */}
      <div className="flex-none border-b border-[#1c3a26] bg-[#071509]/90 backdrop-blur z-10">
        <div className="mx-auto max-w-5xl px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/dashboard/matches"
              className="inline-flex items-center gap-1.5 text-xs text-[#8aa28d] hover:text-[#c3d2c2] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden /> Partidos
            </Link>
            <nav aria-label="Vistas de Partidos" className="flex items-center gap-1 rounded-xl border border-[#1c3a26] bg-[#071509]/60 p-1">
              <Link
                href="/dashboard/matches"
                aria-current={tabActual("partidos")}
                className="rounded-lg px-3 py-1.5 text-xs font-bold text-[#8aa28d] transition hover:text-cream"
              >
                Partidos
              </Link>
              <Link
                href={hrefAnalisisConModo("previo")}
                aria-current={tabAnalisisActual("previo")}
                aria-label="Análisis CON ARCHIVO — abre con el previo de siempre: tarjetas, goles y en qué minutos se consiguen"
                data-testid="entrada-con-archivo"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  modoAnalisis === "previo"
                    ? "bg-[#1c3a26] text-cream"
                    : "text-[#8aa28d] hover:text-cream"
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" aria-hidden /> Análisis previo
              </Link>
              <Link
                href={hrefAnalisisConModo("partido")}
                aria-current={tabAnalisisActual("partido")}
                aria-label="Análisis EN DIRECTO — el registro con su minuto, el vídeo y el crono"
                data-testid="entrada-directo"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  modoAnalisis === "partido"
                    ? "bg-[#1c3a26] text-cream"
                    : "text-[#8aa28d] hover:text-cream"
                }`}
              >
                <Radio className="w-3.5 h-3.5" aria-hidden /> Análisis partido
              </Link>
              <Link
                href="/dashboard/matches?tab=estadisticas"
                aria-current={tabActual("estadisticas")}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#8aa28d] transition hover:text-cream"
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden /> Estadísticas
              </Link>
              <Link
                href="/dashboard/matches?tab=pizarra"
                aria-current={tabActual("pizarra")}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#8aa28d] transition hover:text-cream"
              >
                <Presentation className="w-3.5 h-3.5" aria-hidden /> Pizarra
              </Link>
              <Link
                href="/dashboard/matches?tab=tareas"
                aria-current={tabActual("tareas")}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#8aa28d] transition hover:text-cream"
              >
                <CheckSquare className="w-3.5 h-3.5" aria-hidden /> Tareas
              </Link>
            </nav>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-[#8aa28d] leading-tight truncate">
                {selValida
                  ? format(selValida.kickoffAt, "EEE d MMM · HH:mm'h'", { locale: es })
                  : `Pilar 3 · ${team.name}`}
                {selValida?.competition ? ` · ${selValida.competition}` : ""}
              </p>
              <h1 className="text-2xl font-black text-cream leading-tight truncate">
                {selValida
                  ? `${selValida.isHome ? "vs" : "@"} ${selValida.opponent}`
                  : "Análisis en directo"}
              </h1>
            </div>
            {selValida && (
              <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-brand-600/50 bg-brand-600/10 px-3 py-1 text-xs font-bold text-brand-400">
                <Radio className="w-3.5 h-3.5 animate-pulse" aria-hidden /> Directo
              </span>
            )}
          </div>
          {matches.length > 0 && (
            <p
              className="mt-2 text-[10px] leading-tight text-[#6d8070]"
              data-testid="analisis-entradas-hint"
            >
              Dos entradas bien separadas: EN DIRECTO (el registro con su minuto y el
              vídeo) · CON ARCHIVO (abre con el previo de siempre: tarjetas, goles y en
              qué minutos se consiguen).
            </p>
          )}
          {matches.length > 0 && (
            <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1" data-testid="analisis-partido-picker">
              {matches.map((m) => (
                <Link
                  key={m.id}
                  href={`/dashboard/matches?tab=analisis&g=${m.id}&modo=${modoAnalisis}`}
                  aria-current={m.id === selValida?.id ? "true" : undefined}
                  className={
                    m.id === selValida?.id
                      ? "btn-ficha shrink-0 rounded-xl border border-brand-600/60 bg-brand-600/15 px-2.5 py-1 text-[11px] font-bold text-cream"
                      : "btn-ficha shrink-0 rounded-xl border border-[#1c3a26] bg-[#0f2317] px-2.5 py-1 text-[11px] font-bold text-[#8aa28d] transition hover:border-[#2a4a34] hover:text-cream"
                  }
                >
                  {m.isHome ? "vs" : "@"} {m.opponent}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-5xl px-4 pt-5 pb-28">
          {selValida ? (
            <>
              {modoAnalisis === "previo" && previoDto && (
                <PrevioPartidoView dto={previoDto} />
              )}
              <LiveMatchBoard
                matchId={selValida.id}
                players={livePlayers}
                initialEvaluations={liveEvaluations}
                initialSession={liveSession}
                initialEvents={liveEvents}
                suitePlayers={suitePlayers}
                initialView={moduloVista}
                modo={modoAnalisis}
                previoAt={selValida.previoAt?.toISOString() ?? null}
              />
              <p className="mt-3 text-xs text-[#6d8070] px-1">
                Cada toque se guarda al instante con el minuto del reloj. Tras el
                pitido, registra la ingesta completa desde Partidos para alimentar al
                motor.
              </p>
            </>
          ) : (
            <div
              className="rounded-3xl border border-[#1c3a26] bg-[#0f2317] p-6 text-center"
              data-testid="analisis-vacio"
            >
              <Radio className="w-8 h-8 mx-auto text-brand-400" aria-hidden />
              <h2 className="mt-2 text-lg font-black text-cream">
                El análisis de cada partido, aquí dentro
              </h2>
              <p className="mt-1.5 text-sm text-[#8aa28d] leading-relaxed max-w-md mx-auto">
                {gRaw
                  ? "Ese partido ya no aparece aquí (o no es de este equipo). Elige otro arriba."
                  : "Elige el partido arriba: su pizarra en directo se abre aquí, dentro de Partidos, con el diseño de siempre."}
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
    ) : vista === "estadisticas" ? (
    /* ================= ESTADÍSTICAS, DENTRO DE PARTIDOS ================= */
    /* El míster (23-12-2026): «tiene que estar dentro de partidos y tiene
       que estar en cada partdo en el boton estadistica. al pinchar se tiene
       que abrir la estadistica justo y exactamente igual al que esta fuera
       en el indice». Aquí dentro se pinta LA MISMA <EstadisticasView> que
       /dashboard/estadisticas — KPIs + pizarra (heat map) + reparto +
       plantilla, NADA cambiado — y encima la barra «Partidos | Análisis |
       Estadísticas» para moverse sin salir de la sección. */
    <EstadisticasView
      pestanas={
        <nav aria-label="Vistas de Partidos" className="mx-auto max-w-5xl px-4 pt-2">
          <div className="flex items-center gap-1 rounded-xl border border-cream-border bg-cream-dark p-1 w-fit">
            <Link
              href="/dashboard/matches"
              aria-current={tabActual("partidos")}
              className="rounded-lg px-3 py-1.5 text-xs font-bold text-[#5d7263] transition hover:text-brand-600"
            >
              Partidos
            </Link>
            <Link
              href={hrefAnalisisConModo("previo")}
              aria-current={tabAnalisisActual("previo")}
              className={`btn-ficha inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${
                modoAnalisis === "previo"
                  ? "bg-white font-black text-peel shadow-sm border border-cream-border"
                  : "font-bold text-[#5d7263] hover:text-brand-600"
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" aria-hidden /> Análisis previo
            </Link>
            <Link
              href={hrefAnalisisConModo("partido")}
              aria-current={tabAnalisisActual("partido")}
              className={`btn-ficha inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${
                modoAnalisis === "partido"
                  ? "bg-white font-black text-peel shadow-sm border border-cream-border"
                  : "font-bold text-[#5d7263] hover:text-brand-600"
              }`}
            >
              <Radio className="w-3.5 h-3.5" aria-hidden /> Análisis partido
            </Link>
            <Link
              href="/dashboard/matches?tab=estadisticas"
              aria-current={tabActual("estadisticas")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-black text-peel shadow-sm border border-cream-border"
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden /> Estadísticas
            </Link>
            <Link
              href="/dashboard/matches?tab=pizarra"
              aria-current={tabActual("pizarra")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#5d7263] transition hover:text-brand-600"
            >
              <Presentation className="w-3.5 h-3.5" aria-hidden /> Pizarra
            </Link>
            <Link
              href="/dashboard/matches?tab=tareas"
              aria-current={tabActual("tareas")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#5d7263] transition hover:text-brand-600"
            >
              <CheckSquare className="w-3.5 h-3.5" aria-hidden /> Tareas
            </Link>
          </div>
        </nav>
      }
    />
    ) : vista === "pizarra" ? (
    <main className="h-full flex flex-col overflow-hidden bg-cream">
      {/* ============ LA PIZARRA TÁCTICA, DENTRO DE PARTIDOS ============ */}
      {/* El míster (23-12-2026): «meter pizarra tactica dentro de partidos,
          un boton en cada partido junto a analisis/estdistica y que sea
          igual. quitala del indice». Aquí dentro se pinta LA MISMA
          <PizarraFisica> que /dashboard/pizarra — EL MISMO tablero físico:
          marco de aluminio, campo verde/blanco, imanes, rotuladores, trazos
          con regla, guardar/abrir por partido — y encima la barra «Partidos
          | Análisis | Estadísticas | Pizarra» para moverse sin salir. Si el
          míster entró desde el botón «Pizarra» de una tarjeta (?g=), SU
          partido encabeza la tarjeta de guardar y sale marcado. */}
      <div className="flex-none border-b border-cream-border bg-white/85 backdrop-blur z-10">
        <header className="mx-auto max-w-5xl px-4 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-brand-600/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Presentation className="w-5 h-5 text-brand-600" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-[#6c8070] leading-tight truncate">Pilar 3 · {team.name}</p>
              <h1 className="text-base font-black text-peel leading-tight truncate">Pizarra Táctica</h1>
            </div>
          </div>
          <span
            className="shrink-0 text-[10px] font-bold uppercase tracking-wide rounded-full bg-brand-600/15 text-brand-600 border border-emerald-500/40 px-2.5 py-1"
            title="Guarda la pizarra con el nombre del partido y reábrela para seguir editándola"
          >
            Herramienta activa
          </span>
        </header>
        <nav aria-label="Vistas de Partidos" className="mx-auto max-w-5xl px-4 pb-2">
          <div className="flex items-center gap-1 rounded-xl border border-cream-border bg-cream-dark p-1 w-fit">
            <Link
              href="/dashboard/matches"
              aria-current={tabActual("partidos")}
              className="rounded-lg px-3 py-1.5 text-xs font-bold text-[#5d7263] transition hover:text-brand-600"
            >
              Partidos
            </Link>
            <Link
              href={hrefAnalisisConModo("previo")}
              aria-current={tabAnalisisActual("previo")}
              className={`btn-ficha inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${
                modoAnalisis === "previo"
                  ? "bg-white font-black text-peel shadow-sm border border-cream-border"
                  : "font-bold text-[#5d7263] hover:text-brand-600"
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" aria-hidden /> Análisis previo
            </Link>
            <Link
              href={hrefAnalisisConModo("partido")}
              aria-current={tabAnalisisActual("partido")}
              className={`btn-ficha inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${
                modoAnalisis === "partido"
                  ? "bg-white font-black text-peel shadow-sm border border-cream-border"
                  : "font-bold text-[#5d7263] hover:text-brand-600"
              }`}
            >
              <Radio className="w-3.5 h-3.5" aria-hidden /> Análisis partido
            </Link>
            <Link
              href="/dashboard/matches?tab=estadisticas"
              aria-current={tabActual("estadisticas")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#5d7263] transition hover:text-brand-600"
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden /> Estadísticas
            </Link>
            <Link
              href="/dashboard/matches?tab=pizarra"
              aria-current={tabActual("pizarra")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-black text-peel shadow-sm border border-cream-border"
            >
              <Presentation className="w-3.5 h-3.5" aria-hidden /> Pizarra
            </Link>
            <Link
              href="/dashboard/matches?tab=tareas"
              aria-current={tabActual("tareas")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#5d7263] transition hover:text-brand-600"
            >
              <CheckSquare className="w-3.5 h-3.5" aria-hidden /> Tareas
            </Link>
          </div>
        </nav>
      </div>

      {/* ================= TABLERO FÍSICO (el de siempre) ================= */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-5xl px-4 py-4" data-testid="pizarra-dentro-partidos">
          <PizarraFisica partidos={pizarraPartidos} partidoInicial={gRaw ?? null} />
        </div>
      </div>
    </main>
    ) : vista === "tareas" ? (
    <main className="h-full flex flex-col overflow-hidden bg-cream">
      {/* ============ LAS TAREAS DE LA SEMANA, DENTRO DE PARTIDOS (T2) ============ */}
      {/* El míster (vídeo 30-12-2026, T2: «Desde el partido, ir a las TAREAS
          de su microciclo» — «las cuatro tareas del lunes… al viernes para el
          partido que hemos jugado»): la pestaña «Tareas» de esta página abre
          el microciclo de la SEMANA del partido (?tab=tareas&g=) — sus
          sesiones (lunes → domingo, con su label MD- del calendario) y las
          tareas de cada sesión EN SU ORDEN — con el diseño de siempre.
          Flujo MANUAL del spec FNF: las tareas se crean y editan a mano en
          el Taller (/dashboard/tareas); aquí solo se LEEN. */}
      <div className="flex-none border-b border-cream-border bg-white/85 backdrop-blur z-10">
        <header className="mx-auto max-w-5xl px-4 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-brand-600/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <CheckSquare className="w-5 h-5 text-brand-600" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-[#6c8070] leading-tight truncate">Pilar 3 · {team.name}</p>
              <h1 className="text-base font-black text-peel leading-tight truncate">
                {tareasSemana ? `Tareas de la semana · ${tareasSemana.rivo}` : "Tareas de la semana"}
              </h1>
            </div>
          </div>
          {tareasSemana && (
            <span
              className="shrink-0 text-[10px] font-bold uppercase tracking-wide rounded-full bg-brand-600/15 text-brand-600 border border-emerald-500/40 px-2.5 py-1"
              data-testid="tareas-semana-pill"
            >
              {tareasSemana.rangoSemana} · Microciclo {tareasSemana.estado}
            </span>
          )}
        </header>
        <nav aria-label="Vistas de Partidos" className="mx-auto max-w-5xl px-4 pb-2">
          <div className="flex items-center gap-1 rounded-xl border border-cream-border bg-cream-dark p-1 w-fit">
            <Link
              href="/dashboard/matches"
              aria-current={tabActual("partidos")}
              className="rounded-lg px-3 py-1.5 text-xs font-bold text-[#5d7263] transition hover:text-brand-600"
            >
              Partidos
            </Link>
            <Link
              href={hrefAnalisisConModo("previo")}
              aria-current={tabAnalisisActual("previo")}
              className={`btn-ficha inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${
                modoAnalisis === "previo"
                  ? "bg-white font-black text-peel shadow-sm border border-cream-border"
                  : "font-bold text-[#5d7263] hover:text-brand-600"
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" aria-hidden /> Análisis previo
            </Link>
            <Link
              href={hrefAnalisisConModo("partido")}
              aria-current={tabAnalisisActual("partido")}
              className={`btn-ficha inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${
                modoAnalisis === "partido"
                  ? "bg-white font-black text-peel shadow-sm border border-cream-border"
                  : "font-bold text-[#5d7263] hover:text-brand-600"
              }`}
            >
              <Radio className="w-3.5 h-3.5" aria-hidden /> Análisis partido
            </Link>
            <Link
              href="/dashboard/matches?tab=estadisticas"
              aria-current={tabActual("estadisticas")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#5d7263] transition hover:text-brand-600"
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden /> Estadísticas
            </Link>
            <Link
              href="/dashboard/matches?tab=pizarra"
              aria-current={tabActual("pizarra")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#5d7263] transition hover:text-brand-600"
            >
              <Presentation className="w-3.5 h-3.5" aria-hidden /> Pizarra
            </Link>
            <Link
              href="/dashboard/matches?tab=tareas"
              aria-current={tabActual("tareas")}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-black text-peel shadow-sm border border-cream-border"
            >
              <CheckSquare className="w-3.5 h-3.5" aria-hidden /> Tareas
            </Link>
          </div>
        </nav>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-5xl px-4 py-4" data-testid="tareas-dentro-partidos">
          {matches.length > 0 && (
            <div className="mb-3 flex items-center gap-1.5 overflow-x-auto pb-1" data-testid="tareas-partido-picker">
              {matches.map((m) => (
                <Link
                  key={m.id}
                  href={`/dashboard/matches?tab=tareas&g=${m.id}`}
                  aria-current={m.id === gRaw ? "true" : undefined}
                  className={
                    m.id === gRaw
                      ? "btn-ficha shrink-0 rounded-xl border border-brand-600/60 bg-brand-600/15 px-2.5 py-1 text-[11px] font-bold text-peel"
                      : "btn-ficha shrink-0 rounded-xl border border-cream-border bg-white px-2.5 py-1 text-[11px] font-bold text-[#5d7263] transition hover:border-[#b9b49c] hover:text-peel"
                  }
                >
                  {m.isHome ? "vs" : "@"} {m.opponent}
                </Link>
              ))}
            </div>
          )}
          {tareasSemana ? (
            tareasSemana.sesiones.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-cream-border bg-white/60 p-6 text-center" data-testid="tareas-vacio">
                <CheckSquare className="w-8 h-8 mx-auto text-brand-400" aria-hidden />
                <h2 className="mt-2 text-lg font-black text-peel">El microciclo de la semana no tiene sesiones aún</h2>
                <p className="mt-1.5 text-sm text-[#6c8070] leading-relaxed max-w-md mx-auto">
                  La Planificación genera la propuesta del lunes al viernes; cuando tenga sesiones, sus tareas aparecerán aquí, dentro de Partidos.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {tareasSemana.sesiones.map((s) => (
                  <div key={s.id} className="rounded-2xl border border-cream-border bg-white px-3 py-2.5" data-testid="tareas-sesion">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="text-[13px] font-black text-peel capitalize truncate">{s.fecha}</span>
                        <span className="shrink-0 text-[10px] font-black rounded-full bg-brand-600/15 text-brand-600 border border-emerald-500/40 px-2 py-0.5">{s.label}</span>
                      </div>
                      {s.objetivo && (
                        <p className="text-[10px] text-[#6c8070] truncate text-right">{s.objetivo}</p>
                      )}
                    </div>
                    <ul className="mt-1.5 space-y-1">
                      {s.tareas.map((t) => (
                        <li key={`${s.id}-${t.orden}`} className="flex items-start gap-2 text-xs">
                          <span className="mt-0.5 shrink-0 w-4 h-4 rounded-full bg-cream-dark border border-cream-border text-[9px] font-black text-peel flex items-center justify-center">{t.orden}</span>
                          <span className="min-w-0">
                            <span className="font-bold text-peel">{t.titulo}</span>
                            {t.familia && <span className="ml-1.5 text-[9px] font-bold uppercase tracking-wide text-[#6c8070]">· {t.familia}</span>}
                            {t.duracion != null && <span className="ml-1.5 text-[10px] text-[#8a9a8d]">{t.duracion}′</span>}
                            {t.rationale && <span className="block text-[10px] text-[#6c8070] leading-snug">{t.rationale}</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <p className="text-[10px] text-[#8a9a8d] px-1">
                  Las tareas se crean y editan a mano en el Taller (/dashboard/tareas); esta pestaña muestra las de la semana de cada partido.
                </p>
              </div>
            )
          ) : (
            <div className="rounded-3xl border border-dashed border-cream-border bg-white/60 p-6 text-center" data-testid="tareas-vacio">
              <CheckSquare className="w-8 h-8 mx-auto text-brand-400" aria-hidden />
              <h2 className="mt-2 text-lg font-black text-peel">Las tareas de cada partido, aquí dentro</h2>
              <p className="mt-1.5 text-sm text-[#6c8070] leading-relaxed max-w-md mx-auto">
                {gRaw
                  ? "Ese partido no tiene microciclo en su semana (o no es de este equipo): la Planificación genera la propuesta del lunes al viernes."
                  : "Elige el partido arriba: las tareas de su semana —el microciclo del lunes al viernes— se abren aquí, dentro de Partidos."}
              </p>
              {gRaw && (
                <Link
                  href="/dashboard/calendario"
                  className="btn-ficha mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3 py-1.5 text-xs font-black text-white shadow-sm transition hover:bg-brand-400 active:scale-[0.97]"
                >
                  <CalendarDays className="w-3.5 h-3.5" aria-hidden /> Abrir Planificación
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
    ) : (
    <main className="h-full flex flex-col overflow-hidden bg-cream">
      {/* ================= ZONA FIJA (sticky master) ================= */}
      <div className="flex-none border-b border-cream-border bg-white/85 backdrop-blur z-10">
        <header className="mx-auto max-w-5xl px-4 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-brand-600/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5 text-brand-600" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-[#6c8070] leading-tight truncate">Pilar 3 · {team.name}</p>
              <h1 className="text-base font-black text-peel leading-tight truncate">Partidos</h1>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <CalendarioDialog eventosIniciales={calendario} />
            <NewMatchDialog />
          </div>
        </header>
        {/* PESTAÑAS DE PARTIDOS — «Partidos», «Análisis» y «Estadísticas»: el
            análisis de cada partido se abre aquí dentro (el tablón de toda la
            vida, con su diseño de siempre) y la estadística de cada partido
            también (LA MISMA vista de /dashboard/estadisticas, exactamente
            igual), sin quitar ni una sola cosa de esta página. */}
        <nav aria-label="Vistas de Partidos" className="mx-auto max-w-5xl px-4 pb-2">
          <div className="flex items-center gap-1 rounded-xl border border-cream-border bg-cream-dark p-1 w-fit">
            <Link
              href="/dashboard/matches"
              aria-current={tabActual("partidos")}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-black text-peel shadow-sm border border-cream-border"
            >
              Partidos
            </Link>
            <Link
              href={hrefAnalisisConModo("previo")}
              aria-current={tabAnalisisActual("previo")}
              className={`btn-ficha inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${
                modoAnalisis === "previo"
                  ? "bg-white font-black text-peel shadow-sm border border-cream-border"
                  : "font-bold text-[#5d7263] hover:text-brand-600"
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" aria-hidden /> Análisis previo
            </Link>
            <Link
              href={hrefAnalisisConModo("partido")}
              aria-current={tabAnalisisActual("partido")}
              className={`btn-ficha inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${
                modoAnalisis === "partido"
                  ? "bg-white font-black text-peel shadow-sm border border-cream-border"
                  : "font-bold text-[#5d7263] hover:text-brand-600"
              }`}
            >
              <Radio className="w-3.5 h-3.5" aria-hidden /> Análisis partido
            </Link>
            <Link
              href="/dashboard/matches?tab=estadisticas"
              aria-current={tabActual("estadisticas")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#5d7263] transition hover:text-brand-600"
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden /> Estadísticas
            </Link>
            <Link
              href="/dashboard/matches?tab=pizarra"
              aria-current={tabActual("pizarra")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#5d7263] transition hover:text-brand-600"
            >
              <Presentation className="w-3.5 h-3.5" aria-hidden /> Pizarra
            </Link>
            <Link
              href="/dashboard/matches?tab=tareas"
              aria-current={tabActual("tareas")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[#5d7263] transition hover:text-brand-600"
            >
              <CheckSquare className="w-3.5 h-3.5" aria-hidden /> Tareas
            </Link>
          </div>
        </nav>
      </div>

      {/* ================= SCROLL: calendario ================= */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-5xl px-4 py-3 space-y-3">

          {/* ---------- Ingesta pendiente (encabeza SIEMPRE) ---------- */}
          {pending.length > 0 && (
            <section aria-labelledby="pending-title" className="space-y-2">
              <h2 id="pending-title" className="text-[11px] font-black uppercase tracking-widest text-[#8a6206] flex items-center gap-1.5">
                <TriangleAlert className="w-3.5 h-3.5" aria-hidden />
                Ingesta pendiente · regístrala en menos de 3 min
              </h2>
              {pending.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border-2 border-amber-500/50 bg-amber-500/5 p-3 transition hover:border-amber-400"
                >
                  <Link
                    href={`/dashboard/match?g=${m.id}`}
                    className="flex items-center justify-between gap-3"
                    aria-label={`Ficha e ingesta del partido ${m.isHome ? "vs" : "@"} ${m.opponent}`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-black text-peel truncate">
                        {m.isHome ? "vs" : "@"} {m.opponent}
                      </p>
                      <p className="text-[11px] text-[#5d7263]">
                        {format(m.kickoffAt, "EEE d MMM · HH:mm'h'", { locale: es })}
                        {m.competition ? ` · ${m.competition}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline" className="rounded-full bg-amber-500/15 text-[#8a6206] border-amber-500/40 font-bold text-[10px] animate-pulse">
                        Registrar ingesta
                      </Badge>
                      <ChevronRight className="w-4 h-4 text-[#8a6206]" aria-hidden />
                    </div>
                  </Link>
                  {/* LOS CUATRO BOTONES también en la ingesta pendiente: los
                      dos análisis y las estadísticas en ROJO (aún sin
                      trabajar) y la pizarra táctica en AZUL, usable in situ. */}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <BotonesPartido
                      id={m.id}
                      isHome={m.isHome}
                      opponent={m.opponent}
                      analizado={false}
                      previoAnalizado={m.previoAt != null}
                    />
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* ---------- Partido destacado (VS, estilo pizarra) ---------- */}
          {featured && (
            <div className="rounded-2xl border-2 border-brand-600/40 bg-gradient-to-r from-brand-600/10 to-white px-3 py-2.5 transition hover:border-brand-600/60">
              <Link
                href={`/dashboard/match?g=${featured.id}`}
                className="block active:scale-[0.99] transition"
                aria-label={`Ficha del partido ${featured.isHome ? "vs" : "@"} ${featured.opponent}`}
              >
                <div className="flex justify-between items-center mb-1.5 gap-2">
                  <span className="text-[9px] bg-brand-600 text-white px-2 py-0.5 rounded font-bold uppercase tracking-wide shrink-0">
                    {featuredLabel}
                  </span>
                  <span className="text-[10px] text-brand-600 font-bold text-right">
                    {format(featured.kickoffAt, "EEE d MMM · HH:mm'h'", { locale: es })} · {featured.isHome ? "En casa" : "A domicilio"}
                  </span>
                </div>
                <div className="flex justify-between items-center px-1 gap-2">
                  <span className="text-sm font-black text-peel truncate">
                    {featured.isHome ? team.name : featured.opponent}
                  </span>
                  <span className="text-[10px] text-[#8a9a8d] font-black shrink-0">VS</span>
                  <span className="text-sm font-black text-peel truncate text-right">
                    {featured.isHome ? featured.opponent : team.name}
                  </span>
                </div>
                {(featured.competition || featured.location) && (
                  <p className="text-[10px] text-[#6c8070] text-center mt-1 truncate">
                    {featured.competition}
                    {featured.competition && featured.location ? " · " : ""}
                    {featured.location}
                  </p>
                )}
              </Link>
              {/* LOS CUATRO BOTONES también en el destacado: el próximo partido
                  aún sin analizar → los dos análisis y las estadísticas en
                  ROJO y la pizarra táctica en AZUL, lista para el in situ. */}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <BotonesPartido
                  id={featured.id}
                  isHome={featured.isHome}
                  opponent={featured.opponent}
                  analizado={featured.status === "ANALYZED"}
                  previoAnalizado={featured.previoAt != null}
                />
              </div>
            </div>
          )}

          {/* ---------- Otros próximos (filas compactas) ---------- */}
          {upcoming.length > 1 && (
            <section aria-labelledby="upcoming-title" className="space-y-1.5">
              <h2 id="upcoming-title" className="text-[11px] font-black uppercase tracking-widest text-[#6c8070] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" aria-hidden /> Otros próximos
              </h2>
              {upcoming.slice(1).map((m) => (
                <div
                  key={m.id}
                  className="min-w-0 rounded-xl border border-cream-border bg-white px-3 py-2 transition hover:border-[#b9b49c]"
                >
                  <Link
                    href={`/dashboard/match?g=${m.id}`}
                    className="flex items-center justify-between gap-2"
                    aria-label={`Ficha del partido ${m.isHome ? "vs" : "@"} ${m.opponent}`}
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-peel truncate">
                        {m.isHome ? "vs" : "@"} {m.opponent}
                      </p>
                      <p className="text-[10px] text-[#6c8070] flex items-center gap-1.5 flex-wrap">
                        <span>{format(m.kickoffAt, "EEE d MMM · HH:mm'h'", { locale: es })}</span>
                        {m.competition && <span className="text-[#8a9a8d]">· {m.competition}</span>}
                        {m.location && (
                          <span className="text-[#8a9a8d] inline-flex items-center gap-0.5">
                            <MapPin className="w-2.5 h-2.5" aria-hidden /> {m.location}
                          </span>
                        )}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#8a9a8d] shrink-0" aria-hidden />
                  </Link>
                  {/* LOS CUATRO BOTONES en cada próximo: los dos análisis y
                      las estadísticas en ROJO (sin analizar, «va a la par»)
                      y la pizarra táctica en AZUL, preparada para el in situ. */}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <BotonesPartido
                      id={m.id}
                      isHome={m.isHome}
                      opponent={m.opponent}
                      analizado={m.status === "ANALYZED"}
                      previoAnalizado={m.previoAt != null}
                    />
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* ---------- Analizados (historial concentrado) ---------- */}
          <section aria-labelledby="analyzed-title" className="space-y-1.5">
            <h2 id="analyzed-title" className="text-[11px] font-black uppercase tracking-widest text-[#6c8070] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden /> Analizados
            </h2>
            {analyzed.length === 0 && (
              <p className="rounded-xl border border-dashed border-cream-border px-3 py-4 text-center text-[#6c8070] text-xs">
                Aún no hay partidos con ingesta completada. Cuando juegues, el
                registro aparecerá aquí con su semáforo.
              </p>
            )}
            {analyzed.map((m) => {
              const sem = SEMAPHORE_META[m.report?.sensation ?? "AMBER"];
              return (
                <div
                  key={m.id}
                  className="min-w-0 rounded-xl border border-cream-border bg-white px-3 py-2 transition hover:border-[#b9b49c]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/dashboard/match?g=${m.id}`}
                      className="min-w-0 flex flex-1 items-center gap-2.5"
                      aria-label={`Ficha e ingesta del partido ${m.isHome ? "vs" : "@"} ${m.opponent}`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${sem.dot}`} title={`Sensación: ${sem.label}`} aria-label={`Sensación ${sem.label}`} />
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-peel truncate">
                          {m.isHome ? "vs" : "@"} {m.opponent}
                        </p>
                        <p className="text-[10px] text-[#6c8070]">
                          {format(m.kickoffAt, "d MMM · HH:mm'h'", { locale: es })}
                          {m.competition ? ` · ${m.competition}` : ""}
                        </p>
                      </div>
                    </Link>
                    <p className="text-sm font-black text-peel shrink-0" aria-label={`Resultado ${m.goalsFor}-${m.goalsAgainst}`}>
                      {m.goalsFor ?? 0}-{m.goalsAgainst ?? 0}
                    </p>
                  </div>
                  {/* LOS CUATRO BOTONES DE CADA PARTIDO (míster 24-12-2026:
                      «el boton analisis, dividirlo en dos, analisis previo
                      analisis partido»): analizados → pizarra AZUL, previo
                      VERDE solo si previoAt, «Análisis partido» y
                      «Estadísticas» VERDE (ANALYZED, «va a la par»). */}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <BotonesPartido
                      id={m.id}
                      isHome={m.isHome}
                      opponent={m.opponent}
                      analizado
                      previoAnalizado={m.previoAt != null}
                    />
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </main>
    )}
    </AppShell>
  );
}
