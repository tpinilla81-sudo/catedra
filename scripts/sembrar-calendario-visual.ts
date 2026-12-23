// Siembra unos eventos de calendario en el equipo del seed para la prueba
// visual (usa la MISMA persistencia que el importador real).
import { PrismaClient } from "@prisma/client";
import { persistCalendarImport } from "../src/lib/calendar-persist";
import type { EventoCalendarioImportado } from "../src/lib/calendar-pdf-import";

const db = new PrismaClient({
  datasources: {
    db: { url: "postgresql://postgres:postgres@localhost:5432/metodo?schema=public" },
  },
});

const eventos: EventoCalendarioImportado[] = [
  { fecha: "2026-12-27", hora: "17:30", tipo: "PARTIDO", titulo: "vs Atlético Torrent", oponente: "Atlético Torrent", enCasa: true, etiqueta: "Liga · Jornada 11", lugar: "Campo municipal", notas: null, horaExplicita: true },
  { fecha: "2026-12-23", hora: "10:00", tipo: "ENTRENAMIENTO", titulo: "Entrenamiento · Navidades", oponente: null, enCasa: true, etiqueta: "MD-3", lugar: null, notas: "horario especial", horaExplicita: true },
  { fecha: "2026-12-29", hora: "18:00", tipo: "ENTRENAMIENTO", titulo: "Entrenamiento · Transición", oponente: null, enCasa: true, etiqueta: null, lugar: null, notas: null, horaExplicita: true },
  { fecha: "2027-01-04", hora: "12:00", tipo: "PARTIDO", titulo: "vs Horta (Amistoso)", oponente: "Horta", enCasa: false, etiqueta: "Amistoso", lugar: null, notas: null, horaExplicita: false },
];

const team = await db.team.findFirst({ orderBy: { createdAt: "asc" } });
if (!team) throw new Error("no team");
const clubId = team.clubId;
const resumen = await persistCalendarImport(db, { clubId, teamId: team.id, eventos, source: "PDF" });
console.log("sembrado:", JSON.stringify(resumen));
await db.$disconnect();
