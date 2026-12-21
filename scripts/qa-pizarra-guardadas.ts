// ============================================================================
// QA — PIZARRAS GUARDADAS (guardar → reabrir editable, con el nombre del
// partido leído de la app de partidos)
// ----------------------------------------------------------------------------
// «poder guardar pizarras para utilizarlas en edición otras veces con el
// nombre del partido que lo lee de la app de partidos» — míster 22-12-2026.
//
// Verifica (estático):
//   1. Esquema: PizarraGuardada 1:1 con el partido (matchId @unique), estado
//      Json, cascadas a Club/Team/Match y back-relations en las tres patas.
//   2. Migración: CREATE TABLE + índice único + 3 FKs ON DELETE CASCADE.
//   3. Tenant Guard: el modelo es CLUB_SCOPED con checks de FK (match/team).
//   4. Server actions: el nombre SE CONSTRUYE en el servidor desde el partido
//      («vs/@ rival»), el estado se NORMALIZA (colores/longitudes), guardar
//      de nuevo SOBREESCRIBE, abrir y quitar van acotados al equipo.
//   5. Página: consulta los partidos de la app (próximos primero) con su
//      pizarra guardada y los pasa al tablero.
//   6. Tablero: botones Guardar/Abrir en la esquina, reemplazo y borrado con
//      confirmación de dos toques, restauración completa (imanes + tinta +
//      trazos + figuras + superficie) y aviso que no roba toques.
// Y contra un PostgreSQL REAL (embebido de dev o Neon via DIRECT_URL):
//   7. Round-trip completo del estado (crear → leer → JSON idéntico).
//   8. matchId es ÚNICO: dos pizarras para el mismo partido → rechazado.
//   9. Cascada: borrar el partido (o el club) tira la pizarra guardada.
// Limpia al terminar: no deja filas de QA en la base.
// Ejecutar:  bun scripts/qa-pizarra-guardadas.ts
// ============================================================================
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

let okCount = 0;
let fallos = 0;
const ok = (cond: boolean, label: string) => {
  console.log(`${cond ? "✅" : "❌"} ${label}`);
  if (cond) okCount++;
  else fallos++;
};

const SCHEMA = "prisma/schema.prisma";
const MIGRACION = "prisma/migrations/20261222120000_pizarra_guardada/migration.sql";
const TENANT = "src/lib/tenant.ts";
const ACTIONS = "src/app/dashboard/pizarra/actions.ts";
const PAGE = "src/app/dashboard/pizarra/page.tsx";
const FISICA = "src/components/dashboard/pizarra-fisica.tsx";

const schema = readFileSync(SCHEMA, "utf8");
const migracion = readFileSync(MIGRACION, "utf8");
const tenant = readFileSync(TENANT, "utf8");
const actions = readFileSync(ACTIONS, "utf8");
const page = readFileSync(PAGE, "utf8");
const fisica = readFileSync(FISICA, "utf8");

const sinComentarios = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\n)\s*\/\/[^\n]*/g, "$1");
const actionsCode = sinComentarios(actions);
const fisicaCode = sinComentarios(fisica);

// ─────────────── 1. ESQUEMA ───────────────
console.log("\n1. Esquema — PizarraGuardada 1:1 con el partido");
// Bloque del modelo: desde la línea «model PizarraGuardada {» hasta la línea
// «}» — el comentario de `estado` lleva llaves, así que el corte es por LÍNEA.
const modelo =
  schema.split("\nmodel PizarraGuardada {")[1]?.split("\n}")[0] ?? "";
ok(modelo.length > 0, "el modelo PizarraGuardada existe en schema.prisma");
ok(/matchId\s+String\s+@unique/.test(modelo), "matchId @unique — 1 pizarra por partido (guardar de nuevo = actualizar)");
ok(/nombre\s+String/.test(modelo), "columna nombre (el nombre del partido)");
ok(/estado\s+Json/.test(modelo), "columna estado Json (la foto física completa)");
ok(/onDelete:\s*Cascade/.test(modelo) && (modelo.match(/onDelete: Cascade/g) ?? []).length === 3, "cascada a Club, Team y Match");
ok(/@@index\(\[clubId,\s*teamId,\s*updatedAt\]\)/.test(modelo), "índice del listado «Abrir pizarra»");
ok(/pizarraGuardada\s+PizarraGuardada\?/.test(schema), "Match conoce su pizarraGuardada (1:1)");
ok((schema.match(/pizarrasGuardadas\s+PizarraGuardada\[\]/g) ?? []).length === 2, "Club y Team llevan la back-relation pizarrasGuardadas");

// ─────────────── 2. MIGRACIÓN ───────────────
console.log("\n2. Migración SQL aditiva");
ok(/CREATE TABLE "PizarraGuardada"/.test(migracion), "CREATE TABLE PizarraGuardada");
ok(/CREATE UNIQUE INDEX "PizarraGuardada_matchId_key"/.test(migracion), "índice ÚNICO por matchId");
ok((migracion.match(/ON DELETE CASCADE/g) ?? []).length === 3, "3 FKs ON DELETE CASCADE (club, team, match)");
ok(/"estado" JSONB NOT NULL/.test(migracion), "estado JSONB NOT NULL");
ok(!/DROP|DELETE FROM|ALTER COLUMN/i.test(migracion), "100% aditiva: nada se destruye");

// ─────────────── 3. TENANT GUARD ───────────────
console.log("\n3. Tenant Guard — aislamiento por club");
ok(/"PizarraGuardada"/.test(tenant), "PizarraGuardada en CLUB_SCOPED (scope inyectado en lecturas y escrituras)");
ok(/pizarraGuardada:\s*clubOwned\("pizarraGuardada"/.test(tenant), "check de FK propio (clubOwned)");
ok(/pizarraGuardada:\s*FK\.pizarraGuardada,\s*\n\s*pizarrasGuardadas:\s*FK\.pizarraGuardada/.test(tenant), "relaciones pizarraGuardada/pizarrasGuardadas registradas");

// ─────────────── 4. SERVER ACTIONS ───────────────
console.log("\n4. Server actions — el nombre se construye en el servidor");
ok(/^"use server";/.test(actions), "«use server» en actions.ts");
ok(/requireTenantContext\(\)/.test(actionsCode), "todas las acciones bajo requireTenantContext (clubId de la sesión)");
ok(/isHome \? "vs" : "@"|isHome\s*\?\s*"vs"\s*:\s*"@"/.test(actions), "nombre del partido leído de la app: «vs/@ rival»");
ok(/data:\s*\{\s*clubId,\s*teamId:\s*team\.id,\s*matchId:\s*match\.id,\s*nombre,\s*estado\s*\}/.test(actionsCode), "create con clubId del contexto (nunca del cliente)");
ok(/findFirst\(\{\s*where:\s*\{\s*matchId:\s*match\.id/.test(actionsCode), "guardar de nuevo SOBREESCRIBE (buscar la pizarra existente del partido)");
ok(/pizarraGuardada\.update/.test(actionsCode) && /pizarraGuardada\.create/.test(actionsCode), "update si existe · create si no");
ok(/where:\s*\{\s*id:\s*input\.matchId,\s*teamId:\s*team\.id\s*\}/.test(actionsCode), "el partido debe ser del equipo activo (app de partidos de ESTE equipo)");
ok(/where:\s*\{\s*id,\s*teamId:\s*team\.id\s*\}/.test(actionsCode), "abrir/quitar acotados al equipo");
ok(/revalidatePath\("\/dashboard\/pizarra"\)/.test(actionsCode), "revalidatePath del tablero tras guardar/quitar");
// Normalización del estado (el cliente es territorio hostil)
ok(/COLOR_OK|ID_OK/.test(actionsCode) && /TIPOS_IMAN/.test(actionsCode), "normalizador: ids, tipos y colores validados");
ok(/MAX_IMANES|MAX_TRAZOS|MAX_PUNTOS|MAX_FIGURAS/.test(actionsCode), "límites duros: imanes, trazos, puntos y figuras");
ok(/num\(r\.x,\s*0,\s*100,\s*50\)/.test(actionsCode) && /num\(p\[0\],\s*0,\s*1,\s*0\)/.test(actionsCode), "coordenadas normalizadas (imanes 0..100, tinta 0..1)");
ok(/version:\s*1/.test(actionsCode), "estado versionado (version: 1)");
ok(/JSON\.stringify\(estado\)\.length > MAX_ESTADO_BYTES/.test(actionsCode), "techo de tamaño del estado");

// ─────────────── 5. PÁGINA ───────────────
console.log("\n5. Página — los partidos de la app de partidos, próximos primero");
ok(/db\.match\.findMany/.test(page), "consulta la app de partidos (Match del equipo)");
ok(/pizarraGuardada:\s*\{\s*select:\s*\{\s*id:\s*true,\s*updatedAt:\s*true\s*\}\s*\}/.test(page), "incluye la pizarra guardada de cada partido");
ok(/kickoffAt >= ahora[\s\S]*\.sort\(\s*\(a,\s*b\) => a\.kickoffAt\.getTime\(\) - b\.kickoffAt\.getTime\(\),\s*\)/.test(page), "próximos primero (los que el míster prepara)");
ok(/nombre:\s*`\$\{m\.isHome \? "vs" : "@"\} \$\{m\.opponent\}`/.test(page), "nombre del partido = el de la app (vs/@ rival)");
ok(/<PizarraFisica\s+partidos=\{partidos\}\s*\/>/.test(page), "pasa los partidos al tablero");

// ─────────────── 6. TABLERO ───────────────
console.log("\n6. Tablero — Guardar / Abrir en la esquina del marco");
ok(/partidos = \[\]/.test(fisicaCode), "recibe los partidos de la app de partidos (prop opcional)");
ok(/setPanel\("guardar"\)/.test(fisicaCode) && /setPanel\("abrir"\)/.test(fisicaCode), "botones de esquina: Guardar y Abrir");
ok(/<Save className="h-3\.5 w-3\.5" \/>/.test(fisica) && /<FolderOpen className="h-3\.5 w-3\.5" \/>/.test(fisica), "glifos discretos (Save + FolderOpen) como las demás esquinas");
ok(/el nombre sale de la app de partidos/.test(fisica), "la tarjeta explica de dónde sale el nombre");
ok(/guardadaId != null;\s*\n\s*const confirmar = yaGuardada && reemplazoId === p\.id/.test(fisicaCode), "REEMPLAZO con confirmación de dos toques (segundo toque reemplaza)");
ok(/¿Reemplazar\?/.test(fisica), "el chip avisa del reemplazo («¿Reemplazar?»)");
ok(/borrando \? void quitar\(id, p\.nombre\) : setBorradoId\(id\)/.test(fisicaCode), "tirar una pizarra con confirmación de dos toques");
ok(/void abrir\(id, p\.nombre\)/.test(fisicaCode), "abrir una guardada desde la lista");
ok(/setImanes\(e\.imanes\)/.test(fisicaCode) && /trazosRef\.current = e\.trazos/.test(fisicaCode) && /setFiguras\(e\.figuras\)/.test(fisicaCode) && /setSuperficie\(e\.superficie\)/.test(fisicaCode), "restauración COMPLETA: imanes + tinta + trazos + figuras + superficie");
ok(/repintar\(\)/.test(fisicaCode), "la tinta se repinta al abrir (canvas al día)");
ok(/setModo\("mano"\)/.test(fisicaCode.split("const abrir")[1]?.split("const quitar")[0] ?? ""), "al abrir vuelve al modo Mano (editable al toque)");
ok(/construirEstado/.test(fisicaCode) && /version:\s*1,\s*\n\s*superficie,\s*\n\s*imanes,\s*\n\s*trazos:\s*trazosRef\.current,\s*\n\s*figuras,/.test(fisicaCode), "el estado guardado es la foto física completa (version + superficie + imanes + tinta + trazos)");
ok(/onClick=\{cerrarPanel\}/.test(fisica) && /e\.stopPropagation\(\)/.test(fisica), "tarjeta modal: tocar fuera cierra, tocar dentro no");
ok(/fixed inset-0 z-\[95\]/.test(fisica), "la tarjeta cubre el tapiz (también a toda pantalla): ningún gesto dibuja detrás");
ok(/max-h-\[62dvh\] overflow-y-auto/.test(fisica), "la lista hace scroll (muchos partidos / pizarras)");
ok(/pointer-events-none fixed bottom-4/.test(fisica), "aviso discreto que no roba toques");
ok(/Pizarra abierta|Pizarra guardada|Pizarra tirada/.test(fisica), "el aviso confirma cada acción");
ok(/No hay partidos en la app de partidos/.test(fisica) && /Aún no hay pizarras guardadas/.test(fisica), "estados vacíos explicados");
ok(/import \{\s*\n?\s*abrirPizarra,/.test(fisica) || (/abrirPizarra,/.test(fisica) && /guardarPizarra,/.test(fisica) && /quitarPizarra,/.test(fisica)), "las tres server actions cableadas en el tablero");

// ─────────────── 7-9. CONTRA POSTGRESQL REAL ───────────────
const url =
  process.env.DIRECT_URL ??
  "postgresql://postgres:postgres@localhost:5432/metodo?schema=public";
const db = new PrismaClient({ datasources: { db: { url } } });

console.log("\n7. Contra PostgreSQL real — round-trip, unicidad y cascada");
await db.$connect();

// Cadena de QA propia (se limpia al final): Club → Season → Team → Match ×2
const sufijo = `qa-pizarra-${Date.now().toString(36)}`;
const club = await db.club.create({ data: { name: `QA ${sufijo}`, slug: `qa-${sufijo}` } });
const season = await db.season.create({
  data: {
    clubId: club.id,
    name: `Temporada ${sufijo}`,
    startDate: new Date(),
    endDate: new Date(Date.now() + 365 * 864e5),
  },
});
const team = await db.team.create({
  data: { clubId: club.id, seasonId: season.id, name: "QA Pizarra" },
});
const matchA = await db.match.create({
  data: {
    clubId: club.id,
    teamId: team.id,
    opponent: "Levante QA",
    isHome: true,
    kickoffAt: new Date(Date.now() + 864e5),
  },
});
const matchB = await db.match.create({
  data: {
    clubId: club.id,
    teamId: team.id,
    opponent: "Burjassot QA",
    isHome: false,
    kickoffAt: new Date(Date.now() + 2 * 864e5),
  },
});

try {
  // Comparación CANÓNICA: PostgreSQL JSONB no preserva el orden de las claves
  // (y está bien que no lo haga) — se comparan las estructuras, no el texto.
  const canon = (v: unknown): string => {
    if (Array.isArray(v)) return `[${v.map(canon).join(",")}]`;
    if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      return `{${Object.keys(o)
        .sort()
        .map((k) => `${JSON.stringify(k)}:${canon(o[k])}`)
        .join(",")}}`;
    }
    return JSON.stringify(v);
  };

  // 7. Round-trip completo: el estado que se guarda ES el que se recupera.
  const estado = {
    version: 1 as const,
    superficie: "verde" as const,
    imanes: [
      { id: "portero-propio", tipo: "portero" as const, equipo: "propio" as const, x: 6, y: 50 },
      { id: "propio-1", tipo: "jugador" as const, equipo: "propio" as const, x: 16, y: 19.35 },
      { id: "rival-1", tipo: "jugador" as const, equipo: "rival" as const, x: 84, y: 19.35 },
      { id: "balon", tipo: "balon" as const, equipo: null, x: 50, y: 50 },
    ],
    trazos: [
      { color: "#c9362b", ancho: 3.5, puntos: [[0.1, 0.2], [0.3, 0.4], [0.5, 0.6]] as Array<[number, number]> },
      { color: "", ancho: 18, puntos: [[0.9, 0.9]] as Array<[number, number]>, borrar: true },
    ],
    figuras: [
      { id: "trazo-qa", tipo: "circulo" as const, color: "rgba(201, 54, 43, 0.30)", x1: 0.5, y1: 0.5, x2: 0.6, y2: 0.5 },
      { id: "trazo-qa2", tipo: "flecha-discontinua" as const, color: "#1d50b5", x1: 0.1, y1: 0.1, x2: 0.9, y2: 0.1 },
    ],
  };
  const guardada = await db.pizarraGuardada.create({
    data: {
      clubId: club.id,
      teamId: team.id,
      matchId: matchA.id,
      nombre: "vs Levante QA",
      estado,
    },
  });
  const leida = await db.pizarraGuardada.findUnique({
    where: { id: guardada.id },
  });
  const estadoLeido = leida?.estado as unknown;
  ok(
    canon(estadoLeido) === canon(estado),
    "round-trip: el estado guardado se recupera IDÉNTICO (imanes + tinta + trazos + figuras)",
  );
  ok(
    (estadoLeido as typeof estado).figuras?.[0]?.color === "rgba(201, 54, 43, 0.30)",
    "el círculo rojo translúcido sobrevive al JSONB",
  );

  // 8. Una pizarra POR PARTIDO: el segundo guardado para el mismo partido
  //    choca contra el índice único (la app lo convierte en update).
  let unico = false;
  try {
    await db.pizarraGuardada.create({
      data: { clubId: club.id, teamId: team.id, matchId: matchA.id, nombre: "vs Levante QA", estado },
    });
  } catch {
    unico = true;
  }
  ok(unico, "matchId @unique: dos pizarras para el mismo partido → rechazado");

  // 8bis. Segundo partido: la pizarra convive sin problema.
  const otra = await db.pizarraGuardada.create({
    data: { clubId: club.id, teamId: team.id, matchId: matchB.id, nombre: "@ Burjassot QA", estado },
  });
  ok(
    (await db.pizarraGuardada.count({ where: { teamId: team.id } })) === 2,
    "partidos distintos → pizarras distintas (la lista «Abrir» muestra ambas)",
  );
  await db.pizarraGuardada.delete({ where: { id: otra.id } });

  // 9. Cascada: borrar el partido tira SU pizarra (el nombre era suyo).
  await db.match.delete({ where: { id: matchA.id } });
  ok(
    (await db.pizarraGuardada.count({ where: { matchId: matchA.id } })) === 0,
    "cascada: al borrar el partido se va SU pizarra guardada",
  );
} finally {
  // Limpieza completa de QA (el club arrastra todo en cascada).
  await db.club.delete({ where: { id: club.id } });
  const restos = await db.pizarraGuardada.count({ where: { teamId: team.id } });
  ok(restos === 0, "limpieza: cero filas de QA en la base");
  await db.$disconnect();
}

console.log(`\n════════ RESULTADO: ${okCount} ✅ / ${fallos} ❌ ════════`);
if (fallos > 0) process.exit(1);
console.log("PIZARRAS GUARDADAS — QA VERDE ✅");
