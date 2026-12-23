"use client";

// ============================================================================
// GLIFOS Y PALETAS COMPARTIDAS DEL TAPIZ TÁCTICO — pizarra de tarea ⇄ pizarra
// libre de Pilar 3 (/dashboard/pizarra)
// ----------------------------------------------------------------------------
// El míster pidió (22-12-2026) que la Pizarra Táctica global tenga EXACTAMENTE
// las mismas herramientas que la pizarra de tarea: misma barra, mismos
// trazos, mismos glifos. Este módulo concentra lo VISUAL compartido por ambos
// tapices (paleta de equipaciones, líneas base del campo, glifos de material
// y de ficha); la INTERACCIÓN vive en cada pantalla (task-editor.tsx la usa
// sobre sus BoardFrames de la ficha; task-editor.tsx sobre los suyos).
// --------------------------------------------------------------------------//

import type {
  BoardActor,
  BoardFieldShape,
  BoardJerseyColor,
} from "@/lib/board-animation";
import { resolveBoardToolId } from "@/lib/board-tools";

export const ARROW_STROKE_PRESETS = [0.22, 0.38, 0.55, 0.95, 1.45, 2.1] as const;

export const STROKE_LABELS: Record<number, string> = {
  0.22: "Hilo",
  0.38: "Muy fina",
  0.55: "Fina",
  0.95: "Media",
  1.45: "Gruesa",
  2.1: "Muy gruesa",
};

export const SHAPE_SIZE_PRESETS: Array<{ id: "sm" | "md" | "lg"; label: string; factor: number }> = [
  { id: "sm", label: "Pequeña", factor: 0.7 },
  { id: "md", label: "Media", factor: 1 },
  { id: "lg", label: "Grande", factor: 1.45 },
];

export const ACTOR_SCALE_PRESETS = [
  { label: "0.25×", value: 0.25 },
  { label: "0.4×", value: 0.4 },
  { label: "0.65×", value: 0.65 },
  { label: "1×", value: 1 },
] as const;

export const KIT_PALETTE: Record<BoardJerseyColor, { label: string; hex: string; swatch: string; text: string }> = {
  azul: { label: "Azul", hex: "#1d4ed8", swatch: "bg-blue-600", text: "#ffffff" },
  rojo: { label: "Rojo", hex: "#ef2323", swatch: "bg-red-500", text: "#ffffff" },
  amarillo: { label: "Amarillo", hex: "#facc15", swatch: "bg-yellow-400", text: "#0f172a" },
  negro: { label: "Negro", hex: "#111317", swatch: "bg-gray-900", text: "#ffffff" },
  blanco: { label: "Blanco", hex: "#ffffff", swatch: "bg-white", text: "#0f172a" },
  verde: { label: "Verde", hex: "#15803d", swatch: "bg-green-700", text: "#ffffff" },
};

export const SHAPE_FILL_PALETTE: Array<{ id: string; label: string; hex: string; swatch: string }> = [
  { id: "amarillo", label: "Amarillo", hex: "#facc15", swatch: "bg-yellow-400" },
  { id: "azul", label: "Azul", hex: "#38bdf8", swatch: "bg-sky-400" },
  { id: "rojo", label: "Rojo", hex: "#ef4444", swatch: "bg-red-500" },
  { id: "verde", label: "Verde", hex: "#22c55e", swatch: "bg-green-500" },
  { id: "blanco", label: "Blanco", hex: "#ffffff", swatch: "bg-white" },
  { id: "negro", label: "Oscuro", hex: "#0f172a", swatch: "bg-slate-900" },
];

export const SHAPE_OPACITY_PRESETS = [
  { label: "Suave", value: 0.16 },
  { label: "Medio", value: 0.28 },
  { label: "Marcado", value: 0.45 },
] as const;

/** Líneas base del tapiz según la forma elegida (Rect./Cuad./Circ./Campo).
 *  «Campo» dibuja AHORA un campo de fútbol real (borde, medio campo, círculo
 *  central, áreas y porterías) — antes quedaba en césped vacío; el «Campo» es
 *  la forma por defecto de la Pizarra Táctica de Pilar 3. Sin las líneas
 *  discontinuas de tercios de la pizarra vieja (míster 22-12-2026: «quitar
 *  las líneas marcadas»). */
export function FieldBaseLines({ fieldShape }: { fieldShape: BoardFieldShape }) {
  if (fieldShape === "pitch") {
    const line = "rgba(255,255,255,0.85)";
    return (
      <g fill="none" stroke={line} strokeWidth="0.55">
        {/* borde del campo */}
        <rect x="3.5" y="3" width="93" height="56" />
        {/* medio campo + círculo central */}
        <line x1="50" y1="3" x2="50" y2="59" />
        <circle cx="50" cy="31" r="8.6" />
        <circle cx="50" cy="31" r="0.55" fill={line} stroke="none" />
        {/* áreas grandes */}
        <rect x="3.5" y="15.5" width="12.5" height="31" />
        <rect x="84" y="15.5" width="12.5" height="31" />
        {/* áreas pequeñas */}
        <rect x="3.5" y="23.5" width="5" height="15" />
        <rect x="91.5" y="23.5" width="5" height="15" />
        {/* puntos de penalti */}
        <circle cx="12.8" cy="31" r="0.55" fill={line} stroke="none" />
        <circle cx="87.2" cy="31" r="0.55" fill={line} stroke="none" />
        {/* porterías */}
        <rect x="1.7" y="27" width="1.8" height="8" stroke="rgba(255,255,255,0.95)" strokeWidth="0.4" />
        <rect x="96.5" y="27" width="1.8" height="8" stroke="rgba(255,255,255,0.95)" strokeWidth="0.4" />
      </g>
    );
  }
  if (fieldShape === "rect" || fieldShape === "square") {
    const insetX = fieldShape === "square" ? 21 : 10;
    const insetY = 9;
    return (
      <rect
        x={insetX}
        y={insetY}
        width={100 - insetX * 2}
        height={62 - insetY * 2}
        fill="none"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="0.65"
      />
    );
  }
  if (fieldShape === "circle") {
    return (
      <ellipse
        cx="50"
        cy="31"
        rx="36"
        ry="21"
        fill="none"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="0.65"
      />
    );
  }
  return null;
}

export function ToolGlyph({ tool, isSelected }: { tool: string; isSelected: boolean }) {
  const id = resolveBoardToolId(tool);
  const selStroke = isSelected ? "#38bdf8" : "#0f172a";

  switch (id) {
    case "balones":
      return (
        <g>
          <ellipse cx="0" cy="0.55" rx="0.45" ry="0.16" fill="rgba(0,0,0,0.34)" />
          <circle r="0.42" fill="#ffffff" stroke={selStroke} strokeWidth="0.14" />
          <polygon points="0,-0.18 0.16,-0.05 0.1,0.16 -0.1,0.16 -0.16,-0.05" fill="#0f172a" />
        </g>
      );
    case "conos":
      return (
        <g>
          <ellipse cx="0" cy="0.68" rx="0.55" ry="0.18" fill="rgba(0,0,0,0.32)" />
          <polygon points="0,-0.62 -0.45,0.62 0.45,0.62" fill="#f97316" stroke={selStroke} strokeWidth="0.12" />
          <polygon points="-0.22,-0.05 0.22,-0.05 0.32,0.3 -0.32,0.3" fill="#ffffff" />
        </g>
      );
    case "platillos":
      return (
        <g>
          <ellipse cx="0" cy="0.15" rx="0.58" ry="0.24" fill="#facc15" stroke={selStroke} strokeWidth="0.12" />
          <circle r="0.12" fill="#ca8a04" />
        </g>
      );
    case "vallas":
      return (
        <g>
          <ellipse cx="0" cy="0.75" rx="1.15" ry="0.18" fill="rgba(0,0,0,0.28)" />
          <rect x="-1.15" y="-0.35" width="2.3" height="0.34" rx="0.1" fill="#facc15" stroke={selStroke} strokeWidth="0.12" />
          <rect x="-0.9" y="0" width="0.28" height="0.75" fill="#ef4444" stroke={selStroke} strokeWidth="0.1" />
          <rect x="0.62" y="0" width="0.28" height="0.75" fill="#ef4444" stroke={selStroke} strokeWidth="0.1" />
        </g>
      );
    case "escalera":
      return (
        <g>
          <rect x="-2.6" y="-0.55" width="5.2" height="1.1" rx="0.15" fill="rgba(255,255,255,0.14)" stroke={isSelected ? "#38bdf8" : "#facc15"} strokeWidth="0.18" />
          {[-1.7, -0.85, 0, 0.85, 1.7].map((x) => (
            <line key={x} x1={x} y1="-0.55" x2={x} y2="0.55" stroke="#ffffff" strokeWidth="0.14" />
          ))}
        </g>
      );
    case "picas":
      return (
        <g transform="rotate(-24)">
          <ellipse cx="0" cy="0.22" rx="1.9" ry="0.14" fill="rgba(0,0,0,0.24)" />
          <rect x="-1.9" y="-0.16" width="3.8" height="0.32" rx="0.16" fill="#ef4444" stroke={selStroke} strokeWidth="0.1" />
          <rect x="-0.6" y="-0.16" width="1.2" height="0.32" fill="#ffffff" />
        </g>
      );
    case "aros":
      return (
        <g>
          <ellipse cx="0" cy="0.12" rx="0.92" ry="0.46" fill="none" stroke="#38bdf8" strokeWidth="0.26" />
          <ellipse cx="0" cy="0.12" rx="0.92" ry="0.46" fill="none" stroke="#ffffff" strokeWidth="0.1" strokeDasharray="0.55 0.45" />
        </g>
      );
    case "balizas":
      return (
        <g>
          <ellipse cx="0" cy="1.35" rx="0.42" ry="0.16" fill="rgba(0,0,0,0.3)" />
          <rect x="-0.18" y="-1.25" width="0.36" height="2.55" rx="0.09" fill="#ffffff" stroke={selStroke} strokeWidth="0.12" />
          <rect x="-0.18" y="-1.25" width="0.36" height="0.65" fill="#ef4444" />
          <rect x="-0.18" y="0.15" width="0.36" height="0.55" fill="#ef4444" />
        </g>
      );
    case "porterias_plegables":
      return (
        <g>
          <ellipse cx="0" cy="1.15" rx="1.9" ry="0.26" fill="rgba(0,0,0,0.28)" />
          <path d="M-1.85,1.05 L-1.85,-1.0 L1.85,-1.0 L1.85,1.05" fill="rgba(255,255,255,0.2)" stroke={isSelected ? "#38bdf8" : "#ffffff"} strokeWidth="0.28" />
          <path d="M-1.85,-1.0 L-1.15,-1.55 L2.35,-1.55 L1.85,-1.0" fill="none" stroke="#e2e8f0" strokeWidth="0.2" />
          <line x1="-0.62" y1="-1.0" x2="-0.62" y2="1.05" stroke="rgba(255,255,255,0.55)" strokeWidth="0.14" />
          <line x1="0.62" y1="-1.0" x2="0.62" y2="1.05" stroke="rgba(255,255,255,0.55)" strokeWidth="0.14" />
        </g>
      );
    case "maniquies":
      return (
        <g>
          <ellipse cx="0" cy="2.75" rx="0.95" ry="0.25" fill="rgba(0,0,0,0.3)" />
          <rect x="-0.22" y="-1.4" width="0.44" height="4.1" fill="#cbd5e1" stroke={selStroke} strokeWidth="0.12" />
          <path d="M-1.35,-1.25 Q0,-2.65 1.35,-1.25" fill="none" stroke="#facc15" strokeWidth="0.52" strokeLinecap="round" />
        </g>
      );
    case "cuerdas":
      return (
        <path
          d="M-2.1,0.25 Q-1.05,-0.85 0,0.15 T2.1,-0.2"
          fill="none"
          stroke={isSelected ? "#38bdf8" : "#f59e0b"}
          strokeWidth="0.34"
          strokeLinecap="round"
        />
      );
    default:
      return (
        <g>
          <ellipse cx="0" cy="0.72" rx="1.7" ry="0.24" fill="rgba(0,0,0,0.28)" />
          <rect x="-1.7" y="-0.55" width="3.4" height="1.25" rx="0.32" fill="#0284c7" stroke={selStroke} strokeWidth="0.16" />
          <line x1="-1.05" y1="-0.55" x2="-1.05" y2="0.7" stroke="#bae6fd" strokeWidth="0.12" />
          <line x1="1.05" y1="-0.55" x2="1.05" y2="0.7" stroke="#bae6fd" strokeWidth="0.12" />
        </g>
      );
  }
}

export function ToolPreviewIcon({ tool, size = 22 }: { tool: string; size?: number }) {
  const id = resolveBoardToolId(tool);
  const scale = id === "maniquies" ? 0.85 : id === "escalera" ? 0.85 : id === "porterias_plegables" ? 1.15 : 1.75;
  return (
    <svg
      width={size}
      height={size}
      viewBox="-3.4 -3.4 6.8 6.8"
      className="shrink-0 rounded-md bg-[#00a600]/90 p-0.5 border border-[#2a4630]/20"
      aria-hidden
    >
      <g transform={`scale(${scale})`}>
        <ToolGlyph tool={tool} isSelected={false} />
      </g>
    </svg>
  );
}

/** Ficha (propio/rival/comodín) idéntica a la de la pizarra de tarea. El
 *  `sublabel` es ADITIVO y solo lo usa la Pizarra Táctica para poner el
 *  APELLIDO del jugador real debajo del dorsal (en la ficha de tarea las
 *  fichas son genéricas y no llevan nombre).
 *
 *  MISMO ESTILO 3D QUE LA PIZARRA TÁCTICA FÍSICA (míster 24-12-2026: «el
 *  tapiz de las tareas tiene que tener el mismo estilo de diseño que la
 *  pizarra táctica en cuanto al estilo como 3d de las fichas»): brillo
 *  radial en la esquina superior-izquierda (como el reflejo del metal del
 *  imán) y, al despegarse (`levita`), la ficha CRECE y proyecta una sombra
 *  separada — el mismo efecto de imán que se levanta del tablero. */
export function ActorGlyph({
  actor,
  cy,
  isSelected,
  sublabel,
  levita = false,
}: {
  actor: BoardActor;
  cy: number;
  isSelected: boolean;
  sublabel?: string;
  /** El imán está DESPEGADO (se está arrastrando): crece y sombrea aparte. */
  levita?: boolean;
}) {
  const scale = actor.scale ?? 1;
  const rot = actor.rotation ?? 0;
  const levanta = levita ? 1.16 : 1;

  if (actor.kind === "herramienta") {
    return (
      <g transform={`translate(${actor.x},${cy}) rotate(${rot}) scale(${scale})`}>
        {isSelected && (
          <circle r="1.45" fill="none" stroke="#e8f500" strokeWidth="0.25" strokeDasharray="0.7 0.5" />
        )}
        <ToolGlyph tool={actor.tool ?? actor.label} isSelected={isSelected} />
      </g>
    );
  }

  const primaryKey: BoardJerseyColor = actor.color ?? "azul";
  const secondaryKey: BoardJerseyColor = actor.secondaryColor ?? "blanco";
  const pattern = actor.pattern ?? "solid";
  const dorsal = (actor.jerseyNumber ?? actor.label ?? "").trim().slice(0, 3);

  const primaryHex = KIT_PALETTE[primaryKey]?.hex ?? "#1d4ed8";
  const secondaryHex = KIT_PALETTE[secondaryKey]?.hex ?? "#ffffff";
  const isLight = primaryKey === "amarillo" || primaryKey === "blanco";
  const textColor = pattern === "stripes" ? "#ffffff" : isLight ? "#0f172a" : "#ffffff";
  const textStroke = pattern === "stripes" ? "#0f172a" : isLight ? "#ffffff" : "#0f172a";

  const safeId = actor.id.replace(/[^a-zA-Z0-9_-]/g, "");
  const clipId = `token-clip-${safeId}`;
  const glossId = `token-gloss-${safeId}`;

  return (
    <g transform={`translate(${actor.x},${cy}) rotate(${rot}) scale(${scale * levanta})`}>
      <defs>
        <clipPath id={clipId}>
          <circle r="2.2" />
        </clipPath>
        {/* Brillo del imán: reflejo radial en la esquina — el mismo del disco
            de la pizarra física (circle at 32% 28%, blanco 34% → nada). */}
        <radialGradient id={glossId} cx="32%" cy="28%" r="52%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
          <stop offset="46%" stopColor="#ffffff" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {isSelected && (
        <circle
          r="2.95"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="0.32"
          strokeDasharray="0.9 0.55"
        />
      )}

      {/* Sombra: al despegarse, se SEPARA y crece (el imán levita del tablero) */}
      {levita ? (
        <ellipse cx="0.5" cy="1.05" rx="2.75" ry="2.5" fill="rgba(0,0,0,0.42)" />
      ) : (
        <ellipse cx="0" cy="0.58" rx="2.35" ry="2.18" fill="rgba(0,0,0,0.34)" />
      )}

      <g clipPath={`url(#${clipId})`}>
        <rect x="-2.4" y="-2.4" width="4.8" height="4.8" fill={primaryHex} />
        {pattern === "stripes" && (
          <>
            <rect x="-1.65" y="-2.4" width="0.72" height="4.8" fill={secondaryHex} />
            <rect x="-0.36" y="-2.4" width="0.72" height="4.8" fill={secondaryHex} />
            <rect x="0.93" y="-2.4" width="0.72" height="4.8" fill={secondaryHex} />
          </>
        )}
        <circle r="2.2" fill={`url(#${glossId})`} />
      </g>

      <circle
        r="2.28"
        fill="none"
        stroke={isSelected ? "#38bdf8" : "#0f172a"}
        strokeWidth={isSelected ? "0.42" : "0.28"}
      />
      <circle
        r="1.96"
        fill="none"
        stroke="rgba(255,255,255,0.68)"
        strokeWidth="0.18"
      />

      {dorsal && (
        <text
          x="0"
          y="0.56"
          textAnchor="middle"
          fontSize={dorsal.length > 2 ? "1.32" : dorsal.length === 2 ? "1.62" : "1.82"}
          fontWeight="900"
          letterSpacing="-0.03"
          fill={textColor}
          stroke={textStroke}
          strokeWidth={isLight && pattern === "solid" ? "0.18" : "0.34"}
          paintOrder="stroke"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {dorsal}
        </text>
      )}
      {sublabel && (
        <text
          x="0"
          y="3.7"
          textAnchor="middle"
          fontSize="1.08"
          fontWeight="800"
          fill="#ffffff"
          stroke="rgba(15,23,42,0.9)"
          strokeWidth="0.26"
          paintOrder="stroke"
        >
          {sublabel}
        </text>
      )}
    </g>
  );
}
