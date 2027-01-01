"use client";

// ============================================================================
// PILAR 3 — ESTADÍSTICAS DEL PARTIDO (pestaña del análisis multi-herramienta)
// ----------------------------------------------------------------------------
// El míster pidió (23-12-2026): «LA HERRAMIENTA ANÁLISIS QUE QUEDA DENTRO DE
// PARTIDOS, EN OSCURO, ES UNA HERRAMIENTA MULTI ANALÍTICA DE PARTIDOS,
// EVENTOS, COMO ESTA» (mock: pestañas DIRECTO & VIDEO / ESTADÍSTICAS /
// PLANTILLA & CAP / MÓDULO A.B.P.). Esta pestaña concentra lo que YA se
// registró, sin inventar nada: telemetría REAL del partido (hechos 1-toque,
// estados de la ficha rápida) + la libreta en directo de la Suite (por
// sección). Vestuario nocturno #0a1a10/#0f2317/#1c3a26. NADA de crema.
// ============================================================================

import { useEffect, useMemo, useState } from "react";
import { BarChart3, Maximize2, X } from "lucide-react";
import {
  actionMeta,
  type TelemetryEventDTO,
} from "@/lib/pilar3";
import {
  CLINICAL_FLAG_META,
  FATIGUE_FLAG_META,
  TACTICAL_FLAG_META,
} from "@/lib/taxonomy";
import {
  loadSuiteLiveRows,
  onSuiteLiveRowsChanged,
  type SuiteLiveRow,
  type SuiteSectionId,
} from "@/lib/suite-live";

const SECCIONES: { id: SuiteSectionId; label: string; emoji: string }[] = [
  { id: "OFENSIVA", label: "Ofensiva", emoji: "" },
  { id: "DEFENSIVA", label: "Defensiva", emoji: "" },
  { id: "ABP", label: "A.B.P.", emoji: "" },
  { id: "TRANSICIONES", label: "Transiciones", emoji: "" },
];

const STATE_METAS = {
  FATIGUE: FATIGUE_FLAG_META,
  CLINICAL: CLINICAL_FLAG_META,
  TACTICAL: TACTICAL_FLAG_META,
} as const;

/// Franjas del partido por el minuto AUTORITATIVO del reloj
const FRANJAS: { id: string; label: string; desde: number; hasta: number }[] = [
  { id: "0-15", label: "0-15'", desde: 0, hasta: 15 },
  { id: "16-30", label: "16-30'", desde: 16, hasta: 30 },
  { id: "31-45", label: "31-45'", desde: 31, hasta: 45 },
  { id: "46", label: "45+'", desde: 46, hasta: 999 },
];

type AnalisisEstadisticasProps = {
  matchId: string;
  events: TelemetryEventDTO[];
  elapsedSeconds: number;
};

export function AnalisisEstadisticas({
  matchId,
  events,
  elapsedSeconds,
}: AnalisisEstadisticasProps) {
  // ---- libreta en directo del partido (misma fuente que el panel Suite) ----
  const [rows, setRows] = useState<SuiteLiveRow[]>([]);
  useEffect(() => {
    setRows(loadSuiteLiveRows(matchId));
    let timer: ReturnType<typeof setTimeout> | null = null;
    const off = onSuiteLiveRowsChanged(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setRows(loadSuiteLiveRows(matchId)), 80);
    });
    return () => {
      off();
      if (timer) clearTimeout(timer);
    };
  }, [matchId]);

  // ---- recuento por tipo de hecho (ACTION de telemetría, valores REALES) ----
  const porTipo = useMemo(() => {
    const counts = new Map<string, { label: string; emoji: string; n: number }>();
    for (const e of events) {
      if (e.type !== "ACTION") continue;
      const meta = actionMeta(e.value);
      const key = e.value;
      const prev = counts.get(key);
      counts.set(key, {
        label: meta?.label ?? e.value,
        emoji: meta?.emoji ?? "",
        n: (prev?.n ?? 0) + 1,
      });
    }
    return [...counts.entries()]
      .map(([value, v]) => ({ value, ...v }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 8);
  }, [events]);

  // ---- recuento por estado de jugador (ficha rápida 1-toque) ----
  const porEstado = useMemo(() => {
    const counts = new Map<string, { label: string; emoji: string; n: number }>();
    for (const e of events) {
      if (e.type === "ACTION") continue;
      const meta = STATE_METAS[e.type as keyof typeof STATE_METAS];
      if (!meta) continue;
      const m = meta[e.value];
      if (!m) continue;
      const prev = counts.get(e.value);
      counts.set(e.value, { label: m.label, emoji: m.emoji, n: (prev?.n ?? 0) + 1 });
    }
    return [...counts.entries()]
      .map(([value, v]) => ({ value, ...v }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 6);
  }, [events]);

  // ---- recuento por sección (libreta de la Suite: Ofensiva/Defensiva/…) ----
  const porSeccion = useMemo(() => {
    const counts = new Map<SuiteSectionId, number>();
    for (const r of rows) {
      counts.set(r.section, (counts.get(r.section) ?? 0) + 1);
    }
    return SECCIONES.map((s) => ({ ...s, n: counts.get(s.id) ?? 0 }));
  }, [rows]);

  const ultimaFila = rows[0] ?? null;

  // ---- franjas del partido (minuto del evento, autoritativo) ----
  const porFranja = useMemo(() => {
    return FRANJAS.map((f) => ({
      ...f,
      n: events.filter((e) => e.minute >= f.desde && e.minute <= f.hasta).length,
    }));
  }, [events]);

  const maxTipo = Math.max(1, ...porTipo.map((t) => t.n));
  const maxFranja = Math.max(1, ...porFranja.map((f) => f.n));

  // ── EL ORDEN DE LOS GRÁFICOS (A6 del vídeo, 24:01): «los gráficos salen
  // de las anotaciones (estadística) y se pueden ordenar».
  const [ordenTipo, setOrdenTipo] = useState<"n" | "az">("n");
  const tiposOrdenados = useMemo(() => {
    const lista = [...porTipo];
    if (ordenTipo === "az") {
      lista.sort((a, b) => a.label.localeCompare(b.label, "es"));
    }
    return lista; // "n" ya sale descendente del memo
  }, [porTipo, ordenTipo]);

  // ── EXPORTAR A UNA PANTALLA INDEPENDIENTE (A6, 02:24): «si lo podemos
  // exportar a una página o a una pantalla independiente» — la MISMA
  // estadística, a PÁGINA COMPLETA dentro de la app (overlay fijo), con la
  // ventana abierta arriba y un toque para volver.
  const [exportada, setExportada] = useState(false);

  const cuerpo = (
    <>
      {/* ---- por sección de la Suite (libreta en directo) ---- */}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {porSeccion.map((s) => (
          <div
            key={s.id}
            className="rounded-xl border border-[#1c3a26] bg-[#0f2317] p-3 text-center"
            data-testid={`analisis-est-seccion-${s.id}`}
          >
            <p className="text-[10px] font-black uppercase tracking-wider text-[#8aa28d]">
              <span aria-hidden>{s.emoji}</span> {s.label}
            </p>
            <p className="mt-1 font-mono text-2xl font-black text-cream">{s.n}</p>
            <p className="text-[9px] text-[#6d8070]">eventos de libreta</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* ---- por tipo de hecho (telemetría ACTION) ---- */}
        <div className="rounded-xl border border-[#1c3a26] bg-[#0f2317] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[10px] font-black uppercase tracking-wider text-[#8aa28d]">
              Hechos de juego
            </p>
            <button
              type="button"
              onClick={() => setOrdenTipo((o) => (o === "n" ? "az" : "n"))}
              className="rounded-lg border border-[#2a4a34] bg-[#0a1a10] px-2 py-1 text-[10px] font-black text-[#a9bca9] transition hover:border-brand-400/50 hover:text-cream"
              aria-label={ordenTipo === "n" ? "Ordenar alfabéticamente" : "Ordenar por número de registros"}
              data-testid="analisis-est-orden"
            >
              {ordenTipo === "n" ? "Orden: más registrados" : "Orden: A→Z"}
            </button>
          </div>
          {tiposOrdenados.length === 0 ? (
            <p
              className="rounded-lg border border-[#1c3a26] bg-[#0a1a10]/60 px-3 py-3 text-center text-[11px] italic text-[#6d8070]"
              data-testid="analisis-est-tipo-vacio"
            >
              Aún no hay hechos registrados con el CRONO en marcha.
            </p>
          ) : (
            <div className="space-y-1.5">
              {tiposOrdenados.map((t) => (
                <div
                  key={t.value}
                  className="flex items-center gap-2"
                  data-testid={`analisis-est-tipo-${t.value}`}
                >
                  <span className="w-5 shrink-0 text-center text-[13px]" aria-hidden>
                    {t.emoji}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-[#dfe9d8]">
                    {t.label}
                  </span>
                  <span className="h-2 flex-none overflow-hidden rounded-full bg-[#1c3a26]" style={{ width: 96 }}>
                    <span
                      className="block h-full rounded-full bg-brand-500"
                      style={{ width: `${Math.round((t.n / maxTipo) * 100)}%` }}
                    />
                  </span>
                  <span className="w-6 flex-none text-right font-mono text-[11px] font-black text-brand-400">
                    {t.n}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ---- franjas + estados ---- */}
        <div className="space-y-3">
          <div className="rounded-xl border border-[#1c3a26] bg-[#0f2317] p-3">
            <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-[#8aa28d]">
              Franjas del partido · cuando pasa la acción
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {porFranja.map((f) => (
                <div
                  key={f.id}
                  className="rounded-lg border border-[#2a4a34] bg-[#0a1a10] p-2 text-center"
                  data-testid={`analisis-est-franja-${f.id}`}
                >
                  <p className="font-mono text-[9px] font-bold text-[#8aa28d]">{f.label}</p>
                  <p className="font-mono text-lg font-black text-cream">{f.n}</p>
                  <span className="mx-auto mt-1 block h-1.5 overflow-hidden rounded-full bg-[#1c3a26]">
                    <span
                      className="block h-full rounded-full bg-[#e3a93c]"
                      style={{ width: `${Math.round((f.n / maxFranja) * 100)}%` }}
                    />
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#1c3a26] bg-[#0f2317] p-3">
            <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-[#8aa28d]">
              Estados de la ficha rápida · fatiga, clínico y táctico
            </p>
            {porEstado.length === 0 ? (
              <p
                className="rounded-lg border border-[#1c3a26] bg-[#0a1a10]/60 px-3 py-2.5 text-center text-[11px] italic text-[#6d8070]"
                data-testid="analisis-est-estado-vacio"
              >
                Sin estados de jugadores registrados todavía.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {porEstado.map((e) => (
                  <span
                    key={e.value}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a4a34] bg-[#0a1a10] px-2 py-1 text-[11px] font-bold text-[#dfe9d8]"
                    data-testid={`analisis-est-estado-${e.value}`}
                  >
                    <span aria-hidden>{e.emoji}</span> {e.label}
                    <span className="font-mono font-black text-brand-400">×{e.n}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {ultimaFila && (
        <p className="px-1 text-[10px] text-[#6d8070]">
          Última libreta en directo:{" "}
          <span className="font-bold text-[#8aa28d]" data-testid="analisis-est-ultima">
            {ultimaFila.eventLabel}
          </span>{" "}
          · sellada al minuto {ultimaFila.minute}&prime; (reloj del tablón).
        </p>
      )}
      <p className="px-1 text-[10px] text-[#6d8070]">
        El CRONO marca {Math.floor(elapsedSeconds / 60)}&prime;; los eventos se
        sellan con el minuto AUTORITATIVO del reloj del servidor, no con el del
        navegador.
      </p>
    </>
  );

  const cabecera = (enPantalla: boolean) => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-sm font-bold text-[#dfe9d8]">
        <BarChart3 className="w-4 h-4 text-brand-400" aria-hidden />
        Estadísticas del partido
        <span className="text-[#8aa28d]">// eventos reales del CRONO</span>
      </h2>
      <span className="flex items-center gap-1.5">
        <span
          className="rounded-lg border border-[#2a4a34] bg-[#0f2317] px-2.5 py-1 font-mono text-[11px] font-black text-brand-400"
          data-testid="analisis-est-total"
        >
          {events.length} eventos · {rows.length} en la libreta
        </span>
        {enPantalla ? (
          <button
            type="button"
            onClick={() => setExportada(false)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#2a4a34] bg-[#0f2317] px-2.5 py-1 text-[11px] font-black text-[#a9bca9] transition hover:text-cream"
            aria-label="Volver a la vista del análisis"
            data-testid="analisis-est-exportar-cerrar"
          >
            <X className="h-3.5 w-3.5" aria-hidden /> Volver
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setExportada(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-brand-600/50 bg-brand-600/10 px-2.5 py-1 text-[11px] font-black text-brand-400 transition hover:bg-brand-600/20"
            aria-label="Exportar la estadística a una pantalla independiente, a página completa"
            data-testid="analisis-est-exportar"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden /> Pantalla independiente
          </button>
        )}
      </span>
    </div>
  );

  if (exportada) {
    return (
      <div
        className="fixed inset-0 z-[100] overflow-y-auto overscroll-contain bg-[#071509] p-4 sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-label="Estadísticas del partido a pantalla independiente"
        data-testid="analisis-est-pantalla"
      >
        <div className="mx-auto max-w-3xl">
          {cabecera(false)}
          <section
            className="mt-3 space-y-3 rounded-3xl border border-[#1c3a26] bg-[#0a1a10] p-4"
            aria-label="Estadísticas del partido a página completa"
          >
            {cuerpo}
          </section>
        </div>
      </div>
    );
  }

  return (
    <section
      className="space-y-3 rounded-3xl border border-[#1c3a26] bg-[#0a1a10] p-4"
      aria-label="Estadísticas del partido"
      data-testid="analisis-estadisticas"
    >
      {cabecera(true)}
      {cuerpo}
    </section>
  );
}
