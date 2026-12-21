"use client";

// ============================================================================
// LIVE SYNC — el navegador vuelve a pedir la vista cuando los datos cambian
// en el servidor, SIN recargar la página (sin F5).
// ----------------------------------------------------------------------------
// «tengo mi cliente viendo lo que hago y no ve mis cambios a no ser que
// actualice» — míster 22-12-2026. Antes las vistas (RSC) solo se repintaban
// cuando el PROPIO usuario guardaba algo; un espectador con la misma sección
// abierta veía datos congelados. Ahora este componente (montado UNA vez en
// src/app/dashboard/layout.tsx, cubre todas las secciones del dashboard):
//   · sondea /api/sync/version cada 3 s (petición mínima, sin datos);
//   · si el pulso cambió respecto al anterior → router.refresh(): los server
//     components de la ruta actual se recargan y React conserva el estado del
//     cliente (árbol desplegado, scroll, hojas/fichas abiertas que derivan del
//     dato fresco por id, formularios sin guardar intactos);
//   · al volver al foco o a primer plano sondea al instante (sin esperar el
//     siguiente tick) — ideal en la demo con dos pantallas;
//   · con la pestaña en segundo plano no sondea (ahorra invocaciones) y la
//     primera comprobación tras montar solo fija la línea base (no refresca).
// Nunca lanza error visible: si el pulso falla (red, cold start) simplemente
// reintenta en el siguiente tick.
// ============================================================================
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export function LiveSync({ intervalMs = 3000 }: { intervalMs?: number }) {
  const router = useRouter();
  const versionRef = useRef<string | null>(null);
  const inflightRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      if (cancelled || inflightRef.current) return;
      if (document.visibilityState !== "visible") return;
      inflightRef.current = true;
      try {
        const res = await fetch("/api/sync/version", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { version?: string };
        const v = typeof data.version === "string" && data.version ? data.version : "";
        if (versionRef.current === null) {
          // Primera lectura: línea base, no refresca (acaba de montar).
          versionRef.current = v;
        } else if (v !== versionRef.current) {
          versionRef.current = v;
          router.refresh();
        }
      } catch {
        // Red o cold start: el siguiente tick reintenta en silencio.
      } finally {
        inflightRef.current = false;
      }
    };

    void check();
    const id = setInterval(() => {
      void check();
    }, intervalMs);
    const onFocusOrVisible = () => {
      void check();
    };
    document.addEventListener("visibilitychange", onFocusOrVisible);
    window.addEventListener("focus", onFocusOrVisible);

    return () => {
      cancelled = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.removeEventListener("focus", onFocusOrVisible);
    };
  }, [router, intervalMs]);

  return null;
}
