// Raíz "/" — LA PUERTA DEL VESTUARIO: el login, siempre primero (Modo Vestuario).
// El míster precisó (03-01-2027): «veo la página inicio pero no el login desde el
// principio» — su sesión vive 30 días, así que la raíz le llevaba directo a la
// pantalla de entrada y el login no se veía jamás. Ahora abrir la app ES pasar
// por la puerta: la raíz muestra SIEMPRE el login. Solo tras firmar se asoma la
// pantalla de entrada (logo + míster/club/equipo + ENTRAR): LoginView navega a
// /?entrada=1 y ese parámetro es la llave — sin sesión o sin llave, puerta.
// Tras firmar:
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

type HomeProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function Home({ searchParams }: HomeProps) {
  const sp = await searchParams;
  const conLlave = sp.entrada === "1";
  const user = await getSessionUser();

  // EL LOGIN, SIEMPRE PRIMERO: abrir la app es entrar por el vestuario. La
  // pantalla de entrada solo se asoma tras firmar (/?entrada=1, lo navega
  // LoginView) — el índice y su Planificación quedan al otro lado de ENTRAR.
  if (!user?.id || !conLlave) return <LoginView />;

  // El PLATFORM_ADMIN gestiona la Cátedra global: tras firmar, directa a la
  // Cátedra (nunca queda atrapado aquí por no tener clubId).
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
