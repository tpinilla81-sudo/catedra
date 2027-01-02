"use client";

// Login — LA PUERTA DEL VESTUARIO. El míster pidió (03-01-2027): «quiero un
// diseño más profesional y elegante sin perder la esencia de la app (3D, etc.)».
// La esencia de la casa es el sistema FICHAS 3D de globals.css (brillo radial de
// la pizarra, bisel de luz, hundido al pinchar) y la paleta limón — corteza
// #123a20, pulpa #a8d878, crema #f5f2e4 — así que la puerta se viste del MISMO
// verde vestuario que el índice lateral: túnel con luz de pulpa, el limón
// encendido, cristal hundido y el botón de pulpa con su ficha de siempre.
// CICLO 20 — LOS CAMPOS, A PRUEBA DE TODO — el míster avisó (03-01-2027):
// «no deja escribir en el login». Los campos CONTROLADOS congelan la tecla si la
// página no termina de hidratarse (caché de un despliegue anterior, red lenta:
// el HTML se ve pero el JS no llega — exactamente ese síntoma). Ahora son
// CAMPOS NATIVOS (defaultValue): la tecla entra SIEMPRE, hydrate o no, y el
// valor se lee al firmar por ref. El diseño y la lógica quedan intactos.
import { useRef, useTransition } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LockKeyhole, Mail, UserRound } from "lucide-react";

export function LoginView() {
  const router = useRouter();
  // Campos nativos (Ciclo 20): el DOM es el dueño del valor — cero estado de
  // React que pueda congelar la tecla — y al firmar se lee lo que hay escrito.
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  const handleLogin = () => {
    const email = emailRef.current?.value ?? "";
    const password = passwordRef.current?.value ?? "";
    startTransition(async () => {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (res?.error) {
        toast.error("Credenciales incorrectas", {
          description: "Comprueba email y contraseña del cuerpo técnico.",
        });
        return;
      }
      toast.success("Bienvenido al vestuario");
      // La raíz es la puerta del vestuario (el login, siempre primero): tras
      // firmar se navega a /?entrada=1 — la llave que asoma la pantalla de
      // entrada (logo + proyecto + ENTRAR) y de ahí a la Planificación.
      router.push("/?entrada=1");
      router.refresh();
    });
  };

  return (
    <main className="relative min-h-screen bg-peel text-cream">
      {/* ===== LA ESCENA: túnel del vestuario — luz de pulpa, campo y viñeta ===== */}
      <div aria-hidden className="pointer-events-none fixed inset-0">
        {/* luz de pulpa en el horizonte, tras el escudo */}
        <div className="absolute -top-44 left-1/2 h-[460px] w-[760px] max-w-[160vw] -translate-x-1/2 rounded-full bg-[#a8d878]/[0.16] blur-[130px]" />
        {/* respiro verde acción, abajo, a un lado */}
        <div className="absolute -bottom-44 -left-32 h-[440px] w-[440px] rounded-full bg-[#1f7a3d]/[0.28] blur-[120px]" />
        {/* el campo: línea de medio campo y círculo central, tinta de pulpa */}
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid slice"
        >
          <line x1="0" y1="50" x2="100" y2="50" stroke="#a8d878" strokeOpacity="0.08" strokeWidth="0.15" />
          <circle cx="50" cy="50" r="13" fill="none" stroke="#a8d878" strokeOpacity="0.08" strokeWidth="0.15" />
          <circle cx="50" cy="50" r="0.8" fill="#a8d878" fillOpacity="0.1" />
          <line x1="50" y1="0" x2="50" y2="100" stroke="#a8d878" strokeOpacity="0.04" strokeWidth="0.15" />
        </svg>
        {/* viñeta para sentar la escena */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_42%,rgba(8,24,14,0.6)_100%)]" />
      </div>

      <div className="relative mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-12">
        <div className="space-y-7">
          {/* ===== EL ESCUDO: el limón encendido sobre el verde ===== */}
          <div className="text-center space-y-3">
            <img
              src="/logo.svg"
              alt="Logotipo de CATEDRA by Método"
              className="mx-auto w-24 h-24 drop-shadow-[0_18px_32px_rgba(168,216,120,0.28)]"
            />
            <h1 className="text-5xl font-black tracking-tight text-cream leading-none">
              CÁTEDRA
            </h1>
            <p className="text-xs font-bold uppercase tracking-[0.35em] text-[#a8d878]">
              by Método
            </p>
            <p className="text-sm text-[#c9d6c4]">El ecosistema del cuerpo técnico</p>
          </div>

          {/* ===== LA CERRADURA: cristal hundido en el verde ===== */}
          <form
            className="space-y-5 rounded-[28px] border border-white/15 bg-white/[0.06] p-6 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_30px_60px_-28px_rgba(0,0,0,0.65)]"
            onSubmit={(e) => {
              e.preventDefault();
              handleLogin();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="email" className="text-[#c9d6c4] flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#a8d878]" aria-hidden />
                Email del cuerpo técnico
              </Label>
              <Input
                ref={emailRef}
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                defaultValue="mister@cfmetodo.es"
                className="h-14 text-lg rounded-2xl bg-cream border-transparent shadow-[inset_0_2px_5px_rgba(18,58,32,0.12)] focus-visible:border-transparent"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-[#c9d6c4] flex items-center gap-2">
                <LockKeyhole className="w-4 h-4 text-[#a8d878]" aria-hidden />
                Contraseña
              </Label>
              <Input
                ref={passwordRef}
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                defaultValue="metodo2025"
                className="h-14 text-lg rounded-2xl bg-cream border-transparent shadow-[inset_0_2px_5px_rgba(18,58,32,0.12)] focus-visible:border-transparent"
                required
              />
            </div>

            <Button
              type="submit"
              disabled={pending}
              className="w-full h-16 text-xl font-black rounded-2xl bg-lime-brand text-[#123a20] hover:bg-[#bde38d] hover:-translate-y-0.5 min-h-[44px]"
            >
              <UserRound className="w-6 h-6 mr-2" aria-hidden />
              {pending ? "Entrando…" : "Entrar al vestuario"}
            </Button>
          </form>

          {/* ===== LAS LLAVES DE DEMO, discretas ===== */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-[13px] text-[#c9d6c4] backdrop-blur-sm">
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[#a8d878]">
              Acceso demo (Fase 1)
            </p>
            <div className="mt-2 space-y-1.5">
              <p className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#a8d878] shrink-0" aria-hidden />
                Míster · mister@cfmetodo.es · metodo2025
              </p>
              <p className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#a8d878]/50 shrink-0" aria-hidden />
                Analista · analista@cfmetodo.es · metodo2025
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
