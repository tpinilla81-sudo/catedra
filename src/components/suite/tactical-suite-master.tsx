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
type FreeSectionId = Extract<SuiteSectionId, "OFENSIVA" | "DEFENSIVA" | "ABP">;
type DrawTool = "NONE" | "MOVE" | "PASS" | "RUN" | "ZONE" | "LINE" | "TEXT";
type SpeedMultiplier = 1 | 2 | 4 | 8;

type Point = { x: number; y: number };

type DrawStroke =
  | {
      id: string;
      tool: "PASS" | "RUN" | "ZONE" | "LINE";
      color: string;
      width: number;
      points: Point[];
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

  if (s.points.length < 2) return false;

  if (s.tool === "ZONE") {
    const p0 = s.points[0];
    const p1 = s.points[s.points.length - 1];
    const rx = Math.max(8, Math.abs(p1.x - p0.x) / 2);
    const ry = Math.max(8, Math.abs(p1.y - p0.y) / 2);
    const cx = (p0.x + p1.x) / 2;
    const cy = (p0.y + p1.y) / 2;
    const norm = ((pt.x - cx) ** 2) / (rx * rx) + ((pt.y - cy) ** 2) / (ry * ry);
    return norm <= 1.15;
  }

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
  return {
    ...s,
    points: s.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })),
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
  const lastDragPtRef = useRef<Point | null>(null);
  const pointerActionRef = useRef<"DRAW" | "MOVE" | null>(null);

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
        } else if (s.tool === "LINE") {
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        } else if (s.tool === "PASS") {
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();

          const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
          const headLen = Math.max(11, s.width * 3.8);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(
            p1.x - headLen * Math.cos(angle - Math.PI / 6),
            p1.y - headLen * Math.sin(angle - Math.PI / 6),
          );
          ctx.lineTo(
            p1.x - headLen * Math.cos(angle + Math.PI / 6),
            p1.y - headLen * Math.sin(angle + Math.PI / 6),
          );
          ctx.closePath();
          ctx.fill();
        } else if (s.tool === "ZONE") {
          const rx = Math.abs(p1.x - p0.x) / 2;
          const ry = Math.abs(p1.y - p0.y) / 2;
          const cx = (p0.x + p1.x) / 2;
          const cy = (p0.y + p1.y) / 2;
          if (rx > 1 || ry > 1) {
            ctx.beginPath();
            ctx.ellipse(cx, cy, Math.max(2, rx), Math.max(2, ry), 0, 0, Math.PI * 2);
            ctx.fillStyle = hexToRgba(s.color, 0.22);
            ctx.fill();
            ctx.stroke();
          }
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
    const initial: DrawStroke = {
      id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tool: drawTool,
      color: drawColor,
      width: drawWidth,
      points: [pt, pt],
    };
    activeStrokeRef.current = initial;
    setSelectedStrokeId(initial.id);
    renderStrokes(strokes, initial, initial.id);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);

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
        : { ...current, points: [current.points[0], pt] };
    activeStrokeRef.current = updated;
    renderStrokes(strokes, updated, updated.id);
  };

  const finishStroke = () => {
    if (pointerActionRef.current === "MOVE") {
      pointerActionRef.current = null;
      draggingStrokeIdRef.current = null;
      lastDragPtRef.current = null;
      return;
    }

    if (pointerActionRef.current !== "DRAW") return;
    pointerActionRef.current = null;

    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (finished && finished.tool !== "TEXT" && finished.points.length >= 2) {
      const p0 = finished.points[0];
      const p1 = finished.points[finished.points.length - 1];
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      if (finished.tool === "RUN" || dist > 3) {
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
    set
