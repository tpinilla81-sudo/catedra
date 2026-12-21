-- VARIAS PIZARRAS POR PARTIDO (míster 22-12-2026, 5ª vuelta): «que se puedan
-- guardar varias pizarras por partido». Hasta ahora matchId era ÚNICO (1:1):
-- guardar de nuevo sobreescribía. Ahora un partido puede ACUMULAR pizarras —
-- la primera conserva el nombre del partido y las siguientes se numeran
-- («vs Levante UD · 2», «· 3»…) — y al guardar se puede además REEMPLAZAR
-- una concreta desde su chip (confirmación de dos toques).
-- El cambio es de ÍNDICES, no de filas: sale el índice ÚNICO por matchId y
-- entra un índice NORMAL para listar las pizarras de un partido. Ninguna
-- fila se toca ni se pierde; las cascadas a Club/Team/Match quedan igual.

-- Sale la restricción de UNA pizarra por partido
DROP INDEX "PizarraGuardada_matchId_key";

-- Entra el índice normal del agrupado por partido (chips de reemplazo al guardar)
CREATE INDEX "PizarraGuardada_matchId_idx" ON "PizarraGuardada"("matchId");
