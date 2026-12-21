// ============================================================================
// PILAR 3 — PIZARRA TÁCTICA /dashboard/pizarra — PIZARRA METÁLICA ANALÓGICA
// ----------------------------------------------------------------------------
// Petición del míster 22-12-2026: «Limpia y simplifica la página de Pizarra
// Táctica para replicar una pizarra metálica analógica real».
//
// FUERA: la lista «SESIONES CON PIZARRA EN DIRECTO», el texto descriptivo
// largo, el selector «Alineación sincronizada», los botones «Volcar once»,
// las Fases, los estilos/grosores de flechas, las formas geométricas y el
// bloque de MATERIAL. La página es SOLO el tablero físico (marco de aluminio,
// campo completo, imanes lisos, rotuladores, borrador y herramientas de
// trazo — ver PizarraFisica).
// La pizarra en directo de cada partido se sigue abriendo desde su detalle.
// No se consulta ninguna tabla: la pizarra no guarda nada.
// ============================================================================
import { Presentation } from "lucide-react";
import { AppShell } from "@/components/dashboard/app-shell";
import { PizarraFisica } from "@/components/dashboard/pizarra-fisica";
import { requireTenantContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PizarraPage() {
  const { team, user } = await requireTenantContext();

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
              title="Herramienta disponible para cualquier sesión"
            >
              Herramienta activa
            </span>
          </header>
        </div>

        {/* ================= TABLERO FÍSICO ================= */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <div className="mx-auto max-w-5xl px-4 py-4">
            <PizarraFisica />
          </div>
        </div>
      </main>
    </AppShell>
  );
}
