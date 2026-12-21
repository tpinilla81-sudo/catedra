export const BOARD_TOOL_IDS = [
  "balones",
  "conos",
  "platillos",
  "vallas",
  "escalera",
  "picas",
  "aros",
  "balizas",
  "porterias_plegables",
  "maniquies",
  "cuerdas",
  "colchonetas",
] as const;

export type BoardToolId = (typeof BOARD_TOOL_IDS)[number];

export interface BoardToolSpec {
  id: BoardToolId;
  label: string;
  defaultQty: number;
  maxQty: number;
  relativeHeight: number;
}

export const BOARD_TOOLS: Record<BoardToolId, BoardToolSpec> = {
  balones: { id: "balones", label: "Balones", defaultQty: 1, maxQty: 20, relativeHeight: 0.13 },
  conos: { id: "conos", label: "Conos", defaultQty: 4, maxQty: 30, relativeHeight: 0.22 },
  platillos: { id: "platillos", label: "Platillos", defaultQty: 8, maxQty: 40, relativeHeight: 0.08 },
  vallas: { id: "vallas", label: "Vallas", defaultQty: 4, maxQty: 16, relativeHeight: 0.25 },
  escalera: { id: "escalera", label: "Escalera de coordinación", defaultQty: 1, maxQty: 6, relativeHeight: 0.19 },
  picas: { id: "picas", label: "Picas", defaultQty: 4, maxQty: 20, relativeHeight: 0.08 },
  aros: { id: "aros", label: "Aros", defaultQty: 4, maxQty: 20, relativeHeight: 0.16 },
  balizas: { id: "balizas", label: "Balizas", defaultQty: 4, maxQty: 20, relativeHeight: 0.45 },
  porterias_plegables: { id: "porterias_plegables", label: "Porterías plegables", defaultQty: 2, maxQty: 8, relativeHeight: 0.38 },
  maniquies: { id: "maniquies", label: "Maniquíes", defaultQty: 2, maxQty: 12, relativeHeight: 0.94 },
  cuerdas: { id: "cuerdas", label: "Cuerdas", defaultQty: 2, maxQty: 8, relativeHeight: 0.12 },
  colchonetas: { id: "colchonetas", label: "Colchonetas", defaultQty: 2, maxQty: 8, relativeHeight: 0.22 },
};

export const TRAINING_TOOLS = BOARD_TOOL_IDS.map((id) => BOARD_TOOLS[id].label);

export type ArrowStyleKind =
  | "solid"
  | "dashed"
  | "double"
  | "single-start"
  | "single-end"
  | "line"
  | "line-dashed"
  | "line-dotted";

export const ARROW_STYLE_OPTIONS: Array<{ id: ArrowStyleKind; label: string }> = [
  { id: "solid", label: "Continua" },
  { id: "dashed", label: "Discontinua" },
  { id: "double", label: "Doble flecha" },
  { id: "single-end", label: "Flecha fin" },
  { id: "single-start", label: "Flecha inicio" },
  // Rectas: línea pura SIN cabeza de flecha (petición del míster 21-12-2026:
  // «junto a las flechas, la opción de recta: continua, discontinua…»)
  { id: "line", label: "Recta" },
  { id: "line-dashed", label: "Recta discontinua" },
  { id: "line-dotted", label: "Recta punteada" },
];

/** Rectas (line / line-dashed / line-dotted): la línea NO lleva cabeza de flecha. */
export function isLineArrowStyle(style?: string | null): boolean {
  return style === "line" || style === "line-dashed" || style === "line-dotted";
}

export function isDashedArrowStyle(style?: string | null): boolean {
  return style === "dashed" || style === "line-dashed";
}

export function isDottedArrowStyle(style?: string | null): boolean {
  return style === "line-dotted";
}

/** strokeDasharray para el estilo dado; undefined = línea continua. */
export function arrowStyleDashArray(
  style: string | null | undefined,
  strokeWidth: number,
): string | undefined {
  const clean = (n: number) => Math.round(n * 100) / 100;
  if (isDashedArrowStyle(style)) return `${clean(strokeWidth * 2.6)} ${clean(strokeWidth * 1.8)}`;
  if (isDottedArrowStyle(style))
    return `${clean(Math.max(0.35, strokeWidth * 0.55))} ${clean(strokeWidth * 1.6)}`;
  return undefined;
}

export const ARROW_STROKE_WIDTHS = [0.55, 0.95, 1.45, 2.1] as const;
export type ArrowStrokeWidth = (typeof ARROW_STROKE_WIDTHS)[number];

export const DEFAULT_ARROW_STROKE_WIDTH: ArrowStrokeWidth = 0.95;

export function normalizeArrowStrokeWidth(width?: number | null): number {
  if (typeof width !== "number" || Number.isNaN(width)) return DEFAULT_ARROW_STROKE_WIDTH;
  return Math.min(3.2, Math.max(0.35, width));
}

export function resolveBoardToolId(input?: string | null): BoardToolId | null {
  if (!input) return null;
  const v = input.toLowerCase().trim();
  if (v.includes("peto")) return null;
  if (v === "balones" || v.includes("balon")) return "balones";
  if (v === "conos" || v.includes("cono")) return "conos";
  if (v === "platillos" || v.includes("platillo") || v.includes("cseta")) return "platillos";
  if (v === "vallas" || v.includes("valla")) return "vallas";
  if (v === "escalera" || v.includes("escalera")) return "escalera";
  if (v === "picas" || v.includes("pica")) return "picas";
  if (v === "aros" || v.includes("aro")) return "aros";
  if (v === "balizas" || v.includes("baliza") || v.includes("estaca")) return "balizas";
  if (v === "porterias_plegables" || v.includes("porter")) return "porterias_plegables";
  if (v === "maniquies" || v.includes("maniqu")) return "maniquies";
  if (v === "cuerdas" || v.includes("cuerda")) return "cuerdas";
  if (v === "colchonetas" || v.includes("colchoneta")) return "colchonetas";
  return null;
}
