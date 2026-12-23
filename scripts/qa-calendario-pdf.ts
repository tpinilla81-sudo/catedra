// ============================================================================
// QA — CALENDARIO DE TEMPORADA DESDE PDF (míster 23-12-2026)
// ----------------------------------------------------------------------------
// «EN PARTIDOS METER OPCION PARA METER, INCORPORAR, SUBIR CON UN PDF EL
// CALENDARIO DE PARTIDOS, ENTRENAMIENTOS, PARTIDOS DE PRETEMPORADA,
// AMISTOSOS ETC. LOS PARTIDOS LO COGE DE AHÍ, ESE CALENDARIO ESTARA EN UNA
// VENTANA EMERGENTE».
//
// Verifica (estático):
//   1. Esquema: enum CalendarEventKind (PARTIDO/ENTRENAMIENTO), modelo
//      CalendarEvent con matchId ÚNICO (1 evento por partido), source "PDF",
//      índices por equipo+fecha y cascadas (club/team CASCADE, match SetNull).
//   2. Migración aditiva: CREATE TYPE + CREATE TABLE + índices + FKs.
//   3. Tenant Guard: CalendarEvent es CLUB_SCOPED con checks de FK
//      (calendarEvent/clubOwned y relación calendarEvents en el mapa).
//   4. Importador (calendar-pdf-import.ts): prompt con reglas estrictas
//      (ISO, hora null si no aparece, PARTIDO vs ENTRENAMIENTO, «vs rival»,
//      enCasa, máximo 300, jamás inventar) + normalización unidad:
//      fechas 13/9/26 → 2026-09-13, fechas imposibles descartadas, horas
//      con defaults (partido 12:00 / entreno 10:00), rival limpio de
//      «vs/contra/@/(f)», dedupe por lote, orden por fecha, tope 300.
//   5. Persistencia (calendar-persist.ts) + rutas API + ventana emergente:
//      el partido se crea TAMBIÉN en Match (con competición/lugar/casa),
//      re-importar NO duplica (duplicados saltados), un partido ya existente
//      se ENLAZA (no se recrea), DTO plano para el diálogo.
// Y contra un PostgreSQL REAL (embebido de dev o Neon via DIRECT_URL):
//   6. Round-trip completo: 5 partidos + 3 entrenamientos → filas reales,
//      enlaces correctos, re-import sin duplicados, enlazado con existente.
// Limpia al terminar: no deja filas de QA en la base.
// Ejecutar:  bun scripts/qa-calendario-pdf.ts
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

// Corchetes construidos en runtime: este QA verifica cadenas que contienen
// corchete+letra (fields: [matchId]...) y el transporte de herramientas del
// entorno se come ese par — así la aguja jamás viaja escrita.
const L = String.fromCharCode(91);
const R = String.fromCharCode(93);

const SCHEMA = "prisma/schema.prisma";
// RAIZ = carpeta del repo (import.meta.dir apunta a scripts/ cuando corre con bun)
const DIR_QA = (import.meta as unknown as { dir?: string }).dir ?? `${process.cwd()}/scripts`;
const RAIZ = DIR_QA.endsWith("/scripts") ? `${DIR_QA}/..` : DIR_QA;
const MIGRACION = "prisma/migrations/20261223090000_calendario_eventos/migration.sql";
const TENANT = "src/lib/tenant.ts";
const IMPORT_LIB = "src/lib/calendar-pdf-import.ts";
const PERSIST_LIB = "src/lib/calendar-persist.ts";
const ROUTE_IMPORT = "src/app/api/calendar/import-pdf/route.ts";
const ROUTE_EVENTS = "src/app/api/calendar/events/route.ts";
const DIALOGO = "src/components/match/calendario-dialog.tsx";
const PAGINA = "src/app/dashboard/matches/page.tsx";

const schema = readFileSync(SCHEMA, "utf8");
const migracion = readFileSync(MIGRACION, "utf8");
const tenant = readFileSync(TENANT, "utf8");
const importLib = readFileSync(IMPORT_LIB, "utf8");
const persistLib = readFileSync(PERSIST_LIB, "utf8");
const routeImport = readFileSync(ROUTE_IMPORT, "utf8");
const routeEvents = readFileSync(ROUTE_EVENTS, "utf8");
const dialogo = readFileSync(DIALOGO, "utf8");
const pagina = readFileSync(PAGINA, "utf8");

// ─────────────── 1. ESQUEMA ───────────────
console.log("1. Esquema — enum, modelo CalendarEvent y cascadas");

ok(schema.includes("enum CalendarEventKind"), "existe el enum CalendarEventKind");
ok(schema.includes("PARTIDO ///") && schema.includes("ENTRENAMIENTO ///"), "el enum distingue PARTIDO y ENTRENAMIENTO");
ok(schema.includes("model CalendarEvent {"), "existe el modelo CalendarEvent");
ok(schema.includes(`kind     CalendarEventKind`), "el evento lleva kind tipado con el enum");
ok(schema.includes(`matchId  String? @unique`), "matchId ÚNICO: un evento de calendario por partido");
ok(schema.includes(`source   String   @default("PDF")`), "source con default PDF (trazabilidad PDF/manual)");
ok(schema.includes(`@@index(` + L + `teamId, startsAt` + R + `)`), "índice por equipo + fecha (la ventana lee por mes)");
ok(schema.includes(`@@index(` + L + `clubId, startsAt` + R + `)`), "índice por club + fecha");
ok(
  schema.includes(`club  Club   @relation(fields: ` + L + `clubId` + R + `, references: ` + L + `id` + R + `, onDelete: Cascade)`) &&
    schema.includes(`team  Team   @relation(fields: ` + L + `teamId` + R + `, references: ` + L + `id` + R + `, onDelete: Cascade)`),
  "cascadas Club/Team: borrar el club limpia su calendario",
);
ok(
  schema.includes(`match Match? @relation(fields: ` + L + `matchId` + R + `, references: ` + L + `id` + R + `, onDelete: SetNull)`),
  "borrar el partido SUELTA el evento (SetNull): el calendario no explota",
);
ok(
  schema.includes("calendarEvents    CalendarEvent[] /// Calendario de temporada (ventana emergente de Partidos)"),
  "back-relations calendarEvents en Club y Team",
);
ok(schema.includes("calendarEvent     CalendarEvent? /// Fila del calendario de temporada que creó este partido"), "back-relation calendarEvent en Match");

// ─────────────── 2. MIGRACIÓN ───────────────
console.log("\n2. Migración aditiva (20261223090000_calendario_eventos)");

ok(migracion.includes(`CREATE TYPE "CalendarEventKind" AS ENUM ('PARTIDO', 'ENTRENAMIENTO');`), "CREATE TYPE del enum");
ok(migracion.includes(`CREATE TABLE "CalendarEvent" (`), "CREATE TABLE de la tabla nueva");
ok(migracion.includes(`CREATE UNIQUE INDEX "CalendarEvent_matchId_key"`), "índice ÚNICO de matchId en la migración");
ok(migracion.includes(`CREATE INDEX "CalendarEvent_teamId_startsAt_idx"`), "índice teamId+startsAt en la migración");
ok(migracion.includes(`REFERENCES "Club"("id") ON DELETE CASCADE`), "FK a Club en cascada");
ok(migracion.includes(`REFERENCES "Team"("id") ON DELETE CASCADE`), "FK a Team en cascada");
ok(migracion.includes(`REFERENCES "Match"("id") ON DELETE SET NULL`), "FK a Match con SetNull");
ok(migracion.includes(`"source" TEXT NOT NULL DEFAULT 'PDF'`), "columna source con default 'PDF'");

// ─────────────── 3. TENANT GUARD ───────────────
console.log("\n3. Tenant Guard — el calendario es territorio del club");

ok(tenant.includes(`"CalendarEvent", /// Calendario de temporada (P3, ventana emergente de Partidos): clubId propio + FK a team/match`), "CalendarEvent en CLUB_SCOPED");
ok(tenant.includes(`calendarEvent: clubOwned("calendarEvent", "calendarEvent"),`), "check FK calendarEvent → clubOwned");
ok(tenant.includes(`calendarEvents: FK.calendarEvent,`), "relación calendarEvents en el mapa de escrituras");

// ─────────────── 4. IMPORTADOR (unidad) ───────────────
console.log("\n4. Importador del calendario — prompt + normalización");

ok(importLib.includes("YYYY-MM-DD"), "el prompt exige fecha ISO YYYY-MM-DD");
ok(importLib.includes("jamás la inventes") || importLib.includes("jamás lo inventes"), "el prompt prohíbe inventar filas/horas");
ok(importLib.includes(`"PARTIDO"` ) && importLib.includes(`"ENTRENAMIENTO"`), "el prompt enseña los dos tipos");
ok(importLib.includes("Máximo 300 eventos"), "el prompt acota el máximo de eventos");
ok(importLib.includes("jamás fabriques eventos"), "el prompt pide lista vacía si el PDF no es un calendario");
ok(importLib.includes("const MAX_EVENTOS = 300"), "tope duro de 300 eventos en el normalizador");
ok(importLib.includes(`HORA_DEFECTO`), "horas por defecto por tipo (partido 12:00 / entreno 10:00)");

const impMod = await import(`${RAIZ}/src/lib/calendar-pdf-import.ts`);
const {
  parseFechaISO,
  parseHora,
  normalizaTipo,
  oponenteDeTitulo,
  detectaEnCasa,
  normalizeEventoExtraido,
  parseGeminiCalendarResponse,
  rangoLegible,
  buildCalendarPdfExtractionPrompt,
} = impMod as typeof import("../src/lib/calendar-pdf-import");

ok(parseFechaISO("2026-09-13") === "2026-09-13", "fecha ISO pasa tal cual");
ok(parseFechaISO("13/09/2026") === "2026-09-13", "fecha europea 13/09/2026 → ISO");
ok(parseFechaISO("13-9-26") === "2026-09-13", "año a 2 dígitos → 20XX");
ok(parseFechaISO("2026/9/3") === "2026-09-03", "ISO laxo 2026/9/3 → ISO relleno");
ok(parseFechaISO("31/02/2026") === null, "31 de febrero → null (fecha imposible descartada)");
ok(parseFechaISO("ayer") === null, "texto no fecha → null");
ok(parseFechaISO(42) === null, "número → null");
ok(parseFechaISO("29/02/2024") === "2024-02-29", "bisiesto correcto (29/02/2024)");
ok(parseFechaISO("29/02/2025") === null, "no bisiesto descartado (29/02/2025)");

ok(parseHora("12:00") === "12:00", "hora HH:mm pasa tal cual");
ok(parseHora("9:30") === "09:30", "hora H:mm → HH:mm relleno");
ok(parseHora("18.45") === "18:45", "hora con punto → HH:mm");
ok(parseHora("20h45") === "20:45", "hora 20h45 → HH:mm");
ok(parseHora("24:00") === null, "hora 24:00 → null");
ok(parseHora("12:65") === null, "minuto 65 → null");
ok(parseHora("sin hora") === null, "texto no hora → null");

ok(normalizaTipo("partido", "lo que sea") === "PARTIDO", "tipo «partido» → PARTIDO");
ok(normalizaTipo("Entrenamiento", "") === "ENTRENAMIENTO", "tipo «Entrenamiento» → ENTRENAMIENTO");
ok(normalizaTipo("sesión táctica", "") === "ENTRENAMIENTO", "tipo «sesión» → ENTRENAMIENTO");
ok(normalizaTipo("amistoso", "") === "PARTIDO", "tipo «amistoso» → PARTIDO");
ok(normalizaTipo("pretemporada", "") === "PARTIDO", "tipo «pretemporada» → PARTIDO");
ok(normalizaTipo(null, "Entrenamiento · Táctica") === "ENTRENAMIENTO", "sin tipo: el título manda");
ok(normalizaTipo(null, "vs CF Damm") === "PARTIDO", "sin tipo y rival: PARTIDO por defecto");

ok(oponenteDeTitulo("vs Atlético Madrid") === "Atlético Madrid", "«vs rival» → rival limpio");
ok(oponenteDeTitulo("contra CF Damm") === "CF Damm", "«contra rival» → rival limpio");
ok(oponenteDeTitulo("@ Levante") === "Levante", "«@ rival» → rival limpio");
ok(oponenteDeTitulo("Levante (fuera)") === "Levante", "rival con «(fuera)» → limpio");
ok(oponenteDeTitulo("vs.") === null, "solo el prefijo sin rival → null");
ok(oponenteDeTitulo("CF Damm") === "CF Damm", "rival sin prefijo pasa intacto");

ok(detectaEnCasa(true, "") === true && detectaEnCasa(false, "") === false, "enCasa explícito se respeta");
ok(detectaEnCasa(null, "CF Damm (F)") === false, "«(F)» → fuera");
ok(detectaEnCasa(null, "vs Levante UD") === true, "sin pistas → en casa (default)");
ok(detectaEnCasa(undefined, "@ Rivales FC") === false, "«@» delante → fuera");

const eventoCompleto = normalizeEventoExtraido({
  fecha: "13/9/26",
  hora: null,
  tipo: "partido",
  titulo: "vs CF Damm",
  etiqueta: "Pretemporada",
  enCasa: false,
  lugar: "La Vall d'Hebron",
  notas: "viaje por la mañana",
});
ok(eventoCompleto !== null, "fila completa del PDF → evento normalizado");
if (eventoCompleto) {
  ok(eventoCompleto.fecha === "2026-09-13", "fecha recalada a ISO");
  ok(eventoCompleto.hora === "12:00" && !eventoCompleto.horaExplicita, "sin hora → default de partido (12:00) marcado como implícita");
  ok(eventoCompleto.tipo === "PARTIDO", "tipo PARTIDO");
  ok(eventoCompleto.oponente === "CF Damm", "rival limpio para Match.opponent");
  ok(eventoCompleto.enCasa === false, "enCasa false (fuera)");
  ok(eventoCompleto.etiqueta === "Pretemporada" && eventoCompleto.lugar === "La Vall d'Hebron", "etiqueta y lugar conservados");
  ok(eventoCompleto.notas === "viaje por la mañana", "notas conservadas");
}

ok(normalizeEventoExtraido({ fecha: "2026-09-13", titulo: "x" }) === null, "título de 1 letra → null");
ok(normalizeEventoExtraido({ titulo: "vs Alguien" }) === null, "sin fecha → null (jamás se inventa)");
const entrenoRow = normalizeEventoExtraido({ fecha: "2026-09-16", hora: "18:30", tipo: "ENTRENAMIENTO", titulo: "Entrenamiento · Táctica", etiqueta: "MD-2" });
ok(entrenoRow !== null && entrenoRow.oponente === null && entrenoRow.hora === "18:30" && entrenoRow.horaExplicita, "entrenamiento: sin rival y con hora explícita");
const entrenoSinHora = normalizeEventoExtraido({ fecha: "2026-09-16", tipo: "ENTRENAMIENTO", titulo: "Entrenamiento · Recuperación" });
ok(entrenoSinHora !== null && entrenoSinHora.hora === "10:00", "entrenamiento sin hora → default 10:00");

// parse de la respuesta completa: fences, dedupe, orden y tope
const respuesta = '```json\n{ "eventos": ' + JSON.stringify([
  { fecha: "2026-10-04", hora: "17:00", tipo: "PARTIDO", titulo: "vs Levante QA", etiqueta: "Jornada 4" },
  { fecha: "2026-09-13", hora: null, tipo: "PARTIDO", titulo: "vs CF Damm", etiqueta: "Pretemporada", enCasa: false },
  { fecha: "2026-09-13", hora: "12:00", tipo: "PARTIDO", titulo: "vs CF Damm", etiqueta: "Pretemporada" },
  { fecha: "2026-09-16", hora: "18:30", tipo: "ENTRENAMIENTO", titulo: "Entrenamiento · Táctica", etiqueta: "MD-2" },
  { fecha: "no hay fecha", tipo: "PARTIDO", titulo: "fantasma" },
]) + ' }\n```';
const extraido = parseGeminiCalendarResponse(respuesta);
ok(extraido.eventos.length === 3, `dedupe: 5 filas → 3 eventos (duplicado y fantasma fuera)`);
ok(extraido.descartados === 2, "los descartados se cuentan (1 fantasma + 1 duplicado)");
ok(
  extraido.eventos[0]?.fecha === "2026-09-13" && extraido.eventos[2]?.fecha === "2026-10-04",
  "eventos ORDENADOS por fecha",
);
ok(
  extraido.eventos[1]?.tipo === "ENTRENAMIENTO",
  "a igual fecha, el entrenamiento va delante del partido",
);
ok(rangoLegible(extraido.eventos) === "2026-09-13 → 2026-10-04", "rango legible del resumen");

const fila305 = Array.from({ length: 305 }, (_, i) => ({
  fecha: `2027-01-${String((i % 28) + 1).padStart(2, "0")}`,
  hora: "09:00",
  tipo: "ENTRENAMIENTO",
  titulo: `Sesión ${i}`,
}));
const conTope = parseGeminiCalendarResponse(JSON.stringify({ eventos: fila305 }));
ok(conTope.eventos.length === 300, "el tope de 300 eventos se respeta");

ok(
  buildCalendarPdfExtractionPrompt("calendario.pdf").includes("calendario.pdf"),
  "el prompt lleva el nombre del archivo",
);

// ─────────────── 5. PERSISTENCIA + RUTAS + VENTANA (estático) ───────────────
console.log("\n5. Persistencia, rutas API y ventana emergente (estático)");

ok(persistLib.includes("export async function persistCalendarImport"), "existe persistCalendarImport");
ok(persistLib.includes("export interface CalendarEventoDTO"), "DTO plano para la ventana emergente");
ok(
  persistLib.includes(`findFirst(`) && persistLib.includes(`kind: evento.tipo, startsAt, title: titulo`),
  "anti-duplicado del evento: mismo team + kind + instante + título",
);
ok(
  persistLib.includes(`opponent: evento.oponente`) && persistLib.includes(`kickoffAt: { gte: diaInicio, lte: diaFin }`),
  "anti-duplicado del partido: mismo team + rival + MISMO DÍA → se ENLAZA",
);
ok(persistLib.includes(`resumen.partidosEnlazados++`), "los partidos ya existentes se enlazan (no se recrean)");
ok(persistLib.includes(`isHome: evento.enCasa`) && persistLib.includes(`competition: evento.etiqueta`), "el Match nace con casa/fuera y competición del calendario");

ok(routeImport.includes("resolveApiContext"), "la ruta de importación usa el patrón canónico de sesión");
ok(routeImport.includes(`"PLATFORM_ADMIN"`) && routeImport.includes(`"ANALYST"`), "guard de rol en el servidor (plataforma y analista fuera)");
ok(routeImport.includes("GEMINI_API_KEY"), "misma llave Gemini que el importador de tareas");
ok(routeImport.includes("GEMINI_TASK_IMPORT_MODEL"), "modelo configurable sin redeploy");
ok(routeImport.includes("inlineData") && routeImport.includes("application/pdf"), "el PDF viaja inline como en las tareas");
ok(routeImport.includes("parseGeminiCalendarResponse"), "la respuesta se parsea con el normalizador del calendario");
ok(routeImport.includes("persistCalendarImport"), "la escritura pasa por la persistencia con Tenant Guard");
ok(routeImport.includes("resolverEquipoActivo"), "equipo activo: último usado o el primero del club");
ok(routeImport.includes("15 * 1024 * 1024"), "límite de 15 MB como en tareas");

ok(routeEvents.includes("calendarEvent.findMany"), "lectura de eventos bajo el guard de tenant");
ok(routeEvents.includes("toEventoDTO"), "la lectura devuelve el DTO plano");
ok(routeEvents.includes("take: 500"), "lectura acotada (tope defensivo)");

ok(dialogo.includes("Calendario de temporada"), "la ventana emergente se titula «Calendario de temporada»");
ok(dialogo.includes("Importar calendario (PDF)"), "botón «Importar calendario (PDF)» en la ventana");
ok(dialogo.includes("/api/calendar/import-pdf"), "la ventana llama a la ruta de importación");
ok(dialogo.includes("/api/calendar/events"), "la ventana recarga eventos tras importar");
ok(dialogo.includes("duplicados"), "el resumen explica los duplicados saltados");
ok(dialogo.includes("celdasDeMes"), "rejilla de mes propia (sin dependencia nueva)");
ok(dialogo.includes("getUTC") || dialogo.includes("Date.UTC"), "formato UTC: la hora es la del PDF, sin saltos de zona");
ok(dialogo.includes("router.refresh()"), "tras importar, la lista de Partidos de detrás se refresca");
ok(dialogo.includes("eventosIniciales"), "el diálogo recibe los eventos servidos por la página");
ok(dialogo.includes("bg-[#1d4ed8]") && dialogo.includes("bg-emerald-500"), "leyenda: punto azul = partido, verde = entrenamiento");

ok(pagina.includes("<CalendarioDialog"), "la página de Partidos abre la ventana emergente");
ok(pagina.includes("calendarEvent.findMany"), "la página sirve el calendario del equipo al diálogo");
ok(pagina.includes("eventosIniciales={calendario}"), "el calendario llega como prop inicial");

// ─────────────── 6. CONTRA POSTGRESQL REAL ───────────────
console.log("\n6. Contra PostgreSQL real — round-trip y anti-duplicados");
const url =
  process.env.DIRECT_URL ??
  "postgresql://postgres:postgres@localhost:5432/metodo?schema=public";
const db = new PrismaClient({ datasources: { db: { url } } });

await db.$connect();

const sufijo = `qa-cal-${Date.now().toString(36)}`;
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
  data: { clubId: club.id, seasonId: season.id, name: "QA Calendario" },
});

const eventosQA = [
  { fecha: "2026-09-13", hora: "12:00", tipo: "PARTIDO" as const, titulo: "vs CF Damm", oponente: "CF Damm", enCasa: false, etiqueta: "Pretemporada", lugar: "La Vall d'Hebron", notas: null, horaExplicita: true },
  { fecha: "2026-09-16", hora: "18:30", tipo: "ENTRENAMIENTO" as const, titulo: "Entrenamiento · Táctica", oponente: null, enCasa: true, etiqueta: "MD-2", lugar: null, notas: null, horaExplicita: true },
  { fecha: "2026-09-20", hora: "17:00", tipo: "PARTIDO" as const, titulo: "vs Levante QA", oponente: "Levante QA", enCasa: true, etiqueta: "Jornada 4", lugar: "Camp de QA", notas: null, horaExplicita: true },
  { fecha: "2026-09-23", hora: "10:00", tipo: "ENTRENAMIENTO" as const, titulo: "Entrenamiento · Recuperación", oponente: null, enCasa: true, etiqueta: "MD+1", lugar: null, notas: "gimnasio", horaExplicita: false },
  { fecha: "2026-09-27", hora: "12:00", tipo: "PARTIDO" as const, titulo: "vs Sant Andreu", oponente: "Sant Andreu", enCasa: false, etiqueta: "Jornada 5", lugar: null, notas: null, horaExplicita: false },
  { fecha: "2026-10-04", hora: "17:00", tipo: "PARTIDO" as const, titulo: "vs Levante QA B", oponente: "Levante QA B", enCasa: true, etiqueta: "Jornada 6", lugar: null, notas: null, horaExplicita: true },
  { fecha: "2026-10-07", hora: "18:30", tipo: "ENTRENAMIENTO" as const, titulo: "Entrenamiento · Salida de balón", oponente: null, enCasa: true, etiqueta: "MD-2", lugar: null, notas: null, horaExplicita: true },
  { fecha: "2026-10-11", hora: "12:00", tipo: "PARTIDO" as const, titulo: "vs Horta", oponente: "Horta", enCasa: true, etiqueta: "Jornada 7", lugar: null, notas: null, horaExplicita: true },
];

const persistMod = await import(`${RAIZ}/src/lib/calendar-persist.ts`);
const { persistCalendarImport, toEventoDTO } = persistMod as typeof import("../src/lib/calendar-persist");

// Partido PREEXISTENTE (mismo día + mismo rival que el evento 3): debe ENLAZARSE
const preexistente = await db.match.create({
  data: {
    clubId: club.id,
    teamId: team.id,
    opponent: "Levante QA",
    isHome: true,
    kickoffAt: new Date("2026-09-20T18:00:00"), // mismo día, hora distinta
  },
});

const resumen = await persistCalendarImport(db, {
  clubId: club.id,
  teamId: team.id,
  eventos: eventosQA,
  source: "PDF",
});

ok(resumen.eventosCreados === 8, `8 eventos creados (${resumen.eventosCreados})`);
ok(resumen.partidosCreados === 4, `4 partidos nuevos — el 5º (Levante QA) era el preexistente y se ENLAZA (${resumen.partidosCreados})`);
ok(resumen.entrenamientosCreados === 3, `3 entrenamientos (${resumen.entrenamientosCreados})`);
ok(resumen.duplicados === 0, `0 duplicados en la primera pasada (${resumen.duplicados})`);
ok(resumen.partidosEnlazados === 1, `1 partido preexistente ENLAZADO (${resumen.partidosEnlazados})`);
ok(resumen.desde === "2026-09-13T12:00:00.000Z" || resumen.desde?.startsWith("2026-09-13") === true, "rango desde = primer evento");
ok(resumen.hasta?.startsWith("2026-10-11") === true, "rango hasta = último evento");

const matchesQA = await db.match.findMany({ where: { teamId: team.id } });
ok(matchesQA.length === 5, `5 partidos en total (4 nuevos + 1 preexistente enlazado) (${matchesQA.length})`);
const damm = matchesQA.find((m) => m.opponent === "CF Damm");
ok(
  !!damm &&
    damm.isHome === false &&
    damm.competition === "Pretemporada" &&
    damm.location === "La Vall d'Hebron" &&
    damm.kickoffAt.getTime() === new Date("2026-09-13T12:00:00").getTime(),
  "el partido CF Damm nace con fuera/casa, competición, lugar y hora EXACTAS del PDF",
);
const levanteEnlazado = matchesQA.find((m) => m.opponent === "Levante QA");
ok(
  !!levanteEnlazado && levanteEnlazado.id === preexistente.id,
  "el evento del calendario enlazó al partido PREEXISTENTE (mismo día + rival)",
);

const eventosBD = await db.calendarEvent.findMany({
  where: { teamId: team.id },
  orderBy: { startsAt: "asc" },
});
ok(eventosBD.length === 8, `8 filas de calendario (${eventosBD.length})`);
ok(eventosBD.every((e) => e.kind === "PARTIDO" ? e.matchId !== null : e.matchId === null), "los PARTIDO llevan matchId; los ENTRENAMIENTO no");
ok(eventosBD.every((e) => e.source === "PDF"), "source PDF en todas las filas");
const entrenoBD = eventosBD.find((e) => e.kind === "ENTRENAMIENTO");
ok(!!entrenoBD && entrenoBD.notes === "gimnasio" || (eventosBD.find((e) => e.title.includes("Recuperación"))?.notes === "gimnasio"), "las notas llegan a la ventana");

const dto = toEventoDTO(eventosBD[0]);
ok(
  dto.kind === eventosBD[0].kind &&
    dto.startsAt === eventosBD[0].startsAt.toISOString() &&
    dto.matchId === eventosBD[0].matchId,
  "toEventoDTO: fechas ISO y campos planos para la ventana",
);

// Re-import del MISMO calendario: nada nuevo
const reImport = await persistCalendarImport(db, {
  clubId: club.id,
  teamId: team.id,
  eventos: eventosQA,
  source: "PDF",
});
ok(
  reImport.eventosCreados === 0 && reImport.duplicados === 8 && reImport.partidosCreados === 0,
  `re-import: 0 nuevos y 8 duplicados saltados (el enlace ya se hizo en la 1ª pasada) (${reImport.eventosCreados}/${reImport.duplicados})`,
);
const matchesTrasReimport = await db.match.findMany({ where: { teamId: team.id } });
ok(matchesTrasReimport.length === 5, "re-import NO multiplica partidos");

// Cascade: borrar el club tira team, partidos y calendario
await db.club.delete({ where: { id: club.id } });
const quedanEventos = await db.calendarEvent.count({ where: { teamId: team.id } });
const quedanMatches = await db.match.count({ where: { teamId: team.id } });
ok(quedanEventos === 0 && quedanMatches === 0, "cascada: borrar el club limpia partidos y calendario");

await db.$disconnect();

// ─────────────── RESUMEN ───────────────
console.log("\n──────────────────────────────────────────");
console.log(`QA CALENDARIO: ${okCount} comprobaciones OK · ${fallos} fallos`);
console.log(fallos === 0 ? "🟢 VERDE — calendario listo" : "🔴 ROJO — revisar arriba");
process.exit(fallos === 0 ? 0 : 1);
