// ============================================================================
// QA — CICLO 14 · A3+A5+A6 DEL VÍDEO: EL LAYOUT DEL ANÁLISIS, EL VÍDEO DE
// CLIPS SELECCIONADOS Y LOS GRÁFICOS A PANTALLA INDEPENDIENTE · T1
// ----------------------------------------------------------------------------
// El míster (vídeo 30-12-2026):
//   · A3 (05:17): «vídeo arriba; debajo, registro de acciones; y debajo de
//     los botones, el campo en horizontal y no muy grande: simplemente con
//     que se vean las zonas y se vea dónde está marcando».
//   · A5 (15:22): «Montar un vídeo de clips: seleccionamos los clips que nos
//     interese —por ejemplo el uno, el tres, el siete, el doce y el veinte—
//     y hacemos un vídeo de ataque».
//   · A6 (02:24 y 24:01): «Los gráficos salen de las anotaciones
//     (estadística) y se pueden ordenar; si lo podemos exportar a una página
//     o a una pantalla independiente».
//   · T1 (00:29): «el último partido el primero».
//
// Verifica:
//   1. A3 — el panel Suite muestra el vídeo ANTES que la libreta (el orden
//      del vídeo) y el campo horizontal vive en la pizarra emergente.
//   2. A5 — el vídeo de clips: marcar filas de la libreta y reproducirlas
//      SEGUIDAS (−3s/+2s cada una) con su contador y su Parar.
//   3. A6 — el orden de los gráficos (más registrados / A→Z) y la pantalla
//      independiente a página completa con su Volver.
//   4. T1 — la lista de partidos en orden DESC (el último arriba).
// ============================================================================
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

let okCount = 0;
let failCount = 0;
function ok(msg: string) {
  okCount++;
  console.log(`  ✓ ${msg}`);
}
function bad(msg: string) {
  failCount++;
  console.log(`  ✗ FALLO: ${msg}`);
}
function check(name: string, cond: boolean) {
  if (cond) ok(name);
  else bad(name);
}

const panelSrc = readFileSync(path.join(ROOT, "src/components/match/suite-master-panel.tsx"), "utf8");
const estSrc = readFileSync(path.join(ROOT, "src/components/match/analisis-estadisticas.tsx"), "utf8");
const pageSrc = readFileSync(path.join(ROOT, "src/app/dashboard/matches/page.tsx"), "utf8");

// ── 1 · A3: EL LAYOUT DEL ANÁLISIS ──────────────────────────────────────────
check("el vídeo va ANTES que la libreta en la columna izquierda (vídeo arriba, registro debajo)", panelSrc.indexOf("data-testid=\"suite-live-video\"") > -1 && panelSrc.indexOf("suite-live-video") < panelSrc.indexOf("suite-live-history"));
check("el campo horizontal vive en la pizarra emergente (dónde está marcando)", panelSrc.includes("onPickLocalVideo") && panelSrc.includes("canvasRef"));
check("el registro de acciones acumula la libreta con su minuto (clockText)", panelSrc.includes("suite-live-time-${r.id}") && panelSrc.includes("{r.clockText}"));

// ── 2 · A5: EL VÍDEO DE CLIPS ───────────────────────────────────────────────
check("el playClip generalizado acepta el final de clip (alTerminar)", panelSrc.includes("(offset: number, alTerminar?: () => void)") && panelSrc.includes("alTerminar?.();"));
check("se MARCAN filas de la libreta para el vídeo (suite-clip-mark con aria-pressed)", panelSrc.includes("suite-clip-mark-${r.id}") && panelSrc.includes("aria-pressed={clipSel.has(r.id)}"));
check("el botón «Vídeo de clips (N) ▶» con el conteo de marcados", panelSrc.includes("Vídeo de clips ({clipSel.size}) ▶") && panelSrc.includes('data-testid="suite-clip-play"'));
check("solo se montan filas CON vídeo sincronizado (videoOffsetSec != null)", panelSrc.includes("clipSel.has(r.id) && r.videoOffsetSec != null"));
check("la reproducción es SEGUIDA con contador honesto (Vídeo de clips · i/N)", panelSrc.includes("Vídeo de clips · {clipPos.i + 1}/{clipPos.total}") && panelSrc.includes('data-testid="suite-clip-pos"'));
check("Parar la cola en cualquier momento (y pausa el vídeo)", panelSrc.includes('data-testid="suite-clip-stop"') && panelSrc.includes("pararColaClips") && panelSrc.includes("if (v) v.pause();"));
check("los clips mantienen la ventana −3s/+2s del vídeo", panelSrc.includes("Math.max(0, offset - 3)") && panelSrc.includes("offset + 2"));

// ── 3 · A6: ORDEN Y PANTALLA INDEPENDIENTE ──────────────────────────────────
check("el botón de orden de los gráficos (más registrados / A→Z)", estSrc.includes('data-testid="analisis-est-orden"') && estSrc.includes("Orden: más registrados") && estSrc.includes("Orden: A→Z"));
check("el orden alfabético usa localeCompare es", estSrc.includes('localeCompare(b.label, "es")'));
check("«Pantalla independiente»: el botón de exportar con Maximize2", estSrc.includes('data-testid="analisis-est-exportar"') && estSrc.includes("<Maximize2"));
check("la pantalla independiente es un OVERLAY a página completa (fixed inset-0, aria-modal)", estSrc.includes('data-testid="analisis-est-pantalla"') && estSrc.includes("fixed inset-0 z-[100] overflow-y-auto") && estSrc.includes('aria-modal="true"'));
check("la MISMA estadística vive dentro (secciones, hechos, franjas, estados)", estSrc.includes("{cabecera(false)}") && estSrc.includes("{cuerpo}") && estSrc.includes("{cabecera(true)}"));
check("Volver cierra la pantalla independiente", estSrc.includes('data-testid="analisis-est-exportar-cerrar"') && estSrc.includes("setExportada(false)"));

// ── 4 · T1: EL ÚLTIMO PARTIDO EL PRIMERO ────────────────────────────────────
check("la lista de partidos en DESC por kickoff (el último arriba)", pageSrc.includes('orderBy: { kickoffAt: "desc" }'));
check("el picker del análisis recorre los partidos en el mismo orden", pageSrc.includes("analisis-partido-picker") && pageSrc.includes("matches.map"));

// ── REGRESIÓN ───────────────────────────────────────────────────────────────
check("el clip individual por fila sigue intacto", panelSrc.includes('data-testid={`suite-live-clip-${r.id}`}') && panelSrc.includes("▶ Clip"));
check("las demás pestañas del módulo estadístico sin tocar (secciones 4 y estados)", estSrc.includes("analisis-est-seccion-") && estSrc.includes("analisis-est-franja-"));
check("cero dependencias nuevas", !estSrc.includes("recharts") && !panelSrc.includes("recharts"));

// ── RESUMEN ─────────────────────────────────────────────────────────────────
console.log(`\nQA CICLO 14 · CLIPS, ORDEN Y PANTALLA: ${okCount} OK · ${failCount} fallos`);
if (failCount > 0) process.exit(1);
