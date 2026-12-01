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
  if (clean.length !== 6
