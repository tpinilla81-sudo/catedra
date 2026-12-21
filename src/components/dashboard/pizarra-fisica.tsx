"use client";

// ============================================================================
// PIZARRA TÁCTICA FÍSICA — réplica de pizarra metálica analógica real
// ----------------------------------------------------------------------------
// Petición del míster 22-12-2026: «Limpia y simplifica la página de Pizarra
// Táctica para replicar una pizarra metálica analógica real».
//
// FUERA (eliminaciones obligatorias): la lista «SESIONES CON PIZARRA EN
// DIRECTO», el texto descriptivo largo, el selector «Alineación
// sincronizada», los botones «Volcar once», las Fases, los estilos/grosores
// de flechas, las formas geométricas y el bloque de MATERIAL.
//
// QUEDA una pizarra física completa:
//   · Marco de aluminio fino + campo COMPLETO (sin opción de medio campo),
//     fondo verde mate con un botón discreto para alternar a blanco.
//   · Imanes lisos, CERO texto: 11 rojos, 11 azules, 2 porteros (anillo
//     blanco el propio, negro el rival), 1 árbitro pequeño amarillo y 1
//     balón pequeño. Al arrastrar, el imán se despega: crece y proyecta una
//     sombra separada. Límite físico: nunca sale del borde; puede quedar
//     aparcado en cualquier punto del tapiz (bordes incluidos), como las
//     fichas de reserva de una pizarra real.
//   · Bandeja inferior fija: Mano + 3 rotuladores de borrado en seco (negro,
//     rojo y azul — tinta a mano alzada sobre <canvas>) + borrador de
//     fieltro (borra SOLO tinta al pasar, nunca mueve imanes; DOBLE CLIC
//     sobre él limpia toda la tinta dejando los imanes quietos).
//   · Modos: por defecto «Mano» (arrastrar imanes); al elegir rotulador o
//     borrador se BLOQUEA el arrastre de imanes para dibujar/borrar encima
//     sin errores; un clic en «Mano» o en la herramienta activa vuelve al
//     modo mover.
//   · Soporte táctil total: touch-action none + Pointer Events.
//   · Reinicio: un icono discreto en una esquina del marco devuelve la
//     formación inicial y limpia toda la tinta.
//
// Nada se sella ni se guarda: es la pizarra física del vestuario.
// ============================================================================

import { useCallback, useEffect, useRef, useState } from "react";
import { Contrast, Hand, RotateCcw } from "lucide-react";

// ---------- tipos ----------
type Modo = "mano" | "rotulador" | "borrador";
type Superficie = "verde" | "blanca";
type EquipoIman = "propio" | "rival";
type Iman = {
  id: string;
  tipo: "jugador" | "portero" | "arbitro" | "balon";
  equipo: EquipoIman | null;
  x: number; // % del ancho del tapiz (0..100)
  y: number; // % del alto del tapiz (0..100)
};
type Trazo = {
  color: string;
  ancho: number;
  puntos: Array<[number, number]>; // normalizado 0..1 sobre el tapiz
  borrar?: boolean;
};

// ---------- constantes físicas ----------
const CAMPO_ALTO = 62; // tapiz 100×62 — campo completo, porterías a los lados

const TAM_JUGADOR = 5.2; // % del ancho del tapiz
const TAM_ARBITRO = 3.8;
const TAM_BALON = 3.0;

const COLOR_EQUIPO: Record<EquipoIman, string> = {
  propio: "#2b5fc7", // azules
  rival: "#cf3f36", // rojos
};

const ROTULADORES = [
  { id: "negro", nombre: "Negro", cuerpo: "#2e2c27", punta: "#141311" },
  { id: "rojo", nombre: "Rojo", cuerpo: "#c9362b", punta: "#7c1f18" },
  { id: "azul", nombre: "Azul", cuerpo: "#1d50b5", punta: "#10306e" },
] as const;

// Formación inicial 4-3-3 (portería propia a la IZQUIERDA) en unidades de
// campo 100×62; el once rival es el espejo en su mitad. El reinicio vuelve
// exactamente a esta disposición y limpia la tinta.
const ONCE_PROPIO: Array<[number, number]> = [
  [16, 12], [14.5, 22.5], [14.5, 39.5], [16, 50], // línea de 4
  [28, 18.5], [26, 31], [33.5, 31], [28, 43.5], // mediocampo de 4
  [39, 13], [41, 31], [39, 49], // delantera
];
const ONCE_RIVAL: Array<[number, number]> = ONCE_PROPIO.map(
  ([fx, fy]) => [100 - fx, fy] as [number, number],
);

const Y = (fy: number) => (fy / CAMPO_ALTO) * 100;

export const IMANES_INICIALES: Iman[] = [
  { id: "portero-propio", tipo: "portero", equipo: "propio", x: 6, y: Y(31) },
  ...ONCE_PROPIO.map(
    ([fx, fy], i): Iman => ({ id: `propio-${i + 1}`, tipo: "jugador", equipo: "propio", x: fx, y: Y(fy) }),
  ),
  { id: "portero-rival", tipo: "portero", equipo: "rival", x: 94, y: Y(31) },
  ...ONCE_RIVAL.map(
    ([fx, fy], i): Iman => ({ id: `rival-${i + 1}`, tipo: "jugador", equipo: "rival", x: fx, y: Y(fy) }),
  ),
  { id: "arbitro", tipo: "arbitro", equipo: null, x: 57, y: Y(36.5) },
  { id: "balon", tipo: "balon", equipo: null, x: 50, y: Y(31) },
];

function tamañoDe(iman: Iman): number {
  if (iman.tipo === "arbitro") return TAM_ARBITRO;
  if (iman.tipo === "balon") return TAM_BALON;
  return TAM_JUGADOR;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// ---------- superficies ----------
const ALUMINIO =
  "linear-gradient(135deg, #f2f4f6 0%, #c3c9d0 14%, #eef0f3 30%, #aeb4bc 47%, #f0f2f4 62%, #b7bdc4 78%, #e5e8eb 100%)";
const BANDEJA =
  "linear-gradient(180deg, #c9cdd3 0%, #eef0f3 18%, #bcc2c9 55%, #e8eaee 80%, #a9afb7 100%)";
const FONDO_VERDE =
  "radial-gradient(ellipse at 50% 38%, #46875d 0%, #3a7a50 55%, #326b45 100%)";
const FONDO_BLANCO =
  "radial-gradient(ellipse at 50% 38%, #fbfaf6 0%, #f1efe8 60%, #e7e4dc 100%)";

// ============================================================================
export function PizarraFisica() {
  const [modo, setModo] = useState<Modo>("mano");
  const [tinta, setTinta] = useState<(typeof ROTULADORES)[number]["id"]>("negro");
  const [superficie, setSuperficie] = useState<Superficie>("verde");
  const [imanes, setImanes] = useState<Iman[]>(IMANES_INICIALES);
  const [arrastrando, setArrastrando] = useState<string | null>(null);

  const tapizRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const cssRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const trazosRef = useRef<Trazo[]>([]);
  const gestoRef = useRef<{
    id: number;
    tipo: "mover" | "tinta";
    iman?: string;
    dx?: number;
    dy?: number;
    rect?: DOMRect;
    ultimo?: [number, number];
    trazo?: Trazo;
  } | null>(null);

  // ---------- pintura de tinta (rotuladores / borrador) ----------
  const pintarTrazo = useCallback((ctx: CanvasRenderingContext2D, trazo: Trazo, w: number, h: number) => {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = trazo.ancho;
    ctx.strokeStyle = trazo.borrar ? "rgba(0,0,0,1)" : trazo.color;
    ctx.globalCompositeOperation = trazo.borrar ? "destination-out" : "source-over";
    ctx.beginPath();
    const pts = trazo.puntos;
    if (pts.length === 1) {
      const [nx, ny] = pts[0];
      ctx.fillStyle = ctx.strokeStyle;
      ctx.arc(nx * w, ny * h, trazo.ancho / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      pts.forEach(([nx, ny], i) => {
        if (i === 0) ctx.moveTo(nx * w, ny * h);
        else ctx.lineTo(nx * w, ny * h);
      });
      ctx.stroke();
    }
    ctx.restore();
  }, []);

  const repintar = useCallback(() => {
    const ctx = ctxRef.current;
    const size = cssRef.current;
    if (!ctx || size.w === 0) return;
    ctx.clearRect(0, 0, size.w, size.h);
    for (const trazo of trazosRef.current) pintarTrazo(ctx, trazo, size.w, size.h);
  }, [pintarTrazo]);

  // Lienzo al tamaño real del tapiz (y repintado al escalar la ventana).
  useEffect(() => {
    const tapiz = tapizRef.current;
    const canvas = canvasRef.current;
    if (!tapiz || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctxRef.current = ctx;
    const ajustar = () => {
      const rect = tapiz.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cssRef.current = { w: rect.width, h: rect.height };
      repintar();
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(tapiz);
    return () => ro.disconnect();
  }, [repintar]);

  const limpiarTinta = useCallback(() => {
    trazosRef.current = [];
    const ctx = ctxRef.current;
    const size = cssRef.current;
    if (ctx && size.w > 0) ctx.clearRect(0, 0, size.w, size.h);
  }, []);

  const resetTotal = useCallback(() => {
    setImanes(IMANES_INICIALES);
    limpiarTinta();
  }, [limpiarTinta]);

  // ---------- gestos sobre el tapiz (Pointer Events; táctil incluido) ----------
  const enPunteroAbajo = (e: React.PointerEvent<HTMLDivElement>) => {
    if (gestoRef.current) return;
    const objetivo = e.target as HTMLElement;
    // Los botones discretos de las esquinas del marco no dibujan ni mueven.
    if (objetivo.closest("[data-esquina]")) return;
    const tapiz = tapizRef.current;
    if (!tapiz) return;
    const rect = tapiz.getBoundingClientRect();
    if (rect.width === 0) return;

    if (modo === "mano") {
      // Modo mover: solo los imanes se arrastran.
      const disco = objetivo.closest("[data-iman]") as HTMLElement | null;
      if (!disco?.dataset.iman) return;
      const id = disco.dataset.iman;
      const iman = imanes.find((it) => it.id === id);
      if (!iman) return;
      const cx = rect.left + (iman.x / 100) * rect.width;
      const cy = rect.top + (iman.y / 100) * rect.height;
      gestoRef.current = {
        id: e.pointerId,
        tipo: "mover",
        iman: id,
        dx: e.clientX - cx,
        dy: e.clientY - cy,
        rect,
      };
      setArrastrando(id);
    } else {
      // Modo rotulador / borrador: la tinta es lo único que reacciona.
      const ctx = ctxRef.current;
      const size = cssRef.current;
      if (!ctx || size.w === 0) return;
      const nx = clamp01((e.clientX - rect.left) / rect.width);
      const ny = clamp01((e.clientY - rect.top) / rect.height);
      const borrar = modo === "borrador";
      const ancho = borrar
        ? Math.max(18, rect.width * 0.05)
        : Math.max(2.5, rect.width * 0.0065);
      const trazo: Trazo = {
        color: borrar ? "" : ROTULADORES.find((r) => r.id === tinta)!.cuerpo,
        ancho,
        puntos: [[nx, ny]],
        borrar,
      };
      gestoRef.current = { id: e.pointerId, tipo: "tinta", rect, trazo, ultimo: [nx, ny] };
      pintarTrazo(ctx, trazo, size.w, size.h);
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const enPunteroMovido = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestoRef.current;
    if (!g || g.id !== e.pointerId) return;

    if (g.tipo === "mover") {
      const rect = g.rect!;
      const iman = imanes.find((it) => it.id === g.iman);
      if (!iman) return;
      // Límite físico: el imán nunca sale del borde del tapiz.
      const r = ((tamañoDe(iman) / 100) * rect.width) / 2;
      const px = Math.min(rect.width - r, Math.max(r, e.clientX - g.dx! - rect.left));
      const py = Math.min(rect.height - r, Math.max(r, e.clientY - g.dy! - rect.top));
      const x = (px / rect.width) * 100;
      const y = (py / rect.height) * 100;
      setImanes((prev) => prev.map((it) => (it.id === iman.id ? { ...it, x, y } : it)));
    } else {
      const ctx = ctxRef.current;
      const size = cssRef.current;
      const rect = g.rect!;
      const trazo = g.trazo!;
      if (!ctx || size.w === 0) return;
      const nx = clamp01((e.clientX - rect.left) / rect.width);
      const ny = clamp01((e.clientY - rect.top) / rect.height);
      const [ux, uy] = g.ultimo!;
      if (nx === ux && ny === uy) return;
      // Segmento en vivo (el borrador solo levanta tinta: destination-out).
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineWidth = trazo.ancho;
      ctx.strokeStyle = trazo.borrar ? "rgba(0,0,0,1)" : trazo.color;
      ctx.globalCompositeOperation = trazo.borrar ? "destination-out" : "source-over";
      ctx.beginPath();
      ctx.moveTo(ux * size.w, uy * size.h);
      ctx.lineTo(nx * size.w, ny * size.h);
      ctx.stroke();
      ctx.restore();
      trazo.puntos.push([nx, ny]);
      g.ultimo = [nx, ny];
    }
  };

  const enPunteroSuelto = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestoRef.current;
    if (!g || g.id !== e.pointerId) return;
    if (g.tipo === "tinta" && g.trazo) trazosRef.current.push(g.trazo);
    if (g.tipo === "mover") setArrastrando(null);
    gestoRef.current = null;
  };

  // ---------- piezas de la bandeja ----------
  const claseHerramienta = (activa: boolean) =>
    `relative flex items-center justify-center rounded-xl transition-all duration-150 ${
      activa
        ? "-translate-y-1 bg-white/75 shadow-md ring-2 ring-slate-500/50"
        : "hover:bg-white/40"
    }`;

  const lineaCampo = superficie === "verde" ? "rgba(255,255,255,0.78)" : "rgba(35,35,35,0.5)";

  return (
    <div
      className="mx-auto w-full select-none"
      style={{ width: "min(100%, calc((100dvh - 260px) * 1.6129))" }}
    >
      {/* Marco de aluminio fino */}
      <div
        className="rounded-[26px] p-[11px]"
        style={{
          background: ALUMINIO,
          boxShadow:
            "0 24px 48px -20px rgba(15,23,42,0.55), 0 4px 10px rgba(15,23,42,0.18)",
        }}
      >
        {/* Tapiz: SOLO campo completo */}
        <div
          className="overflow-hidden rounded-[10px]"
          style={{ boxShadow: "0 1px 0 rgba(255,255,255,0.6)" }}
        >
          <div
            ref={tapizRef}
            className="relative aspect-[100/62] w-full"
            style={{
              background: superficie === "verde" ? FONDO_VERDE : FONDO_BLANCO,
              boxShadow:
                "inset 0 2px 16px rgba(0,0,0,0.30), inset 0 0 0 1px rgba(0,0,0,0.22)",
              touchAction: "none",
            }}
            onPointerDown={enPunteroAbajo}
            onPointerMove={enPunteroMovido}
            onPointerUp={enPunteroSuelto}
            onPointerCancel={enPunteroSuelto}
            onContextMenu={(e) => e.preventDefault()}
          >
            {/* Líneas del campo completo */}
            <svg
              viewBox="0 0 100 62"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden
            >
              <g fill="none" stroke={lineaCampo} strokeWidth={0.42}>
                <rect x={3.5} y={3} width={93} height={56} />
                <line x1={50} y1={3} x2={50} y2={59} />
                <circle cx={50} cy={31} r={8.6} />
                <rect x={3.5} y={15.5} width={12.5} height={31} />
                <rect x={84} y={15.5} width={12.5} height={31} />
                <rect x={3.5} y={23.5} width={5} height={15} />
                <rect x={91.5} y={23.5} width={5} height={15} />
                <path d="M 16 23.02 A 8.6 8.6 0 0 1 16 38.98" />
                <path d="M 84 38.98 A 8.6 8.6 0 0 1 84 23.02" />
                <path d="M 3.5 4.2 A 1.2 1.2 0 0 0 4.7 3" />
                <path d="M 95.3 3 A 1.2 1.2 0 0 0 96.5 4.2" />
                <path d="M 96.5 57.8 A 1.2 1.2 0 0 0 95.3 59" />
                <path d="M 4.7 59 A 1.2 1.2 0 0 0 3.5 57.8" />
                <rect x={1.7} y={27} width={1.8} height={8} />
                <rect x={96.5} y={27} width={1.8} height={8} />
              </g>
              <circle cx={50} cy={31} r={0.55} fill={lineaCampo} />
              <circle cx={12.8} cy={31} r={0.55} fill={lineaCampo} />
              <circle cx={87.2} cy={31} r={0.55} fill={lineaCampo} />
            </svg>

            {/* Tinta (rotuladores / borrador) — bajo los imanes, como en la real */}
            <canvas
              ref={canvasRef}
              className="absolute inset-0 z-10 h-full w-full"
              style={{
                pointerEvents: modo === "mano" ? "none" : "auto",
                cursor: modo === "mano" ? "default" : "crosshair",
              }}
            />

            {/* Imanes lisos — cero texto */}
            {imanes.map((m) => {
              const levita = arrastrando === m.id;
              const cuerpo =
                m.tipo === "jugador" || m.tipo === "portero"
                  ? COLOR_EQUIPO[m.equipo as EquipoIman]
                  : m.tipo === "arbitro"
                    ? "#e5c02a"
                    : "#f6f5f0";
              const anillo =
                m.tipo === "portero"
                  ? m.equipo === "propio"
                    ? "3px solid #f8fafc" // portero propio: anillo blanco
                    : "3px solid #1c1917" // portero rival: anillo negro
                  : m.tipo === "balon"
                    ? "2px solid rgba(25,25,25,0.75)"
                    : "1.5px solid rgba(0,0,0,0.30)";
              return (
                <div
                  key={m.id}
                  data-iman={m.id}
                  className="absolute transition-transform duration-150"
                  style={{
                    left: `${m.x}%`,
                    top: `${m.y}%`,
                    width: `${tamañoDe(m)}%`,
                    aspectRatio: "1 / 1",
                    transform: levita
                      ? "translate(-50%, -50%) scale(1.16)"
                      : "translate(-50%, -50%)",
                    zIndex: levita ? 40 : 20,
                    pointerEvents: modo === "mano" ? "auto" : "none",
                    cursor: modo === "mano" ? (levita ? "grabbing" : "grab") : "default",
                  }}
                >
                  <div
                    className="h-full w-full rounded-full will-change-transform"
                    style={{
                      background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.34), rgba(255,255,255,0) 46%), ${cuerpo}`,
                      border: anillo,
                      // Sombra de reposo; al despegarse, sombra separada.
                      boxShadow: levita
                        ? "0 14px 22px rgba(0,0,0,0.42), 0 4px 8px rgba(0,0,0,0.28)"
                        : "0 3px 6px rgba(0,0,0,0.35)",
                      transition: "box-shadow 150ms ease",
                    }}
                  >
                    {m.tipo === "balon" && (
                      <span
                        className="block rounded-full bg-zinc-900/85"
                        style={{ height: "26%", width: "26%", margin: "37% auto 0" }}
                      />
                    )}
                  </div>
                </div>
              );
            })}

            {/* Esquinas del marco: reinicio discreto + alternar superficie */}
            <button
              data-esquina
              type="button"
              onClick={resetTotal}
              title="Reiniciar: formación inicial y sin tinta"
              className="absolute right-2.5 top-2.5 z-30 rounded-full p-1.5 text-white/90 transition hover:bg-black/45"
              style={{ background: "rgba(0,0,0,0.24)", backdropFilter: "blur(2px)" }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              data-esquina
              type="button"
              onClick={() => setSuperficie((s) => (s === "verde" ? "blanca" : "verde"))}
              title={
                superficie === "verde"
                  ? "Cambiar a pizarra blanca"
                  : "Cambiar a pizarra verde"
              }
              className="absolute left-2.5 top-2.5 z-30 rounded-full p-1.5 text-white/90 transition hover:bg-black/45"
              style={{ background: "rgba(0,0,0,0.24)", backdropFilter: "blur(2px)" }}
            >
              <Contrast className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Bandeja inferior fija de herramientas */}
        <div
          className="mt-[10px] flex items-center gap-2 rounded-[12px] px-3 py-2"
          style={{
            background: BANDEJA,
            boxShadow:
              "inset 0 1px 3px rgba(0,0,0,0.35), inset 0 -1px 0 rgba(255,255,255,0.55)",
          }}
        >
          {/* Mano — modo mover imanes (por defecto) */}
          <button
            type="button"
            onClick={() => setModo("mano")}
            title="Mano — mover imanes"
            className={`${claseHerramienta(modo === "mano")} h-12 flex-col gap-0.5 px-3`}
          >
            <Hand className="h-5 w-5 text-slate-700" />
            <span className="text-[9px] font-black uppercase tracking-wide text-slate-600">
              Mano
            </span>
          </button>

          <span className="mx-1 h-8 w-px bg-black/15" />

          {/* 3 rotuladores de borrado en seco */}
          {ROTULADORES.map((r) => {
            const activo = modo === "rotulador" && tinta === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  if (activo) setModo("mano");
                  else {
                    setTinta(r.id);
                    setModo("rotulador");
                  }
                }}
                title={`Rotulador ${r.nombre.toLowerCase()}${activo ? " — clic para volver a mover" : ""}`}
                className={`${claseHerramienta(activo)} h-12 w-10 flex-col justify-end gap-0`}
              >
                <span
                  className="block h-[26px] w-[13px] rounded-t-[6px] rounded-b-[2px]"
                  style={{
                    background: `linear-gradient(90deg, ${r.cuerpo} 58%, rgba(0,0,0,0.22))`,
                    boxShadow: "0 2px 3px rgba(0,0,0,0.3)",
                  }}
                />
                <span
                  className="block h-[9px] w-[13px]"
                  style={{
                    background: r.punta,
                    clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                  }}
                />
              </button>
            );
          })}

          <span className="mx-1 h-8 w-px bg-black/15" />

          {/* Borrador de fieltro — doble clic: limpiar toda la tinta */}
          <button
            type="button"
            onClick={() => setModo(modo === "borrador" ? "mano" : "borrador")}
            onDoubleClick={limpiarTinta}
            title="Borrador de fieltro — borra tinta · doble clic: limpiar toda la tinta"
            className={`${claseHerramienta(modo === "borrador")} h-12 w-14 flex-col justify-center`}
          >
            <span
              className="block h-[24px] w-[40px] overflow-hidden rounded-[4px]"
              style={{
                background:
                  "linear-gradient(180deg, #4a5058 0%, #3a4048 62%, #2f343b 100%)",
                boxShadow: "0 2px 4px rgba(0,0,0,0.32)",
              }}
            >
              <span
                className="mt-[16px] block h-[8px] w-full"
                style={{ background: "linear-gradient(180deg, #dde1e6, #b9bfc7)" }}
              />
            </span>
          </button>

          <div className="flex-1" />
        </div>
      </div>
    </div>
  );
}
