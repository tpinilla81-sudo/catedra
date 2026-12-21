"use client";

// ============================================================================
// PILAR 2 — NUEVO EQUIPO (diálogo)
// ----------------------------------------------------------------------------
// El club puede tener hasta MAX_TEAMS equipos (petición del míster: «unos son
// un equipo y el otro otro… posibilidad de meter más equipos hasta 4 máximo»).
// Al crearlo salta directo a él (createTeam fija lastTeamId): la plantilla,
// Today y los Partidos le siguen sin tocar nada más.
// ============================================================================

import { useState, useTransition } from "react";
import { Loader2, ShieldPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createTeam } from "@/app/dashboard/players/actions";
import { useToast } from "@/hooks/use-toast";

export function NewTeamDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const { toast } = useToast();

  function reset() {
    setName("");
    setCategory("");
    setError(null);
  }

  function submit() {
    if (pending) return;
    setError(null);
    startTransition(async () => {
      const res = await createTeam({ name, category });
      if (res.ok) {
        toast({
          title: "Equipo creado",
          description: `${name.trim()} ya está activo en la Plantilla.`,
          duration: 2200,
        });
        reset();
        onOpenChange(false);
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setError(null);
      }}
    >
      <DialogContent className="bg-white border-cream-border rounded-3xl max-w-md max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-peel text-lg font-black">Nuevo equipo</DialogTitle>
          <DialogDescription className="text-[#5d7263] text-sm">
            Cada equipo tiene su propia plantilla: la gestionas desde la misma
            Plantilla cambiando de equipo arriba.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label htmlFor="nt-name" className="text-xs font-bold text-[#6c8070] uppercase tracking-widest">
              Nombre del equipo *
            </Label>
            <Input
              id="nt-name"
              className="mt-1 min-h-[48px] rounded-2xl bg-cream-dark/70 border-cream-border-strong text-peel placeholder:text-[#8a9a8d]"
              placeholder="Ej.: Juvenil A · Cadete B · Femenino"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="nt-category" className="text-xs font-bold text-[#6c8070] uppercase tracking-widest">
              Categoría (opcional)
            </Label>
            <Input
              id="nt-category"
              className="mt-1 min-h-[48px] rounded-2xl bg-cream-dark/70 border-cream-border-strong text-peel placeholder:text-[#8a9a8d]"
              placeholder="Ej.: Liga juvenil · Temporada 26/27"
              maxLength={60}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm font-semibold text-[#b4232a]">
              {error}
            </p>
          )}

          <Button
            onClick={submit}
            disabled={pending || name.trim().length < 2}
            className="w-full min-h-[52px] rounded-2xl bg-brand-600 hover:bg-brand-400 text-cream font-black text-base"
          >
            {pending ? (
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden />
            ) : (
              <>
                <ShieldPlus className="w-5 h-5 mr-1.5" aria-hidden /> Crear equipo
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
