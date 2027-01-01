// Siembra/limpieza EFÍMERA para la batería de Tareas dentro de Partidos.
//   node verify-tareas-seed.mjs seed   → limpia + siembra; imprime "<id1> <id2>"
//   node verify-tareas-seed.mjs clean  → limpia; imprime "partidos:N tareas:N micros:N"
//   node verify-tareas-seed.mjs count  → imprime partidos de batería restantes
// Todo va al EQUIPO QUE VE EL MÍSTER (lastTeamId de la demo). Sin datos fijos.
import { PrismaClient } from "@prisma/client";

const RIVAL = "EQUIPO-BATERIA-TAREAS";
const RIVAL2 = "EQUIPO-BATERIA-TAREAS-SIN-MICRO";
const MODE = process.argv[2] || "seed";
const p = new PrismaClient();

// Madrid CET (+1) en enero — replica mondayOf de src/lib/utils/dates.ts
function mondayOf(instant) {
  const s = new Date(instant.getTime() + 3600000);
  const y = s.getUTCFullYear(), m = s.getUTCMonth(), d = s.getUTCDate();
  const wd = new Date(Date.UTC(y, m, d)).getUTCDay();
  return new Date(Date.UTC(y, m, d - ((wd + 6) % 7)));
}

async function teamOfMister() {
  const coach = await p.user.findUnique({ where: { email: "mister@cfmetodo.es" } });
  const team = coach && coach.lastTeamId
    ? await p.team.findUnique({ where: { id: coach.lastTeamId } })
    : await p.team.findFirst({ orderBy: { createdAt: "asc" } });
  if (!team) throw new Error("NOTEAM");
  return team;
}

async function semanaDeBateria() {
  const ahora = new Date();
  const sab = new Date(ahora.getTime());
  sab.setUTCDate(sab.getUTCDate() + (((6 - sab.getUTCDay() + 7) % 7) || 7));
  const kickoff = new Date(Date.UTC(sab.getUTCFullYear(), sab.getUTCMonth(), sab.getUTCDate(), 17, 0, 0));
  return { kickoff, lunes: mondayOf(kickoff) };
}

async function limpiar(teamId) {
  // Quirúrgico: SOLO los partidos de batería y el microciclo de SU semana
  // (el microciclo de la demo de la semana en curso NO se toca).
  const { lunes } = await semanaDeBateria();
  const m = await p.match.deleteMany({ where: { opponent: { in: [RIVAL, RIVAL2] } } });
  const t = await p.task.deleteMany({ where: { title: { contains: "BATERIA-TAREAS" } } });
  const mi = await p.microcycle.deleteMany({ where: { teamId, weekStart: lunes } });
  return { partidos: m.count, tareas: t.count, micros: mi.count };
}

(async () => {
  if (MODE === "count") {
    console.log(await p.match.count({ where: { opponent: { in: [RIVAL, RIVAL2] } } }));
  } else {
    const team = await teamOfMister();
    await limpiar(team.id);
    if (MODE === "clean") {
      const c = await limpiar(team.id);
      console.log(`partidos:${c.partidos} tareas:${c.tareas} micros:${c.micros}`);
    } else {
      // ---------- siembra ----------
      const ahora = new Date();
      const sab = new Date(ahora.getTime());
      sab.setUTCDate(sab.getUTCDate() + (((6 - sab.getUTCDay() + 7) % 7) || 7));
      const kickoff = new Date(Date.UTC(sab.getUTCFullYear(), sab.getUTCMonth(), sab.getUTCDate(), 17, 0, 0)); // 18:00 Madrid
      const lunes = mondayOf(kickoff);
      const t1 = await p.task.create({ data: { clubId: team.clubId, title: "Rondo de calentamiento — BATERIA-TAREAS", objective: "Ritmo de pase y primer toque", playersMin: 6, durationMin: 12, family: "rondos" } });
      const t2 = await p.task.create({ data: { clubId: team.clubId, title: "Salida de balon 3 zonas — BATERIA-TAREAS", objective: "Salida limpia desde el portero", playersMin: 8, durationMin: 20, family: "fase-ofensiva" } });
      const t3 = await p.task.create({ data: { clubId: team.clubId, title: "Finalizacion 2v1 — BATERIA-TAREAS", objective: "Remate en superioridad", playersMin: 6, durationMin: 15, family: "fase-ofensiva" } });
      const m1 = await p.match.create({ data: { clubId: team.clubId, teamId: team.id, opponent: RIVAL, isHome: true, kickoffAt: kickoff, status: "SCHEDULED" } });
      const micro = await p.microcycle.create({ data: { clubId: team.clubId, teamId: team.id, weekStart: lunes, status: "ACCEPTED", tacticalDirectives: ["Salida limpia desde atrás"] } });
      const s1 = await p.session.create({ data: { microcycleId: micro.id, date: lunes, label: "MD-5", objective: "Activar y tocar" } });
      const s2 = await p.session.create({ data: { microcycleId: micro.id, date: new Date(lunes.getTime() + 2 * 86400000), label: "MD-3", objective: "Velocidad de circulación" } });
      const s3 = await p.session.create({ data: { microcycleId: micro.id, date: new Date(lunes.getTime() + 4 * 86400000), label: "MD-1", objective: "Activación pre-partido" } });
      await p.sessionTask.create({ data: { sessionId: s1.id, taskId: t1.id, order: 1, durationMin: 12, rationale: "Porque el equipo necesita ritmo de pase desde el minuto uno" } });
      await p.sessionTask.create({ data: { sessionId: s1.id, taskId: t2.id, order: 2, durationMin: 20, rationale: null } });
      await p.sessionTask.create({ data: { sessionId: s2.id, taskId: t2.id, order: 1, durationMin: 18, rationale: "Circulación rápida antes de la presión rival" } });
      await p.sessionTask.create({ data: { sessionId: s2.id, taskId: t3.id, order: 2, durationMin: 15, rationale: null } });
      await p.sessionTask.create({ data: { sessionId: s3.id, taskId: t1.id, order: 1, durationMin: 10, rationale: null } });
      await p.sessionTask.create({ data: { sessionId: s3.id, taskId: t3.id, order: 2, durationMin: 12, rationale: "Remate de cara al sábado" } });
      const m2 = await p.match.create({ data: { clubId: team.clubId, teamId: team.id, opponent: RIVAL2, isHome: false, kickoffAt: new Date(kickoff.getTime() + 21 * 86400000), status: "SCHEDULED" } });
      console.log(`${m1.id} ${m2.id}`);
    }
  }
  await p.$disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
