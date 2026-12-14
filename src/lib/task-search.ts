// ============================================================================
// BUSCADOR INTELIGENTE DE LA BIBLIOTECA — ficha completa, multi-palabra, sin
// acentos, singular/plural y sinónimos de fútbol
// ----------------------------------------------------------------------------
// (míster 15-12-2026: «LA BÚSQUEDA TAMPOCO SI NO ES INTELIGENTE»)
// • Heno (texto buscable) de CADA tarea: título, objetivo, definición del
//   trabajo, comentarios del trabajo, TIPO oficial vigente (resuelto por
//   palabras clave si la fila no lo tuviera), sub-tarea del míster, etapas de
//   formación, reglas de provocación, puntos de co-achéo, materiales,
//   categorías Nivel 3 (nombre + bloque), subprincipios de sus recetas,
//   fases, intensidad, origen, zona del campo, notas de espacio y autora.
//   Buscar «conservacion» encuentra las tareas de Juegos de conservación
//   aunque el título no lo diga; buscar «rondos» encuentra «Rondo 6v2…».
// • Multi-palabra Y: cada palabra debe aparecer en ALGÚN campo (orden libre):
//   «rondo comodines» ≠ substring, ahora sí filtra.
// • INTELIGENTE — cada token encaja por cualquiera de estas vías:
//     1) substring directo (como siempre);
//     2) SINGULAR/PLURAL: «juegos» encuentra «juego», «transiciones» →
//        «transición» (truncado de -es/-s con longitud mínima);
//     3) SINÓNIMOS del vocabulario de fútbol: pressing↔presión,
//        posesión↔conservación, defensa↔defensiva, ataque↔ofensiva,
//        calentamiento↔activación, finalización↔remate, 1v1↔1x1… (mapa
//        conservador: solo términos que el míster usaría como equivalente).
// • Insensible a acentos y mayúsculas vía normalizeName (NFD sin diacríticos).
// • Resaltado: para el español la normalización PRESERVA la longitud del texto
//   (é→e, ñ→n, 1 carácter a 1), así que los rangos hallados en el heno se
//   proyectan 1:1 sobre el texto original para pintar <mark>. Si un texto
//   cambia de longitud al normalizar (p. ej. ligaduras), no se resalta. El
//   resaltado usa el token literal (las vías 2/3 pueden encontrar sin marcar).
// ============================================================================

import { fieldZoneLabel } from "@/lib/field-zone";
import { gearLabel } from "@/lib/training-gear";
import { INTENSITY_META, PHASE_META, normalizeName } from "@/lib/taxonomy";
import { resolveTipoId, taskTipoMeta, taskLevel3Meta } from "@/lib/task-taxonomy";
import type { TaskCard } from "@/components/library/types";

/** Todo el texto buscable de una tarea, normalizado (minúsculas, sin acentos) */
export function taskHaystack(t: TaskCard): string {
  // Clasificación oficial: id + nombre del TIPO vigente (resuelto incluso si
  // la fila llegara sin familia — «Sin clasificar» no puede existir), para
  // buscar por «rondos», «fase defensiva» o el nombre de la sub-tarea.
  const tipoCanon = resolveTipoId(t.family, t.title, t.objective);
  const tipoMeta = taskTipoMeta(tipoCanon);
  const parts: string[] = [
    t.title,
    t.objective,
    t.definicionTrabajo ?? "",
    t.workComments ?? "",
    tipoMeta ? `${tipoCanon} ${tipoMeta.name} ${tipoMeta.short}` : t.family ?? "",
    t.subTareaName ?? "",
    ...t.etapasFormacion,
    ...t.rulesOfProvocation,
    ...t.coachingPoints,
    ...t.materials,
    ...t.equipment.map((e) => `${gearLabel(e.code)} ×${e.qty}`),
  ];
  for (const id of t.nivel3Ids) {
    const m = taskLevel3Meta(id);
    if (m) parts.push(m.nombre, m.bloque);
  }
  for (const r of t.recipes) parts.push(r.spName);
  for (const p of t.phases) parts.push(PHASE_META[p]?.label ?? "");
  parts.push(INTENSITY_META[t.intensity]?.label ?? "");
  parts.push(t.clubId === null ? "Cátedra global" : "club");
  parts.push(fieldZoneLabel(t.fieldZoneLabel));
  if (t.spaceNote) parts.push(t.spaceNote);
  if (t.createdByName) parts.push(t.createdByName);
  return normalizeName(parts.filter((s) => s && s.trim().length > 0).join(" · "));
}

/** Consulta libre → tokens normalizados (búsqueda multi-palabra, orden libre) */
export function queryTokens(q: string): string[] {
  return normalizeName(q).split(" ").filter(Boolean);
}

// ---------- Vía inteligente: singular/plural y sinónimos de fútbol ----------

/** Forma singular naïve (español): «juegos»→«juego», «transiciones»→«transicion».
 *  Con longitud mínima para no estragar palabras cortas («toques»→«toque» sí;
 *  «pies» queda «pie» — aceptable — y nada de 3 letras se toca). */
function singular(tok: string): string {
  if (tok.length > 5 && tok.endsWith("es")) return tok.slice(0, -2);
  if (tok.length > 3 && tok.endsWith("s")) return tok.slice(0, -1);
  return tok;
}

/** Sinónimos del vocabulario del míster (en NORMALIZADO, sin acentos). Mapa
 *  conservador: solo equivalencias que un entrenador usaría como la misma
 *  cosa al buscar. Cada clave/valor se consulta también en su forma singular. */
const SINONIMOS: Record<string, string[]> = {
  pressing: ["presion"],
  presion: ["pressing"],
  posesion: ["conservacion", "posesivo"],
  conservacion: ["posesion"],
  defensa: ["defensiva"],
  defensiva: ["defensa"],
  ataque: ["ofensiva", "atacar"],
  ofensiva: ["ataque"],
  calentamiento: ["activacion", "calentar"],
  activacion: ["calentamiento"],
  calentar: ["calentamiento", "activacion"],
  finalizacion: ["finalizar", "remate", "definicion"],
  finalizar: ["finalizacion"],
  remate: ["tiro", "finalizacion"],
  tiro: ["remate"],
  transicion: ["transiciones"],
  reaccion: ["reaccionar"],
  reaccionar: ["reaccion"],
  basculacion: ["bascular"],
  bascular: ["basculacion"],
  recuperacion: ["robar"],
  robar: ["recuperacion"],
  porterias: ["porteria", "miniporterias"],
  miniporterias: ["porterias"],
  "1v1": ["1x1", "1vs1"],
  "1x1": ["1v1", "1vs1"],
  "1vs1": ["1v1", "1x1"],
  bp: ["balon parado"],
  abp: ["balon parado"],
};

/** Candidatos de un token: él mismo + su singular + los sinónimos (y sus
 *  singular), todo sin acentos. La coincidencia es substring: con CUALQUIER
 *  candidato dentro del heno vale. */
function candidatos(tok: string): string[] {
  const out = new Set<string>([tok, singular(tok)]);
  for (const key of [tok, singular(tok)]) {
    for (const s of SINONIMOS[key] ?? []) {
      out.add(s);
      out.add(singular(s));
    }
  }
  return [...out].filter(Boolean);
}

/** ¿Cumple la tarea TODOS los tokens? Cada token puede estar en CUALQUIER
 *  campo y encaja por substring directo, singular/plural o sinónimo. */
export function taskMatches(haystack: string, tokens: string[]): boolean {
  return tokens.every((tok) => candidatos(tok).some((c) => haystack.includes(c)));
}

/**
 * Rangos [inicio, fin) a resaltar en `text` para los tokens dados.
 * Devuelve rangos fusionados y ordenados, o [] si no hay coincidencia o el
 * texto no proyecta 1:1 sobre su versión normalizada.
 */
export function highlightRanges(text: string, tokens: string[]): Array<[number, number]> {
  if (tokens.length === 0 || text.length === 0) return [];
  const norm = normalizeName(text);
  if (norm.length !== text.length) return [];
  const raw: Array<[number, number]> = [];
  for (const tok of tokens) {
    if (!tok) continue;
    let from = 0;
    for (;;) {
      const i = norm.indexOf(tok, from);
      if (i === -1) break;
      raw.push([i, i + tok.length]);
      from = i + tok.length;
    }
  }
  if (raw.length === 0) return [];
  raw.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const r of raw) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}
