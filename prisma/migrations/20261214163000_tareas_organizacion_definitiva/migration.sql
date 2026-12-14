-- ============================================================================
-- ORGANIZACIÓN DEFINITIVA DE TAREAS (esquema del míster 14-12-2026)
-- ----------------------------------------------------------------------------
-- 1) Canonicaliza las familias de TRES generaciones anteriores a los 9 tipos
--    definitivos (texto, sin cambiar el esquema):
--      · 20 tipos de los 4 momentos del juego:  OF_* → FASE_OFENSIVA,
--        DEF_* → FASE_DEFENSIVA, TRA_* → TRANSICION_OFENSIVA,
--        TD_* → TRANSICION_DEFENSIVA
--      · 7 formas × 4 dimensiones (<FORMA>_<DIM>) y formas a secas: los juegos
--        de posición/conservación son ofensivos en el esquema definitivo;
--        Rondos/SSG/Partidos/A.B.P. son tipos propios
--      · taxonomía de 5 bloques: TAC_ABP, INT_RONDOS_POSICION, INT_SSG_CONDICIONADOS
--    «reales» y SIT_* no tienen lugar inequívoco → quedan sin familia (la
--    canonicalización en lectura los muestra en «Sin clasificar»).
-- 2) SIEMBRA las 15 SUB-TAREAS PREDEFINIDAS del esquema como globales de la
--    Cátedra (clubId NULL): las 4 de Fase Ofensiva, las 3 de Transición
--    Defensiva, las 5 de Fase Defensiva y las 3 de Transición Ofensiva —
--    solo si no existe ya una con el mismo nombre (insensible a mayúsculas)
--    en ese tipo, para no duplicar las que el míster haya creado.
-- Idempotente: seguro de re-ejecutar.
-- ============================================================================

-- ---------- 1a · Task.family (tareas) ----------
UPDATE "Task" SET "family" = 'FASE_OFENSIVA'
WHERE "family" IN ('OF_POSICIONALES','OF_CONSTRUCCION','OF_CIRCULACION','OF_AMPLIACION','OF_FINALIZACION','posicion','conservacion')
   OR "family" ~ '^(POS|CON)_(FIS|TEC|TAC|PSI)$';

UPDATE "Task" SET "family" = 'TRANSICION_DEFENSIVA'
WHERE "family" IN ('TD_PRESSING','TD_REEQUILIBRIO','TD_REORGANIZACION');

UPDATE "Task" SET "family" = 'FASE_DEFENSIVA'
WHERE "family" IN ('DEF_POSICIONALES','DEF_REPLIEGUE','DEF_PRESION','DEF_BASCULACION','DEF_DEFENSA_AREA');

UPDATE "Task" SET "family" = 'TRANSICION_OFENSIVA'
WHERE "family" IN ('TRA_INICIO_RIVAL','TRA_CREACION','TRA_FINALIZACION');

UPDATE "Task" SET "family" = 'RONDOS'
WHERE "family" IN ('rondos','INT_RONDOS_POSICION')
   OR "family" ~ '^RON_(FIS|TEC|TAC|PSI)$';

UPDATE "Task" SET "family" = 'SSG'
WHERE "family" IN ('reducidos','INT_SSG_CONDICIONADOS')
   OR "family" ~ '^RED_(FIS|TEC|TAC|PSI)$';

UPDATE "Task" SET "family" = 'PARTIDOS_CONDICIONADOS'
WHERE "family" = 'condicionados'
   OR "family" ~ '^PAR_(FIS|TEC|TAC|PSI)$';

UPDATE "Task" SET "family" = 'ABP'
WHERE "family" IN ('balon-parado','TAC_ABP')
   OR "family" ~ '^ABP_(FIS|TEC|TAC|PSI)$';

-- ---------- 1b · TaskSubTarea.family (contenedores del míster) ----------
UPDATE "TaskSubTarea" SET "family" = 'FASE_OFENSIVA'
WHERE "family" IN ('OF_POSICIONALES','OF_CONSTRUCCION','OF_CIRCULACION','OF_AMPLIACION','OF_FINALIZACION','posicion','conservacion')
   OR "family" ~ '^(POS|CON)_(FIS|TEC|TAC|PSI)$';

UPDATE "TaskSubTarea" SET "family" = 'TRANSICION_DEFENSIVA'
WHERE "family" IN ('TD_PRESSING','TD_REEQUILIBRIO','TD_REORGANIZACION');

UPDATE "TaskSubTarea" SET "family" = 'FASE_DEFENSIVA'
WHERE "family" IN ('DEF_POSICIONALES','DEF_REPLIEGUE','DEF_PRESION','DEF_BASCULACION','DEF_DEFENSA_AREA');

UPDATE "TaskSubTarea" SET "family" = 'TRANSICION_OFENSIVA'
WHERE "family" IN ('TRA_INICIO_RIVAL','TRA_CREACION','TRA_FINALIZACION');

UPDATE "TaskSubTarea" SET "family" = 'RONDOS'
WHERE "family" IN ('rondos','INT_RONDOS_POSICION')
   OR "family" ~ '^RON_(FIS|TEC|TAC|PSI)$';

UPDATE "TaskSubTarea" SET "family" = 'SSG'
WHERE "family" IN ('reducidos','INT_SSG_CONDICIONADOS')
   OR "family" ~ '^RED_(FIS|TEC|TAC|PSI)$';

UPDATE "TaskSubTarea" SET "family" = 'PARTIDOS_CONDICIONADOS'
WHERE "family" = 'condicionados'
   OR "family" ~ '^PAR_(FIS|TEC|TAC|PSI)$';

UPDATE "TaskSubTarea" SET "family" = 'ABP'
WHERE "family" IN ('balon-parado','TAC_ABP')
   OR "family" ~ '^ABP_(FIS|TEC|TAC|PSI)$';

-- ---------- 2 · Siembra de las 15 sub-tareas predefinidas (Cátedra global) ----------
INSERT INTO "TaskSubTarea" ("id", "clubId", "family", "name", "createdAt")
SELECT gen_random_uuid()::text, NULL, f."family", f."name", now()
FROM (VALUES
  -- FASE OFENSIVA (4 juegos)
  ('FASE_OFENSIVA',        'Juegos de posición'),
  ('FASE_OFENSIVA',        'Juegos de posesión'),
  ('FASE_OFENSIVA',        'Juegos de progresión'),
  ('FASE_OFENSIVA',        'Juegos de finalización'),
  -- TRANSICIÓN DEFENSIVA (3 zonas)
  ('TRANSICION_DEFENSIVA', 'Zona baja (zona de inicio)'),
  ('TRANSICION_DEFENSIVA', 'Zona de creación'),
  ('TRANSICION_DEFENSIVA', 'Zona de finalización'),
  -- FASE DEFENSIVA (5 tareas)
  ('FASE_DEFENSIVA',       'Tareas posicionales'),
  ('FASE_DEFENSIVA',       'Tareas de repliegue'),
  ('FASE_DEFENSIVA',       'Tareas de presión'),
  ('FASE_DEFENSIVA',       'Tareas de basculación defensiva'),
  ('FASE_DEFENSIVA',       'Tareas de defensa del área'),
  -- TRANSICIÓN OFENSIVA (3 zonas)
  ('TRANSICION_OFENSIVA',  'Zona de inicio rival'),
  ('TRANSICION_OFENSIVA',  'Zona de creación'),
  ('TRANSICION_OFENSIVA',  'Zona de finalización')
) AS f("family", "name")
WHERE NOT EXISTS (
  SELECT 1 FROM "TaskSubTarea" t
  WHERE t."clubId" IS NULL
    AND t."family" = f."family"
    AND lower(t."name") = lower(f."name")
);
