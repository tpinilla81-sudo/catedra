// ============================================================================
// PIZARRA DE ESTADÍSTICA — taxonomía del registro de acciones de partido
// ----------------------------------------------------------------------------
// Indicaciones del míster (doc ESTADISTICA + captura del mock de registro):
//   · Una acción puede incluir DOS O MÁS botones: «Pérdida - Error de decisión
//     - Zona 6». El primer clic REGISTRA (acciones puntuales, sin tiempo de
//     inicio ni fin); los demás botones COMPLETAN esa misma fila.
//   · Los botones GRISES son acciones principales; el resto, complementos.
//   · Las zonas del campo van NUMERADAS (1-16) para no estorbar la vista.
//   · Los botones amarillos de jugador son LIBRES: el entrenador teclea los
//     dorsales de su plantilla.
//   · Con el registro filtrado (p. ej. todas las recuperaciones): HEAT MAP =
//     matices de color en el campo · GRÁFICOS = paneles del partido.
// Compartido por la API (/api/estadistica/acciones) y la pizarra cliente.
// ============================================================================

/** Acciones principales (botones GRISES del mock, columnas 1 y 3) */
export const ACCIONES_PRINCIPALES = [
  { code: "DUELOS", label: "Duelos" },
  { code: "TIROS", label: "Tiros" },
  { code: "BALON_AEREO", label: "Balón aéreo" },
  { code: "CENTROS", label: "Centros laterales" },
  { code: "ATAQUES", label: "Ataques" },
  { code: "PERDIDAS", label: "Pérdidas" },
  { code: "RECUPERACIONES", label: "Recuperaciones" },
  { code: "GOLES", label: "Goles" },
] as const;

/**
 * Complementos (botones BLANCOS del mock, columna 2, más los dos errores que
 * el propio doc del míster usa como «Pérdida - Error de decisión»). Los
 * errores marcan `causa: true` → van en la columna «Más acciones · causa»
 * pero pintados BLANCOS como los demás complementos (el míster pidió
 * quitarles el gris). Todos FUNCIONAN como complementos: adjuntan la causa a
 * la fila abierta. Si no hay fila abierta, registran una fila propia
 * (también son hechos de juego).
 */
export const COMPLEMENTOS = [
  { code: "GANADOS", label: "Ganados", causa: false },
  { code: "PERDIDOS", label: "Perdidos", causa: false },
  { code: "FAVOR", label: "Favor", causa: false },
  { code: "CONTRA", label: "Contra", causa: false },
  { code: "IZQUIERDA", label: "Izquierda", causa: false },
  { code: "DERECHA", label: "Derecha", causa: false },
  { code: "CENTRO", label: "Centro", causa: false },
  { code: "ERROR_EJECUCION", label: "Error ejecución", causa: true },
  { code: "ERROR_DECISION", label: "Error decisión", causa: true },
] as const;

/** Tramos de partido del mock (los descuentos se marcan a mano) */
export const PERIODOS = [
  { code: "0-15", label: "0 A 15" },
  { code: "16-30", label: "16 A 30" },
  { code: "31-45", label: "31 A 45" },
  { code: "46-60", label: "46 A 60" },
  { code: "61-75", label: "61 A 75" },
  { code: "76-90", label: "76 A 90" },
  { code: "D1", label: "DESCUENTO 1" },
  { code: "D2", label: "DESCUENTO 2" },
] as const;

/** Zonas numeradas del campo: 4 columnas × 4 filas, ataque hacia arriba (mock del míster) */
export const ZONAS_TOTAL = 16;

/**
 * Botones amarillos de jugador: 16 como el mock de los borrones del míster —
 * los 4 primeros nacen escritos (1-4) y los 12 siguientes quedan LIBRES en
 * blanco para que cada uno les ponga sus dorsales (Editar nº / Plantilla).
 */
export const MAX_JUGADORES = 16;

export type AccionCode = (typeof ACCIONES_PRINCIPALES)[number]["code"];
export type ComplementoCode = (typeof COMPLEMENTOS)[number]["code"];
export type PeriodoCode = (typeof PERIODOS)[number]["code"];

const CODIGOS_ACCION = new Set<string>(ACCIONES_PRINCIPALES.map((a) => a.code));
const CODIGOS_COMPLEMENTO = new Set<string>(COMPLEMENTOS.map((c) => c.code));
const CODIGOS_PERIODO = new Set<string>(PERIODOS.map((p) => p.code));

const LABELS = new Map<string, string>(
  [...ACCIONES_PRINCIPALES, ...COMPLEMENTOS].map((a) => [a.code, a.label]),
);

/** Etiqueta legible de un código (soporta códigos históricos raros) */
export function labelDe(code: string): string {
  return LABELS.get(code) ?? code;
}

export function esAccionPrincipal(code: string): boolean {
  return CODIGOS_ACCION.has(code);
}

export function esComplemento(code: string): boolean {
  return CODIGOS_COMPLEMENTO.has(code);
}

export function esPeriodoValido(code: string): boolean {
  return CODIGOS_PERIODO.has(code);
}

export function esEquipoValido(equipo: string): boolean {
  return equipo === "A" || equipo === "R";
}

/** Tramo de partido automático según el minuto del crono (D1/D2 a mano) */
export function periodoPorMinuto(minuto: number): string | null {
  if (!Number.isFinite(minuto)) return null;
  const m = Math.max(0, Math.floor(minuto));
  if (m <= 15) return "0-15";
  if (m <= 30) return "16-30";
  if (m <= 45) return "31-45";
  if (m <= 60) return "46-60";
  if (m <= 75) return "61-75";
  if (m <= 90) return "76-90";
  return "D2";
}

/**
 * Línea del REGISTRO DE ACCIONES con el formato EXACTO del mock:
 * «Duelos - Ganados - Zona 4 - Jugador 5» · «Perdida - Error de decisión - Zona 6».
 */
export function lineaRegistro(a: {
  accion: string;
  extras: string[];
  zona: number | null;
  jugador: number | null;
}): string {
  const partes: string[] = [labelDe(a.accion)];
  for (const c of a.extras) partes.push(labelDe(c));
  if (a.zona != null) partes.push(`Zona ${a.zona}`);
  if (a.jugador != null) partes.push(`Jugador ${a.jugador}`);
  return partes.join(" - ");
}

/** CRONO con el formato del mock: 00:00:00 (hh:mm:ss) */
export function cronoTexto(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${dos(hh)}:${dos(mm)}:${dos(ss)}`;
}

// ---------------------------------------------------------------------------
// DTO compartido servidor ↔ cliente
// ---------------------------------------------------------------------------

export type StatActionDTO = {
  id: string;
  equipo: string | null;
  accion: string;
  extras: string[];
  zona: number | null;
  jugador: number | null;
  periodo: string | null;
  minuto: number | null;
  createdAt: string;
};

type RowStatAction = {
  id: string;
  equipo: string | null;
  accion: string;
  extras: unknown;
  zona: number | null;
  jugador: number | null;
  periodo: string | null;
  minuto: number | null;
  createdAt: Date;
};

/** Serializa una fila Prisma → DTO (extras siempre array de strings limpio) */
export function serializarAccion(row: RowStatAction): StatActionDTO {
  const extras = Array.isArray(row.extras)
    ? (row.extras.filter((c) => typeof c === "string") as string[])
    : [];
  return {
    id: row.id,
    equipo: row.equipo,
    accion: row.accion,
    extras,
    zona: row.zona,
    jugador: row.jugador,
    periodo: row.periodo,
    minuto: row.minuto,
    createdAt: row.createdAt.toISOString(),
  };
}
