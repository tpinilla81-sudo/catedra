export type PositionCode =
  | "POR"
  | "LTD"
  | "LTI"
  | "DFC"
  | "CAR_D"
  | "CAR_I"
  | "MCD"
  | "PD"
  | "PO"
  | "MC"
  | "MCO"
  | "MD"
  | "MI"
  | "ED"
  | "EI"
  | "DC";

export type PositionZone = "porteria" | "defensa" | "mediocampo" | "ataque";

export interface PositionMeta {
  code: PositionCode;
  short: string;
  label: string;
  zone: PositionZone;
  aliases: ReadonlyArray<string>;
}

export const POSITIONS_META: ReadonlyArray<PositionMeta> = [
  { code: "POR", short: "POR", label: "Portero", zone: "porteria", aliases: ["gk", "portero", "arquero"] },
  { code: "LTD", short: "LTD", label: "Lateral derecho", zone: "defensa", aliases: ["rb", "ld", "lateral derecho"] },
  { code: "LTI", short:
