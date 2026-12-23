// Fixture efímero para el e2e de la pizarra dentro de Partidos:
// un partido ANALYZED con report y UNA pizarra guardada (borrado al final).
// Uso: bun scripts/fixture-pizarra-e2e.ts crear|borrar
import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();
const modo = process.argv[2] ?? "crear";

const coach = await p.user.findUnique({ where: { email: "mister@cfmetodo.es" } });
if (!coach) throw new Error("sin míster");
const team = coach.lastTeamId
  ? await p.team.findUnique({ where: { id: coach.lastTeamId } })
  : await p.team.findFirst({ orderBy: { createdAt: "asc" } });
if (!team) throw new Error("sin equipo");

if (modo === "borrar") {
  const n = await p.match.deleteMany({ where: { opponent: "CD Almansa", teamId: team.id } });
  console.log("fixture borrado:", n.count);
} else {
  await p.match.deleteMany({ where: { opponent: "CD Almansa", teamId: team.id } });
  const m = await p.match.create({
    data: {
      clubId: team.clubId,
      teamId: team.id,
      opponent: "CD Almansa",
      isHome: true,
      kickoffAt: new Date("2026-12-21T11:00:00.000Z"),
      status: "ANALYZED",
      goalsFor: 2,
      goalsAgainst: 1,
      competition: "Liga",
      report: {
        create: {
          sensation: "GREEN",
          perceivedLoad: 7,
          collectiveAttitude: 8,
          tacticalExecution: 6,
        },
      },
      pizarrasGuardadas: {
        create: {
          clubId: team.clubId,
          teamId: team.id,
          nombre: "vs CD Almansa",
          estado: { version: 1, superficie: "verde", imanes: [], trazos: [], figuras: [] },
        },
      },
    },
  });
  console.log("FIXTURE OK", m.id, "equipo:", team.name);
}
await p.$disconnect();
