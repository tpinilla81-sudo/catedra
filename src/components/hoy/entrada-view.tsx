// LA PANTALLA DE ENTRADA — el míster pidió (03-01-2027): «una vez entra con el
// login, aparece pantalla con el logo y nombre de la app, y debajo el nombre de
// usuario, club y equipo — esta información la da el usuario antes de empezar
// cualquier proyecto — y debajo de estos un botón de entrada. Así entra en el
// índice a la izquierda y siempre empieza con la planificación».
// Diseño (03-01-2027, «más profesional y elegante sin perder la esencia 3D»):
// la misma escena de vestuario que la puerta del login — verde corteza, luz de
// pulpa, el limón encendido, cristal hundido — y la FICHA 3D de la casa
// (.btn-ficha en globals.css) en el botón de entrada. Server component: solo
// lecturas y enlaces — nada de estado de cliente.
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
    <div className="flex items-center gap-3 px-1 py-3.5" data-testid="entrada-fila">
      <div className="w-10 h-10 rounded-2xl bg-lime-soft border border-[#1f7a3d]/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] flex items-center justify-center shrink-0">
        <Icono className="w-[18px] h-[18px] text-brand-600" aria-hidden />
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
    <main className="relative min-h-screen bg-peel text-cream">
      {/* ===== LA ESCENA — la misma del login: túnel verde con el campo detrás ===== */}
      <div aria-hidden className="pointer-events-none fixed inset-0">
        <div className="absolute -top-44 left-1/2 h-[460px] w-[760px] max-w-[160vw] -translate-x-1/2 rounded-full bg-[#a8d878]/[0.16] blur-[130px]" />
        <div className="absolute -bottom-44 -left-32 h-[440px] w-[440px] rounded-full bg-[#1f7a3d]/[0.28] blur-[120px]" />
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid slice"
        >
          <line x1="0" y1="50" x2="100" y2="50" stroke="#a8d878" strokeOpacity="0.08" strokeWidth="0.15" />
          <circle cx="50" cy="50" r="13" fill="none" stroke="#a8d878" strokeOpacity="0.08" strokeWidth="0.15" />
          <circle cx="50" cy="50" r="0.8" fill="#a8d878" fillOpacity="0.1" />
          <line x1="50" y1="0" x2="50" y2="100" stroke="#a8d878" strokeOpacity="0.04" strokeWidth="0.15" />
        </svg>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_42%,rgba(8,24,14,0.6)_100%)]" />
      </div>

      <div className="relative mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-12">
        <div className="space-y-6">
          {/* ============ LA PORTADA — el limón encendido y el nombre ============ */}
          <div
            data-testid="entrada-logo"
            className="rounded-[28px] border border-white/15 bg-white/[0.06] px-4 py-8 text-center space-y-3 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_30px_60px_-28px_rgba(0,0,0,0.65)]"
          >
            <img
              src="/logo.svg"
              alt="Logotipo de CATEDRA by Método"
              className="mx-auto w-28 h-28 sm:w-36 sm:h-36 drop-shadow-[0_22px_40px_rgba(168,216,120,0.28)]"
            />
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-cream leading-none">
              CÁTEDRA
            </h1>
            <p className="text-xs font-bold uppercase tracking-[0.35em] text-[#a8d878]">
              by Método
            </p>
            <p className="text-sm text-[#c9d6c4]">El ecosistema del cuerpo técnico</p>
          </div>

          {/* ============ EL PROYECTO — usuario, club y equipo ============ */}
          <div
            data-testid="entrada-datos"
            className="rounded-[28px] border border-white/25 bg-white p-5 space-y-0 divide-y divide-cream-border shadow-[0_30px_60px_-28px_rgba(0,0,0,0.55)]"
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
                className="btn-ficha flex w-full h-16 items-center justify-center rounded-2xl bg-lime-brand text-xl font-black text-[#123a20] hover:bg-[#bde38d] hover:-translate-y-0.5 min-h-[44px]"
              >
                ENTRAR
              </Link>
              <p className="text-center text-xs text-[#c9d6c4]">
                El índice espera a la izquierda — se empieza siempre en la Planificación.
              </p>
            </>
          ) : (
            <>
              <Link
                href="/dashboard/configurar"
                data-testid="btn-empezar"
                className="btn-ficha flex w-full h-16 items-center justify-center rounded-2xl bg-lime-brand text-xl font-black text-[#123a20] hover:bg-[#bde38d] hover:-translate-y-0.5 min-h-[44px]"
              >
                Empezar el proyecto
              </Link>
              <p className="text-center text-xs text-[#c9d6c4]">
                Falta el arranque del proyecto — la introducción de datos lo activa en un
                minuto. Lo demás (jugadores, partidos, tareas) se completa después en su
                sección.
              </p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
