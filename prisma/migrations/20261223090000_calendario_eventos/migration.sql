-- CALENDARIO DE TEMPORADA EN VENTANA EMERGENTE (míster 23-12-2026): «en
-- partidos meter opción para meter, incorporar, subir con un PDF el
-- calendario de partidos, entrenamientos, partidos de pretemporada,
-- amistosos etc... ese calendario estará en una ventana emergente».
-- Cada evento del calendario vive aquí: los PARTIDO enlazan 1:1 al Match
-- real (la lista de Partidos, la ingesta y el semáforo siguen en sus
-- modelos de siempre) y los ENTRENAMIENTO solo pueblan el calendario.
-- MIGRACIÓN 100% ADITIVA: solo crea el tipo y la tabla nueva; nada
-- existente se toca.
CREATE TYPE "CalendarEventKind" AS ENUM ('PARTIDO', 'ENTRENAMIENTO');

CREATE TABLE "CalendarEvent" (
    "id" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "kind" "CalendarEventKind" NOT NULL,
    "title" TEXT NOT NULL,
    "label" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "location" TEXT,
    "notes" TEXT,
    "matchId" TEXT,
    "source" TEXT NOT NULL DEFAULT 'PDF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CalendarEvent_pkey" PRIMARY KEY ("id")
);

-- 1 evento de calendario por partido creado (el Match es el dueño real)
CREATE UNIQUE INDEX "CalendarEvent_matchId_key" ON "CalendarEvent"("matchId");

-- La ventana emergente lee por equipo en orden de día (mes visible)
CREATE INDEX "CalendarEvent_teamId_startsAt_idx" ON "CalendarEvent"("teamId", "startsAt");
CREATE INDEX "CalendarEvent_clubId_startsAt_idx" ON "CalendarEvent"("clubId", "startsAt");

ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE SET NULL ON UPDATE CASCADE;
