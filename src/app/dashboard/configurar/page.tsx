// CICLO 16 · /dashboard/configurar — LA PANTALLA DE INTRODUCCIÓN DE DATOS.
// El míster pidió (03-01-2027): «al comienzo del proyecto tiene que haber una
// pantalla de introducción de datos, todos los datos necesarios para que funcione
// la app — unos serán necesarios para el arranque y otros se podrán completar
// cuando se introduzcan a las diferentes secciones». Aquí se piden SOLO los del
// arranque (los que la BD exige): míster, club (si aún no existe), temporada con
// sus fechas y equipo. Server component con form de server action — sin estado
// de cliente; los errores vuelven por searchParams y se enseñan arriba del todo.
import { redirect } from "next/navigation";
import { Info } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { getSessionUser } from "@/lib/session";
import { db } from "@/lib/db";
import { configurarProyecto, temporadaPorDefecto, fechasPorDefecto } from "./actions";

export const dynamic = "force-dynamic";

interface ConfigurarPageProps {
  searchParams?: Promise<{ error?: string }>;
}

export default async function ConfigurarPage({ searchParams }: ConfigurarPageProps) {
  const sessionUser = await getSessionUser();
  if (!sessionUser?.id) redirect("/");
  if (sessionUser.role === "PLATFORM_ADMIN") redirect("/dashboard/catedra");
  const user = await db.user.findUnique({ where: { id: sessionUser.id } });
  if (!user) redirect("/");

  // El club y su estado: si ya hay equipo, el proyecto arrancó — a la entrada.
  const club = user.clubId
    ? await db.club.findUnique({ where: { id: user.clubId }, select: { id: true, name: true } })
    : null;
  if (club) {
    const team = await db.team.findFirst({ where: { clubId: club.id }, select: { id: true } });
    if (team) redirect("/");
  }

  const params = (await searchParams) ?? {};
  const temporada = await temporadaPorDefecto();
  const [inicio, fin] = await fechasPorDefecto(temporada);

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-cream overflow-y-auto">
      <div className="w-full max-w-md space-y-6 py-6">
        {/* La cabecera compacta de la casa */}
        <div className="text-center space-y-2" data-testid="configurar-root">
          <img
            src="/logo.svg"
            alt="Logotipo de CATEDRA by Método"
            className="mx-auto w-16 h-16 drop-shadow-sm"
          />
          <h1 className="text-2xl font-black tracking-tight text-peel leading-tight">
            La introducción de datos
          </h1>
          <p className="text-sm text-[#5d7263]">
            Lo que la app necesita para arrancar — una sola vez, antes de empezar el
            proyecto.
          </p>
        </div>

        <form
          action={configurarProyecto}
          className="space-y-5 rounded-3xl border border-cream-border bg-white p-6"
        >
          {params.error ? (
            <p
              data-testid="configurar-error"
              className="rounded-2xl border border-rose-400/40 bg-[#c62f32]/10 px-4 py-3 text-sm font-semibold text-[#b4232a]"
            >
              {params.error}
            </p>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="mister" className="text-[#3d5844] flex items-center gap-2">
              Nombre del míster
            </Label>
            <Input
              id="mister"
              name="mister"
              defaultValue={user.name}
              maxLength={60}
              className="h-14 rounded-2xl bg-cream border-cream-border-strong"
              required
            />
          </div>

          {club ? (
            // El club ya existe (lo trae el usuario de su alta): se enseña fijo.
            <div className="space-y-1 rounded-2xl bg-cream border border-cream-border px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#6c8070]">
                Club
              </p>
              <p className="text-base font-black text-peel">{club.name}</p>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="club" className="text-[#3d5844] flex items-center gap-2">
                Nombre del club
              </Label>
              <Input
                id="club"
                name="club"
                placeholder="CF Método"
                maxLength={60}
                className="h-14 rounded-2xl bg-cream border-cream-border-strong"
                required
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-2 sm:col-span-1">
              <Label htmlFor="temporada" className="text-[#3d5844]">
                Temporada
              </Label>
              <Input
                id="temporada"
                name="temporada"
                defaultValue={temporada}
                maxLength={20}
                className="h-14 rounded-2xl bg-cream border-cream-border-strong"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="inicio" className="text-[#3d5844]">
                Inicio
              </Label>
              <Input
                id="inicio"
                name="inicio"
                type="date"
                defaultValue={inicio}
                className="h-14 rounded-2xl bg-cream border-cream-border-strong"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fin" className="text-[#3d5844]">
                Fin
              </Label>
              <Input
                id="fin"
                name="fin"
                type="date"
                defaultValue={fin}
                className="h-14 rounded-2xl bg-cream border-cream-border-strong"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="equipo" className="text-[#3d5844] flex items-center gap-2">
              Nombre del equipo
            </Label>
            <Input
              id="equipo"
              name="equipo"
              placeholder="Juvenil A"
              maxLength={60}
              className="h-14 rounded-2xl bg-cream border-cream-border-strong"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="categoria" className="text-[#3d5844]">
              Categoría (opcional)
            </Label>
            <Input
              id="categoria"
              name="categoria"
              placeholder="Juvenil · Liga nacional"
              maxLength={60}
              className="h-14 rounded-2xl bg-cream border-cream-border-strong"
            />
          </div>

          <Button
            type="submit"
            data-testid="btn-configurar-guardar"
            className="w-full h-16 text-xl font-bold rounded-2xl bg-brand-600 hover:bg-brand text-white min-h-[44px]"
          >
            Empezar el proyecto
          </Button>
        </form>

        {/* Lo que NO se pide aquí: se completa después, en su sección. */}
        <div
          className="rounded-2xl border border-cream-border bg-white/80 p-4 text-sm text-[#5d7263] space-y-2"
          data-testid="configurar-despues"
        >
          <p className="font-semibold text-[#5d7263] flex items-center gap-1.5">
            <Info className="w-4 h-4 text-brand-600" aria-hidden />
            Lo demás se completa después, en su sección
          </p>
          <p>
            Los <b>jugadores</b>, en Plantilla &amp; Cap · los <b>partidos</b> y el{" "}
            <b>calendario</b>, en Partidos · las <b>tareas</b>, en el Taller · el{" "}
            <b>scouting del rival</b>, en el análisis de cada partido · la{" "}
            <b>planificación semanal</b>, la propone el motor en la Planificación.
          </p>
        </div>
      </div>
    </main>
  );
}
