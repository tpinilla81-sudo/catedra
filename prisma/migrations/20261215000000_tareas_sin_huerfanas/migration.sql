-- ============================================================================
-- «SIN CLASIFICAR» NO PUEDE EXISTIR (míster 15-12-2026: «AHORA MÉTELAS EN LA
-- MÁS APROPIADA Y ELIMINA SIN CLASIFICAR, NO PUEDE EXISTIR»)
-- ----------------------------------------------------------------------------
-- Clasifica las tareas huérfanas (family NULL o con un id que la organización
-- definitiva no reconoce) en el TIPO MÁS APROPIADO por palabras clave de
-- título + objetivo. El ORDEN y el VOCABULARIO son los mismos que el
-- clasificador de src/lib/task-taxonomy.ts (CLASIFICADOR_PATRONES) — fuente
-- compartida, mantener a la par. Al final, una red de seguridad: NINGUNA fila
-- puede quedar sin uno de los 9 tipos oficiales.
-- Idempotente: solo toca filas fuera del catálogo; las ya clasificadas no se
-- tocan. Sin cambios de esquema (los ids son texto validado).
-- ============================================================================

-- ---------- 1 · Clasificación por palabras clave (prioridad descendente) ----------
WITH huerfanas AS (
  SELECT "id",
    translate(lower(coalesce("title", '') || ' ' || coalesce("objective", '')),
              'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc') AS texto
  FROM "Task"
  WHERE "family" IS NULL
     OR "family" NOT IN ('CAL','FASE_OFENSIVA','TRANSICION_DEFENSIVA','FASE_DEFENSIVA',
                         'TRANSICION_OFENSIVA','RONDOS','SSG','PARTIDOS_CONDICIONADOS','ABP')
), decididas AS (
  SELECT "id", CASE
    -- Propósito físico inequívoco: activar, regenerar, movilidad
    WHEN texto ~ '(calentamiento|activacion|regeneracion|movilidad|estiramiento|pre-?partido)' THEN 'CAL'
    -- Balón parado: córners, faltas, penaltis, saques ensayados
    WHEN texto ~ '(c[oó]rner|corner|falta|penalti|balon parado|saque de|estrategia|a\.?b\.?p\.?)' THEN 'ABP'
    -- Formas con identidad propia en el esquema
    WHEN texto ~ 'rondo' THEN 'RONDOS'
    WHEN texto ~ '(reducid|ssg|espacios reducidos)' THEN 'SSG'
    -- El juego real (con o sin reglas): partidos y situaciones reales
    WHEN texto ~ '(partido|situaciones? reales?)' THEN 'PARTIDOS_CONDICIONADOS'
    -- Contenido: transición defensiva (reacción tras pérdida, retraso, reorganización)
    WHEN texto ~ '(reaccion tras perdida|tras perder|retraso|reorganizacion defensiva|pressing tras|counter-?press|transicion defensiva|perdida)' THEN 'TRANSICION_DEFENSIVA'
    -- Contenido: transición ofensiva (contraataque, verticalidad tras robar)
    WHEN texto ~ '(tras robar|contraataque|verticalidad|transicion ofensiva)' THEN 'TRANSICION_OFENSIVA'
    -- Contenido: ataque (posesión, construcción, progresión, finalización…)
    WHEN texto ~ '(posesion|posicion|construccion|salida de balon|progresion|finalizacion|circulacion|ampliacion|ataque)' THEN 'FASE_OFENSIVA'
    -- Contenido: defensa (presión, marcaje, basculación, bloque, área…)
    WHEN texto ~ '(defensiv|defensa|pressing|presion|marcaje|basculacion|bloque|cobertura|despeje|area|duelo aereo|fuera de juego|intercepcion)' THEN 'FASE_DEFENSIVA'
  END AS tipo
  FROM huerfanas
)
UPDATE "Task" t
SET "family" = d.tipo, "updatedAt" = now()
FROM decididas d
WHERE t."id" = d."id" AND d.tipo IS NOT NULL;

-- ---------- 2 · Red de seguridad: la rama SIN CLASIFICAR no puede existir ----------
-- Lo que ni las palabras han clasificado (p. ej. «Tarea nueva») cae en
-- FASE_OFENSIVA (primera fase del juego y contenido más general), a un clic
-- de recolocar desde el editor.
UPDATE "Task"
SET "family" = 'FASE_OFENSIVA', "updatedAt" = now()
WHERE "family" IS NULL
   OR "family" NOT IN ('CAL','FASE_OFENSIVA','TRANSICION_DEFENSIVA','FASE_DEFENSIVA',
                       'TRANSICION_OFENSIVA','RONDOS','SSG','PARTIDOS_CONDICIONADOS','ABP');
