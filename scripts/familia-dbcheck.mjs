// Comprobaciones de clasificación en BD para la batería de la sección Tareas
// (verify-tareas-clasificacion.sh):
//   node familia-dbcheck.mjs count    <FAMILY_ID>      → nº de tareas con ese TIPO oficial
//   node familia-dbcheck.mjs family   <TITULO>         → familia de la tarea más reciente con ese título
//   node familia-dbcheck.mjs id       <TITULO>         → id de la tarea más reciente con ese título
//   node familia-dbcheck.mjs sub      <TITULO>         → subTareaId de la tarea más reciente con ese título
//   node familia-dbcheck.mjs subid    <FAMILY_ID> <NOMBRE> → id de la sub-tarea con ese nombre en ese tipo
//   node familia-dbcheck.mjs subs     <FAMILY_ID>      → nº de sub-tareas de ese tipo
//   node familia-dbcheck.mjs sinfamilia                → nº de tareas con family NULL («SIN CLASIFICAR» no puede existir)
//   node familia-dbcheck.mjs fuera                     → nº de tareas con family fuera de los 9 tipos oficiales
import { PrismaClient } from "@prisma/client";

// Los 9 TIPOS oficiales vigentes (src/lib/task-taxonomy.ts — mantener a la par)
const TIPOS_OFICIALES = [
  "CAL",
  "FASE_OFENSIVA",
  "TRANSICION_DEFENSIVA",
  "FASE_DEFENSIVA",
  "TRANSICION_OFENSIVA",
  "RONDOS",
  "SSG",
  "PARTIDOS_CONDICIONADOS",
  "ABP",
];

const modo = process.argv[2] ?? "";
const dato = process.argv[3] ?? "";
if (!modo || (modo !== "sinfamilia" && modo !== "fuera" && !dato)) {
  console.error("uso: familia-dbcheck.mjs count|family|id|sub|subid|subs|sinfamilia|fuera <dato>");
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
  if (modo === "sinfamilia") {
    const n = await db.task.count({ where: { family: null } });
    console.log(String(n));
  } else if (modo === "fuera") {
    const n = await db.task.count({ where: { family: { notIn: TIPOS_OFICIALES } } });
    console.log(String(n));
  } else if (modo === "count") {
    const n = await db.task.count({ where: { family: dato } });
    console.log(String(n));
  } else if (modo === "subs") {
    const n = await db.taskSubTarea.count({ where: { family: dato } });
    console.log(String(n));
  } else if (modo === "subid") {
    const row = await db.taskSubTarea.findFirst({
      where: { family: dato, name: { equals: process.argv[4] ?? "", mode: "insensitive" } },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    console.log(row ? row.id : "none");
  } else if (modo === "family" || modo === "id" || modo === "sub") {
    const row = await db.task.findFirst({
      where: { title: dato },
      orderBy: { updatedAt: "desc" },
      select: { id: true, family: true, subTareaId: true },
    });
    if (!row) console.log("none");
    else if (modo === "family") console.log(row.family ?? "null");
    else if (modo === "id") console.log(row.id);
    else console.log(row.subTareaId ?? "null");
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
