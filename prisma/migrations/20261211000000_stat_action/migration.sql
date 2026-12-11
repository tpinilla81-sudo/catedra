-- PIZARRA DE ESTADÍSTICA: registro de acciones de partido (1 clic = 1 fila).
-- MIGRACIÓN 100% ADITIVA: se crea la tabla "StatAction"; ninguna tabla ni
-- dato existente se toca. Aquí viven las acciones puntuales del mock del
-- míster («Duelos - Ganados - Zona 4 - Jugador 5»): sin tiempo de inicio/fin,
-- con zona numerada (1-12), número de jugador libre y complementos acumulables
-- (extras JSONB).

-- CreateTable
CREATE TABLE "StatAction" (
    "id" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "equipo" TEXT,
    "accion" TEXT NOT NULL,
    "extras" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "zona" INTEGER,
    "jugador" INTEGER,
    "periodo" TEXT,
    "minuto" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StatAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StatAction_matchId_accion_idx" ON "StatAction"("matchId", "accion");

-- CreateIndex
CREATE INDEX "StatAction_clubId_teamId_idx" ON "StatAction"("clubId", "teamId");

-- AddForeignKey
ALTER TABLE "StatAction" ADD CONSTRAINT "StatAction_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StatAction" ADD CONSTRAINT "StatAction_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StatAction" ADD CONSTRAINT "StatAction_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;
