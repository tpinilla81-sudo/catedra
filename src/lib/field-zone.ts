// ============================================================================
// PILAR 2 · ZONA DEL CAMPO DE LAS TAREAS
// ----------------------------------------------------------------------------
// El míster pidió que toda tarea declare, además de sus medidas, EN QUÉ ZONA
// del campo se hace — y que el vídeo de la tarea sea real, grabado en esos
// metros. Taxonomía única compartida por editor, API y tarjetas.
// ============================================================================

export const FIELD_ZONES = [
  { value: "TODO_EL_CAMPO", label: "Todo el campo", hint: "Ocupa todo el ancho y largo" },
  { value: "MEDIO_CAMPO", label: "Medio campo", hint: "Zona central" },
  { value: "CAMPO_PROPIO", label: "Campo propio", hint: "Mitad defensiva" },
  { value: "CAMPO_RIVAL", label: "Campo rival", hint: "Mitad ofensiva" },
  { value: "TRES_CUARTOS", label: "Tres cuartos", hint: "Zona de creación" },
  { value: "AREA_PROPIA", label: "Área propia", hint: "Zona de acabado rival" },
  { value: "AREA_RIVAL", label: "Área rival", hint: "Zona de acabado propio" },
  { value: "BANDA_IZQUIERDA", label: "Banda izquierda", hint: "Carril izquierdo" },
  { value: "BANDA_DERECHA", label: "Banda derecha", hint: "Carril derecho" },
  { value: "CARRIL_CENTRAL", label: "Carril central", hint: "Por dentro" },
  { value: "CAMPO_EN_BLANCO", label: "Campo en blanco", hint: "Sin porterías ni líneas de medio campo" },
] as const;

export type FieldZoneValue = (typeof FIELD_ZONES)[number]["value"];

export const FIELD_ZONE_VALUES: string[] = FIELD_ZONES.map((z) => z.value);

export const FIELD_ZONE_DEFAULT: FieldZoneValue = "TODO_EL_CAMPO";

/** Región que DIBUJA el mini-campo del editor para cada zona (porcentajes
 *  left/top/width/height del dibujo).
 *  Vista del mini-campo: campo PROPIO a la IZQUIERDA y ataque hacia la
 *  derecha (misma convención que la pizarra de preparación del partido) —
 *  parado en tu propia portería mirando al rival, tu izquierda es la banda
 *  superior del dibujo. El "tres cuartos" es la zona de creación entre el
 *  medio campo y el área rival. */
export type FieldZoneRect = { left: number; top: number; width: number; height: number };

export const FIELD_ZONE_RECTS: Record<FieldZoneValue, FieldZoneRect> = {
  TODO_EL_CAMPO: { left: 0, top: 0, width: 100, height: 100 },
  MEDIO_CAMPO: { left: 30, top: 0, width: 40, height: 100 },
  CAMPO_PROPIO: { left: 0, top: 0, width: 50, height: 100 },
  CAMPO_RIVAL: { left: 50, top: 0, width: 50, height: 100 },
  TRES_CUARTOS: { left: 50, top: 0, width: 34, height: 100 },
  AREA_PROPIA: { left: 0, top: 25, width: 16, height: 50 },
  AREA_RIVAL: { left: 84, top: 25, width: 16, height: 50 },
  BANDA_IZQUIERDA: { left: 0, top: 0, width: 100, height: 32 },
  BANDA_DERECHA: { left: 0, top: 68, width: 100, height: 32 },
  CARRIL_CENTRAL: { left: 0, top: 32, width: 100, height: 36 },
  // CAMPO EN BLANCO: el mini-campo NO dibuja nada (fieldZoneRect devuelve null).
  // El rectángulo 0×0 solo existe para mantener el Record exhaustivo.
  CAMPO_EN_BLANCO: { left: 0, top: 0, width: 0, height: 0 },
};

/** Región del dibujo para una zona guardada (valores históricos raros → todo).
 *  Devuelve null SOLO para CAMPO_EN_BLANCO → el editor no pinta overlay. */
export function fieldZoneRect(value: string | null | undefined): FieldZoneRect | null {
  if (value === "CAMPO_EN_BLANCO") return null;
  return FIELD_ZONE_RECTS[(value ?? "") as FieldZoneValue] ?? FIELD_ZONE_RECTS.TODO_EL_CAMPO;
}

/** Etiqueta legible de una zona guardada (soporta valores históricos raros). */
export function fieldZoneLabel(value: string | null | undefined): string {
  if (!value) return "Sin zona";
  return FIELD_ZONES.find((z) => z.value === value)?.label ?? value;
}
