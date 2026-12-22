// ============================================================================
// QA — PIZARRAS GUARDADAS (guardar → reabrir editable, con el nombre del
// partido leído de la app de partidos)
// ----------------------------------------------------------------------------
// «poder guardar pizarras para utilizarlas en edición otras veces con el
// nombre del partido que lo lee de la app de partidos» — míster 22-12-2026.
// 5ª vuelta del mismo día: «que se puedan guardar varias pizarras por
// partido» — un partido puede ACUMULAR pizarras (el servidor numera «· 2»,
// «· 3»…) y al guardar se puede REEMPLAZAR una concreta (chip de dos toques).
//
// Verifica (estático):
//   1. Esquema: PizarraGuardada con matchId SIN @unique (varias por partido),
//      índice normal por matchId, estado Json, cascadas y back-relations.
//   2. Migraciones: la original (CREATE TABLE aditiva) + la nueva (sale el
//      índice ÚNICO, entra un índice NORMAL; ninguna fila se toca).
//   3. Tenant Guard: el modelo es CLUB_SCOPED con checks de FK (match/team).
//   4. Server actions: el nombre SE CONSTRUYE en el servidor desde el partido
//      («vs/@ rival», numerado si acumula), el estado se NORMALIZA
//      (colores/longitudes), el reemplazo exige pizarra del propio equipo Y
//      del propio partido, abrir y quitar van acotados al equipo.
//   5. Página: consulta los partidos de la app (próximos primero) con la
//      LISTA de pizarras guardadas de cada uno y los pasa al tablero.
//   6. Tablero: Guardar/Abrir en el RIEL del marco (fuera del campo), chips
//      de reemplazo y «Guardar nueva» por partido, borrado con confirmación
//      de dos toques, restauración completa y aviso que no roba toques.
// Y contra un PostgreSQL REAL (embebido de dev o Neon via DIRECT_URL):
//   7. Round-trip completo del estado (crear → leer → JSON idéntico).
//   8. VARIAS pizarras por partido: dos filas para el MISMO partido → OK.
//   9. Cascada: borrar el partido (o el club) tira TODAS sus pizarras.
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
const MIGRACION_ORIGEN = "prisma/migrations/20261222120000_pizarra_guardada/migration.sql";
const MIGRACION_VARIAS = "prisma/migrations/20261222200000_pizarra_varias_por_partido/migration.sql";
const TENANT = "src/lib/tenant.ts";
const ACTIONS = "src/app/dashboard/pizarra/actions.ts";
const PAGE = "src/app/dashboard/pizarra/page.tsx";
const FISICA = "src/components/dashboard/pizarra-fisica.tsx";

const schema = readFileSync(SCHEMA, "utf8");
const migracionOrigen = readFileSync(MIGRACION_ORIGEN, "utf8");
const migracionVarias = readFileSync(MIGRACION_VARIAS, "utf8");
const tenant = readFileSync(TENANT, "utf8");
const actions = readFileSync(ACTIONS, "utf8");
const page = readFileSync(PAGE, "utf8");
const fisica = readFileSync(FISICA, "utf8");

const sinComentarios = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\n)\s*\/\/[^\n]*/g, "$1");
const actionsCode = sinComentarios(actions);
const fisicaCode = sinComentarios(fisica);
const pageCode = sinComentarios(page);

// ─────────────── 1. ESQUEMA ───────────────
console.log("\n1. Esquema — PizarraGuardada con VARIAS pizarras por partido");
// Bloque del modelo: desde la línea «model PizarraGuardada {» hasta la línea
// «}» — el comentario de `estado` lleva llaves, así que el corte es por LÍNEA.
const modelo =
  schema.split("\nmodel PizarraGuardada {")[1]?.split("\n}")[0] ?? "";
ok(modelo.length > 0, "el modelo PizarraGuardada existe en schema.prisma");
ok(/matchId\s+String\s*\/\//.test(modelo) && !/@unique/.test(modelo), "matchId SIN @unique — un partido puede acumular VARIAS pizarras");
ok(/@@index\(\[matchId\]\)/.test(modelo), "índice NORMAL por matchId (agrupado por partido)");
ok(/nombre\s+String/.test(modelo), "columna nombre (el nombre del partido, numerado si acumula)");
ok(/estado\s+Json/.test(modelo), "columna estado Json (la foto física completa)");
ok(/onDelete:\s*Cascade/.test(modelo) && (modelo.match(/onDelete: Cascade/g) ?? []).length === 3, "cascada a Club, Team y Match");
ok(/@@index\(\[clubId,\s*teamId,\s*updatedAt\]\)/.test(modelo), "índice del listado «Abrir pizarra»");
ok((schema.match(/pizarrasGuardadas\s+PizarraGuardada\[\]/g) ?? []).length === 3, "Club, Team y Match llevan la back-relation pizarrasGuardadas (1:N)");
ok(!/pizarraGuardada\s+PizarraGuardada\?/.test(schema), "fuera la relación 1:1 antigua de Match");

// ─────────────── 2. MIGRACIONES ───────────────
console.log("\n2. Migraciones — la original aditiva + la que abre el grifo");
ok(/CREATE TABLE "PizarraGuardada"/.test(migracionOrigen), "migración original: CREATE TABLE PizarraGuardada");
ok((migracionOrigen.match(/ON DELETE CASCADE/g) ?? []).length === 3, "migración original: 3 FKs ON DELETE CASCADE (club, team, match)");
ok(!/DROP TABLE|DELETE FROM/i.test(migracionOrigen), "migración original 100% aditiva: nada se destruye");
ok(/DROP INDEX "PizarraGuardada_matchId_key"/.test(migracionVarias), "migración nueva: SALE el índice ÚNICO por matchId");
ok(/CREATE INDEX "PizarraGuardada_matchId_idx" ON "PizarraGuardada"\("matchId"\)/.test(migracionVarias), "migración nueva: ENTRA el índice NORMAL por matchId");
ok(!/DROP TABLE|DELETE FROM|ALTER COLUMN/i.test(migracionVarias), "migración nueva sin tocar FILAS (solo índices)");

// ─────────────── 3. TENANT GUARD ───────────────
console.log("\n3. Tenant Guard — aislamiento por club");
ok(/"PizarraGuardada"/.test(tenant), "PizarraGuardada en CLUB_SCOPED (scope inyectado en lecturas y escrituras)");
ok(/pizarraGuardada:\s*clubOwned\("pizarraGuardada"/.test(tenant), "check de FK propio (clubOwned)");
ok(/pizarrasGuardadas:\s*FK\.pizarraGuardada/.test(tenant), "relación pizarrasGuardadas registrada en las FKs");

// ─────────────── 4. SERVER ACTIONS ───────────────
console.log("\n4. Server actions — el nombre se construye y se NUMERA en el servidor");
ok(/^"use server";/.test(actions), "«use server» en actions.ts");
ok(/requireTenantContext\(\)/.test(actionsCode), "todas las acciones bajo requireTenantContext (clubId de la sesión)");
ok(/isHome \? "vs" : "@"|isHome\s*\?\s*"vs"\s*:\s*"@"/.test(actions), "nombre del partido leído de la app: «vs/@ rival»");
ok(/reemplazarId\?:\s*string/.test(actionsCode), "guardarPizarra acepta reemplazarId (REEMPLAZAR una concreta)");
ok(/where:\s*\{\s*id:\s*input\.reemplazarId,\s*teamId:\s*team\.id,\s*matchId:\s*match\.id\s*\}/.test(actionsCode), "el reemplazo exige pizarra del EQUIPO y del PARTIDO (sin fugas)");
ok(/pizarraGuardada\.update/.test(actionsCode) && /pizarraGuardada\.create/.test(actionsCode), "update para reemplazar · create para pizarra nueva");
ok(/yaTiene\s*>\s*0\s*\?\s*`\$\{base\} · \$\{yaTiene \+ 1\}`\s*:\s*base/.test(actionsCode), "pizarra nueva de un partido que ya tiene: NUMERADA «· 2», «· 3»… en el servidor");
ok(/data:\s*\{\s*clubId,\s*teamId:\s*team\.id,\s*matchId:\s*match\.id,\s*nombre,\s*estado\s*\}/.test(actionsCode), "create con clubId del contexto (nunca del cliente)");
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
console.log("\n5. Página — los partidos de la app con su LISTA de pizarras");
ok(/db\.match\.findMany/.test(page), "consulta la app de partidos (Match del equipo)");
ok(/pizarrasGuardadas:\s*\{\s*select:\s*\{\s*id:\s*true,\s*nombre:\s*true,\s*updatedAt:\s*true\s*\}\s*,\s*orderBy:\s*\{\s*updatedAt:\s*"desc"\s*\}\s*,?\s*\}/.test(page), "incluye TODAS las pizarras guardadas de cada partido (nombre + fecha)");
ok(/kickoffAt >= ahora[\s\S]*\.sort\(\s*\(a,\s*b\) => a\.kickoffAt\.getTime\(\) - b\.kickoffAt\.getTime\(\),\s*\)/.test(page), "próximos primero (los que el míster prepara)");
ok(/nombre:\s*`\$\{m\.isHome \? "vs" : "@"\} \$\{m\.opponent\}`/.test(page), "nombre del partido = el de la app (vs/@ rival)");
ok(/guardadas:\s*m\.pizarrasGuardadas\.map/.test(pageCode), "cada partido llega al tablero con su LISTA de guardadas");
ok(/<PizarraFisica\s+partidos=\{partidos\}\s*\/>/.test(page), "pasa los partidos al tablero");

// ─────────────── 6. TABLERO ───────────────
console.log("\n6. Tablero — Guardar / Abrir en el riel, varias por partido");
ok(/partidos = \[\]/.test(fisicaCode), "recibe los partidos de la app de partidos (prop opcional)");
ok(/setPanel\("guardar"\)/.test(fisicaCode) && /setPanel\("abrir"\)/.test(fisicaCode), "botones del riel: Guardar y Abrir");
ok(/guardadas:\s*PizarraDePartido\[\]/.test(fisicaCode), "el partido trae su LISTA de pizarras guardadas (tipo)");
ok(/void guardarEn\(p\)/.test(fisicaCode), "chip principal «Guardar nueva» por partido");
ok(/Guardar nueva/.test(fisica), "el chip se llama «Guardar nueva» (varias por partido)");
ok(/void guardarEn\(p,\s*g\.id\)/.test(fisicaCode), "los chips de guardada REEMPLAZAN esa pizarra concreta");
ok(/const confirmar = reemplazoId === g\.id/.test(fisicaCode), "reemplazo con confirmación de dos toques por CHIP");
ok(/¿Reemplazar\?/.test(fisica), "el chip avisa del reemplazo («¿Reemplazar?»)");
ok(/Reemplazar «\$\{g\.el\}»/.test(fisica), "el chip muestra la fecha de la guardada");
ok(/borrando \? void quitar\(id, g\.nombre\) : setBorradoId\(id\)/.test(fisicaCode), "tirar una pizarra con confirmación de dos toques");
ok(/void abrir\(id,\s*g\.nombre\)/.test(fisicaCode), "abrir una guardada desde la lista");
ok(/flatMap\(\(p\) => p\.guardadas\.map/.test(fisicaCode) && /b\.guardada\.iso\.localeCompare\(a\.guardada\.iso\)/.test(fisicaCode), "la lista «Abrir» junta TODAS las pizarras, lo más reciente primero");
ok(/partidos\.every\(\(p\) => p\.guardadas\.length === 0\)/.test(fisicaCode), "estado vacío cuando ningún partido tiene pizarras");
ok(/puede acumular VARIAS/.test(fisica), "la tarjeta explica que un partido puede acumular varias");
ok(/setImanes\(resolverImanes\(null, null, e\.imanes\)\)/.test(fisicaCode) && /trazosRef\.current = e\.trazos/.test(fisicaCode) && /setFiguras\(e\.figuras\)/.test(fisicaCode) && /setSuperficie\(e\.superficie\)/.test(fisicaCode), "restauración COMPLETA: imanes (acomodados sin solapes por la física) + tinta + trazos + figuras + superficie");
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

console.log("\n7. Contra PostgreSQL real — round-trip, varias por partido y cascada");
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

  // 8. VARIAS pizarras POR PARTIDO: la segunda pizarra del MISMO partido se
  //    crea SIN choque (fuera el índice único) y convive con la primera.
  await db.pizarraGuardada.create({
    data: { clubId: club.id, teamId: team.id, matchId: matchA.id, nombre: "vs Levante QA · 2", estado },
  });
  const delPartido = await db.pizarraGuardada.findMany({
    where: { matchId: matchA.id },
    select: { nombre: true },
  });
  const nombres = delPartido.map((f) => f.nombre).sort();
  ok(
    delPartido.length === 2,
    "VARIAS pizarras por partido: dos filas para el MISMO partido → aceptadas",
  );
  ok(
    nombres[0] === "vs Levante QA" && nombres[1] === "vs Levante QA · 2",
    "la primera lleva el nombre del partido y la siguiente queda NUMERADA («· 2»)",
  );

  // 8bis. Segundo partido: sus pizarras conviven sin problema.
  const otra = await db.pizarraGuardada.create({
    data: { clubId: club.id, teamId: team.id, matchId: matchB.id, nombre: "@ Burjassot QA", estado },
  });
  ok(
    (await db.pizarraGuardada.count({ where: { teamId: team.id } })) === 3,
    "partidos distintos → pizarras distintas (la lista «Abrir» muestra todas)",
  );
  await db.pizarraGuardada.delete({ where: { id: otra.id } });

  // 9. Cascada: borrar el partido tira TODAS SUS pizarras (los nombres eran suyos).
  await db.match.delete({ where: { id: matchA.id } });
  ok(
    (await db.pizarraGuardada.count({ where: { matchId: matchA.id } })) === 0,
    "cascada: al borrar el partido se van TODAS sus pizarras guardadas",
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
