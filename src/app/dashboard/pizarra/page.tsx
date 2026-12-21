// ============================================================================
// PILAR 3 — PIZARRA TÁCTICA /dashboard/pizarra — PIZARRA METÁLICA ANALÓGICA
// ----------------------------------------------------------------------------
// Petición del míster 22-12-2026 (1ª-3ª vuelta): la página es SOLO el tablero
// físico (marco de aluminio, campo completo, imanes lisos, rotuladores,
// borrador y herramientas de trazo — ver PizarraFisica). FUERA: sesiones en
// directo, texto largo, selector de alineación, volcar once, fases, estilos
// de flechas, formas geométricas y MATERIAL. La pizarra en directo de cada
// partido se sigue abriendo desde su detalle.
//
// Petición del míster 22-12-2026 (4ª vuelta): «poder guardar pizarras para
// utilizarlas en edición otras veces con el nombre del partido, que lo lee
// de la app de partidos». La página consulta SOLO los partidos del equipo
// (los mismos que pinta la app de Partidos) y los pasa al tablero: al
// guardar, el míster elige el partido y la pizarra se archiva con SU nombre;
// al abrir, elige una guardada y la recupera editable.
//
// Petición del míster 22-12-2026 (5ª vuelta): «que se puedan guardar VARIAS
// pizarras por partido» — cada partido llega al tablero con la LISTA de sus
// pizarras guardadas (id + fecha de la última vez que se guardó cada una).
// ====================================================================================
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Presentation } from "lucide-react";
import { AppShell } from "@/components/dashboard/app-shell";
import { PizarraFisica, type PartidoPizarra } from "@/components/dashboard/pizarra-fisica";
import { requireTenantContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PizarraPage() {
  const { db, team, user } = await requireTenantContext();

  // Los partidos de la app de Partidos (este equipo) + su pizarra guardada.
  // El recorte y el orden son los de la app: los PRÓXIMOS primero (son los
  // que el míster prepara), luego el histórico reciente.
  const filas = await db.match.findMany({
    where: { teamId: team.id },
    orderBy: { kickoffAt: "desc" },
    take: 20,
    select: {
      id: true,
      opponent: true,
      isHome: true,
      kickoffAt: true,
      competition: true,
      pizarrasGuardadas: {
        select: { id: true, nombre: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
      },
    },
  });
  const ahora = new Date();
  const ordenados = [
    ...filas.filter((m) => m.kickoffAt >= ahora).sort(
      (a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime(),
    ),
    ...filas.filter((m) => m.kickoffAt < ahora),
  ];

  const partidos: PartidoPizarra[] = ordenados.map((m) => ({
    id: m.id,
    nombre: `${m.isHome ? "vs" : "@"} ${m.opponent}`,
    fecha: format(m.kickoffAt, "EEE d MMM · HH:mm'h'", { locale: es }),
    competencia: m.competition ?? null,
    guardadas: m.pizarrasGuardadas.map((g) => ({
      id: g.id,
      nombre: g.nombre,
      el: format(g.updatedAt, "d MMM · HH:mm", { locale: es }),
      iso: g.updatedAt.toISOString(),
    })),
  }));

  return (
    <AppShell active="pizarra" userName={user.name} role={user.role}>
      <main className="h-full flex flex-col overflow-hidden bg-cream">
        {/* ================= ZONA FIJA (sticky master) ================= */}
        <div className="flex-none border-b border-cream-border bg-white/85 backdrop-blur z-10">
          <header className="mx-auto max-w-5xl px-4 py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-brand-600/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <Presentation className="w-5 h-5 text-brand-600" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-[#6c8070] leading-tight truncate">Pilar 3 · {team.name}</p>
                <h1 className="text-base font-black text-peel leading-tight truncate">Pizarra Táctica</h1>
              </div>
            </div>
            <span
              className="shrink-0 text-[10px] font-bold uppercase tracking-wide rounded-full bg-brand-600/15 text-brand-600 border border-emerald-500/40 px-2.5 py-1"
              title="Guarda la pizarra con el nombre del partido y reábrela para seguir editándola"
            >
              Herramienta activa
            </span>
          </header>
        </div>

        {/* ================= TABLERO FÍSICO ================= */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <div className="mx-auto max-w-5xl px-4 py-4">
            <PizarraFisica partidos={partidos} />
          </div>
        </div>
      </main>
    </AppShell>
  );
}
