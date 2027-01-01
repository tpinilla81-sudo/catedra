"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Download, Pencil, Plus, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { savePlayerEvaluation, updatePlayerQuick } from "@/app/dashboard/players/actions";
import { SEMAPHORE_META } from "@/lib/taxonomy";
import {
  blockAverage,
  defaultEvaluationData,
  EVAL_METRICS_MAX_PER_BLOCK,
  EVAL_SCORE_MAX,
  EVAL_SCORE_MIN,
  overallAverage,
  scoreClass,
  type EvalBlock,
  type EvalMetric,
  type PlayerEvaluationData,
} from "@/lib/player-evaluation";

export type EvalPlayerData = {
  id: string;
  firstName: string;
  lastName: string;
  shirtNumber: number | null;
  primaryPosition: string;
};

/// Puntuación rápido 1-5 del jugador (Player.technicalRating/tacticalRating/
/// physicalRating) — Ciclo 4, T4 del vídeo: «darle aquí en técnico táctico
/// físico una puntuación». La MISMA que edita la Plantilla (updatePlayerQuick).
export type FichaRatings = {
  technical: number | null;
  tactical: number | null;
  physical: number | null;
};

/// Comentario por partido (PlayerMatchNote del informe post-partido): semáforo
/// + nota ≤140, con rival y fecha para que la ficha saque conclusiones (T4:
/// «sacar de los comentarios que hemos hecho en cada partido… sacar
/// conclusiones»). El último partido el primero (convención del míster).
export type FichaMatchNoteRow = {
  id: string;
  flag: "GREEN" | "AMBER" | "RED";
  note: string | null;
  opponent: string;
  isHome: boolean;
  kickoffAt: string;
};

const RATING_LABEL = {
  technical: "Técnico",
  tactical: "Táctico",
  physical: "Físico",
} as const;

/// Conclusiones de los comentarios: SOLO aritmética honesta — cuenta de
/// semáforos y tendencia por % de verdes (sin inventar texto alguno).
export function fichaConclusiones(notas: FichaMatchNoteRow[]): {
  total: number;
  green: number;
  amber: number;
  red: number;
  pctGreen: number;
  tone: "positiva" | "equilibrada" | "necesita atención" | null;
} {
  const green = notas.filter((n) => n.flag === "GREEN").length;
  const amber = notas.filter((n) => n.flag === "AMBER").length;
  const red = notas.filter((n) => n.flag === "RED").length;
  const total = notas.length;
  const pctGreen = total ? Math.round((green / total) * 100) : 0;
  const tone = !total
    ? null
    : pctGreen >= 60
      ? "positiva"
      : pctGreen <= 34
        ? "necesita atención"
        : "equilibrada";
  return { total, green, amber, red, pctGreen, tone };
}

// ─── EL MINUTO EN LA NOTA (T del vídeo, [12:00]): «minuto cuarenta y tres
// error por distracción». Convención honesta SIN migración: la ingesta
// compone la nota como «min N — texto» y aquí se parsea para enseñar el
// minuto como chip. Una nota escrita a mano con el mismo formato también lo
// pilla — la convención es de la app, no de un campo nuevo.
export const MINUTO_NOTA_RE = /^min (\d{1,3})(?: — ([\s\S]*))?$/;

export function minutoDeNota(
  note: string,
): { minuto: number; texto: string | null } | null {
  const m = MINUTO_NOTA_RE.exec(note.trim());
  if (!m) return null;
  const minuto = Number(m[1]);
  if (!Number.isFinite(minuto) || minuto <= 0 || minuto > 130) return null;
  const texto = m[2]?.trim() || null;
  return { minuto, texto };
}

/// La ingesta compone: minuto válido → «min N — texto» (tope 140 de
/// siempre); minuto raro o vacío → la nota tal cual, sin corromper nada.
export function composeNotaConMinuto(minute: string, note: string): string | null {
  const texto = note.trim();
  const mm = minute.trim();
  if (!mm) return texto || null;
  if (!/^\d{1,3}$/.test(mm)) return texto || null;
  const minuto = Number(mm);
  if (minuto <= 0 || minuto > 130) return texto || null;
  const compuesta = texto ? `min ${minuto} — ${texto}` : `min ${minuto}`;
  return compuesta.slice(0, 140);
}

// ─── «ERROR RECURRENTE» (T del vídeo, [13:27]): «puede decir: "oye, esto si
// es un error recurrente… lo tienes aquí en este partido, en ese otro, en
// ese otro». SOLO aritmética: partidos DISTINTOS (fecha + rival) con
// semáforo ámbar o rojo. Verde no es pendiente; nada de semántica inventada.
export function recurrenciaPendiente(notas: FichaMatchNoteRow[]): number {
  const partidos = new Set(
    notas
      .filter((n) => n.flag !== "GREEN")
      .map((n) => `${n.kickoffAt}|${n.opponent}`),
  );
  return partidos.size;
}

type EvaluationWithNotes = PlayerEvaluationData & {
  comments?: string;
};

function extractComments(initialData: unknown): string {
  if (!initialData || typeof initialData !== "object") return "";
  const maybe = initialData as { comments?: unknown };
  return typeof maybe.comments === "string" ? maybe.comments : "";
}

export function PlayerEvaluationView({
  player,
  initialData,
  canWrite,
  savedAt,
  ratings: initialRatings,
  ratingsUpdatedAt,
  matchNotes,
}: {
  player: EvalPlayerData;
  initialData: (PlayerEvaluationData & { comments?: string }) | null;
  canWrite: boolean;
  savedAt: string | null;
  ratings: FichaRatings;
  ratingsUpdatedAt: string | null;
  matchNotes: FichaMatchNoteRow[];
}) {
  const router = useRouter();
  const baseBlocks = useMemo(
    () => initialData ?? defaultEvaluationData(),
    [initialData],
  );
  const baseComments = useMemo(
    () => extractComments(initialData),
    [initialData],
  );

  const [blocks, setBlocks] = useState<PlayerEvaluationData>(baseBlocks);
  const [comments, setComments] = useState<string>(baseComments);
  const [saving, startTransition] = useTransition();
  const [ratings, setRatings] = useState<FichaRatings>(initialRatings);
  const [ratingSaving, startRatingTransition] = useTransition();

  /// T4: darle aquí la puntuación — mismo canal que la Plantilla
  /// (updatePlayerQuick, acotado 1-5 y con ratingsUpdatedAt en la acción).
  function bumpRating(key: "technical" | "tactical" | "physical", delta: number) {
    if (!canWrite) return;
    const current = ratings[key];
    const next = current === null ? 3 : Math.min(5, Math.max(1, current + delta));
    if (next === current) return;
    setRatings((prev) => ({ ...prev, [key]: next }));
    startRatingTransition(async () => {
      // PlayerQuickPatch espera los nombres del modelo (technicalRating/…),
      // no la clave del estado local — patch explícito, sin indexada.
      const patch =
        key === "technical"
          ? { technicalRating: next }
          : key === "tactical"
            ? { tacticalRating: next }
            : { physicalRating: next };
      const res = await updatePlayerQuick(player.id, patch);
      if (res.ok) {
        toast.success(`Puntuación ${RATING_LABEL[key].toLowerCase()} actualizada`, {
          description: `${player.firstName} ${player.lastName}: ${next}/5`,
          duration: 2000,
        });
        router.refresh();
      } else {
        setRatings((prev) => ({ ...prev, [key]: current }));
        toast.error("No se pudo guardar la puntuación", { description: res.error, duration: 5000 });
      }
    });
  }

  const conclusiones = useMemo(() => fichaConclusiones(matchNotes), [matchNotes]);

  // «Error recurrente» del vídeo: partidos distintos con pendiente (ámbar/rojo)
  const pendientesRecurrentes = recurrenciaPendiente(matchNotes);

  const dirty = useMemo(() => {
    const blocksChanged = JSON.stringify(blocks) !== JSON.stringify(baseBlocks);
    const commentsChanged = comments !== baseComments;
    return blocksChanged || commentsChanged;
  }, [blocks, baseBlocks, comments, baseComments]);

  function adjustScore(blockKey: string, metricIndex: number, delta: number) {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.key !== blockKey) return b;
        const metrics = b.metrics.map((m, i) => {
          if (i !== metricIndex) return m;
          const next = Math.min(EVAL_SCORE_MAX, Math.max(EVAL_SCORE_MIN, m.score + delta));
          return { ...m, score: next };
        });
        return { ...b, metrics };
      }),
    );
  }

  function renameMetric(blockKey: string, metricIndex: number, label: string) {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.key !== blockKey) return b;
        const metrics = b.metrics.map((m, i) =>
          i === metricIndex ? { ...m, label: label.slice(0, 60) } : m,
        );
        return { ...b, metrics };
      }),
    );
  }

  function addMetric(blockKey: string, rawLabel: string) {
    const label = rawLabel.trim().slice(0, 60);
    if (!label) return false;
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.key !== blockKey) return b;
        if (b.metrics.length >= EVAL_METRICS_MAX_PER_BLOCK) return b;
        return {
          ...b,
          metrics: [...b.metrics, { label, score: 5, custom: true }],
        };
      }),
    );
    return true;
  }

  function save() {
    startTransition(async () => {
      const payload: EvaluationWithNotes = Object.assign([], blocks, {
        comments: comments.trim(),
      });
      const res = await savePlayerEvaluation(player.id, payload as PlayerEvaluationData);
      if (res.ok) {
        toast.success("Evaluación guardada", {
          description: `${player.firstName} ${player.lastName} · media ${overallAverage(blocks)}`,
          duration: 2000,
        });
        router.refresh();
      } else {
        toast.error("No se pudo guardar", { description: res.error, duration: 5000 });
      }
    });
  }

  function exportReport() {
    const lines: string[] = [];
    lines.push("MÉTODO // SUITE TÁCTICA - INFORME DE RENDIMIENTO DE JUGADOR");
    lines.push("=".repeat(64));
    lines.push(
      `Jugador : ${player.firstName} ${player.lastName}${
        player.shirtNumber !== null ? ` (#${player.shirtNumber})` : ""
      }`,
    );
    lines.push(`Posición: ${player.primaryPosition}`);
    lines.push(`Generado: ${new Date().toLocaleString("es-ES")}`);
    if (savedAt) lines.push(`Guardado: ${new Date(savedAt).toLocaleString("es-ES")}`);
    lines.push(`MEDIA GLOBAL: ${overallAverage(blocks)} / 10`);
    lines.push("");

    for (const b of blocks) {
      lines.push(`- ${b.title.toUpperCase()} - media ${blockAverage(b)}`);
      for (const m of b.metrics) {
        const filled = Math.round(m.score / 2);
        const bar = "●".repeat(filled) + "○".repeat(5 - filled);
        const metricTitle = m.label || "Sin nombre";
        lines.push(
          `   ${metricTitle.padEnd(34, ".")} ${String(m.score).padStart(2)} /10  ${bar}${
            m.custom ? "  (configurable)" : ""
          }`,
        );
      }
      lines.push("");
    }

    if (comments.trim()) {
      lines.push("COMENTARIOS:");
      lines.push(comments.trim());
      lines.push("");
    }

    lines.push("Notas 1-10 · >=8 verde · >=6 ámbar · generado por CÁTEDRA by Método");

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `informe-${player.firstName}-${player.lastName}`
      .toLowerCase()
      .replace(/\s+/g, "-");
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const dirtyBadge = dirty
    ? "Cambios sin guardar"
    : savedAt
      ? `Guardada ${new Date(savedAt).toLocaleString("es-ES", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })}`
      : "Ficha nueva";

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-none border-b border-cream-border bg-white/85 backdrop-blur z-10">
        <header className="mx-auto max-w-5xl px-4 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => router.push("/dashboard/players")}
                data-testid="eval-back"
                aria-label="Volver a la plantilla"
                className="shrink-0 w-9 h-9 rounded-xl bg-cream border border-cream-border flex items-center justify-center text-[#5d7263] hover:text-brand-600 hover:border-brand-500 transition"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden />
              </button>
              <div className="w-11 h-11 rounded-2xl bg-brand-600 text-white font-black flex items-center justify-center text-sm shrink-0">
                #{player.shirtNumber ?? "–"}
              </div>
              <div className="min-w-0">
                <h1
                  className="text-base font-black text-peel leading-tight truncate"
                  data-testid="eval-title"
                >
                  {player.firstName} {player.lastName}
                </h1>
                <p className="text-[11px] text-[#6c8070] leading-tight truncate">
                  Posición: <b>{player.primaryPosition}</b> // Ficha Técnica de Rendimiento
                </p>
              </div>
            </div>
            <div className="shrink-0 flex items-center gap-2">
              <span
                data-testid="eval-state"
                className={`hidden sm:inline-flex rounded-xl border px-2.5 py-1.5 text-[10px] font-black ${
                  dirty
                    ? "border-[#8a6206]/40 bg-[#8a6206]/10 text-[#8a6206]"
                    : "border-brand-500/40 bg-brand-600/10 text-brand-600"
                }`}
              >
                {dirtyBadge}
              </span>
              <Button
                type="button"
                onClick={exportReport}
                data-testid="eval-export"
                variant="outline"
                className="min-h-[44px] rounded-2xl border-cream-border-strong bg-white text-[#2a4630] hover:border-brand-500 font-bold text-sm px-3"
              >
                <Download className="w-4 h-4" aria-hidden />
                <span className="hidden sm:inline">Exportar Informe</span>
                <span className="sm:hidden">Informe</span>
              </Button>
              {canWrite ? (
                <Button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  data-testid="eval-save"
                  className="min-h-[44px] rounded-2xl bg-brand-600 hover:bg-brand text-white font-black text-sm px-3"
                >
                  <Save className="w-4 h-4" aria-hidden />
                  <span className="hidden sm:inline">Guardar Evaluación</span>
                  <span className="sm:hidden">Guardar</span>
                </Button>
              ) : (
                <span className="rounded-xl border border-cream-border bg-white px-3 py-1.5 text-[11px] font-bold text-[#6c8070]">
                  Solo lectura
                </span>
              )}
            </div>
          </div>
          <p
            className="sm:hidden mt-1 text-[10px] font-black pl-14"
            style={{ color: dirty ? "#8a6206" : "#1f7a3d" }}
          >
            {dirtyBadge}
          </p>
        </header>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-5xl px-4 py-3 space-y-3">
          <div
            className="grid grid-cols-1 md:grid-cols-2 gap-3"
            data-testid="eval-root"
          >
            {blocks.map((block, bi) => (
              <Block
                key={block.key}
                block={block}
                index={bi}
                canWrite={canWrite}
                onAdjust={adjustScore}
                onRename={renameMetric}
                onAdd={addMetric}
              />
            ))}
          </div>

          <div
            className="rounded-2xl border border-cream-border bg-white px-4 py-3 flex items-center justify-between"
            data-testid="eval-global"
          >
            <p className="text-sm font-black text-peel">Media global de la ficha</p>
            <p
              className="text-lg font-black text-brand-600"
              data-testid="eval-global-score"
            >
              {overallAverage(blocks)}{" "}
              <span className="text-xs text-[#6c8070]">/ 10</span>
            </p>
          </div>

          <section
            className="rounded-2xl border border-cream-border bg-white p-4 space-y-2.5"
            data-testid="eval-ratings-section"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-[#2a4630]">
                Puntuación · técnico · táctico · físico
              </span>
              {ratingsUpdatedAt && (
                <span className="text-[10px] text-[#8a9a8d]">
                  Actualizada{" "}
                  {new Date(ratingsUpdatedAt).toLocaleDateString("es-ES", {
                    day: "numeric",
                    month: "short",
                  })}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {(["technical", "tactical", "physical"] as const).map((k) => (
                <div
                  key={k}
                  className="flex items-center justify-between gap-1.5 rounded-xl border border-cream-border bg-cream px-2 py-1.5"
                  data-testid={`eval-rating-${k}`}
                >
                  <span className="text-[12px] font-semibold text-[#2a4630]">
                    {RATING_LABEL[k]}
                  </span>
                  <span className="shrink-0 flex items-center gap-0.5 rounded-lg border border-cream-border-strong bg-white px-1 py-0.5">
                    <button
                      type="button"
                      onClick={() => bumpRating(k, -1)}
                      disabled={!canWrite || ratings[k] === null || ratings[k] <= 1}
                      aria-label={`Bajar puntuación ${RATING_LABEL[k]}`}
                      data-testid={`eval-rating-minus-${k}`}
                      className="w-8 h-8 rounded-md flex items-center justify-center text-[#6c8070] hover:bg-cream disabled:opacity-30 disabled:hover:bg-transparent font-black text-sm transition"
                    >
                      −
                    </button>
                    <span
                      className="w-6 text-center font-mono font-black text-[13px] text-[#2a4630]"
                      data-testid={`eval-rating-score-${k}`}
                    >
                      {ratings[k] ?? "–"}
                    </span>
                    <button
                      type="button"
                      onClick={() => bumpRating(k, +1)}
                      disabled={!canWrite || (ratings[k] !== null && ratings[k] >= 5)}
                      aria-label={`Subir puntuación ${RATING_LABEL[k]}`}
                      data-testid={`eval-rating-plus-${k}`}
                      className="w-8 h-8 rounded-md flex items-center justify-center text-[#6c8070] hover:bg-cream disabled:opacity-30 disabled:hover:bg-transparent font-black text-sm transition"
                    >
                      +
                    </button>
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-[#8a9a8d]">
              La misma puntuación 1-5 de la Plantilla — desde la ficha se ajusta al toque y se guarda al instante.
            </p>
          </section>

          <section
            className="rounded-2xl border border-cream-border bg-white p-4 space-y-2"
            data-testid="eval-notas-section"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-[#2a4630]">
                Comentarios de los partidos
              </span>
              <div className="flex items-center gap-1.5">
                {pendientesRecurrentes >= 2 && (
                  <span
                    className="text-[10px] font-black rounded-lg px-1.5 py-0.5 bg-[#8a6206]/15 text-[#8a6206]"
                    data-testid="eval-notas-recurrente"
                    title="Semáforo ámbar o rojo en partidos distintos — «error recurrente» (el míster)"
                  >
                    Recurrente en {pendientesRecurrentes} partido{pendientesRecurrentes === 1 ? "" : "s"}
                  </span>
                )}
                {conclusiones.total > 0 && (
                  <span
                    className="text-[10px] font-black rounded-lg px-1.5 py-0.5 bg-brand-600/15 text-brand-600"
                    data-testid="eval-notas-count"
                  >
                    {conclusiones.total}
                  </span>
                )}
              </div>
            </div>
            {conclusiones.total > 0 ? (
              <p
                className="text-[11px] text-[#6c8070] leading-relaxed"
                data-testid="eval-notas-conclusiones"
              >
                {conclusiones.total} partido{conclusiones.total === 1 ? "" : "s"} con
                comentario · {conclusiones.green} verde{conclusiones.green === 1 ? "" : "s"},{" "}
                {conclusiones.amber} ámbar{conclusiones.amber === 1 ? "" : "es"},{" "}
                {conclusiones.red} rojo{conclusiones.red === 1 ? "" : "s"} — tendencia{" "}
                <b
                  className={
                    conclusiones.tone === "positiva"
                      ? "text-brand-600"
                      : conclusiones.tone === "necesita atención"
                        ? "text-[#b4232a]"
                        : "text-[#8a6206]"
                  }
                >
                  {conclusiones.tone}
                </b>{" "}
                ({conclusiones.pctGreen}% verdes).
              </p>
            ) : (
              <p
                className="rounded-xl border border-dashed border-cream-border-strong bg-cream/50 px-3 py-2.5 text-[12px] text-[#6c8070] leading-relaxed"
                data-testid="eval-notas-vacio"
              >
                Aún no hay comentarios de partidos de este jugador. Se escriben en el informe
                post-partido (Partidos → informe → semáforo y nota por jugador) y aquí se acumulan
                para sacar conclusiones.
              </p>
            )}
            {matchNotes.length > 0 && (
              <ul className="space-y-1" data-testid="eval-notas-lista">
                {matchNotes.map((n) => {
                  const conMin = n.note ? minutoDeNota(n.note) : null;
                  return (
                  <li
                    key={n.id}
                    className="flex items-start gap-2 rounded-xl border border-cream-border bg-cream px-2.5 py-1.5"
                    data-testid="eval-nota"
                  >
                    <span
                      className={`mt-1 shrink-0 w-2 h-2 rounded-full ${SEMAPHORE_META[n.flag].dot}`}
                      aria-hidden
                    />
                    <span className="min-w-0">
                      <span className="text-[11px] font-bold text-[#2a4630]">
                        {new Date(n.kickoffAt).toLocaleDateString("es-ES", {
                          day: "numeric",
                          month: "short",
                        })}{" "}
                        · {n.isHome ? "vs" : "@"} {n.opponent}
                      </span>
                      {n.note ? (
                        <span className="block text-[12px] text-[#3d5844] leading-snug">
                          {conMin && (
                            <span
                              className="mr-1.5 inline-block rounded-md bg-brand-600/15 px-1.5 py-0.5 text-[10px] font-black text-brand-600"
                              data-testid="eval-nota-minuto"
                            >
                              min {conMin.minuto}&apos;
                            </span>
                          )}
                          {conMin ? conMin.texto : n.note}
                        </span>
                      ) : (
                        <span className="block text-[10px] text-[#8a9a8d]">
                          Solo semáforo ({SEMAPHORE_META[n.flag].label.toLowerCase()})
                        </span>
                      )}
                    </span>
                  </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section
            className="rounded-2xl border border-cream-border bg-white p-4 space-y-2"
            data-testid="eval-comments-section"
          >
            <label
              htmlFor="eval-comments"
              className="block text-xs font-black uppercase tracking-wider text-[#2a4630]"
            >
              COMENTARIOS
            </label>
            <textarea
              id="eval-comments"
              rows={4}
              disabled={!canWrite}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Anotaciones, observaciones o seguimiento del jugador..."
              className="w-full rounded-xl border border-cream-border bg-[#f1f2f4] p-3 text-sm text-peel placeholder:text-[#8a9a8d] focus:bg-white focus:border-brand-600 focus:outline-none disabled:opacity-70"
            />
          </section>
        </div>
      </div>
    </div>
  );
}

function Block({
  block,
  index,
  canWrite,
  onAdjust,
  onRename,
  onAdd,
}: {
  block: EvalBlock;
  index: number;
  canWrite: boolean;
  onAdjust: (blockKey: string, metricIndex: number, delta: number) => void;
  onRename: (blockKey: string, metricIndex: number, label: string) => void;
  onAdd: (blockKey: string, label: string) => boolean;
}) {
  return (
    <section
      className="rounded-2xl border border-cream-border bg-white overflow-hidden"
      data-testid={`eval-block-${block.key}`}
    >
      <div
        className="px-3 py-2 flex items-center justify-between"
        style={{
          backgroundColor: `${block.accent}14`,
          borderBottom: `1px solid ${block.accent}30`,
        }}
      >
        <h2
          className="text-[13px] font-black tracking-wide uppercase"
          style={{ color: block.accent }}
        >
          {index + 1}. {block.title}
        </h2>
        <span
          className="text-[10px] font-black rounded-lg px-1.5 py-0.5 font-mono"
          style={{ backgroundColor: `${block.accent}1f`, color: block.accent }}
          data-testid={`eval-avg-${block.key}`}
        >
          Avg: {blockAverage(block)}
        </span>
      </div>

      <div className="p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {block.metrics.map((m, mi) => (
          <MetricRow
            key={`${block.key}-${mi}`}
            metric={m}
            accent={block.accent}
            blockKey={block.key}
            index={mi}
            canWrite={canWrite}
            onAdjust={onAdjust}
            onRename={onRename}
          />
        ))}
      </div>

      {canWrite && block.metrics.length < EVAL_METRICS_MAX_PER_BLOCK && (
        <AddMetricRow blockKey={block.key} onAdd={onAdd} />
      )}
    </section>
  );
}

function AddMetricRow({
  blockKey,
  onAdd,
}: {
  blockKey: string;
  onAdd: (blockKey: string, label: string) => boolean;
}) {
  const [value, setValue] = useState("");

  function submit() {
    if (onAdd(blockKey, value)) setValue("");
  }

  return (
    <div className="flex gap-1.5 mt-1 px-1 pb-1">
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
        placeholder="Añadir nueva métrica..."
        maxLength={60}
        aria-label={`Nombre de la nueva métrica del bloque ${blockKey}`}
        data-testid={`eval-addinput-${blockKey}`}
        className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-dashed border-cream-border-strong bg-cream/50 px-2.5 text-[12px] font-semibold text-[#3d5844] placeholder:text-[#8a9a8d] focus:outline-none focus:border-solid focus:border-brand-500"
      />
      <button
        type="button"
        onClick={submit}
        disabled={!value.trim()}
        aria-label={`Añadir métrica al bloque ${blockKey}`}
        data-testid={`eval-addbtn-${blockKey}`}
        className="shrink-0 min-h-[40px] px-3 rounded-xl bg-brand-600 text-white text-[12px] font-black hover:bg-brand disabled:opacity-40 transition inline-flex items-center gap-1"
      >
        <Plus className="w-3.5 h-3.5" aria-hidden />
        Añadir
      </button>
    </div>
  );
}

function MetricRow({
  metric,
  accent,
  blockKey,
  index,
  canWrite,
  onAdjust,
  onRename,
}: {
  metric: EvalMetric;
  accent: string;
  blockKey: string;
  index: number;
  canWrite: boolean;
  onAdjust: (blockKey: string, metricIndex: number, delta: number) => void;
  onRename: (blockKey: string, metricIndex: number, label: string) => void;
}) {
  const [editingName, setEditingName] = useState(false);

  return (
    <div
      className={`flex items-center justify-between gap-1.5 rounded-xl border px-2 py-1.5 transition ${
        metric.custom
          ? "border-dashed border-cream-border-strong bg-cream/50"
          : "border-cream-border bg-cream"
      }`}
      data-testid={`eval-metric-${blockKey}-${index}`}
    >
      <span className="min-w-0 flex items-center gap-1.5 flex-1">
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{
            backgroundColor: metric.custom ? "transparent" : accent,
            boxShadow: metric.custom ? `inset 0 0 0 1.5px ${accent}66` : undefined,
          }}
          aria-hidden
        />

        {canWrite && (metric.custom || editingName) ? (
          <input
            type="text"
            value={metric.label}
            autoFocus={editingName && !metric.custom}
            onChange={(e) => onRename(blockKey, index, e.target.value)}
            onBlur={() => setEditingName(false)}
            onKeyDown={(e) => {
              if (e.key === "Enter") setEditingName(false);
            }}
            maxLength={60}
            aria-label={`Nombre de la métrica ${metric.label || index + 1}`}
            placeholder="Nombre de la métrica…"
            data-testid={`eval-label-input-${blockKey}-${index}`}
            className="min-w-0 w-full bg-white rounded-lg px-1.5 py-0.5 text-[12px] font-semibold text-[#2a4630] placeholder:text-[#8a9a8d] focus:outline-none border border-brand-500/60"
          />
        ) : (
          <button
            type="button"
            disabled={!canWrite}
            onClick={() => canWrite && setEditingName(true)}
            title={canWrite ? `Editar nombre: ${metric.label}` : metric.label}
            className={`min-w-0 flex-1 text-left text-[12px] font-semibold truncate flex items-center gap-1 group ${
              metric.custom ? "text-[#5d7263]" : "text-[#2a4630]"
            }`}
          >
            <span className="truncate">{metric.label || "Sin nombre"}</span>
            {canWrite && (
              <Pencil
                className="w-2.5 h-2.5 text-[#6c8070] opacity-60 group-hover:opacity-100 shrink-0 transition"
                aria-hidden
              />
            )}
          </button>
        )}
      </span>

      <span className="shrink-0 flex items-center gap-0.5 rounded-lg border border-cream-border-strong bg-white px-1 py-0.5">
        <button
          type="button"
          onClick={() => onAdjust(blockKey, index, -1)}
          disabled={!canWrite || metric.score <= EVAL_SCORE_MIN}
          aria-label={`Bajar nota de ${metric.label}`}
          data-testid={`eval-minus-${blockKey}-${index}`}
          className="w-8 h-8 rounded-md flex items-center justify-center text-[#6c8070] hover:bg-cream disabled:opacity-30 disabled:hover:bg-transparent font-black text-sm transition"
        >
          −
        </button>
        <span
          className={`w-6 text-center font-mono font-black text-[13px] ${scoreClass(metric.score)}`}
          data-testid={`eval-score-${blockKey}-${index}`}
        >
          {metric.score}
        </span>
        <button
          type="button"
          onClick={() => onAdjust(blockKey, index, +1)}
          disabled={!canWrite || metric.score >= EVAL_SCORE_MAX}
          aria-label={`Subir nota de ${metric.label}`}
          data-testid={`eval-plus-${blockKey}-${index}`}
          className="w-8 h-8 rounded-md flex items-center justify-center text-[#6c8070] hover:bg-cream disabled:opacity-30 disabled:hover:bg-transparent font-black text-sm transition"
        >
          +
        </button>
      </span>
    </div>
  );
}
