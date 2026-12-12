// Limpieza local de la tarea de prueba de la batería de herramientas
// (verify-editor-gear.sh): borra por id y deja la BD como estaba.
// Uso: node scripts/gear-cleanup.mjs <id-tarea>
import { PrismaClient } from "@prisma/client";

const id = process.argv[2];
if (!id) {
  console.error("uso: node scripts/gear-cleanup.mjs <id-tarea>");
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
  await db.task.delete({ where: { id } });
  console.log("BORRADA", id);
} catch (e) {
  console.error("NO-SE-PUDE-BORRAR", id, e?.message ?? e);
  process.exit(1);
} finally {
  await db.$disconnect();
}
