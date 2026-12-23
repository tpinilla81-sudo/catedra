"use client";

// ============================================================================
// CALENDARIO DE TEMPORADA — VENTANA EMERGENTE (míster 23-12-2026)
// ----------------------------------------------------------------------------
// «EN PARTIDOS METER OPCION PARA METER, INCORPORAR, SUBIR CON UN PDF EL
// CALENDARIO DE PARTIDOS, ENTRENAMIENTOS, PARTIDOS DE PRETEMPORADA,
// AMISTOSOS ETC. LOS PARTIDOS LO COGE DE AHÍ, ESE CALENDARIO ESTARA EN UNA
// VENTANA EMERGENTE».
//
// • Botón «Calendario» en la cabecera de Partidos → ESTA ventana emergente:
//   rejilla de mes con puntos (azul = partido, verde = entrenamiento) y
//   lista de eventos del día/mes, con enlace directo al partido de la app.
// • «Importar calendario (PDF)»: se sube el PDF de la temporada, la IA
//   (mismo motor que el importador de tareas) lee las filas con fecha y el
//   calendario se rellena SOLO: los partidos se crean también en la lista
//   de Partidos (con su ingesta y su semáforo de siempre), los
//   entrenamientos quedan aquí. Re-importar el mismo PDF NO duplica nada.
//
// Todo el formato de fechas se hace con matemática UTC: el servidor guarda
// el reloj de pared del calendario (igual que createMatch), así que la hora
// que ves aquí es EXACTAMENTE la que escribió el míster en su PDF, sin
// saltos de zona horaria.
// ============================================================================

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Loader2,
  MapPin,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { CalendarEventoDTO } from "@/lib/calendar-persist";

const DIAS_CORTOS = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sa", "Do"];

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** "2026-09" desde un año/mes 1-based. */
function claveMes(anio: number, mes1: number): string {
  return `${anio}-${pad2(mes1)}`;
}

/** Mes actual del equipo (reloj de pared del servidor, UTC). */
function mesActual(): string {
  const hoy = new Date();
  return claveMes(hoy.getUTCFullYear(), hoy.getUTCMonth() + 1);
}

function mesSiguiente(ym: string): string {
  const anio = Number(ym.slice(0, 4));
  const mes = Number(ym.slice(5, 7));
  return mes === 12 ? claveMes(anio + 1, 1) : claveMes(anio, mes + 1);
}

function mesAnterior(ym: string): string {
  const anio = Number(ym.slice(0, 4));
  const mes = Number(ym.slice(5, 7));
  return mes === 1 ? claveMes(anio - 1, 12) : claveMes(anio, mes - 1);
}

interface CeldaMes {
  dia: number;
  clave: string; // "2026-09-13"
  delMes: boolean;
}

/** Rejilla del mes (semanas de lunes a domingo) construida con UTC puro. */
function celdasDeMes(ym: string): CeldaMes[] {
  const anio = Number(ym.slice(0, 4));
  const mes = Number(ym.slice(5, 7));
  const primero = new Date(Date.UTC(anio, mes - 1, 1));
  const hueco = (primero.getUTCDay() + 6) % 7; // lunes = 0
  const total = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const celdas: CeldaMes[] = [];
  for (let i = 0; i < hueco; i++) {
    const d = new Date(primero.getTime() - (hueco - i) * 86400000);
    celdas.push({
      dia: d.getUTCDate(),
      clave: `${claveMes(d.getUTCFullYear(), d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`,
      delMes: false,
    });
  }
  for (let d = 1; d <= total; d++) {
    celdas.push({ dia: d, clave: `${ym}-${pad2(d)}`, delMes: true });
  }
  while (celdas.length % 7 !== 0) {
    const ultimo = celdas[celdas.length - 1];
    const d = new Date(`${ultimo.clave}T00:00:00.000Z`);
    const sig = new Date(d.getTime() + 86400000);
    celdas.push({
      dia: sig.getUTCDate(),
      clave: `${claveMes(sig.getUTCFullYear(), sig.getUTCMonth() + 1)}-${pad2(sig.getUTCDate())}`,
      delMes: false,
    });
  }
  return celdas;
}

interface ResumenImport {
  eventosCreados: number;
  partidosCreados: number;
  entrenamientosCreados: number;
  duplicados: number;
  partidosEnlazados: number;
  desde: string | null;
  hasta: string | null;
}

export function CalendarioDialog({ eventosIniciales }: { eventosIniciales: CalendarEventoDTO[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [ym, setYm] = useState(mesActual);
  const [diaSel, setDiaSel] = useState<string | null>(null);
  const [eventos, setEventos] = useState<CalendarEventoDTO[]>(eventosIniciales);

  // ---------- Importación del PDF ----------
  const [impOpen, setImpOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resumen, setResumen] = useState<ResumenImport | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const porDia = useMemo(() => {
    const mapa = new Map<string, CalendarEventoDTO[]>();
    for (const ev of eventos) {
      const clave = ev.startsAt.slice(0, 10);
      const lista = mapa.get(clave);
      if (lista) lista.push(ev);
      else mapa.set(clave, [ev]);
    }
    for (const lista of mapa.values()) {
      lista.sort((a, b) => (a.startsAt < b.startsAt ? -1 : a.startsAt > b.startsAt ? 1 : 0));
    }
    return mapa;
  }, [eventos]);

  const celdas = useMemo(() => celdasDeMes(ym), [ym]);
  const diasConEvento = useMemo(() => new Set(porDia.keys()), [porDia]);

  const anio = Number(ym.slice(0, 4));
  const mes = Number(ym.slice(5, 7));
  const prefijoMes = `${ym}-`;
  const delMes = useMemo(
    () => eventos.filter((e) => e.startsAt.startsWith(prefijoMes)),
    [eventos, prefijoMes],
  );
  const partidosMes = delMes.filter((e) => e.kind === "PARTIDO").length;
  const entrenosMes = delMes.length - partidosMes;
  const hoyClave = new Date().toISOString().slice(0, 10);

  const listaVisible = diaSel
    ? porDia.get(diaSel) ?? []
    : delMes;

  function tituloMes(): string {
    return `${MESES[mes - 1]} ${anio}`;
  }

  function elegirArchivo(f: File | null) {
    setFile(f);
    setError(null);
    setResumen(null);
    setAviso(null);
  }

  async function recargarEventos() {
    try {
      const res = await fetch("/api/calendar/events", { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        eventos?: CalendarEventoDTO[];
      } | null;
      if (data?.ok && Array.isArray(data.eventos)) setEventos(data.eventos);
    } catch {
      // silencioso: la lista ya quedó bien tras router.refresh()
    }
  }

  async function importarPdf() {
    if (!file || busy) return;
    setError(null);
    setResumen(null);
    setAviso(null);
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/calendar/import-pdf", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        aviso?: string;
        resumen?: ResumenImport;
      } | null;
      if (!res.ok || !data?.ok) {
        setError(data?.error ?? "No se pudo importar el calendario. Inténtalo de nuevo.");
        return;
      }
      if (data.aviso) {
        setAviso(data.aviso);
        return;
      }
      setResumen(data.resumen ?? null);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      await recargarEventos();
      // La lista de Partidos (detrás de la ventana) refleja los partidos nuevos.
      router.refresh();
    } catch {
      setError("Error de red al importar el calendario.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) {
          setError(null);
          setResumen(null);
          setAviso(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="min-h-[48px] rounded-2xl border-cream-border-strong bg-cream text-[#3d5844] font-black hover:bg-cream-dark hover:text-brand-600"
          aria-label="Abrir el calendario de temporada"
        >
          <CalendarDays className="w-5 h-5" aria-hidden />
          <span className="hidden sm:inline">Calendario</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="bg-white border-cream-border rounded-3xl max-w-md gap-3 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-peel text-lg font-black flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-brand-600" aria-hidden /> Calendario de temporada
          </DialogTitle>
          <DialogDescription className="text-[#5d7263] text-sm">
            Partidos, entrenamientos, pretemporada y amistosos. Sube el PDF del
            calendario y la app lo rellena todo.
          </DialogDescription>
        </DialogHeader>

        {/* ---------------- Navegación de mes ---------------- */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setYm(mesAnterior(ym));
              setDiaSel(null);
            }}
            className="w-9 h-9 rounded-xl border border-cream-border-strong bg-cream flex items-center justify-center text-[#3d5844] hover:text-brand-600"
            aria-label="Mes anterior"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden />
          </button>
          <div className="text-center">
            <p className="text-sm font-black text-peel capitalize leading-tight">{tituloMes()}</p>
            <p className="text-[10px] text-[#6c8070]">
              {partidosMes} {partidosMes === 1 ? "partido" : "partidos"} · {entrenosMes}{" "}
              {entrenosMes === 1 ? "entrenamiento" : "entrenamientos"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setYm(mesSiguiente(ym));
              setDiaSel(null);
            }}
            className="w-9 h-9 rounded-xl border border-cream-border-strong bg-cream flex items-center justify-center text-[#3d5844] hover:text-brand-600"
            aria-label="Mes siguiente"
          >
            <ChevronRight className="w-4 h-4" aria-hidden />
          </button>
        </div>

        {/* ---------------- Rejilla del mes ---------------- */}
        <div>
          <div className="grid grid-cols-7 gap-1 mb-1">
            {DIAS_CORTOS.map((d) => (
              <p key={d} className="text-center text-[9px] font-black uppercase tracking-wider text-[#8a9a8d]">
                {d}
              </p>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1" role="grid" aria-label={`Días de ${tituloMes()}`}>
            {celdas.map((c) => {
              const delDia = porDia.get(c.clave);
              const hayPartido = delDia?.some((e) => e.kind === "PARTIDO");
              const hayEntreno = delDia?.some((e) => e.kind === "ENTRENAMIENTO");
              const seleccionado = diaSel === c.clave;
              return (
                <button
                  key={c.clave}
                  type="button"
                  onClick={() => setDiaSel(seleccionado ? null : c.clave)}
                  aria-pressed={seleccionado}
                  className={`relative aspect-square rounded-lg text-[11px] font-bold transition ${
                    seleccionado
                      ? "bg-brand-600 text-white"
                      : c.delMes
                        ? "bg-cream text-peel hover:bg-cream-dark"
                        : "bg-transparent text-[#b9b49c]"
                  }`}
                >
                  <span className={c.clave === hoyClave && !seleccionado ? "underline decoration-brand-600 decoration-2 underline-offset-2" : ""}>
                    {c.dia}
                  </span>
                  {(hayPartido || hayEntreno) && (
                    <span className="absolute inset-x-0 bottom-1 flex items-center justify-center gap-0.5">
                      {hayPartido && <span className="w-1.5 h-1.5 rounded-full bg-[#1d4ed8]" aria-hidden />}
                      {hayEntreno && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden />}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-center gap-4 mt-2">
            <span className="flex items-center gap-1.5 text-[10px] text-[#5d7263]">
              <span className="w-2 h-2 rounded-full bg-[#1d4ed8]" aria-hidden /> Partido
            </span>
            <span className="flex items-center gap-1.5 text-[10px] text-[#5d7263]">
              <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden /> Entrenamiento
            </span>
          </div>
        </div>

        {/* ---------------- Lista de eventos ---------------- */}
        <div className="space-y-1.5 min-h-[64px]">
          {diaSel && (
            <p className="text-[10px] font-black uppercase tracking-widest text-[#6c8070]">
              {diaSel.slice(8, 10)}/{diaSel.slice(5, 7)}/{diaSel.slice(0, 4)}{" "}
              <button
                type="button"
                onClick={() => setDiaSel(null)}
                className="text-brand-600 underline underline-offset-2 normal-case tracking-normal ml-1"
              >
                ver todo el mes
              </button>
            </p>
          )}
          {listaVisible.length === 0 && (
            <p className="rounded-xl border border-dashed border-cream-border px-3 py-4 text-center text-[#6c8070] text-xs">
              {diaSel ? "Sin eventos ese día." : "Sin eventos este mes. Importa el PDF del calendario y se rellena solo."}
            </p>
          )}
          {listaVisible.map((ev) => {
            const esPartido = ev.kind === "PARTIDO";
            const interior = (
              <>
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${esPartido ? "bg-[#1d4ed8]" : "bg-emerald-500"}`}
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold text-peel truncate leading-tight">
                    <span className="text-[#8a9a8d] font-black tabular-nums mr-1.5">{ev.startsAt.slice(11, 16)}</span>
                    {ev.title}
                  </p>
                  <p className="text-[10px] text-[#6c8070] flex items-center gap-1.5 flex-wrap">
                    {ev.label && <span>{ev.label}</span>}
                    {ev.location && (
                      <span className="inline-flex items-center gap-0.5">
                        <MapPin className="w-2.5 h-2.5" aria-hidden /> {ev.location}
                      </span>
                    )}
                    {esPartido && !ev.matchId && (
                      <span className="inline-flex items-center gap-0.5 text-[#8a9a8d]">
                        <Users className="w-2.5 h-2.5" aria-hidden /> convocatoria pendiente
                      </span>
                    )}
                  </p>
                </div>
                {ev.notes && (
                  <span
                    className="text-[10px] text-[#8a6206] shrink-0 max-w-[30%] truncate"
                    title={ev.notes}
                  >
                    {ev.notes}
                  </span>
                )}
              </>
            );
            return esPartido && ev.matchId ? (
              <a
                key={ev.id}
                href={`/dashboard/match?g=${ev.matchId}`}
                className="flex items-center gap-2.5 rounded-xl border border-cream-border bg-white px-3 py-2 transition hover:border-brand-600/50 active:scale-[0.99]"
              >
                {interior}
              </a>
            ) : (
              <div
                key={ev.id}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 ${
                  esPartido
                    ? "border-[#1d4ed8]/30 bg-[#1d4ed8]/5"
                    : "border-emerald-500/25 bg-emerald-500/5"
                }`}
              >
                {interior}
              </div>
            );
          })}
        </div>

        {/* ---------------- Importar calendario (PDF) ---------------- */}
        <div className="rounded-2xl border border-cream-border bg-cream/60 overflow-hidden">
          <button
            type="button"
            onClick={() => setImpOpen((v) => !v)}
            aria-expanded={impOpen}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-3 text-left"
          >
            <span className="flex items-center gap-2 text-[13px] font-black text-peel">
              <FileUp className="w-4 h-4 text-brand-600" aria-hidden /> Importar calendario (PDF)
            </span>
            <ChevronRight
              className={`w-4 h-4 text-[#8a9a8d] transition-transform ${impOpen ? "rotate-90" : ""}`}
              aria-hidden
            />
          </button>
          {impOpen && (
            <div className="px-3.5 pb-3.5 space-y-2.5">
              <p className="text-[11px] text-[#5d7263] leading-relaxed">
                Sube el PDF con el calendario de la temporada (liga, copa,
                pretemporada, amistosos y entrenamientos). La IA lee las filas
                con fecha: los <b>partidos</b> se crean también en la lista de
                Partidos, los <b>entrenamientos</b> quedan aquí. Si ya estaban,
                se saltan (nada se duplica).
              </p>
              <input
                ref={inputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => elegirArchivo(e.target.files?.[0] ?? null)}
                className="block w-full text-[11px] text-[#5d7263] file:mr-3 file:rounded-xl file:border-0 file:bg-brand-600/15 file:px-3 file:py-2.5 file:text-[12px] file:font-bold file:text-brand-600 cursor-pointer"
              />
              <Button
                onClick={importarPdf}
                disabled={!file || busy}
                className="w-full min-h-[44px] rounded-2xl bg-brand-600 hover:bg-brand text-white font-black"
              >
                {busy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> Leyendo el calendario…
                  </>
                ) : (
                  "Analizar y guardar en el calendario"
                )}
              </Button>
              {error && (
                <p
                  role="alert"
                  className="rounded-2xl bg-[#c62f32]/15 border border-rose-500/40 text-[#8f1d22] text-xs px-3 py-2.5"
                >
                  {error}
                </p>
              )}
              {aviso && (
                <p className="rounded-2xl bg-amber-500/15 border border-amber-500/40 text-[#8a6206] text-xs px-3 py-2.5">
                  {aviso}
                </p>
              )}
              {resumen && (
                <div
                  role="status"
                  className="rounded-2xl bg-emerald-500/10 border border-emerald-500/40 text-[#14532d] text-xs px-3 py-2.5 space-y-0.5"
                >
                  <p className="font-black">
                    ¡Calendario importado! {resumen.eventosCreados}{" "}
                    {resumen.eventosCreados === 1 ? "evento nuevo" : "eventos nuevos"}
                  </p>
                  <p>
                    {resumen.partidosCreados} partidos creados ·{" "}
                    {resumen.entrenamientosCreados} entrenamientos ·{" "}
                    {resumen.partidosEnlazados}{" "}
                    {resumen.partidosEnlazados === 1 ? "enlazado" : "enlazados"} con los que ya
                    había · {resumen.duplicados} duplicados saltados.
                  </p>
                  {resumen.desde && resumen.hasta && (
                    <p className="text-[10px] text-[#166534]/80">
                      Temporada cubierta: {resumen.desde.slice(0, 10)} → {resumen.hasta.slice(0, 10)}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
