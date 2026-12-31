"use client";
// ============================================================================
// PIZARRA DE ESTADÍSTICA — registro de acciones de partido (mock del míster)
// ----------------------------------------------------------------------------
// Réplica del mock + indicaciones del doc ESTADISTICA:
//   · CAMPO con zonas NUMERADAS (1-16 · rejilla 4×4, ataque hacia arriba) a
//     la izquierda, como el mock de los borrones.
//   · Panel a la derecha: CRONO (00:00:00 · INICIAR/PAUSAR/reinicio), A
//     (amarillo · propio) / R (rojo · rival), HEAT MAP, GRÁFICOS, tramos
//     (0 A 15 … 76 A 90 · DESCUENTO 1/2), JUGADORES amarillos LIBRES (16
//     como el mock: los 4 primeros nacen escritos 1-4 y los 12 siguientes
//     son BORRONES — el míster les pone el dorsal a cada uno) y botones:
//     GRISES = acciones principales (GOLES al frente, al otro extremo de los
//     grises) y blancos = complementos INCLUIDOS los dos errores (sin gris,
//     petición del míster).
//   · REGISTRO DE ACCIONES abajo: «Duelos - Ganados - Zona 4 - Jugador 5».
//     El PRIMER clic registra (sin tiempos); los demás botones COMPLETAN la
//     fila abierta (complementos toggleables, zona y jugador editables).
//   · Con el registro filtrado: HEAT MAP = matices de color por zona;
//     GRÁFICOS = paneles del partido (recharts).
// Paleta crema/verde de la casa. Testids estadistica-* para la batería.
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  ClipboardList,
  Flame,
  MapPinned,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Scissors,
  Users,
  X,
} from "lucide-react";
import {
  ACCIONES_PRINCIPALES,
  COMPLEMENTOS,
  MAX_JUGADORES,
  PERIODOS,
  ZONAS_TOTAL,
  cronoTexto,
  labelDe,
  lineaRegistro,
  periodoPorMinuto,
  type StatActionDTO,
} from "@/lib/estadistica";

export type MatchLite = {
  id: string;
  opponent: string;
  kickoffAt: string;
  isHome: boolean;
  status: string;
};

export type PlayerLite = {
  id: string;
  firstName: string;
  lastName: string;
  shirtNumber: number | null;
};

const AMARILLO = "#f7e34d";
const ROJO = "#c62f32";
const VERDE = "#1f7a3d";
const ORO = "#8a6206";
const PEEL = "#123a20";

type Equipo = "A" | "R" | null;

function diaPartido(iso: string): string {
  try {
    return format(new Date(iso), "dd MMM yy", { locale: es });
  } catch {
    return "";
  }
}

function estadoPartido(status: string): string {
  if (status === "SCHEDULED") return "Programado";
  if (status === "PLAYED") return "Jugado";
  return "Analizado";
}

export function EstadisticaBoard({
  teamId,
  matches,
  players,
}: {
  teamId: string;
  matches: MatchLite[];
  players: PlayerLite[];
}) {
  // ---------- Partido activo y registro ----------
  const [matchId, setMatchId] = useState(matches[0]?.id ?? "");
  const [acciones, setAcciones] = useState<StatActionDTO[]>([]);
  const [cargando, setCargando] = useState(false);
  const [err, setErr] = useState("");
  const [abiertoId, setAbiertoId] = useState<string | null>(null);

  // ---------- Crono (local; minuto de la fila = minuto del crono) ----------
  const [cronoBase, setCronoBase] = useState(0);
  const [cronoArranque, setCronoArranque] = useState<number | null>(null);
  const [cronoSeg, setCronoSeg] = useState(0);
  const cronoCorriendo = cronoArranque != null;

  useEffect(() => {
    if (cronoArranque == null) return;
    const t = setInterval(() => {
      setCronoSeg(cronoBase + (Date.now() - cronoArranque) / 1000);
    }, 500);
    return () => clearInterval(t);
  }, [cronoArranque, cronoBase]);

  const iniciarPausar = () => {
    if (cronoArranque != null) {
      setCronoBase(cronoBase + (Date.now() - cronoArranque) / 1000);
      setCronoArranque(null);
    } else {
      setCronoArranque(Date.now());
    }
  };
  const reiniciarCrono = () => {
    setCronoArranque(null);
    setCronoBase(0);
    setCronoSeg(0);
  };

  // ---------- Contexto de marcado ----------
  const [equipo, setEquipo] = useState<Equipo>(null);
  const [zonaActiva, setZonaActiva] = useState<number | null>(null);
  const [jugadorActivo, setJugadorActivo] = useState<number | null>(null);
  const [periodoSel, setPeriodoSel] = useState<string | null>(null);

  // ---------- Botones amarillos de jugador: números LIBRES ----------
  // Mock de los borrones (míster): 16 botones, los 4 primeros nacen
  // escritos (1-4) y los 12 siguientes quedan EN BLANCO para que cada uno
  // les ponga sus dorsales (Editar nº / Plantilla).
  const dorsalesPorDefecto = () =>
    Array.from({ length: MAX_JUGADORES }, (_, i) => (i < 4 ? String(i + 1) : ""));
  const [jugadores, setJugadores] = useState<string[]>(dorsalesPorDefecto);
  const [editandoNumeros, setEditandoNumeros] = useState(false);
  const jugadoresCargados = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`estadistica-jugadores-${teamId}`);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length === MAX_JUGADORES) {
          setJugadores(arr.map((v) => (typeof v === "string" ? v : "")));
        } else if (Array.isArray(arr) && arr.length === 24) {
          // Antes había 24 botones: se conservan los dorsales ya escritos
          // dentro de los 16 primeros (mock de los borrones del míster).
          setJugadores(
            arr.slice(0, MAX_JUGADORES).map((v) => (typeof v === "string" ? v : "")),
          );
        }
      }
    } catch {
      /* localStorage vacío o corrupto: quedan los dorsales por defecto */
    }
    jugadoresCargados.current = true;
  }, [teamId]);

  useEffect(() => {
    if (!jugadoresCargados.current) return;
    try {
      localStorage.setItem(`estadistica-jugadores-${teamId}`, JSON.stringify(jugadores));
    } catch {
      /* modo privado: sin persistencia local */
    }
  }, [jugadores, teamId]);

  const numerosPlantilla = useMemo(
    () =>
      players
        .map((p) => p.shirtNumber)
        .filter((n): n is number => typeof n === "number" && n >= 1 && n <= 99)
        .sort((a, b) => a - b),
    [players],
  );

  const cargarPlantilla = () => {
    const siguiente = Array.from({ length: MAX_JUGADORES }, (_, i) =>
      i < numerosPlantilla.length ? String(numerosPlantilla[i]) : "",
    );
    setJugadores(siguiente);
    setEditandoNumeros(true);
  };

  // ---------- Vistas y filtros (heat map / gráficos comparten el filtro) ----------
  const [heatOn, setHeatOn] = useState(false);
  const [graficosOn, setGraficosOn] = useState(false);
  const [filtroAccion, setFiltroAccion] = useState<string>("TODAS");
  const [filtroEquipo, setFiltroEquipo] = useState<"TODOS" | "A" | "R">("TODOS");

  // ---------- Carga del registro al cambiar de partido ----------
  const cargar = useCallback(async (id: string) => {
    if (!id) {
      setAcciones([]);
      return;
    }
    setCargando(true);
    setErr("");
    setAbiertoId(null);
    try {
      const res = await fetch(`/api/estadistica/acciones?matchId=${encodeURIComponent(id)}`);
      const data = await res.json();
      if (data.ok) setAcciones(data.acciones as StatActionDTO[]);
      else setErr(data.error ?? "No se pudo cargar el registro.");
    } catch {
      setErr("No se pudo cargar el registro.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargar(matchId);
  }, [matchId, cargar]);

  // ---------- Mutaciones (el primer clic registra; el resto completa la fila) ----------
  const minutoCrono = Math.floor(cronoSeg / 60);
  const relojArrancado = cronoCorriendo || cronoSeg > 0;
  const periodoEfectivo = periodoSel ?? (relojArrancado ? periodoPorMinuto(minutoCrono) : null);

  const abierta = acciones.find((a) => a.id === abiertoId) ?? null;

  async function registrar(accion: string) {
    if (!matchId) return;
    setErr("");
    try {
      const res = await fetch("/api/estadistica/acciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId,
          accion,
          equipo,
          extras: [],
          zona: zonaActiva,
          jugador: jugadorActivo,
          periodo: periodoEfectivo,
          minuto: relojArrancado ? minutoCrono : null,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setAcciones((prev) => [...prev, data.accion as StatActionDTO]);
        setAbiertoId((data.accion as StatActionDTO).id);
      } else {
        setErr(data.error ?? "No se pudo registrar la acción.");
      }
    } catch {
      setErr("No se pudo registrar la acción.");
    }
  }

  async function actualizarFila(id: string, cambios: Partial<StatActionDTO>) {
    setErr("");
    try {
      const res = await fetch("/api/estadistica/acciones", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...cambios }),
      });
      const data = await res.json();
      if (data.ok) {
        const fila = data.accion as StatActionDTO;
        setAcciones((prev) => prev.map((a) => (a.id === fila.id ? fila : a)));
      } else {
        setErr(data.error ?? "No se pudo completar la fila.");
      }
    } catch {
      setErr("No se pudo completar la fila.");
    }
  }

  async function complementar(code: string) {
    if (abierta) {
      const extras = abierta.extras.includes(code)
        ? abierta.extras.filter((c) => c !== code)
        : [...abierta.extras, code];
      await actualizarFila(abierta.id, { extras });
    } else {
      await registrar(code);
    }
  }

  async function tocarZona(n: number) {
    if (heatOn) return; // en heat map el campo es solo lectura
    setZonaActiva(n);
    if (abierta && abierta.zona !== n) await actualizarFila(abierta.id, { zona: n });
  }

  async function tocarJugador(numero: number) {
    setJugadorActivo(numero);
    if (abierta && abierta.jugador !== numero) await actualizarFila(abierta.id, { jugador: numero });
  }

  async function tocarEquipo(e: Exclude<Equipo, null>) {
    setEquipo(equipo === e ? null : e);
    if (abierta && abierta.equipo !== (equipo === e ? null : e)) {
      await actualizarFila(abierta.id, { equipo: equipo === e ? null : e });
    }
  }

  async function borrar(id: string) {
    setErr("");
    try {
      const res = await fetch(`/api/estadistica/acciones?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.ok) {
        setAcciones((prev) => prev.filter((a) => a.id !== id));
        if (abiertoId === id) setAbiertoId(null);
      } else {
        setErr(data.error ?? "No se pudo borrar la fila.");
      }
    } catch {
      setErr("No se pudo borrar la fila.");
    }
  }

  // ---------- Derivados: filtro compartido, heat map y gráficos ----------
  const filtradas = useMemo(
    () =>
      acciones.filter(
        (a) =>
          (filtroAccion === "TODAS" || a.accion === filtroAccion || a.extras.includes(filtroAccion)) &&
          (filtroEquipo === "TODOS" || a.equipo === filtroEquipo),
      ),
    [acciones, filtroAccion, filtroEquipo],
  );

  const conteoZona = useMemo(() => {
    const mapa = new Map<number, number>();
    for (const a of filtradas) {
      if (a.zona != null) mapa.set(a.zona, (mapa.get(a.zona) ?? 0) + 1);
    }
    return mapa;
  }, [filtradas]);
  const maxZona = Math.max(1, ...conteoZona.values());

  const datosPorAccion = useMemo(
    () =>
      ACCIONES_PRINCIPALES.map((a) => ({
        name: a.label,
        n: filtradas.filter((f) => f.accion === a.code).length,
      })).filter((d) => d.n > 0),
    [filtradas],
  );
  const ganados = filtradas.filter((f) => f.extras.includes("GANADOS")).length;
  const perdidos = filtradas.filter((f) => f.extras.includes("PERDIDOS")).length;
  const datosResultado = [
    { name: "Ganados", value: ganados },
    { name: "Perdidos", value: perdidos },
  ].filter((d) => d.value > 0);
  const datosPorTramo = useMemo(
    () =>
      PERIODOS.map((p) => ({
        name: p.label,
        n: filtradas.filter((f) => f.periodo === p.code).length,
      })).filter((d) => d.n > 0),
    [filtradas],
  );
  const datosPorJugador = useMemo(() => {
    const mapa = new Map<number, number>();
    for (const f of filtradas) {
      if (f.jugador != null) mapa.set(f.jugador, (mapa.get(f.jugador) ?? 0) + 1);
    }
    return [...mapa.entries()]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, 8)
      .map(([num, n]) => ({ name: `#${num}`, n }));
  }, [filtradas]);

  // ---------- Renders auxiliares ----------
  const pitchZonas = Array.from({ length: ZONAS_TOTAL }, (_, i) => i + 1);

  const chipFiltro = (code: string, texto: string, testid: string, activo: boolean) => (
    <button
      key={testid}
      type="button"
      data-testid={testid}
      onClick={() => (code === "TODAS" ? setFiltroAccion("TODAS") : setFiltroAccion(code))}
      className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
        activo
          ? "border-[#1f7a3d] bg-[#1f7a3d] text-white"
          : "border-[#e2deca] bg-white text-[#3d5844] hover:bg-[#f5f2e4]"
      }`}
    >
      {texto}
    </button>
  );

  const botonAccion = (code: string, gris: boolean) => {
    const enAbierta = abierta ? abierta.accion === code || abierta.extras.includes(code) : false;
    return (
      <button
        key={code}
        type="button"
        data-testid={`estadistica-accion-${code}`}
        onClick={() => registrar(code)}
        className={`h-10 rounded-xl border px-2 text-[11px] font-black uppercase tracking-wide transition ${
          gris ? "bg-[#d9d9d9] border-[#b9b9b9] text-[#123a20]" : "bg-white border-[#cfcaae] text-[#123a20]"
        } ${enAbierta ? "ring-2 ring-[#1f7a3d] ring-offset-1" : ""} hover:shadow-sm active:scale-[0.98]`}
        title={`Registrar: ${labelDe(code)}`}
      >
        {labelDe(code)}
      </button>
    );
  };

  const botonComplemento = (code: string, gris: boolean) => {
    const enAbierta = abierta ? abierta.extras.includes(code) : false;
    return (
      <button
        key={code}
        type="button"
        data-testid={`estadistica-comp-${code}`}
        onClick={() => complementar(code)}
        className={`h-10 rounded-xl border px-2 text-[11px] font-black uppercase tracking-wide transition ${
          gris ? "bg-[#d9d9d9] border-[#b9b9b9] text-[#123a20]" : "bg-white border-[#cfcaae] text-[#123a20]"
        } ${enAbierta ? "ring-2 ring-[#1f7a3d] ring-offset-1 bg-[#1f7a3d]/10" : ""} hover:shadow-sm active:scale-[0.98]`}
        title={abierta ? `Añadir/quitar en la fila abierta: ${labelDe(code)}` : `Registrar: ${labelDe(code)}`}
      >
        {labelDe(code)}
      </button>
    );
  };

  // ---------- Sin partidos todavía ----------
  if (matches.length === 0) {
    return (
      <section
        data-testid="estadistica-root"
        className="rounded-2xl border border-cream-border bg-white p-4"
      >
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#1f7a3d]" aria-hidden />
          <p className="text-sm font-black text-[#123a20]">Pizarra de estadística</p>
        </div>
        <p className="mt-2 text-xs text-[#5d7263] rounded-xl bg-[#f5f2e4]/70 px-3 py-2.5">
          Todavía no hay partidos en el equipo. Crea uno en <b>Partidos</b> y aquí tendrás el
          registro de acciones con zonas numeradas, cronómetro, heat map y gráficos.
        </p>
      </section>
    );
  }

  return (
    <section
      data-testid="estadistica-root"
      className="rounded-2xl border border-cream-border bg-white p-3.5 space-y-3"
    >
      {/* ============ Cabecera: título + selector de partido ============ */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-[#1f7a3d]/10 border border-[#2e9654]/30 flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5 text-[#1f7a3d]" aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-[#6c8070] leading-tight truncate">
              Registro instantáneo · zonas numeradas · heat map y gráficos
            </p>
            <h2 className="text-base font-black text-[#123a20] leading-tight truncate">
              Pizarra de Estadística
            </h2>
          </div>
        </div>
        <label className="flex items-center gap-1.5 shrink-0">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#6c8070]">
            Partido
          </span>
          <select
            data-testid="estadistica-partido"
            value={matchId}
            onChange={(e) => setMatchId(e.target.value)}
            className="rounded-xl border border-cream-border bg-white px-2.5 py-2 text-xs font-bold text-[#123a20] max-w-[240px]"
          >
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.isHome ? "C" : "F"} · vs {m.opponent} · {diaPartido(m.kickoffAt)} ·{" "}
                {estadoPartido(m.status)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* ============ Zona de captura: campo + panel ============ */}
      <div className="grid gap-3 lg:grid-cols-[minmax(260px,320px)_1fr]">
        {/* ---------- CAMPO con zonas numeradas ---------- */}
        <div className="order-2 lg:order-1">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#6c8070]">
              {heatOn ? "Heat map · distribución por zona" : "Campo · pulsa la zona de la acción"}
            </p>
            {zonaActiva != null && !heatOn && (
              <span
                data-testid="estadistica-zona-activa"
                className="rounded-full bg-[#123a20] text-white px-2 py-0.5 text-[10px] font-black"
              >
                Zona {zonaActiva}
              </span>
            )}
          </div>
          <div
            data-testid="estadistica-pitch"
            className={`relative w-full aspect-[3/4] rounded-xl overflow-hidden border-2 border-white/80 shadow-inner ${
              heatOn ? "cursor-default" : "cursor-pointer"
            }`}
            style={{
              // Proporción 3:4 → las 16 zonas (4×4) son IGUALES entre sí, con
              // la proporción del mock de los borrones del míster. Las franjas
              // del césped se alinean con las zonas: cada franja = media zona
              // (12.5% → dos franjas por fila).
              backgroundImage: "linear-gradient(180deg, #43a047 0 50%, #3e9843 50% 100%)",
              backgroundSize: "100% 12.5%",
            }}
          >
            {/* marcas del campo */}
            <div className="absolute inset-y-0 left-1/2 w-0 border-l-2 border-white/70" aria-hidden />
            <div
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[26%] aspect-square rounded-full border-2 border-white/70"
              aria-hidden
            />
            <div
              className="absolute top-0 left-1/2 -translate-x-1/2 w-[52%] h-[13%] border-2 border-t-0 border-white/70"
              aria-hidden
            />
            <div
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[52%] h-[13%] border-2 border-b-0 border-white/70"
              aria-hidden
            />

            {/* rejilla de zonas numeradas (4 × 4, ataque hacia arriba) */}
            <div className="absolute inset-0 grid grid-cols-4 grid-rows-4">
              {pitchZonas.map((n) => {
                const conteo = conteoZona.get(n) ?? 0;
                const alpha = conteo === 0 ? 0 : 0.18 + 0.62 * (conteo / maxZona);
                const activa = zonaActiva === n;
                return (
                  <button
                    key={n}
                    type="button"
                    data-testid={`estadistica-zona-${n}`}
                    onClick={() => void tocarZona(n)}
                    className={`relative border border-white/45 text-left transition ${
                      activa && !heatOn ? "bg-white/25 ring-2 ring-inset ring-white" : ""
                    } ${heatOn ? "cursor-default" : "hover:bg-white/15"}`}
                    style={heatOn && conteo > 0 ? { background: `rgba(198, 47, 50, ${alpha})` } : undefined}
                    title={heatOn ? `Zona ${n}: ${conteo} accion(es) filtradas` : `Zona ${n}`}
                  >
                    <span
                      className="absolute top-0.5 left-1 text-[10px] font-black text-white/95 leading-tight"
                      style={{ textShadow: "0 1px 2px rgba(0,0,0,0.45)" }}
                    >
                      {n}
                    </span>
                    {heatOn && conteo > 0 && (
                      <span
                        data-testid={`estadistica-heat-zona-${n}`}
                        className="absolute inset-0 flex items-center justify-center text-lg font-black text-white"
                        style={{ textShadow: "0 1px 3px rgba(0,0,0,0.5)" }}
                      >
                        {conteo}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ---------- PANEL derecho ---------- */}
        <div className="order-1 lg:order-2 space-y-2.5">
          {/* CRONO + A/R */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              data-testid="estadistica-crono"
              className="flex items-center gap-2 rounded-full bg-[#123a20] text-white pl-3.5 pr-1.5 py-1.5 font-mono text-sm font-black"
            >
              <span>CRONO: {cronoTexto(cronoSeg)}</span>
              <button
                type="button"
                data-testid="estadistica-iniciar"
                onClick={iniciarPausar}
                className="rounded-full bg-[#1f7a3d] hover:bg-[#2e9654] px-2.5 py-1 text-[11px] font-black font-sans flex items-center gap-1 transition"
                title={cronoCorriendo ? "Pausar cronómetro" : "Iniciar cronómetro"}
              >
                {cronoCorriendo ? <Pause className="w-3 h-3" aria-hidden /> : <Play className="w-3 h-3" aria-hidden />}
                {cronoCorriendo ? "PAUSAR" : "INICIAR"}
              </button>
              <button
                type="button"
                data-testid="estadistica-crono-reset"
                onClick={reiniciarCrono}
                className="rounded-full bg-white/15 hover:bg-white/25 p-1.5 transition"
                title="Reiniciar cronómetro"
              >
                <RotateCcw className="w-3 h-3" aria-hidden />
              </button>
            </div>

            <button
              type="button"
              data-testid="estadistica-equipo-a"
              onClick={() => void tocarEquipo("A")}
              className={`w-11 h-11 rounded-xl font-black text-lg border transition ${equipo === "A" ? "ring-2 ring-[#123a20] ring-offset-1" : ""}`}
              style={{ background: AMARILLO, borderColor: "#cfc135", color: PEEL }}
              title="Ataque PROPIO (amarillo) — contexto de las próximas acciones"
            >
              A
            </button>
            <button
              type="button"
              data-testid="estadistica-equipo-r"
              onClick={() => void tocarEquipo("R")}
              className={`w-11 h-11 rounded-xl font-black text-lg border border-[#a32428] text-white transition ${equipo === "R" ? "ring-2 ring-[#123a20] ring-offset-1" : ""}`}
              style={{ background: ROJO }}
              title="Ataque RIVAL (rojo) — contexto de las próximas acciones"
            >
              R
            </button>

            <span
              data-testid="estadistica-tramo"
              className="rounded-xl border border-cream-border bg-[#f5f2e4] px-2.5 py-1.5 text-[11px] font-black text-[#123a20]"
              title="Tramo automático según el crono (los descuentos se marcan a mano)"
            >
              TRAMO: {periodoEfectivo ? PERIODOS.find((p) => p.code === periodoEfectivo)?.label : "—"}
            </span>
          </div>

          {/* HEAT MAP + GRÁFICOS + tramos */}
          <div className="flex flex-wrap items-start gap-2">
            <div className="flex flex-col gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="estadistica-heat"
                onClick={() => setHeatOn((v) => !v)}
                className={`h-10 rounded-xl border px-3 text-[11px] font-black uppercase tracking-wide flex items-center gap-1.5 transition ${
                  heatOn
                    ? "bg-[#e3a93c] border-[#8a6206] text-[#123a20]"
                    : "bg-[#f7e34d] border-[#cfc135] text-[#123a20] hover:shadow-sm"
                }`}
                title="Matices de color en el campo según las acciones filtradas"
              >
                <Flame className="w-3.5 h-3.5" aria-hidden /> HEAT MAP
              </button>
              <button
                type="button"
                data-testid="estadistica-graficos"
                onClick={() => setGraficosOn((v) => !v)}
                className={`h-10 rounded-xl border px-3 text-[11px] font-black uppercase tracking-wide flex items-center gap-1.5 transition ${
                  graficosOn
                    ? "bg-[#e3a93c] border-[#8a6206] text-[#123a20]"
                    : "bg-[#f7e34d] border-[#cfc135] text-[#123a20] hover:shadow-sm"
                }`}
                title="Paneles gráficos del registro filtrado"
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden /> GRÁFICOS
              </button>
            </div>
            <div className="flex-1 min-w-[220px] grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {PERIODOS.map((p) => {
                const activo = periodoEfectivo === p.code;
                return (
                  <button
                    key={p.code}
                    type="button"
                    data-testid={`estadistica-periodo-${p.code}`}
                    onClick={() => setPeriodoSel((sel) => (sel === p.code ? null : p.code))}
                    className={`h-10 rounded-xl border text-[11px] font-black uppercase tracking-wide transition ${
                      activo
                        ? "bg-[#123a20] border-[#123a20] text-white"
                        : "bg-white border-[#cfcaae] text-[#123a20] hover:bg-[#f5f2e4]"
                    }`}
                    title={
                      p.code === "D1" || p.code === "D2"
                        ? "Tramo manual (descuento)"
                        : "Tramo automático si el crono corre · clic para fijarlo"
                    }
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* JUGADORES: botones amarillos LIBRES */}
          <div className="rounded-2xl border border-cream-border bg-[#f5f2e4]/50 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#6c8070] flex items-center gap-1">
                <Users className="w-3 h-3" aria-hidden /> Jugadores
                {jugadorActivo != null && (
                  <span className="rounded-full bg-[#123a20] text-white px-2 py-0.5 text-[10px] font-black ml-1">
                    #{jugadorActivo}
                  </span>
                )}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="estadistica-jugadores-plantilla"
                  onClick={cargarPlantilla}
                  className="rounded-lg border border-cream-border bg-white px-2 py-1 text-[10px] font-black text-[#3d5844] hover:bg-[#f5f2e4] transition"
                  title="Rellenar los botones con los dorsales de la plantilla"
                >
                  Plantilla
                </button>
                <button
                  type="button"
                  data-testid="estadistica-jugadores-editar"
                  onClick={() => setEditandoNumeros((v) => !v)}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-black transition flex items-center gap-1 ${
                    editandoNumeros
                      ? "bg-[#123a20] text-white border-[#123a20]"
                      : "border-cream-border bg-white text-[#3d5844] hover:bg-[#f5f2e4]"
                  }`}
                  title="Escribir los dorsales a mano (botones libres)"
                >
                  <Pencil className="w-3 h-3" aria-hidden />
                  {editandoNumeros ? "Hecho" : "Editar nº"}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {jugadores.map((num, i) => {
                const slot = i + 1;
                const numero = Number.parseInt(num, 10);
                const valido = Number.isFinite(numero);
                const activo = editandoNumeros ? false : valido && numero === jugadorActivo;
                if (editandoNumeros) {
                  return (
                    <input
                      key={slot}
                      data-testid={`estadistica-jugador-slot-${slot}`}
                      value={num}
                      inputMode="numeric"
                      maxLength={2}
                      placeholder="—"
                      onChange={(e) => {
                        const v = e.target.value.replace(/[^0-9]/g, "").slice(0, 2);
                        setJugadores((prev) => prev.map((p, j) => (j === i ? v : p)));
                      }}
                      className="h-10 rounded-xl border border-[#cfc135] bg-white text-center text-sm font-black text-[#123a20] placeholder:text-[#8a9a8d] focus:outline-none focus:ring-2 focus:ring-[#1f7a3d]"
                      aria-label={`Botón de jugador ${slot}: número libre`}
                    />
                  );
                }
                return (
                  <button
                    key={slot}
                    type="button"
                    data-testid={`estadistica-jugador-slot-${slot}`}
                    onClick={() => valido && void tocarJugador(numero)}
                    disabled={!valido}
                    className={`h-10 rounded-xl border text-sm font-black transition ${
                      valido
                        ? activo
                          ? "ring-2 ring-[#123a20] ring-offset-1"
                          : "hover:shadow-sm active:scale-[0.97]"
                        : "opacity-40"
                    }`}
                    style={{ background: AMARILLO, borderColor: "#cfc135", color: PEEL }}
                    title={valido ? `Jugador ${numero}` : "Botón libre — escribe aquí el dorsal (Editar nº)"}
                  >
                    {valido ? numero : "—"}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ACCIONES (grises) + COMPLEMENTOS (blancos) */}
          {/* GOLES encabeza la columna de grises (el otro extremo de donde
              estaba, petición del míster); los errores van BLANCOS. */}
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="space-y-1.5" data-testid="estadistica-col-acciones">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#6c8070] text-center">
                Acciones
              </p>
              {["GOLES", "DUELOS", "TIROS", "BALON_AEREO", "CENTROS", "ATAQUES"].map((code) =>
                botonAccion(code, true),
              )}
            </div>
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#6c8070] text-center">
                Completar
              </p>
              {COMPLEMENTOS.filter((c) => !c.causa).map((c) => botonComplemento(c.code, false))}
            </div>
            <div className="space-y-1.5" data-testid="estadistica-col-causa">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#6c8070] text-center">
                Más acciones · causa
              </p>
              {["PERDIDAS", "RECUPERACIONES"].map((code) => botonAccion(code, true))}
              {["ERROR_EJECUCION", "ERROR_DECISION"].map((code) => botonComplemento(code, false))}
            </div>
          </div>
        </div>
      </div>

      {/* ============ REGISTRO DE ACCIONES ============ */}
      <div className="rounded-2xl border-2 border-[#cfcaae] bg-white p-3 space-y-2" data-testid="estadistica-registro">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-black text-[#123a20] flex items-center gap-1.5">
            <ClipboardList className="w-4 h-4 text-[#1f7a3d]" aria-hidden /> REGISTRO DE ACCIONES
            <span className="rounded-full bg-[#f5f2e4] border border-cream-border px-2 py-0.5 text-[11px] font-black text-[#3d5844]">
              {filtradas.length}/{acciones.length}
            </span>
          </p>
          <div className="flex items-center gap-1 flex-wrap" data-testid="estadistica-filtros">
            {chipFiltro("TODAS", "Todas", "estadistica-filtro-todas", filtroAccion === "TODAS")}
            {ACCIONES_PRINCIPALES.map((a) =>
              chipFiltro(
                a.code,
                a.label,
                `estadistica-filtro-${a.code}`,
                filtroAccion === a.code,
              ),
            )}
            <span className="mx-1 w-px h-4 bg-[#e2deca]" aria-hidden />
            {(["TODOS", "A", "R"] as const).map((e) => (
              <button
                key={e}
                type="button"
                data-testid={`estadistica-filtro-equipo-${e}`}
                onClick={() => setFiltroEquipo(e)}
                className={`rounded-full border px-2.5 py-1 text-[10px] font-black transition ${
                  filtroEquipo === e
                    ? "border-[#123a20] bg-[#123a20] text-white"
                    : "border-[#e2deca] bg-white text-[#3d5844] hover:bg-[#f5f2e4]"
                }`}
                title={e === "TODOS" ? "Ambos equipos" : e === "A" ? "Solo ataque propio (A)" : "Solo ataque rival (R)"}
              >
                {e === "TODOS" ? "Ambos" : e}
              </button>
            ))}
          </div>
        </div>

        {/* Fila abierta: los siguientes botones la completan */}
        {abierta && (
          <div
            data-testid="estadistica-abierta-hint"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e3a93c] bg-[#f7e34d]/30 px-3 py-2"
          >
            <p className="text-[11px] font-bold text-[#123a20] leading-snug">
              <span className="inline-block w-2 h-2 rounded-full bg-[#e3a93c] mr-1.5" aria-hidden />
              Línea abierta: <b>{lineaRegistro(abierta)}</b> — los complementos, la zona, el jugador
              y el equipo que toques AHORA completan esta fila.
            </p>
            <button
              type="button"
              data-testid="estadistica-cerrar-linea"
              onClick={() => setAbiertoId(null)}
              className="rounded-lg border border-[#cfcaae] bg-white px-2 py-1 text-[10px] font-black text-[#3d5844] hover:bg-[#f5f2e4] transition flex items-center gap-1"
              title="Cerrar la fila: los próximos clics abrirán una fila nueva"
            >
              <Scissors className="w-3 h-3" aria-hidden /> Cortar línea
            </button>
          </div>
        )}

        {err && (
          <p className="rounded-xl bg-[#c62f32]/10 border border-[#c62f32]/30 px-3 py-2 text-[11px] font-bold text-[#b4232a]">
            {err}
          </p>
        )}

        <div className="space-y-1.5">
          {cargando && (
            <p className="text-xs text-[#8a9a8d] px-1">Cargando registro…</p>
          )}
          {!cargando && filtradas.length === 0 && (
            <p className="text-xs text-[#8a9a8d] rounded-xl bg-[#f5f2e4]/70 px-3 py-2.5">
              {acciones.length === 0
                ? "Sin acciones todavía — pulsa un botón gris (acción principal) y la fila queda registrada al instante; después complétala con los botones blancos, la zona y el jugador."
                : "Ninguna acción cumple el filtro activo."}
            </p>
          )}
          {filtradas.map((a) => {
            const esAbierta = a.id === abiertoId;
            return (
              <div
                key={a.id}
                data-testid={`estadistica-linea-${a.id}`}
                onClick={() => setAbiertoId(a.id)}
                className={`group flex items-center gap-2 rounded-xl border px-3 py-2 cursor-pointer transition ${
                  esAbierta
                    ? "border-[#e3a93c] bg-[#f7e34d]/20 ring-1 ring-[#e3a93c]"
                    : "border-[#e2deca] bg-white hover:bg-[#f5f2e4]/60"
                }`}
                title="Clic para reabrir esta fila y completarla"
              >
                <span
                  className="w-3 h-3 rounded-full border shrink-0"
                  style={
                    a.equipo === "A"
                      ? { background: AMARILLO, borderColor: "#cfc135" }
                      : a.equipo === "R"
                        ? { background: ROJO, borderColor: "#a32428" }
                        : { background: "#d9d9d9", borderColor: "#b9b9b9" }
                  }
                  aria-hidden
                />
                <span className="flex-1 text-xs font-bold text-[#123a20] truncate">
                  {lineaRegistro(a)}
                  {a.minuto != null && <span className="text-[#8a6206] font-black"> · {a.minuto}&apos;</span>}
                </span>
                {a.periodo && (
                  <span className="hidden sm:inline rounded-md bg-[#f5f2e4] border border-cream-border px-1.5 py-0.5 text-[10px] font-black text-[#5d7263]">
                    {PERIODOS.find((p) => p.code === a.periodo)?.label ?? a.periodo}
                  </span>
                )}
                {esAbierta && (
                  <span className="rounded-md bg-[#e3a93c]/25 text-[#8a6206] px-1.5 py-0.5 text-[10px] font-black">
                    ABIERTA
                  </span>
                )}
                <button
                  type="button"
                  data-testid={`estadistica-borrar-${a.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    void borrar(a.id);
                  }}
                  className="rounded-lg p-1.5 text-[#8a9a8d] hover:text-[#c62f32] hover:bg-[#c62f32]/10 transition"
                  title="Borrar esta fila del registro"
                >
                  <X className="w-3.5 h-3.5" aria-hidden />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* ============ GRÁFICOS (otra pantalla dentro del partido) ============ */}
      {graficosOn && (
        <div
          data-testid="estadistica-graficos-panel"
          className="rounded-2xl border border-cream-border bg-white p-3.5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-black text-[#123a20] flex items-center gap-1.5">
              <MapPinned className="w-4 h-4 text-[#1f7a3d]" aria-hidden /> Gráficos del registro
              filtrado
            </p>
            <span className="text-[11px] font-bold text-[#5d7263]">
              {filtradas.length} accion(es) con el filtro activo
              {filtroAccion !== "TODAS" ? ` · ${labelDe(filtroAccion)}` : ""}
              {filtroEquipo !== "TODOS" ? ` · equipo ${filtroEquipo}` : ""}
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-cream-border bg-[#f5f2e4]/40 p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#6c8070] mb-1">
                Acciones por tipo
              </p>
              <div className="h-44">
                {datosPorAccion.length === 0 ? (
                  <p className="text-xs text-[#8a9a8d] pt-12 text-center">Sin datos con el filtro activo.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={datosPorAccion} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2deca" />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#3d5844" }} interval={0} angle={-18} dy={6} height={44} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#3d5844" }} />
                      <Tooltip />
                      <Bar dataKey="n" fill={VERDE} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-cream-border bg-[#f5f2e4]/40 p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#6c8070] mb-1">
                Ganados vs perdidos
              </p>
              <div className="h-44">
                {datosResultado.length === 0 ? (
                  <p className="text-xs text-[#8a9a8d] pt-12 text-center">Sin datos con el filtro activo.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={datosResultado} dataKey="value" nameKey="name" innerRadius={38} outerRadius={62} paddingAngle={3}>
                        {datosResultado.map((d) => (
                          <Cell key={d.name} fill={d.name === "Ganados" ? VERDE : ROJO} stroke="#ffffff" />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-cream-border bg-[#f5f2e4]/40 p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#6c8070] mb-1">
                Por tramo de partido
              </p>
              <div className="h-44">
                {datosPorTramo.length === 0 ? (
                  <p className="text-xs text-[#8a9a8d] pt-12 text-center">Sin datos con el filtro activo.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={datosPorTramo} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2deca" />
                      <XAxis dataKey="name" tick={{ fontSize: 9, fill: "#3d5844" }} interval={0} angle={-18} dy={6} height={44} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#3d5844" }} />
                      <Tooltip />
                      <Bar dataKey="n" fill={ORO} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-cream-border bg-[#f5f2e4]/40 p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#6c8070] mb-1">
                Por jugador (dorsal)
              </p>
              <div className="h-44">
                {datosPorJugador.length === 0 ? (
                  <p className="text-xs text-[#8a9a8d] pt-12 text-center">Sin datos con el filtro activo.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={datosPorJugador} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2deca" />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#3d5844" }} interval={0} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#3d5844" }} />
                      <Tooltip />
                      <Bar dataKey="n" fill={PEEL} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
