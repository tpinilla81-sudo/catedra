"use client";

// ============================================================================
// PILAR 3 — SUITE MASTER EN DIRECTO · panel dentro del tablón de Partidos
// ----------------------------------------------------------------------------
// El míster pidió (23-12-2026): «INCLUYE LAS HERRAMIENTAS QUE HAY EN EL
// MÉTODO / TACTIC SUITE MASTER DENTRO DE LA SECCIÓN ANÁLISIS QUE NO TIENE O
// FALTAN EN ANÁLISIS EN LA SECCIÓN PARTIDOS MANTENIENDO EL DISEÑO».
// Este panel TRAE AL TABLÓN (Pizarra en directo de Partidos) las herramientas
// de la Suite Maestra que faltaban, SIN BORRAR NADA de lo que ya había y
// MANTENIENDO EL DISEÑO del vestuario nocturno (#0a1a10/#0f2317/#1c3a26):
//   · DIBUJO TÁCTICO sobre el vídeo: Flecha · Carrera · Zona · Línea · Texto
//     + Mover/Girar, 5 colores de la casa, grosor, deshacer, borrar y 📸 PNG
//   · VELOCIDAD sincronizada x1/x2/x4/x8 (playbackRate del vídeo)
//   · ESCRITURA LIBRE por sección con intervalos Inicio/Fin + presets que se
//     COMPARTEN con la Suite Maestra (misma clave de localStorage)
//   · MÓDULO A.B.P. (CÓRNER/BANDA/FALTA favor-contra × 6 resultados)
//   · PLANTILLA & CAP (4 bloques × 6 métricas con la ficha vigente)
//   · LIBRETA en directo POR PARTIDO (localStorage; sobrevive recargas)
// Cada registro sale por onSaveEvent → ACTION de telemetría (el minuto lo
// sella el reloj autoritativo del tablón) + auto-clip de vídeo −3s/+2s.
// Los trazos dibujados viajan CON el evento (🎨 restaurar) como en la Suite.
// ============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { formatClock, type MatchSessionDTO } from "@/lib/pilar3";
import { parseVideoUrl } from "@/lib/video-url";
import {
  SUITE_ABP_ACTIONS,
  SUITE_ABP_RESULTS,
  composeAbpLabel,
} from "@/lib/tactical-suite";
import type { SuitePlayerData } from "@/lib/suite-players";
import {
  DRAW_COLORS,
  SECTION_PRESETS_STORAGE_KEY,
  SUITE_LIVE_SPEEDS,
  composeSuiteEventLabel,
  formatSecondsShort,
  getSuiteRotateHandlePoint,
  hexToRgba,
  hitTestSuiteRotateHandle,
  hitTestSuiteStroke,
  loadSuiteLiveRows,
  persistSuiteLiveRows,
  rotateSuiteStrokeToPoint,
  translateSuiteStroke,
  type SuiteDrawStroke,
  type SuiteLiveRow,
  type SuitePoint,
  type SuiteSaveInput,
  type SuiteSaveResult,
  type SuiteSectionId,
} from "@/lib/suite-live";

type SuiteMasterPanelProps = {
  matchId: string;
  session: MatchSessionDTO | null;
  elapsedSeconds: number; /// reloj del partido (del tablón, autoritativo)
  suitePlayers: SuitePlayerData[]; /// Plantilla & CAP (misma ruta que la Suite)
  saving: boolean;
  /// El tablón registra (ACTION + auto-clip) y devuelve la fila de la libreta;
  /// null → falló (el tablón ya avisó con su toast)
  onSaveEvent: (input: SuiteSaveInput) => Promise<SuiteSaveResult | null>;
  localVideo: { src: string; name: string } | null;
  /// Dispara el selector de archivos del tablero (un solo picker, un solo estado)
  onPickLocalVideo: () => void;
};

type DrawTool = "NONE" | "MOVE" | "PASS" | "RUN" | "ZONE" | "LINE" | "TEXT";

const SUITE_LIVE_SECTIONS: {
  id: SuiteSectionId;
  label: string;
  hint: string;
  emoji: string;
  active: string;
  chip: string;
}[] = [
  {
    id: "OFENSIVA",
    label: "Ofensiva",
    hint: "Construcción & Ataque",
    emoji: "⚽",
    active: "bg-brand-600 text-cream border-brand-600 shadow-lg",
    chip: "bg-brand-600/15 text-brand-400 border-brand-600/40",
  },
  {
    id: "DEFENSIVA",
    label: "Defensiva",
    hint: "Pressing & Bloque",
    emoji: "🛡️",
    active: "bg-[#c62f32] text-cream border-[#c62f32] shadow-lg",
    chip: "bg-[#c62f32]/15 text-[#f3b0b0] border-[#c62f32]/40",
  },
  {
    id: "ABP",
    label: "A.B.P.",
    hint: "Balón Parado",
    emoji: "🚩",
    active: "bg-[#e3a93c] text-[#0a1a10] border-[#e3a93c] shadow-lg",
    chip: "bg-[#e3a93c]/15 text-[#e3a93c] border-[#e3a93c]/40",
  },
  {
    id: "TRANSICIONES",
    label: "Transiciones",
    hint: "Ataque-defensa y defensa-ataque",
    emoji: "🔄",
    active: "bg-[#8b5cf6] text-cream border-[#8b5cf6] shadow-lg",
    chip: "bg-[#8b5cf6]/15 text-[#c4b5fd] border-[#8b5cf6]/40",
  },
];

const EMPTY_PRESETS: Record<SuiteSectionId, string[]> = {
  OFENSIVA: [],
  DEFENSIVA: [],
  ABP: [],
  TRANSICIONES: [],
};

function cloneSuiteStroke(s: SuiteDrawStroke): SuiteDrawStroke {
  if (s.tool === "TEXT") return { ...s, pos: { ...s.pos } };
  if (s.tool === "RUN") return { ...s, points: s.points.map((pt) => ({ ...pt })) };
  return { ...s, start: { ...s.start }, end: { ...s.end } };
}

export function SuiteMasterPanel({
  matchId,
  session,
  elapsedSeconds,
  suitePlayers,
  saving,
  onSaveEvent,
  localVideo,
  onPickLocalVideo,
}: SuiteMasterPanelProps) {
  // ---- velocidad sincronizada x1 / x2 / x4 / x8 (del mock de la Suite) ----
  const [speed, setSpeed] = useState<1 | 2 | 4 | 8>(1);

  // ---- vídeo local + lienzo de dibujo sobre el vídeo ----
  const videoRef = useRef<HTMLVideoElement>(null);
  const clipStopRef = useRef<((e: Event) => void) | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawTool, setDrawTool] = useState<DrawTool>("NONE");
  const [drawColor, setDrawColor] = useState<string>(DRAW_COLORS[0]);
  const [drawWidth, setDrawWidth] = useState<number>(3);
  const [labelText, setLabelText] = useState<string>("2v1");
  const [strokes, setStrokes] = useState<SuiteDrawStroke[]>([]);
  const [selectedStrokeId, setSelectedStrokeId] = useState<string | null>(null);

  const activeStrokeRef = useRef<SuiteDrawStroke | null>(null);
  const draggingStrokeIdRef = useRef<string | null>(null);
  const rotateFixedLenRef = useRef<number>(40);
  const lastDragPtRef = useRef<SuitePoint | null>(null);
  const pointerActionRef = useRef<"DRAW" | "MOVE" | "ROTATE" | null>(null);

  // ---- vídeo activo: blob local manda; si no, mp4 directo de la sesión ----
  // (YouTube no se puede incrustar con controles de dibujo: aviso amable)
  const parsedSessionVideo = useMemo(
    () => parseVideoUrl(session?.videoUrl ?? null),
    [session?.videoUrl],
  );
  const directUrl = useMemo(() => {
    if (localVideo) return localVideo.src;
    return parsedSessionVideo?.kind === "direct" ? parsedSessionVideo.url : null;
  }, [localVideo, parsedSessionVideo]);

  // ---- secciones + escritura libre + intervalos Inicio/Fin ----
  const [activeSection, setActiveSection] = useState<SuiteSectionId>("OFENSIVA");
  const [sectionFreeText, setSectionFreeText] = useState<Record<SuiteSectionId, string>>({
    OFENSIVA: "",
    DEFENSIVA: "",
    ABP: "",
    TRANSICIONES: "",
  });
  const [sectionFreeStart, setSectionFreeStart] = useState<
    Record<SuiteSectionId, { sec: number; clock: string } | null>
  >({
    OFENSIVA: null,
    DEFENSIVA: null,
    ABP: null,
    TRANSICIONES: null,
  });

  // ---- presets por sección (COMPARTIDOS con la Suite Maestra: misma clave) ----
  const [sectionPresets, setSectionPresets] =
    useState<Record<SuiteSectionId, string[]>>(EMPTY_PRESETS);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SECTION_PRESETS_STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as Partial<Record<SuiteSectionId, string[]>>;
      setSectionPresets({
        OFENSIVA: Array.isArray(parsed.OFENSIVA) ? parsed.OFENSIVA : [],
        DEFENSIVA: Array.isArray(parsed.DEFENSIVA) ? parsed.DEFENSIVA : [],
        ABP: Array.isArray(parsed.ABP) ? parsed.ABP : [],
        TRANSICIONES: Array.isArray(parsed.TRANSICIONES) ? parsed.TRANSICIONES : [],
      });
    } catch {
      // localStorage roto: los presets nacen vacíos y ya se llenarán
    }
  }, []);
  useEffect(() => {
    try {
      window.localStorage.setItem(
        SECTION_PRESETS_STORAGE_KEY,
        JSON.stringify(sectionPresets),
      );
    } catch {
      // cuota llena / modo privado: los presets siguen en memoria
    }
  }, [sectionPresets]);

  // ---- libreta en directo POR PARTIDO (localStorage; sobrevive recargas) ----
  const [rows, setRows] = useState<SuiteLiveRow[]>([]);
  useEffect(() => {
    setRows(loadSuiteLiveRows(matchId));
  }, [matchId]);
  useEffect(() => {
    persistSuiteLiveRows(matchId, rows);
  }, [matchId, rows]);

  // ---- velocidad → playbackRate del vídeo ----
  useEffect(() => {
    const v = videoRef.current;
    if (v && directUrl) {
      try {
        v.playbackRate = speed;
      } catch {
        // algunos navegadores limitan playbackRate > 4
      }
    }
  }, [speed, directUrl]);

  useEffect(() => {
    return () => {
      if (clipStopRef.current && videoRef.current) {
        videoRef.current.removeEventListener("timeupdate", clipStopRef.current);
      }
    };
  }, []);

  // ---- render del lienzo (mismas reglas de dibujo que la Suite Maestra) ----
  const renderStrokes = useCallback(
    (list: SuiteDrawStroke[], draft: SuiteDrawStroke | null, highlightId: string | null) => {
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (!canvas || !stage) return;

      const rect = stage.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const drawSingle = (s: SuiteDrawStroke, isSelected: boolean) => {
        ctx.save();
        ctx.strokeStyle = s.color;
        ctx.fillStyle = s.color;
        ctx.lineWidth = s.width;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        if (s.tool === "TEXT") {
          const fontSize = Math.max(12, s.width * 4 + 4);
          ctx.font = `900 ${fontSize}px sans-serif`;
          const metrics = ctx.measureText(s.text);
          const padX = 6;
          const padY = 4;
          const boxW = metrics.width + padX * 2;
          const boxH = fontSize + padY * 2;
          ctx.fillStyle = "rgba(9, 24, 15, 0.78)";
          ctx.fillRect(s.pos.x - padX, s.pos.y - fontSize + 1 - padY, boxW, boxH);
          if (isSelected) {
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(s.pos.x - padX, s.pos.y - fontSize + 1 - padY, boxW, boxH);
            ctx.setLineDash([]);
          }
          ctx.fillStyle = s.color;
          ctx.fillText(s.text, s.pos.x, s.pos.y);
          ctx.restore();
          return;
        }

        if (s.tool === "ZONE") {
          const rx = Math.abs(s.end.x - s.start.x) / 2;
          const ry = Math.abs(s.end.y - s.start.y) / 2;
          const cx = (s.start.x + s.end.x) / 2;
          const cy = (s.start.y + s.end.y) / 2;
          if (rx > 1 || ry > 1) {
            ctx.beginPath();
            ctx.ellipse(cx, cy, Math.max(2, rx), Math.max(2, ry), 0, 0, Math.PI * 2);
            ctx.fillStyle = hexToRgba(s.color, isSelected ? 0.34 : 0.24);
            ctx.fill();
          }
          ctx.restore();
          return;
        }

        if (s.tool === "PASS" || s.tool === "LINE") {
          ctx.beginPath();
          ctx.moveTo(s.start.x, s.start.y);
          ctx.lineTo(s.end.x, s.end.y);
          ctx.stroke();

          if (s.tool === "PASS") {
            const angle = Math.atan2(s.end.y - s.start.y, s.end.x - s.start.x);
            const headLen = Math.max(12, s.width * 4);
            ctx.beginPath();
            ctx.moveTo(s.end.x, s.end.y);
            ctx.lineTo(
              s.end.x - headLen * Math.cos(angle - Math.PI / 6),
              s.end.y - headLen * Math.sin(angle - Math.PI / 6),
            );
            ctx.lineTo(
              s.end.x - headLen * Math.cos(angle + Math.PI / 6),
              s.end.y - headLen * Math.sin(angle + Math.PI / 6),
            );
            ctx.closePath();
            ctx.fill();
          }

          if (isSelected) {
            ctx.save();
            ctx.fillStyle = "#17301f";
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(s.start.x, s.start.y, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            const rotPt = getSuiteRotateHandlePoint(s);
            if (rotPt) {
              ctx.setLineDash([3, 3]);
              ctx.beginPath();
              ctx.moveTo(s.end.x, s.end.y);
              ctx.lineTo(rotPt.x, rotPt.y);
              ctx.stroke();
              ctx.setLineDash([]);

              ctx.fillStyle = "#38bdf8";
              ctx.beginPath();
              ctx.arc(rotPt.x, rotPt.y, 7, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
            ctx.restore();
          }

          ctx.restore();
          return;
        }

        // RUN — carreras punteadas (guard explícito para la unión)
        if (s.tool !== "RUN") {
          ctx.restore();
          return;
        }
        if (s.points.length < 2) {
          ctx.restore();
          return;
        }
        const p0 = s.points[0];
        const p1 = s.points[s.points.length - 1];
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i].x, s.points[i].y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        if (isSelected) {
          ctx.save();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(p0.x, p0.y, 5, 0, Math.PI * 2);
          ctx.moveTo(p1.x + 5, p1.y);
          ctx.arc(p1.x, p1.y, 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.restore();
      };

      for (const s of list) drawSingle(s, s.id === highlightId);
      if (draft) drawSingle(draft, true);
    },
    [],
  );

  useEffect(() => {
    renderStrokes(strokes, activeStrokeRef.current, selectedStrokeId);
  }, [strokes, selectedStrokeId, directUrl, renderStrokes]);

  useEffect(() => {
    const onResize = () =>
      renderStrokes(strokes, activeStrokeRef.current, selectedStrokeId);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [strokes, selectedStrokeId, renderStrokes]);

  // ---- interacción del lienzo (dibujar · mover · girar, Pointer Events) ----
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): SuitePoint => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drawTool === "NONE") return;
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
    const pt = getCanvasPoint(e);

    if (drawTool === "MOVE") {
      if (selectedStrokeId) {
        const currentSelected = strokes.find((s) => s.id === selectedStrokeId);
        if (
          currentSelected &&
          (currentSelected.tool === "PASS" || currentSelected.tool === "LINE") &&
          hitTestSuiteRotateHandle(currentSelected, pt)
        ) {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointerActionRef.current = "ROTATE";
          draggingStrokeIdRef.current = currentSelected.id;
          rotateFixedLenRef.current = Math.max(
            12,
            Math.hypot(
              currentSelected.end.x - currentSelected.start.x,
              currentSelected.end.y - currentSelected.start.y,
            ),
          );
          return;
        }
      }
      for (let i = strokes.length - 1; i >= 0; i--) {
        if (hitTestSuiteStroke(strokes[i], pt)) {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointerActionRef.current = "MOVE";
          draggingStrokeIdRef.current = strokes[i].id;
          lastDragPtRef.current = pt;
          setSelectedStrokeId(strokes[i].id);
          return;
        }
      }
      setSelectedStrokeId(null);
      return;
    }

    if (drawTool === "TEXT") {
      const cleanLabel = labelText.trim() || "Marca";
      const newId = `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const textStroke: SuiteDrawStroke = {
        id: newId,
        tool: "TEXT",
        color: drawColor,
        width: drawWidth,
        text: cleanLabel,
        pos: pt,
      };
      setSelectedStrokeId(newId);
      setStrokes((prev) => [...prev, textStroke]);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    pointerActionRef.current = "DRAW";
    const newId = `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const initial: SuiteDrawStroke =
      drawTool === "RUN"
        ? { id: newId, tool: "RUN", color: drawColor, width: drawWidth, points: [pt, pt] }
        : {
            id: newId,
            tool: drawTool,
            color: drawColor,
            width: drawWidth,
            start: pt,
            end: pt,
          };
    activeStrokeRef.current = initial;
    setSelectedStrokeId(newId);
    renderStrokes(strokes, initial, newId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);

    if (pointerActionRef.current === "ROTATE") {
      const targetId = draggingStrokeIdRef.current;
      if (!targetId) return;
      const fixedLen = rotateFixedLenRef.current;
      setStrokes((prev) =>
        prev.map((s) =>
          s.id === targetId ? rotateSuiteStrokeToPoint(s, pt, fixedLen) : s,
        ),
      );
      return;
    }

    if (pointerActionRef.current === "MOVE") {
      const targetId = draggingStrokeIdRef.current;
      const prevPt = lastDragPtRef.current;
      if (!targetId || !prevPt) return;
      const dx = pt.x - prevPt.x;
      const dy = pt.y - prevPt.y;
      lastDragPtRef.current = pt;
      setStrokes((prev) =>
        prev.map((s) => (s.id === targetId ? translateSuiteStroke(s, dx, dy) : s)),
      );
      return;
    }

    if (pointerActionRef.current !== "DRAW" || !activeStrokeRef.current) return;
    if (activeStrokeRef.current.tool === "TEXT") return;

    const current = activeStrokeRef.current;
    const updated: SuiteDrawStroke =
      current.tool === "RUN"
        ? { ...current, points: [...current.points, pt] }
        : { ...current, end: pt };
    activeStrokeRef.current = updated;
    renderStrokes(strokes, updated, updated.id);
  };

  const finishStroke = () => {
    if (pointerActionRef.current === "MOVE" || pointerActionRef.current === "ROTATE") {
      pointerActionRef.current = null;
      draggingStrokeIdRef.current = null;
      lastDragPtRef.current = null;
      return;
    }
    if (pointerActionRef.current !== "DRAW") return;
    pointerActionRef.current = null;

    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (finished && finished.tool !== "TEXT") {
      if (finished.tool === "RUN" && finished.points.length >= 2) {
        setStrokes((prev) => [...prev, finished]);
        return;
      }
      if (
        (finished.tool === "PASS" ||
          finished.tool === "LINE" ||
          finished.tool === "ZONE") &&
        Math.hypot(finished.end.x - finished.start.x, finished.end.y - finished.start.y) > 4
      ) {
        setStrokes((prev) => [...prev, finished]);
        return;
      }
    }
    renderStrokes(strokes, null, selectedStrokeId);
  };

  const undoStroke = () => {
    setStrokes((prev) => {
      const next = prev.slice(0, -1);
      setSelectedStrokeId(next[next.length - 1]?.id ?? null);
      return next;
    });
  };

  const clearStrokes = () => {
    activeStrokeRef.current = null;
    setSelectedStrokeId(null);
    setStrokes([]);
  };

  /// 🎨 Restaurar los dibujos guardados con un evento (como la Suite Maestra)
  const restoreEventAnnotations = (row: SuiteLiveRow) => {
    if (row.annotations.length === 0) return;
    const cloned = row.annotations.map((s, idx) => ({
      ...cloneSuiteStroke(s),
      id: `${s.id}-restored-${idx}`,
    }));
    setStrokes(cloned);
    setSelectedStrokeId(cloned[cloned.length - 1]?.id ?? null);
    if (videoRef.current && row.videoOffsetSec != null) {
      videoRef.current.pause();
      videoRef.current.currentTime = Math.max(0, row.videoOffsetSec);
    }
  };

  /// 📸 PNG con el fotograma del vídeo + los dibujos encima
  const exportSnapshot = () => {
    const video = videoRef.current;
    const overlay = canvasRef.current;
    if (!video || !overlay) return;
    const out = document.createElement("canvas");
    out.width = overlay.width || 1280;
    out.height = overlay.height || 720;
    const ctx = out.getContext("2d");
    if (!ctx) return;
    try {
      ctx.drawImage(video, 0, 0, out.width, out.height);
    } catch {
      ctx.fillStyle = "#09180f";
      ctx.fillRect(0, 0, out.width, out.height);
    }
    ctx.drawImage(overlay, 0, 0, out.width, out.height);
    const url = out.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `futbol-analisis-${formatSecondsShort(elapsedSeconds).replace(":", "-")}.png`;
    a.click();
  };

  const getSyncedSec = useCallback((): number | null => {
    const v = videoRef.current;
    if (v && directUrl && Number.isFinite(v.currentTime)) {
      return Math.round(v.currentTime * 10) / 10;
    }
    return null;
  }, [directUrl]);

  const handleVideoTimeUpdate = () => {
    // el reloj del tablón manda; el vídeo solo se reproduce
  };

  // ---- reproducción instantánea del auto-clip (−3s / +2s) ----
  const playClip = useCallback(
    (offset: number) => {
      const v = videoRef.current;
      if (!v || !directUrl) return;
      setDrawTool("NONE");
      const start = Math.max(0, offset - 3);
      const end = offset + 2;
      if (clipStopRef.current) v.removeEventListener("timeupdate", clipStopRef.current);
      v.currentTime = start;
      try {
        v.playbackRate = speed;
      } catch {
        // ignorar si el navegador limita la tasa
      }
      void v.play().catch(() => {
        // autoplay bloqueado: el míster le da a play y el clip continúa
      });
      const stop = () => {
        if (v.currentTime >= end) {
          v.pause();
          v.removeEventListener("timeupdate", stop);
          if (clipStopRef.current === stop) clipStopRef.current = null;
        }
      };
      clipStopRef.current = stop;
      v.addEventListener("timeupdate", stop);
    },
    [directUrl, speed],
  );

  // ---------- registro de eventos Suite (el tablón sella el minuto) ----------

  const saveLabelToSection = useCallback(
    (section: SuiteSectionId, label: string) => {
      const clean = label.trim();
      if (!clean) return;
      setSectionPresets((prev) => {
        const existing = prev[section];
        if (existing.some((item) => item.toLowerCase() === clean.toLowerCase())) {
          return prev;
        }
        return { ...prev, [section]: [clean, ...existing] };
      });
    },
    [],
  );

  const registerSuiteEvent = useCallback(
    async (params: {
      labelParts: Array<string | null | undefined>;
      section: SuiteSectionId;
      durationSec: number | null;
    }): Promise<SuiteSaveResult | null> => {
      const label = composeSuiteEventLabel(...params.labelParts);
      if (!label) return null;
      const videoSeconds = getSyncedSec();
      const snapshot = strokes.map(cloneSuiteStroke);
      const row = await onSaveEvent({
        eventLabel: label,
        section: params.section,
        videoSeconds,
        annotations: snapshot,
        durationSec: params.durationSec,
      });
      if (!row) return null; // el tablón ya avisó con su toast
      saveLabelToSection(params.section, label);
      setRows((prev) => [row, ...prev]);
      return row;
    },
    [getSyncedSec, onSaveEvent, saveLabelToSection, strokes],
  );

  const handleStartSectionFree = () => {
    const sec = getSyncedSec() ?? Math.max(0, Math.floor(elapsedSeconds));
    setSectionFreeStart((prev) => ({
      ...prev,
      [activeSection]: { sec, clock: formatSecondsShort(sec) },
    }));
  };

  const handleFinishSectionFree = async () => {
    const text = sectionFreeText[activeSection].trim() || `Evento ${activeSection}`;
    const startMark = sectionFreeStart[activeSection];
    const endSec = getSyncedSec() ?? Math.max(0, Math.floor(elapsedSeconds));
    const startSec = startMark ? Math.min(startMark.sec, endSec) : endSec;
    const durationSec = Math.max(0.5, Math.round((endSec - startSec) * 10) / 10);
    const rangeText = startMark
      ? `${formatSecondsShort(startSec)}-${formatSecondsShort(endSec)} (${durationSec}s)`
      : formatSecondsShort(endSec);
    const row = await registerSuiteEvent({
      labelParts: [text, rangeText],
      section: activeSection,
      durationSec,
    });
    if (!row) return;
    setSectionFreeText((prev) => ({ ...prev, [activeSection]: "" }));
    setSectionFreeStart((prev) => ({ ...prev, [activeSection]: null }));
  };

  const handleInstantSectionFree = async () => {
    const text = sectionFreeText[activeSection].trim();
    if (!text) return;
    const row = await registerSuiteEvent({
      labelParts: [text],
      section: activeSection,
      durationSec: null,
    });
    if (!row) return;
    setSectionFreeText((prev) => ({ ...prev, [activeSection]: "" }));
    setSectionFreeStart((prev) => ({ ...prev, [activeSection]: null }));
  };

  const handleSelectSavedSectionEvent = (presetLabel: string) => {
    setSectionFreeText((prev) => ({ ...prev, [activeSection]: presetLabel }));
  };

  const handleDeleteSavedSectionEvent = (presetLabel: string) => {
    setSectionPresets((prev) => ({
      ...prev,
      [activeSection]: prev[activeSection].filter((item) => item !== presetLabel),
    }));
  };

  // ---------- MÓDULO A.B.P. (misma maquinaria que la Suite Maestra) ----------
  const [abpAction, setAbpAction] = useState<string | null>(null);
  const [abpResults, setAbpResults] = useState<string[]>([]);
  const [abpFlash, setAbpFlash] = useState(false);
  const abpFlashRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (abpFlashRef.current) clearTimeout(abpFlashRef.current);
    };
  }, []);

  const abpLabel = composeAbpLabel(abpAction, abpResults);

  const toggleAbpResult = (r: string) => {
    setAbpResults((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r],
    );
  };

  const registerAbp = async () => {
    if (!abpLabel || saving) return;
    const row = await registerSuiteEvent({
      labelParts: [abpLabel],
      section: "ABP",
      durationSec: null,
    });
    if (!row) return;
    setAbpAction(null);
    setAbpResults([]);
    setAbpFlash(true);
    if (abpFlashRef.current) clearTimeout(abpFlashRef.current);
    abpFlashRef.current = setTimeout(() => setAbpFlash(false), 3500);
  };

  // ---------- PLANTILLA & CAP (misma ruta de datos que la Suite) ----------
  const [playerIdx, setPlayerIdx] = useState(0);
  const safePlayerIdx = Math.min(playerIdx, Math.max(0, suitePlayers.length - 1));
  const selectedPlayer = suitePlayers[safePlayerIdx] ?? null;

  // ---------- fila de la libreta: borrar ----------
  const handleDeleteRow = (rowId: string) => {
    setRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  const activeFreeStart = sectionFreeStart[activeSection];
  const currentSectionPresets = sectionPresets[activeSection];
  const sectionMeta = SUITE_LIVE_SECTIONS.find((s) => s.id === activeSection)!;

  return (
    <section
      className="rounded-3xl border border-[#1c3a26] bg-[#0f2317] p-4"
      aria-label="Suite Master en directo"
      data-testid="suite-live-board"
    >
      {/* ---------- cabecera: título + reloj del tablón + velocidades ---------- */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-brand-400" aria-hidden />
          <h2 className="text-sm font-bold text-[#dfe9d8]">
            Suite Master{" "}
            <span className="text-[#8aa28d]">// En directo · dibujo, velocidad, A.B.P. &amp; CAP</span>
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-[#1c3a26] bg-[#0a1a10] px-3 py-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8aa28d]">
              Partido:
            </span>
            <span
              className="font-mono text-sm font-bold tracking-wider text-brand-400"
              data-testid="suite-live-clock"
            >
              {formatClock(elapsedSeconds)}
            </span>
          </div>
          <div
            className="flex items-center gap-0.5 rounded-xl border border-[#1c3a26] bg-[#0a1a10] p-1"
            role="group"
            aria-label="Velocidad sincronizada de vídeo y cronómetro"
          >
            {SUITE_LIVE_SPEEDS.map((sp) => {
              const active = speed === sp;
              return (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  aria-pressed={active}
                  data-testid={`suite-live-speed-${sp}`}
                  className={`rounded-lg px-2 py-1 font-mono text-[10px] font-black transition ${
                    active
                      ? "bg-[#e3a93c] text-[#0a1a10] shadow-sm"
                      : "text-[#a9bca9] hover:bg-[#1c3a26]"
                  }`}
                >
                  x{sp}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* ---------- columna izquierda: vídeo + herramientas + libreta ---------- */}
        <div className="flex flex-col gap-3 lg:col-span-5">
          <div
            ref={stageRef}
            className="relative w-full overflow-hidden rounded-xl border border-[#1c3a26] bg-black shadow-inner"
          >
            {directUrl ? (
              <>
                <video
                  ref={videoRef}
                  src={directUrl}
                  controls
                  playsInline
                  onTimeUpdate={handleVideoTimeUpdate}
                  className="aspect-video w-full object-contain"
                  data-testid="suite-live-video"
                />
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishStroke}
                  onPointerCancel={finishStroke}
                  aria-label="Lienzo táctico sobre vídeo"
                  className={`absolute inset-x-0 top-0 h-[calc(100%-44px)] w-full touch-none ${
                    drawTool === "NONE"
                      ? "pointer-events-none"
                      : `${
                          drawTool === "MOVE"
                            ? "cursor-grab active:cursor-grabbing"
                            : "cursor-crosshair"
                        } pointer-events-auto z-20`
                  }`}
                  data-testid="suite-live-canvas"
                />
              </>
            ) : (
              <div
                className="flex aspect-video w-full flex-col items-center justify-center gap-1.5 p-4 text-center text-[#8aa28d]"
                data-testid="suite-live-video-empty"
              >
                <span className="text-xl" aria-hidden>
                  📺
                </span>
                <p className="text-[11px]">
                  Carga el MP4 de la grabación para dibujar sobre el vídeo.
                </p>
                {parsedSessionVideo?.kind === "youtube" && (
                  <p className="max-w-[300px] text-[10px] leading-snug text-[#a9bca9]">
                    El vídeo de la sesión es de YouTube: descárgalo y cárgalo aquí
                    como MP4 local para dibujar, girar flechas y exportar PNG.
                  </p>
                )}
                <button
                  type="button"
                  onClick={onPickLocalVideo}
                  data-testid="suite-live-video-pick"
                  className="mt-1 rounded-lg border border-brand-600/60 bg-brand-600/10 px-3 py-1.5 text-[11px] font-bold text-brand-400 transition-colors hover:bg-brand-600/20"
                >
                  📂 MP4 local
                </button>
              </div>
            )}
          </div>

          {directUrl && (
            <div
              className="space-y-1.5 rounded-xl border border-[#1c3a26] bg-[#0a1a10]/60 p-2"
              role="toolbar"
              aria-label="Herramientas tácticas de la Suite sobre el vídeo"
            >
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setDrawTool("NONE")}
                  aria-pressed={drawTool === "NONE"}
                  data-testid="suite-live-tool-none"
                  className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                    drawTool === "NONE"
                      ? "bg-brand-600 text-cream"
                      : "bg-[#1c3a26]/60 text-[#a9bca9] hover:bg-[#1c3a26]"
                  }`}
                >
                  🖱️ Ver
                </button>
                <button
                  type="button"
                  onClick={() => setDrawTool("MOVE")}
                  aria-pressed={drawTool === "MOVE"}
                  data-testid="suite-live-tool-move"
                  className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                    drawTool === "MOVE"
                      ? "bg-brand-600 text-cream"
                      : "bg-[#1c3a26]/60 text-[#a9bca9] hover:bg-[#1c3a26]"
                  }`}
                >
                  ✋ Mover / Girar
                </button>
                <button
                  type="button"
                  onClick={() => setDrawTool("PASS")}
                  aria-pressed={drawTool === "PASS"}
                  data-testid="suite-live-tool-pass"
                  className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                    drawTool === "PASS"
                      ? "bg-[#e3a93c] text-[#0a1a10]"
                      : "bg-[#1c3a26]/60 text-[#a9bca9] hover:bg-[#1c3a26]"
                  }`}
                >
                  ➔ Flecha
                </button>
                <button
                  type="button"
                  onClick={() => setDrawTool("RUN")}
                  aria-pressed={drawTool === "RUN"}
                  data-testid="suite-live-tool-run"
                  className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                    drawTool === "RUN"
                      ? "bg-[#e3a93c] text-[#0a1a10]"
                      : "bg-[#1c3a26]/60 text-[#a9bca9] hover:bg-[#1c3a26]"
                  }`}
                >
                  ⚡ Carrera
                </button>
                <button
                  type="button"
                  onClick={() => setDrawTool("ZONE")}
                  aria-pressed={drawTool === "ZONE"}
                  data-testid="suite-live-tool-zone"
                  className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                    drawTool === "ZONE"
                      ? "bg-[#e3a93c] text-[#0a1a10]"
                      : "bg-[#1c3a26]/60 text-[#a9bca9] hover:bg-[#1c3a26]"
                  }`}
                >
                  ⭕ Zona
                </button>
                <button
                  type="button"
                  onClick={() => setDrawTool("LINE")}
                  aria-pressed={drawTool === "LINE"}
                  data-testid="suite-live-tool-line"
                  className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                    drawTool === "LINE"
                      ? "bg-[#e3a93c] text-[#0a1a10]"
                      : "bg-[#1c3a26]/60 text-[#a9bca9] hover:bg-[#1c3a26]"
                  }`}
                >
                  📏 Línea
                </button>
                <button
                  type="button"
                  onClick={() => setDrawTool("TEXT")}
                  aria-pressed={drawTool === "TEXT"}
                  data-testid="suite-live-tool-text"
                  className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                    drawTool === "TEXT"
                      ? "bg-[#e3a93c] text-[#0a1a10]"
                      : "bg-[#1c3a26]/60 text-[#a9bca9] hover:bg-[#1c3a26]"
                  }`}
                >
                  🏷️ Texto
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#1c3a26] pt-1.5">
                <div className="flex items-center gap-1">
                  {DRAW_COLORS.map((c, ci) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDrawColor(c)}
                      aria-label={`Color ${c}`}
                      data-testid={`suite-live-color-${ci}`}
                      className={`h-4 w-4 rounded-full border transition ${
                        drawColor === c
                          ? "scale-110 border-cream ring-2 ring-brand-400/50"
                          : "border-white/25 opacity-80"
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                  <select
                    aria-label="Grosor del trazo"
                    value={drawWidth}
                    onChange={(e) => setDrawWidth(Number(e.target.value))}
                    data-testid="suite-live-width"
                    className="ml-1 rounded-md border border-[#2a4a34] bg-[#0a1a10] px-1.5 py-0.5 text-[10px] font-bold text-[#dfe9d8]"
                  >
                    <option value={2}>Fino</option>
                    <option value={3}>Medio</option>
                    <option value={6}>Grueso</option>
                  </select>
                  {drawTool === "TEXT" && (
                    <input
                      type="text"
                      value={labelText}
                      onChange={(e) => setLabelText(e.target.value)}
                      placeholder="Etiqueta..."
                      aria-label="Etiqueta de texto"
                      data-testid="suite-live-label"
                      className="ml-1 w-24 rounded-md border border-[#2a4a34] bg-[#0a1a10] px-1.5 py-0.5 text-[10px] font-bold text-[#dfe9d8] placeholder:text-[#4a5f4c]"
                    />
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={undoStroke}
                    disabled={strokes.length === 0}
                    title="Deshacer último trazo"
                    aria-label="Deshacer último trazo"
                    data-testid="suite-live-undo"
                    className="rounded-md border border-[#2a4a34] bg-[#1c3a26]/60 px-1.5 py-0.5 text-[10px] font-bold text-[#dfe9d8] disabled:opacity-35"
                  >
                    ↩
                  </button>
                  <button
                    type="button"
                    onClick={clearStrokes}
                    disabled={strokes.length === 0}
                    title="Borrar todos los dibujos"
                    aria-label="Borrar todos los dibujos"
                    data-testid="suite-live-clear"
                    className="rounded-md border border-[#2a4a34] bg-[#1c3a26]/60 px-1.5 py-0.5 text-[10px] font-bold text-[#dfe9d8] disabled:opacity-35"
                  >
                    🗑️
                  </button>
                  <button
                    type="button"
                    onClick={exportSnapshot}
                    title="Guardar captura PNG con dibujos"
                    aria-label="Guardar captura PNG con dibujos"
                    data-testid="suite-live-png"
                    className="rounded-md bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-cream hover:bg-brand-500"
                  >
                    📸 PNG
                  </button>
                </div>
              </div>
            </div>
          )}

          {directUrl && (
            <div className="flex items-center justify-between gap-2 px-1">
              <p
                className="truncate font-mono text-[10px] text-brand-400"
                data-testid="suite-live-video-name"
              >
                🎞️ {localVideo ? localVideo.name : "MP4 de la sesión"} · {speed}x
              </p>
              <button
                type="button"
                onClick={onPickLocalVideo}
                className="shrink-0 text-[10px] font-bold text-brand-400 underline"
                data-testid="suite-live-video-change"
              >
                Cambiar MP4
              </button>
            </div>
          )}

          {/* ---------- libreta en directo del partido ---------- */}
          <div
            className="min-h-[120px] flex-1 rounded-xl border border-[#1c3a26] bg-[#0a1a10]/60 p-2"
            data-testid="suite-live-history"
          >
            <span className="mb-1 block text-[10px] font-semibold text-[#8aa28d]">
              Libreta Suite en directo ({rows.length}) · se guarda en este navegador
            </span>
            {rows.length === 0 ? (
              <p
                className="px-1 text-[11px] italic text-[#6d8070]"
                data-testid="suite-live-empty"
              >
                Elige una sección, escribe tu evento y usa Inicio / Fin, o compón un
                A.B.P.: quedará aquí con su minuto y sus dibujos.
              </p>
            ) : (
              <ul className="space-y-1" data-testid="suite-live-list">
                {rows.map((r) => {
                  const chip = SUITE_LIVE_SECTIONS.find((s) => s.id === r.section);
                  return (
                    <li
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded border border-[#1c3a26] bg-[#0f2317] px-2 py-1.5 text-[11px]"
                      data-testid={`suite-live-row-${r.id}`}
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span
                          className="shrink-0 font-mono font-bold text-brand-400"
                          data-testid={`suite-live-time-${r.id}`}
                        >
                          [{r.clockText}]
                        </span>
                        <span
                          className="truncate font-bold text-[#dfe9d8]"
                          data-testid={`suite-live-label-${r.id}`}
                        >
                          {r.eventLabel}
                        </span>
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-black uppercase ${chip?.chip ?? SUITE_LIVE_SECTIONS[0].chip}`}
                          data-testid={`suite-live-section-${r.id}`}
                        >
                          {r.sectionLabel}
                        </span>
                        {r.annotationCount > 0 && (
                          <button
                            type="button"
                            onClick={() => restoreEventAnnotations(r)}
                            title="Cargar los dibujos de este evento en el vídeo"
                            className="shrink-0 rounded bg-[#e3a93c]/15 px-1.5 py-0.5 text-[9px] font-black text-[#e3a93c]"
                            data-testid={`suite-live-art-${r.id}`}
                          >
                            🎨 {r.annotationCount}
                          </button>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {r.videoOffsetSec != null && directUrl && (
                          <button
                            type="button"
                            onClick={() => playClip(r.videoOffsetSec!)}
                            className="rounded bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-cream transition-colors hover:bg-brand-400"
                            aria-label="Reproducir el clip del instante registrado"
                            data-testid={`suite-live-clip-${r.id}`}
                          >
                            ▶ Clip
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(r.id)}
                          aria-label={`Borrar evento ${r.eventLabel}`}
                          title="Borrar de la libreta"
                          className="rounded border border-[#2a4a34] bg-[#0a1a10] px-2 py-0.5 text-[10px] font-bold text-[#f3b0b0] hover:bg-[#1c3a26]"
                          data-testid={`suite-live-del-${r.id}`}
                        >
                          🗑️
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* ---------- columna derecha: secciones + escritura + A.B.P. + CAP ---------- */}
        <div className="flex flex-col gap-2.5 rounded-xl border border-[#1c3a26] bg-[#0a1a10]/40 p-2.5 lg:col-span-7">
          {/* botonera de secciones */}
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#1c3a26] bg-[#0f2317] p-1.5 sm:grid-cols-4">
            {SUITE_LIVE_SECTIONS.map((s) => {
              const active = s.id === activeSection;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSection(s.id)}
                  aria-pressed={active}
                  data-testid={`suite-live-section-${s.id}`}
                  className={`flex flex-col items-center gap-0.5 rounded-lg border px-1 py-2 text-[11px] font-bold transition ${
                    active
                      ? s.active
                      : "border-transparent bg-[#0a1a10] text-[#8aa28d] hover:text-[#dfe9d8]"
                  }`}
                  aria-label={`Sección ${s.label}`}
                >
                  <span>
                    <span aria-hidden>{s.emoji}</span> {s.label}
                  </span>
                  <span className="text-[8px] font-normal opacity-80">{s.hint}</span>
                </button>
              );
            })}
          </div>

          {/* escritura libre con Inicio / Fin + presets compartidos */}
          <div className="rounded-lg border border-[#1c3a26] bg-[#0f2317] p-2.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
              <span
                className="text-[10px] font-black uppercase tracking-wider text-brand-400"
                data-testid="suite-live-section-title"
              >
                ESCRITURA LIBRE — SECCIÓN [{sectionMeta.id}]
              </span>
              {activeFreeStart && (
                <span
                  className="rounded-md bg-[#e3a93c]/15 px-2 py-0.5 font-mono text-[10px] font-black text-[#e3a93c]"
                  data-testid="suite-live-start-chip"
                >
                  Inicio marcado: {activeFreeStart.clock}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={sectionFreeText[activeSection]}
                onChange={(e) =>
                  setSectionFreeText((prev) => ({
                    ...prev,
                    [activeSection]: e.target.value,
                  }))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (activeFreeStart) {
                      void handleFinishSectionFree();
                    } else {
                      void handleInstantSectionFree();
                    }
                  }
                }}
                placeholder={`Escribe el evento en ${sectionMeta.label.toLowerCase()}…`}
                aria-label={`Escribir evento en ${sectionMeta.label}`}
                data-testid="suite-live-text"
                className="min-w-[180px] flex-1 rounded-xl border border-[#2a4a34] bg-[#0a1a10] px-3 py-2 text-[12px] font-bold text-[#dfe9d8] placeholder:text-[#4a5f4c] focus:border-brand-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleStartSectionFree}
                className={`rounded-xl px-3 py-2 text-[10px] font-black uppercase transition ${
                  activeFreeStart
                    ? "border border-brand-400/40 bg-brand-400/10 text-brand-400"
                    : "bg-brand-600 text-cream hover:bg-brand-500"
                }`}
                data-testid="suite-live-start"
              >
                ▶ Inicio
              </button>
              <button
                type="button"
                onClick={() => void handleFinishSectionFree()}
                disabled={saving || (!activeFreeStart && !sectionFreeText[activeSection].trim())}
                className={`rounded-xl px-3 py-2 text-[10px] font-black uppercase transition ${
                  activeFreeStart || sectionFreeText[activeSection].trim()
                    ? "bg-[#b91c1c] text-white shadow-sm hover:bg-[#991b1b] disabled:opacity-60"
                    : "cursor-not-allowed bg-[#1c3a26] text-[#4a5f4c]"
                }`}
                data-testid="suite-live-finish"
              >
                {saving ? <Loader2 className="inline w-3 h-3 animate-spin" aria-hidden /> : "⏹"} Fin
              </button>
              <button
                type="button"
                onClick={() => void handleInstantSectionFree()}
                disabled={saving || !sectionFreeText[activeSection].trim()}
                className={`rounded-xl px-3 py-2 text-[10px] font-black transition ${
                  sectionFreeText[activeSection].trim()
                    ? "bg-brand-600 text-cream shadow-sm hover:bg-brand-500 disabled:opacity-60"
                    : "cursor-not-allowed bg-[#1c3a26] text-[#4a5f4c]"
                }`}
                data-testid="suite-live-instant"
              >
                Registrar ➔
              </button>
            </div>

            <div className="mt-3 border-t border-[#1c3a26] pt-2.5">
              <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-[#8aa28d]">
                Eventos registrados en [{sectionMeta.id}] para elegir de nuevo ({currentSectionPresets.length}) · compartidos con la Suite Maestra
              </p>
              {currentSectionPresets.length === 0 ? (
                <p
                  className="text-[11px] italic text-[#6d8070]"
                  data-testid="suite-live-presets-empty"
                >
                  Al registrar un evento en {sectionMeta.label}, aparecerá aquí y también
                  en la Suite Maestra (misma libreta de la casa).
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5" data-testid="suite-live-presets">
                  {currentSectionPresets.map((item) => {
                    const isCurrent =
                      sectionFreeText[activeSection].trim().toLowerCase() ===
                      item.toLowerCase();
                    return (
                      <div
                        key={item}
                        className={`inline-flex items-center overflow-hidden rounded-xl border transition ${
                          isCurrent
                            ? "border-brand-400 bg-brand-600 text-cream shadow-sm"
                            : "border-[#2a4a34] bg-[#0a1a10] text-[#dfe9d8] hover:border-brand-400/50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectSavedSectionEvent(item)}
                          className="px-2.5 py-1.5 text-[11px] font-bold hover:opacity-85"
                        >
                          {item}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedSectionEvent(item)}
                          aria-label={`Borrar evento guardado ${item}`}
                          title="Borrar de esta sección"
                          className={`border-l px-2 py-1.5 text-[10px] font-black transition ${
                            isCurrent
                              ? "border-cream/25 text-cream/85 hover:bg-black/20 hover:text-white"
                              : "border-[#2a4a34] text-[#f3b0b0] hover:bg-[#1c3a26]"
                          }`}
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* MÓDULO A.B.P. — mismo catálogo que la Suite Maestra */}
          <div className="grid grid-cols-1 gap-2 rounded-lg border border-[#1c3a26] bg-[#0f2317] p-2.5 sm:grid-cols-3">
            <div>
              <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-[#8aa28d]">
                1. Acciones A.B.P.
              </span>
              <div className="space-y-1.5">
                {SUITE_ABP_ACTIONS.map((a) => (
                  <div
                    key={a.id}
                    className="grid grid-cols-2 gap-1 rounded-xl border border-[#2a4a34] bg-[#0a1a10] p-1"
                    data-testid={`suite-live-abp-tile-${a.id}`}
                  >
                    {a.sides.map((side, si) => {
                      const isActive = abpAction === side;
                      return (
                        <button
                          key={side}
                          type="button"
                          onClick={() => setAbpAction(isActive ? null : side)}
                          aria-pressed={isActive}
                          data-testid={`suite-live-abp-side-${a.id}-${si === 0 ? "favor" : "contra"}`}
                          className={`rounded-lg px-1 py-2 text-center text-[10px] font-black leading-tight transition ${
                            isActive
                              ? "bg-[#e3a93c] text-[#0a1a10] shadow"
                              : "text-[#a9bca9] hover:bg-[#1c3a26]"
                          }`}
                        >
                          {side}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-[#8aa28d]">
                2. Resultado &amp; franja temporal
              </span>
              <div className="grid grid-cols-2 gap-1">
                {SUITE_ABP_RESULTS.map((r, i) => {
                  const isActive = abpResults.includes(r);
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => toggleAbpResult(r)}
                      aria-pressed={isActive}
                      data-testid={`suite-live-abp-result-${i}`}
                      className={`rounded-lg border px-1.5 py-2 text-[10px] font-bold transition ${
                        isActive
                          ? "border-brand-400 bg-brand-600 text-cream shadow"
                          : "border-[#2a4a34] bg-[#0a1a10] text-[#a9bca9] hover:border-brand-400/40"
                      }`}
                    >
                      {r}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col">
              <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-[#8aa28d]">
                3. Componer &amp; registrar
              </span>
              <div
                className="flex flex-1 flex-col rounded-xl border border-brand-400/30 bg-brand-600/5 p-2 text-center"
                data-testid="suite-live-abp-state"
              >
                {abpLabel ? (
                  <p
                    className="break-words rounded-lg border border-[#2a4a34] bg-[#0a1a10] px-2 py-1 text-[11px] font-black text-brand-400"
                    data-testid="suite-live-abp-compose"
                  >
                    {abpLabel}
                  </p>
                ) : (
                  <p
                    className="text-[10px] italic text-[#6d8070]"
                    data-testid="suite-live-abp-compose-empty"
                  >
                    Elige acción y resultado para componer el evento.
                  </p>
                )}
                <span className="mt-1 font-mono text-[10px] font-bold text-[#8aa28d]">
                  Sello del reloj: {formatClock(elapsedSeconds)}
                </span>
                <button
                  type="button"
                  onClick={() => void registerAbp()}
                  disabled={!abpLabel || saving}
                  data-testid="suite-live-abp-register"
                  className={`mt-2 rounded-xl px-3 py-2 text-[11px] font-black transition ${
                    abpLabel && !saving
                      ? "bg-brand-600 text-cream shadow hover:bg-brand-500"
                      : "cursor-not-allowed bg-[#1c3a26] text-[#4a5f4c]"
                  }`}
                >
                  Registrar en directo ➔
                </button>
                {abpFlash && (
                  <p
                    className="mt-1 text-center text-[10px] font-bold text-brand-400"
                    data-testid="suite-live-abp-flash"
                  >
                    ✔ Registrado en la libreta en directo
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* PLANTILLA & CAP — 4 bloques × 6 métricas con la ficha vigente */}
          <div className="rounded-lg border border-[#1c3a26] bg-[#0f2317] p-2.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
              <span
                className="text-[10px] font-black uppercase tracking-wider text-brand-400"
                data-testid="suite-live-cap-title"
              >
                Plantilla &amp; CAP — capacidades del jugador
              </span>
              {selectedPlayer && (
                <span
                  className="rounded-lg border border-[#2a4a34] bg-[#0a1a10] px-2 py-0.5 text-[10px] font-black text-brand-400"
                  data-testid="suite-live-overall"
                >
                  {selectedPlayer.hasEval
                    ? `Media global ${selectedPlayer.overall}/10`
                    : "Sin evaluación vigente"}
                </span>
              )}
            </div>

            {suitePlayers.length === 0 ? (
              <p
                className="rounded-xl border border-[#1c3a26] bg-[#0a1a10]/60 px-3 py-3 text-center text-[11px] italic text-[#6d8070]"
                data-testid="suite-live-players-empty"
              >
                No hay jugadores activos en la plantilla del equipo.
              </p>
            ) : (
              <>
                <div
                  className="flex gap-1.5 overflow-x-auto rounded-xl border border-[#1c3a26] bg-[#0a1a10] p-2"
                  data-testid="suite-live-players"
                >
                  {suitePlayers.map((p, i) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPlayerIdx(i)}
                      aria-pressed={i === safePlayerIdx}
                      data-testid={`suite-live-player-${i}`}
                      className={`flex-none rounded-xl border px-2.5 py-1.5 text-left transition ${
                        i === safePlayerIdx
                          ? "border-brand-400 bg-brand-600 text-cream shadow"
                          : "border-[#2a4a34] bg-[#0a1a10] hover:border-brand-400/40"
                      }`}
                    >
                      <span
                        className="block text-[11px] font-black"
                        data-testid={`suite-live-player-name-${i}`}
                      >
                        {p.shirtNumber != null ? `${p.shirtNumber} · ` : ""}
                        {p.name}
                      </span>
                      <span
                        className={`block text-[9px] font-semibold ${
                          i === safePlayerIdx ? "text-cream/80" : "text-[#8aa28d]"
                        }`}
                      >
                        {p.hasEval ? `Media ${p.overall}/10` : "Sin evaluar"}
                      </span>
                    </button>
                  ))}
                </div>

                {selectedPlayer && (
                  <div className="mt-2">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <p
                        className="text-[12px] font-bold text-brand-400"
                        data-testid="suite-live-player-title"
                      >
                        {selectedPlayer.name}
                        {selectedPlayer.position ? (
                          <span className="ml-2 font-semibold text-[#8aa28d]">
                            {selectedPlayer.position}
                          </span>
                        ) : null}
                      </p>
                      <Link
                        href={`/dashboard/players/${selectedPlayer.id}`}
                        data-testid={`suite-live-open-${safePlayerIdx}`}
                        className="rounded-lg bg-brand-600 px-2.5 py-1.5 text-[11px] font-bold text-cream shadow-sm transition hover:bg-brand-500"
                      >
                        Evaluación completa · Ficha de Rendimiento →
                      </Link>
                    </div>

                    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                      {selectedPlayer.blocks.map((b) => (
                        <section
                          key={b.key}
                          className="rounded-xl border border-[#1c3a26] bg-[#0a1a10]/60 p-2"
                          data-testid={`suite-live-bloque-${b.key}`}
                        >
                          <div className="mb-1.5 flex items-center justify-between">
                            <span
                              className={`rounded-lg px-2 py-1 text-[10px] font-black ${b.headerClass}`}
                            >
                              {b.title}
                            </span>
                            <span
                              className="rounded-lg border border-[#2a4a34] bg-[#0a1a10] px-2 py-0.5 font-mono text-[10px] font-black"
                              style={{ color: b.accent }}
                              data-testid={`suite-live-avg-${b.key}`}
                            >
                              {b.avg ? `Avg ${b.avg}` : "Avg —"}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            {b.metrics.map((m, mi) => (
                              <div
                                key={`${b.key}-${mi}`}
                                className="flex items-center justify-between rounded-lg border border-[#1c3a26] bg-[#0a1a10] px-2 py-1 text-[10px]"
                                data-testid={`suite-live-metric-${b.key}-${mi}`}
                              >
                                <span className="truncate pr-1 font-semibold text-[#dfe9d8]">
                                  {m.label}
                                </span>
                                <span
                                  className={`flex-none font-mono font-black ${
                                    m.score == null
                                      ? "text-[#6d8070]"
                                      : m.score >= 8
                                        ? "text-brand-400"
                                        : m.score >= 6
                                          ? "text-[#e3a93c]"
                                          : "text-[#f3b0b0]"
                                  }`}
                                >
                                  {m.score == null ? "—" : `${m.score}/10`}
                                </span>
                              </div>
                            ))}
                          </div>
                        </section>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
