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
      const snapshotStrokes = strokes.map((s) =>
        s.tool === "TEXT"
          ? { ...s, pos: { ...s.pos } }
          : { ...s, points: s.points.map((pt) => ({ ...pt })) },
      );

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
                      ✋ Mover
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
                      ➔ Pase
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
                      ⭕ Zona/Marca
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
              className="flex-none rounded-2xl border border-cream-
