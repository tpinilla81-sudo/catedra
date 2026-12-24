-- ANÁLISIS PREVIO (míster 24-12-2026: «el boton analisis, dividirlo en dos,
-- analisis previo analisis partido»): instante en que el míster marcó el
-- análisis PREVIO del partido como trabajado (botón «Previo analizado» del
-- tablón en modo previo). El análisis del PARTIDO sigue midiéndose con
-- status ANALYZED (la ingesta); Estadísticas sigue «a la par».
ALTER TABLE "Match" ADD COLUMN "previoAt" TIMESTAMP(3);
