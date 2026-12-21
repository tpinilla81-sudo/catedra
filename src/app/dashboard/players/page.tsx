// ============================================================================
// PILAR 2 — PLANTILLA /dashboard/players
// ----------------------------------------------------------------------------
// Server Component: carga los EQUIPOS del club (multi-equipo, máx. 4) y la
// plantilla del equipo activo (Tenant Guard), y los pasa a la vista táctil.
// Fricción cero: selector de equipos de 1 toque, filtros de 1 toque, tarjetas
// grandes, polivalencias visibles de un vistazo, edición rápida en hoja
// inferior y baja de jugador con confirmación.
// ============================================================================
import { AppShell } from "@/components/dashboard/app-shell";
import { PlayersView, type PlayerCardData } from "@/components/players/players-view";
import { requireTenantContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PlayersPage() {
  const { db, team, user } = await requireTenantContext();

  // Todos los equipos del club (scope automático) con su nº de jugadores
  // activos — el selector de equipos y el límite MAX_TEAMS viven de esto.
  const teams = await db.team.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      category: true,
      _count: { select: { players: { where: { isActive: true } } } },
    },
  });

  const players = await db.player.findMany({
    where: { teamId: team.id, isActive: true },
    orderBy: [{ shirtNumber: "asc" }, { lastName: "asc" }],
  });

  const data: PlayerCardData[] = players.map((p) => ({
    id: p.id,
    firstName: p.firstName,
    lastName: p.lastName,
    shirtNumber: p.shirtNumber,
    primaryPosition: p.primaryPosition,
    secondaryPositions: p.secondaryPositions,
    technicalRating: p.technicalRating,
    tacticalRating: p.tacticalRating,
    physicalRating: p.physicalRating,
    status: p.status,
    statusNote: p.statusNote,
    // --- Perfil pre-partido (decisión del cuerpo técnico) ---
    fatigueRPE: p.fatigueRPE,
    medicalNotes: p.medicalNotes,
    academicStress: p.academicStress,
    tacticalStrength: p.tacticalStrength,
  }));

  return (
    <AppShell active="players" userName={user.name} role={user.role}>
    <main className="h-full bg-cream overflow-hidden">
      <PlayersView
        teamName={team.name}
        players={data}
        activeTeamId={team.id}
        maxTeams={4} // MAX_TEAMS del action (límite hard del server)
        teams={teams.map((t) => ({
          id: t.id,
          name: t.name,
          category: t.category,
          playerCount: t._count.players,
        }))}
      />
    </main>
    </AppShell>
  );
}
