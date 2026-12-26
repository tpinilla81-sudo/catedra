"use client";

// ============================================================================
// APP SHELL — CATEDRA by Método
// ----------------------------------------------------------------------------
// Menú lateral (míster 23-12-2026: «QUITAR DEL MENÚ LATERAL ANÁLISIS. SOLO
// DEJAMOS ANÁLISIS AL LADO DE PARTIDOS» — el Análisis ya NO tiene entrada
// propia: vive DENTRO de Partidos, en la pestaña «Análisis» al lado de
// «Partidos»; las herramientas multi-analíticas se abren desde ahí):
//   1. Plantilla · 2. Planificación · 3. Tareas · 4. Partidos.
//   Y ESTADÍSTICAS, DENTRO DE PARTIDOS — corrección del míster el mismo día
//   («estadistica que la has sacado otra vez afuera, tiene que estar dentro
//   de partidos y tiene que estar en cada partdo en el boton estadistica. al
//   pinchar se tiene que abrir la estadistica justo y exactamente igual al
//   que esta fuera en el indice»): «Estadísticas» NO vuelve al menú — vive
//   DENTRO de Partidos: la pestaña «Estadísticas» de /dashboard/matches y el
//   botón verde de cada tarjeta analizada abren LA MISMA <EstadisticasView>
//   de /dashboard/estadisticas (KPIs + pizarra con heat map + reparto de
//   goles + plantilla, CON TODO IGUAL, no quites nada). La ruta externa
//   /dashboard/estadisticas sigue existiendo por URL, exactamente igual.
//   RENOMBRADO DEL ÍNDICE (míster 23-12-2026: «renombrar en el indice
//   calendario» + «HOY no se tiene qeu llamar, te dije Entreno» + corrección
//   final 27-12-2026 «cambiar entreno por planificacion en el indice
//   izquierdo»): la entrada que decía «Calendario» pasó por «HOY», luego
//   «ENTRENO» y queda en «PLANIFICACIÓN» — la MISMA vista de siempre (el
//   planificador semanal del día a día; HoyView, ruta alias
//   /dashboard/today, chip «(Hoy)», AppShell active="today"): el verdadero
//   calendario de temporada vive DENTRO de Partidos (ventana emergente con
//   el PDF importado) y el nombre «Calendario» del índice se lo pisaba.
//   LA PIZARRA TÁCTICA, DENTRO DE PARTIDOS (míster 23-12-2026: «meter
//   pizarra tactica dentro de partidos, un boton en cada partido junto a
//   analisis/estdistica y que sea igual. quitala del indice»): la entrada
//   «Pizarra Táctica» SALE del menú; la herramienta (LA MISMA <PizarraFisica>
//   de /dashboard/pizarra, idéntica) abre en la pestaña «Pizarra» de
//   /dashboard/matches y desde el botón «Pizarra» de cada tarjeta analizada
//   (?tab=pizarra&g=, con el partido ya elegido). La ruta externa
//   /dashboard/pizarra sigue existiendo por URL, exactamente igual.
//   La Cátedra aparece solo para PLATFORM_ADMIN (contexto de plataforma).
//   (Biblioteca y Tareas UNIFICADAS en la única sección «Tareas» — petición
//   del míster; /dashboard/library redirige a /dashboard/tareas.)
//   ALINEACIÓN FNF (especificación «CÁTEDRA BY MÉTODO (FNF)» §4, 27-12-2026:
//   «La navegación principal debe exponer de forma clara estos módulos») —
//   los 5 módulos del spec viven así, SIN romper el índice de 4 entradas que
//   el míster cerró con el mock (entrada al cualitativo tachada, #23):
//     1. DIRECTO & VIDEO — el CRONO, el vídeo local y el registro de eventos
//        en vivo de la Suite, DENTRO de Partidos (pestañas «Análisis previo»
//        y «Análisis partido», botón de cada tarjeta) y por URL en
//        /dashboard/analisis-cualitativo (pestaña «DIRECTO & VIDEO»).
//     2. DATOS — la telemetría del tablón (mismo modelo de eventos) y los
//        contadores reales de /dashboard/analisis-cuantitativo (por URL).
//     3. PLANTILLA & CAP — ESTA entrada, renombrada al nombre EXACTO del
//        módulo (el índice dice «Plantilla & Cap»; la pestaña «PLANTILLA &
//        CAP» de la Suite comparte la misma ficha de datos).
//     4. MÓDULO A.B.P. — córner/banda/falta a favor y en contra, en la Suite
//        (Partidos → Análisis y /dashboard/analisis-cualitativo).
//     5. PLANIFICACIÓN / BIBLIOTECA DE TAREAS — las DOS entradas del índice:
//        «Planificación» (microciclo semanal enlazado al partido) y «Tareas»
//        (biblioteca, edición a mano en TaskEditor).
//     Y «Partidos» se queda en el índice: es el día de partido completo
//     (cabecera VS + marcador + pizarra + análisis + estadísticas), el que
//     el míster levantó a botón por partido.
//   MODO LIBRE (míster 27-12-2026, Autopilot «máximo 1 archivo»: «En el
//   sidebar… mantén los 4 ítems principales (Plantilla, Planificación,
//   Tareas, Partidos). Añade debajo un separador fino, la etiqueta "MODO
//   LIBRE" en tamaño pequeño y 3 accesos secundarios de menor peso visual:
//   Pizarra táctica (scope="free", sin exigir partido), Análisis (scope=
//   "free", sin exigir partido), Estadística (scope="free", sin exigir
//   partido). No los anides bajo Partidos ni uses la píldora activa
//   principal (solo indicador lateral fino cuando estén activos)»): DEBAJO
//   del índice de 4 van un separador fino, la etiqueta pequeña MODO LIBRE y
//   los 3 accesos con MENOS peso visual (13 px semibold, icono de 16, sin
//   píldora activa — solo una barrita lateral fina de 3 px cuando el acceso
//   está activo) y SIN anidarlos bajo Partidos, en SU nav «Modo libre»
//   aparte de la «Navegación principal» de los 4 de siempre (que queda
//   INTACTA línea a línea). Las tres rutas YA existían por URL y ya son
//   libres (ninguna exige partido): /dashboard/pizarra monta LA MISMA
//   PizarraFisica SIN partido marcado, /dashboard/analisis-cualitativo es
//   la Suite Maestra (el CRONO libre + vídeo local + registro de eventos —
//   el «DIRECTO & VIDEO» del spec FNF) y /dashboard/estadisticas monta LA
//   MISMA EstadisticasView global. Esta vuelta solo las DA A VER en el
//   índice, con los iconos de los botones de partido (Presentation/Radio/
//   BarChart3) para que se reconozcan al instante.
// • Desktop (lg+): sidebar fijo verde corteza + contenido fijo en viewport:
//   SIN scroll de página (cada sección compone su interior).
// • Móvil: barra superior con logo + wordmark y drawer (Sheet) lateral.
// El contenido de cada página se renderiza dentro del shell (children).
// ============================================================================

import { useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  BarChart3,
  Calendar,
  CalendarDays,
  CheckSquare,
  Landmark,
  LogOut,
  Menu,
  Presentation,
  Radio,
  Users,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

export type AppShellKey =
  | "players"
  | "analisis"
  | "cualitativo"
  | "cuantitativo"
  | "calendario"
  | "tareas"
  | "pizarra"
  | "matches"
  | "estadisticas"
  | "today";

type Props = {
  active: AppShellKey;
  userName: string;
  role: string;
  /** Partidos con ingesta pendiente (badge de Partidos) */
  pendingIngest?: number;
  children: React.ReactNode;
};

const ROLE_LABELS: Record<string, string> = {
  COACH_ADMIN: "Míster",
  ANALYST: "Analista",
  PLATFORM_ADMIN: "Plataforma",
};

const NAV_ITEMS: Array<{
  key: AppShellKey;
  href: string;
  label: string;
  icon: typeof Users;
}> = [
  { key: "players", href: "/dashboard/players", label: "Plantilla & Cap", icon: Users },
  // «Planificación» — el planificador semanal (míster: «renombrar en el
  // indice calendario», «HOY no se tiene qeu llamar, te dije Entreno» y
  // corrección final 27-12-2026 «cambiar entreno por planificacion en el
  // indice izquierdo»); la clave es "today", la que la vista ya usa, así
  // que el subrayado del índice la ilumina al entrar.
  { key: "today", href: "/dashboard/calendario", label: "Planificación", icon: Calendar },
  { key: "tareas", href: "/dashboard/tareas", label: "Tareas", icon: CheckSquare },
  { key: "matches", href: "/dashboard/matches", label: "Partidos", icon: CalendarDays },
  // SIN «Análisis», SIN «Estadísticas» y SIN «Pizarra Táctica»: las tres
  // viven DENTRO de Partidos (pestañas «Partidos | Análisis | Estadísticas
  // | Pizarra» + botones de cada tarjeta). /dashboard/pizarra sigue viva
  // por URL con la MISMA herramienta.
];

// MODO LIBRE (míster 27-12-2026) — accesos secundarios DEBAJO del índice
// principal, con menos peso visual y SIN píldora activa. scope="free": las
// tres rutas ya son libres (sin exigir partido). Sus claves son las que las
// páginas ya pasan a AppShell (active), así que el indicador lateral fino
// se enciende solo cuando el acceso está activo.
const FREE_TOOLS: Array<{
  key: AppShellKey;
  href: string;
  name: string;
  icon: typeof Users;
}> = [
  { key: "pizarra", href: "/dashboard/pizarra", name: "Pizarra táctica", icon: Presentation },
  { key: "cualitativo", href: "/dashboard/analisis-cualitativo", name: "Análisis", icon: Radio },
  { key: "estadisticas", href: "/dashboard/estadisticas", name: "Estadística", icon: BarChart3 },
];

function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-3 shrink-0" aria-label="Inicio CATEDRA by Método">
      <img src="/logo.svg" alt="" className={compact ? "w-9 h-9" : "w-12 h-12"} />
      <span className="leading-none">
        <span className={`block font-black tracking-tight ${compact ? "text-lg" : "text-2xl"}`}>
          CÁTEDRA
        </span>
        <span className="block text-[10px] font-bold uppercase tracking-[0.28em] mt-1">
          by Método
        </span>
      </span>
    </Link>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

function NavList({ active, pendingIngest, onNavigate }: {
  active: AppShellKey;
  pendingIngest?: number;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Navegación principal" className="flex flex-col gap-1.5 px-3">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = item.key === active;
        return (
          <Link
            key={item.key}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={`relative flex items-center gap-3 min-h-[52px] px-4 rounded-2xl font-bold text-[15px] transition-colors ${
              isActive
                ? "bg-[#1f7a3d] text-[#f5f2e4] shadow-sm"
                : "text-[#c9d6c4] hover:bg-white/5 hover:text-[#f5f2e4]"
            }`}
          >
            {isActive && (
              <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-7 rounded-full bg-[#a8d878]" aria-hidden />
            )}
            <Icon className="w-5 h-5 shrink-0" aria-hidden />
            {item.label}
            {item.key === "matches" && (pendingIngest ?? 0) > 0 && (
              <span
                className="ml-auto flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-[#a8d878] text-[10px] font-black text-[#123a20]"
                title={`${pendingIngest} ingesta${pendingIngest! > 1 ? "s" : ""} pendiente${pendingIngest! > 1 ? "s" : ""}`}
              >
                {pendingIngest}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarBody({ active, userName, role, pendingIngest, onNavigate }: {
  active: AppShellKey;
  userName: string;
  role: string;
  pendingIngest?: number;
  onNavigate?: () => void;
}) {
  return (
    <div className="h-full flex flex-col bg-[#123a20]">
      <div className="px-6 pt-7 pb-6 text-[#f5f2e4]">
        <Wordmark />
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        <NavList active={active} pendingIngest={pendingIngest} onNavigate={onNavigate} />

        {/* MODO LIBRE (míster 27-12-2026) — separador fino + etiqueta pequeña
            + 3 accesos secundarios, debajo de los 4 ítems principales y sin
            anidarlos bajo Partidos. Peso visual menor y, cuando uno está
            activo, SOLO el indicador lateral fino (nada de píldora). */}
        <div className="px-3 mt-3">
          <div className="h-px bg-white/10" aria-hidden />
          <p className="px-4 pt-3 pb-1.5 text-[10px] font-black uppercase tracking-[0.28em] text-[#9db29a]">
            MODO LIBRE
          </p>
          <nav aria-label="Modo libre" className="flex flex-col gap-0.5">
            {FREE_TOOLS.map((item) => {
              const Icon = item.icon;
              const isActive = item.key === active;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  title={`${item.name} — libre, sin partido`}
                  className={`relative flex items-center gap-2.5 min-h-[40px] px-4 rounded-xl text-[13px] font-semibold transition-colors ${
                    isActive
                      ? "text-[#f5f2e4]"
                      : "text-[#a7b8a3] hover:bg-white/5 hover:text-[#f5f2e4]"
                  }`}
                >
                  {isActive && (
                    <span
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-full bg-[#a8d878]"
                      aria-hidden
                    />
                  )}
                  <Icon className="w-4 h-4 shrink-0" aria-hidden />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        {role === "PLATFORM_ADMIN" && (
          <div className="px-3 mt-4">
            <Link
              href="/dashboard/catedra"
              onClick={onNavigate}
              className="flex items-center gap-3 min-h-[52px] px-4 rounded-2xl font-bold text-[15px] text-[#c9d6c4] hover:bg-white/5 hover:text-[#f5f2e4] transition-colors"
            >
              <Landmark className="w-5 h-5 shrink-0" aria-hidden />
              La Cátedra
              <span className="ml-auto text-[10px] font-black tracking-wider rounded-full px-2 py-0.5 bg-white/5 text-[#9db29a]">
                GLOBAL
              </span>
            </Link>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-white/10">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-[#a8d878] text-[#123a20] font-black flex items-center justify-center shrink-0">
            {initials(userName)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-[#f5f2e4] truncate leading-tight">
              {userName}
            </span>
            <span className="block text-xs font-semibold text-[#a8d878] mt-0.5">
              {ROLE_LABELS[role] ?? role}
            </span>
          </span>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/" })}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="h-11 w-11 rounded-2xl text-[#c9d6c4] hover:bg-white/5 hover:text-[#f5f2e4] flex items-center justify-center transition-colors"
          >
            <LogOut className="w-5 h-5" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ active, userName, role, pendingIngest, children }: Props) {
  const [open, setOpen] = useState(false);

  return (
    // Shell FIJO en viewport: la página nunca hace scroll — el scroll interno
    // lo decide cada sección dentro de su panel (cabecera y menú siempre visibles).
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-cream lg:block">
      {/* ---------- Sidebar fijo (desktop) ---------- */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-[272px] z-40">
        <SidebarBody
          active={active}
          userName={userName}
          role={role}
          pendingIngest={pendingIngest}
        />
      </aside>

      {/* ---------- Barra superior con drawer (móvil) ---------- */}
      <div className="lg:hidden flex-none z-40 border-b border-cream-border bg-white/90 backdrop-blur">
        <div className="flex items-center justify-between gap-3 px-4 h-16 text-peel">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Abrir menú"
            className="h-11 w-11 -ml-2 rounded-2xl flex items-center justify-center hover:bg-cream-dark transition-colors"
          >
            <Menu className="w-6 h-6" aria-hidden />
          </button>
          <div className="text-peel">
            <Wordmark compact />
          </div>
          <span className="w-9" aria-hidden />
        </div>
      </div>

      {/* ---------- Contenido (panel interno con scroll propio) ---------- */}
      <div className="flex-1 overflow-y-auto overscroll-contain lg:h-[100dvh] lg:flex-none lg:pl-[272px]">
        {children}
      </div>

      {/* ---------- Drawer móvil ---------- */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          className="p-0 w-[290px] border-none bg-[#123a20] [&>button]:text-[#f5f2e4]"
        >
          <SheetTitle className="sr-only">Menú de navegación</SheetTitle>
          <SidebarBody
            active={active}
            userName={userName}
            role={role}
            pendingIngest={pendingIngest}
            onNavigate={() => setOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
