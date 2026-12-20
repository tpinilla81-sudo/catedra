export interface PhaseSubtaskDef {
  id: string;
  name: string;
  groupKey: string;
  groupLabel: string;
  sortOrder: number;
}

export interface PhaseOrganizationDef {
  phaseKey: string;
  label: string;
  aliases: ReadonlyArray<string>;
  groups: ReadonlyArray<{
    groupKey: string;
    groupLabel: string;
    items: ReadonlyArray<{ id: string; name: string }>;
  }>;
}

export const PHASE_ORGANIZATIONS: ReadonlyArray<PhaseOrganizationDef> = [
  {
    phaseKey: "OFFENSIVE",
    label: "Fase Ofensiva",
    aliases: ["fase_ofensiva", "ofensiva", "ataque"],
    groups: [
      {
        groupKey: "JUEGOS_DE_POSICION",
        groupLabel: "Juegos de posición",
        items: [
          { id: "off-pos-ubicacion-ocupacion-espacial", name: "Tareas de ubicación y ocupación espacial" },
          { id: "off-pos-relaciones-posicionales", name: "Tareas de establecimiento de relaciones posicionales" },
          { id: "off-pos-movilidad-reorganizacion", name: "Tareas de movilidad y reorganización posicional" },
          { id: "off-pos-progresion-superacion-lineas", name: "Tareas de progresión y superación de líneas" },
          { id: "off-pos-ocupacion-zonas-finalizacion", name: "Tareas de ocupación y organización en zonas de finalización" },
          { id: "off-pos-generacion-ventajas", name: "Tareas de generación y aprovechamiento de ventajas" },
          { id: "off-pos-equilibrio-ofensivo", name: "Tareas de mantenimiento del equilibrio ofensivo" },
          { id: "off-pos-reproduccion-modelo-ofensivo", name: "Tareas de reproducción del modelo ofensivo" },
        ],
      },
      {
        groupKey: "JUEGOS_DE_POSESION",
        groupLabel: "Juegos de posesión",
        items: [
          { id: "off-pes-conservacion-basica", name: "Conservación básica" },
          { id: "off-pes-conservacion-colectiva", name: "Conservación colectiva" },
          { id: "off-pes-conservacion-superioridad", name: "Conservación con superioridad" },
          { id: "off-pes-conservacion-espacial", name: "Conservación espacial" },
          { id: "off-pes-conservacion-posicional", name: "Conservación posicional" },
          { id: "off-pes-conservacion-progresion", name: "Conservación y progresión" },
          { id: "off-pes-conservacion-profundidad", name: "Conservación y profundidad" },
          { id: "off-pes-conservacion-finalizacion", name: "Conservación y finalización" },
          { id: "off-pes-conservacion-transicion", name: "Conservación y transición" },
        ],
      },
      {
        groupKey: "JUEGOS_DE_PROGRESION",
        groupLabel: "Juegos de progresión",
        items: [
          { id: "off-prg-conservacion-circulacion", name: "Tareas de conservación y circulación" },
          { id: "off-prg-superacion-lineas", name: "Tareas de superación de líneas" },
          { id: "off-prg-progresion-vertical", name: "Tareas de progresión vertical" },
          { id: "off-prg-progresion-espacios", name: "Tareas de progresión por los espacios" },
          { id: "off-prg-progresion-oposicion", name: "Tareas de progresión ante oposición" },
          { id: "off-prg-aplicacion-modelo-juego", name: "Tareas de aplicación al modelo de juego" },
        ],
      },
      {
        groupKey: "JUEGOS_DE_FINALIZACION",
        groupLabel: "Juegos de finalización",
        items: [
          { id: "off-fin-analitica", name: "Tareas de finalización analítica" },
          { id: "off-fin-oposicion-pasiva-condicionada", name: "Tareas de finalización con oposición pasiva o condicionada" },
          { id: "off-fin-oposicion-activa", name: "Tareas de finalización con oposición activa" },
          { id: "off-fin-situaciones-combinativas", name: "Tareas de finalización en situaciones combinativas" },
          { id: "off-fin-contextualizadas-juego", name: "Tareas de finalización contextualizadas en el juego" },
        ],
      },
    ],
  },
  {
    phaseKey: "OFFENSIVE_TRANSITION",
    label: "Transición Ofensiva",
    aliases: ["transicion_ofensiva", "contraataque"],
    groups: [
      {
        groupKey: "TRANS_OF_SALIDA",
        groupLabel: "Primer pase y salida",
        items: [
          { id: "tof-primer-pase-vertical", name: "Primer pase vertical tras robo" },
          { id: "tof-desmarque-ruptura", name: "Desmarques de ruptura a la espalda" },
        ],
      },
      {
        groupKey: "TRANS_OF_FINALIZACION",
        groupLabel: "Ataque rápido y finalización",
        items: [
          { id: "tof-superioridad-numerica", name: "Conducción y superioridad numérica" },
          { id: "tof-finalizacion-transicion", name: "Finalización en transición" },
        ],
      },
    ],
  },
  {
    phaseKey: "DEFENSIVE",
    label: "Fase Defensiva",
    aliases: ["fase_defensiva", "defensiva", "repliegue"],
    groups: [
      {
        groupKey: "DEF_BLOQUES",
        groupLabel: "Organización de bloque y vigilancias",
        items: [
          { id: "def-bloque-alto-presion", name: "Presión alta y orientación del robo" },
          { id: "def-bloque-medio-bajo", name: "Basculación y compactación de líneas" },
          { id: "def-vigilancias-ofensivas", name: "Vigilancias defensivas y coberturas" },
        ],
      },
      {
        groupKey: "DEF_AREA",
        groupLabel: "Defensa de área y duelos",
        items: [
          { id: "def-duelos-1v1", name: "Duelos 1v1 y temporizaciones" },
          { id: "def-defensa-centro-remate", name: "Defensa del centro lateral y remate" },
        ],
      },
    ],
  },
  {
    phaseKey: "DEFENSIVE_TRANSITION",
    label: "Transición Defensiva",
    aliases: ["transicion_defensiva", "reaccion_perdida"],
    groups: [
      {
        groupKey: "TRANS_DEF_REACCION",
        groupLabel: "Reacción tras pérdida",
        items: [
          { id: "tdf-contrapresion-5s", name: "Contrapresión inmediata (regla de 5s)" },
          { id: "tdf-cierre-carriles", name: "Cierre de carriles centrales y pase interior" },
          { id: "tdf-repliegue-intensivo", name: "Repliegue intensivo y balance defensivo" },
        ],
      },
    ],
  },
  {
    phaseKey: "SET_PIECE",
    label: "Balón Parado (ABP)",
    aliases: ["abp", "balon_parado", "estrategia"],
    groups: [
      {
        groupKey: "ABP_OFENSIVO",
        groupLabel: "ABP Ofensivo",
        items: [
          { id: "abp-corners-ofensivos", name: "Córners ofensivos y bloqueos" },
          { id: "abp-faltas-laterales-frontales", name: "Faltas laterales y frontales" },
        ],
      },
      {
        groupKey: "ABP_DEFENSIVO",
        groupLabel: "ABP Defensivo",
        items: [
          { id: "abp-corners-defensivos", name: "Córners defensivos (zona / mixta)" },
          { id: "abp-faltas-defensivas", name: "Faltas defensivas y barrera" },
        ],
      },
    ],
  },
];

export function normalizePhaseKey(raw: string): string {
  const upper = raw.trim().toUpperCase();
  const lower = raw.trim().toLowerCase();
  for (const org of PHASE_ORGANIZATIONS) {
    if (org.phaseKey === upper || org.aliases.includes(lower)) {
      return org.phaseKey;
    }
  }
  return upper;
}

export function getPhaseOrganization(rawPhase: string): PhaseOrganizationDef | undefined {
  const key = normalizePhaseKey(rawPhase);
  return PHASE_ORGANIZATIONS.find((o) => o.phaseKey === key);
}
