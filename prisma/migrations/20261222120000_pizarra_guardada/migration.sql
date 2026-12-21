-- PIZARRAS GUARDADAS (míster 22-12-2026): «poder guardar pizarras para
-- utilizarlas en edición otras veces con el nombre del partido, que lo lee
-- de la app de partidos». La pizarra táctica física (imanes + tinta +
-- trazos con regla + superficie) se archiva 1:1 con un partido de la app
-- de partidos; guardar de nuevo SOBREESCRIBE la pizarra de ese partido.
-- MIGRACIÓN 100% ADITIVA: solo crea la tabla nueva; nada existente se toca.
CREATE TABLE "PizarraGuardada" (
    "id" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "estado" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PizarraGuardada_pkey" PRIMARY KEY ("id")
);

-- 1 pizarra por partido (el nombre SIEMPRE es el del partido)
CREATE UNIQUE INDEX "PizarraGuardada_matchId_key" ON "PizarraGuardada"("matchId");

-- El listado «Abrir pizarra» del tablero (por club + equipo, lo nuevo primero)
CREATE INDEX "PizarraGuardada_clubId_teamId_updatedAt_idx" ON "PizarraGuardada"("clubId", "teamId", "updatedAt");

ALTER TABLE "PizarraGuardada" ADD CONSTRAINT "PizarraGuardada_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PizarraGuardada" ADD CONSTRAINT "PizarraGuardada_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PizarraGuardada" ADD CONSTRAINT "PizarraGuardada_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;
