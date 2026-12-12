-- Herramientas del entrenamiento (petición del míster): catálogo
-- TRAINING_GEAR con cantidades por tarea ([{code, qty}]).
-- MIGRACIÓN 100% ADITIVA: solo añade la columna; nada existente se toca.
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "equipment" JSONB;
