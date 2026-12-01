"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  SUITE_SECTIONS,
  SUITE_ABP_ACTIONS,
  SUITE_ABP_RESULTS,
  composeAbpLabel,
  formatSuiteClock,
  loadSuiteEvents,
  persistSuiteEvents,
  type SuiteEvent,
  type SuiteSectionId,
  type SuiteTab,
} from "@/lib/tactical-suite";

export type SuitePlayerBlock = {
  key: string;
  title: string;
  accent: string;
  headerClass: string;
  metrics: { label: string; score: number | null }[];
  avg: string | null;
};

export type SuitePlayerData = {
  id: string;
  name: string;
  shirtNumber: number | null;
  position: string | null;
  hasEval: boolean;
  overall: string | null;
  blocks: SuitePlayerBlock[];
};

type Props = { players: SuitePlayerData[] };

type AnalysisMode = "DIRECTO" | "DATOS" | "PLANTILLA" | "ABP";
type FreeSectionId = Extract<
  SuiteSectionId,
  "OFENSIVA" | "DEFENSIVA" | "ABP" | "TRANSICIONES"
>;
type DrawTool = "NONE" | "MOVE" | "PASS" | "RUN" | "ZONE" | "LINE" | "TEXT";
type SpeedMultiplier = 1 | 2 | 4 | 8;

type Point = { x: number; y: number };

type DrawStroke =
  | {
      id: string;
      tool: "PASS" | "LINE";
      color: string;
      width: number;
      start: Point;
      end: Point;
    }
  | {
      id: string;
      tool: "RUN";
      color: string;
      width: number;
      points: Point[];
    }
  | {
      id: string;
      tool: "ZONE";
      color: string;
      width: number;
      start: Point;
      end: Point;
    }
  | {
      id: string;
      tool: "TEXT";
      color: string;
      width: number;
      text: string;
      pos: Point;
    };

type CustomEventSlot = {
  id: string;
  name: string;
  startSec: number | null;
  startClock: string | null;
};

type RecordedIntervalEvent = SuiteEvent & {
  startSec?: number | null;
  endSec?: number | null;
  durationSec?: number | null;
  annotations?: DrawStroke[];
};

const CUSTOM_SLOTS_STORAGE_KEY = "catedra_custom_video_events_v1";
const SPEEDS: SpeedMultiplier[] = [1, 2, 4, 8];

const TOP_MODES: Array<{ id: AnalysisMode; label: string; tab?: SuiteTab }> = [
  { id: "DIRECTO", label: "DIRECTO & VIDEO", tab: "DIRECTO" },
  { id: "DATOS", label: "DATOS", tab: "DIRECTO" },
  { id: "PLANTILLA", label: "PLANTILLA & CAP", tab: "PLANTILLA" },
  { id: "ABP", label: "MODULO A.B.P.", tab: "ABP" },
];

const EXTRA_SECTION_META: Record<
  string,
  { emoji: string; label: string; hint: string; chip: string }
> = {
  TRANSICIONES: {
    emoji: "🔄",
    label: "TRANSICIONES",
    hint: "Ataque-defensa y defensa-ataque",
    chip: "border-amber-600/30 bg-amber-100/80 text-amber-900",
  },
};

const DRAW_COLORS = ["#facc15", "#ef4444", "#a8d878", "#38bdf8", "#ffffff"];

function formatSecondsShort(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(250, 204, 21, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

function getRotateHandlePoint(s: DrawStroke): Point | null {
  if (s.tool !== "PASS" && s.tool !== "LINE") return null;
  const angle = Math.atan2(s.end.y - s.start.y, s.end.x - s.start.x);
  const offsetDist = 20;
  return {
    x: s.end.x + Math.cos(angle) * offsetDist,
    y: s.end.y + Math.sin(angle) * offsetDist,
  };
}

function hitTestRotateHandle(s: DrawStroke, pt: Point): boolean {
  const handle = getRotateHandlePoint(s);
  if (!handle) return false;
  return Math.hypot(pt.x - handle.x, pt.y - handle.y) <= 12;
}

function hitTestStroke(s: DrawStroke, pt: Point): boolean {
  if (s.tool === "TEXT") {
    const fontSize = Math.max(12, s.width * 4 + 4);
    const estW = Math.max(36, s.text.length * (fontSize * 0.62) + 12);
    const estH = fontSize + 10;
    return (
      pt.x >= s.pos.x - 8 &&
      pt.x <= s.pos.x + estW &&
      pt.y >= s.pos.y - estH + 4 &&
      pt.y <= s.pos.y + 8
    );
  }

  if (s.tool === "PASS" || s.tool === "LINE") {
    const threshold = Math.max(11, s.width * 3 + 7);
    return distToSegment(pt, s.start, s.end) <= threshold;
  }

  if (s.tool === "ZONE") {
    const rx = Math.max(8, Math.abs(s.end.x - s.start.x) / 2);
    const ry = Math.max(8, Math.abs(s.end.y - s.start.y) / 2);
    const cx = (s.start.x + s.end.x) / 2;
    const cy = (s.start.y + s.end.y) / 2;
    const norm = ((pt.x - cx) ** 2) / (rx * rx) + ((pt.y - cy) ** 2) / (ry * ry);
    return norm <= 1.05;
  }

  if (s.points.length < 2) return false;
  const threshold = Math.max(10, s.width * 3 + 6);
  for (let i = 0; i < s.points.length - 1; i++) {
    if (distToSegment(pt, s.points[i], s.points[i + 1]) <= threshold) {
      return true;
    }
  }
  return false;
}

function translateStroke(s: DrawStroke, dx: number, dy: number): DrawStroke {
  if (s.tool === "TEXT") {
    return {
      ...s,
      pos: { x: s.pos.x + dx, y: s.pos.y + dy },
    };
  }
  if (s.tool === "PASS" || s.tool === "LINE" || s.tool === "ZONE") {
    return {
      ...s,
      start: { x: s.start.x + dx, y: s.start.y + dy },
      end: { x: s.end.x + dx, y: s.end.y + dy },
    };
  }
  return {
    ...s,
    points: s.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })),
  };
}

function rotateStrokeToPoint(
  s: DrawStroke,
  pt: Point,
  fixedLength: number,
): DrawStroke {
  if (s.tool !== "PASS" && s.tool !== "LINE") return s;
  const angle = Math.atan2(pt.y - s.start.y, pt.x - s.start.x);
  return {
    ...s,
    end: {
      x: s.start.x + Math.cos(angle) * fixedLength,
      y: s.start.y + Math.sin(angle) * fixedLength,
    },
  };
}

export function TacticalSuiteMaster({ players }: Props) {
  const [mode, setMode] = useState<AnalysisMode>("DIRECTO");

  // ---- velocidad sincronizada x1 / x2 / x4 / x8 ----
  const [speed, setSpeed] = useState<SpeedMultiplier>(1);

  // ---- cronómetro sincronizado ----
  const [matchSeconds, setMatchSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ---- vídeo local + pizarra táctica sobre el vídeo ----
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [videoFileName, setVideoFileName] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const clipStopRef = useRef<((e: Event) => void) | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawTool, setDrawTool] = useState<DrawTool>("NONE");
  const [drawColor, setDrawColor] = useState<string>("#facc15");
  const [drawWidth, setDrawWidth] = useState<number>(3);
  const [labelText, setLabelText] = useState<string>("2v1");
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const [selectedStrokeId, setSelectedStrokeId] = useState<string | null>(null);

  const activeStrokeRef = useRef<DrawStroke | null>(null);
  const draggingStrokeIdRef = useRef<string | null>(null);
  const rotateFixedLenRef = useRef<number>(40);
  const lastDragPtRef = useRef<Point | null>(null);
  const pointerActionRef = useRef<"DRAW" | "MOVE" | "ROTATE" | null>(null);

  // ---- secciones activas: OFENSIVA, DEFENSIVA, ABP, TRANSICIONES ----
  const baseFreeSections = SUITE_SECTIONS.filter(
    (s): s is (typeof SUITE_SECTIONS)[number] & { id: FreeSectionId } =>
      s.id === "OFENSIVA" || s.id === "DEFENSIVA" || s.id === "ABP",
  );
  const visibleSections: Array<{
    id: FreeSectionId;
    emoji: string;
    label: string;
    hint: string;
    chip: string;
  }> = [
    ...baseFreeSections,
    {
      id: "TRANSICIONES",
      ...EXTRA_SECTION_META.TRANSICIONES,
    },
  ];
  const [activeSection, setActiveSection] = useState<FreeSectionId>("OFENSIVA");

  // ---- escritura libre por sección ----
  const [sectionFreeText, setSectionFreeText] = useState<Record<FreeSectionId, string>>({
    OFENSIVA: "",
    DEFENSIVA: "",
    ABP: "",
    TRANSICIONES: "",
  });
  const [sectionFreeStart, setSectionFreeStart] = useState<
    Record<FreeSectionId, { sec: number; clock: string } | null>
  >({
    OFENSIVA: null,
    DEFENSIVA: null,
    ABP: null,
    TRANSICIONES: null,
  });

  // ---- eventos editables con botones de INICIO y FIN ----
  const [customEvents, setCustomEvents] = useState<CustomEventSlot[]>([
    { id: "ev-1", name: "Evento 1", startSec: null, startClock: null },
    { id: "ev-2", name: "Evento 2", startSec: null, startClock: null },
    { id: "ev-3", name: "Evento 3", startSec: null, startClock: null },
  ]);
  const [newEventName, setNewEventName] = useState("");

  // ---- libreta de eventos + confirmación de borrado ----
  const [events, setEvents] = useState<RecordedIntervalEvent[]>([]);
  const [confirmClearEvents, setConfirmClearEvents] = useState(false);

  // ---- módulo A.B.P. ----
  const [abpAction, setAbpAction] = useState<string | null>(null);
  const [abpResults, setAbpResults] = useState<string[]>([]);
  const [abpFlash, setAbpFlash] = useState(false);
  const abpFlashRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---- pestaña Plantilla ----
  const [playerIdx, setPlayerIdx] = useState(0);

  useEffect(() => {
    setEvents(loadSuiteEvents() as RecordedIntervalEvent[]);
    try {
      const saved = window.localStorage.getItem(CUSTOM_SLOTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CustomEventSlot[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCustomEvents(
            parsed.map((item, idx) => ({
              id: item.id || `ev-${idx + 1}`,
              name:
                typeof item.name === "string" && item.name.trim()
                  ? item.name
                  : `Evento ${idx + 1}`,
              startSec: null,
              startClock: null,
            })),
          );
        }
      }
    } catch {
      // ignorar errores de localStorage
    }
  }, []);

  useEffect(() => {
    try {
      const toSave = customEvents.map(({ id, name }) => ({
        id,
        name,
        startSec: null,
        startClock: null,
      }));
      window.localStorage.setItem(CUSTOM_SLOTS_STORAGE_KEY, JSON.stringify(toSave));
    } catch {
      // ignorar errores de cuota
    }
  }, [customEvents]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (abpFlashRef.current) clearTimeout(abpFlashRef.current);
      if (videoSrc) URL.revokeObjectURL(videoSrc);
    };
  }, [videoSrc]);

  useEffect(() => {
    persistSuiteEvents(events as SuiteEvent[]);
  }, [events]);

  useEffect(() => {
    const v = videoRef.current;
    if (v && videoSrc) {
      try {
        v.playbackRate = speed;
      } catch {
        // algunos navegadores limitan playbackRate > 4 o < 0.25
      }
    }
  }, [speed, videoSrc]);

  useEffect(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (!isTimerRunning || (videoSrc && videoRef.current && !videoRef.current.paused)) {
      return;
    }
    timerRef.current = setInterval(() => {
      setMatchSeconds((prev) => prev + speed);
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isTimerRunning, speed, videoSrc]);

  const renderStrokes = useCallback(
    (list: DrawStroke[], draft: DrawStroke | null, highlightId: string | null) => {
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

      const drawSingle = (s: DrawStroke, isSelected: boolean) => {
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

            const rotPt = getRotateHandlePoint(s);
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

        if (s.points.length < 2) {
          ctx.restore();
          return;
        }

        const p0 = s.points[0];
        const p1 = s.points[s.points.length - 1];

        if (s.tool === "RUN") {
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          for (let i = 1; i < s.points.length; i++) {
            ctx.lineTo(s.points[i].x, s.points[i].y);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }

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
  }, [strokes, selectedStrokeId, videoSrc, mode, renderStrokes]);

  useEffect(() => {
    const onResize = () =>
      renderStrokes(strokes, activeStrokeRef.current, selectedStrokeId);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [strokes, selectedStrokeId, renderStrokes]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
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
          hitTestRotateHandle(currentSelected, pt)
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
        if (hitTestStroke(strokes[i], pt)) {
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
      const textStroke: DrawStroke = {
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

    const initial: DrawStroke =
      drawTool === "RUN"
        ? {
            id: newId,
            tool: "RUN",
            color: drawColor,
            width: drawWidth,
            points: [pt, pt],
          }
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
          s.id === targetId ? rotateStrokeToPoint(s, pt, fixedLen) : s,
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
        prev.map((s) => (s.id === targetId ? translateStroke(s, dx, dy) : s)),
      );
      return;
    }

    if (pointerActionRef.current !== "DRAW" || !activeStrokeRef.current) return;
    if (activeStrokeRef.current.tool === "TEXT") return;

    const current = activeStrokeRef.current;
    const updated: DrawStroke =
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

  const restoreEventAnnotations = (ev: RecordedIntervalEvent) => {
    if (!ev.annotations || ev.annotations.length === 0) return;
    const cloned = ev.annotations.map((s, idx) => ({
      ...s,
      id: `${s.id}-restored-${idx}`,
    })) as DrawStroke[];
    setStrokes(cloned);
    setSelectedStrokeId(cloned[cloned.length - 1]?.id ?? null);
    if (videoRef.current && ev.videoOffsetSec != null) {
      videoRef.current.pause();
      videoRef.current.currentTime = Math.max(0, ev.videoOffsetSec);
      setMatchSeconds(Math.floor(Math.max(0, ev.videoOffsetSec)));
    }
  };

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
    a.download = `futbol-analisis-${formatSuiteClock(matchSeconds).replace(":", "-")}.png`;
    a.click();
  };

  const getSyncedSec = useCallback((): number => {
    const v = videoRef.current;
    if (v && videoSrc && Number.isFinite(v.currentTime)) {
      return Math.round(v.currentTime * 10) / 10;
    }
    return matchSeconds;
  }, [matchSeconds, videoSrc]);

  const toggleTimer = useCallback(() => {
    const v = videoRef.current;
    if (v && videoSrc) {
      if (v.paused) {
        try {
          v.playbackRate = speed;
        } catch {
          // ignorar si el navegador limita la tasa
        }
        void v.play().catch(() => {});
        setIsTimerRunning(true);
      } else {
        v.pause();
        setIsTimerRunning(false);
      }
      return;
    }

    setIsTimerRunning((prev) => !prev);
  }, [speed, videoSrc]);

  const resetTimer = useCallback(() => {
    setIsTimerRunning(false);
    setMatchSeconds(0);
    const v = videoRef.current;
    if (v && videoSrc) {
      v.pause();
      v.currentTime = 0;
    }
  }, [videoSrc]);

  const handleSpeedChange = (nextSpeed: SpeedMultiplier) => {
    setSpeed(nextSpeed);
    const v = videoRef.current;
    if (v && videoSrc) {
      try {
        v.playbackRate = nextSpeed;
      } catch {
        // ignorar si el navegador limita la tasa
      }
    }
  };

  const handleVideoTimeUpdate = () => {
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.currentTime)) return;
    setMatchSeconds(Math.floor(v.currentTime));
  };

  const handleVideoPlay = () => {
    const v = videoRef.current;
    if (v) {
      try {
        v.playbackRate = speed;
      } catch {
        // ignorar
      }
    }
    setIsTimerRunning(true);
  };

  const handleVideoPause = () => {
    setIsTimerRunning(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (videoSrc) URL.revokeObjectURL(videoSrc);
    setVideoSrc(URL.createObjectURL(file));
    setVideoFileName(file.name);
    setStrokes([]);
    setSelectedStrokeId(null);
    setDrawTool("NONE");
    setMatchSeconds(0);
    setIsTimerRunning(false);
  };

  const pickVideo = () => fileInputRef.current?.click();

  const playClip = useCallback(
    (offset: number, durationSec?: number | null) => {
      const v = videoRef.current;
      if (!v) return;
      setDrawTool("NONE");
      const start = Math.max(0, offset);
      const end = durationSec && durationSec > 0 ? start + durationSec : start + 5;
      if (clipStopRef.current) v.removeEventListener("timeupdate", clipStopRef.current);
      v.currentTime = start;
      try {
        v.playbackRate = speed;
      } catch {
        // ignorar
      }
      void v.play().catch(() => {});
      const stop = () => {
        if (v.currentTime >= end) {
          v.pause();
          setIsTimerRunning(false);
          v.removeEventListener("timeupdate", stop);
          if (clipStopRef.current === stop) clipStopRef.current = null;
        }
      };
      clipStopRef.current = stop;
      v.addEventListener("timeupdate", stop);
    },
    [speed],
  );

  const registerEvent = useCallback(
    (
      eventLabel: string,
      section: SuiteSectionId,
      customRange?: {
        startSec: number;
        endSec: number;
        durationSec: number;
        stampText: string;
      },
    ) => {
      const snapshotStrokes = strokes.map((s) => {
        if (s.tool === "TEXT") return { ...s, pos: { ...s.pos } };
        if (s.tool === "PASS" || s.tool === "LINE" || s.tool === "ZONE") {
          return { ...s, start: { ...s.start }, end: { ...s.end } };
        }
        return { ...s, points: s.points.map((pt) => ({ ...pt })) };
      });

      const syncedNow = getSyncedSec();
      const newEvent: RecordedIntervalEvent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: customRange ? customRange.stampText : formatSuiteClock(syncedNow),
        videoOffsetSec: customRange ? customRange.startSec : syncedNow,
        section,
        eventLabel,
        startSec: customRange?.startSec ?? null,
        endSec: customRange?.endSec ?? null,
        durationSec: customRange?.durationSec ?? null,
        annotations: snapshotStrokes.length > 0 ? snapshotStrokes : undefined,
      };
      setConfirmClearEvents(false);
      setEvents((prev) => [newEvent, ...prev]);
    },
    [getSyncedSec, strokes],
  );

  const handleClearAllEvents = () => {
    if (!confirmClearEvents) {
      setConfirmClearEvents(true);
      return;
    }
    setEvents([]);
    setConfirmClearEvents(false);
    persistSuiteEvents([]);
  };

  const handleStartSectionFree = () => {
    const markSec = getSyncedSec();
    setSectionFreeStart((prev) => ({
      ...prev,
      [activeSection]: { sec: markSec, clock: formatSecondsShort(markSec) },
    }));
  };

  const handleFinishSectionFree = () => {
    const text = sectionFreeText[activeSection].trim() || `Evento ${activeSection}`;
    const startMark = sectionFreeStart[activeSection];
    const endSec = getSyncedSec();
    const startSec = startMark ? Math.min(startMark.sec, endSec) : endSec;
    const durationSec = Math.max(0.5, Math.round((endSec - startSec) * 10) / 10);
    const stampText = startMark
      ? `${formatSecondsShort(startSec)} - ${formatSecondsShort(endSec)} (${durationSec}s)`
      : formatSecondsShort(endSec);

    registerEvent(text, activeSection, {
      startSec,
      endSec,
      durationSec,
      stampText,
    });

    setSectionFreeText((prev) => ({ ...prev, [activeSection]: "" }));
    setSectionFreeStart((prev) => ({ ...prev, [activeSection]: null }));
  };

  const handleInstantSectionFree = () => {
    const text = sectionFreeText[activeSection].trim();
    if (!text) return;
    registerEvent(text, activeSection);
    setSectionFreeText((prev) => ({ ...prev, [activeSection]: "" }));
    setSectionFreeStart((prev) => ({ ...prev, [activeSection]: null }));
  };

  const handleRenameCustomEvent = (id: string, nextName: string) => {
    setCustomEvents((prev) =>
      prev.map((ev) => (ev.id === id ? { ...ev, name: nextName } : ev)),
    );
  };

  const handleAddCustomEvent = () => {
    const trimmed = newEventName.trim();
    const label = trimmed || `Evento ${customEvents.length + 1}`;
    setCustomEvents((prev) => [
      ...prev,
      {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: label,
        startSec: null,
        startClock: null,
      },
    ]);
    setNewEventName("");
  };

  const handleRemoveCustomEvent = (id: string) => {
    setCustomEvents((prev) => prev.filter((ev) => ev.id !== id));
  };

  const handleStartCustomEvent = (id: string) => {
    const markSec = getSyncedSec();
    const clockLabel = formatSecondsShort(markSec);
    setCustomEvents((prev) =>
      prev.map((ev) =>
        ev.id === id
          ? { ...ev, startSec: markSec, startClock: clockLabel }
          : ev,
      ),
    );
  };

  const handleFinishCustomEvent = (id: string) => {
    const slot = customEvents.find((ev) => ev.id === id);
    if (!slot) return;

    const cleanName = slot.name.trim() || "Evento sin nombre";
    const endSec = getSyncedSec();
    const startSec = slot.startSec != null ? Math.min(slot.startSec, endSec) : endSec;
    const durationSec = Math.max(0.5, Math.round((endSec - startSec) * 10) / 10);
    const stampText =
      slot.startSec != null
        ? `${formatSecondsShort(startSec)} - ${formatSecondsShort(endSec)} (${durationSec}s)`
        : formatSecondsShort(endSec);

    registerEvent(cleanName, activeSection, {
      startSec,
      endSec,
      durationSec,
      stampText,
    });

    setCustomEvents((prev) =>
      prev.map((ev) =>
        ev.id === id ? { ...ev, startSec: null, startClock: null } : ev,
      ),
    );
  };

  const abpLabel = composeAbpLabel(abpAction, abpResults);

  const registerAbp = () => {
    if (!abpLabel) return;
    registerEvent(abpLabel, "ABP");
    setAbpAction(null);
    setAbpResults([]);
    setAbpFlash(true);
    if (abpFlashRef.current) clearTimeout(abpFlashRef.current);
    abpFlashRef.current = setTimeout(() => setAbpFlash(false), 3500);
  };

  const toggleAbpResult = (r: string) => {
    setAbpResults((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r],
    );
  };

  const selectedPlayer = players[playerIdx] ?? null;
  const activeFreeStart = sectionFreeStart[activeSection];

  return (
    <div
      className="flex h-full flex-col gap-3 bg-cream p-3 text-[13px] text-[#17301f] select-none"
      data-testid="suite-root"
    >
      <header className="flex-none rounded-2xl border border-cream-border-strong bg-cream-dark/80 px-3 py-2 shadow-sm">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-cream-border-strong bg-cream px-3 py-1.5">
              <span className="h-2 w-2 rounded-full bg-brand-600" aria-hidden />
              <span
                className="text-[11px] font-black uppercase tracking-wider text-brand"
                data-testid="suite-title"
              >
                MÉTODO // TACTIC SUITE MASTER
              </span>
            </div>

            <nav
              aria-label="Modos de análisis"
              className="flex flex-wrap items-center gap-1 rounded-xl border border-cream-border-strong bg-cream p-1"
            >
              {TOP_MODES.map((m) => {
                const isActive = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    aria-pressed={isActive}
                    data-testid={`suite-tab-${m.id.toLowerCase()}`}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-black uppercase tracking-wide transition ${
                      isActive
                        ? "bg-[#e3a93c] text-[#2b1f04] shadow-sm"
                        : "text-[#37513f] hover:bg-cream-dark hover:text-brand"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div
              className="flex items-center gap-2 rounded-xl border border-brand/30 bg-brand px-3 py-1.5 text-cream shadow-sm"
              data-testid="suite-crono-box"
            >
              <span className="text-[10px] font-black uppercase tracking-wider text-cream/80">
                CRONO:
              </span>
              <span
                className="font-mono text-sm font-black tracking-wider"
                data-testid="suite-crono"
              >
                {formatSuiteClock(matchSeconds)}
              </span>
              <button
                type="button"
                onClick={toggleTimer}
                data-testid="suite-crono-toggle"
                className={`rounded-md px-2 py-0.5 text-[10px] font-black transition ${
                  isTimerRunning
                    ? "bg-[#e3a93c] text-[#3a2a05]"
                    : "bg-lime-brand text-brand shadow"
                }`}
              >
                {isTimerRunning ? "⏸ PAUSAR" : "▶ INICIAR"}
              </button>
              <button
                type="button"
                onClick={resetTimer}
                aria-label="Reiniciar cronómetro"
                title="Reiniciar cronómetro"
                data-testid="suite-crono-reset"
                className="rounded px-1.5 py-0.5 text-[10px] text-cream/80 hover:text-cream"
              >
                🔄
              </button>
            </div>

            <div
              className="flex items-center gap-0.5 rounded-xl border border-cream-border-strong bg-cream p-1"
              role="group"
              aria-label="Velocidad sincronizada de vídeo y cronómetro"
            >
              {SPEEDS.map((sp) => {
                const active = speed === sp;
                return (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => handleSpeedChange(sp)}
                    aria-pressed={active}
                    className={`rounded-lg px-2 py-1 font-mono text-[10px] font-black transition ${
                      active
                        ? "bg-[#e3a93c] text-[#2b1f04] shadow-sm"
                        : "text-[#37513f] hover:bg-cream-dark"
                    }`}
                  >
                    x{sp}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {mode === "DIRECTO" && (
        <main
          className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto lg:grid-cols-12 lg:overflow-hidden"
          aria-label="Directo y vídeo"
        >
          <div className="flex flex-col gap-2.5 lg:col-span-5 lg:h-full lg:overflow-hidden">
            <div className="flex-none">
              <div
                ref={stageRef}
                className="relative w-full overflow-hidden rounded-2xl border border-cream-border-strong bg-[#09180f] shadow-inner"
              >
                {videoSrc ? (
                  <>
                    <video
                      ref={videoRef}
                      src={videoSrc}
                      controls
                      playsInline
                      onTimeUpdate={handleVideoTimeUpdate}
                      onPlay={handleVideoPlay}
                      onPause={handleVideoPause}
                      className="aspect-video w-full object-contain"
                      data-testid="suite-video"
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
                    />
                  </>
                ) : (
                  <div
                    className="flex aspect-video w-full flex-col items-center justify-center gap-2 p-4 text-center text-[#96ab9a]"
                    data-testid="suite-video-empty"
                  >
                    <span className="text-2xl" aria-hidden>
                      📺
                    </span>
                    <p className="text-[11px] font-medium">
                      Sincroniza con un MP4 o usa solo el cronómetro de partido.
                    </p>
                    <button
                      type="button"
                      onClick={pickVideo}
                      data-testid="suite-video-pick"
                      className="mt-1 rounded-lg bg-[#2563eb] px-3.5 py-1.5 text-[11px] font-bold text-white shadow hover:bg-[#1d4ed8]"
                    >
                      Cargar MP4
                    </button>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4"
                  onChange={handleFileChange}
                  className="hidden"
                  data-testid="suite-video-input"
                />
              </div>

              {videoSrc && (
                <div
                  className="mt-1.5 space-y-1.5 rounded-xl border border-cream-border-strong bg-cream p-2 shadow-sm"
                  role="toolbar"
                  aria-label="Herramientas tácticas de vídeo de fútbol"
                >
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setDrawTool("NONE")}
                      aria-pressed={drawTool === "NONE"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "NONE"
                          ? "bg-brand text-cream"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      🖱️ Ver
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTool("MOVE")}
                      aria-pressed={drawTool === "MOVE"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "MOVE"
                          ? "bg-brand-600 text-cream"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      ✋ Mover / Girar
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTool("PASS")}
                      aria-pressed={drawTool === "PASS"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "PASS"
                          ? "bg-[#e3a93c] text-[#2b1f04]"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      ➔ Flecha
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTool("RUN")}
                      aria-pressed={drawTool === "RUN"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "RUN"
                          ? "bg-[#e3a93c] text-[#2b1f04]"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      ⚡ Carrera
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTool("ZONE")}
                      aria-pressed={drawTool === "ZONE"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "ZONE"
                          ? "bg-[#e3a93c] text-[#2b1f04]"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      ⭕ Zona
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTool("LINE")}
                      aria-pressed={drawTool === "LINE"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "LINE"
                          ? "bg-[#e3a93c] text-[#2b1f04]"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      📏 Línea
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTool("TEXT")}
                      aria-pressed={drawTool === "TEXT"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "TEXT"
                          ? "bg-[#e3a93c] text-[#2b1f04]"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      🏷️ Texto
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-cream-border pt-1.5">
                    <div className="flex items-center gap-1">
                      {DRAW_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDrawColor(c)}
                          aria-label={`Color ${c}`}
                          className={`h-4 w-4 rounded-full border transition ${
                            drawColor === c
                              ? "scale-110 border-[#17301f] ring-2 ring-brand/40"
                              : "border-black/25 opacity-80"
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}

                      <select
                        aria-label="Grosor del trazo"
                        value={drawWidth}
                        onChange={(e) => setDrawWidth(Number(e.target.value))}
                        className="ml-1 rounded-md border border-cream-border-strong bg-cream-dark/50 px-1.5 py-0.5 text-[10px] font-bold text-[#17301f]"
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
                          className="ml-1 w-24 rounded-md border border-cream-border-strong bg-cream-dark/40 px-1.5 py-0.5 text-[10px] font-bold text-[#17301f]"
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={undoStroke}
                        disabled={strokes.length === 0}
                        title="Deshacer último trazo"
                        className="rounded-md border border-cream-border-strong bg-cream-dark/60 px-1.5 py-0.5 text-[10px] font-bold disabled:opacity-35"
                      >
                        ↩
                      </button>
                      <button
                        type="button"
                        onClick={clearStrokes}
                        disabled={strokes.length === 0}
                        title="Borrar todos los dibujos"
                        className="rounded-md border border-cream-border-strong bg-cream-dark/60 px-1.5 py-0.5 text-[10px] font-bold disabled:opacity-35"
                      >
                        🗑️
                      </button>
                      <button
                        type="button"
                        onClick={exportSnapshot}
                        title="Guardar captura PNG con dibujos"
                        className="rounded-md bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-cream hover:bg-brand"
                      >
                        📸 PNG
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {videoFileName && (
                <div className="mt-1 flex items-center justify-between gap-2 px-1">
                  <p
                    className="truncate text-[10px] font-semibold text-[#516a58]"
                    data-testid="suite-video-name"
                  >
                    🎞️ {videoFileName} · {speed}x
                  </p>
                  <button
                    type="button"
                    onClick={pickVideo}
                    className="text-[10px] font-bold text-brand underline"
                  >
                    Cambiar MP4
                  </button>
                </div>
              )}
            </div>

            <section
              className="flex min-h-[160px] flex-1 flex-col rounded-2xl border border-cream-border-strong bg-cream p-3 shadow-sm lg:min-h-0 lg:overflow-y-auto"
              data-testid="suite-history"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <h2 className="text-[10px] font-black uppercase tracking-wider text-[#6c8070]">
                  REGISTRO DE EVENTOS EN DIRECTO ({events.length})
                </h2>
                {events.length > 0 && (
                  <div className="flex items-center gap-1">
                    {confirmClearEvents && (
                      <button
                        type="button"
                        onClick={() => setConfirmClearEvents(false)}
                        className="rounded-md border border-cream-border-strong bg-cream-dark/60 px-1.5 py-0.5 text-[10px] font-bold text-[#37513f]"
                      >
                        Cancelar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleClearAllEvents}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-black transition ${
                        confirmClearEvents
                          ? "bg-[#b91c1c] text-white shadow-sm"
                          : "border border-cream-border-strong bg-cream-dark/50 text-[#8f1f22] hover:bg-[#fee2e2]"
                      }`}
                    >
                      {confirmClearEvents ? "⚠️ Confirmar borrar todo" : "🗑️ Borrar registro"}
                    </button>
                  </div>
                )}
              </div>

              {events.length === 0 ? (
                <p
                  className="py-2 text-[11px] italic text-[#8a9a8d]"
                  data-testid="suite-history-empty"
                >
                  Elige Ofensiva, Defensiva, ABP o Transiciones, escribe tu evento y usa Inicio / Fin.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {events.map((ev, i) => {
                    const baseChip = SUITE_SECTIONS.find((s) => s.id === ev.section);
                    const extraChip = EXTRA_SECTION_META[ev.section];
                    const chipClass =
                      baseChip?.chip ??
                      extraChip?.chip ??
                      SUITE_SECTIONS[0].chip;
                    const hasAnnotations = (ev.annotations?.length ?? 0) > 0;
                    return (
                      <li
                        key={ev.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-cream-border bg-cream-dark/50 px-2.5 py-1.5"
                        data-testid={`suite-history-row-${i}`}
                      >
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span
                            className="font-mono text-[11px] font-black text-brand-600"
                            data-testid={`suite-history-time-${i}`}
                          >
                            [{ev.timestamp}]
                          </span>
                          <span
                            className="text-[11px] font-bold"
                            data-testid={`suite-history-label-${i}`}
                          >
                            {ev.eventLabel}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[9px] font-black uppercase ${chipClass}`}
                            data-testid={`suite-history-section-${i}`}
                          >
                            {ev.section}
                          </span>
                          {hasAnnotations && (
                            <span
                              className="rounded bg-[#fef3c7] px-1.5 py-0.5 text-[9px] font-black text-[#78350f]"
                              title={`${ev.annotations!.length} elemento(s) dibujado(s) en este evento`}
                            >
                              🎨 {ev.annotations!.length}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-none items-center gap-1">
                          {hasAnnotations && (
                            <button
                              type="button"
                              onClick={() => restoreEventAnnotations(ev)}
                              title="Cargar dibujos de este evento en el vídeo"
                              className="rounded-lg border border-cream-border-strong bg-cream px-2 py-0.5 text-[10px] font-bold text-[#17301f] hover:bg-cream-dark"
                            >
                              🎨 Dibujos
                            </button>
                          )}
                          {videoSrc && (
                            <button
                              type="button"
                              onClick={() => playClip(ev.videoOffsetSec ?? 0, ev.durationSec)}
                              data-testid={`suite-history-clip-${i}`}
                              className="rounded-lg bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-cream"
                            >
                              ▶ Clip
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-cream-border-strong bg-cream-dark/40 p-2.5 lg:col-span-7 lg:h-full lg:overflow-hidden">
            <div className="grid flex-none grid-cols-2 gap-2 sm:grid-cols-4">
              {visibleSections.map((s) => {
                const isActive = activeSection === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSection(s.id)}
                    aria-pressed={isActive}
                    data-testid={`suite-section-${s.id}`}
                    className={`rounded-xl border px-2 py-2.5 text-center transition ${
                      isActive
                        ? "border-brand-600 bg-cream text-[#17301f] shadow-sm ring-1 ring-brand-600/30"
                        : "border-cream-border-strong bg-cream/80 text-[#37513f] hover:bg-cream hover:text-brand"
                    }`}
                  >
                    <span className="block text-[12px] font-black">
                      {s.emoji} {s.label}
                    </span>
                    <span className="mt-0.5 block text-[10px] font-medium text-[#6c8070]">
                      {s.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            <section
              className="flex-none rounded-2xl border border-cream-border-strong bg-cream p-3 shadow-sm"
              aria-label={`Escritura libre en ${activeSection}`}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2
                  className="text-[11px] font-black uppercase tracking-wider text-brand-600"
                  data-testid="suite-catalog-title"
                >
                  ESCRITURA LIBRE — SECCIÓN [{activeSection}]
                </h2>
                {activeFreeStart && (
                  <span className="rounded-md bg-[#e3a93c]/25 px-2 py-0.5 font-mono text-[10px] font-black text-[#6e4c06]">
                    Inicio marcado: {activeFreeStart.clock}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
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
                        handleFinishSectionFree();
                      } else {
                        handleInstantSectionFree();
                      }
                    }
                  }}
                  placeholder={`Escribe el evento en ${activeSection}...`}
                  aria-label={`Escribir evento en ${activeSection}`}
                  className="min-w-[200px] flex-1 rounded-xl border border-cream-border-strong bg-cream-dark/35 px-3 py-2 text-[12px] font-bold text-[#17301f] focus:border-brand focus:bg-cream focus:outline-none"
                />

                <button
                  type="button"
                  onClick={handleStartSectionFree}
                  className={`rounded-xl px-3 py-2 text-[10px] font-black uppercase transition ${
                    activeFreeStart
                      ? "border border-brand-600/30 bg-brand-600/15 text-brand-600"
                      : "bg-brand-600 text-cream hover:bg-brand"
                  }`}
                >
                  ▶ Inicio
                </button>

                <button
                  type="button"
                  onClick={handleFinishSectionFree}
                  disabled={!activeFreeStart && !sectionFreeText[activeSection].trim()}
                  className={`rounded-xl px-3 py-2 text-[10px] font-black uppercase transition ${
                    activeFreeStart || sectionFreeText[activeSection].trim()
                      ? "bg-[#b91c1c] text-white shadow-sm hover:bg-[#991b1b]"
                      : "cursor-not-allowed bg-cream-border text-[#9aa89b]"
                  }`}
                >
                  ⏹ Fin
                </button>

                <button
                  type="button"
                  onClick={handleInstantSectionFree}
                  disabled={!sectionFreeText[activeSection].trim()}
                  className={`rounded-xl px-3 py-2 text-[10px] font-black transition ${
                    sectionFreeText[activeSection].trim()
                      ? "bg-brand text-cream shadow-sm hover:bg-brand-600"
                      : "cursor-not-allowed bg-cream-border text-[#9aa89b]"
                  }`}
                >
                  Registrar ➔
                </button>
              </div>
            </section>

            <section
              className="flex min-h-[180px] flex-1 flex-col rounded-2xl border border-cream-border-strong bg-cream p-3 shadow-sm lg:min-h-0 lg:overflow-y-auto"
              aria-label="Eventos editables con inicio y fin"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[11px] font-black uppercase tracking-wider text-brand">
                  EVENTOS EDITABLES (BOTONES INICIO / FIN)
                </h2>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newEventName}
                    onChange={(e) => setNewEventName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCustomEvent();
                      }
                    }}
                    placeholder="Nombre nuevo evento..."
                    aria-label="Nombre del nuevo evento editable"
                    className="w-36 rounded-lg border border-cream-border-strong bg-cream-dark/40 px-2 py-1 text-[11px] font-semibold text-[#17301f] sm:w-44"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomEvent}
                    className="rounded-lg bg-brand px-2.5 py-1 text-[11px] font-extrabold text-cream hover:bg-brand-600"
                  >
                    + Añadir
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {customEvents.map((slot) => {
                  const isRunningSlot = slot.startSec != null;
                  return (
                    <div
                      key={slot.id}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                        isRunningSlot
                          ? "border-[#e3a93c] bg-[#fef9ec]"
                          : "border-cream-border bg-cream-dark/35"
                      }`}
                    >
                      <div className="flex min-w-[180px] flex-1 items-center gap-2">
                        <input
                          type="text"
                          value={slot.name}
                          onChange={(e) => handleRenameCustomEvent(slot.id, e.target.value)}
                          aria-label="Editar nombre del evento"
                          className="w-full rounded-md border border-transparent bg-cream px-2 py-1 text-[12px] font-bold text-[#17301f] focus:border-brand/50 focus:outline-none"
                        />
                        {isRunningSlot && (
                          <span className="flex-none rounded-md bg-[#e3a93c]/25 px-2 py-0.5 font-mono text-[10px] font-black text-[#6e4c06]">
                            Inicio: {slot.startClock}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartCustomEvent(slot.id)}
                          className={`rounded-lg px-2.5 py-1 text-[10px] font-black uppercase transition ${
                            isRunningSlot
                              ? "border border-brand-600/30 bg-brand-600/15 text-brand-600"
                              : "bg-brand-600 text-cream hover:bg-brand"
                          }`}
                        >
                          ▶ Inicio
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFinishCustomEvent(slot.id)}
                          disabled={!isRunningSlot}
                          className={`rounded-lg px-2.5 py-1 text-[10px] font-black uppercase transition ${
                            isRunningSlot
                              ? "bg-[#b91c1c] text-white shadow-sm hover:bg-[#991b1b]"
                              : "cursor-not-allowed bg-cream-border text-[#9aa89b]"
                          }`}
                        >
                          ⏹ Fin
                        </button>
                        {customEvents.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomEvent(slot.id)}
                            aria-label={`Eliminar ${slot.name}`}
                            title="Eliminar evento"
                            className="rounded-lg px-1.5 py-1 text-[11px] font-bold text-[#6c8070] hover:bg-cream-dark hover:text-[#8f1f22]"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </main>
      )}

      {mode === "DATOS" && (
        <main
          className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-cream-border-strong bg-cream p-3 shadow-sm"
          aria-label="Datos y registro de eventos"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cream-border pb-2">
            <div>
              <h2 className="text-[12px] font-black uppercase tracking-wider text-brand">
                DATOS DE EVENTOS REGISTRADOS ({events.length})
              </h2>
              <p className="text-[11px] text-[#6c8070]">
                Resumen cronológico, rangos inicio/fin y anotaciones guardadas.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {events.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAllEvents}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                    confirmClearEvents
                      ? "bg-[#b91c1c] text-white"
                      : "border border-cream-border-strong bg-cream-dark/50 text-[#8f1f22]"
                  }`}
                >
                  {confirmClearEvents ? "⚠️ Confirmar borrar todo" : "🗑️ Borrar registro"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setMode("DIRECTO")}
                className="rounded-lg bg-brand px-3 py-1.5 text-[11px] font-bold text-cream"
              >
                Volver a Directo &amp; Video
              </button>
            </div>
          </div>

          {events.length === 0 ? (
            <p className="py-6 text-center text-[12px] italic text-[#8a9a8d]">
              Aún no hay eventos registrados. Ve a Directo &amp; Video para registrar el primero.
            </p>
          ) : (
            <div className="space-y-1.5">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-cream-border bg-cream-dark/40 px-3 py-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-black text-brand-600">
                      [{ev.timestamp}]
                    </span>
                    <span className="text-[12px] font-bold">{ev.eventLabel}</span>
                    {(ev.annotations?.length ?? 0) > 0 && (
                      <span className="rounded bg-[#fef3c7] px-1.5 py-0.5 text-[10px] font-black text-[#78350f]">
                        🎨 {ev.annotations!.length} trazo(s)
                      </span>
                    )}
                  </div>
                  <span className="rounded bg-cream px-2 py-0.5 text-[10px] font-black uppercase text-[#516a58]">
                    {ev.section}
                  </span>
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {mode === "PLANTILLA" && (
        <main
          className="flex-1 space-y-3 overflow-y-auto pr-1"
          aria-label="Plantilla y capacidades"
        >
          {players.length === 0 ? (
            <p
              className="rounded-2xl border border-cream-border bg-cream-dark/60 px-3 py-4 text-center text-[12px] italic text-[#6c8070]"
              data-testid="suite-players-empty"
            >
              No hay jugadores activos en la plantilla del equipo.
            </p>
          ) : (
            <>
              <div
                className="flex gap-1.5 overflow-x-auto rounded-2xl border border-cream-border bg-cream-dark/60 p-2"
                data-testid="suite-player-picker"
              >
                {players.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlayerIdx(i)}
                    aria-pressed={i === playerIdx}
                    data-testid={`suite-player-${i}`}
                    className={`flex-none rounded-xl border px-2.5 py-1.5 text-left transition ${
                      i === playerIdx
                        ? "border-brand bg-brand text-cream shadow"
                        : "border-cream-border-strong bg-cream hover:border-brand/40"
                    }`}
                  >
                    <span
                      className="block text-[11px] font-black"
                      data-testid={`suite-player-name-${i}`}
                    >
                      {p.shirtNumber != null ? `${p.shirtNumber} · ` : ""}
                      {p.name}
                    </span>
                    <span
                      className={`block text-[9px] font-semibold ${
                        i === playerIdx ? "text-cream/80" : "text-[#6c8070]"
                      }`}
                    >
                      {p.hasEval ? `Media ${p.overall}/10` : "Sin evaluar"}
                    </span>
                  </button>
                ))}
              </div>

              {selectedPlayer && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className="text-[12px] font-bold text-brand"
                      data-testid="suite-player-title"
                    >
                      {selectedPlayer.name}
                      {selectedPlayer.position ? (
                        <span className="ml-2 font-semibold text-[#6c8070]">
                          {selectedPlayer.position}
                        </span>
                      ) : null}
                    </p>
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded-xl border border-cream-border-strong bg-cream-dark px-2.5 py-1 text-[11px] font-black text-brand"
                        data-testid="suite-overall"
                      >
                        {selectedPlayer.hasEval
                          ? `Media global ${selectedPlayer.overall}/10`
                          : "Sin evaluación vigente"}
                      </span>
                      <Link
                        href={`/dashboard/players/${selectedPlayer.id}`}
                        data-testid={`suite-player-open-${playerIdx}`}
                        className="rounded-lg bg-brand-600 px-2.5 py-1.5 text-[11px] font-bold text-cream shadow-sm"
                      >
                        Evaluación completa · Ficha de Rendimiento →
                      </Link>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {selectedPlayer.blocks.map((b) => (
                      <section
                        key={b.key}
                        className="rounded-2xl border border-cream-border bg-cream-dark/40 p-2"
                        data-testid={`suite-bloque-${b.key}`}
                      >
                        <div className="mb-1.5 flex items-center justify-between">
                          <span
                            className={`rounded-lg px-2 py-1 text-[11px] font-black ${b.headerClass}`}
                          >
                            {b.title}
                          </span>
                          <span
                            className="rounded-lg border border-cream-border-strong bg-cream px-2 py-0.5 font-mono text-[11px] font-black"
                            style={{ color: b.accent }}
                            data-testid={`suite-avg-${b.key}`}
                          >
                            {b.avg ? `Avg ${b.avg}` : "Avg —"}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                          {b.metrics.map((m, mi) => (
                            <div
                              key={`${b.key}-${mi}`}
                              className="flex items-center justify-between rounded-lg border border-cream-border bg-cream px-2 py-1 text-[10px]"
                              data-testid={`suite-metric-${b.key}-${mi}`}
                            >
                              <span className="truncate pr-1 font-semibold">{m.label}</span>
                              <span
                                className={`flex-none font-mono font-black ${
                                  m.score == null
                                    ? "text-[#9aa89b]"
                                    : m.score >= 8
                                      ? "text-brand-600"
                                      : m.score >= 6
                                        ? "text-[#8a6206]"
                                        : "text-[#8f1f22]"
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
                </>
              )}
            </>
          )}
        </main>
      )}

      {mode === "ABP" && (
        <main
          className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto lg:grid-cols-3"
          aria-label="Módulo A.B.P."
        >
          <section className="rounded-2xl border border-cream-border bg-cream-dark/60 p-2">
            <span className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#6c8070]">
              1. Acciones A.B.P.
            </span>
            <div className="space-y-1.5">
              {SUITE_ABP_ACTIONS.map((a) => (
                <div
                  key={a.id}
                  className="grid grid-cols-2 gap-1 rounded-xl border border-cream-border-strong bg-cream p-1"
                  data-testid={`suite-abp-tile-${a.id}`}
                >
                  {a.sides.map((side, si) => {
                    const isActive = abpAction === side;
                    return (
                      <button
                        key={side}
                        type="button"
                        onClick={() => setAbpAction(isActive ? null : side)}
                        aria-pressed={isActive}
                        data-testid={`suite-abp-side-${a.id}-${si === 0 ? "favor" : "contra"}`}
                        className={`rounded-lg px-1 py-2 text-center text-[10px] font-black leading-tight transition ${
                          isActive
                            ? "bg-[#e3a93c] text-[#3a2a05] shadow"
                            : "text-[#516a58] hover:bg-cream-dark"
                        }`}
                      >
                        {side}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-cream-border bg-cream-dark/60 p-2">
            <span className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#6c8070]">
              2. Resultado &amp; Franja Temporal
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
                    data-testid={`suite-abp-result-${i}`}
                    className={`rounded-lg border px-1.5 py-2 text-[10px] font-bold transition ${
                      isActive
                        ? "border-brand bg-brand text-cream shadow"
                        : "border-cream-border-strong bg-cream text-[#516a58] hover:border-brand/40"
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col rounded-2xl border border-cream-border bg-cream-dark/60 p-2">
            <span className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#6c8070]">
              3. Zona &amp; Protagonista
            </span>
            <div
              className="flex flex-1 flex-col items-center justify-center rounded-xl border border-brand/30 bg-brand/5 p-3 text-center"
              data-testid="suite-abp-state"
            >
              <span className="text-[12px] font-black text-brand">Módulo A.B.P. Activo</span>
              <p className="mt-1 text-[10px] text-[#6c8070]">
                Sincronizado con zonas laterales, central directa y área de portería.
              </p>
              {abpLabel ? (
                <p
                  className="mt-2 break-words rounded-lg border border-cream-border-strong bg-cream px-2 py-1 text-[11px] font-black text-brand"
                  data-testid="suite-abp-compose"
                >
                  {abpLabel}
                </p>
              ) : (
                <p
                  className="mt-2 text-[10px] italic text-[#8a9a8d]"
                  data-testid="suite-abp-compose-empty"
                >
                  Elige acción y resultado para componer el evento.
                </p>
              )}
              <span
                className="mt-2 font-mono text-[10px] font-bold text-[#6c8070]"
                data-testid="suite-abp-clock"
              >
                Sello del crono: {formatSuiteClock(matchSeconds)}
              </span>
            </div>
            <button
              type="button"
              onClick={registerAbp}
              disabled={!abpLabel}
              data-testid="suite-abp-register"
              className={`mt-2 rounded-xl px-3 py-2 text-[11px] font-black transition ${
                abpLabel
                  ? "bg-brand text-cream shadow hover:bg-brand-600"
                  : "cursor-not-allowed bg-cream-border text-[#9aa89b]"
              }`}
            >
              Registrar en Directo ➔
            </button>
            {abpFlash && (
              <p
                className="mt-1 text-center text-[10px] font-bold text-brand-600"
                data-testid="suite-abp-flash"
              >
                ✔ Registrado en el histórico en directo
              </p>
            )}
          </section>
        </main>
      )}
    </div>
  );
}use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  SUITE_SECTIONS,
  SUITE_ABP_ACTIONS,
  SUITE_ABP_RESULTS,
  composeAbpLabel,
  formatSuiteClock,
  loadSuiteEvents,
  persistSuiteEvents,
  type SuiteEvent,
  type SuiteSectionId,
  type SuiteTab,
} from "@/lib/tactical-suite";

export type SuitePlayerBlock = {
  key: string;
  title: string;
  accent: string;
  headerClass: string;
  metrics: { label: string; score: number | null }[];
  avg: string | null;
};

export type SuitePlayerData = {
  id: string;
  name: string;
  shirtNumber: number | null;
  position: string | null;
  hasEval: boolean;
  overall: string | null;
  blocks: SuitePlayerBlock[];
};

type Props = { players: SuitePlayerData[] };

type AnalysisMode = "DIRECTO" | "DATOS" | "PLANTILLA" | "ABP";
type FreeSectionId = Extract<SuiteSectionId, "OFENSIVA" | "DEFENSIVA" | "ABP">;
type DrawTool = "NONE" | "MOVE" | "PASS" | "RUN" | "ZONE" | "LINE" | "TEXT";
type SpeedMultiplier = 1 | 2 | 4 | 8;

type Point = { x: number; y: number };

type DrawStroke =
  | {
      id: string;
      tool: "PASS" | "LINE";
      color: string;
      width: number;
      start: Point;
      end: Point;
    }
  | {
      id: string;
      tool: "RUN";
      color: string;
      width: number;
      points: Point[];
    }
  | {
      id: string;
      tool: "ZONE";
      color: string;
      width: number;
      start: Point;
      end: Point;
    }
  | {
      id: string;
      tool: "TEXT";
      color: string;
      width: number;
      text: string;
      pos: Point;
    };

type CustomEventSlot = {
  id: string;
  name: string;
  startSec: number | null;
  startClock: string | null;
};

type RecordedIntervalEvent = SuiteEvent & {
  startSec?: number | null;
  endSec?: number | null;
  durationSec?: number | null;
  annotations?: DrawStroke[];
};

const CUSTOM_SLOTS_STORAGE_KEY = "catedra_custom_video_events_v1";
const SPEEDS: SpeedMultiplier[] = [1, 2, 4, 8];

const TOP_MODES: Array<{ id: AnalysisMode; label: string; tab?: SuiteTab }> = [
  { id: "DIRECTO", label: "DIRECTO & VIDEO", tab: "DIRECTO" },
  { id: "DATOS", label: "DATOS", tab: "DIRECTO" },
  { id: "PLANTILLA", label: "PLANTILLA & CAP", tab: "PLANTILLA" },
  { id: "ABP", label: "MODULO A.B.P.", tab: "ABP" },
];

const DRAW_COLORS = ["#facc15", "#ef4444", "#a8d878", "#38bdf8", "#ffffff"];

function formatSecondsShort(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(250, 204, 21, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

function getRotateHandlePoint(s: DrawStroke): Point | null {
  if (s.tool !== "PASS" && s.tool !== "LINE") return null;
  const angle = Math.atan2(s.end.y - s.start.y, s.end.x - s.start.x);
  const offsetDist = 20;
  return {
    x: s.end.x + Math.cos(angle) * offsetDist,
    y: s.end.y + Math.sin(angle) * offsetDist,
  };
}

function hitTestRotateHandle(s: DrawStroke, pt: Point): boolean {
  const handle = getRotateHandlePoint(s);
  if (!handle) return false;
  return Math.hypot(pt.x - handle.x, pt.y - handle.y) <= 12;
}

function hitTestStroke(s: DrawStroke, pt: Point): boolean {
  if (s.tool === "TEXT") {
    const fontSize = Math.max(12, s.width * 4 + 4);
    const estW = Math.max(36, s.text.length * (fontSize * 0.62) + 12);
    const estH = fontSize + 10;
    return (
      pt.x >= s.pos.x - 8 &&
      pt.x <= s.pos.x + estW &&
      pt.y >= s.pos.y - estH + 4 &&
      pt.y <= s.pos.y + 8
    );
  }

  if (s.tool === "PASS" || s.tool === "LINE") {
    const threshold = Math.max(11, s.width * 3 + 7);
    return distToSegment(pt, s.start, s.end) <= threshold;
  }

  if (s.tool === "ZONE") {
    const rx = Math.max(8, Math.abs(s.end.x - s.start.x) / 2);
    const ry = Math.max(8, Math.abs(s.end.y - s.start.y) / 2);
    const cx = (s.start.x + s.end.x) / 2;
    const cy = (s.start.y + s.end.y) / 2;
    const norm = ((pt.x - cx) ** 2) / (rx * rx) + ((pt.y - cy) ** 2) / (ry * ry);
    return norm <= 1.05;
  }

  if (s.points.length < 2) return false;
  const threshold = Math.max(10, s.width * 3 + 6);
  for (let i = 0; i < s.points.length - 1; i++) {
    if (distToSegment(pt, s.points[i], s.points[i + 1]) <= threshold) {
      return true;
    }
  }
  return false;
}

function translateStroke(s: DrawStroke, dx: number, dy: number): DrawStroke {
  if (s.tool === "TEXT") {
    return {
      ...s,
      pos: { x: s.pos.x + dx, y: s.pos.y + dy },
    };
  }
  if (s.tool === "PASS" || s.tool === "LINE" || s.tool === "ZONE") {
    return {
      ...s,
      start: { x: s.start.x + dx, y: s.start.y + dy },
      end: { x: s.end.x + dx, y: s.end.y + dy },
    };
  }
  return {
    ...s,
    points: s.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })),
  };
}

function rotateStrokeToPoint(
  s: DrawStroke,
  pt: Point,
  fixedLength: number,
): DrawStroke {
  if (s.tool !== "PASS" && s.tool !== "LINE") return s;
  const angle = Math.atan2(pt.y - s.start.y, pt.x - s.start.x);
  return {
    ...s,
    end: {
      x: s.start.x + Math.cos(angle) * fixedLength,
      y: s.start.y + Math.sin(angle) * fixedLength,
    },
  };
}

export function TacticalSuiteMaster({ players }: Props) {
  const [mode, setMode] = useState<AnalysisMode>("DIRECTO");

  // ---- velocidad sincronizada x1 / x2 / x4 / x8 ----
  const [speed, setSpeed] = useState<SpeedMultiplier>(1);

  // ---- cronómetro sincronizado ----
  const [matchSeconds, setMatchSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ---- vídeo local + pizarra táctica sobre el vídeo ----
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [videoFileName, setVideoFileName] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const clipStopRef = useRef<((e: Event) => void) | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawTool, setDrawTool] = useState<DrawTool>("NONE");
  const [drawColor, setDrawColor] = useState<string>("#facc15");
  const [drawWidth, setDrawWidth] = useState<number>(3);
  const [labelText, setLabelText] = useState<string>("2v1");
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const [selectedStrokeId, setSelectedStrokeId] = useState<string | null>(null);

  const activeStrokeRef = useRef<DrawStroke | null>(null);
  const draggingStrokeIdRef = useRef<string | null>(null);
  const rotateFixedLenRef = useRef<number>(40);
  const lastDragPtRef = useRef<Point | null>(null);
  const pointerActionRef = useRef<"DRAW" | "MOVE" | "ROTATE" | null>(null);

  // ---- secciones activas: OFENSIVA, DEFENSIVA, ABP ----
  const visibleSections = SUITE_SECTIONS.filter(
    (s): s is (typeof SUITE_SECTIONS)[number] & { id: FreeSectionId } =>
      s.id === "OFENSIVA" || s.id === "DEFENSIVA" || s.id === "ABP",
  );
  const [activeSection, setActiveSection] = useState<FreeSectionId>("OFENSIVA");

  // ---- escritura libre por sección ----
  const [sectionFreeText, setSectionFreeText] = useState<Record<FreeSectionId, string>>({
    OFENSIVA: "",
    DEFENSIVA: "",
    ABP: "",
  });
  const [sectionFreeStart, setSectionFreeStart] = useState<
    Record<FreeSectionId, { sec: number; clock: string } | null>
  >({
    OFENSIVA: null,
    DEFENSIVA: null,
    ABP: null,
  });

  // ---- eventos editables con botones de INICIO y FIN ----
  const [customEvents, setCustomEvents] = useState<CustomEventSlot[]>([
    { id: "ev-1", name: "Evento 1", startSec: null, startClock: null },
    { id: "ev-2", name: "Evento 2", startSec: null, startClock: null },
    { id: "ev-3", name: "Evento 3", startSec: null, startClock: null },
  ]);
  const [newEventName, setNewEventName] = useState("");

  // ---- libreta de eventos + confirmación de borrado ----
  const [events, setEvents] = useState<RecordedIntervalEvent[]>([]);
  const [confirmClearEvents, setConfirmClearEvents] = useState(false);

  // ---- módulo A.B.P. ----
  const [abpAction, setAbpAction] = useState<string | null>(null);
  const [abpResults, setAbpResults] = useState<string[]>([]);
  const [abpFlash, setAbpFlash] = useState(false);
  const abpFlashRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---- pestaña Plantilla ----
  const [playerIdx, setPlayerIdx] = useState(0);

  useEffect(() => {
    setEvents(loadSuiteEvents() as RecordedIntervalEvent[]);
    try {
      const saved = window.localStorage.getItem(CUSTOM_SLOTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CustomEventSlot[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCustomEvents(
            parsed.map((item, idx) => ({
              id: item.id || `ev-${idx + 1}`,
              name:
                typeof item.name === "string" && item.name.trim()
                  ? item.name
                  : `Evento ${idx + 1}`,
              startSec: null,
              startClock: null,
            })),
          );
        }
      }
    } catch {
      // ignorar errores de localStorage
    }
  }, []);

  useEffect(() => {
    try {
      const toSave = customEvents.map(({ id, name }) => ({
        id,
        name,
        startSec: null,
        startClock: null,
      }));
      window.localStorage.setItem(CUSTOM_SLOTS_STORAGE_KEY, JSON.stringify(toSave));
    } catch {
      // ignorar errores de cuota
    }
  }, [customEvents]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (abpFlashRef.current) clearTimeout(abpFlashRef.current);
      if (videoSrc) URL.revokeObjectURL(videoSrc);
    };
  }, [videoSrc]);

  useEffect(() => {
    persistSuiteEvents(events as SuiteEvent[]);
  }, [events]);

  useEffect(() => {
    const v = videoRef.current;
    if (v && videoSrc) {
      try {
        v.playbackRate = speed;
      } catch {
        // algunos navegadores limitan playbackRate > 4 o < 0.25
      }
    }
  }, [speed, videoSrc]);

  useEffect(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (!isTimerRunning || (videoSrc && videoRef.current && !videoRef.current.paused)) {
      return;
    }
    timerRef.current = setInterval(() => {
      setMatchSeconds((prev) => prev + speed);
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isTimerRunning, speed, videoSrc]);

  const renderStrokes = useCallback(
    (list: DrawStroke[], draft: DrawStroke | null, highlightId: string | null) => {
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

      const drawSingle = (s: DrawStroke, isSelected: boolean) => {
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

            const rotPt = getRotateHandlePoint(s);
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

        if (s.points.length < 2) {
          ctx.restore();
          return;
        }

        const p0 = s.points[0];
        const p1 = s.points[s.points.length - 1];

        if (s.tool === "RUN") {
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          for (let i = 1; i < s.points.length; i++) {
            ctx.lineTo(s.points[i].x, s.points[i].y);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }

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
  }, [strokes, selectedStrokeId, videoSrc, mode, renderStrokes]);

  useEffect(() => {
    const onResize = () =>
      renderStrokes(strokes, activeStrokeRef.current, selectedStrokeId);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [strokes, selectedStrokeId, renderStrokes]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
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
          hitTestRotateHandle(currentSelected, pt)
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
        if (hitTestStroke(strokes[i], pt)) {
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
      const textStroke: DrawStroke = {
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

    const initial: DrawStroke =
      drawTool === "RUN"
        ? {
            id: newId,
            tool: "RUN",
            color: drawColor,
            width: drawWidth,
            points: [pt, pt],
          }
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
          s.id === targetId ? rotateStrokeToPoint(s, pt, fixedLen) : s,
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
        prev.map((s) => (s.id === targetId ? translateStroke(s, dx, dy) : s)),
      );
      return;
    }

    if (pointerActionRef.current !== "DRAW" || !activeStrokeRef.current) return;
    if (activeStrokeRef.current.tool === "TEXT") return;

    const current = activeStrokeRef.current;
    const updated: DrawStroke =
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

  const restoreEventAnnotations = (ev: RecordedIntervalEvent) => {
    if (!ev.annotations || ev.annotations.length === 0) return;
    const cloned = ev.annotations.map((s, idx) => ({
      ...s,
      id: `${s.id}-restored-${idx}`,
    })) as DrawStroke[];
    setStrokes(cloned);
    setSelectedStrokeId(cloned[cloned.length - 1]?.id ?? null);
    if (videoRef.current && ev.videoOffsetSec != null) {
      videoRef.current.pause();
      videoRef.current.currentTime = Math.max(0, ev.videoOffsetSec);
      setMatchSeconds(Math.floor(Math.max(0, ev.videoOffsetSec)));
    }
  };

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
    a.download = `futbol-analisis-${formatSuiteClock(matchSeconds).replace(":", "-")}.png`;
    a.click();
  };

  const getSyncedSec = useCallback((): number => {
    const v = videoRef.current;
    if (v && videoSrc && Number.isFinite(v.currentTime)) {
      return Math.round(v.currentTime * 10) / 10;
    }
    return matchSeconds;
  }, [matchSeconds, videoSrc]);

  const toggleTimer = useCallback(() => {
    const v = videoRef.current;
    if (v && videoSrc) {
      if (v.paused) {
        try {
          v.playbackRate = speed;
        } catch {
          // ignorar si el navegador limita la tasa
        }
        void v.play().catch(() => {});
        setIsTimerRunning(true);
      } else {
        v.pause();
        setIsTimerRunning(false);
      }
      return;
    }

    setIsTimerRunning((prev) => !prev);
  }, [speed, videoSrc]);

  const resetTimer = useCallback(() => {
    setIsTimerRunning(false);
    setMatchSeconds(0);
    const v = videoRef.current;
    if (v && videoSrc) {
      v.pause();
      v.currentTime = 0;
    }
  }, [videoSrc]);

  const handleSpeedChange = (nextSpeed: SpeedMultiplier) => {
    setSpeed(nextSpeed);
    const v = videoRef.current;
    if (v && videoSrc) {
      try {
        v.playbackRate = nextSpeed;
      } catch {
        // ignorar si el navegador limita la tasa
      }
    }
  };

  const handleVideoTimeUpdate = () => {
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.currentTime)) return;
    setMatchSeconds(Math.floor(v.currentTime));
  };

  const handleVideoPlay = () => {
    const v = videoRef.current;
    if (v) {
      try {
        v.playbackRate = speed;
      } catch {
        // ignorar
      }
    }
    setIsTimerRunning(true);
  };

  const handleVideoPause = () => {
    setIsTimerRunning(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (videoSrc) URL.revokeObjectURL(videoSrc);
    setVideoSrc(URL.createObjectURL(file));
    setVideoFileName(file.name);
    setStrokes([]);
    setSelectedStrokeId(null);
    setDrawTool("NONE");
    setMatchSeconds(0);
    setIsTimerRunning(false);
  };

  const pickVideo = () => fileInputRef.current?.click();

  const playClip = useCallback(
    (offset: number, durationSec?: number | null) => {
      const v = videoRef.current;
      if (!v) return;
      setDrawTool("NONE");
      const start = Math.max(0, offset);
      const end = durationSec && durationSec > 0 ? start + durationSec : start + 5;
      if (clipStopRef.current) v.removeEventListener("timeupdate", clipStopRef.current);
      v.currentTime = start;
      try {
        v.playbackRate = speed;
      } catch {
        // ignorar
      }
      void v.play().catch(() => {});
      const stop = () => {
        if (v.currentTime >= end) {
          v.pause();
          setIsTimerRunning(false);
          v.removeEventListener("timeupdate", stop);
          if (clipStopRef.current === stop) clipStopRef.current = null;
        }
      };
      clipStopRef.current = stop;
      v.addEventListener("timeupdate", stop);
    },
    [speed],
  );

  const registerEvent = useCallback(
    (
      eventLabel: string,
      section: SuiteSectionId,
      customRange?: {
        startSec: number;
        endSec: number;
        durationSec: number;
        stampText: string;
      },
    ) => {
      const snapshotStrokes = strokes.map((s) => {
        if (s.tool === "TEXT") return { ...s, pos: { ...s.pos } };
        if (s.tool === "PASS" || s.tool === "LINE" || s.tool === "ZONE") {
          return { ...s, start: { ...s.start }, end: { ...s.end } };
        }
        return { ...s, points: s.points.map((pt) => ({ ...pt })) };
      });

      const syncedNow = getSyncedSec();
      const newEvent: RecordedIntervalEvent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: customRange ? customRange.stampText : formatSuiteClock(syncedNow),
        videoOffsetSec: customRange ? customRange.startSec : syncedNow,
        section,
        eventLabel,
        startSec: customRange?.startSec ?? null,
        endSec: customRange?.endSec ?? null,
        durationSec: customRange?.durationSec ?? null,
        annotations: snapshotStrokes.length > 0 ? snapshotStrokes : undefined,
      };
      setConfirmClearEvents(false);
      setEvents((prev) => [newEvent, ...prev]);
    },
    [getSyncedSec, strokes],
  );

  const handleClearAllEvents = () => {
    if (!confirmClearEvents) {
      setConfirmClearEvents(true);
      return;
    }
    setEvents([]);
    setConfirmClearEvents(false);
    persistSuiteEvents([]);
  };

  const handleStartSectionFree = () => {
    const markSec = getSyncedSec();
    setSectionFreeStart((prev) => ({
      ...prev,
      [activeSection]: { sec: markSec, clock: formatSecondsShort(markSec) },
    }));
  };

  const handleFinishSectionFree = () => {
    const text = sectionFreeText[activeSection].trim() || `Evento ${activeSection}`;
    const startMark = sectionFreeStart[activeSection];
    const endSec = getSyncedSec();
    const startSec = startMark ? Math.min(startMark.sec, endSec) : endSec;
    const durationSec = Math.max(0.5, Math.round((endSec - startSec) * 10) / 10);
    const stampText = startMark
      ? `${formatSecondsShort(startSec)} - ${formatSecondsShort(endSec)} (${durationSec}s)`
      : formatSecondsShort(endSec);

    registerEvent(text, activeSection, {
      startSec,
      endSec,
      durationSec,
      stampText,
    });

    setSectionFreeText((prev) => ({ ...prev, [activeSection]: "" }));
    setSectionFreeStart((prev) => ({ ...prev, [activeSection]: null }));
  };

  const handleInstantSectionFree = () => {
    const text = sectionFreeText[activeSection].trim();
    if (!text) return;
    registerEvent(text, activeSection);
    setSectionFreeText((prev) => ({ ...prev, [activeSection]: "" }));
    setSectionFreeStart((prev) => ({ ...prev, [activeSection]: null }));
  };

  const handleRenameCustomEvent = (id: string, nextName: string) => {
    setCustomEvents((prev) =>
      prev.map((ev) => (ev.id === id ? { ...ev, name: nextName } : ev)),
    );
  };

  const handleAddCustomEvent = () => {
    const trimmed = newEventName.trim();
    const label = trimmed || `Evento ${customEvents.length + 1}`;
    setCustomEvents((prev) => [
      ...prev,
      {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: label,
        startSec: null,
        startClock: null,
      },
    ]);
    setNewEventName("");
  };

  const handleRemoveCustomEvent = (id: string) => {
    setCustomEvents((prev) => prev.filter((ev) => ev.id !== id));
  };

  const handleStartCustomEvent = (id: string) => {
    const markSec = getSyncedSec();
    const clockLabel = formatSecondsShort(markSec);
    setCustomEvents((prev) =>
      prev.map((ev) =>
        ev.id === id
          ? { ...ev, startSec: markSec, startClock: clockLabel }
          : ev,
      ),
    );
  };

  const handleFinishCustomEvent = (id: string) => {
    const slot = customEvents.find((ev) => ev.id === id);
    if (!slot) return;

    const cleanName = slot.name.trim() || "Evento sin nombre";
    const endSec = getSyncedSec();
    const startSec = slot.startSec != null ? Math.min(slot.startSec, endSec) : endSec;
    const durationSec = Math.max(0.5, Math.round((endSec - startSec) * 10) / 10);
    const stampText =
      slot.startSec != null
        ? `${formatSecondsShort(startSec)} - ${formatSecondsShort(endSec)} (${durationSec}s)`
        : formatSecondsShort(endSec);

    registerEvent(cleanName, activeSection, {
      startSec,
      endSec,
      durationSec,
      stampText,
    });

    setCustomEvents((prev) =>
      prev.map((ev) =>
        ev.id === id ? { ...ev, startSec: null, startClock: null } : ev,
      ),
    );
  };

  const abpLabel = composeAbpLabel(abpAction, abpResults);

  const registerAbp = () => {
    if (!abpLabel) return;
    registerEvent(abpLabel, "ABP");
    setAbpAction(null);
    setAbpResults([]);
    setAbpFlash(true);
    if (abpFlashRef.current) clearTimeout(abpFlashRef.current);
    abpFlashRef.current = setTimeout(() => setAbpFlash(false), 3500);
  };

  const toggleAbpResult = (r: string) => {
    setAbpResults((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r],
    );
  };

  const selectedPlayer = players[playerIdx] ?? null;
  const activeFreeStart = sectionFreeStart[activeSection];

  return (
    <div
      className="flex h-full flex-col gap-3 bg-cream p-3 text-[13px] text-[#17301f] select-none"
      data-testid="suite-root"
    >
      <header className="flex-none rounded-2xl border border-cream-border-strong bg-cream-dark/80 px-3 py-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              className="flex items-center gap-2 rounded-xl border border-brand/30 bg-brand px-3 py-1.5 text-cream shadow-sm"
              data-testid="suite-crono-box"
            >
              <span className="text-[10px] font-black uppercase tracking-wider text-cream/80">
                CRONO:
              </span>
              <span
                className="font-mono text-sm font-black tracking-wider"
                data-testid="suite-crono"
              >
                {formatSuiteClock(matchSeconds)}
              </span>
              <button
                type="button"
                onClick={toggleTimer}
                data-testid="suite-crono-toggle"
                className={`rounded-md px-2 py-0.5 text-[10px] font-black transition ${
                  isTimerRunning
                    ? "bg-[#e3a93c] text-[#3a2a05]"
                    : "bg-lime-brand text-brand shadow"
                }`}
              >
                {isTimerRunning ? "⏸ PAUSAR" : "▶ INICIAR"}
              </button>
              <button
                type="button"
                onClick={resetTimer}
                aria-label="Reiniciar cronómetro"
                title="Reiniciar cronómetro"
                data-testid="suite-crono-reset"
                className="rounded px-1.5 py-0.5 text-[10px] text-cream/80 hover:text-cream"
              >
                🔄
              </button>
            </div>

            <div
              className="flex items-center gap-0.5 rounded-xl border border-cream-border-strong bg-cream p-1"
              role="group"
              aria-label="Velocidad sincronizada de vídeo y cronómetro"
            >
              {SPEEDS.map((sp) => {
                const active = speed === sp;
                return (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => handleSpeedChange(sp)}
                    aria-pressed={active}
                    className={`rounded-lg px-2 py-1 font-mono text-[10px] font-black transition ${
                      active
                        ? "bg-[#e3a93c] text-[#2b1f04] shadow-sm"
                        : "text-[#37513f] hover:bg-cream-dark"
                    }`}
                  >
                    x{sp}
                  </button>
                );
              })}
            </div>
          </div>

          <nav
            aria-label="Modos de análisis"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-cream-border-strong bg-cream p-1"
          >
            {TOP_MODES.map((m) => {
              const isActive = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  aria-pressed={isActive}
                  data-testid={`suite-tab-${m.id.toLowerCase()}`}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-black uppercase tracking-wide transition ${
                    isActive
                      ? "bg-[#e3a93c] text-[#2b1f04] shadow-sm"
                      : "text-[#37513f] hover:bg-cream-dark hover:text-brand"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 rounded-xl border border-cream-border-strong bg-cream px-3 py-1.5">
            <span className="h-2 w-2 rounded-full bg-brand-600" aria-hidden />
            <span
              className="text-[11px] font-black uppercase tracking-wider text-brand"
              data-testid="suite-title"
            >
              MÉTODO // TACTIC SUITE MASTER
            </span>
          </div>
        </div>
      </header>

      {mode === "DIRECTO" && (
        <main
          className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto lg:grid-cols-12 lg:overflow-hidden"
          aria-label="Directo y vídeo"
        >
          <div className="flex flex-col gap-2.5 lg:col-span-5 lg:h-full lg:overflow-hidden">
            <div className="flex-none">
              <div
                ref={stageRef}
                className="relative w-full overflow-hidden rounded-2xl border border-cream-border-strong bg-[#09180f] shadow-inner"
              >
                {videoSrc ? (
                  <>
                    <video
                      ref={videoRef}
                      src={videoSrc}
                      controls
                      playsInline
                      onTimeUpdate={handleVideoTimeUpdate}
                      onPlay={handleVideoPlay}
                      onPause={handleVideoPause}
                      className="aspect-video w-full object-contain"
                      data-testid="suite-video"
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
                    />
                  </>
                ) : (
                  <div
                    className="flex aspect-video w-full flex-col items-center justify-center gap-2 p-4 text-center text-[#96ab9a]"
                    data-testid="suite-video-empty"
                  >
                    <span className="text-2xl" aria-hidden>
                      📺
                    </span>
                    <p className="text-[11px] font-medium">
                      Sincroniza con un MP4 o usa solo el cronómetro de partido.
                    </p>
                    <button
                      type="button"
                      onClick={pickVideo}
                      data-testid="suite-video-pick"
                      className="mt-1 rounded-lg bg-[#2563eb] px-3.5 py-1.5 text-[11px] font-bold text-white shadow hover:bg-[#1d4ed8]"
                    >
                      Cargar MP4
                    </button>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4"
                  onChange={handleFileChange}
                  className="hidden"
                  data-testid="suite-video-input"
                />
              </div>

              {videoSrc && (
                <div
                  className="mt-1.5 space-y-1.5 rounded-xl border border-cream-border-strong bg-cream p-2 shadow-sm"
                  role="toolbar"
                  aria-label="Herramientas tácticas de vídeo de fútbol"
                >
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setDrawTool("NONE")}
                      aria-pressed={drawTool === "NONE"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "NONE"
                          ? "bg-brand text-cream"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      🖱️ Ver
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTool("MOVE")}
                      aria-pressed={drawTool === "MOVE"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "MOVE"
                          ? "bg-brand-600 text-cream"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      ✋ Mover / Girar
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTool("PASS")}
                      aria-pressed={drawTool === "PASS"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "PASS"
                          ? "bg-[#e3a93c] text-[#2b1f04]"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      ➔ Flecha
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTool("RUN")}
                      aria-pressed={drawTool === "RUN"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "RUN"
                          ? "bg-[#e3a93c] text-[#2b1f04]"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      ⚡ Carrera
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTool("ZONE")}
                      aria-pressed={drawTool === "ZONE"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "ZONE"
                          ? "bg-[#e3a93c] text-[#2b1f04]"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      ⭕ Zona
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTool("LINE")}
                      aria-pressed={drawTool === "LINE"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "LINE"
                          ? "bg-[#e3a93c] text-[#2b1f04]"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      📏 Línea
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTool("TEXT")}
                      aria-pressed={drawTool === "TEXT"}
                      className={`rounded-lg px-2 py-1 text-[10px] font-black transition ${
                        drawTool === "TEXT"
                          ? "bg-[#e3a93c] text-[#2b1f04]"
                          : "bg-cream-dark/70 text-[#37513f] hover:bg-cream-dark"
                      }`}
                    >
                      🏷️ Texto
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-cream-border pt-1.5">
                    <div className="flex items-center gap-1">
                      {DRAW_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDrawColor(c)}
                          aria-label={`Color ${c}`}
                          className={`h-4 w-4 rounded-full border transition ${
                            drawColor === c
                              ? "scale-110 border-[#17301f] ring-2 ring-brand/40"
                              : "border-black/25 opacity-80"
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}

                      <select
                        aria-label="Grosor del trazo"
                        value={drawWidth}
                        onChange={(e) => setDrawWidth(Number(e.target.value))}
                        className="ml-1 rounded-md border border-cream-border-strong bg-cream-dark/50 px-1.5 py-0.5 text-[10px] font-bold text-[#17301f]"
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
                          className="ml-1 w-24 rounded-md border border-cream-border-strong bg-cream-dark/40 px-1.5 py-0.5 text-[10px] font-bold text-[#17301f]"
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={undoStroke}
                        disabled={strokes.length === 0}
                        title="Deshacer último trazo"
                        className="rounded-md border border-cream-border-strong bg-cream-dark/60 px-1.5 py-0.5 text-[10px] font-bold disabled:opacity-35"
                      >
                        ↩
                      </button>
                      <button
                        type="button"
                        onClick={clearStrokes}
                        disabled={strokes.length === 0}
                        title="Borrar todos los dibujos"
                        className="rounded-md border border-cream-border-strong bg-cream-dark/60 px-1.5 py-0.5 text-[10px] font-bold disabled:opacity-35"
                      >
                        🗑️
                      </button>
                      <button
                        type="button"
                        onClick={exportSnapshot}
                        title="Guardar captura PNG con dibujos"
                        className="rounded-md bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-cream hover:bg-brand"
                      >
                        📸 PNG
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {videoFileName && (
                <div className="mt-1 flex items-center justify-between gap-2 px-1">
                  <p
                    className="truncate text-[10px] font-semibold text-[#516a58]"
                    data-testid="suite-video-name"
                  >
                    🎞️ {videoFileName} · {speed}x
                  </p>
                  <button
                    type="button"
                    onClick={pickVideo}
                    className="text-[10px] font-bold text-brand underline"
                  >
                    Cambiar MP4
                  </button>
                </div>
              )}
            </div>

            <section
              className="flex min-h-[160px] flex-1 flex-col rounded-2xl border border-cream-border-strong bg-cream p-3 shadow-sm lg:min-h-0 lg:overflow-y-auto"
              data-testid="suite-history"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <h2 className="text-[10px] font-black uppercase tracking-wider text-[#6c8070]">
                  REGISTRO DE EVENTOS EN DIRECTO ({events.length})
                </h2>
                {events.length > 0 && (
                  <div className="flex items-center gap-1">
                    {confirmClearEvents && (
                      <button
                        type="button"
                        onClick={() => setConfirmClearEvents(false)}
                        className="rounded-md border border-cream-border-strong bg-cream-dark/60 px-1.5 py-0.5 text-[10px] font-bold text-[#37513f]"
                      >
                        Cancelar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleClearAllEvents}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-black transition ${
                        confirmClearEvents
                          ? "bg-[#b91c1c] text-white shadow-sm"
                          : "border border-cream-border-strong bg-cream-dark/50 text-[#8f1f22] hover:bg-[#fee2e2]"
                      }`}
                    >
                      {confirmClearEvents ? "⚠️ Confirmar borrar todo" : "🗑️ Borrar registro"}
                    </button>
                  </div>
                )}
              </div>

              {events.length === 0 ? (
                <p
                  className="py-2 text-[11px] italic text-[#8a9a8d]"
                  data-testid="suite-history-empty"
                >
                  Elige Ofensiva, Defensiva o ABP, escribe tu evento y usa Inicio / Fin.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {events.map((ev, i) => {
                    const chip =
                      SUITE_SECTIONS.find((s) => s.id === ev.section) ?? SUITE_SECTIONS[0];
                    const hasAnnotations = (ev.annotations?.length ?? 0) > 0;
                    return (
                      <li
                        key={ev.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-cream-border bg-cream-dark/50 px-2.5 py-1.5"
                        data-testid={`suite-history-row-${i}`}
                      >
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span
                            className="font-mono text-[11px] font-black text-brand-600"
                            data-testid={`suite-history-time-${i}`}
                          >
                            [{ev.timestamp}]
                          </span>
                          <span
                            className="text-[11px] font-bold"
                            data-testid={`suite-history-label-${i}`}
                          >
                            {ev.eventLabel}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[9px] font-black uppercase ${chip.chip}`}
                            data-testid={`suite-history-section-${i}`}
                          >
                            {ev.section}
                          </span>
                          {hasAnnotations && (
                            <span
                              className="rounded bg-[#fef3c7] px-1.5 py-0.5 text-[9px] font-black text-[#78350f]"
                              title={`${ev.annotations!.length} elemento(s) dibujado(s) en este evento`}
                            >
                              🎨 {ev.annotations!.length}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-none items-center gap-1">
                          {hasAnnotations && (
                            <button
                              type="button"
                              onClick={() => restoreEventAnnotations(ev)}
                              title="Cargar dibujos de este evento en el vídeo"
                              className="rounded-lg border border-cream-border-strong bg-cream px-2 py-0.5 text-[10px] font-bold text-[#17301f] hover:bg-cream-dark"
                            >
                              🎨 Dibujos
                            </button>
                          )}
                          {videoSrc && (
                            <button
                              type="button"
                              onClick={() => playClip(ev.videoOffsetSec ?? 0, ev.durationSec)}
                              data-testid={`suite-history-clip-${i}`}
                              className="rounded-lg bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-cream"
                            >
                              ▶ Clip
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-cream-border-strong bg-cream-dark/40 p-2.5 lg:col-span-7 lg:h-full lg:overflow-hidden">
            <div className="grid flex-none grid-cols-3 gap-2">
              {visibleSections.map((s) => {
                const isActive = activeSection === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSection(s.id)}
                    aria-pressed={isActive}
                    data-testid={`suite-section-${s.id}`}
                    className={`rounded-xl border px-2 py-2.5 text-center transition ${
                      isActive
                        ? "border-brand-600 bg-cream text-[#17301f] shadow-sm ring-1 ring-brand-600/30"
                        : "border-cream-border-strong bg-cream/80 text-[#37513f] hover:bg-cream hover:text-brand"
                    }`}
                  >
                    <span className="block text-[12px] font-black">
                      {s.emoji} {s.label}
                    </span>
                    <span className="mt-0.5 block text-[10px] font-medium text-[#6c8070]">
                      {s.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            <section
              className="flex-none rounded-2xl border border-cream-border-strong bg-cream p-3 shadow-sm"
              aria-label={`Escritura libre en ${activeSection}`}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2
                  className="text-[11px] font-black uppercase tracking-wider text-brand-600"
                  data-testid="suite-catalog-title"
                >
                  ESCRITURA LIBRE — SECCIÓN [{activeSection}]
                </h2>
                {activeFreeStart && (
                  <span className="rounded-md bg-[#e3a93c]/25 px-2 py-0.5 font-mono text-[10px] font-black text-[#6e4c06]">
                    Inicio marcado: {activeFreeStart.clock}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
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
                        handleFinishSectionFree();
                      } else {
                        handleInstantSectionFree();
                      }
                    }
                  }}
                  placeholder={`Escribe el evento en ${activeSection}...`}
                  aria-label={`Escribir evento en ${activeSection}`}
                  className="min-w-[200px] flex-1 rounded-xl border border-cream-border-strong bg-cream-dark/35 px-3 py-2 text-[12px] font-bold text-[#17301f] focus:border-brand focus:bg-cream focus:outline-none"
                />

                <button
                  type="button"
                  onClick={handleStartSectionFree}
                  className={`rounded-xl px-3 py-2 text-[10px] font-black uppercase transition ${
                    activeFreeStart
                      ? "border border-brand-600/30 bg-brand-600/15 text-brand-600"
                      : "bg-brand-600 text-cream hover:bg-brand"
                  }`}
                >
                  ▶ Inicio
                </button>

                <button
                  type="button"
                  onClick={handleFinishSectionFree}
                  disabled={!activeFreeStart && !sectionFreeText[activeSection].trim()}
                  className={`rounded-xl px-3 py-2 text-[10px] font-black uppercase transition ${
                    activeFreeStart || sectionFreeText[activeSection].trim()
                      ? "bg-[#b91c1c] text-white shadow-sm hover:bg-[#991b1b]"
                      : "cursor-not-allowed bg-cream-border text-[#9aa89b]"
                  }`}
                >
                  ⏹ Fin
                </button>

                <button
                  type="button"
                  onClick={handleInstantSectionFree}
                  disabled={!sectionFreeText[activeSection].trim()}
                  className={`rounded-xl px-3 py-2 text-[10px] font-black transition ${
                    sectionFreeText[activeSection].trim()
                      ? "bg-brand text-cream shadow-sm hover:bg-brand-600"
                      : "cursor-not-allowed bg-cream-border text-[#9aa89b]"
                  }`}
                >
                  Registrar ➔
                </button>
              </div>
            </section>

            <section
              className="flex min-h-[180px] flex-1 flex-col rounded-2xl border border-cream-border-strong bg-cream p-3 shadow-sm lg:min-h-0 lg:overflow-y-auto"
              aria-label="Eventos editables con inicio y fin"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[11px] font-black uppercase tracking-wider text-brand">
                  EVENTOS EDITABLES (BOTONES INICIO / FIN)
                </h2>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newEventName}
                    onChange={(e) => setNewEventName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCustomEvent();
                      }
                    }}
                    placeholder="Nombre nuevo evento..."
                    aria-label="Nombre del nuevo evento editable"
                    className="w-36 rounded-lg border border-cream-border-strong bg-cream-dark/40 px-2 py-1 text-[11px] font-semibold text-[#17301f] sm:w-44"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomEvent}
                    className="rounded-lg bg-brand px-2.5 py-1 text-[11px] font-extrabold text-cream hover:bg-brand-600"
                  >
                    + Añadir
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {customEvents.map((slot) => {
                  const isRunningSlot = slot.startSec != null;
                  return (
                    <div
                      key={slot.id}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                        isRunningSlot
                          ? "border-[#e3a93c] bg-[#fef9ec]"
                          : "border-cream-border bg-cream-dark/35"
                      }`}
                    >
                      <div className="flex min-w-[180px] flex-1 items-center gap-2">
                        <input
                          type="text"
                          value={slot.name}
                          onChange={(e) => handleRenameCustomEvent(slot.id, e.target.value)}
                          aria-label="Editar nombre del evento"
                          className="w-full rounded-md border border-transparent bg-cream px-2 py-1 text-[12px] font-bold text-[#17301f] focus:border-brand/50 focus:outline-none"
                        />
                        {isRunningSlot && (
                          <span className="flex-none rounded-md bg-[#e3a93c]/25 px-2 py-0.5 font-mono text-[10px] font-black text-[#6e4c06]">
                            Inicio: {slot.startClock}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartCustomEvent(slot.id)}
                          className={`rounded-lg px-2.5 py-1 text-[10px] font-black uppercase transition ${
                            isRunningSlot
                              ? "border border-brand-600/30 bg-brand-600/15 text-brand-600"
                              : "bg-brand-600 text-cream hover:bg-brand"
                          }`}
                        >
                          ▶ Inicio
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFinishCustomEvent(slot.id)}
                          disabled={!isRunningSlot}
                          className={`rounded-lg px-2.5 py-1 text-[10px] font-black uppercase transition ${
                            isRunningSlot
                              ? "bg-[#b91c1c] text-white shadow-sm hover:bg-[#991b1b]"
                              : "cursor-not-allowed bg-cream-border text-[#9aa89b]"
                          }`}
                        >
                          ⏹ Fin
                        </button>
                        {customEvents.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomEvent(slot.id)}
                            aria-label={`Eliminar ${slot.name}`}
                            title="Eliminar evento"
                            className="rounded-lg px-1.5 py-1 text-[11px] font-bold text-[#6c8070] hover:bg-cream-dark hover:text-[#8f1f22]"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </main>
      )}

      {mode === "DATOS" && (
        <main
          className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-cream-border-strong bg-cream p-3 shadow-sm"
          aria-label="Datos y registro de eventos"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cream-border pb-2">
            <div>
              <h2 className="text-[12px] font-black uppercase tracking-wider text-brand">
                DATOS DE EVENTOS REGISTRADOS ({events.length})
              </h2>
              <p className="text-[11px] text-[#6c8070]">
                Resumen cronológico, rangos inicio/fin y anotaciones guardadas.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {events.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAllEvents}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                    confirmClearEvents
                      ? "bg-[#b91c1c] text-white"
                      : "border border-cream-border-strong bg-cream-dark/50 text-[#8f1f22]"
                  }`}
                >
                  {confirmClearEvents ? "⚠️ Confirmar borrar todo" : "🗑️ Borrar registro"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setMode("DIRECTO")}
                className="rounded-lg bg-brand px-3 py-1.5 text-[11px] font-bold text-cream"
              >
                Volver a Directo &amp; Video
              </button>
            </div>
          </div>

          {events.length === 0 ? (
            <p className="py-6 text-center text-[12px] italic text-[#8a9a8d]">
              Aún no hay eventos registrados. Ve a Directo &amp; Video para registrar el primero.
            </p>
          ) : (
            <div className="space-y-1.5">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-cream-border bg-cream-dark/40 px-3 py-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-black text-brand-600">
                      [{ev.timestamp}]
                    </span>
                    <span className="text-[12px] font-bold">{ev.eventLabel}</span>
                    {(ev.annotations?.length ?? 0) > 0 && (
                      <span className="rounded bg-[#fef3c7] px-1.5 py-0.5 text-[10px] font-black text-[#78350f]">
                        🎨 {ev.annotations!.length} trazo(s)
                      </span>
                    )}
                  </div>
                  <span className="rounded bg-cream px-2 py-0.5 text-[10px] font-black uppercase text-[#516a58]">
                    {ev.section}
                  </span>
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {mode === "PLANTILLA" && (
        <main
          className="flex-1 space-y-3 overflow-y-auto pr-1"
          aria-label="Plantilla y capacidades"
        >
          {players.length === 0 ? (
            <p
              className="rounded-2xl border border-cream-border bg-cream-dark/60 px-3 py-4 text-center text-[12px] italic text-[#6c8070]"
              data-testid="suite-players-empty"
            >
              No hay jugadores activos en la plantilla del equipo.
            </p>
          ) : (
            <>
              <div
                className="flex gap-1.5 overflow-x-auto rounded-2xl border border-cream-border bg-cream-dark/60 p-2"
                data-testid="suite-player-picker"
              >
                {players.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlayerIdx(i)}
                    aria-pressed={i === playerIdx}
                    data-testid={`suite-player-${i}`}
                    className={`flex-none rounded-xl border px-2.5 py-1.5 text-left transition ${
                      i === playerIdx
                        ? "border-brand bg-brand text-cream shadow"
                        : "border-cream-border-strong bg-cream hover:border-brand/40"
                    }`}
                  >
                    <span
                      className="block text-[11px] font-black"
                      data-testid={`suite-player-name-${i}`}
                    >
                      {p.shirtNumber != null ? `${p.shirtNumber} · ` : ""}
                      {p.name}
                    </span>
                    <span
                      className={`block text-[9px] font-semibold ${
                        i === playerIdx ? "text-cream/80" : "text-[#6c8070]"
                      }`}
                    >
                      {p.hasEval ? `Media ${p.overall}/10` : "Sin evaluar"}
                    </span>
                  </button>
                ))}
              </div>

              {selectedPlayer && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className="text-[12px] font-bold text-brand"
                      data-testid="suite-player-title"
                    >
                      {selectedPlayer.name}
                      {selectedPlayer.position ? (
                        <span className="ml-2 font-semibold text-[#6c8070]">
                          {selectedPlayer.position}
                        </span>
                      ) : null}
                    </p>
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded-xl border border-cream-border-strong bg-cream-dark px-2.5 py-1 text-[11px] font-black text-brand"
                        data-testid="suite-overall"
                      >
                        {selectedPlayer.hasEval
                          ? `Media global ${selectedPlayer.overall}/10`
                          : "Sin evaluación vigente"}
                      </span>
                      <Link
                        href={`/dashboard/players/${selectedPlayer.id}`}
                        data-testid={`suite-player-open-${playerIdx}`}
                        className="rounded-lg bg-brand-600 px-2.5 py-1.5 text-[11px] font-bold text-cream shadow-sm"
                      >
                        Evaluación completa · Ficha de Rendimiento →
                      </Link>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {selectedPlayer.blocks.map((b) => (
                      <section
                        key={b.key}
                        className="rounded-2xl border border-cream-border bg-cream-dark/40 p-2"
                        data-testid={`suite-bloque-${b.key}`}
                      >
                        <div className="mb-1.5 flex items-center justify-between">
                          <span
                            className={`rounded-lg px-2 py-1 text-[11px] font-black ${b.headerClass}`}
                          >
                            {b.title}
                          </span>
                          <span
                            className="rounded-lg border border-cream-border-strong bg-cream px-2 py-0.5 font-mono text-[11px] font-black"
                            style={{ color: b.accent }}
                            data-testid={`suite-avg-${b.key}`}
                          >
                            {b.avg ? `Avg ${b.avg}` : "Avg —"}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                          {b.metrics.map((m, mi) => (
                            <div
                              key={`${b.key}-${mi}`}
                              className="flex items-center justify-between rounded-lg border border-cream-border bg-cream px-2 py-1 text-[10px]"
                              data-testid={`suite-metric-${b.key}-${mi}`}
                            >
                              <span className="truncate pr-1 font-semibold">{m.label}</span>
                              <span
                                className={`flex-none font-mono font-black ${
                                  m.score == null
                                    ? "text-[#9aa89b]"
                                    : m.score >= 8
                                      ? "text-brand-600"
                                      : m.score >= 6
                                        ? "text-[#8a6206]"
                                        : "text-[#8f1f22]"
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
                </>
              )}
            </>
          )}
        </main>
      )}

      {mode === "ABP" && (
        <main
          className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto lg:grid-cols-3"
          aria-label="Módulo A.B.P."
        >
          <section className="rounded-2xl border border-cream-border bg-cream-dark/60 p-2">
            <span className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#6c8070]">
              1. Acciones A.B.P.
            </span>
            <div className="space-y-1.5">
              {SUITE_ABP_ACTIONS.map((a) => (
                <div
                  key={a.id}
                  className="grid grid-cols-2 gap-1 rounded-xl border border-cream-border-strong bg-cream p-1"
                  data-testid={`suite-abp-tile-${a.id}`}
                >
                  {a.sides.map((side, si) => {
                    const isActive = abpAction === side;
                    return (
                      <button
                        key={side}
                        type="button"
                        onClick={() => setAbpAction(isActive ? null : side)}
                        aria-pressed={isActive}
                        data-testid={`suite-abp-side-${a.id}-${si === 0 ? "favor" : "contra"}`}
                        className={`rounded-lg px-1 py-2 text-center text-[10px] font-black leading-tight transition ${
                          isActive
                            ? "bg-[#e3a93c] text-[#3a2a05] shadow"
                            : "text-[#516a58] hover:bg-cream-dark"
                        }`}
                      >
                        {side}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-cream-border bg-cream-dark/60 p-2">
            <span className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#6c8070]">
              2. Resultado &amp; Franja Temporal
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
                    data-testid={`suite-abp-result-${i}`}
                    className={`rounded-lg border px-1.5 py-2 text-[10px] font-bold transition ${
                      isActive
                        ? "border-brand bg-brand text-cream shadow"
                        : "border-cream-border-strong bg-cream text-[#516a58] hover:border-brand/40"
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col rounded-2xl border border-cream-border bg-cream-dark/60 p-2">
            <span className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#6c8070]">
              3. Zona &amp; Protagonista
            </span>
            <div
              className="flex flex-1 flex-col items-center justify-center rounded-xl border border-brand/30 bg-brand/5 p-3 text-center"
              data-testid="suite-abp-state"
            >
              <span className="text-[12px] font-black text-brand">Módulo A.B.P. Activo</span>
              <p className="mt-1 text-[10px] text-[#6c8070]">
                Sincronizado con zonas laterales, central directa y área de portería.
              </p>
              {abpLabel ? (
                <p
                  className="mt-2 break-words rounded-lg border border-cream-border-strong bg-cream px-2 py-1 text-[11px] font-black text-brand"
                  data-testid="suite-abp-compose"
                >
                  {abpLabel}
                </p>
              ) : (
                <p
                  className="mt-2 text-[10px] italic text-[#8a9a8d]"
                  data-testid="suite-abp-compose-empty"
                >
                  Elige acción y resultado para componer el evento.
                </p>
              )}
              <span
                className="mt-2 font-mono text-[10px] font-bold text-[#6c8070]"
                data-testid="suite-abp-clock"
              >
                Sello del crono: {formatSuiteClock(matchSeconds)}
              </span>
            </div>
            <button
              type="button"
              onClick={registerAbp}
              disabled={!abpLabel}
              data-testid="suite-abp-register"
              className={`mt-2 rounded-xl px-3 py-2 text-[11px] font-black transition ${
                abpLabel
                  ? "bg-brand text-cream shadow hover:bg-brand-600"
                  : "cursor-not-allowed bg-cream-border text-[#9aa89b]"
              }`}
            >
              Registrar en Directo ➔
            </button>
            {abpFlash && (
              <p
                className="mt-1 text-center text-[10px] font-bold text-brand-600"
                data-testid="suite-abp-flash"
              >
                ✔ Registrado en el histórico en directo
              </p>
            )}
          </section>
        </main>
      )}
    </div>
  );
}
