// LA PANTALLA DE ENTRADA — el míster pidió (03-01-2027): «una vez entra con el
// login, aparece pantalla con el logo y nombre de la app, y debajo el nombre de
// usuario, club y equipo — esta información la da el usuario antes de empezar
// cualquier proyecto — y debajo de estos un botón de entrada. Así entra en el
// índice a la izquierda y siempre empieza con la planificación».
// Server component: solo lecturas y enlaces — nada de estado de cliente.
import Link from "next/link";
import { Shield, UserRound, Users } from "lucide-react";

type EntradaViewProps = {
  userName: string;
  clubName: string | null;
  teamName: string | null;
};

/** Una fila del proyecto: etiqueta pequeña arriba, valor negro de rotulador debajo. */
function FilaProyecto({
  icono: Icono,
  etiqueta,
  valor,
  pendiente,
}: {
  icono: React.ElementType;
  etiqueta: string;
  valor: string | null;
  pendiente?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 px-1 py-3" data-testid="entrada-fila">
      <div className="w-9 h-9 rounded-2xl bg-brand-600/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
        <Icono className="w-4 h-4 text-brand-600" aria-hidden />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wide text-[#6c8070] leading-tight">
          {etiqueta}
        </p>
        <p
          className={`text-base leading-tight truncate ${
            pendiente ? "text-[#8a6206] font-semibold" : "text-peel font-black"
          }`}
        >
          {valor}
        </p>
      </div>
    </div>
  );
}

export function EntradaView({ userName, clubName, teamName }: EntradaViewProps) {
  const listo = Boolean(teamName);
  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-cream overflow-y-auto">
      <div className="w-full max-w-md space-y-6 py-6">
        {/* ============ LA PORTADA — el logo y el nombre de la app ============ */}
        <div
          data-testid="entrada-logo"
          className="rounded-3xl border border-cream-border bg-white/70 px-4 py-8 text-center space-y-3"
        >
          <img
            src="/logo.svg"
            alt="Logotipo de CATEDRA by Método"
            className="mx-auto w-28 h-28 sm:w-36 sm:h-36 drop-shadow-sm"
          />
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-peel leading-none">
            CÁTEDRA
          </h1>
          <p className="text-xs font-bold uppercase tracking-[0.35em] text-brand-600">
            by Método
          </p>
          <p className="text-sm text-[#5d7263]">El ecosistema del cuerpo técnico</p>
        </div>

        {/* ============ EL PROYECTO — usuario, club y equipo ============ */}
        <div
          data-testid="entrada-datos"
          className="rounded-3xl border border-cream-border bg-white p-5 space-y-0 divide-y divide-cream-border"
        >
          <FilaProyecto icono={UserRound} etiqueta="Míster" valor={userName} />
          <FilaProyecto icono={Shield} etiqueta="Club" valor={clubName} pendiente={!clubName} />
          <FilaProyecto icono={Users} etiqueta="Equipo" valor={teamName} pendiente={!teamName} />
        </div>

        {/* ============ LA ENTRADA — al índice, empezando por la Planificación ============ */}
        {listo ? (
          <>
            <Link
              href="/dashboard/calendario"
              data-testid="btn-entrar"
              className="flex w-full h-16 items-center justify-center rounded-2xl bg-brand-600 text-xl font-bold text-white shadow-sm hover:bg-brand min-h-[44px]"
            >
              ENTRAR
            </Link>
            <p className="text-center text-xs text-[#6c8070]">
              El índice espera a la izquierda — se empieza siempre en la Planificación.
            </p>
          </>
        ) : (
          <>
            <Link
              href="/dashboard/configurar"
              data-testid="btn-empezar"
              className="flex w-full h-16 items-center justify-center rounded-2xl bg-brand-600 text-xl font-bold text-white shadow-sm hover:bg-brand min-h-[44px]"
            >
              Empezar el proyecto
            </Link>
            <p className="text-center text-xs text-[#6c8070]">
              Falta el arranque del proyecto — la introducción de datos lo activa en un
              minuto. Lo demás (jugadores, partidos, tareas) se completa después en su
              sección.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
