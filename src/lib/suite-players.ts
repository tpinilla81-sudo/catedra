// ============================================================================
// PILAR 3 — SUITE MASTER EN DIRECTO · PLANTILLA & CAP (datos del tablón)
// ----------------------------------------------------------------------------
// La pestaña «Plantilla & CAP» de la Suite Maestra, ahora dentro del tablón
// de Partidos: construye los 4 bloques de capacidades (Físicas · Técnica ·
// Inteligencia · Psicológicos) × 6 métricas con la ficha de rendimiento
// VIGENTE (PlayerEvaluation.data JSON) — EXACTAMENTE la misma ruta que
// /dashboard/analisis-cualitativo: SUITE_CAPACITY_BLOCKS para la cabecera,
// EVAL_BLOCK_DEFAULTS como respaldo de etiquetas, normalizeEvaluationData
// para el JSON y blockAverage para la media de bloque. La media global incluye
// TODOS los bloques de la ficha (los 4 CAP + Principios + Actitud), igual que
// allí. Sin ficha → etiquetas de la taxonomía y notas a null (nada inventado).
// ============================================================================

import {
  EVAL_BLOCK_DEFAULTS,
  blockAverage,
  normalizeEvaluationData,
  type PlayerEvaluationData,
} from "@/lib/player-evaluation";
import { SUITE_CAPACITY_BLOCKS } from "@/lib/tactical-suite";

export type SuitePlayerMetric = { label: string; score: number | null };

export type SuitePlayerBlock = {
  key: "fisicas" | "tecnica" | "inteligencia" | "psicologicos";
  title: string;
  accent: string;
  headerClass: string;
  metrics: SuitePlayerMetric[];
  avg: string | null;
};

export type SuitePlayerData = {
  id: string;
  name: string;
  shirtNumber: number | null;
  position: string | null;
  hasEval: boolean;
  overall: string | null;
  blocks: SuitePlayerBlock[];
};

/// Entrada mínima de jugador (la página del tablón ya la tiene a mano)
export type SuitePlayerSeed = {
  id: string;
  firstName: string;
  lastName: string;
  shirtNumber: number | null;
  primaryPosition: string;
};

/// Entrada mínima de ficha (db.playerEvaluation.findMany select playerId,data)
export type SuiteEvaluationRow = {
  playerId: string;
  data: unknown;
};

/**
 * Construye la plantilla & CAP del tablón — la MISMA transformación que la
 * página de Análisis Cualitativo aplica antes de pintar la Suite Maestra.
 * Pura — testeable.
 */
export function buildSuitePlayers(
  players: SuitePlayerSeed[],
  evalRows: SuiteEvaluationRow[],
): SuitePlayerData[] {
  const evalByPlayer = new Map(evalRows.map((e) => [e.playerId, e.data]));

  return players.map((p) => {
    let parsed: PlayerEvaluationData | null = null;
    try {
      const raw = evalByPlayer.get(p.id);
      parsed = raw ? normalizeEvaluationData(raw) : null;
    } catch {
      // JSON roto / estructura irrecuperable → se muestra sin ficha, sin drama
      parsed = null;
    }

    const blocks: SuitePlayerBlock[] = SUITE_CAPACITY_BLOCKS.map((cap) => {
      // Labels de la FICHA REAL si existe; si no, defaults de la taxonomía
      const source =
        parsed?.find((b) => b.key === cap.key) ??
        EVAL_BLOCK_DEFAULTS.find((b) => b.key === cap.key)!;
      return {
        key: cap.key,
        title: cap.title,
        accent: cap.accent,
        headerClass: cap.headerClass,
        metrics: source.metrics.slice(0, 6).map((m) => ({
          label: m.label,
          score: parsed ? m.score : null,
        })),
        avg: parsed ? blockAverage(source) : null,
      };
    });

    // Media global con TODOS los bloques de la ficha (4 CAP + principios +
    // actitud), igual que el «overall» del Análisis Cualitativo
    const allScores = parsed
      ? parsed.flatMap((b) => b.metrics.map((m) => m.score))
      : [];
    const totalMetrics = parsed
      ? parsed.reduce((acc, b) => acc + b.metrics.length, 0)
      : 0;
    const overall =
      parsed && allScores.length > 0
        ? (allScores.reduce((a, b) => a + b, 0) / Math.max(1, totalMetrics)).toFixed(1)
        : null;

    return {
      id: p.id,
      name: `${p.firstName} ${p.lastName}`.trim(),
      shirtNumber: p.shirtNumber,
      position: p.primaryPosition,
      hasEval: parsed != null,
      overall,
      blocks,
    };
  });
}
