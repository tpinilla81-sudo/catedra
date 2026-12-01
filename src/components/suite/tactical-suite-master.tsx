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

  // ---- cronómetro de la Suite ----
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

  // ---- libreta de eventos ----
  const [events, setEvents] = useState<RecordedIntervalEvent[]>([]);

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
    if (events.length === 0) return;
    persistSuiteEvents(events);
  }, [events]);

  // ---- renderizado de herramientas tácticas sobre el <canvas> ----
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

      const ctx = canvas.getContext
