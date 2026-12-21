"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, Loader2, Minus, Plus, ShieldPlus, UserCog, Users } from "lucide-react";
import type { PlayerStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ImportSquadDialog } from "@/components/players/import-squad";
import { NewPlayerDialog } from "@/components/players/new-player-dialog";
import { NewTeamDialog } from "@/components/players/new-team-dialog";
import { updatePlayerQuick, switchTeam, deactivatePlayer } from "@/app/dashboard/players/actions";
import {
  PLAYER_STATUS_META,
  POSITION_GROUPS,
  POSITION_LABEL,
  positionGroupKey,
} from "@/lib/taxonomy";
import { rpeLoadLevel } from "@/lib/squad-import";
import { useToast } from "@/hooks/use-toast";

export type PlayerCardData = {
  id: string;
  firstName: string;
  lastName: string;
  shirtNumber: number | null;
  primaryPosition: string;
  secondaryPositions: string[];
  technicalRating: number | null;
  tacticalRating: number | null;
  physicalRating: number | null;
  psychologicalRating?: number | null;
  status: string;
  statusNote: string | null;
  fatigueRPE: number | null;
  medicalNotes: string | null;
  academicStress: string | null;
  tacticalStrength: string | null;
};

type EditorDraft = {
  status: string;
  technicalRating: number | null;
  tacticalRating: number | null;
  physicalRating: number | null;
  psychologicalRating: number | null;
  statusNote: string;
};

const STATUSES = ["AVAILABLE", "INJURED", "SUSPENDED", "RETURNING"] as const;

const STATUS_BUTTON_LABEL: Record<(typeof STATUSES)[number], string> = {
  AVAILABLE: "Disponible",
  INJURED: "Lesionado",
  SUSPENDED: "Sancionado",
  RETURNING: "Reincorporación",
};

const FATIGUE_THRESHOLD = 8;

function rpeChipClass(rpe: number): string {
  const level = rpeLoadLevel(rpe);
  if (level === "FRESH") return "bg-brand-600/15 text-brand-400 border border-brand-600/40";
  if (level === "TIGHT") return "bg-amber-500/15 text-amber-300 border border-amber-500/40";
  return "bg-rose-500/15 text-rose-300 border border-rose-500/40";
}

function RatingBar({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-xl bg-cream-dark/60 px-2 py-1.5">
      <p className="text-[10px] font-bold text-[#6c8070] tracking-widest">{label}</p>
      <div className="flex gap-0.5 mt-1" aria-label={`${label}: ${value ?? "sin valorar"} de 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full ${value && i <= value ? "bg-brand-400" : "bg-cream-border-strong"}`}
          />
        ))}
      </div>
    </div>
  );
}

function Stepper({
  label,
  value,
  onChange,
  max = 5,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  max?: number;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-cream-border bg-[#f4efe4] px-4 py-2.5">
      <span className="text-sm font-semibold text-[#3d5844]">{label}</span>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          className="h-9 w-9 rounded-full border border-cream-border-strong bg-white text-[#2a4630] hover:bg-cream-dark flex items-center justify-center transition"
          onClick={() => onChange(Math.max(1, (value ?? Math.min(4, max)) - 1))}
          aria-label={`Bajar ${label}`}
        >
          <Minus className="w-4 h-4" aria-hidden />
        </button>
        <span className="w-6 text-center text-base font-black text-peel" aria-live="polite">
          {value ?? "–"}
        </span>
        <button
          type="button"
          className="h-9 w-9 rounded-full border border-cream-border-strong bg-white text-[#2a4630] hover:bg-cream-dark flex items-center justify-center transition"
          onClick={() => onChange(Math.min(max, (value ?? 3) + 1))}
          aria-label={`Subir ${label}`}
        >
          <Plus className="w-4 h-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export type TeamPillData = {
  id: string;
  name: string;
  category: string | null;
  playerCount: number;
};

export function PlayersView({
  teamName,
  players: initialPlayers,
  activeTeamId,
  teams,
  maxTeams,
}: {
  teamName: string;
  players: PlayerCardData[];
  activeTeamId: string;
  teams: TeamPillData[];
  maxTeams: number;
}) {
  const [players, setPlayers] = useState(initialPlayers);
  const [filter, setFilter] = useState<string>("ALL");
  // Multi-equipo: píldoras de 1 toque + «+ Equipo» hasta el máximo del club.
  const [activeId, setActiveId] = useState(activeTeamId);
  const [teamPending, startTeamTransition] = useTransition();
  const [newTeamOpen, setNewTeamOpen] = useState(false);
  // Baja de jugador (la resta): confirmación en 2 pasos dentro de la ficha.
  const [confirmBaja, setConfirmBaja] = useState(false);

  useEffect(() => {
    setPlayers(initialPlayers);
  }, [initialPlayers]);

  // El equipo activo real llega del servidor tras cada switch/refresh.
  useEffect(() => {
    setActiveId(activeTeamId);
  }, [activeTeamId]);

  const [editing, setEditing] = useState<PlayerCardData | null>(null);
  const [draft, setDraft] = useState<EditorDraft | null>(null);
  const [saving, startTransition] = useTransition();
  const router = useRouter();
  const { toast } = useToast();

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      ALL: players.length,
      FATIGUE: players.filter((p) => (p.fatigueRPE ?? 0) >= FATIGUE_THRESHOLD).length,
    };
    for (const g of POSITION_GROUPS) {
      map[g.key] = players.filter((p) => positionGroupKey(p.primaryPosition) === g.key).length;
    }
    return map;
  }, [players]);

  const filtered = useMemo(() => {
    if (filter === "FATIGUE") {
      return players.filter((p) => (p.fatigueRPE ?? 0) >= FATIGUE_THRESHOLD);
    }
    return filter === "ALL"
      ? players
      : players.filter((p) => positionGroupKey(p.primaryPosition) === filter);
  }, [players, filter]);

  const stats = useMemo(
    () => ({
      available: players.filter((p) => p.status === "AVAILABLE").length,
      out: players.filter((p) => p.status === "INJURED" || p.status === "SUSPENDED").length,
      poly: players.filter((p) => p.secondaryPositions.length > 0).length,
      fatigued: players.filter((p) => (p.fatigueRPE ?? 0) >= FATIGUE_THRESHOLD).length,
    }),
    [players],
  );

  function openEditor(p: PlayerCardData) {
    setEditing(p);
    setConfirmBaja(false);
    setDraft({
      status: p.status,
      technicalRating: p.technicalRating,
      tacticalRating: p.tacticalRating,
      physicalRating: p.physicalRating,
      psychologicalRating: p.psychologicalRating ?? 4,
      statusNote: p.statusNote ?? "",
    });
  }

  function saveEditor() {
    if (!editing || !draft) return;
    const target = editing;
    const snapshot = players.find((p) => p.id === target.id);

    const patch = {
      status: draft.status as PlayerStatus,
      technicalRating: draft.technicalRating,
      tacticalRating: draft.tacticalRating,
      physicalRating: draft.physicalRating,
      statusNote: draft.statusNote.trim() || null,
      primaryPosition: target.primaryPosition,
      secondaryPositions: target.secondaryPositions,
      fatigueRPE: target.fatigueRPE,
      medicalNotes: target.medicalNotes,
      academicStress: target.academicStress,
      tacticalStrength: target.tacticalStrength,
    };

    const optimistic: PlayerCardData = {
      ...target,
      status: draft.status,
      technicalRating: draft.technicalRating,
      tacticalRating: draft.tacticalRating,
      physicalRating: draft.physicalRating,
      psychologicalRating: draft.psychologicalRating,
      statusNote: draft.statusNote.trim() || null,
    };

    setPlayers((prev) => prev.map((p) => (p.id === target.id ? optimistic : p)));
    startTransition(async () => {
      try {
        const res = await updatePlayerQuick(target.id, patch);
        if (!res.ok) {
          throw new Error("error" in res ? res.error : "error");
        }
        toast({
          title: "Ficha actualizada",
          description: `${target.firstName} ${target.lastName}`,
          duration: 1800,
        });
        setEditing(null);
      } catch (e) {
        if (snapshot) {
          setPlayers((prev) =>
            prev.map((p) => (p.id === snapshot.id ? snapshot : p)),
          );
        }
        toast({
          title: "No se pudo guardar la ficha",
          description:
            e instanceof Error && e.message !== "error"
              ? e.message
              : `Los cambios de ${target.firstName} se han restaurado. Revisa tu conexión e inténtalo de nuevo.`,
          variant: "destructive",
          duration: 5000,
        });
      }
    });
  }

  /** Cambio de equipo (persistido en lastTeamId: Today/Partidos le siguen). */
  function handleSwitchTeam(teamId: string) {
    if (teamPending || teamId === activeId) return;
    const previous = activeId;
    setActiveId(teamId);
    startTeamTransition(async () => {
      const res = await switchTeam(teamId);
      if (res.ok) {
        router.refresh();
      } else {
        setActiveId(previous);
        toast({
          title: "No se pudo cambiar de equipo",
          description: res.error,
          variant: "destructive",
          duration: 5000,
        });
      }
    });
  }

  /** Baja de jugador del equipo activo (resta). Baja lógica: sin borrar historia. */
  function confirmDeactivate() {
    if (!editing || saving) return;
    const target = editing;
    startTransition(async () => {
      const res = await deactivatePlayer(target.id);
      if (res.ok) {
        setPlayers((prev) => prev.filter((p) => p.id !== target.id));
        toast({
          title: "Jugador dado de baja",
          description: `${target.firstName} ${target.lastName} salió de ${teamName}. Su historial se conserva.`,
          duration: 2600,
        });
        setEditing(null);
        setConfirmBaja(false);
        router.refresh();
      } else {
        toast({
          title: "No se pudo dar de baja",
          description: res.error,
          variant: "destructive",
          duration: 5000,
        });
      }
    });
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* ================= ZONA FIJA (sticky master) ================= */}
      <div className="flex-none border-b border-cream-border bg-white/85 backdrop-blur z-10">
        <header className="mx-auto max-w-5xl px-4 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-brand-600/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-brand-600" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-[#6c8070] leading-tight truncate">Pilar 2 · {teamName}</p>
              <h1 className="text-base font-black text-peel leading-tight truncate">Plantilla</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NewPlayerDialog />
            <ImportSquadDialog />
          </div>
        </header>

        {/* Selector de equipos (multi-equipo, máx. 4): unos son un equipo y
            otros otro — cada uno con su plantilla y su propio + / − */}
        <div className="mx-auto max-w-5xl px-4 pb-2">
          <div
            data-testid="players-team-selector"
            className="flex gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label="Equipos del club"
          >
            {teams.map((t) => {
              const active = t.id === activeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`team-pill-${t.id}`}
                  onClick={() => handleSwitchTeam(t.id)}
                  className={`shrink-0 min-h-[44px] px-4 py-2 rounded-2xl border text-sm font-bold transition flex items-center gap-2 ${
                    active
                      ? "bg-brand-600 text-cream border-brand-600"
                      : "bg-white border-cream-border text-[#5d7263] hover:text-[#2a4630]"
                  } ${teamPending ? "opacity-70" : ""}`}
                  title={t.category ?? t.name}
                >
                  <Users className="w-4 h-4" aria-hidden />
                  <span className="max-w-[160px] truncate">{t.name}</span>
                  <span
                    className={`text-xs font-black rounded-full px-1.5 py-0.5 ${
                      active ? "bg-cream/25 text-cream" : "bg-cream-dark text-[#6c8070]"
                    }`}
                  >
                    {t.playerCount}
                  </span>
                </button>
              );
            })}
            {teams.length < maxTeams && (
              <button
                type="button"
                data-testid="team-add"
                onClick={() => setNewTeamOpen(true)}
                className="shrink-0 min-h-[44px] px-4 py-2 rounded-2xl border border-dashed border-brand-600/50 bg-brand-600/10 text-brand-600 text-sm font-black transition flex items-center gap-1.5 hover:bg-brand-600/20"
                aria-label={`Añadir equipo (${teams.length} de ${maxTeams})`}
              >
                <ShieldPlus className="w-4 h-4" aria-hidden />
                <span>Equipo</span>
                <span className="text-[10px] font-black opacity-70">
                  {teams.length}/{maxTeams}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Cuadros compactos de la plantilla */}
        <div className="mx-auto max-w-5xl px-4 pb-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <div className="rounded-xl bg-white border border-cream-border px-2.5 py-1.5">
              <p className="text-[9px] font-bold text-[#6c8070] uppercase tracking-wide">Disponibles</p>
              <p className="text-sm font-black text-brand-600 leading-tight mt-0.5">
                {stats.available}
                <span className="text-[10px] text-[#6c8070]">/{players.length}</span>
              </p>
            </div>
            <div className="rounded-xl bg-white border border-cream-border px-2.5 py-1.5">
              <p className="text-[9px] font-bold text-[#6c8070] uppercase tracking-wide">Bajas</p>
              <p className="text-sm font-black text-[#b4232a] leading-tight mt-0.5">{stats.out}</p>
            </div>
            <div className="rounded-xl bg-white border border-cream-border px-2.5 py-1.5">
              <p className="text-[9px] font-bold text-[#6c8070] uppercase tracking-wide">Polivalentes</p>
              <p className="text-sm font-black text-[#8a6206] leading-tight mt-0.5">{stats.poly}</p>
            </div>
            <div className="rounded-xl bg-white border border-cream-border px-2.5 py-1.5">
              <p className="text-[9px] font-bold text-[#6c8070] uppercase tracking-wide">Carga alta</p>
              <p className={`text-sm font-black leading-tight mt-0.5 ${stats.fatigued > 0 ? "text-[#b4232a]" : "text-peel"}`}>
                {stats.fatigued}
              </p>
            </div>
          </div>
        </div>

        {/* Filtros de demarcación */}
        <div className="mx-auto max-w-5xl px-4 pb-2">
          <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {[
              { key: "ALL", label: "Todos" },
              ...POSITION_GROUPS,
              { key: "FATIGUE", label: `Carga alta (RPE ≥ ${FATIGUE_THRESHOLD})` },
            ].map((chip) => {
              const active = filter === chip.key;
              const fatigue = chip.key === "FATIGUE";
              return (
                <button
                  key={chip.key}
                  onClick={() => setFilter(chip.key)}
                  aria-pressed={active}
                  className={`shrink-0 min-h-[44px] px-4 py-2 rounded-full border text-sm font-bold transition ${
                    active
                      ? fatigue
                        ? "bg-rose-500/15 border-rose-500/50 text-[#b4232a]"
                        : "bg-brand-600/15 border-brand-600/50 text-brand-600"
                      : fatigue
                        ? "bg-white border-rose-500/30 text-[#b4232a]/80 hover:text-[#b4232a]"
                        : "bg-white border-cream-border text-[#5d7263] hover:text-[#2a4630]"
                  }`}
                >
                  {chip.label}
                  <span
                    className={`ml-1.5 text-xs font-black ${
                      active ? (fatigue ? "text-[#b4232a]/90" : "text-brand-600/90") : "text-[#8a9a8d]"
                    }`}
                  >
                    {counts[chip.key] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ================= SCROLL: convocatoria ================= */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-5xl px-4 py-3">
          <section aria-label="Listado de jugadores" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.length === 0 && (
              <p className="col-span-full rounded-3xl border border-dashed border-cream-border px-6 py-10 text-center text-[#6c8070]">
                No hay jugadores en esta demarcación.{" "}
                <span className="text-[#5d7263]">Importa la plantilla con el botón de arriba.</span>
              </p>
            )}
            {filtered.map((p) => {
              const statusMeta = PLAYER_STATUS_META[p.status] ?? PLAYER_STATUS_META.AVAILABLE;
              return (
                <button
                  key={p.id}
                  onClick={() => openEditor(p)}
                  className="w-full rounded-3xl border border-cream-border bg-white p-4 text-left transition hover:border-[#b9b49c] active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
                  aria-label={`Editar ficha de ${p.firstName} ${p.lastName}`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-cream-dark flex items-center justify-center text-lg font-black text-peel shrink-0">
                      {p.shirtNumber ?? "–"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-peel truncate">
                          {p.firstName} {p.lastName}
                        </p>
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusMeta.dot}`}
                          title={statusMeta.label}
                          aria-label={statusMeta.label}
                        />
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <Badge
                          variant="outline"
                          className="rounded-lg bg-brand-600/10 text-brand-600 border-brand-600/30 font-black"
                        >
                          {p.primaryPosition}
                        </Badge>
                        <span className="text-xs text-[#6c8070]">
                          {POSITION_LABEL[p.primaryPosition] ?? p.primaryPosition}
                        </span>
                        {p.status !== "AVAILABLE" && (
                          <Badge variant="outline" className={`rounded-lg ${statusMeta.chip}`}>
                            {statusMeta.label}
                          </Badge>
                        )}
                      </div>
                      {p.secondaryPositions.length > 0 && (
                        <p className="text-xs mt-1.5 flex items-center gap-1 flex-wrap">
                          <span className="text-[#6c8070] font-semibold">Polivalente:</span>
                          {p.secondaryPositions.map((s) => (
                            <span
                              key={s}
                              title={POSITION_LABEL[s] ?? s}
                              className="rounded-md bg-cream-dark px-1.5 py-0.5 font-bold text-[#7c5606]"
                            >
                              {s}
                            </span>
                          ))}
                        </p>
                      )}
                      {p.statusNote && (
                        <p className="text-xs italic text-[#8a6206]/90 mt-1 truncate">{p.statusNote}</p>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <RatingBar label="TÉC" value={p.technicalRating} />
                    <RatingBar label="TAC" value={p.tacticalRating} />
                    <RatingBar label="FÍS" value={p.physicalRating} />
                  </div>

                  {(p.fatigueRPE !== null || p.medicalNotes || p.academicStress || p.tacticalStrength) && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {p.fatigueRPE !== null && (
                        <span
                          className={`rounded-lg px-2 py-0.5 text-xs font-black ${rpeChipClass(p.fatigueRPE)}`}
                          title={`Carga física reciente: RPE ${p.fatigueRPE} de 10`}
                        >
                          RPE {p.fatigueRPE}/10
                        </span>
                      )}
                      {p.medicalNotes && (
                        <span
                          className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-2 py-0.5 text-xs font-bold text-rose-300 max-w-full truncate"
                          title={`Precaución médica: ${p.medicalNotes}`}
                        >
                          ⚕ Precaución médica
                        </span>
                      )}
                      {p.academicStress && (
                        <span
                          className="rounded-lg bg-sky-500/10 border border-sky-500/30 px-2 py-0.5 text-xs font-bold text-sky-300 max-w-full truncate"
                          title={`Horarios / estrés académico: ${p.academicStress}`}
                        >
                          🎓 Carga invisible
                        </span>
                      )}
                      {p.tacticalStrength && (
                        <span
                          className="rounded-lg bg-[#8a6206]/10 border border-[#8a6206]/30 px-2 py-0.5 text-xs font-bold text-[#8a6206] max-w-full truncate"
                          title={`Fortaleza principal: ${p.tacticalStrength}`}
                        >
                          ★ {p.tacticalStrength}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </section>
        </div>
      </div>

      {/* ---------- Ficha rápida del jugador (exacta al diseño del míster) ---------- */}
      <Sheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent
          side="bottom"
          className="bg-white border-cream-border rounded-t-3xl max-h-[92vh] overflow-y-auto px-5 pb-8 pt-4"
        >
          <SheetHeader className="text-left pb-1">
            <SheetTitle className="text-xl font-black text-peel">
              {editing?.firstName} {editing?.lastName}
            </SheetTitle>
            <SheetDescription className="text-[#5d7263] text-sm">
              {editing?.shirtNumber != null ? `Dorsal ${editing.shirtNumber} · ` : ""}
              {POSITION_LABEL[editing?.primaryPosition ?? ""] ?? editing?.primaryPosition ?? ""}
            </SheetDescription>
          </SheetHeader>

          <p className="text-xs font-bold text-[#6c8070] uppercase tracking-widest mt-4 mb-2">
            Estado de disponibilidad
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {STATUSES.map((s) => {
              const selected = draft?.status === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setDraft((d) => (d ? { ...d, status: s } : d))}
                  aria-pressed={selected}
                  className={`min-h-[48px] rounded-2xl border px-3 py-2.5 text-sm font-bold transition ${
                    selected
                      ? s === "AVAILABLE"
                        ? "border-emerald-500/50 bg-[#dfeee4] text-[#0c7a43]"
                        : "border-brand-600/50 bg-brand-600/10 text-brand-600"
                      : "border-cream-border bg-[#f4efe4] text-[#3d5844] hover:bg-cream-dark/70"
                  }`}
                >
                  {STATUS_BUTTON_LABEL[s]}
                </button>
              );
            })}
          </div>

          <p className="text-xs font-bold text-[#6c8070] uppercase tracking-widest mt-5 mb-2">
            Perfiles (1–5)
          </p>
          <div className="space-y-2.5">
            <Stepper
              label="Técnico"
              value={draft?.technicalRating ?? null}
              onChange={(v) => setDraft((d) => (d ? { ...d, technicalRating: v } : d))}
            />
            <Stepper
              label="Táctico"
              value={draft?.tacticalRating ?? null}
              onChange={(v) => setDraft((d) => (d ? { ...d, tacticalRating: v } : d))}
            />
            <Stepper
              label="Físico"
              value={draft?.physicalRating ?? null}
              onChange={(v) => setDraft((d) => (d ? { ...d, physicalRating: v } : d))}
            />
            <Stepper
              label="Psicologico"
              value={draft?.psychologicalRating ?? null}
              onChange={(v) => setDraft((d) => (d ? { ...d, psychologicalRating: v } : d))}
            />
          </div>

          <label
            htmlFor="player-comments"
            className="block text-xs font-bold text-[#6c8070] uppercase tracking-widest mt-5 mb-2"
          >
            Comentarios
          </label>
          <Textarea
            id="player-comments"
            className="min-h-[96px] rounded-2xl bg-[#f1f2f4] border-cream-border text-peel placeholder:text-[#8a9a8d]"
            placeholder=""
            maxLength={500}
            value={draft?.statusNote ?? ""}
            onChange={(e) => setDraft((d) => (d ? { ...d, statusNote: e.target.value } : d))}
          />

          {editing && (
            <button
              type="button"
              onClick={() => router.push(`/dashboard/players/${editing.id}`)}
              data-testid="open-evaluation"
              className="mt-5 w-full min-h-[48px] rounded-2xl border border-emerald-500/35 bg-[#e8f4ec] hover:bg-[#dceee2] text-[#0c7a43] font-bold text-sm transition flex items-center justify-center gap-2"
            >
              <ClipboardList className="w-4 h-4" aria-hidden />
              Evaluación completa · Ficha de Rendimiento →
            </button>
          )}

          <Button
            type="button"
            onClick={saveEditor}
            disabled={saving}
            className="mt-2.5 w-full min-h-[52px] rounded-2xl bg-[#007a43] hover:bg-[#006637] text-white font-black text-sm"
          >
            {saving ? (
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden />
            ) : (
              <>
                <UserCog className="w-4 h-4 mr-1.5" aria-hidden /> Guardar cambios
              </>
            )}
          </Button>

          {/* Baja de jugador (la resta): confirmación en 2 pasos. Baja lógica:
              sale de la plantilla sin borrar su historia. */}
          {editing && !confirmBaja && (
            <button
              type="button"
              data-testid="player-baja-start"
              onClick={() => setConfirmBaja(true)}
              className="mt-3 w-full min-h-[44px] rounded-2xl border border-rose-500/30 bg-rose-500/5 text-[#b4232a] font-bold text-sm transition hover:bg-rose-500/10"
            >
              − Dar de baja del equipo
            </button>
          )}
          {editing && confirmBaja && (
            <div
              data-testid="player-baja-confirm"
              className="mt-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3"
              role="alertdialog"
              aria-label="Confirmar baja del jugador"
            >
              <p className="text-sm font-bold text-[#b4232a]">
                ¿Dar de baja a {editing.firstName} {editing.lastName}? Sale de la
                plantilla de {teamName} y su historial se conserva.
              </p>
              <div className="flex gap-2 mt-2.5">
                <Button
                  type="button"
                  onClick={confirmDeactivate}
                  disabled={saving}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#b4232a] hover:bg-[#8f1c22] text-white font-black text-sm"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
                  ) : (
                    "Sí, dar de baja"
                  )}
                </Button>
                <Button
                  type="button"
                  onClick={() => setConfirmBaja(false)}
                  className="flex-1 min-h-[44px] rounded-xl bg-white border border-cream-border-strong text-[#3d5844] font-bold text-sm"
                >
                  Cancelar
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <NewTeamDialog open={newTeamOpen} onOpenChange={setNewTeamOpen} />
    </div>
  );
}
