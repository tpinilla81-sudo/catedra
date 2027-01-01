// ============================================================================
// PILAR 2 — FICHA DE RENDIMIENTO COMPLETA /dashboard/players/[id]
// ----------------------------------------------------------------------------
// Server Component: carga el jugador (Tenant Guard por teamId), su ficha de
// rendimiento vigente (PlayerEvaluation, mock del míster
// 'PlayerProfileEvaluationView') y — Ciclo 4, T4 del vídeo 30-12-2026 («del
// jugador, sacar conclusiones de los comentarios hechos en cada partido… o
// darle aquí en técnico táctico físico una puntuación») — sus puntuaciones
// rápido (technicalRating/tacticalRating/physicalRating 1-5, las MISMAS que
// edita la Plantilla con updatePlayerQuick) y los COMENTARIOS POR PARTIDO
// (PlayerMatchNote del informe post-partido: semáforo + nota ≤140, «y se va
// poniendo todo lo que al entrenador le parezca interesante»).
// Si aún no tiene evaluación, la vista abre la plantilla en blanco (todo 5) —
// guardar la crea por upsert. Sin notas: vacío honesto.
// Si la ruta no existe o el jugador es de otro equipo/club → notFound().
// ============================================================================
import { notFound } from "next/navigation";
import { AppShell } from "@/components/dashboard/app-shell";
import { PlayerEvaluationView } from "@/components/players/player-evaluation-view";
import { requireTenantContext } from "@/lib/session";
import { normalizeEvaluationData, type PlayerEvaluationData } from "@/lib/player-evaluation";

export const dynamic = "force-dynamic";

export default async function PlayerEvaluationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { db, team, user } = await requireTenantContext();

  const player = await db.player.findFirst({
    where: { id, teamId: team.id, isActive: true },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      shirtNumber: true,
      primaryPosition: true,
      technicalRating: true,
      tacticalRating: true,
      physicalRating: true,
      ratingsUpdatedAt: true,
    },
  });
  if (!player) notFound();

  const evaluation = await db.playerEvaluation.findUnique({
    where: { playerId: player.id },
    select: { data: true, updatedAt: true },
  });

  // COMENTARIOS POR PARTIDO (T4): las notas del informe post-partido de ESTE
  // equipo, el último partido el primero (convención del míster, T1). Solo
  // lectura aquí — se crean y editan en la ingesta, como manda el flujo.
  const matchNotes = await db.playerMatchNote.findMany({
    where: { playerId: player.id, report: { match: { teamId: team.id } } },
    orderBy: [{ report: { match: { kickoffAt: "desc" } } }, { createdAt: "desc" }],
    take: 20,
    select: {
      id: true,
      flag: true,
      note: true,
      report: {
        select: {
          match: { select: { opponent: true, isHome: true, kickoffAt: true } },
        },
      },
    },
  });

  // La ficha guardada se re-normaliza (RSC): si el JSON antiguo viniera
  // incompleto, la vista abre sobre la plantilla sin romper nada.
  let initialData: PlayerEvaluationData | null = null;
  try {
    initialData = evaluation ? normalizeEvaluationData(evaluation.data) : null;
  } catch {
    initialData = null;
  }

  // RBAC de presentación: el guard autoritativo vive en la Server Action
  // (savePlayerEvaluation exige COACH_ADMIN+; ANALYST es solo lectura).
  const canWrite = user.role === "COACH_ADMIN" || user.role === "PLATFORM_ADMIN";

  return (
    <AppShell active="players" userName={user.name} role={user.role}>
      <main className="h-full bg-cream overflow-hidden">
        <PlayerEvaluationView
          player={{
            id: player.id,
            firstName: player.firstName,
            lastName: player.lastName,
            shirtNumber: player.shirtNumber,
            primaryPosition: player.primaryPosition,
          }}
          initialData={initialData}
          canWrite={canWrite}
          savedAt={evaluation?.updatedAt.toISOString() ?? null}
          ratings={{
            technical: player.technicalRating,
            tactical: player.tacticalRating,
            physical: player.physicalRating,
          }}
          ratingsUpdatedAt={player.ratingsUpdatedAt?.toISOString() ?? null}
          matchNotes={matchNotes.map((n) => ({
            id: n.id,
            flag: n.flag,
            note: n.note,
            opponent: n.report.match.opponent,
            isHome: n.report.match.isHome,
            kickoffAt: n.report.match.kickoffAt.toISOString(),
          }))}
        />
      </main>
    </AppShell>
  );
}
