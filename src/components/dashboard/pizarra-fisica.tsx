"use client";

// ============================================================================
// PIZARRA TÁCTICA FÍSICA — réplica de pizarra metálica analógica real
// ----------------------------------------------------------------------------
// Petición del míster 22-12-2026 (1ª vuelta): «Limpia y simplifica la página
// de Pizarra Táctica para replicar una pizarra metálica analógica real».
// Petición del míster 22-12-2026 (2ª vuelta): «flechas rectas continuas y
// discontinuas y rectas solo, y círculos transparentes... quitar el árbitro,
// dejar el balón pero que lleve pentágonos como si fuese un balón...
// incorporar estas herramientas a continuación del borrador».
// Petición del míster 22-12-2026 (3ª vuelta): «el círculo tiene que ser sin
// contorno y el interior en un color rojo traslúcido como transparencia.
// Herramienta para poder quitar o poner fichas de ambos colores. Botón para
// poner la pizarra a toda pantalla, de grande».
//
// QUEDA una pizarra física completa:
//   · Marco de aluminio fino + campo COMPLETO (sin opción de medio campo),
//     fondo verde mate con un botón discreto para alternar a blanco.
//   · Imanes lisos, CERO texto: 11 rojos, 11 azules, 2 porteros (anillo
//     blanco el propio, negro el rival) y 1 balón pequeño — SIN ÁRBITRO
//     (lo quita el míster). Al arrastrar, el imán se despega: crece y
//     proyecta una sombra separada. Límite físico: nunca sale del borde.
//   · EL BALÓN lleva pentágonos, como un balón de verdad: blanco con
//     pentágonos negros recortados al disco (pentágono central + 5 en el
//     borde, el patrón clásico).
//   · Bandeja inferior fija: Mano + 3 rotuladores de borrado en seco (negro,
//     rojo y azul — tinta a mano alzada sobre <canvas>) + borrador de
//     fieltro (borra SOLO tinta al pasar, nunca mueve imanes; DOBLE CLIC
//     limpia TODO lo dibujado — tinta y trazos — dejando los imanes
//     quietos) y, A CONTINUACIÓN DEL BORRADOR, las 4 herramientas de trazo:
//     flecha recta continua, flecha recta discontinua, recta (sin punta) y
//     círculo de zona — 3ª vuelta: SIN contorno, interior rojo translúcido.
//   · HERRAMIENTA FICHAS (3ª vuelta), al final de la bandeja con dos chips
//     rojo/azul que arman el color: con ella, tocar una ficha roja o azul
//     la QUITA y tocar espacio libre PONE una ficha nueva del color armado;
//     portero y balón están protegidos (el reinicio devuelve los 25).
//   · PANTALLA COMPLETA (3ª vuelta): botón discreto junto al reinicio que
//     expande la pizarra a todo el viewport —y pide la pantalla completa
//     nativa cuando el navegador la ofrece— para verla GRANDE.
//   · LOS TRAZOS SON OBJETOS INDIVIDUALES: se dibujan arrastrando
//     (presión → arrastre → soltar), llevan la tinta del rotulador activo
//     — salvo el círculo, siempre rojo translúcido — y se quitan UNO A UNO
//     — en modo Mano, un toque sobre el trazo lo selecciona (halo) y un
//     botón ✕ junto a él lo elimina a él solo, sin tocar imanes ni el
//     resto de trazos.
//   · Modos: por defecto «Mano» (arrastrar imanes); al elegir rotulador,
//     borrador, trazo o fichas se BLOQUEA el arrastre de imanes para
//     trabajar encima sin errores; un clic en «Mano» o en la herramienta
//     activa vuelve al modo mover.
//   · Soporte táctil total: touch-action none + Pointer Events.
//   · Reinicio: un icono discreto en una esquina del marco devuelve la
//     formación inicial y limpia tinta y trazos.
//
// Nada se sella ni se guarda: es la pizarra física del vestuario.
// ============================================================================

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Contrast,
  Hand,
  Maximize2,
  Minimize2,
  RotateCcw,
  X,
} from "lucide-react";

// ---------- tipos ----------
type TipoTrazo = "flecha" | "flecha-discontinua" | "recta" | "circulo";
type Modo = "mano" | "rotulador" | "borrador" | "fichas" | TipoTrazo;
type Superficie = "verde" | "blanca";
type EquipoIman = "propio" | "rival";
type Iman = {
  id: string;
  tipo: "jugador" | "portero" | "balon";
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
// Un trazo con regla (flecha/recta/círculo): un OBJETO individual, con vida
// propia para poder seleccionarlo y quitarlo sin tocar nada más.
type Figura = {
  id: string;
  tipo: TipoTrazo;
  color: string; // tinta del rotulador activo (rojo translúcido en el círculo)
  x1: number; y1: number; // normalizado 0..1 (inicio / centro)
  x2: number; y2: number; // normalizado 0..1 (fin / punto del radio)
};

// ---------- constantes físicas ----------
const CAMPO_ALTO = 62; // tapiz 100×62 — campo completo, porterías a los lados

const TAM_JUGADOR = 5.2; // % del ancho del tapiz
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

// Las 4 herramientas de trazo, justo después del borrador en la bandeja.
const HERRAMIENTAS_FIGURA: Array<{ id: TipoTrazo; nombre: string }> = [
  { id: "flecha", nombre: "Flecha continua" },
  { id: "flecha-discontinua", nombre: "Flecha discontinua" },
  { id: "recta", nombre: "Recta" },
  { id: "circulo", nombre: "Círculo rojo translúcido" },
];

// El círculo de zona ya NO lleva contorno (3ª vuelta): su interior es rojo
// translúcido FIJO, como una marca de zona a color, sin depender del
// rotulador activo.
const COLOR_CIRCULO = "rgba(201, 54, 43, 0.30)";

const esTrazo = (m: Modo): m is TipoTrazo =>
  m === "flecha" || m === "flecha-discontinua" || m === "recta" || m === "circulo";

const ANCHO_TRAZO = 0.65; // grosor de rotulador, en unidades del tapiz (100×62)
const GOLPE_TRAZO = 2.6; // zona de toque generosa (dedo) para seleccionar
const LARGO_MINIMO = 2.2; // un roce sin intención no dibuja (unidades del tapiz)

// Formación inicial 4-3-3 (portería propia a la IZQUIERDA) en unidades de
// campo 100×62; el once rival es el espejo en su mitad. El reinicio vuelve
// exactamente a esta disposición y limpia tinta y trazos.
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
  { id: "balon", tipo: "balon", equipo: null, x: 50, y: Y(31) },
];

function tamañoDe(iman: Iman): number {
  return iman.tipo === "balon" ? TAM_BALON : TAM_JUGADOR;
}

// Pentágono como puntos SVG (para el balón con su patrón clásico).
const pentagono = (cx: number, cy: number, r: number, rot: number) =>
  Array.from({ length: 5 }, (_, i) => {
    const a = ((rot + i * 72) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");

// Los 5 pentágonos del borde del balón, entre los vértices del central.
const PENTAGONOS_BORDE: Array<[number, number, number]> = Array.from(
  { length: 5 },
  (_, i) => {
    const a = (-54 + i * 72) * (Math.PI / 180);
    return [50 + Math.cos(a) * 42, 50 + Math.sin(a) * 42, -54 + i * 72] as [
      number,
      number,
      number,
    ];
  },
);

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

// ---------- un trazo con regla (flecha / recta / círculo) ----------
// Se pinta en unidades del tapiz (viewBox 100×62) para que el grosor y la
// punta escalen con la pizarra, como tinta real. El "hit" es una banda
// transparente gorda que solo existe para poder tocar el trazo con el dedo.
function PintarFigura({
  f,
  resaltar,
  interactiva,
}: {
  f: Figura;
  resaltar: boolean;
  interactiva: boolean;
}) {
  const x1 = f.x1 * 100;
  const y1 = f.y1 * 62;
  const x2 = f.x2 * 100;
  const y2 = f.y2 * 62;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const ux = len > 0 ? dx / len : 1;
  const uy = len > 0 ? dy / len : 0;
  const guiones = f.tipo === "flecha-discontinua" ? "2 1.6" : undefined;
  const toque = interactiva ? "stroke" : "none";

  if (f.tipo === "circulo") {
    // Círculo de zona SIN contorno (3ª vuelta): interior rojo translúcido;
    // al seleccionarlo, un anillo de guías alrededor avisa de qué se toca.
    const r = Math.max(len, 0.01);
    return (
      <g>
        {resaltar && (
          <circle cx={x1} cy={y1} r={r} fill="none" stroke="rgba(15,23,42,0.30)" strokeDasharray="1.8 1.4" strokeWidth={0.7} />
        )}
        <circle cx={x1} cy={y1} r={r} fill={f.color} stroke="none" />
        <circle
          cx={x1}
          cy={y1}
          r={r}
          fill="none"
          stroke="rgba(0,0,0,0)"
          strokeWidth={GOLPE_TRAZO}
          data-figura={f.id}
          style={{ pointerEvents: toque }}
        />
      </g>
    );
  }

  // Flechas y recta: trazo recto; la flecha remata en punta sólida.
  const conPunta = f.tipo !== "recta";
  const H = 2.6; // largo de la punta
  const W = 1.5; // medio ancho de la punta
  const bx = conPunta ? x2 - ux * H : x2;
  const by = conPunta ? y2 - uy * H : y2;
  const px = -uy;
  const py = ux;
  return (
    <g>
      {resaltar && (
        <line x1={x1} y1={y1} x2={bx} y2={by} stroke="rgba(15,23,42,0.24)" strokeWidth={ANCHO_TRAZO + 1.4} strokeLinecap="round" />
      )}
      <line
        x1={x1}
        y1={y1}
        x2={bx}
        y2={by}
        stroke={f.color}
        strokeWidth={ANCHO_TRAZO}
        strokeDasharray={guiones}
        strokeLinecap="round"
      />
      {conPunta && (
        <polygon
          points={`${x2},${y2} ${bx + px * W},${by + py * W} ${bx - px * W},${by - py * W}`}
          fill={f.color}
          stroke="none"
        />
      )}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="rgba(0,0,0,0)"
        strokeWidth={GOLPE_TRAZO}
        data-figura={f.id}
        style={{ pointerEvents: toque }}
      />
    </g>
  );
}

// ---------- glifos de las herramientas de trazo (bandeja) ----------
function IconoTrazo({ tipo }: { tipo: TipoTrazo }) {
  const comun = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 text-slate-700" aria-hidden>
      {tipo === "flecha" && (
        <>
          <path d="M4 19 18 5" {...comun} />
          <path d="M11.5 5H18v6.5" {...comun} />
        </>
      )}
      {tipo === "flecha-discontinua" && (
        <>
          <path d="M4 19 18 5" {...comun} strokeDasharray="3 2.6" />
          <path d="M11.5 5H18v6.5" {...comun} />
        </>
      )}
      {tipo === "recta" && <path d="M4 19 20 5" {...comun} />}
      {tipo === "circulo" && (
        <circle cx="12" cy="12" r="8" fill="rgba(201, 54, 43, 0.42)" stroke="none" />
      )}
    </svg>
  );
}

// Glifo de la herramienta Fichas (3ª vuelta): dos imanes, rojo y azul.
function IconoFichas() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <circle cx="8.2" cy="14" r="4.8" fill="#cf3f36" stroke="rgba(0,0,0,0.35)" strokeWidth="1.1" />
      <circle cx="15.8" cy="10" r="4.8" fill="#2b5fc7" stroke="rgba(0,0,0,0.35)" strokeWidth="1.1" />
    </svg>
  );
}

// ============================================================================
export function PizarraFisica() {
  const [modo, setModo] = useState<Modo>("mano");
  const [tinta, setTinta] = useState<(typeof ROTULADORES)[number]["id"]>("negro");
  const [superficie, setSuperficie] = useState<Superficie>("verde");
  const [imanes, setImanes] = useState<Iman[]>(IMANES_INICIALES);
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const [figuras, setFiguras] = useState<Figura[]>([]);
  const [figuraViva, setFiguraViva] = useState<Figura | null>(null);
  const [seleccionada, setSeleccionada] = useState<string | null>(null);
  // Herramienta Fichas (3ª vuelta): color armado para PONER fichas nuevas.
  const [colorFichas, setColorFichas] = useState<EquipoIman>("rival");
  // Toda pantalla (3ª vuelta): expansión del tablero a todo el viewport.
  const [todaPantalla, setTodaPantalla] = useState(false);

  const tapizRef = useRef<HTMLDivElement | null>(null);
  const envoltorioRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const cssRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const trazosRef = useRef<Trazo[]>([]);
  const gestoRef = useRef<{
    id: number;
    tipo: "mover" | "tinta" | "figura";
    iman?: string;
    dx?: number;
    dy?: number;
    rect?: DOMRect;
    ultimo?: [number, number];
    trazo?: Trazo;
    figura?: Figura;
  } | null>(null);

  // La tinta de los trazos con regla es la del rotulador activo.
  const colorTinta = ROTULADORES.find((r) => r.id === tinta)!.cuerpo;

  // ---------- toda pantalla (3ª vuelta) ----------
  // Pide la pantalla completa NATIVA cuando el navegador la ofrece; si no
  // (iOS iPhone, por ejemplo), el envoltorio se expande igual a todo el
  // viewport con posición fija. El botón de la esquina alterna, y si se
  // sale con ESC el estado se re-sincroniza con fullscreenchange.
  useEffect(() => {
    const sincronizar = () => {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
      };
      if (!document.fullscreenElement && !doc.webkitFullscreenElement) {
        setTodaPantalla(false);
      }
    };
    document.addEventListener("fullscreenchange", sincronizar);
    document.addEventListener("webkitfullscreenchange", sincronizar);
    return () => {
      document.removeEventListener("fullscreenchange", sincronizar);
      document.removeEventListener("webkitfullscreenchange", sincronizar);
    };
  }, []);

  const alternarPantallaCompleta = useCallback(() => {
    const doc = document as Document & {
      webkitExitFullscreen?: () => void;
      webkitFullscreenElement?: Element | null;
    };
    const envoltorio = envoltorioRef.current as
      | (HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    if (todaPantalla) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      else if (doc.webkitFullscreenElement) doc.webkitExitFullscreen?.();
      setTodaPantalla(false);
      return;
    }
    setTodaPantalla(true);
    if (envoltorio?.requestFullscreen) void envoltorio.requestFullscreen().catch(() => {});
    else if (envoltorio?.webkitRequestFullscreen) {
      try {
        void envoltorio.webkitRequestFullscreen();
      } catch {
        /* sin API nativa: queda la expansión fija a todo el viewport */
      }
    }
  }, [todaPantalla]);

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
    // La tinta de la pizarra son también las flechas/rectas/círculos.
    setFiguras([]);
  }, []);

  const quitarFigura = useCallback((id: string) => {
    setFiguras((prev) => prev.filter((f) => f.id !== id));
    setSeleccionada(null);
  }, []);

  const resetTotal = useCallback(() => {
    setImanes(IMANES_INICIALES);
    limpiarTinta();
    setFiguraViva(null);
    setSeleccionada(null);
  }, [limpiarTinta]);

  // ---------- gestos sobre el tapiz (Pointer Events; táctil incluido) ----------
  const enPunteroAbajo = (e: React.PointerEvent<HTMLDivElement>) => {
    if (gestoRef.current) return;
    const objetivo = e.target as HTMLElement;
    // Los botones discretos (esquinas del marco y ✕ de selección) no dibujan
    // ni mueven: dejan que su propio clic actúe.
    if (objetivo.closest("[data-esquina]")) return;
    const tapiz = tapizRef.current;
    if (!tapiz) return;
    const rect = tapiz.getBoundingClientRect();
    if (rect.width === 0) return;

    if (modo === "mano") {
      // Modo mover: un toque selecciona un trazo; los imanes se arrastran.
      const trazoEl = objetivo.closest("[data-figura]");
      if (trazoEl) {
        setSeleccionada(trazoEl.getAttribute("data-figura"));
        return;
      }
      setSeleccionada(null);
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
    } else if (modo === "fichas") {
      // Herramienta Fichas (3ª vuelta): tocar una ficha roja o azul la
      // QUITA; tocar espacio libre PONE una ficha nueva del color armado.
      const disco = objetivo.closest("[data-iman]") as HTMLElement | null;
      if (disco?.dataset.iman) {
        const id = disco.dataset.iman;
        const iman = imanes.find((it) => it.id === id);
        if (iman && iman.tipo === "jugador") {
          setImanes((prev) => prev.filter((it) => it.id !== id));
        }
        return;
      }
      // Portero y balón están protegidos: un toque sobre ellos no quita
      // nada ni pone una ficha encima.
      const sobreProtegido = imanes.some((it) => {
        if (it.tipo === "jugador") return false;
        const r = ((tamañoDe(it) / 100) * rect.width) / 2;
        const cx = rect.left + (it.x / 100) * rect.width;
        const cy = rect.top + (it.y / 100) * rect.height;
        return Math.hypot(e.clientX - cx, e.clientY - cy) < r + 2;
      });
      if (sobreProtegido) return;
      const rf = ((TAM_JUGADOR / 100) * rect.width) / 2;
      const px = Math.min(rect.width - rf, Math.max(rf, e.clientX - rect.left));
      const py = Math.min(rect.height - rf, Math.max(rf, e.clientY - rect.top));
      const nueva: Iman = {
        id: `ficha-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        tipo: "jugador",
        equipo: colorFichas,
        x: (px / rect.width) * 100,
        y: (py / rect.height) * 100,
      };
      setImanes((prev) => [...prev, nueva]);
      return;
    } else if (esTrazo(modo)) {
      // Herramienta de trazo: nace un objeto individual (flecha/recta/círculo).
      const nx = clamp01((e.clientX - rect.left) / rect.width);
      const ny = clamp01((e.clientY - rect.top) / rect.height);
      const figura: Figura = {
        id: `trazo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        tipo: modo,
        color:
          modo === "circulo"
            ? COLOR_CIRCULO
            : ROTULADORES.find((r) => r.id === tinta)!.cuerpo,
        x1: nx,
        y1: ny,
        x2: nx,
        y2: ny,
      };
      gestoRef.current = { id: e.pointerId, tipo: "figura", rect, figura };
      setFiguraViva(figura);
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
    } else if (g.tipo === "figura" && g.figura) {
      // Trazo con regla: el punto final sigue al puntero (vista en vivo).
      const rect = g.rect!;
      const nx = clamp01((e.clientX - rect.left) / rect.width);
      const ny = clamp01((e.clientY - rect.top) / rect.height);
      const figura = { ...g.figura, x2: nx, y2: ny };
      g.figura = figura;
      setFiguraViva(figura);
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
    if (g.tipo === "figura" && g.figura) {
      const f = g.figura;
      const largo = Math.hypot((f.x2 - f.x1) * 100, (f.y2 - f.y1) * 62);
      if (largo >= LARGO_MINIMO) setFiguras((prev) => [...prev, f]);
      setFiguraViva(null);
    }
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
      ref={envoltorioRef}
      className={
        todaPantalla
          ? "fixed inset-0 z-[90] flex select-none overflow-y-auto p-2.5"
          : "mx-auto w-full select-none"
      }
      style={
        todaPantalla
          ? { background: "#191d23" }
          : { width: "min(100%, calc((100dvh - 260px) * 1.6129))" }
      }
    >
      {/* Marco de aluminio fino (a toda pantalla: centrado y más grande) */}
      <div
        className={`rounded-[26px] p-[11px] ${todaPantalla ? "m-auto" : ""}`}
        style={{
          background: ALUMINIO,
          boxShadow:
            "0 24px 48px -20px rgba(15,23,42,0.55), 0 4px 10px rgba(15,23,42,0.18)",
          ...(todaPantalla
            ? { width: "min(100%, calc((100dvh - 150px) * 1.6129))" }
            : {}),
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

            {/* Trazos con regla — objetos individuales, bajo los imanes */}
            <svg
              viewBox="0 0 100 62"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 z-[12] h-full w-full"
              aria-hidden
            >
              {figuras.map((f) => (
                <PintarFigura
                  key={f.id}
                  f={f}
                  resaltar={seleccionada === f.id}
                  interactiva={modo === "mano"}
                />
              ))}
              {figuraViva && <PintarFigura f={figuraViva} resaltar={false} interactiva={false} />}
            </svg>

            {/* Botón ✕ del trazo seleccionado: lo quita a él SOLO */}
            {modo === "mano" && seleccionada &&
              (() => {
                const f = figuras.find((it) => it.id === seleccionada);
                if (!f) return null;
                const mx = (f.tipo === "circulo" ? f.x1 : (f.x1 + f.x2) / 2) * 100;
                const my = (f.tipo === "circulo" ? f.y1 : (f.y1 + f.y2) / 2) * 100;
                return (
                  <button
                    data-esquina
                    type="button"
                    onClick={() => quitarFigura(f.id)}
                    title="Quitar este trazo"
                    className="absolute z-30 flex h-6 w-6 items-center justify-center rounded-full border border-slate-300/80 bg-white/95 text-slate-700 shadow-md transition hover:bg-slate-100"
                    style={{
                      left: `${mx}%`,
                      top: `calc(${my}% - 18px)`,
                      transform: "translate(-50%, -50%)",
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                );
              })()}

            {/* Imanes lisos — cero texto */}
            {imanes.map((m) => {
              const levita = arrastrando === m.id;
              const cuerpo =
                m.tipo === "balon" ? "#f6f5f0" : COLOR_EQUIPO[m.equipo as EquipoIman];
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
                    pointerEvents:
                      modo === "mano" || (modo === "fichas" && m.tipo === "jugador")
                        ? "auto"
                        : "none",
                    cursor:
                      modo === "mano"
                        ? levita
                          ? "grabbing"
                          : "grab"
                        : modo === "fichas" && m.tipo === "jugador"
                          ? "pointer"
                          : "default",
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
                      /* El balón lleva pentágonos, como un balón de verdad */
                      <svg
                        viewBox="0 0 100 100"
                        className="pointer-events-none absolute inset-0 h-full w-full"
                        aria-hidden
                      >
                        <defs>
                          <clipPath id="disco-balon">
                            <circle cx="50" cy="50" r="48.5" />
                          </clipPath>
                        </defs>
                        <g clipPath="url(#disco-balon)" fill="#24272d">
                          <polygon points={pentagono(50, 50, 14.5, -90)} />
                          {PENTAGONOS_BORDE.map(([cx, cy, rot], i) => (
                            <polygon key={i} points={pentagono(cx, cy, 13.5, rot)} />
                          ))}
                        </g>
                      </svg>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Esquina superior derecha: toda pantalla + reinicio discretos */}
            <div className="absolute right-2.5 top-2.5 z-30 flex items-center gap-1.5">
              <button
                data-esquina
                type="button"
                onClick={alternarPantallaCompleta}
                title={todaPantalla ? "Salir de pantalla completa" : "Pizarra a toda pantalla"}
                className="rounded-full p-1.5 text-white/90 transition hover:bg-black/45"
                style={{ background: "rgba(0,0,0,0.24)", backdropFilter: "blur(2px)" }}
              >
                {todaPantalla ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                data-esquina
                type="button"
                onClick={resetTotal}
                title="Reiniciar: formación inicial, sin tinta ni trazos"
                className="rounded-full p-1.5 text-white/90 transition hover:bg-black/45"
                style={{ background: "rgba(0,0,0,0.24)", backdropFilter: "blur(2px)" }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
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
          className="mt-[10px] flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[12px] px-3 py-2"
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
            title="Mano — mover imanes (y tocar un trazo para seleccionarlo)"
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

          {/* Borrador de fieltro — doble clic: limpiar todo lo dibujado */}
          <button
            type="button"
            onClick={() => setModo(modo === "borrador" ? "mano" : "borrador")}
            onDoubleClick={limpiarTinta}
            title="Borrador de fieltro — borra la tinta · doble clic: limpiar tinta y trazos"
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

          <span className="mx-1 h-8 w-px bg-black/15" />

          {/* Flechas, recta y círculo — a continuación del borrador; trazos
              individuales que se quitan uno a uno desde el modo Mano */}
          {HERRAMIENTAS_FIGURA.map((h) => {
            const activo = modo === h.id;
            const deTinta = h.id !== "circulo";
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => {
                  if (activo) setModo("mano");
                  else setModo(h.id);
                }}
                title={
                  deTinta
                    ? `${h.nombre} — dibuja con la tinta del rotulador activo`
                    : `${h.nombre} — arrastra para marcar la zona (sin contorno)`
                }
                className={`${claseHerramienta(activo)} h-12 w-10`}
              >
                <IconoTrazo tipo={h.id} />
                {deTinta && (
                  <span
                    className="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full ring-1 ring-black/25"
                    style={{ background: colorTinta }}
                  />
                )}
              </button>
            );
          })}

          <span className="mx-1 h-8 w-px bg-black/15" />

          {/* Herramienta Fichas (3ª vuelta): poner y quitar fichas rojas y
              azules — tocar una ficha la quita; tocar espacio libre pone una
              del color armado en los dos chips que aparecen al activarla */}
          <button
            type="button"
            onClick={() => setModo(modo === "fichas" ? "mano" : "fichas")}
            title="Fichas — tocar una ficha la quita · tocar espacio libre pone una del color armado"
            className={`${claseHerramienta(modo === "fichas")} h-12 w-12 flex-col gap-0.5 px-1`}
          >
            <IconoFichas />
            <span className="text-[9px] font-black uppercase tracking-wide text-slate-600">
              Fichas
            </span>
          </button>

          {modo === "fichas" && (
            <span className="flex items-center gap-1.5 px-0.5">
              {(["rival", "propio"] as EquipoIman[]).map((eq) => (
                <button
                  key={eq}
                  type="button"
                  onClick={() => setColorFichas(eq)}
                  title={
                    eq === "rival"
                      ? "Armadas: fichas ROJAS — toca la pizarra para ponerlas"
                      : "Armadas: fichas AZULES — toca la pizarra para ponerlas"
                  }
                  className={`h-5 w-5 rounded-full transition-all ${
                    colorFichas === eq
                      ? "scale-110 ring-2 ring-slate-600 ring-offset-1"
                      : "opacity-60 hover:opacity-100"
                  }`}
                  style={{
                    background: COLOR_EQUIPO[eq],
                    border: "1.5px solid rgba(0,0,0,0.30)",
                    boxShadow: "0 2px 3px rgba(0,0,0,0.30)",
                  }}
                />
              ))}
            </span>
          )}

          <div className="flex-1" />
        </div>
      </div>
    </div>
  );
}
