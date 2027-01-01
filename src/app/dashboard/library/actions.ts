"use server";

// ============================================================================
// SERVER ACTIONS — TAREAS: CATÁLOGO Y CLASIFICACIÓN (Task + TaskSubTarea)
// ----------------------------------------------------------------------------
// RESTAURADAS las implementaciones VERIFICADAS EN PRODUCCIÓN (93aedf2) que la
// reescritura a mano de este fichero sustituyó por una versión rota:
//   · saveTask / saveSubTarea pasaban un campo `scope` que NO EXISTE en el
//     esquema (ni Task ni TaskSubTarea tienen esa columna) → Prisma rechazaba
//     el create y «pones nombre y tal pero no la añade» (bug del míster).
//   · Además escribían con el cliente Prisma CRUDO (db sin tenant guard, uso
//     restringido a auth/seed): cualquier fila nacía GLOBAL (clubId null) y
//     los deletes no validaban propiedad — agujero multi-tenant.
// Se restauran: contexto de biblioteca (club + plataforma), RBAC compartido
// con la REST API (library-access), canonicalización de familia («SIN
// CLASIFICAR» no puede existir), validación de sub-tarea por tipo con
// comparación canonicalizada, recetas, pizarra animada y herramientas.
// ============================================================================

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { GamePhase, User } from "@prisma/client";
import { FIELD_ZONE_DEFAULT, FIELD_ZONE_VALUES } from "@/lib/field-zone";
import { normalizeEquipment } from "@/lib/training-gear";
import { getSessionUser } from "@/lib/session";
import { createTenantClient } from "@/lib/tenant";
import { db } from "@/lib/db";
import { parseAnimacionGuardada } from "@/lib/animacion-guardada";
import {
  ETAPAS_FORMACION,
  TASK_TIPO_DEFAULT,
  canonicalFamilyId,
  classifyTaskByTitle,
} from "@/lib/task-taxonomy";
import {
  INTENSITIES,
  PHASES,
  cleanStr,
  createGuard,
  optInt,
  optStr,
  reqInt,
  strList,
  writeGuard,
} from "@/lib/library-access";

// ---------- Contrato de entrada (el editor y el árbol mandan este shape) ----------

export type SaveTaskInput = {
  id?: string;
  title: string;
  objective?: string;
  workComments?: string;
  phases?: string[];
  family: string;
  subTareaId?: string | null;
  spaceLengthM?: number | null;
  spaceWidthM?: number | null;
  spaceNote?: string | null;
  videoUrl?: string | null;
  playersMin?: number;
  playersMax?: number;
  teamSizes?: number[];
  durationMin?: number;
  repetitions?: string | null;
  intensity?: string;
  definicionTrabajo?: string;
  etapasFormacion?: string[];
  rulesOfProvocation?: string[];
  coachingPoints?: string[];
  equipment?: string[];
  materials?: string[];
  fieldZoneLabel?: string;
  diagramUrl?: string | null;
  animationData?: unknown;
  recipes?: Array<{ subPrincipleId: string; relevance: number; usageNote?: string }>;
  scope?: "cathedral" | "club";
};

export type SaveSubTareaInput = {
  id?: string;
  family: string;
  name: string;
  scope?: "cathedral" | "club";
};

export type ActionResult = { ok: true; id: string } | { ok: false; error: string };

// ---------- Contexto de biblioteca (club o plataforma) ----------

type LibraryContext = {
  user: User;
  /** null → PLATFORM_ADMIN en modo Cátedra (contenido global) */
  clubId: string | null;
  /** Club: cliente con Tenant Guard · Plataforma: cliente base */
  db: ReturnType<typeof createTenantClient>;
};

async function requireLibraryContext(): Promise<LibraryContext> {
  const sessionUser = await getSessionUser();
  if (!sessionUser?.id) redirect("/");

  // Plataforma: PLATFORM_ADMIN gestiona la Cátedra global (sin club).
  if (sessionUser.role === "PLATFORM_ADMIN") {
    const user = await db.user.findUnique({ where: { id: sessionUser.id } });
    if (!user || user.role !== "PLATFORM_ADMIN") redirect("/");
    return { user, clubId: null, db };
  }

  if (!sessionUser.clubId) redirect("/");
  const dbT = createTenantClient(sessionUser.clubId);
  const user = await dbT.user.findUnique({ where: { id: sessionUser.id } });
  if (!user) redirect("/");
  return { user, clubId: sessionUser.clubId, db: dbT };
}

function fail(error: string): ActionResult {
  return { ok: false, error };
}

function revalidateLibrary() {
  revalidatePath("/dashboard/tareas"); // sección única (unificación Biblioteca+Tareas)
  revalidatePath("/dashboard/library");
  revalidatePath("/dashboard/catedra");
  revalidatePath("/dashboard/today");
  revalidatePath("/dashboard/match");
}

// ============================================================================
// TASKS — alta / edición / borrado del catálogo
// ============================================================================

function slugFromNombre(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Sub-tareas canónicas del árbol metodológico (míster 21-12-2026): las filas
 * fijas del árbol de Tareas usan ids «sub-<sección>-<nombre» que NO existen
 * como fila de la BD hasta que alguien clasifica la primera tarea en ellas.
 * Al guardar con uno de esos ids: se busca la fila real por tipo + nombre
 * (comparación canonicalizada, propio club o global Cátedra) y, si aún no
 * existe, SE MATERIALIZA — global si es la Cátedra, del club si no. Así el
 * botón «+ Tarea» de cualquier fila del árbol guarda siempre.
 */
async function resolverSubTareaCanonica(
  slugId: string,
  family: string,
  clubId: string | null,
): Promise<{ id: string; clubId: string | null; family: string } | null> {
  if (!slugId.startsWith("sub-")) return null;
  const rest = slugId.slice(4);
  const dash = rest.indexOf("-");
  if (dash <= 0) return null;
  const section = rest.slice(0, dash);
  const nameSlug = rest.slice(dash + 1);
  if (!nameSlug) return null;
  // La sección del árbol debe canonicalizar al MISMO tipo que lleva la tarea
  if (canonicalFamilyId(section) !== family) return null;

  const scope = clubId ? { OR: [{ clubId }, { clubId: null }] } : { clubId: null };
  const candidates = await db.taskSubTarea.findMany({
    where: scope,
    select: { id: true, clubId: true, family: true, name: true },
  });
  const found = candidates.find(
    (c) => canonicalFamilyId(c.family) === family && slugFromNombre(c.name) === nameSlug,
  );
  if (found) return { id: found.id, clubId: found.clubId, family: found.family };

  // La fila nueva lleva la familia de la SECCIÓN del árbol (p. ej.
  // «juegos_posicion» dentro de Fase Ofensiva): el árbol la pinta en su
  // bloque correcto y el check de tipo la acepta (canonicaliza a lo mismo).
  const nombre = nameSlug
    .split("-")
    .map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
  const created = await db.taskSubTarea.create({
    data: { family: section, name: nombre.slice(0, 120), clubId },
    select: { id: true, clubId: true, family: true },
  });
  return created;
}

export async function saveTask(input: SaveTaskInput): Promise<ActionResult> {
  const { db, clubId, user } = await requireLibraryContext();

  const title = cleanStr(input.title, 120);
  const objective = cleanStr(input.objective, 600);
  const spaceNote = optStr(input.spaceNote, 200);
  const repetitions = optStr(input.repetitions, 80);
  const diagramUrl = optStr(input.diagramUrl, 300);
  const videoUrl = optStr(input.videoUrl, 300);
  const intensity = cleanStr(input.intensity, 20) || "MEDIUM";
  // Tipo principal de la TAXONOMÍA OFICIAL (los 10 tipos del esquema
  // definitivo): los ids legacy se canonicalizan AL GUARDAR. «SIN CLASIFICAR»
  // NO PUEDE EXISTIR (míster 15-12): si no llega tipo, lo deduce del título y
  // objetivo y, si ni eso, cae en el tipo por defecto — NUNCA se guarda null.
  const family =
    canonicalFamilyId(input.family) ??
    classifyTaskByTitle(title, objective) ??
    TASK_TIPO_DEFAULT;
  // Sub-tarea del míster DENTRO del tipo: debe existir (visible por el tenant
  // guard), ser de MI club o global (la Cátedra solo usa sub-tareas globales)
  // y pertenecer al tipo elegido — comparación CANONICALIZADA (el editor manda
  // el id vigente y la BD puede guardar la variante legacy de otra generación).
  let subTareaId: string | null = null;
  if (input.subTareaId) {
    let st = await db.taskSubTarea.findUnique({
      where: { id: input.subTareaId },
      select: { id: true, clubId: true, family: true },
    });
    if (!st) {
      // Id canónico del árbol (sub-<sección>-<nombre>): resolver la fila real
      // por tipo + nombre y materializarla si aún no existe (míster 21-12-2026:
      // «+ Tarea» desde cualquier fila del árbol TIENE que poder guardar).
      st = await resolverSubTareaCanonica(input.subTareaId, family, clubId);
    }
    if (!st) return fail("La sub-tarea elegida ya no existe.");
    if (st.clubId !== null && st.clubId !== clubId)
      return fail("No puedes clasificar en sub-tareas de otro club.");
    if (clubId === null && st.clubId !== null)
      return fail("Las tareas de la Cátedra solo se clasifican en sub-tareas globales de la Cátedra.");
    if (canonicalFamilyId(st.family) !== family)
      return fail("La sub-tarea elegida no pertenece a ese tipo de tarea.");
    subTareaId = st.id;
  }
  // Sección de Trabajo del mock: comentarios libres (500, solo saneo)
  const workComments = optStr(input.workComments, 500);
  // «Definición del Trabajo»: texto libre saneado (600 máx)
  const definicionTrabajo = optStr(input.definicionTrabajo, 600);
  // Etapas del proceso de formación: solo las oficiales, sin repetidos y en
  // el ORDEN DEL DOCUMENTO (no el de selección) — el catálogo manda.
  const etapasFormacion = Array.isArray(input.etapasFormacion)
    ? ETAPAS_FORMACION.filter((e) => input.etapasFormacion!.includes(e))
    : [];

  const phases = Array.isArray(input.phases)
    ? [...new Set(input.phases.filter((p) => PHASES.includes(p)))]
    : [];
  const rules = strList(input.rulesOfProvocation, 12);
  const points = strList(input.coachingPoints, 12);
  const materials = strList(input.materials, 16);

  const playersMin = reqInt(input.playersMin, 1, 40);
  const playersMax = optInt(input.playersMax, 1, 40);
  // Equipos del ejercicio (míster 21-12-2026): «cada equipo con su propio
  // − y +, hasta 4 equipos máximo» — «9v11» → [9,11], «7v7v7» → 3 equipos.
  // Opcional: sin teamSizes la tarea sigue siendo la de siempre (2 equipos,
  // playersMin/Max) — compatibilidad total con lo ya creado.
  const rawTeamSizes = Array.isArray(input.teamSizes) ? input.teamSizes : [];
  const teamSizes: number[] = [];
  for (const n of rawTeamSizes.slice(0, 4)) {
    const size = Math.round(Number(n));
    if (!Number.isFinite(size) || size < 1 || size > 40)
      return fail("El tamaño de cada equipo debe estar entre 1 y 40 jugadores.");
    teamSizes.push(size);
  }
  if (teamSizes.length === 1)
    return fail("Un ejercicio necesita al menos 2 equipos (máximo 4).");
  // El motor y TODA la app leen playersMin/Max: derivados SIEMPRE de los
  // equipos reales para que «7v7v7» también sea viable en la prescripción.
  const playersMinFinal = teamSizes.length > 0 ? Math.min(...teamSizes) : playersMin;
  const playersMaxFinal = teamSizes.length > 0 ? Math.max(...teamSizes) : playersMax;
  const durationMin = reqInt(input.durationMin, 1, 180);
  const spaceLengthM = optInt(input.spaceLengthM, 3, 140);
  const spaceWidthM = optInt(input.spaceWidthM, 3, 140);
  // Zona: si no llega → "Todo el campo" (el default del catálogo)
  const fieldZoneLabel =
    input.fieldZoneLabel && FIELD_ZONE_VALUES.includes(input.fieldZoneLabel)
      ? input.fieldZoneLabel
      : FIELD_ZONE_DEFAULT;

  if (title.length < 3) return fail("El título de la tarea necesita al menos 3 caracteres.");
  if (objective.length < 5) return fail("Describe el objetivo de la tarea (mínimo 5 caracteres).");
  if (phases.length === 0) return fail("Marca al menos una fase del juego que trabaja la tarea.");
  if (playersMinFinal === null) return fail("Indica el número mínimo de jugadores (1-40).");
  if (durationMin === null) return fail("Indica la duración sugerida en minutos (1-180).");
  if (playersMaxFinal !== null && playersMaxFinal < playersMinFinal)
    return fail("El máximo de jugadores no puede ser menor que el mínimo.");
  if (!INTENSITIES.includes(intensity)) return fail("Intensidad no válida.");
  if (diagramUrl && !/^https?:\/\//i.test(diagramUrl))
    return fail("La URL del diagrama debe empezar por http:// o https://");
  if (videoUrl && !/^https?:\/\//i.test(videoUrl))
    return fail("La URL del vídeo debe empezar por http:// o https://");
  if (!rules || !points || !materials)
    return fail("Las listas de reglas, puntos y materiales no son válidas.");
  const equipment = normalizeEquipment(input.equipment);
  if (equipment === null)
    return fail("Las herramientas no son válidas (código del catálogo + cantidad 1-99).");

  // ---------- Recetas: validar visibilidad, deduplicar y acotar ----------
  const rawRecipes = Array.isArray(input.recipes) ? input.recipes.slice(0, 12) : [];
  const seen = new Set<string>();
  const recipes: Array<{ subPrincipleId: string; relevance: number; usageNote: string | null }> = [];
  for (const r of rawRecipes) {
    const spId = cleanStr(r?.subPrincipleId, 64);
    const relevance = Math.round(Number(r?.relevance));
    if (!spId || seen.has(spId)) continue;
    if (!Number.isFinite(relevance) || relevance < 1 || relevance > 3)
      return fail("La relevancia de cada receta debe estar entre 1 (apoyo) y 3 (núcleo).");
    const sp = await db.subPrinciple.findUnique({
      where: { id: spId },
      select: { id: true, clubId: true },
    });
    if (!sp) return fail("Uno de los subprincipios conectados ya no existe.");
    if (sp.clubId !== null && sp.clubId !== clubId)
      return fail("No puedes conectar la tarea a subprincipios de otro club.");
    if (clubId === null && sp.clubId !== null)
      return fail("Las tareas de la Cátedra solo se conectan a subprincipios globales de la Cátedra.");
    seen.add(spId);
    recipes.push({
      subPrincipleId: spId,
      relevance: Math.min(3, Math.max(1, relevance)),
      usageNote: optStr(r?.usageNote, 200),
    });
  }

  // ---------- Pizarra animada (Json? — el editor compila los fotogramas) ----------
  // null/undefined → sin pizarra propia (NULL en BD, la UI usa la plantilla).
  // Objeto inválido → error claro: NUNCA se persiste un JSON corrupto.
  let animationData: unknown = null;
  if (input.animationData !== undefined && input.animationData !== null) {
    const anim = parseAnimacionGuardada(input.animationData);
    if (!anim)
      return fail(
        "La pizarra animada no es válida (máx. 40 fotogramas × 22 fichas). Vuelve a abrirla en el editor y guárdala de nuevo.",
      );
    animationData = anim;
  }

  const data = {
    title,
    objective,
    phases: phases as never,
    spaceLengthM,
    spaceWidthM,
    spaceNote,
    fieldZoneLabel,
    videoUrl,
    playersMin: playersMinFinal,
    playersMax: playersMaxFinal,
    teamSizes,
    durationMin: durationMin!,
    repetitions,
    intensity: intensity as never,
    family,
    subTareaId,
    workComments,
    definicionTrabajo,
    etapasFormacion: etapasFormacion as never,
    rulesOfProvocation: rules as never,
    coachingPoints: points as never,
    materials: materials as never,
    equipment: equipment as never,
    diagramUrl,
    animationData: animationData as never,
  };

  // ---------- EDICIÓN (RBAC: ANALYST ❌ · club solo lo propio · global Cátedra) ----------
  const id = optStr(input.id, 64);
  if (id) {
    const row = await db.task.findUnique({ where: { id } });
    if (!row) return fail("La tarea ya no existe.");
    const denied = writeGuard(user, row.clubId, clubId);
    if (denied) return fail(denied);

    await db.$transaction([
      db.task.update({ where: { id: row.id }, data }),
      // Recetas: reemplazo atómico de la relación tarea ↔ taxonomía
      db.taskSubPrinciple.deleteMany({ where: { taskId: row.id } }),
      ...(recipes.length
        ? [
            db.taskSubPrinciple.createMany({
              data: recipes.map((r) => ({ ...r, taskId: row.id })),
            }),
          ]
        : []),
    ]);

    revalidateLibrary();
    return { ok: true, id: row.id };
  }

  // ---------- CREACIÓN (RBAC: ANALYST ❌ · club → propio · plataforma → global) ----------
  const denied = createGuard(user, clubId);
  if (denied) return fail(denied);

  const created = await db.task.create({
    data: {
      ...data,
      clubId: clubId, // null → Cátedra global (plataforma) · string → club (guard inyecta)
      createdById: user.id,
      subPrinciples: {
        create: recipes.map((r) => ({
          subPrincipleId: r.subPrincipleId,
          relevance: r.relevance,
          usageNote: r.usageNote,
        })),
      },
    },
  });

  revalidateLibrary();
  return { ok: true, id: created.id };
}

export async function deleteTask(id: string): Promise<ActionResult> {
  const { db, clubId, user } = await requireLibraryContext();

  const row = await db.task.findUnique({ where: { id } });
  if (!row) return fail("La tarea ya no existe.");
  const denied = writeGuard(user, row.clubId, clubId);
  if (denied) return fail(denied);

  // Trazabilidad del motor: si la tarea se prescribió en algún microciclo,
  // su historia (rationale, issue prescrito) no se destruye.
  const prescriptions = await db.sessionTask.count({ where: { taskId: id } });
  if (prescriptions > 0) {
    return fail(
      `No se puede eliminar: está prescrita en ${prescriptions} sesión${prescriptions > 1 ? "es" : ""} del histórico del motor.`,
    );
  }

  await db.task.delete({ where: { id } });

  revalidateLibrary();
  return { ok: true, id };
}

// ============================================================================
// SUB-TAREAS — contenedores del míster DENTRO de cada tipo del árbol
// ============================================================================

export async function saveSubTarea(input: SaveSubTareaInput): Promise<ActionResult> {
  const { db, clubId, user } = await requireLibraryContext();

  const name = cleanStr(input.name, 80);
  // Los ids legacy se canonicalizan AL GUARDAR (la sub-tarea nace oficial)
  const family = canonicalFamilyId(input.family);
  const id = optStr(input.id, 64);

  if (name.length < 2) return fail("El nombre de la sub-tarea necesita al menos 2 caracteres.");
  if (!family) return fail("Tipo de tarea no válido.");

  // Sin duplicados de nombre dentro del mismo tipo (y del mismo ámbito)
  const duplicate = await db.taskSubTarea.findFirst({
    where: { family, name: { equals: name, mode: "insensitive" } },
    select: { id: true },
  });
  if (duplicate && duplicate.id !== id)
    return fail("Ya existe una sub-tarea con ese nombre en ese tipo de tarea.");

  // ---------- EDICIÓN (el árbol hoy no la ofrece, pero la vía queda saneada) ----------
  if (id) {
    const row = await db.taskSubTarea.findUnique({ where: { id } });
    if (!row) return fail("La sub-tarea ya no existe.");
    const denied = writeGuard(user, row.clubId, clubId);
    if (denied) return fail(denied);
    if (row.family !== family)
      return fail("El tipo de una sub-tarea no se puede cambiar al editar.");
    await db.taskSubTarea.update({ where: { id: row.id }, data: { name } });
    revalidateLibrary();
    return { ok: true, id: row.id };
  }

  // ---------- CREACIÓN (RBAC: ANALYST ❌ · club → propio · plataforma → global) ----------
  const denied = createGuard(user, clubId);
  if (denied) return fail(denied);

  const created = await db.taskSubTarea.create({
    data: { name, family, clubId },
  });
  revalidateLibrary();
  return { ok: true, id: created.id };
}

export async function deleteSubTarea(id: string): Promise<ActionResult> {
  const { db, clubId, user } = await requireLibraryContext();

  const row = await db.taskSubTarea.findUnique({ where: { id } });
  if (!row) return fail("La sub-tarea ya no existe.");
  // Regla del míster (21-12-2026): «poder borrar las subtareas pero SOLO las
  // creadas por el usuario». Las sembradas de la Cátedra (clubId null — el
  // catálogo que ordena la metodología) NO se borran desde aquí, ni siquiera
  // para el dueño del despliegue; solo las que el míster creó en SU club.
  // El writeGuard de abajo impide además tocar las de OTRO club.
  if (row.clubId === null)
    return fail(
      "Las sub-tareas de la Cátedra no se pueden borrar — solo las que has creado tú.",
    );
  const denied = writeGuard(user, row.clubId, clubId);
  if (denied) return fail(denied);

  // Solo vacías: si el contenedor desapareciera, sus tareas quedarían
  // apuntando a una sub-tarea inexistente — mejor impedirlo y obligar a
  // re-clasificarlas antes.
  const conTareas = await db.task.count({ where: { subTareaId: id } });
  if (conTareas > 0)
    return fail(
      `No se puede borrar: tiene ${conTareas} tarea${conTareas > 1 ? "s" : ""} dentro. Re-clasifícalas primero.`,
    );

  await db.taskSubTarea.delete({ where: { id } });
  revalidateLibrary();
  return { ok: true, id };
}

// ============================================================================
// SEMILLA DE TAREAS DE EJEMPLO (T del vídeo del míster 30-12-2026, 26:54-27:52):
// «tener una base de datos de tareas donde hayan al menos [algunas] de
// ejemplo… que luego las meta el que tiene la aplicación: la construye y la
// meta aquí dentro». UN TOQUE siembra 8 tareas REALES de la casa (rondos,
// posesión, salida de balón, transiciones, bloque medio, SSG y A.B.P.) como
// tareas DEL CLUB — editables y borrables desde el editor de siempre.
// Idempotente: si el título ya existe en el catálogo visible del tenant
// (propio o Cátedra, insensible a mayúsculas), NO se duplica.
// ============================================================================
type SembrarResult =
  | { ok: true; sembradas: number; yaEstaban: number }
  | { ok: false; error: string };

const TAREAS_EJEMPLO: Array<{
  title: string;
  objective: string;
  family: string;
  phases: GamePhase[];
  playersMin: number;
  playersMax: number | null;
  durationMin: number;
  space: [number, number] | null;
}> = [
  {
    title: "Rondo 4v4+2 en rombo",
    objective:
      "Circulación rápida en rombo con dos apoyos interiores: el que la cede, cambia de posición. Primer toque orientado y cuerpo abierto.",
    family: "rondos",
    phases: ["OFFENSIVE"],
    playersMin: 6,
    playersMax: 10,
    durationMin: 12,
    space: [20, 20],
  },
  {
    title: "Posesión 6v6+2 con dos comodines",
    objective:
      "Conservar y progresar con dos comodines siempre libres: romper líneas con el tercer hombre y no perder el orden de salida.",
    family: "fase-ofensiva",
    phases: ["OFFENSIVE"],
    playersMin: 8,
    playersMax: 14,
    durationMin: 15,
    space: [30, 25],
  },
  {
    title: "Salida de balón 3+2 contra presión 2-2",
    objective:
      "Salida corta desde el portero contra presión en dos líneas: tres jugadores de construcción más doble pivote para superar la primera presión.",
    family: "fase-ofensiva",
    phases: ["OFFENSIVE"],
    playersMin: 7,
    playersMax: 9,
    durationMin: 14,
    space: [35, 30],
  },
  {
    title: "Presión tras pérdida: 6 segundos",
    objective:
      "Al perder, presión inmediata en la zona del balón: seis segundos para robar o replegar ordenados. La reacción manda sobre la posición.",
    family: "transicion-defensiva",
    phases: ["DEF_TRANSITION"],
    playersMin: 8,
    playersMax: 12,
    durationMin: 10,
    space: [25, 20],
  },
  {
    title: "Del robo al pase filtrante",
    objective:
      "Recuperar y atacar la espalda en tres toques: conducción, pase filtrante y llegada al área. El que roba, decide rápido.",
    family: "transicion-ofensiva",
    phases: ["OFF_TRANSITION"],
    playersMin: 6,
    playersMax: 10,
    durationMin: 12,
    space: [30, 25],
  },
  {
    title: "Bloque medio 4-4-2: basculación y cobertura",
    objective:
      "Desplazamientos del bloque medio en 4-4-2: basculación del lateral, cobertura del central y línea compacta entre líneas.",
    family: "fase-defensiva",
    phases: ["DEFENSIVE"],
    playersMin: 8,
    playersMax: 11,
    durationMin: 15,
    space: [40, 30],
  },
  {
    title: "SSG 4v4 con cuatro porterías exteriores",
    objective:
      "Cuatro miniporterías en las esquinas: decidir entre atacar la portería cercana o cambiar de juego a la contraria. Orientación corporal constante.",
    family: "ssg",
    phases: ["OFFENSIVE", "DEFENSIVE"],
    playersMin: 8,
    playersMax: 8,
    durationMin: 16,
    space: [30, 25],
  },
  {
    title: "A.B.P.: corner a favor al palo corto",
    objective:
      "Corner a favor: bloqueo al palo corto, hombre al segundo palo y salida al primer toque. También la retirada defensiva si se pierde.",
    family: "abp",
    phases: ["SET_PIECE"],
    playersMin: 9,
    playersMax: 11,
    durationMin: 12,
    space: null,
  },
];

export async function sembrarTareasEjemplo(): Promise<SembrarResult> {
  const { db, clubId, user } = await requireLibraryContext();
  if (!clubId) {
    return {
      ok: false,
      error: "Las tareas de ejemplo se siembran en el Taller de un club.",
    };
  }
  const titulos = TAREAS_EJEMPLO.map((t) => t.title);
  const existentes = await db.task.findMany({
    where: {
      title: { in: titulos, mode: "insensitive" },
      OR: [{ clubId }, { clubId: null }],
    },
    select: { title: true },
  });
  const yaHay = new Set(existentes.map((t) => t.title.toLowerCase()));
  let sembradas = 0;
  let yaEstaban = 0;
  for (const t of TAREAS_EJEMPLO) {
    if (yaHay.has(t.title.toLowerCase())) {
      yaEstaban++;
      continue;
    }
    await db.task.create({
      data: {
        clubId,
        createdById: user.id,
        title: t.title,
        objective: t.objective,
        phases: t.phases,
        spaceLengthM: t.space?.[0] ?? null,
        spaceWidthM: t.space?.[1] ?? null,
        playersMin: t.playersMin,
        playersMax: t.playersMax,
        durationMin: t.durationMin,
        family: t.family,
        intensity: "MEDIUM",
        teamSizes: [],
        etapasFormacion: [],
        nivel3Ids: [],
      },
    });
    sembradas++;
  }
  revalidateLibrary();
  return { ok: true, sembradas, yaEstaban };
}
