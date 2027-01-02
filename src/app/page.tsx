// Raíz "/" — LA PANTALLA DE ENTRADA (Modo Vestuario).
// El míster pidió (03-01-2027): «una vez entra con el login, aparece pantalla con
// el logo y nombre de la app, y debajo el nombre de usuario, club y equipo, y
// debajo un botón de entrada — así entra en el índice a la izquierda y siempre
// empieza con la planificación».
// Sin sesión → login con un toque. Con sesión:
//   • PLATFORM_ADMIN (sin club) → Cátedra global /dashboard/catedra
//   • Club con equipo → EntradaView con sus datos y el botón ENTRAR
//   • Club sin equipo (proyecto por arrancar) → EntradaView con «Empezar el
//     proyecto», que abre la introducción de datos (/dashboard/configurar)
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { db } from "@/lib/db";
import { LoginView } from "@/components/hoy/login-view";
import { EntradaView } from "@/components/hoy/entrada-view";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getSessionUser();
  if (!user?.id) return <LoginView />;
  // El PLATFORM_ADMIN gestiona la Cátedra global: nunca debe ver el login
  // (antes quedaba atrapado aquí por no tener clubId).
  if (user.role === "PLATFORM_ADMIN") redirect("/dashboard/catedra");

  // Sin club aún: la introducción de datos crea el club, la temporada y el
  // equipo. La entrada se muestra en modo «Empezar el proyecto».
  if (!user.clubId) {
    return <EntradaView userName={user.name ?? ""} clubName={null} teamName={null} />;
  }

  // Datos frescos de la BD (el JWT puede traer el nombre de un login anterior).
  const [freshUser, club] = await Promise.all([
    db.user.findUnique({ where: { id: user.id }, select: { name: true, lastTeamId: true } }),
    db.club.findUnique({ where: { id: user.clubId }, select: { name: true } }),
  ]);

  // El equipo activo: lastTeamId del usuario o el primero del club — la misma
  // convención de requireTenantContext (fricción cero al reentrar).
  let team: { name: string } | null = null;
  if (freshUser?.lastTeamId) {
    team = await db.team.findFirst({
      where: { id: freshUser.lastTeamId, clubId: user.clubId },
      select: { name: true },
    });
  }
  team ??= await db.team.findFirst({
    where: { clubId: user.clubId },
    orderBy: { createdAt: "asc" },
    select: { name: true },
  });

  return (
    <EntradaView
      userName={freshUser?.name ?? user.name ?? ""}
      clubName={club?.name ?? null}
      teamName={team?.name ?? null}
    />
  );
}
