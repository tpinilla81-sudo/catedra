-- Tamaños por EQUIPO en el editor de tareas (míster 21-12-2026):
-- «9v11» con − y + POR EQUIPO, y hasta 4 equipos («7v7v7», «6v6v6v6»).
-- MIGRACIÓN 100% ADITIVA: solo añade la columna; nada existente se toca.
-- Las tareas antiguas nacen con [] → la UI sigue leyendo playersMin/Max.
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "teamSizes" INTEGER[] NOT NULL DEFAULT '{}'::integer[];
