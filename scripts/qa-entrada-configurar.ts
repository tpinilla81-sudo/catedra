// ============================================================================
// QA — CICLOS 15-17 · LA PANTALLA DE ENTRADA Y LA INTRODUCCIÓN DE DATOS
// ----------------------------------------------------------------------------
// El míster pidió (03-01-2027): «una vez entra con el login, aparece pantalla
// con el logo y nombre de la app, y debajo el nombre de usuario, club y equipo,
// y debajo un botón de entrada — así entra en el índice a la izquierda y siempre
// empieza con la planificación» y «al comienzo del proyecto una pantalla de
// introducción de datos — los necesarios para el arranque, los demás se
// completan después en su sección».
//
// Verifica:
//   1. LA LÓGICA PURA DEL ARRANQUE, evaluada DE VERDAD (cuerpos extraídos del
//      actions REAL): temporada por defecto (regla de julio), fechas por
//      defecto (hoy → 30 de junio del año de cierre) y slug del club.
//   2. LA ENTRADA — testids, ENTRAR a la Planificación, «Empezar el proyecto».
//   3. LA ACCIÓN — guards, validaciones honestas, transacción, fallo suave
//      P2002, slug único, reentrada por signout y salto a /dashboard/calendario.
//   4. LA PANTALLA DE DATOS — formulario completo, club fijo si existe, error
//      visible. Los letreros de ayuda («lo demás se completa después», «el
//      índice espera…») se RETIRARON en el Ciclo 21 a petición del míster:
//      la QA fija ahora su AUSENCIA para que no vuelvan.
//   5. REGRESIÓN — la portada-logo fuera del calendario, sticky intacta y el
//      HoyView sigue vivo en /dashboard/calendario y /dashboard/today.
// ============================================================================
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

let okCount = 0;
let failCount = 0;
function ok(msg: string) {
  okCount++;
  console.log(`  ✓ ${msg}`);
}
function bad(msg: string) {
  failCount++;
  console.log(`  ✗ FALLO: ${msg}`);
}
function check(name: string, cond: boolean) {
  if (cond) ok(name);
  else bad(name);
}

/** El cuerpo REAL de una función del fuente (entre sus llaves). */
function cuerpo(src: string, firma: string): string {
  const i = src.indexOf(firma);
  const ini = src.indexOf("{", i);
  let depth = 0;
  let end = -1;
  for (let j = ini; j < src.length; j++) {
    if (src[j] === "{") depth++;
    if (src[j] === "}") {
      depth--;
      if (depth === 0) {
        end = j;
        break;
      }
    }
  }
  return src.slice(ini + 1, end);
}

const accionesSrc = readFileSync(path.join(ROOT, "src/app/dashboard/configurar/actions.ts"), "utf8");
const entradaSrc = readFileSync(path.join(ROOT, "src/components/hoy/entrada-view.tsx"), "utf8");
const pageSrc = readFileSync(path.join(ROOT, "src/app/page.tsx"), "utf8");
const configurarSrc = readFileSync(path.join(ROOT, "src/app/dashboard/configurar/page.tsx"), "utf8");
const hoySrc = readFileSync(path.join(ROOT, "src/components/hoy/hoy-view.tsx"), "utf8");
const calendarioSrc = readFileSync(path.join(ROOT, "src/app/dashboard/calendario/page.tsx"), "utf8");

// ── 1 · LÓGICA PURA DEL ARRANQUE, evaluada de verdad ────────────────────────
console.log("1 · La lógica pura del arranque (cuerpos reales del actions)");
const temporadaFn = new Function("hoy", cuerpo(accionesSrc, "export async function temporadaPorDefecto"));
check("julio 2026 arranca «2026/27»", temporadaFn(new Date("2026-07-15")) === "2026/27");
check("febrero 2027 sigue en «2026/27»", temporadaFn(new Date("2027-02-01")) === "2026/27");
check("enero 2025 sigue en «2024/25»", temporadaFn(new Date("2025-01-01")) === "2024/25");

const AsyncFunction = (async () => {}).constructor as new (
  ...args: string[]
) => (...args: unknown[]) => Promise<unknown>;
const fechasFn = new AsyncFunction("temporadaInput", "hoy", cuerpo(accionesSrc, "export async function fechasPorDefecto"));
const fechas = (await fechasFn("2026/27", "2026-07-15")) as [string, string];
check("la temporada 2026/27 cierra el 30 de junio de 2027", fechas[1] === "2027-06-30");
check("el inicio por defecto es el día que llega", fechas[0] === "2026-07-15");

const slugFn = new Function("nombre", cuerpo(accionesSrc, "export async function slugDeClub"));
check("«CF Método» → «cf-metodo»", slugFn("CF Método") === "cf-metodo");
check("sin acentos: «Atlético Écija» → «atletico-ecija»", slugFn("Atlético Écija") === "atletico-ecija");
check("limpia puntos: «C.D. Atlético» → «c-d-atletico»", slugFn("C.D. Atlético") === "c-d-atletico");
check("vacío → «club» (nunca slug vacío)", slugFn("   ") === "club");

// ── 2 · LA ENTRADA ──────────────────────────────────────────────────────────
console.log("2 · La pantalla de entrada (entrada-view.tsx)");
check("tarjeta del logo (entrada-logo)", entradaSrc.includes('data-testid="entrada-logo"'));
check("logo /logo.svg en grande", entradaSrc.includes('src="/logo.svg"'));
check("wordmark CÁTEDRA + by Método + la copy del login", entradaSrc.includes("CÁTEDRA") && entradaSrc.includes("by Método") && entradaSrc.includes("El ecosistema del cuerpo técnico"));
check("tarjeta del proyecto (entrada-datos)", entradaSrc.includes('data-testid="entrada-datos"'));
check("las tres filas: Míster · Club · Equipo", ["Míster", "Club", "Equipo"].every((t) => entradaSrc.includes(`etiqueta="${t}"`)));
check("el equipo pendiente se pinta distinto (honesto, sin maquillar)", entradaSrc.includes("pendiente"));
check("botón ENTRAR → /dashboard/calendario (la Planificación)", entradaSrc.includes('href="/dashboard/calendario"') && entradaSrc.includes('data-testid="btn-entrar"'));
check("«Empezar el proyecto» → /dashboard/configurar", entradaSrc.includes('href="/dashboard/configurar"') && entradaSrc.includes('data-testid="btn-empezar"'));
check("sin el letrero «El índice espera a la izquierda» (Ciclo 21: fuera los letreros)", !entradaSrc.includes("El índice espera a la izquierda"));
check("server component: sin useState/use client", !entradaSrc.includes("use client") && !entradaSrc.includes("useState"));

// ── 3 · LA RAIZ ENRUTA LA ENTRADA ───────────────────────────────────────────
console.log("3 · La raíz / enruta la entrada (page.tsx)");
check("sin sesión → LoginView", pageSrc.includes("return <LoginView />"));
check("PLATFORM_ADMIN → Cátedra global", pageSrc.includes('redirect("/dashboard/catedra")'));
check("sin club → EntradaView en modo empezar", pageSrc.includes("clubName={null}"));
check("datos frescos de BD (lastTeamId del registro, no del JWT)", pageSrc.includes("lastTeamId: true"));
check("equipo activo: lastTeamId → primero del club (convención de requireTenantContext)", pageSrc.includes("orderBy: { createdAt: \"asc\" }"));
check("dynamic force (nada de prerender con sesión)", pageSrc.includes('export const dynamic = "force-dynamic"'));

// ── 4 · LA ACCIÓN DEL ARRANQUE ──────────────────────────────────────────────
console.log("4 · La acción configurarProyecto (actions.ts)");
check("«use server» en la primera línea", accionesSrc.trimStart().startsWith('"use server"'));
check("guard: sin sesión → /", accionesSrc.includes("if (!sessionUser?.id) redirect"));
check("guard: PLATFORM_ADMIN → Cátedra", accionesSrc.includes('if (sessionUser.role === "PLATFORM_ADMIN") redirect("/dashboard/catedra")'));
check("guard: con equipo ya → / (aquí solo se arranca lo que falta)", accionesSrc.includes("if (ya) redirect(\"/\")"));
check("míster ≥2 · equipo ≥2 · club ≥2 solo si falta", accionesSrc.includes("El nombre del míster necesita al menos 2 caracteres.") && accionesSrc.includes("El nombre del equipo necesita al menos 2 caracteres.") && accionesSrc.includes("El nombre del club necesita al menos 2 caracteres."));
check("fechas: válidas y fin después del inicio", accionesSrc.includes("El final de la temporada tiene que ser después del inicio."));
check("todo en UNA transacción", accionesSrc.includes("db.$transaction"));
check("temporada única por club+nombre: si existe se USA", accionesSrc.includes("clubId_name"));
check("fallo suave P2002 con mensaje del equipo", accionesSrc.includes("P2002") && accionesSrc.includes("Ya existe un equipo llamado"));
check("slug libre: base-2, base-3…", accionesSrc.includes("slugLibre"));
check("el equipo queda activo (lastTeamId)", accionesSrc.includes("lastTeamId: team.id"));
check("sin club previo → reentrada honesta por signout (el JWT trae el clubId)", accionesSrc.includes("/api/auth/signout?callbackUrl="));
check("con club en sesión → directo a la Planificación", accionesSrc.includes('redirect("/dashboard/calendario")'));

// ── 5 · LA PANTALLA DE DATOS ────────────────────────────────────────────────
console.log("5 · La pantalla de introducción de datos (configurar/page.tsx)");
check("raíz (configurar-root)", configurarSrc.includes('data-testid="configurar-root"'));
check("título «La introducción de datos»", configurarSrc.includes("La introducción de datos"));
check("campos: míster · club (si falta) · temporada · inicio · fin · equipo · categoría", ["mister", "club", "temporada", "inicio", "fin", "equipo", "categoria"].every((n) => configurarSrc.includes(`name="${n}"`)));
check("las fechas son input type=date", (configurarSrc.match(/type="date"/g) || []).length === 2);
check("el club existente se enseña fijo (sin input)", configurarSrc.includes("El club ya existe") || (configurarSrc.includes("{club ?") && configurarSrc.includes("club.name}")));
check("error visible arriba (configurar-error)", configurarSrc.includes('data-testid="configurar-error"'));
check("botón «Empezar el proyecto» (btn-configurar-guardar)", configurarSrc.includes('data-testid="btn-configurar-guardar"'));
check("guard de página: con equipo ya → /", configurarSrc.includes('if (team) redirect("/")'));
check("sin la nota «se completa después» (Ciclo 21: fuera los letreros)", !configurarSrc.includes("se completa después") && !configurarSrc.includes('configurar-despues'));
check("dynamic force (nada de prerender con sesión)", configurarSrc.includes('export const dynamic = "force-dynamic"'));

// ── 6 · REGRESIÓN ───────────────────────────────────────────────────────────
console.log("6 · Regresión: el calendario abre trabajando");
check("la portada-logo ya NO vive en hoy-view", !hoySrc.includes("portada-logo"));
check("la zona fija sticky sigue en hoy-view", hoySrc.includes("sticky top-0 z-10"));
check("el HoyView sigue vivo en /dashboard/calendario", calendarioSrc.includes("<HoyView"));
check("la entrada no toca el AppShell ni el login", !entradaSrc.includes("AppShell") && !entradaSrc.includes("LoginView"));

console.log(`\nQA entrada+configurar: ${okCount} ✓ · ${failCount} ✗`);
process.exit(failCount > 0 ? 1 : 0);
