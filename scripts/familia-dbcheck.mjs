// Comprobaciones de clasificación en BD para la batería de la sección Tareas
// (verify-tareas-clasificacion.sh):
//   node familia-dbcheck.mjs count  <FAMILY_ID>   → nº de tareas con esa familia oficial
//   node familia-dbcheck.mjs family <TITULO>      → familia de la tarea más reciente con ese título
//   node familia-dbcheck.mjs id     <TITULO>      → id de la tarea más reciente con ese título
import { PrismaClient } from "@prisma/client";

const modo = process.argv[2] ?? "";
const dato = process.argv[3] ?? "";
if (!modo || !dato) {
  console.error("uso: familia-dbcheck.mjs count|family|id <dato>");
  process.exit(1);
}

// El sandbox puede traer un DATABASE_URL de plantilla (SQLite); este proyecto
// usa el Postgres local — solo se respeta un DATABASE_URL de postgres explícito.
const ENV_URL = process.env.DATABASE_URL ?? "";
const URL_LOCAL = "postgresql://postgres:postgres@localhost:5432/metodo";
const dbUrl = ENV_URL.startsWith("postgres") ? ENV_URL : URL_LOCAL;

const db = new PrismaClient({
  datasources: { db: { url: dbUrl } },
});

try {
  if (modo === "count") {
    const n = await db.task.count({ where: { family: dato } });
    console.log(String(n));
  } else if (modo === "family" || modo === "id") {
    const row = await db.task.findFirst({
      where: { title: dato },
      orderBy: { updatedAt: "desc" },
      select: { id: true, family: true },
    });
    if (!row) console.log("none");
    else console.log(modo === "family" ? (row.family ?? "null") : row.id);
  } else {
    console.error("modo desconocido:", modo);
    process.exit(1);
  }
} catch (e) {
  console.error("ERROR", e?.message ?? e);
  process.exit(1);
} finally {
  await db.$disconnect();
}
