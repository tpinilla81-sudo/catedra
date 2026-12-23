// ============================================================================
// PERSISTENCIA DEL CALENDARIO IMPORTADO (míster 23-12-2026)
// ----------------------------------------------------------------------------
// Convierte los eventos normalizados del PDF en filas REALES:
//   • PARTIDO        → CalendarEvent + Match (el de toda la vida: la lista
//                      de Partidos, la ingesta exprés y el semáforo siguen
//                      funcionando igual — el calendario los "descubre").
//   • ENTRENAMIENTO  → solo CalendarEvent (puebla la ventana emergente).
// Anti-duplicados a prueba de re-imports:
//   • evento calendario: mismo team + kind + instante + título → saltado.
//   • partido: mismo team + rival + MISMO DÍA → se ENLAZA al que ya existe
//     (así re-importar el PDF jamás multiplica partidos ni pierde ingestas).
// El clubId va SIEMPRE explícito y el importador se llama con el cliente de
// tenant (el guard inyecta el clubId y valida FKs: un rival/teamId ajeno
// aborta, no se filtra nada cross-tenant).
// ============================================================================

import type { PrismaClient } from "@prisma/client";
import type { EventoCalendarioImportado } from "@/lib/calendar-pdf-import";

/** DTO plano para la ventana emergente (fechas ISO; el mes se agrupa en UTC). */
export interface CalendarEventoDTO {
  id: string;
  kind: "PARTIDO" | "ENTRENAMIENTO";
  title: string;
  label: string | null;
  startsAt: string;
  location: string | null;
  notes: string | null;
  matchId: string | null;
  source: string;
}

export interface PersistCalendarioParams {
  clubId: string;
  teamId: string;
  eventos: EventoCalendarioImportado[];
  /** Origen de los eventos: "PDF" (importador) por defecto. */
  source?: string;
}

export interface ResumenCalendario {
  eventosCreados: number;
  partidosCreados: number;
  entrenamientosCreados: number;
  duplicados: number;
  /** Partidos que YA estaban en la app (mismo día + rival): enlazados, no recreados. */
  partidosEnlazados: number;
  /** Rango de los eventos CREADOS (ISO) para el resumen del diálogo. */
  desde: string | null;
  hasta: string | null;
}

type DbComo = PrismaClient;

/** Instante en el mismo estilo que createMatch: reloj de pared del calendario. */
function instanteDe(fecha: string, hora: string): Date {
  return new Date(`${fecha}T${hora}:00`);
}

/** Título del evento en el calendario: el del PDF ya llega limpio. */
function tituloEvento(e: EventoCalendarioImportado): string {
  return e.titulo.slice(0, 80);
}

export async function persistCalendarImport(
  db: DbComo,
  params: PersistCalendarioParams,
): Promise<ResumenCalendario> {
  const { clubId, teamId } = params;
  const source = params.source ?? "PDF";

  const resumen: ResumenCalendario = {
    eventosCreados: 0,
    partidosCreados: 0,
    entrenamientosCreados: 0,
    duplicados: 0,
    partidosEnlazados: 0,
    desde: null,
    hasta: null,
  };
  let minCreado: Date | null = null;
  let maxCreado: Date | null = null;

  for (const evento of params.eventos) {
    const startsAt = instanteDe(evento.fecha, evento.hora);
    if (Number.isNaN(startsAt.getTime())) {
      resumen.duplicados++; // fecha/hora imposible (no debería ocurrir ya normalizada)
      continue;
    }
    const titulo = tituloEvento(evento);

    // ---------- Anti-duplicado del evento de calendario ----------
    const yaHay = await db.calendarEvent.findFirst({
      where: { teamId, kind: evento.tipo, startsAt, title: titulo },
      select: { id: true },
    });
    if (yaHay) {
      resumen.duplicados++;
      continue;
    }

    // ---------- PARTIDO: enlazar o crear el Match real ----------
    let matchId: string | null = null;
    if (evento.tipo === "PARTIDO" && evento.oponente) {
      const diaInicio = new Date(`${evento.fecha}T00:00:00`);
      const diaFin = new Date(`${evento.fecha}T23:59:59.999`);
      const existente = await db.match.findFirst({
        where: {
          teamId,
          opponent: evento.oponente,
          kickoffAt: { gte: diaInicio, lte: diaFin },
        },
        select: { id: true },
        orderBy: { kickoffAt: "asc" },
      });
      if (existente) {
        matchId = existente.id;
        resumen.partidosEnlazados++;
      } else {
        const creado = await db.match.create({
          data: {
            opponent: evento.oponente,
            kickoffAt: startsAt,
            isHome: evento.enCasa,
            competition: evento.etiqueta,
            location: evento.lugar,
            teamId,
            clubId,
          },
          select: { id: true },
        });
        matchId = creado.id;
        resumen.partidosCreados++;
      }
    }

    // ---------- Evento del calendario (ventana emergente) ----------
    await db.calendarEvent.create({
      data: {
        clubId,
        teamId,
        kind: evento.tipo,
        title: titulo,
        label: evento.etiqueta,
        startsAt,
        location: evento.lugar,
        notes: evento.notas,
        matchId,
        source,
      },
    });

    resumen.eventosCreados++;
    if (evento.tipo === "ENTRENAMIENTO") resumen.entrenamientosCreados++;
    if (minCreado === null || startsAt < minCreado) minCreado = startsAt;
    if (maxCreado === null || startsAt > maxCreado) maxCreado = startsAt;
  }

  resumen.desde = minCreado?.toISOString() ?? null;
  resumen.hasta = maxCreado?.toISOString() ?? null;
  return resumen;
}

/** Fila de BD → DTO plano para la ventana emergente. */
export function toEventoDTO(row: {
  id: string;
  kind: "PARTIDO" | "ENTRENAMIENTO";
  title: string;
  label: string | null;
  startsAt: Date;
  location: string | null;
  notes: string | null;
  matchId: string | null;
  source: string;
}): CalendarEventoDTO {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    label: row.label,
    startsAt: row.startsAt.toISOString(),
    location: row.location,
    notes: row.notes,
    matchId: row.matchId,
    source: row.source,
  };
}
