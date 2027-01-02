"use server";

// CICLO 16 · LA INTRODUCCIÓN DE DATOS DEL PROYECTO — el míster pidió (03-01-2027):
// «al comienzo del proyecto tiene que haber una pantalla de introducción de datos,
// todos los datos necesarios para que funcione la app — unos serán necesarios para
// el arranque y otros se podrán completar cuando se introduzcan a las diferentes
// secciones». Lo necesario PARA EL ARRANQUE, detectado del esquema (lo que la BD
// exige y nada más): el nombre del MÍSTER (User.name), el CLUB con su slug único
// (Club.name), la TEMPORADA con sus fechas (Season.name + startDate + endDate son
// NOT NULL) y el EQUIPO (Team.name, categoría opcional). Todo lo demás — jugadores
// (Plantilla & Cap), partidos y calendario (Partidos), tareas (Taller), scouting
// del rival (análisis) — se completa DESPUÉS en su sección, como pide el míster.
// Sin equipo el club no puede abrir ni una pantalla (requireTenantContext redirige
// a la raíz): por eso el arranque lo puede hacer cualquier rol del club.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/session";
import { db } from "@/lib/db";

const MAX_TEAM_NAME = 60;
const MAX_CATEGORIA = 60;
const MAX_NOMBRE = 60;
const MAX_TEMPORADA = 20;

/** La temporada por defecto en lenguaje de fútbol: julio arranca la siguiente
 *  («2026/27»); antes de julio sigue vigente la que empezó el año pasado.
 *  (async: en un fichero «use server» TODAS las exportaciones lo son.) */
export async function temporadaPorDefecto(hoy?: Date): Promise<string> {
  const d = hoy ?? new Date();
  const y = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}/${String((y + 1) % 100).padStart(2, "0")}`;
}

/** Fecha ISO yyyy-mm-dd en hora de España (el input type=date la pide así). */
function isoHoyMadrid(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
}

/** Las fechas por defecto de la temporada: hoy de inicio y el 30 de junio del
 *  año en que acaba (la «27» de «2026/27») de cierre — editables en el formulario. */
export async function fechasPorDefecto(
  temporadaInput?: string,
  hoy?: string,
): Promise<[string, string]> {
  const temporada = temporadaInput?.trim() || (await temporadaPorDefecto());
  const hoyISO = hoy ?? isoHoyMadrid();
  const parteFinal = temporada.split("/")[1] ?? "27";
  const prefijo = temporada.split("/")[0]?.slice(0, 2) ?? "20";
  const anhoFin = `${prefijo}${parteFinal.padStart(2, "0")}`;
  return [hoyISO, `${anhoFin}-06-30`];
}

/** El slug del club en limpio: «CF Método» → «cf-metodo» (sin acentos, minúsculas). */
export async function slugDeClub(nombre: string): Promise<string> {
  const base = nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return base || "club";
}

/** El primer slug libre: «cf-metodo», «cf-metodo-2», «cf-metodo-3»… */
async function slugLibre(base: string): Promise<string> {
  if (!(await db.club.findUnique({ where: { slug: base } }))) return base;
  for (let i = 2; i < 60; i++) {
    const candidato = `${base}-${i}`;
    if (!(await db.club.findUnique({ where: { slug: candidato } }))) return candidato;
  }
  return `${base}-${Date.now()}`;
}

function redirigirConError(mensaje: string): never {
  redirect(`/dashboard/configurar?error=${encodeURIComponent(mensaje)}`);
}

/** La acción del arranque: crea (si falta) club → temporada → equipo, nombra al
 *  míster y deja el equipo activo en lastTeamId. Todo en UNA transacción. */
export async function configurarProyecto(formData: FormData): Promise<void> {
  const sessionUser = await getSessionUser();
  if (!sessionUser?.id) redirect("/");
  if (sessionUser.role === "PLATFORM_ADMIN") redirect("/dashboard/catedra");
  const user = await db.user.findUnique({ where: { id: sessionUser.id } });
  if (!user) redirect("/");

  // Si el proyecto ya arrancó, aquí no hay nada que configurar.
  if (user.clubId) {
    const ya = await db.team.findFirst({ where: { clubId: user.clubId }, select: { id: true } });
    if (ya) redirect("/");
  }

  const mister = String(formData.get("mister") ?? "").trim().slice(0, MAX_NOMBRE);
  const clubNombre = String(formData.get("club") ?? "").trim().slice(0, MAX_NOMBRE);
  const temporada = String(formData.get("temporada") ?? "").trim().slice(0, MAX_TEMPORADA);
  const inicio = String(formData.get("inicio") ?? "").trim();
  const fin = String(formData.get("fin") ?? "").trim();
  const equipo = String(formData.get("equipo") ?? "").trim().slice(0, MAX_TEAM_NAME);
  const categoria = String(formData.get("categoria") ?? "").trim().slice(0, MAX_CATEGORIA) || null;

  // ---- Validaciones honestas (el mensaje dice QUÉ falta, sin ruido) ----
  if (mister.length < 2) {
    redirigirConError("El nombre del míster necesita al menos 2 caracteres.");
  }
  const necesitaClub = !user.clubId;
  if (necesitaClub && clubNombre.length < 2) {
    redirigirConError("El nombre del club necesita al menos 2 caracteres.");
  }
  if (equipo.length < 2) {
    redirigirConError("El nombre del equipo necesita al menos 2 caracteres.");
  }
  const dInicio = new Date(`${inicio}T00:00:00.000Z`);
  const dFin = new Date(`${fin}T00:00:00.000Z`);
  if (Number.isNaN(dInicio.getTime()) || Number.isNaN(dFin.getTime())) {
    redirigirConError("Las fechas de la temporada no son válidas.");
  } else if (dFin.getTime() <= dInicio.getTime()) {
    redirigirConError("El final de la temporada tiene que ser después del inicio.");
  }

  const nombreTemporada = temporada || (await temporadaPorDefecto());
  const slug = necesitaClub ? await slugLibre(await slugDeClub(clubNombre)) : null;

  let errorFinal: string | null = null;
  try {
    await db.$transaction(async (tx) => {
      let clubId = user.clubId;
      if (!clubId) {
        const club = await tx.club.create({ data: { name: clubNombre, slug: slug as string } });
        clubId = club.id;
      }
      // La temporada por su nombre dentro del club (única por club+nombre): si el
      // míster escribe una que ya existe, se usa — nada de duplicar.
      let season = await tx.season.findUnique({
        where: { clubId_name: { clubId: clubId as string, name: nombreTemporada } },
      });
      if (!season) {
        season = await tx.season.create({
          data: { clubId: clubId as string, name: nombreTemporada, startDate: dInicio, endDate: dFin },
        });
      }
      const team = await tx.team.create({
        data: {
          clubId: clubId as string,
          seasonId: season.id,
          name: equipo,
          category: categoria,
        },
        select: { id: true },
      });
      await tx.user.update({
        where: { id: user.id },
        data: {
          name: mister,
          lastTeamId: team.id,
          ...(necesitaClub ? { clubId: clubId as string } : {}),
        },
      });
    });
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P2002") {
      errorFinal = `Ya existe un equipo llamado «${equipo}» en esa temporada.`;
    } else {
      throw e;
    }
  }
  if (errorFinal) redirigirConError(errorFinal);

  revalidatePath("/", "layout");
  if (necesitaClub) {
    // El JWT lleva el clubId del login: al crear el club el usuario reentra y la
    // sesión fresca lo trae. La pantalla de entrada le espera con ENTRAR.
    redirect("/api/auth/signout?callbackUrl=%2F");
  }
  // Con el club ya en la sesión: directo a la Planificación, donde siempre se empieza.
  redirect("/dashboard/calendario");
}
