// ============================================================================
// IMPORTACIÓN DEL CALENDARIO DE TEMPORADA DESDE PDF (míster 23-12-2026)
// ----------------------------------------------------------------------------
// «EN PARTIDOS METER OPCION PARA METER, INCORPORAR, SUBIR CON UN PDF EL
// CALENDARIO DE PARTIDOS, ENTRENAMIENTOS, PARTIDOS DE PRETEMPORADA,
// AMISTOSOS ETC. LOS PARTIDOS LO COGE DE AHÍ, ESE CALENDARIO ESTARA EN UNA
// VENTANA EMERGENTE».
//
// Este módulo pide a Gemini (mismo camino que el importador de tareas:
// PDF inline + respuesta JSON estricta) la LISTA DE EVENTOS del calendario
// de temporada: partidos de liga, copa, pretemporada, amistosos, torneos y
// también los entrenamientos. La normalización es HYPER-ESTRICTA, misma
// filosofía que task-pdf-import.ts: cualquier fila dudosa se descarta
// (jamás se inventa un evento), las fechas se recalan a ISO YYYY-MM-DD, las
// horas a HH:mm con valores por defecto razonables, y los duplicados (dentro
// del PDF o contra lo ya guardado, eso lo decide el persist) se saltan.
// Sin este archivo no hay calendario; sin eventos válidos, la ventana
// emergente queda como está y NADA se rompe.
// ============================================================================

export type EventoTipo = "PARTIDO" | "ENTRENAMIENTO";

export interface EventoCalendarioImportado {
  /** Fecha ISO "YYYY-MM-DD" (ya validada como fecha real). */
  fecha: string;
  /** Hora "HH:mm" (con default por tipo si el PDF no la trae). */
  hora: string;
  /** true = el PDF traía hora explícita; false = se aplicó el default. */
  horaExplicita: boolean;
  tipo: EventoTipo;
  /** Título del evento ya limpio (≤80 chars): «vs Atlético Madrid» / «Entrenamiento · Táctica». */
  titulo: string;
  /** Solo PARTIDO: nombre del rival limpio (para Match.opponent). */
  oponente: string | null;
  /** Solo PARTIDO: true = en casa (default), false = fuera. */
  enCasa: boolean;
  /** «Jornada 5», «Amistoso», «Pretemporada», «Copa»... (≤60 chars). */
  etiqueta: string | null;
  /** Campo / estadio / ciudad (≤120 chars). */
  lugar: string | null;
  /** Nota libre del calendario (≤200 chars). */
  notas: string | null;
}

export interface CalendarioExtraido {
  eventos: EventoCalendarioImportado[];
  /** Filas del PDF ignoradas por fecha/hora inválida, título vacío o duplicadas. */
  descartados: number;
}

const MAX_EVENTOS = 300;
const MAX_TITULO = 80;
const MAX_ETIQUETA = 60;
const MAX_LUGAR = 120;
const MAX_NOTAS = 200;

/** Hora por defecto si el calendario no la trae: partido al mediodía, entreno por la mañana. */
export const HORA_DEFECTO: Record<EventoTipo, string> = {
  PARTIDO: "12:00",
  ENTRENAMIENTO: "10:00",
};

export function buildCalendarPdfExtractionPrompt(fileName: string): string {
  return [
    "Eres el secretario técnico de un club de fútbol. Extrae TODOS los eventos del calendario de temporada presente en el documento PDF adjunto (partidos de liga, copa, pretemporada, amistosos, torneos y también entrenamientos).",
    `Archivo: ${fileName}`,
    "Devuelve ÚNICAMENTE un JSON válido con la estructura:",
    '{ "eventos": [ { "fecha": "2026-09-13", "hora": "12:00", "tipo": "PARTIDO", "titulo": "vs Atlético Madrid", "etiqueta": "Jornada 3", "enCasa": true, "lugar": "Campo municipal", "notas": null }, { "fecha": "2026-09-16", "hora": "18:30", "tipo": "ENTRENAMIENTO", "titulo": "Entrenamiento · Táctica", "etiqueta": "MD-2", "enCasa": null, "lugar": null, "notas": null } ] }',
    "Reglas estrictas:",
    "1. fecha SIEMPRE en formato ISO YYYY-MM-DD. Si el PDF usa 13/9/26 o 13-9-26, resuélvelo a ISO (los años de 2 dígitos son 20XX). Si una fila no tiene fecha legible, IGNÓRALA — jamás la inventes.",
    "2. hora en formato HH:mm (24h). Si la fila no trae hora, pon null — no la inventes.",
    "3. tipo: «PARTIDO» para cualquier encuentro (liga, jornada, copa, pretemporada, amistoso, torneo, scrimmage) y «ENTRENAMIENTO» para las sesiones de entrenamiento (entreno, sesión, gimnasio, RMS).",
    "4. titulo: para partidos «vs Nombre del rival» con el nombre EXACTO del rival tal como aparece; para entrenamientos un título corto («Entrenamiento · Táctica aplicada», «Entrenamiento · Recuperación»).",
    "5. etiqueta: la competición o contexto si aparece («Jornada 5», «Amistoso», «Pretemporada», «Copa», «MD-3»); null si no aparece.",
    "6. enCasa: true si el partido es LOCAL (casa, (C), Local), false si es FUERA (fuera, (F), @); null si no se sabe. En entrenamientos null.",
    "7. lugar: campo/estadio/ciudad si aparece; null si no. notas: cualquier aclaración útil (viaje, convocatoria); null si no.",
    "8. No dupliques filas y respeta el orden del calendario. Máximo 300 eventos.",
    "9. Si el PDF NO es un calendario de temporada (no hay filas con fechas), devuelve { \"eventos\": [] } — jamás fabriques eventos.",
  ].join("\n");
}

// ---------------------------------------------------------------------------
// UTILIDADES DE NORMALIZACIÓN (todo acotado, nada explota con datos raros)
// ---------------------------------------------------------------------------

function limpiar(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  return v.replace(/\s+/g, " ").trim().slice(0, max);
}

/** Días que tiene un mes (con bisiesto). */
function diasDeMes(anio: number, mes: number): number {
  if (mes === 2) {
    const bisiesto = (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
    return bisiesto ? 29 : 28;
  }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1] ?? 30;
}

function isoDe(anio: number, mes: number, dia: number): string | null {
  if (mes < 1 || mes > 12 || dia < 1) return null;
  if (dia > diasDeMes(anio, mes)) return null;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${anio}-${p(mes)}-${p(dia)}`;
}

/**
 * Fecha del PDF → ISO "YYYY-MM-DD". Acepta "2026-09-13", "2026/09/13",
 * "13/09/2026", "13-09-26", "13.09.2026". Año a 2 dígitos = 20XX.
 * Cualquier otra cosa → null (la fila se descarta, jamás se inventa).
 */
export function parseFechaISO(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();

  // ISO directo: YYYY-MM-DD o YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    return isoDe(Number(m[1]), Number(m[2]), Number(m[3]));
  }

  // Europeo: DD/MM/YYYY, DD-MM-YY, DD.MM.YYYY (el día va primero en España)
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    let anio = Number(m[3]);
    if (anio < 100) anio += 2000;
    if (anio < 1990 || anio > 2100) return null;
    const dia = Number(m[1]);
    const mes = Number(m[2]);
    // Día primero; si viene invertido (12/09/2026 vs 09/12/2026) y el
    // primero no cabe de día pero sí de mes, se recoloca.
    if (dia > 12 && mes <= 12) return isoDe(anio, mes, dia);
    if (mes > 12 && dia <= 12) return isoDe(anio, dia, mes);
    return isoDe(anio, mes, dia);
  }

  return null;
}

/** Hora del PDF → "HH:mm" o null. Acepta "12:00", "9:30", "18.45", "20h45". */
export function parseHora(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  let m = s.match(/^(\d{1,2})\s*[:.hH]\s*(\d{1,2})$/);
  if (!m) m = s.match(/^(\d{1,2})\s*[:.hH]\s*(\d{2}):\d{2}$/);
  if (m) {
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h > 23 || min > 59) return null;
    const p = (n: number) => String(n).padStart(2, "0");
    return `${p(h)}:${p(min)}`;
  }
  return null;
}

function textoTipo(v: unknown): string {
  return typeof v === "string" ? v.trim().toLowerCase() : "";
}

/** Tipo del evento: lo dice la IA, con fallback por palabras del título. */
export function normalizaTipo(v: unknown, titulo: string): EventoTipo {
  const t = textoTipo(v);
  if (/entre|sesi|train|gym|rms|fuerza|activa/i.test(t)) return "ENTRENAMIENTO";
  if (/partido|match|jornada|amist|copa|liga|pretem|torneo|encuentro|scrimmage|ronda|final|derbi/i.test(t)) {
    return "PARTIDO";
  }
  // Sin tipo reconocible: el título manda («Entrenamiento...» vs lo demás).
  if (/entrena|sesi|gym|rms|activa/i.test(titulo)) return "ENTRENAMIENTO";
  return "PARTIDO";
}

const PREFIJOS_RIVAL = /^(?:vs\.?|v\.?|contra|contra:|c\.|@)\s*/i;

/** «vs Atlético Madrid» → «Atlético Madrid»; devuelve null si no queda nada útil. */
export function oponenteDeTitulo(titulo: string): string | null {
  let s = titulo.trim().replace(PREFIJOS_RIVAL, "");
  s = s
    .replace(/\s*[—–-]\s*(?:fuera|casa|local|visitante)\s*$/i, "")
    .replace(/\s*[([]\s*(?:fuera|f|c|casa|local|visitante)\s*[)\]]\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length < 2) return null;
  return s.slice(0, MAX_TITULO);
}

/** enCasa: la palabra del PDF manda («(F)», «fuera», «@»...), default casa. */
export function detectaEnCasa(rawEnCasa: unknown, titulo: string): boolean {
  if (rawEnCasa === true) return true;
  if (rawEnCasa === false) return false;
  const t = titulo.trim().toLowerCase();
  if (/^\s*@/.test(t)) return false;
  if (/\b(?:fuera|visitante)\b|\(\s*f\s*\)|\[\s*f\s*\]/i.test(t)) return false;
  if (/\b(?:local|casa)\b|\(\s*c\s*\)|\[\s*c\s*\]/i.test(t)) return true;
  return true;
}

/** Clave anti-duplicados: misma fecha + hora + tipo + título «igualito». */
function claveDedupe(e: EventoCalendarioImportado): string {
  const tituloNorm = e.titulo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
  return `${e.fecha}|${e.hora}|${e.tipo}|${tituloNorm}`;
}

/** Una fila cruda del JSON de Gemini → evento normalizado (o null si se descarta). */
export function normalizeEventoExtraido(raw: unknown): EventoCalendarioImportado | null {
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;

  const fecha = parseFechaISO(o.fecha ?? o.date ?? o.dia);
  if (!fecha) return null;

  const horaCruda = parseHora(o.hora ?? o.time ?? o.horaInicio);
  const tipoCrudo = normalizaTipo(o.tipo ?? o.type, limpiar(o.titulo ?? o.title, MAX_TITULO));
  const hora = horaCruda ?? HORA_DEFECTO[tipoCrudo];
  const horaExplicita = horaCruda !== null;

  const titulo = limpiar(o.titulo ?? o.title, MAX_TITULO);
  if (titulo.length < 2) return null;

  const tipo = tipoCrudo;
  const evento: EventoCalendarioImportado = {
    fecha,
    hora,
    horaExplicita,
    tipo,
    titulo,
    oponente: null,
    enCasa: true,
    etiqueta: null,
    lugar: null,
    notas: null,
  };

  if (tipo === "PARTIDO") {
    const op = oponenteDeTitulo(limpiar(o.rival ?? o.oponente ?? o.opponent ?? titulo, MAX_TITULO));
    evento.oponente = op ?? titulo;
    evento.enCasa = detectaEnCasa(o.enCasa ?? o.en_casa ?? o.isHome ?? o.local, titulo);
  }

  const etiqueta = limpiar(o.etiqueta ?? o.label ?? o.competition ?? o.competicion, MAX_ETIQUETA);
  if (etiqueta) evento.etiqueta = etiqueta;

  const lugar = limpiar(o.lugar ?? o.location ?? o.campo ?? o.estadio, MAX_LUGAR);
  if (lugar) evento.lugar = lugar;

  const notas = limpiar(o.notas ?? o.notes, MAX_NOTAS);
  if (notas) evento.notas = notas;

  return evento;
}

/** Texto crudo de Gemini → calendario normalizado, sin duplicados y ordenado. */
export function parseGeminiCalendarResponse(rawText: string): CalendarioExtraido {
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsed = JSON.parse(cleaned) as Record<string, unknown>;
  const lista = Array.isArray(parsed.eventos)
    ? parsed.eventos
    : Array.isArray((parsed.calendario as Record<string, unknown> | undefined)?.eventos)
      ? ((parsed.calendario as Record<string, unknown>).eventos as unknown[])
      : [];

  const eventos: EventoCalendarioImportado[] = [];
  const vistas = new Set<string>();
  let descartados = 0;

  for (const raw of lista.slice(0, MAX_EVENTOS * 2)) {
    const evento = normalizeEventoExtraido(raw);
    if (!evento) {
      if (raw !== null && typeof raw === "object") descartados++;
      continue;
    }
    const clave = claveDedupe(evento);
    if (vistas.has(clave)) {
      descartados++;
      continue;
    }
    vistas.add(clave);
    eventos.push(evento);
    if (eventos.length >= MAX_EVENTOS) break;
  }

  eventos.sort((a, b) => {
    const fa = `${a.fecha}T${a.hora}`;
    const fb = `${b.fecha}T${b.hora}`;
    if (fa !== fb) return fa < fb ? -1 : 1;
    return a.tipo === b.tipo ? 0 : a.tipo === "ENTRENAMIENTO" ? -1 : 1;
  });

  return { eventos, descartados };
}

/** Rango legible para el resumen: «2026-08-15 → 2027-05-30» o null si vacío. */
export function rangoLegible(eventos: EventoCalendarioImportado[]): string | null {
  if (eventos.length === 0) return null;
  const primero = eventos[0];
  const ultimo = eventos[eventos.length - 1];
  return `${primero.fecha} → ${ultimo.fecha}`;
}
