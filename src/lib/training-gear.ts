// ============================================================================
// PILAR 1 · HERRAMIENTAS DEL ENTRENAMIENTO (material con cantidades)
// ----------------------------------------------------------------------------
// Petición del míster: «poner herramientas como conos, vallas, balones,
// picas, escaleras, todo lo necesario para poder configurar una tarea de
// entrenamiento de un equipo». Catálogo único compartido por el editor
// (paleta con cantidades), la API (validación) y las tarjetas (chips).
// La tarea guarda [{code, qty}]: código del catálogo + cantidad 1-99.
// ============================================================================

export const TRAINING_GEAR = [
  { value: "CONOS", label: "Conos" },
  { value: "VALLAS", label: "Vallas" },
  { value: "BALONES", label: "Balones" },
  { value: "PICAS", label: "Picas" },
  { value: "ESCALERA", label: "Escalera de coordinación" },
  { value: "AROS", label: "Aros" },
  { value: "PETOS", label: "Petos" },
  { value: "BALIZAS", label: "Balizas" },
  { value: "PORTERIAS", label: "Porterías plegables" },
  { value: "MANIQUIES", label: "Maniquíes" },
  { value: "CUERDAS", label: "Cuerdas" },
  { value: "COLCHONETAS", label: "Colchonetas" },
] as const;

export type GearValue = (typeof TRAINING_GEAR)[number]["value"];

export const TRAINING_GEAR_VALUES: string[] = TRAINING_GEAR.map((g) => g.value);

/** Una herramienta de la tarea: código del catálogo + cantidad. */
export type TaskEquipment = { code: string; qty: number };

/** Etiqueta legible de un código (soporta códigos históricos raros). */
export function gearLabel(code: string): string {
  return TRAINING_GEAR.find((g) => g.value === code)?.label ?? code;
}

/** Chips «Conos ×20» para tarjetas, resumen del editor y buscador. */
export function equipmentChips(equipment: TaskEquipment[]): string[] {
  return equipment.map((e) => `${gearLabel(e.code)} ×${e.qty}`);
}

/** Valida y normaliza el material que llega (editor / API / BD).
 *  · undefined / null → [] (crear sin material: cero fricción)
 *  · array válido → [{code, qty}] deduplicado en ORDEN DEL CATÁLOGO
 *  · cualquier cosa malformada → null (la API responde 400) */
export function normalizeEquipment(raw: unknown): TaskEquipment[] | null {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) return null;
  if (raw.length > TRAINING_GEAR.length) return null;
  const byCode = new Map<string, number>();
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const code = typeof (item as { code?: unknown }).code === "string" ? (item as { code: string }).code : "";
    const qtyRaw = (item as { qty?: unknown }).qty;
    if (!TRAINING_GEAR_VALUES.includes(code)) return null;
    const qty = typeof qtyRaw === "number" ? Math.round(qtyRaw) : Number(qtyRaw);
    if (!Number.isFinite(qty) || qty < 1 || qty > 99) return null;
    // Deduplicado: si el mismo código llega dos veces, se queda la última.
    byCode.set(code, qty);
  }
  // Orden del catálogo: la UI nunca desordena la paleta.
  return TRAINING_GEAR.filter((g) => byCode.has(g.value)).map((g) => ({
    code: g.value,
    qty: byCode.get(g.value) as number,
  }));
}
