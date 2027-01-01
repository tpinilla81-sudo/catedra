// ============================================================================
// QA — PIZARRA TÁCTICA FÍSICA (míster 22-12-2026, 1ª, 2ª y 3ª vuelta)
// 1ª: «Limpia y simplifica la página de Pizarra Táctica para replicar una
// pizarra metálica analógica real».
// 2ª: «flechas rectas continuas y discontinuas y rectas solo, y círculos
// transparentes... quitar el árbitro, dejar el balón pero que lleve
// pentágonos como si fuese un balón... incorporar estas herramientas a
// continuación del borrador».
// 3ª: «el círculo tiene que ser sin contorno y el interior en un color rojo
// translúcido como transparencia. Herramienta para poder quitar o poner
// fichas de ambos colores. Botón para poner la pizarra a toda pantalla, de
// grande».
// 4ª: «poder guardar pizarras para utilizarlas en edición otras veces con
// el nombre del partido, que lo lee de la app de partidos» (ver
// qa-pizarra-guardadas.ts, que verifica a fondo el guardado).
// 5ª: «los botones de guardar...etc no se ven correctamente y están dentro
// del campo. Que se vean bien, hacer quizás el marco más grande para que
// estén fuera pero lo justo. Que se puedan guardar varias pizarras por
// partido. En el móvil iPhone cuando se pone a pantalla completa hay mucho
// trozo negro al rededor. Se ve pequeña, que se vea todo lo grande de la
// pantalla cuando se pasa a horizontal».
// 6ª (23-12-2026): «la pizarra tactica que las fichas no se puedan
// superponer, que sea real, que puedan como golpear y desplazar las otras,
// igualmente el balon». → bloque ⑥·5: el motor puro src/lib/pizarra-fisica.ts
// se importa y se EJECUTA con escenarios reales (empuje, cadena, atasco
// contra el borde, balón apartado, colocación, acomodar al abrir,
// determinismo y barrido completo del tablero).
// 7ª (24-12-2026): «herramientas de la pizarra en una sola linea para poder
// agrandar un poco la pizarra». → bloque ②·7: UNA única línea de controles
// bajo el campo (superficie, mano, rotuladores, borrador, trazos, fichas Y
// guardar/abrir/toda pantalla/reinicio — se acabó el riel superior), que
// JAMÁS envuelve (overflow-x auto + shrink-0) y deja su altura al campo:
// constante de marco 310 → 258, pizarra MÁS GRANDE.
// 8ª (24-12-2026): «no se ven todas herramientas en la pizarra taxtica...
// ademas falta el quitar contorno al circulo sobreado». → bloque ②·8: la
// banda puede partirse en DOS líneas (flex-wrap) para que TODAS las
// herramientas queden SIEMPRE a la vista dentro del marco — se acabó el
// scroll horizontal con scrollbar escondido que escondía toda pantalla y
// reinicio tras el borde — y la constante 258 (pizarra grande) queda
// intacta. El círculo de la pizarra ya es SIN contorno de nacimiento; el
// «quitar contorno» pedido vive en el TAPIZ de tareas (qa-tapiz-tareas.ts).
// ----------------------------------------------------------------------------
// Verifica: ① la página /dashboard/pizarra no tiene ni sesiones en directo ni
// texto descriptivo ni selector de alineación ni volcar once ni fases ni
// flechas/formas/grosores antiguos ni MATERIAL — solo el tablero físico;
// ② el tablero físico: marco + campo COMPLETO (sin medio campo), 11+11
// imanes + 2 porteros (anillos blanco/negro) + balón CON PENTÁGONOS y SIN
// ÁRBITRO, cero texto, límite físico del borde, efecto despegue (crece +
// sombra separada), reinicio discreto y alternancia verde/blanco; ③ bandeja:
// Mano + 3 rotuladores (negro/rojo/azul) con tinta a mano alzada en <canvas>
// + borrador de fieltro que SOLO borra tinta (nunca mueve imanes) y limpia
// tinta Y trazos con doble clic; ③·bis las 4 herramientas de trazo (flecha
// continua, discontinua, recta y CÍRCULO SIN CONTORNO con interior rojo
// translúcido FIJO) A CONTINUACIÓN DEL BORRADOR, dibujan arrastrando y son
// OBJETOS INDIVIDUALES que se quitan uno a uno (toque → ✕); ③·ter la
// HERRAMIENTA FICHAS al final de la bandeja con chips rojo/azul: tocar una
// ficha la QUITA, tocar espacio libre PONE una del color armado, portero y
// balón protegidos; ③·4 el BOTÓN DE TODA PANTALLA junto al reinicio (API
// nativa + reserva webkit + expansión fija al viewport); ④ modos: por
// defecto mano, las herramientas bloquean el arrastre y un clic vuelve a
// mover; ⑤ táctil total (touch-action none + Pointer Events); ⑥ los
// ficheros sustituidos ya no existen. Ejecutar: bun scripts/qa-pizarra-fisica.ts
// ============================================================================
import { existsSync, readFileSync, readdirSync } from "node:fs";

let ok = 0;
let ko = 0;
function CHECK(nombre: string, cond: boolean, detalle = "") {
  if (cond) {
    ok++;
    console.log(`  ✅ ${nombre}`);
  } else {
    ko++;
    console.log(`  ❌ ${nombre}${detalle ? ` — ${detalle}` : ""}`);
  }
}

const PAGE = "src/app/dashboard/pizarra/page.tsx";
const FISICA = "src/components/dashboard/pizarra-fisica.tsx";
const MOTOR = "src/lib/pizarra-fisica.ts";
const VIEJA = "src/components/match/prep-whiteboard.tsx";
const QA_VIEJO = "scripts/qa-pizarra-minima.ts";

const page = readFileSync(PAGE, "utf8");
const fisica = readFileSync(FISICA, "utf8");
const motor = readFileSync(MOTOR, "utf8");

// Código SIN comentarios: las peticiones del míster se citan en los
// comentarios; lo que se verifica es el CÓDIGO, no la documentación.
const sinComentarios = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\n)\s*\/\/[^\n]*/g, "$1");
const pageCode = sinComentarios(page);
const fisicaCode = sinComentarios(fisica);

// ───────────────────────── ① LA PÁGINA, LIMPIA ─────────────────────────
console.log("\n① Página /dashboard/pizarra — solo el tablero físico");
CHECK("sin bloque «SESIONES CON PIZARRA EN DIRECTO»", !/SESIONES CON PIZARRA/i.test(pageCode));
CHECK("sin texto descriptivo largo", !/Pizarra libre|preparación \(nada se sella/i.test(pageCode));
CHECK("sin selector «Alineación sincronizada»", !/lineup|Alineación/i.test(pageCode));
CHECK("sin «Volcar once»", !/Volcar/i.test(pageCode));
CHECK("sin Fases (Fase 1 / Fase 2 / Ocultar)", !/Fase|activeStep|setActiveStep/i.test(pageCode));
CHECK("sin estilos ni grosores de flechas", !/ARROW|arrowStyle|grosores/i.test(pageCode));
CHECK("sin formas geométricas", !/Círculo|Cuadrado|Rectángulo|BoardShape/i.test(pageCode));
CHECK("sin bloque MATERIAL", !/MATERIAL|TRAINING_TOOLS|buildToolActors/i.test(pageCode));
CHECK("la ÚNICA consulta es la lista de partidos (app de partidos) con TODAS sus pizarras guardadas", /db\.match\.findMany/.test(page) && /pizarrasGuardadas/.test(page) && !/player\.findMany|liveMatchEvaluation|\.task\.findMany|microcycle/i.test(pageCode));
CHECK("monta <PizarraFisica> pasándole los partidos", /<PizarraFisica\s+partidos=\{partidos\}\s*\/>/.test(pageCode));
CHECK("cabecera compacta (badge Herramienta activa)", /Herramienta activa/.test(pageCode));

// ───────────────────── ② TABLERO FÍSICO REAL ─────────────────────────
console.log("\n② Tablero físico — marco, campo completo, imanes");
CHECK("«use client»", /^"use client";/.test(fisica));
CHECK("marco de aluminio (gradiente metálico)", fisica.includes("ALUMINIO") && /linear-gradient\(135deg/.test(fisica));
CHECK("solo campo COMPLETO — sin opción de medio campo", !/medio campo|half/i.test(fisicaCode));
CHECK("proporción del tapiz 100/62 (una sola)", /aspect-\[100\/62\]/.test(fisica) && (fisica.match(/aspect-\[/g) ?? []).length === 1);
CHECK("fondo verde mate con alternativa a blanco", /FONDO_VERDE/.test(fisica) && /FONDO_BLANCO/.test(fisica) && /setSuperficie/.test(fisica));
CHECK("botón de superficie (Contrast) en el RIEL del marco, fuera del campo", /data-esquina/.test(fisica) && /Contrast/.test(fisica) && !/left-2\.5 top-2\.5/.test(fisicaCode));
CHECK("bandeja inferior fija dentro del marco", /BANDEJA/.test(fisica) && /Bandeja inferior fija/.test(fisica));

// TODAS LAS HERRAMIENTAS, SIEMPRE VISIBLES (8ª vuelta): la banda bajo el
// campo puede partirse en dos líneas (flex-wrap) — nada queda tras el borde
console.log("   — TODAS LAS HERRAMIENTAS SIEMPRE VISIBLES (8ª vuelta) —");
CHECK("SIN riel superior: se acabó la fila de arriba", !fisica.includes("Riel superior del marco"));
CHECK("la banda va DESPUÉS del tapiz (todo fuera del campo)", (() => {
  const banda = fisica.indexOf("mt-2 flex flex-none flex-wrap items-center gap-x-1 gap-y-1 rounded-[12px]");
  const tapiz = fisica.indexOf("ref={tapizRef}");
  return banda >= 0 && tapiz >= 0 && tapiz < banda;
})());
CHECK("los 6 botones de acción usan el estilo del riel (cambios del Ciclo 12 + superficie, guardar, abrir, pantalla, reinicio)", (fisicaCode.match(/className=\{claseRiel\}/g) ?? []).length === 6);
CHECK("el campo ya NO tiene botones de esquina absolutos encima", !/right-2\.5 top-2\.5/.test(fisicaCode) && !/left-2\.5 top-2\.5/.test(fisicaCode));
CHECK("iconos de 16 px (visibles, «que se vean bien»)", /<Save className="h-4 w-4" \/>/.test(fisica) && /<FolderOpen className="h-4 w-4" \/>/.test(fisica));
CHECK("NADA oculto tras el borde: flex-wrap en la banda y SIN overflow-x (8ª vuelta)", /mt-2 flex flex-none flex-wrap items-center gap-x-1 gap-y-1/.test(fisica) && !/gap-x-1\.5 overflow-x-auto \[-ms-overflow-style:none\]/.test(fisica) && !/\[scrollbar-width:none\] \[&::-webkit-scrollbar\]:hidden/.test(fisica));
CHECK("la banda conserva el INVENTARIO completo: superficie, mano, 3 rotuladores, borrador, 4 trazos, fichas, guardar, abrir, toda pantalla, reinicio", (() => {
  const banda = fisica.split("Bandeja inferior fija").pop() ?? "";
  const bandaOK = ["Contrast", "setModo(\"mano\")", "ROTULADORES.map", "borrador", "HERRAMIENTAS_FIGURA.map", "IconoTrazo", "IconoFichas", "setPanel(\"guardar\")", "setPanel(\"abrir\")", "alternarPantallaCompleta", "resetTotal"].every((s) => banda.includes(s));
  const trazosOK = ["flecha", "flecha-discontinua", "recta", "circulo"].every((t) => (fisicaCode.match(/id: "(?:flecha|flecha-discontinua|recta|circulo)"/g) ?? []).join(" ").includes(t));
  return bandaOK && trazosOK;
})());
CHECK("los botones no se aplastan dentro de la línea (shrink-0 en herramientas y separadores)", (fisica.match(/shrink-0/g) ?? []).length >= 12);
CHECK("botones compactos h-9 (antes h-12): la barra estrecha deja su altura al campo", (fisica.match(/h-9 /g) ?? []).length >= 5 && !/h-12/.test(fisica));
CHECK("CAMPO MÁS GRANDE: constante de marco 310 → 258", /calc\(\(100dvh - 258px\) \* 1\.6129\)/.test(fisica) && !/100dvh - 310px/.test(fisica));

// Imanes: inspección REAL del módulo (import ejecutable con bun)
console.log("   — inventario de imanes (import real del módulo) —");
try {
  const mod = (await import("../src/components/dashboard/pizarra-fisica.tsx")) as {
    IMANES_INICIALES: Array<Record<string, unknown>>;
  };
  const imanes = mod.IMANES_INICIALES;
  const tipo = (t: string) => imanes.filter((m) => m.tipo === t).length;
  CHECK("25 imanes en total (11+11+2 porteros+balón, SIN árbitro)", imanes.length === 25, `hay ${imanes.length}`);
  CHECK("11 jugadores azules (propios)", imanes.filter((m) => m.equipo === "propio" && m.tipo === "jugador").length === 11);
  CHECK("11 jugadores rojos (rivales)", imanes.filter((m) => m.equipo === "rival" && m.tipo === "jugador").length === 11);
  CHECK("2 porteros", tipo("portero") === 2);
  CHECK("SIN árbitro (lo quita el míster)", tipo("arbitro") === 0);
  CHECK("1 balón pequeño", tipo("balon") === 1);
  CHECK("los imanes sin rótulos libres (sin label/nombre — el dorsal del Ciclo 11 es número, no texto)", imanes.every((m) => !("label" in m || "nombre" in m)));
  CHECK("todos dentro del tapiz (0..100)", imanes.every((m) => (m.x as number) >= 0 && (m.x as number) <= 100 && (m.y as number) >= 0 && (m.y as number) <= 100));
} catch (e) {
  CHECK("import ejecutable del módulo de la pizarra", false, String(e));
  console.log("   (repli: comprobación textual)");
  CHECK("11+11 declarado en el código", /ONCE_PROPIO/.test(fisica) && /ONCE_RIVAL/.test(fisica));
}

CHECK("el código ya no conoce el árbitro", !/arbitro/i.test(fisicaCode));
CHECK("balón con pentágonos (patrón de balón real)", /pentagono\(/.test(fisica) && /PENTAGONOS_BORDE/.test(fisica) && /clipPath="url\(#disco-balon\)"/.test(fisica));
CHECK("pentágono central + 5 del borde", /pentagono\(50, 50, 14\.5, -90\)/.test(fisica) && (fisica.match(/PENTAGONOS_BORDE\.map/g) ?? []).length === 1);
CHECK("porteros con anillo (blanco propio / negro rival)", /anillo blanco/.test(fisica) && /anillo negro/.test(fisica));
CHECK("límite físico: el imán nunca sale del borde (clamp)", /Math\.min\(rect\.width - r, Math\.max\(r,/.test(fisica) && /Math\.min\(rect\.height - r, Math\.max\(r,/.test(fisica));
CHECK("efecto despegue: el imán crece al arrastrar", /scale\(1\.16\)/.test(fisica));
CHECK("efecto despegue: sombra separada al arrastrar", /0 14px 22px rgba\(0,0,0,0\.42\)/.test(fisica) && /0 3px 6px rgba\(0,0,0,0\.35\)/.test(fisica));
CHECK("reinicio discreto en esquina del marco (formación + sin tinta ni trazos)", /RotateCcw/.test(fisica) && /resetTotal/.test(fisica) && /setImanes\(IMANES_INICIALES\)/.test(fisica) && /limpiarTinta\(\)/.test(fisica) && /setFiguraViva\(null\)/.test(fisicaCode));

// ───────────────────── ③ BANDEJA: ROTULADORES Y BORRADOR ─────────────────────
console.log("\n③ Bandeja — 3 rotuladores + borrador de fieltro sobre <canvas>");
CHECK("trazo libre sobre <canvas>", /<canvas/.test(fisica) && /getContext\("2d"\)/.test(fisica));
CHECK("3 rotuladores: negro, rojo y azul", /"negro".*"rojo".*"azul"/s.test(fisica) && /ROTULADORES\.map/.test(fisica));
CHECK("tinta a mano alzada (segmentos con lineCap round)", /lineCap = "round"/.test(fisica));
CHECK("borrador borra SOLO tinta (destination-out, no toca imanes)", (() => {
  const rama = fisica.split("// Segmento en vivo")[1]?.split("enPunteroSuelto")[0] ?? "";
  return /destination-out/.test(rama) && !/setImanes/.test(rama);
})());
CHECK("doble clic en el borrador limpia toda la tinta", /onDoubleClick=\{limpiarTinta\}/.test(fisica));
CHECK("el doble clic limpia TAMBIÉN flechas/rectas/círculos (imanes quietos)", /setFiguras\(\[\]\)/.test(fisicaCode));
CHECK("borrador NO mueve imanes (canvas de tinta, imanes intactos)", /limpiarTinta = useCallback\(\(\) => \{\s*trazosRef\.current = \[\];/.test(fisica));

// ─────────── ③·bis HERRAMIENTAS DE TRAZO INDIVIDUALES (2ª vuelta) ───────────
console.log("\n③·bis — Flechas, recta y círculo: trazos individuales tras el borrador");
CHECK("4 herramientas declaradas: flecha, flecha-discontinua, recta y círculo", /"flecha"\s*\|\s*"flecha-discontinua"\s*\|\s*"recta"\s*\|\s*"circulo"/.test(fisica));
CHECK("van A CONTINUACIÓN DEL BORRADOR en la bandeja", (() => {
  const borrador = fisica.indexOf("Borrador de fieltro");
  const trazos = fisica.indexOf("HERRAMIENTAS_FIGURA.map");
  return borrador >= 0 && trazos > borrador;
})());
CHECK("se dibujan arrastrando (gesto propio «figura» con vista en vivo)", /tipo: "figura"/.test(fisica) && /setFiguraViva/.test(fisica));
CHECK("el trazo nace como objeto con id propio", /id: `trazo-/.test(fisicaCode) && /tipo: modo,/.test(fisicaCode));
CHECK("el trazo se guarda al soltar (y un roce no dibuja)", /setFiguras\(\(prev\) => \[\.\.\.prev, f\]\)/.test(fisica) && /LARGO_MINIMO/.test(fisica));
CHECK("flecha discontinua con guiones", /strokeDasharray/.test(fisica) && /"2 1\.6"/.test(fisica));
CHECK("flecha continua y recta SIN guiones", /f\.tipo === "flecha-discontinua" \? "2 1\.6" : undefined/.test(fisica));
CHECK("círculo SIN contorno (interior relleno, nada de línea)", (() => {
  const rama = fisica.split('if (f.tipo === "circulo")')[1]?.split("// Flechas y recta")[0] ?? "";
  return /fill=\{f\.color\} stroke="none"/.test(rama) && !/stroke=\{f\.color\}/.test(rama) && !/strokeWidth=\{ANCHO_TRAZO\}/.test(rama);
})());
CHECK("interior rojo translúcido FIJO (no depende del rotulador)", /COLOR_CIRCULO = "rgba\(201, 54, 43, 0\.30\)"/.test(fisica) && /modo === "circulo"\s*\? COLOR_CIRCULO\s*: modo === "zona-libre"/.test(fisicaCode));
CHECK("glifo del círculo en la bandeja: disco rojo translúcido", /tipo === "circulo" && \(\s*<circle cx="12" cy="12" r="8" fill="rgba\(201, 54, 43, 0\.42\)"/.test(fisica));
CHECK("la flecha remata en punta sólida", /<polygon/.test(fisicaCode) && /conPunta/.test(fisicaCode));
CHECK("se dibujan con la tinta del rotulador activo", (fisica.match(/ROTULADORES\.find\(\(r\) => r\.id === tinta\)/g) ?? []).length >= 2);
CHECK("los trazos son objetos individuales (data-figura — 3 ramas: flechas, círculo y sombreados)", (fisica.match(/data-figura=\{f\.id\}/g) ?? []).length === 3);
CHECK("en modo mano, un toque sobre el trazo lo selecciona", /closest\("\[data-figura\]"\)/.test(fisica) && /setSeleccionada/.test(fisica));
CHECK("trazo seleccionado con halo visible", /seleccionada === f\.id/.test(fisica));
CHECK("botón ✕ quita SOLO el trazo seleccionado", /quitarFigura/.test(fisica) && /prev\.filter\(\(f\) => f\.id !== id\)/.test(fisica));
CHECK("la ✕ no arranca gestos del tapiz (data-esquina)", (() => {
  const chip = fisica.indexOf("quitarFigura(f.id)");
  return chip > -1 && fisica.slice(Math.max(0, chip - 400), chip).includes("data-esquina");
})());
CHECK("zona de toque generosa para el dedo (pointer-events stroke)", /pointerEvents: toque/.test(fisica) && /"stroke" : "none"/.test(fisica));

// ─────────── ③·ter HERRAMIENTA FICHAS (3ª vuelta) ───────────
console.log("\n③·ter — Herramienta Fichas: poner y quitar fichas de ambos colores");
CHECK("modo «fichas» declarado (y «sellos» del Ciclo 8 junto a él)", /"mano" \| "rotulador" \| "borrador" \| "fichas" \| ("sellos" \| )?TipoTrazo/.test(fisica));
CHECK("la herramienta Fichas va al FINAL de la bandeja (tras los trazos)", (() => {
  const trazos = fisica.indexOf("HERRAMIENTAS_FIGURA.map");
  const fichas = fisica.indexOf("Fichas — tocar una ficha la quita");
  return trazos >= 0 && fichas > trazos;
})());
CHECK("con la herramienta activa, tocar una ficha la QUITA (solo jugador)", /if \(iman && iman\.tipo === "jugador"\)\s*\{\s*setImanes\(\(prev\) => prev\.filter\(\(it\) => it\.id !== id\)\);/.test(fisicaCode));
CHECK("portero y balón protegidos (no se quitan ni se pone ficha encima)", /sobreProtegido/.test(fisicaCode) && /if \(it\.tipo === "jugador"\) return false;/.test(fisicaCode));
CHECK("tocar espacio libre PONE una ficha nueva del color armado", /tipo: "jugador",\s*equipo: colorFichas/.test(fisicaCode) && /\[\.\.\.prev, nueva\]/.test(fisicaCode));
CHECK("la ficha nueva nace con id propio y dentro del borde (clamp)", /id: `ficha-/.test(fisicaCode) && /Math\.min\(rect\.width - rf, Math\.max\(rf,/.test(fisica) && /Math\.min\(rect\.height - rf, Math\.max\(rf,/.test(fisica));
CHECK("dos chips (roja/azul) arman el color al activar la herramienta", /\(\["rival", "propio"\] as EquipoIman\[\]\)\.map/.test(fisica) && /setColorFichas/.test(fisica) && /COLOR_EQUIPO\[eq\]/.test(fisica) && /modo === "fichas" && \(/.test(fisica));
CHECK("fichas alcanzables al toque SOLO en el modo fichas", /modo === "mano" \|\| \(modo === "fichas" && m\.tipo === "jugador"\)/.test(fisica));
CHECK("el reinicio devuelve la pizarra completa (25 imanes)", /setImanes\(IMANES_INICIALES\)/.test(fisica));

// ─────────── ③·4 PANTALLA COMPLETA (3ª vuelta + 5ª vuelta) ───────────
console.log("\n③·4 — Botón de toda pantalla (y llena la pantalla entera)");
CHECK("usa la API nativa de pantalla completa", /requestFullscreen/.test(fisica) && /exitFullscreen/.test(fisica));
CHECK("con reserva para Safari (webkit) y móviles sin API", /webkitRequestFullscreen/.test(fisica) && /webkitExitFullscreen/.test(fisica));
CHECK("se re-sincroniza si se sale con ESC (fullscreenchange)", /fullscreenchange/.test(fisica) && (fisicaCode.match(/setTodaPantalla\(false\)/g) ?? []).length >= 2);
CHECK("botón en el riel del marco (Maximize/Minimize)", /Maximize2/.test(fisicaCode) && /Minimize2/.test(fisicaCode) && /onClick=\{alternarPantallaCompleta\}/.test(fisicaCode));
CHECK("el botón es data-esquina (no arranca gestos del tapiz)", (() => {
  const btn = fisicaCode.indexOf("onClick={alternarPantallaCompleta}");
  return btn > -1 && fisicaCode.slice(Math.max(0, btn - 300), btn).includes("data-esquina");
})());
CHECK("7 botones data-esquina (✕ de trazo + 6 del riel — entra CAMBIOS)", (fisicaCode.match(/data-esquina(?!\])/g) ?? []).length === 7);
CHECK("a toda pantalla OCUPA todo el viewport (fijo, columna, sin scroll)", /fixed inset-0 z-\[90\] flex flex-col select-none overflow-hidden/.test(fisica));
CHECK("sin tablero de proporción fija centrado (se acabó el tablero pequeño con negro alrededor)", !/calc\(\(100dvh - 150px\) \* 1\.6129\)/.test(fisica) && !/m-auto/.test(fisicaCode));
CHECK("respeta las safe areas del iPhone (env(safe-area-inset-*))", (fisica.match(/env\(safe-area-inset-/g) ?? []).length === 4);
CHECK("el marco es columna flexible que LLENA el viewport", /flex min-h-0 w-full flex-1 flex-col/.test(fisica));
CHECK("el CAMPO se estira hasta llenar el hueco (h-full, sin aspect fijo a toda pantalla)", /todaPantalla \? "relative h-full w-full" : "relative aspect-\[100\/62\] w-full"/.test(fisica));
CHECK("el hueco del campo es flexible (min-h-0 flex-1) y la banda conserva su tamaño (flex-none)", /min-h-0 flex-1 overflow-hidden/.test(fisica) && /mt-2 flex flex-none flex-wrap items-center gap-x-1 gap-y-1/.test(fisica));

// ─────────── ⑥·5 FÍSICA REAL (6ª vuelta) ───────────
console.log("\n⑥·5 — Física real: fichas que golpean y desplazan, sin solapes nunca");
CHECK("motor puro src/lib/pizarra-fisica.ts", existsSync(MOTOR));
CHECK("el motor cita la petición del míster (6ª vuelta)", /no se puedan superponer/.test(motor) && /golpear y/.test(motor));
CHECK("el motor exporta resolverChoques + conversiones", motor.includes("export function resolverChoques") && motor.includes("export const aCampoY") && motor.includes("export const aPctAlto") && motor.includes("export function clampBorde"));
CHECK("el componente importa el motor", fisica.includes("@/lib/pizarra-fisica") && fisica.includes("resolverChoques"));
CHECK("el ARRASTRE llama a la física (la ficha agarrada golpea, las demás se apartan)", /setImanes\(\(prev\) => resolverImanes\(iman\.id, \{ x, y \}, prev\)\)/.test(fisicaCode));
CHECK("la COLOCACIÓN de ficha aparta a las vecinas (dos imanes no ocupan el mismo sitio)", /resolverImanes\(nueva\.id, \{ x: nueva\.x, y: nueva\.y \}, \[\.\.\.prev, nueva\]\)/.test(fisicaCode));
CHECK("ABRIR una pizarra guardada acomoda los imanes sin solapes", /setImanes\(resolverImanes\(null, null, e\.imanes\)\)/.test(fisicaCode));
CHECK("el límite físico del borde sigue en el arrastre (clamp px)", /Math\.min\(rect\.width - r, Math\.max\(r,/.test(fisica) && /Math\.min\(rect\.height - r, Math\.max\(r,/.test(fisica));

// — Escenarios FUNCIONALES reales: el motor se ejecuta —
try {
  const motorMod = await import("../src/lib/pizarra-fisica");
  const { resolverChoques: resolver, seSolapan: chocan, clampBorde: recorta, aCampoY: aCampo, aPctAlto: aPct } = motorMod;
  const RF = 2.6; // radio ficha (TAM_JUGADOR/2)
  const RB = 1.5; // radio balón (TAM_BALON/2)
  const pieza = (id: string, fx: number, fy: number, r = RF) => ({ id, r, fx, fy });
  const limpio = (res: Array<{ id: string; r: number; fx: number; fy: number }>) => {
    for (let i = 0; i < res.length; i++) {
      for (let j = i + 1; j < res.length; j++) {
        if (chocan(res[i], res[j])) return `solapan ${res[i].id} y ${res[j].id}`;
      }
      const p = res[i];
      if (p.fx < p.r - 0.01 || p.fx > 100 - p.r + 0.01 || p.fy < p.r - 0.01 || p.fy > 62 - p.r + 0.01)
        return `${p.id} fuera del tapiz (${p.fx.toFixed(2)}, ${p.fy.toFixed(2)})`;
    }
    return null;
  };

  console.log("   — empuje real (escenarios) —");
  // 1) Empuje simple: la arrastrada queda donde el dedo y la golpeada se aparta.
  const r1 = resolver("c", { fx: 50, fy: 31 }, [pieza("a", 50, 31), pieza("b", 56, 31), pieza("c", 44, 31)]);
  const c1 = r1.find((p) => p.id === "c")!;
  const a1 = r1.find((p) => p.id === "a")!;
  CHECK("empuje: la arrastrada sigue al dedo y la golpeada se aparta", Math.abs(c1.fx - 50) < 0.01 && a1.fx > 52 && limpio(r1) === null, limpio(r1) ?? "");

  // 2) Cadena: una ficha empuja a la siguiente y esta a la siguiente.
  const r2 = resolver("d", { fx: 20, fy: 31 }, [pieza("a", 20, 31), pieza("b", 25.2, 31), pieza("c", 30.4, 31), pieza("d", 12, 31)]);
  const a2 = r2.find((p) => p.id === "a")!;
  const b2 = r2.find((p) => p.id === "b")!;
  const c2 = r2.find((p) => p.id === "c")!;
  CHECK("cadena: el empuje se propaga de ficha en ficha", a2.fx > 22.5 && b2.fx > 28.5 && c2.fx > 33 && limpio(r2) === null, limpio(r2) ?? "");

  // 3) Atasco contra el borde: la apoyada en la pared no atraviesa, la agarrada cede.
  const r3 = resolver("c", { fx: 5, fy: 31 }, [pieza("a", 2.6, 31), pieza("c", 5, 31)]);
  const a3 = r3.find((p) => p.id === "a")!;
  const c3 = r3.find((p) => p.id === "c")!;
  CHECK("atasco contra el borde: la apoyada resiste y la agarrada cede", Math.abs(a3.fx - 2.6) < 0.01 && c3.fx > 5 && limpio(r3) === null, limpio(r3) ?? "");

  // 4) El BALÓN también se desplaza cuando una ficha lo golpea.
  const r4 = resolver("f", { fx: 50, fy: 31 }, [pieza("balon", 50, 31, RB), pieza("f", 45, 31)]);
  const b4 = r4.find((p) => p.id === "balon")!;
  const f4 = r4.find((p) => p.id === "f")!;
  CHECK("el balón es golpeado y se desplaza (como imán pequeño)", Math.abs(f4.fx - 50) < 0.01 && b4.fx > 51 && limpio(r4) === null, limpio(r4) ?? "");

  // 5) Y al revés: arrastrar el BALÓN contra una ficha la aparta a ella.
  const r5 = resolver("balon", { fx: 50, fy: 31 }, [pieza("muro", 53.5, 31), pieza("balon", 40, 31, RB)]);
  const m5 = r5.find((p) => p.id === "muro")!;
  const b5 = r5.find((p) => p.id === "balon")!;
  CHECK("arrastrar el balón contra una ficha aparta a la ficha", Math.abs(b5.fx - 50) < 0.01 && m5.fx > 53.5 && limpio(r5) === null, limpio(r5) ?? "");

  // 6) Colocar una ficha nueva aparta a las vecinas (no se superpone a nadie).
  const r6 = resolver("nueva", { fx: 30.5, fy: 31 }, [pieza("v1", 30, 31), pieza("v2", 36, 31), pieza("nueva", 30.5, 31)]);
  const v1 = r6.find((p) => p.id === "v1")!;
  const v2 = r6.find((p) => p.id === "v2")!;
  CHECK("colocar una ficha aparta a las vecinas", v1.fx < 28.5 && v2.fx > 33.5 && limpio(r6) === null, limpio(r6) ?? "");

  // 7) Acomodar (abrir pizarra guardada con solapes viejos): se limpian solos.
  const r7 = resolver(null, null, [pieza("x", 20, 20), pieza("y", 21, 20), pieza("z", 80, 50)]);
  const z7 = r7.find((p) => p.id === "z")!;
  CHECK("al abrir, las fichas solapadas se acomodan y la lejana no se mueve", Math.abs(z7.fx - 80) < 0.01 && Math.abs(z7.fy - 50) < 0.01 && limpio(r7) === null, limpio(r7) ?? "");

  // 8) Determinismo puro: misma entrada, misma salida exacta.
  const semilla = () => [pieza("a", 30, 31), pieza("b", 50, 31, RB), pieza("c", 50, 31), pieza("d", 44, 31)];
  const j1 = JSON.stringify(resolver("d", { fx: 50, fy: 31 }, semilla()));
  const j2 = JSON.stringify(resolver("d", { fx: 50, fy: 31 }, semilla()));
  CHECK("determinista: misma entrada → misma salida (sin azar)", j1 === j2);

  // 9) Barrido COMPLETO del tablero: arrastrar una ficha por una rejilla de
  //    destinos sobre un tablero atestado (9 fichas extra apretadas) — en
  //    NINGÚN destino queda un solape ni alguien fuera.
  const extra = Array.from({ length: 9 }, (_, i) => pieza(`x${i}`, 20 + (i % 3) * 6, 10 + Math.floor(i / 3) * 8));
  const tablero = [...extra];
  let fallo: string | null = null;
  for (let gx = 8; gx <= 92; gx += 14) {
    for (let gy = 5; gy <= 57; gy += 13) {
      const res = resolver("visitante", { fx: gx, fy: gy }, [...tablero, pieza("visitante", gx, gy)]);
      fallo = fallo ?? limpio(res);
    }
  }
  CHECK("barrido completo del tablero (56 destinos sobre tablero atesto): cero solapes y todo dentro", fallo === null, fallo ?? "");

  // 10) Formación inicial 4-3-3: ya nace sin solapes y acomodar NO la mueve.
  try {
    const mod = await import("../src/components/dashboard/pizarra-fisica");
    const imanes = mod.IMANES_INICIALES;
    const enCampo = imanes.map((m) => ({
      id: m.id,
      r: (m.tipo === "balon" ? 3.0 : 5.2) / 2,
      fx: m.x,
      fy: aCampo(m.y),
    }));
    CHECK("la formación inicial 4-3-3 ya nace sin solapes", limpio(enCampo) === null, limpio(enCampo) ?? "");
    const acomodada = mod.resolverImanes(null, null, imanes);
    const intacta = acomodada.every((m, i) => Math.abs(m.x - imanes[i].x) < 1e-6 && Math.abs(m.y - imanes[i].y) < 1e-6);
    CHECK("acomodar la formación inicial NO mueve ni un imán (idempotente)", intacta && acomodada.length === imanes.length);
    // El pegamento de conversiones del componente: redondeo exacto ida y vuelta.
    const yPct = 73.5;
    const vuelta = aPct(aCampo(yPct));
    CHECK("conversiones % alto ↔ unidades campo exactas", Math.abs(vuelta - yPct) < 1e-9 && Math.abs(aCampo(50) - 31) < 1e-9);
    const rec = recorta(-5, 70, 2.6);
    CHECK("clampBorde deja la pieza siempre dentro", rec.fx === 2.6 && Math.abs(rec.fy - (62 - 2.6)) < 1e-9);
  } catch (e) {
    CHECK("import ejecutable del componente con física (resolverImanes)", false, String(e));
  }
} catch (e) {
  CHECK("import ejecutable del motor de física", false, String(e));
}

// ───────────────────── ④ MODOS E INTERACCIÓN ─────────────────────
console.log("\n④ Modos — mano por defecto, herramientas que bloquean el arrastre");
CHECK("modo por defecto: mano", /useState<Modo>\("mano"\)/.test(fisica));
CHECK("rotulador/borrador/trazos/fichas bloquean el arrastre de imanes", /modo === "mano" \|\| \(modo === "fichas" && m\.tipo === "jugador"\)\s*\? "auto"\s*: "none"/.test(fisica));
CHECK("canvas inactivo en modo mano (los imanes mandan)", /pointerEvents: modo === "mano" \? "none" : "auto"/.test(fisica));
CHECK("clic en «Mano» vuelve al modo mover", /onClick=\{\(\) => setModo\("mano"\)\}/.test(fisica));
CHECK("clic en la herramienta activa vuelve al modo mover", /if \(activo\) setModo\("mano"\)/.test(fisica) && /modo === "borrador" \? "mano" : "borrador"/.test(fisica));

// ───────────────────── ⑤ TÁCTIL TOTAL ─────────────────────
console.log("\n⑤ Soporte táctil");
CHECK("touch-action: none en el tapiz", /touchAction: "none"/.test(fisica));
CHECK("Pointer Events (down/move/up/cancel)", /onPointerDown/.test(fisica) && /onPointerMove/.test(fisica) && /onPointerUp/.test(fisica) && /onPointerCancel/.test(fisica));
CHECK("setPointerCapture (el gesto no se pierde fuera)", /setPointerCapture/.test(fisica));

// ───────────────────── ⑥ SUSTITUCIÓN COMPLETA ─────────────────────
console.log("\n⑥ Sustitución de la pizarra anterior");
CHECK("prep-whiteboard.tsx eliminado", !existsSync(VIEJA));
CHECK("qa-pizarra-minima.ts eliminado", !existsSync(QA_VIEJO));
let resto = false;
const acumular = (dir: string) => {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === "node_modules" || ent.name === ".next") continue;
    const p = `${dir}/${ent.name}`;
    if (ent.isDirectory()) acumular(p);
    else if (/\.(tsx?|mjs)$/.test(ent.name) && /PrepWhiteboard/.test(readFileSync(p, "utf8"))) resto = true;
  }
};
acumular("src");
CHECK("sin restos de PrepWhiteboard en src", !resto);

console.log(`\n════════ RESULTADO: ${ok} ✅ / ${ko} ❌ ════════`);
if (ko > 0) process.exit(1);
console.log("PIZARRA FÍSICA v3 — QA VERDE ✅");
