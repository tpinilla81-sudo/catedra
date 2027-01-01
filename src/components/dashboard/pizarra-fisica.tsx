"use client";

// ============================================================================
// PIZARRA TÁCTICA FÍSICA — réplica de pizarra metálica analógica real
// ----------------------------------------------------------------------------
// Petición del míster 22-12-2026 (1ª vuelta): «Limpia y simplifica la página
// de Pizarra Táctica para replicar una pizarra metálica analógica real».
// Petición del míster 22-12-2026 (2ª vuelta): «flechas rectas continuas y
// discontinuas y rectas solo, y círculos transparentes... quitar el árbitro,
// dejar el balón pero que lleve pentágonos como si fuese un balón...
// incorporar estas herramientas a continuación del borrador».
// Petición del míster 22-12-2026 (3ª vuelta): «el círculo tiene que ser sin
// contorno y el interior en un color rojo traslúcido como transparencia.
// Herramienta para poder quitar o poner fichas de ambos colores. Botón para
// poner la pizarra a toda pantalla, de grande».
//
// QUEDA una pizarra física completa:
//   · Marco de aluminio fino + campo COMPLETO (sin opción de medio campo),
//     fondo verde mate con un botón discreto para alternar a blanco.
//   · Imanes lisos, CERO texto: 11 rojos, 11 azules, 2 porteros (anillo
//     blanco el propio, negro el rival) y 1 balón pequeño — SIN ÁRBITRO
//     (lo quita el míster). Al arrastrar, el imán se despega: crece y
//     proyecta una sombra separada. Límite físico: nunca sale del borde.
//   · EL BALÓN lleva pentágonos, como un balón de verdad: blanco con
//     pentágonos negros recortados al disco (pentágono central + 5 en el
//     borde, el patrón clásico).
//   · Bandeja inferior fija: Mano + 3 rotuladores de borrado en seco (negro,
//     rojo y azul — tinta a mano alzada sobre <canvas>) + borrador de
//     fieltro (borra SOLO tinta al pasar, nunca mueve imanes; DOBLE CLIC
//     limpia TODO lo dibujado — tinta y trazos — dejando los imanes
//     quietos) y, A CONTINUACIÓN DEL BORRADOR, las 4 herramientas de trazo:
//     flecha recta continua, flecha recta discontinua, recta (sin punta) y
//     círculo de zona — 3ª vuelta: SIN contorno, interior rojo translúcido.
//   · HERRAMIENTA FICHAS (3ª vuelta), al final de la bandeja con dos chips
//     rojo/azul que arman el color: con ella, tocar una ficha roja o azul
//     la QUITA y tocar espacio libre PONE una ficha nueva del color armado;
//     portero y balón están protegidos (el reinicio devuelve los 25).
//   · PANTALLA COMPLETA (3ª vuelta): botón discreto junto al reinicio que
//     expande la pizarra a todo el viewport —y pide la pantalla completa
//     nativa cuando el navegador la ofrece— para verla GRANDE.
//   · LOS TRAZOS SON OBJETOS INDIVIDUALES: se dibujan arrastrando
//     (presión → arrastre → soltar), llevan la tinta del rotulador activo
//     — salvo el círculo, siempre rojo translúcido — y se quitan UNO A UNO
//     — en modo Mano, un toque sobre el trazo lo selecciona (halo) y un
//     botón ✕ junto a él lo elimina a él solo, sin tocar imanes ni el
//     resto de trazos.
//   · Modos: por defecto «Mano» (arrastrar imanes); al elegir rotulador,
//     borrador, trazo o fichas se BLOQUEA el arrastre de imanes para
//     trabajar encima sin errores; un clic en «Mano» o en la herramienta
//     activa vuelve al modo mover.
//   · Soporte táctil total: touch-action none + Pointer Events.
//   · GUARDAR Y ABRIR PIZARRAS (4ª vuelta): «poder guardar pizarras para
//     utilizarlas en edición otras veces con el nombre del partido, que lo
//     lee de la app de partidos». Dos iconos discretos del marco abren
//     sendas tarjetas: GUARDAR elige el partido y la pizarra se archiva con
//     SU nombre; ABRIR lista las pizarras guardadas para recuperarlas
//     EDITABLES — fichas, tinta, flechas y círculos exactamente como
//     quedaron — o tirarlas a la basura (también con confirmación).
//     Cada acción se confirma con un aviso discreto que no roba toques.
//   · LOS BOTONES VIVEN FUERA DEL CAMPO (5ª vuelta): «los botones de guardar
//     etc. no se ven bien y están dentro del campo — que se vean bien, hacer
//     el marco más grande para que estén fuera pero lo justo». El marco de
//     aluminio estrena un RIEL SUPERIOR (como la bandeja de lápices de una
//     pizarra real): superficie a la izquierda; guardar, abrir, toda pantalla
//     y reinicio a la derecha — el campo queda LIMPIO, sin nada encima.
//   · VARIAS PIZARRAS POR PARTIDO (5ª vuelta): «que se puedan guardar varias
//     pizarras por partido». En la tarjeta de guardar, cada partido muestra
//     sus pizarras ya guardadas como CHIPS (tocar uno dos veces REEMPLAZA
//     esa pizarra) y el chip principal GUARDA UNA NUEVA — el servidor numera
//     («vs Levante UD · 2», «· 3»…). La tarjeta de abrir lista TODAS, lo más
//     reciente primero.
//   · TODA PANTALLA QUE LLENA LA PANTALLA (5ª vuelta): «en el móvil iPhone
//     hay mucho trozo negro alrededor, se ve pequeña — que se vea todo lo
//     grande de la pantalla cuando se pasa a horizontal». Fuera el tablero
//     de proporción fija centrado: ahora el tablero OCUPA TODO el viewport
//     (safe areas del iPhone incluidas) y el CAMPO se estira hasta llenarlo;
//     en horizontal el campo llena la pantalla de lado a lado.
//   · FÍSICA REAL, IMANES QUE NO SE SUPERPONEN (6ª vuelta): «la pizarra
//     táctica: que las fichas no se puedan superponer, que sea real, que
//     puedan como golpear y desplazar las otras, igualmente el balón».
//     Como en la pizarra metálica de verdad, cada imán es un cuerpo rígido:
//     al arrastrar una ficha, la que recibe el golpe SE DESPLAZA fuera del
//     camino (y encadena el empuje a la siguiente); el BALÓN también se
//     aparta cuando lo golpean; si la cadena choca contra el borde, la
//     ficha agarrada cede lo mínimo; colocar una ficha nueva aparta a las
//     vecinas; y al ABRIR una pizarra guardada los imanes se acomodan sin
//     solapes. El motor es puro y determinista: src/lib/pizarra-fisica.ts
//     (resolverChoques), verificado con escenarios reales en
//     scripts/qa-pizarra-fisica.ts.
//   · TODAS LAS HERRAMIENTAS EN UNA SOLA LÍNEA (7ª vuelta, 24-12-2026):
//     «herramientas de la pizarra en una sola linea para poder agrandar un
//     poco la pizarra». Se acabó el riel superior y la bandeja que envolvía
//     en varias filas: superficie, mano, rotuladores, borrador, trazos,
//     fichas Y las acciones (guardar, abrir, toda pantalla, reinicio) viven
//     ahora en UNA única fila compacta bajo el campo — que en pantalla
//     estrecha se desliza de lado y JAMÁS envuelve. Cada píxel que sobra de
//     barra se lo gana el campo: la pizarra sale MÁS GRANDE.
//   · TODAS LAS HERRAMIENTAS, SIEMPRE VISIBLES (8ª vuelta, 24-12-2026):
//     «no se ven todas herramientas en la pizarra táctica». La fila de la
//     7ª vuelta se deslizaba de lado (overflow-x auto, scrollbar escondido)
//     y las herramientas de la derecha — toda pantalla y reinicio —
//     quedaban FUERA del borde, invisibles. Ahora la fila puede partirse
//     en dos (flex-wrap): en escritorio sigue cabiendo en UNA línea (gap
//     apretado) y cuando no cabe los últimos controles bajan a una segunda
//     línea DENTRO del marco, a la vista — sin scroll horizontal, sin
//     herramientas escondidas. La pizarra conserva su tamaño (la constante
//     de la 7ª vuelta queda intacta).
// ============================================================================

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Contrast,
  FolderOpen,
  Hand,
  Hash,
  Maximize2,
  Minimize2,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Save,
  Stamp,
  Trash2,
  X,
} from "lucide-react";
import {
  abrirPizarra,
  guardarPizarra,
  quitarPizarra,
  type EstadoPizarra,
} from "@/app/dashboard/pizarra/actions";
import { aCampoY, aPctAlto, resolverChoques } from "@/lib/pizarra-fisica";

// ---------- tipos ----------
// El Ciclo 11 (P3, 07:41) añade los dos SOMBREADOS de zona del vídeo:
// «sombreados para las zonas (zona libre / zona ocupada)».
type TipoTrazo =
  | "flecha"
  | "flecha-discontinua"
  | "recta"
  | "circulo"
  | "zona-libre"
  | "zona-ocupada";
type Modo = "mano" | "rotulador" | "borrador" | "fichas" | "sellos" | TipoTrazo;
type Superficie = "verde" | "blanca";
type EquipoIman = "propio" | "rival";
type Iman = {
  id: string;
  tipo: "jugador" | "portero" | "balon";
  equipo: EquipoIman | null;
  x: number; // % del ancho del tapiz (0..100)
  y: number; // % del alto del tapiz (0..100)
  dorsal?: number; // dorsal del vídeo (P2, 07:12) — el mismo número en los cambios
};
type Trazo = {
  color: string;
  ancho: number;
  puntos: Array<[number, number]>; // normalizado 0..1 sobre el tapiz
  borrar?: boolean;
};
// Un trazo con regla (flecha/recta/círculo): un OBJETO individual, con vida
// propia para poder seleccionarlo y quitarlo sin tocar nada más.
type Figura = {
  id: string;
  tipo: TipoTrazo;
  color: string; // tinta del rotulador activo (rojo translúcido en el círculo)
  x1: number; y1: number; // normalizado 0..1 (inicio / centro)
  x2: number; y2: number; // normalizado 0..1 (fin / punto del radio)
};

// ─── LOS SELLOS (T del vídeo 30-12-2026, 07:41 y 08:10): «ir poniendo el
// crono también para poder sincronizarlo y luego poder poner el número de
// pizarra» y «dónde se colocan los jugadores en bloque bajo, en bloque medio
// o en bloque alto… para que se pueda cambiar la disposición». Sellos de
// texto estampados sobre el tapiz: tres BLOQUES, el NÚMERO de pizarra
// (P1…P99 con su −/+) y, desde el Ciclo 11 (P4, 07:41), el CRONO (el minuto
// en marcha, estampado como 43’ para sincronizar con el vídeo). Tocar un
// sello lo quita; tocar espacio libre estampa.
type ClaseSello =
  | "bloque-bajo"
  | "bloque-medio"
  | "bloque-alto"
  | "numero"
  | "crono"
  | "cambio"
  | "cobertura-2x1"
  | "cobertura-tercer-hombre"
  | "fallo-marcaje";
type Sello = {
  id: string;
  clase: ClaseSello;
  texto: string;
  x: number; y: number; // % del tapiz (0..100)
};

// ─── LOS CAMBIOS CON SU COMENTARIO (P7 del vídeo, 10:05-11:03): «clicar el
// cambio (el 8 por el 15) y escribir «minuto 73: cambio al jugador 8 por el
// 15; pasa a ocupar la posición de central y el 16 pasará al medio centro»
// — es importante porque los cambios son frecuentes». Cada cambio vive en la
// lista del tablero y su chip 8↔15 se estampa sobre el tapiz.
type CambioPizarra = {
  id: string;
  sale: number; // dorsal que sale (1-99)
  entra: number; // dorsal que entra (1-99)
  minuto?: number;
  comentario?: string;
};

const BLOQUES: Array<{
  clase: "bloque-bajo" | "bloque-medio" | "bloque-alto";
  nombre: string;
}> = [
  { clase: "bloque-bajo", nombre: "BLOQUE BAJO" },
  { clase: "bloque-medio", nombre: "BLOQUE MEDIO" },
  { clase: "bloque-alto", nombre: "BLOQUE ALTO" },
];

// Los tres bloques se distinguen con las tintas de SIEMPRE (rojo/ámbar/azul)
// — nada de un lenguaje de color nuevo.
const ESTILO_BLOQUE: Record<"bloque-bajo" | "bloque-medio" | "bloque-alto", string> = {
  "bloque-bajo": "text-[#cf3f36] border-[#cf3f36]/45",
  "bloque-medio": "text-[#8a6206] border-[#8a6206]/45",
  "bloque-alto": "text-[#1d50b5] border-[#1d50b5]/45",
};

// ─── LAS ILUSTRACIONES DE COBERTURAS Y MARCAJES (P6 del vídeo, 09:08):
// «un dos contra uno bien resuelto, la cobertura con tercer hombre y el
// aviso del fallo de marcaje (cuatro contra dos aparente con peligro)».
// Tres sellos armables con las tintas de SIEMPRE, colocables donde pasa la
// acción.
const COBERTURAS: Array<{ clase: "cobertura-2x1" | "cobertura-tercer-hombre" | "fallo-marcaje"; nombre: string }> = [
  { clase: "cobertura-2x1", nombre: "2×1 BIEN RESUELTO" },
  { clase: "cobertura-tercer-hombre", nombre: "COBERTURA 3ER HOMBRE" },
  { clase: "fallo-marcaje", nombre: "FALLO DE MARCAJE" },
];
const ESTILO_COBERTURA: Record<"cobertura-2x1" | "cobertura-tercer-hombre" | "fallo-marcaje", string> = {
  "cobertura-2x1": "text-[#1f7a3d] border-[#1f7a3d]/45",
  "cobertura-tercer-hombre": "text-[#1d50b5] border-[#1d50b5]/45",
  "fallo-marcaje": "text-[#cf3f36] border-[#cf3f36]/45",
};

// ---------- constantes físicas ----------
const CAMPO_ALTO = 62; // tapiz 100×62 — campo completo, porterías a los lados

const TAM_JUGADOR = 5.2; // % del ancho del tapiz
const TAM_BALON = 3.0;

const COLOR_EQUIPO: Record<EquipoIman, string> = {
  propio: "#2b5fc7", // azules
  rival: "#cf3f36", // rojos
};

const ROTULADORES = [
  { id: "negro", nombre: "Negro", cuerpo: "#2e2c27", punta: "#141311" },
  { id: "rojo", nombre: "Rojo", cuerpo: "#c9362b", punta: "#7c1f18" },
  { id: "azul", nombre: "Azul", cuerpo: "#1d50b5", punta: "#10306e" },
] as const;

// Las 6 herramientas de trazo, justo después del borrador en la bandeja —
// el Ciclo 11 añade los dos SOMBREADOS del vídeo al final de la fila.
const HERRAMIENTAS_FIGURA: Array<{ id: TipoTrazo; nombre: string }> = [
  { id: "flecha", nombre: "Flecha continua" },
  { id: "flecha-discontinua", nombre: "Flecha discontinua" },
  { id: "recta", nombre: "Recta" },
  { id: "circulo", nombre: "Círculo rojo translúcido" },
  { id: "zona-libre", nombre: "Sombreado de zona libre" },
  { id: "zona-ocupada", nombre: "Sombreado de zona ocupada" },
];

// El círculo de zona ya NO lleva contorno (3ª vuelta): su interior es rojo
// translúcido FIJO, como una marca de zona a color, sin depender del
// rotulador activo.
const COLOR_CIRCULO = "rgba(201, 54, 43, 0.30)";

// Los SOMBREADOS del vídeo (P3, 07:41): dos rellenos fijos con hachura —
// la zona LIBRE se marca clara (tinta blanca del campo) y la OCUPADA
// discutida en rojo, las tintas de SIEMPRE, nada de un color nuevo.
const COLOR_ZONA_LIBRE = "rgba(255,255,255,0.42)";
const COLOR_ZONA_OCUPADA = "rgba(201, 54, 43, 0.30)";

const esTrazo = (m: Modo): m is TipoTrazo =>
  m === "flecha" ||
  m === "flecha-discontinua" ||
  m === "recta" ||
  m === "circulo" ||
  m === "zona-libre" ||
  m === "zona-ocupada";

const ANCHO_TRAZO = 0.65; // grosor de rotulador, en unidades del tapiz (100×62)
const GOLPE_TRAZO = 2.6; // zona de toque generosa (dedo) para seleccionar
const LARGO_MINIMO = 2.2; // un roce sin intención no dibuja (unidades del tapiz)

// Formación inicial 4-3-3 (portería propia a la IZQUIERDA) en unidades de
// campo 100×62; el once rival es el espejo en su mitad. El reinicio vuelve
// exactamente a esta disposición y limpia tinta y trazos.
const ONCE_PROPIO: Array<[number, number]> = [
  [16, 12], [14.5, 22.5], [14.5, 39.5], [16, 50], // línea de 4
  [28, 18.5], [26, 31], [33.5, 31], [28, 43.5], // mediocampo de 4
  [39, 13], [41, 31], [39, 49], // delantera
];
const ONCE_RIVAL: Array<[number, number]> = ONCE_PROPIO.map(
  ([fx, fy]) => [100 - fx, fy] as [number, number],
);

const Y = (fy: number) => (fy / CAMPO_ALTO) * 100;

export const IMANES_INICIALES: Iman[] = [
  { id: "portero-propio", tipo: "portero", equipo: "propio", x: 6, y: Y(31), dorsal: 1 },
  ...ONCE_PROPIO.map(
    ([fx, fy], i): Iman => ({ id: `propio-${i + 1}`, tipo: "jugador", equipo: "propio", x: fx, y: Y(fy), dorsal: i + 2 }),
  ),
  { id: "portero-rival", tipo: "portero", equipo: "rival", x: 94, y: Y(31), dorsal: 1 },
  ...ONCE_RIVAL.map(
    ([fx, fy], i): Iman => ({ id: `rival-${i + 1}`, tipo: "jugador", equipo: "rival", x: fx, y: Y(fy), dorsal: i + 2 }),
  ),
  { id: "balon", tipo: "balon", equipo: null, x: 50, y: Y(31) },
];

function tamañoDe(iman: Iman): number {
  return iman.tipo === "balon" ? TAM_BALON : TAM_JUGADOR;
}

// Física real (6ª vuelta): resuelve TODOS los choques del tablero y devuelve
// los imanes con sus posiciones corregidas — dos imanes jamás quedan
// superpuestos y ninguno sale del borde. La arrastrada (si la hay) sigue al
// dedo y empuja; las demás se apartan como imanes de verdad.
export function resolverImanes(
  idArrastrada: string | null,
  destinoPct: { x: number; y: number } | null,
  prev: Iman[],
): Iman[] {
  const resuelto = resolverChoques(
    idArrastrada,
    destinoPct ? { fx: destinoPct.x, fy: aCampoY(destinoPct.y) } : null,
    prev.map((it) => ({ id: it.id, r: tamañoDe(it) / 2, fx: it.x, fy: aCampoY(it.y) })),
  );
  return prev.map((it) => {
    const p = resuelto.find((q) => q.id === it.id);
    return p ? { ...it, x: p.fx, y: aPctAlto(p.fy) } : it;
  });
}

// Pentágono como puntos SVG (para el balón con su patrón clásico).
const pentagono = (cx: number, cy: number, r: number, rot: number) =>
  Array.from({ length: 5 }, (_, i) => {
    const a = ((rot + i * 72) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");

// Los 5 pentágonos del borde del balón, entre los vértices del central.
const PENTAGONOS_BORDE: Array<[number, number, number]> = Array.from(
  { length: 5 },
  (_, i) => {
    const a = (-54 + i * 72) * (Math.PI / 180);
    return [50 + Math.cos(a) * 42, 50 + Math.sin(a) * 42, -54 + i * 72] as [
      number,
      number,
      number,
    ];
  },
);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// Un partido de la app de partidos, con TODAS sus pizarras guardadas (5ª
// vuelta: «varias pizarras por partido»). El nombre de cada pizarra ES el de
// su partido — la página lo lee de la app de partidos y el servidor NUMERA
// las siguientes del mismo partido («vs Levante UD · 2»).
export type PizarraDePartido = {
  id: string;
  nombre: string; // el nombre ARCHIVADO (partido, o partido numerado)
  el: string; // «21 dic · 20:48» — última vez que se guardó
  iso: string; // ISO de esa fecha, para ordenar «Abrir» (reciente primero)
};
export type PartidoPizarra = {
  id: string;
  nombre: string; // «vs Levante UD»
  fecha: string; // «lun 29 dic · 18:00h»
  competencia: string | null;
  guardadas: PizarraDePartido[];
};

// ---------- superficies ----------
// Exportadas (7ª·bis, 24-12-2026): el TAPIZ DE LAS TAREAS comparte el MISMO
// estilo de diseño que la pizarra táctica — marco de aluminio, bandeja de la
// línea única de herramientas y superficies verde/blanca (míster: «el tapiz
// de las tareas tiene que tener el mismo estilo de diseño que la pizarra
// táctica en cuanto al estilo como 3d de las fichas y herramientas»).
export const ALUMINIO =
  "linear-gradient(135deg, #f2f4f6 0%, #c3c9d0 14%, #eef0f3 30%, #aeb4bc 47%, #f0f2f4 62%, #b7bdc4 78%, #e5e8eb 100%)";
export const BANDEJA =
  "linear-gradient(180deg, #c9cdd3 0%, #eef0f3 18%, #bcc2c9 55%, #e8eaee 80%, #a9afb7 100%)";
export const FONDO_VERDE =
  "radial-gradient(ellipse at 50% 38%, #46875d 0%, #3a7a50 55%, #326b45 100%)";
export const FONDO_BLANCO =
  "radial-gradient(ellipse at 50% 38%, #fbfaf6 0%, #f1efe8 60%, #e7e4dc 100%)";

// ---------- un trazo con regla (flecha / recta / círculo) ----------
// Se pinta en unidades del tapiz (viewBox 100×62) para que el grosor y la
// punta escalen con la pizarra, como tinta real. El "hit" es una banda
// transparente gorda que solo existe para poder tocar el trazo con el dedo.
function PintarFigura({
  f,
  resaltar,
  interactiva,
}: {
  f: Figura;
  resaltar: boolean;
  interactiva: boolean;
}) {
  const x1 = f.x1 * 100;
  const y1 = f.y1 * 62;
  const x2 = f.x2 * 100;
  const y2 = f.y2 * 62;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const ux = len > 0 ? dx / len : 1;
  const uy = len > 0 ? dy / len : 0;
  const guiones = f.tipo === "flecha-discontinua" ? "2 1.6" : undefined;
  const toque = interactiva ? "stroke" : "none";

  if (f.tipo === "circulo") {
    // Círculo de zona SIN contorno (3ª vuelta): interior rojo translúcido;
    // al seleccionarlo, un anillo de guías alrededor avisa de qué se toca.
    const r = Math.max(len, 0.01);
    return (
      <g>
        {resaltar && (
          <circle cx={x1} cy={y1} r={r} fill="none" stroke="rgba(15,23,42,0.30)" strokeDasharray="1.8 1.4" strokeWidth={0.7} />
        )}
        <circle cx={x1} cy={y1} r={r} fill={f.color} stroke="none" />
        <circle
          cx={x1}
          cy={y1}
          r={r}
          fill="none"
          stroke="rgba(0,0,0,0)"
          strokeWidth={GOLPE_TRAZO}
          data-figura={f.id}
          style={{ pointerEvents: toque }}
        />
      </g>
    );
  }

  if (f.tipo === "zona-libre" || f.tipo === "zona-ocupada") {
    // Sombreados del vídeo (P3, 07:41): un RECTÁNGULO hachurado entre el
    // punto de arranque y el de suelta — zona libre clara, zona ocupada roja.
    const bx = Math.min(x1, x2);
    const by = Math.min(y1, y2);
    const bw = Math.max(Math.abs(dx), 0.01);
    const bh = Math.max(Math.abs(dy), 0.01);
    const libre = f.tipo === "zona-libre";
    return (
      <g>
        {resaltar && (
          <rect x={bx} y={by} width={bw} height={bh} fill="none" stroke="rgba(15,23,42,0.30)" strokeDasharray="1.8 1.4" strokeWidth={0.7} />
        )}
        <rect
          x={bx}
          y={by}
          width={bw}
          height={bh}
          fill={libre ? "url(#hachura-zona-libre)" : "url(#hachura-zona-ocupada)"}
          stroke={libre ? "rgba(20,19,17,0.55)" : "rgba(124,31,24,0.65)"}
          strokeWidth={0.5}
          strokeDasharray="1.6 1.2"
        />
        <rect
          x={bx}
          y={by}
          width={bw}
          height={bh}
          fill="none"
          stroke="rgba(0,0,0,0)"
          strokeWidth={GOLPE_TRAZO}
          data-figura={f.id}
          style={{ pointerEvents: toque }}
        />
      </g>
    );
  }

  // Flechas y recta: trazo recto; la flecha remata en punta sólida.
  const conPunta = f.tipo !== "recta";
  const H = 2.6; // largo de la punta
  const W = 1.5; // medio ancho de la punta
  const bx = conPunta ? x2 - ux * H : x2;
  const by = conPunta ? y2 - uy * H : y2;
  const px = -uy;
  const py = ux;
  return (
    <g>
      {resaltar && (
        <line x1={x1} y1={y1} x2={bx} y2={by} stroke="rgba(15,23,42,0.24)" strokeWidth={ANCHO_TRAZO + 1.4} strokeLinecap="round" />
      )}
      <line
        x1={x1}
        y1={y1}
        x2={bx}
        y2={by}
        stroke={f.color}
        strokeWidth={ANCHO_TRAZO}
        strokeDasharray={guiones}
        strokeLinecap="round"
      />
      {conPunta && (
        <polygon
          points={`${x2},${y2} ${bx + px * W},${by + py * W} ${bx - px * W},${by - py * W}`}
          fill={f.color}
          stroke="none"
        />
      )}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="rgba(0,0,0,0)"
        strokeWidth={GOLPE_TRAZO}
        data-figura={f.id}
        style={{ pointerEvents: toque }}
      />
    </g>
  );
}

// ---------- glifos de las herramientas de trazo (bandeja) ----------
function IconoTrazo({ tipo }: { tipo: TipoTrazo }) {
  const comun = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 text-slate-700" aria-hidden>
      {tipo === "flecha" && (
        <>
          <path d="M4 19 18 5" {...comun} />
          <path d="M11.5 5H18v6.5" {...comun} />
        </>
      )}
      {tipo === "flecha-discontinua" && (
        <>
          <path d="M4 19 18 5" {...comun} strokeDasharray="3 2.6" />
          <path d="M11.5 5H18v6.5" {...comun} />
        </>
      )}
      {tipo === "recta" && <path d="M4 19 20 5" {...comun} />}
      {tipo === "circulo" && (
        <circle cx="12" cy="12" r="8" fill="rgba(201, 54, 43, 0.42)" stroke="none" />
      )}
      {tipo === "zona-libre" && (
        <g>
          <rect x="4" y="6" width="16" height="12" rx="1.5" fill="rgba(255,255,255,0.8)" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2.4 1.8" />
          <path d="M7 18 18 7M11 18 20 9" stroke="currentColor" strokeWidth="1.1" opacity="0.55" />
        </g>
      )}
      {tipo === "zona-ocupada" && (
        <g>
          <rect x="4" y="6" width="16" height="12" rx="1.5" fill="rgba(201, 54, 43, 0.42)" stroke="rgba(124,31,24,0.9)" strokeWidth="1.6" strokeDasharray="2.4 1.8" />
          <path d="M7 18 18 7M11 18 20 9" stroke="rgba(124,31,24,0.9)" strokeWidth="1.1" />
        </g>
      )}
    </svg>
  );
}

// Glifo de la herramienta Fichas (3ª vuelta): dos imanes, rojo y azul.
function IconoFichas() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <circle cx="8.2" cy="14" r="4.8" fill="#cf3f36" stroke="rgba(0,0,0,0.35)" strokeWidth="1.1" />
      <circle cx="15.8" cy="10" r="4.8" fill="#2b5fc7" stroke="rgba(0,0,0,0.35)" strokeWidth="1.1" />
    </svg>
  );
}

// ============================================================================
export function PizarraFisica({
  partidos = [],
  partidoInicial = null,
}: {
  partidos?: PartidoPizarra[];
  /** Pizarra DENTRO de Partidos (míster 23-12-2026): id del partido desde
      cuyo botón «Pizarra» se abrió la herramienta (?tab=pizarra&g=). Con él,
      SU partido encabeza la tarjeta de guardar y queda marcado («Tu
      partido») — el tablero es EXACTAMENTE el mismo que /dashboard/pizarra. */
  partidoInicial?: string | null;
}) {
  const [modo, setModo] = useState<Modo>("mano");
  const [tinta, setTinta] = useState<(typeof ROTULADORES)[number]["id"]>("negro");
  const [superficie, setSuperficie] = useState<Superficie>("verde");
  const [imanes, setImanes] = useState<Iman[]>(IMANES_INICIALES);
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const [figuras, setFiguras] = useState<Figura[]>([]);
  const [figuraViva, setFiguraViva] = useState<Figura | null>(null);
  const [seleccionada, setSeleccionada] = useState<string | null>(null);
  // Herramienta Fichas (3ª vuelta): color armado para PONER fichas nuevas.
  const [colorFichas, setColorFichas] = useState<EquipoIman>("rival");
  // Sellos armados (bloque, número o crono) para la herramienta Sellos
  const [etiquetas, setEtiquetas] = useState<Sello[]>([]);
  const [selloArmado, setSelloArmado] = useState<ClaseSello>("bloque-medio");
  const [numeroPizarra, setNumeroPizarra] = useState(1);
  // ─── CRONO (P4 del vídeo, 07:41): «ir poniendo el crono también para
  // poder sincronizarlo». Corre en la bandeja (marcador, play/pausa, cero)
  // y se ESTAMPA con la herramienta Sellos (el minuto en marcha, como 43’).
  const [cronoSegs, setCronoSegs] = useState(0);
  const [cronoCorriendo, setCronoCorriendo] = useState(false);
  useEffect(() => {
    if (!cronoCorriendo) return;
    const t = setInterval(() => setCronoSegs((s) => Math.min(s + 1, 5999)), 1000);
    return () => clearInterval(t);
  }, [cronoCorriendo]);
  const cronoTexto = `${Math.floor(cronoSegs / 60).toString().padStart(2, "0")}:${(cronoSegs % 60).toString().padStart(2, "0")}`;
  const cronoMinuto = `${Math.floor(cronoSegs / 60)}’`;
  // ─── DORSALES (P2, 07:12): «dorsales en la pizarra dinámica y poder meter
  // el dorsal en los cambios». Las fichas llevan SU dorsal (portero 1, el
  // once 2…12; las fichas nuevas continúan la serie) y un toque en el Hash
  // los enseña o los esconde.
  const [dorsalesVisibles, setDorsalesVisibles] = useState(true);
  // ─── EQUIPOS UNO/DOS (P1, 06:43): «equipo propio y rival, o mejor EQUIPO
  // UNO y EQUIPO DOS cuando se analiza al de enfrente; el nombre se puede
  // cambiar». Dos rótulos de tiza en las esquinas del campo, editables.
  const [nombres, setNombres] = useState<Record<EquipoIman, string>>({
    propio: "EQUIPO UNO",
    rival: "EQUIPO DOS",
  });
  const [nombreEditando, setNombreEditando] = useState<EquipoIman | null>(null);
  // ─── CAMBIOS CON COMENTARIO (P7, 10:05-11:03): la lista del tablero y su
  // chip 8↔15 estampado. «Es importante porque los cambios son frecuentes».
  const [cambios, setCambios] = useState<CambioPizarra[]>([]);
  const [panelCambios, setPanelCambios] = useState(false);
  const [cambioEditando, setCambioEditando] = useState<string | null>(null);
  const [cambioSale, setCambioSale] = useState(8);
  const [cambioEntra, setCambioEntra] = useState(15);
  const [cambioMinuto, setCambioMinuto] = useState("");
  const [cambioComentario, setCambioComentario] = useState("");
  // Toda pantalla (3ª vuelta): expansión del tablero a todo el viewport.
  const [todaPantalla, setTodaPantalla] = useState(false);
  // Guardar y abrir pizarras (4ª vuelta): tarjetas sobre el tablero.
  const [panel, setPanel] = useState<null | "guardar" | "abrir">(null);
  const [guardandoId, setGuardandoId] = useState<string | null>(null);
  const [abriendoId, setAbriendoId] = useState<string | null>(null);
  // Confirmaciones de DOS TOQUES: reemplazar una pizarra guardada y tirar
  // una pizarra guardada se rearman solas tras unos segundos sin el segundo.
  const [reemplazoId, setReemplazoId] = useState<string | null>(null);
  const [borradoId, setBorradoId] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{
    texto: string;
    tipo: "verde" | "rojo";
  } | null>(null);

  // El partido del que viene el míster (botón «Pizarra» de su tarjeta en
  // Partidos): se fija al primer montaje y manda el orden + el marcaje.
  const [inicial] = useState(partidoInicial);
  const partidosOrdenados =
    inicial && partidos.some((p) => p.id === inicial)
      ? [
          ...partidos.filter((p) => p.id === inicial),
          ...partidos.filter((p) => p.id !== inicial),
        ]
      : partidos;

  const tapizRef = useRef<HTMLDivElement | null>(null);
  const envoltorioRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const cssRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const trazosRef = useRef<Trazo[]>([]);
  const gestoRef = useRef<{
    id: number;
    tipo: "mover" | "tinta" | "figura";
    iman?: string;
    dx?: number;
    dy?: number;
    rect?: DOMRect;
    ultimo?: [number, number];
    trazo?: Trazo;
    figura?: Figura;
  } | null>(null);

  // La tinta de los trazos con regla es la del rotulador activo.
  const colorTinta = ROTULADORES.find((r) => r.id === tinta)!.cuerpo;

  // ---------- toda pantalla (3ª vuelta) ----------
  // Pide la pantalla completa NATIVA cuando el navegador la ofrece; si no
  // (iOS iPhone, por ejemplo), el envoltorio se expande igual a todo el
  // viewport con posición fija. El botón de la esquina alterna, y si se
  // sale con ESC el estado se re-sincroniza con fullscreenchange.
  useEffect(() => {
    const sincronizar = () => {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
      };
      if (!document.fullscreenElement && !doc.webkitFullscreenElement) {
        setTodaPantalla(false);
      }
    };
    document.addEventListener("fullscreenchange", sincronizar);
    document.addEventListener("webkitfullscreenchange", sincronizar);
    return () => {
      document.removeEventListener("fullscreenchange", sincronizar);
      document.removeEventListener("webkitfullscreenchange", sincronizar);
    };
  }, []);

  const alternarPantallaCompleta = useCallback(() => {
    const doc = document as Document & {
      webkitExitFullscreen?: () => void;
      webkitFullscreenElement?: Element | null;
    };
    const envoltorio = envoltorioRef.current as
      | (HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    if (todaPantalla) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      else if (doc.webkitFullscreenElement) doc.webkitExitFullscreen?.();
      setTodaPantalla(false);
      return;
    }
    setTodaPantalla(true);
    if (envoltorio?.requestFullscreen) void envoltorio.requestFullscreen().catch(() => {});
    else if (envoltorio?.webkitRequestFullscreen) {
      try {
        void envoltorio.webkitRequestFullscreen();
      } catch {
        /* sin API nativa: queda la expansión fija a todo el viewport */
      }
    }
  }, [todaPantalla]);

  // ---------- aviso discreto + confirmaciones que se rearman solas ----------
  useEffect(() => {
    if (!reemplazoId && !borradoId) return;
    const t = setTimeout(() => {
      setReemplazoId(null);
      setBorradoId(null);
    }, 3600);
    return () => clearTimeout(t);
  }, [reemplazoId, borradoId]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 3000);
    return () => clearTimeout(t);
  }, [aviso]);

  // ---------- pintura de tinta (rotuladores / borrador) ----------
  const pintarTrazo = useCallback((ctx: CanvasRenderingContext2D, trazo: Trazo, w: number, h: number) => {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = trazo.ancho;
    ctx.strokeStyle = trazo.borrar ? "rgba(0,0,0,1)" : trazo.color;
    ctx.globalCompositeOperation = trazo.borrar ? "destination-out" : "source-over";
    ctx.beginPath();
    const pts = trazo.puntos;
    if (pts.length === 1) {
      const [nx, ny] = pts[0];
      ctx.fillStyle = ctx.strokeStyle;
      ctx.arc(nx * w, ny * h, trazo.ancho / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      pts.forEach(([nx, ny], i) => {
        if (i === 0) ctx.moveTo(nx * w, ny * h);
        else ctx.lineTo(nx * w, ny * h);
      });
      ctx.stroke();
    }
    ctx.restore();
  }, []);

  const repintar = useCallback(() => {
    const ctx = ctxRef.current;
    const size = cssRef.current;
    if (!ctx || size.w === 0) return;
    ctx.clearRect(0, 0, size.w, size.h);
    for (const trazo of trazosRef.current) pintarTrazo(ctx, trazo, size.w, size.h);
  }, [pintarTrazo]);

  // Lienzo al tamaño real del tapiz (y repintado al escalar la ventana).
  useEffect(() => {
    const tapiz = tapizRef.current;
    const canvas = canvasRef.current;
    if (!tapiz || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctxRef.current = ctx;
    const ajustar = () => {
      const rect = tapiz.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cssRef.current = { w: rect.width, h: rect.height };
      repintar();
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(tapiz);
    return () => ro.disconnect();
  }, [repintar]);

  const limpiarTinta = useCallback(() => {
    trazosRef.current = [];
    const ctx = ctxRef.current;
    const size = cssRef.current;
    if (ctx && size.w > 0) ctx.clearRect(0, 0, size.w, size.h);
    // La tinta de la pizarra son también las flechas/rectas/círculos.
    setFiguras([]);
  }, []);

  const quitarFigura = useCallback((id: string) => {
    setFiguras((prev) => prev.filter((f) => f.id !== id));
    setSeleccionada(null);
  }, []);

  const resetTotal = useCallback(() => {
    setImanes(IMANES_INICIALES);
    limpiarTinta();
    setFiguraViva(null);
    setSeleccionada(null);
    setEtiquetas([]);
    setNombres({ propio: "EQUIPO UNO", rival: "EQUIPO DOS" });
    setNombreEditando(null);
    setCronoSegs(0);
    setCronoCorriendo(false);
    setCambios([]);
    setPanelCambios(false);
    setCambioEditando(null);
  }, [limpiarTinta]);

  // ---------- guardar y abrir pizarras (4ª vuelta) ----------
  const cerrarPanel = useCallback(() => {
    setPanel(null);
    setReemplazoId(null);
    setBorradoId(null);
  }, []);

  // La foto física del tablero: fichas, tinta, trazos con regla, sellos,
  // superficie, dorsales, nombres y los cambios con su comentario.
  const construirEstado = useCallback((): EstadoPizarra => {
    return {
      version: 1,
      superficie,
      imanes,
      trazos: trazosRef.current,
      figuras,
      etiquetas,
      cambios,
      nombres,
      dorsales: dorsalesVisibles,
    };
  }, [superficie, imanes, figuras, etiquetas, cambios, nombres, dorsalesVisibles]);

  const guardarEn = useCallback(
    async (partido: PartidoPizarra, reemplazarId?: string) => {
      setGuardandoId(partido.id);
      try {
        const res = await guardarPizarra({
          matchId: partido.id,
          estado: construirEstado(),
          reemplazarId,
        });
        if (res.ok) {
          cerrarPanel();
          setAviso({
            texto: res.actualizada
              ? `Pizarra actualizada · ${res.nombre}`
              : `Pizarra guardada · ${res.nombre}`,
            tipo: "verde",
          });
        } else {
          setAviso({ texto: res.error, tipo: "rojo" });
        }
      } catch {
        setAviso({ texto: "No se pudo guardar la pizarra. Prueba otra vez.", tipo: "rojo" });
      } finally {
        setGuardandoId(null);
      }
    },
    [construirEstado, cerrarPanel],
  );

  const abrir = useCallback(
    async (id: string, nombre: string) => {
      setAbriendoId(id);
      try {
        const res = await abrirPizarra(id);
        if (!res.ok) {
          setAviso({ texto: res.error, tipo: "rojo" });
          return;
        }
        const e = res.estado;
        // Física real (6ª vuelta): una pizarra guardada puede traer solapes
        // de antes de la física — al abrirla, los imanes se acomodan y
        // quedan limpios, sin que ninguno se superponga.
        setImanes(resolverImanes(null, null, e.imanes));
        trazosRef.current = e.trazos.map((t) => ({
          color: t.color,
          ancho: t.ancho,
          puntos: t.puntos.map(([nx, ny]) => [nx, ny] as [number, number]),
          borrar: t.borrar,
        }));
        repintar();
        setFiguras(e.figuras);
        setEtiquetas(Array.isArray(e.etiquetas) ? e.etiquetas : []);
        setSuperficie(e.superficie);
        // Ciclo 11: los nombres y los dorsales guardados vuelven tal cual;
        // una pizarra del Ciclo 10 o antes abre con los de siempre.
        setNombres({
          propio: e.nombres?.propio?.trim() || "EQUIPO UNO",
          rival: e.nombres?.rival?.trim() || "EQUIPO DOS",
        });
        setDorsalesVisibles(e.dorsales !== false);
        // Ciclo 12: los cambios con su comentario vuelven tal cual; una
        // pizarra del Ciclo 11 o antes abre sin ellos.
        setCambios(Array.isArray(e.cambios) ? e.cambios : []);
        setPanelCambios(false);
        setCambioEditando(null);
        setNombreEditando(null);
        setSeleccionada(null);
        setFiguraViva(null);
        setModo("mano");
        cerrarPanel();
        setAviso({ texto: `Pizarra abierta · ${nombre}`, tipo: "verde" });
      } catch {
        setAviso({ texto: "No se pudo abrir la pizarra.", tipo: "rojo" });
      } finally {
        setAbriendoId(null);
      }
    },
    [repintar, cerrarPanel],
  );

  const quitar = useCallback(async (id: string, nombre: string) => {
    setBorradoId(null);
    try {
      const res = await quitarPizarra(id);
      setAviso(
        res.ok
          ? { texto: `Pizarra tirada · ${nombre}`, tipo: "verde" }
          : { texto: res.error, tipo: "rojo" },
      );
    } catch {
      setAviso({ texto: "No se pudo quitar la pizarra.", tipo: "rojo" });
    }
  }, []);

  // ---------- CAMBIOS con comentario (P7, 10:05-11:03) ----------
  // «clicar el cambio (el 8 por el 15) y escribir…». El formulario abre con
  // el MINUTO DEL CRONO (mismo sincronismo del vídeo) y al guardar, el chip
  // 8↔15 se estampa al momento sobre el tapiz (tocar el chip lo quita; el
  // cambio sigue en la lista y puede re-estamparse).
  const abrirFormCambio = useCallback(
    (c: CambioPizarra | null) => {
      if (c) {
        setCambioEditando(c.id);
        setCambioSale(c.sale);
        setCambioEntra(c.entra);
        setCambioMinuto(c.minuto != null ? String(c.minuto) : "");
        setCambioComentario(c.comentario ?? "");
      } else {
        setCambioEditando(null);
        setCambioSale(8);
        setCambioEntra(15);
        setCambioMinuto(String(Math.floor(cronoSegs / 60)));
        setCambioComentario("");
      }
    },
    [cronoSegs],
  );

  const guardarCambio = useCallback(() => {
    const sale = Math.min(99, Math.max(1, Math.round(cambioSale || 0)));
    const entra = Math.min(99, Math.max(1, Math.round(cambioEntra || 0)));
    if (sale < 1 || entra < 1) return;
    const minutoRaw = parseInt(cambioMinuto, 10);
    const comentario = cambioComentario.trim().slice(0, 280);
    const conMinuto = Number.isFinite(minutoRaw)
      ? { minuto: Math.min(130, Math.max(0, minutoRaw)) }
      : {};
    const conComentario = comentario ? { comentario } : {};
    if (cambioEditando) {
      setCambios((prev) =>
        prev.map((c) =>
          c.id === cambioEditando ? { ...c, sale, entra, ...conMinuto, ...conComentario } : c,
        ),
      );
      setEtiquetas((prev) =>
        prev.map((s) =>
          s.id === `cambio-${cambioEditando}` ? { ...s, texto: `${sale}↔${entra}` } : s,
        ),
      );
    } else {
      const id = `cambio-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      const nuevo: CambioPizarra = { id, sale, entra, ...conMinuto, ...conComentario };
      setCambios((prev) => [...prev, nuevo].slice(0, 30));
      setEtiquetas((prev) => [
        ...prev,
        {
          id: `cambio-${id}`,
          clase: "cambio" as ClaseSello,
          texto: `${sale}↔${entra}`,
          x: 50,
          y: 12 + (prev.filter((s) => s.clase === "cambio").length % 6) * 6,
        },
      ]);
    }
    setCambioEditando(null);
    setCambioComentario("");
  }, [cambioSale, cambioEntra, cambioMinuto, cambioComentario, cambioEditando]);

  const borrarCambio = useCallback((id: string) => {
    setCambios((prev) => prev.filter((c) => c.id !== id));
    setEtiquetas((prev) => prev.filter((s) => s.id !== `cambio-${id}`));
  }, []);

  const estamparCambio = useCallback((c: CambioPizarra) => {
    setEtiquetas((prev) =>
      prev.some((s) => s.id === `cambio-${c.id}`)
        ? prev
        : [
            ...prev,
            {
              id: `cambio-${c.id}`,
              clase: "cambio" as ClaseSello,
              texto: `${c.sale}↔${c.entra}`,
              x: 50,
              y: 12 + (prev.filter((s) => s.clase === "cambio").length % 6) * 6,
            },
          ],
    );
  }, []);

  // ---------- gestos sobre el tapiz (Pointer Events; táctil incluido) ----------
  const enPunteroAbajo = (e: React.PointerEvent<HTMLDivElement>) => {
    if (gestoRef.current) return;
    const objetivo = e.target as HTMLElement;
    // Los botones discretos (esquinas del marco y ✕ de selección) no dibujan
    // ni mueven: dejan que su propio clic actúe.
    if (objetivo.closest("[data-esquina]")) return;
    const tapiz = tapizRef.current;
    if (!tapiz) return;
    const rect = tapiz.getBoundingClientRect();
    if (rect.width === 0) return;

    if (modo === "mano") {
      // Modo mover: un toque selecciona un trazo; los imanes se arrastran.
      const trazoEl = objetivo.closest("[data-figura]");
      if (trazoEl) {
        setSeleccionada(trazoEl.getAttribute("data-figura"));
        return;
      }
      setSeleccionada(null);
      const disco = objetivo.closest("[data-iman]") as HTMLElement | null;
      if (!disco?.dataset.iman) return;
      const id = disco.dataset.iman;
      const iman = imanes.find((it) => it.id === id);
      if (!iman) return;
      const cx = rect.left + (iman.x / 100) * rect.width;
      const cy = rect.top + (iman.y / 100) * rect.height;
      gestoRef.current = {
        id: e.pointerId,
        tipo: "mover",
        iman: id,
        dx: e.clientX - cx,
        dy: e.clientY - cy,
        rect,
      };
      setArrastrando(id);
    } else if (modo === "fichas") {
      // Herramienta Fichas (3ª vuelta): tocar una ficha roja o azul la
      // QUITA; tocar espacio libre PONE una ficha nueva del color armado.
      const disco = objetivo.closest("[data-iman]") as HTMLElement | null;
      if (disco?.dataset.iman) {
        const id = disco.dataset.iman;
        const iman = imanes.find((it) => it.id === id);
        if (iman && iman.tipo === "jugador") {
          setImanes((prev) => prev.filter((it) => it.id !== id));
        }
        return;
      }
      // Portero y balón están protegidos: un toque sobre ellos no quita
      // nada ni pone una ficha encima.
      const sobreProtegido = imanes.some((it) => {
        if (it.tipo === "jugador") return false;
        const r = ((tamañoDe(it) / 100) * rect.width) / 2;
        const cx = rect.left + (it.x / 100) * rect.width;
        const cy = rect.top + (it.y / 100) * rect.height;
        return Math.hypot(e.clientX - cx, e.clientY - cy) < r + 2;
      });
      if (sobreProtegido) return;
      const rf = ((TAM_JUGADOR / 100) * rect.width) / 2;
      const px = Math.min(rect.width - rf, Math.max(rf, e.clientX - rect.left));
      const py = Math.min(rect.height - rf, Math.max(rf, e.clientY - rect.top));
      // El dorsal continúa la serie del equipo (P2: «a lo mejor es el
      // veinticinco, el doce y el dieciocho»).
      const dorsalNuevo =
        imanes
          .filter((it) => it.equipo === colorFichas)
          .reduce((mx, it) => Math.max(mx, it.dorsal ?? 0), 0) + 1;
      const nueva: Iman = {
        id: `ficha-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        tipo: "jugador",
        equipo: colorFichas,
        x: (px / rect.width) * 100,
        y: (py / rect.height) * 100,
        dorsal: Math.min(dorsalNuevo, 99),
      };
      // Física real (6ª vuelta): dos imanes no pueden ocupar el mismo sitio.
      // La ficha nueva nace donde toca el dedo y APARTA a las vecinas.
      setImanes((prev) => resolverImanes(nueva.id, { x: nueva.x, y: nueva.y }, [...prev, nueva]));
      return;
    } else if (modo === "sellos") {
      // Herramienta Sellos (T del vídeo, 07:41 y 08:10): tocar un sello lo
      // QUITA; tocar espacio libre ESTAMPA el sello armado (bloque, número
      // o el minuto del crono).
      const disco = objetivo.closest("[data-sello]") as HTMLElement | null;
      if (disco?.dataset.sello) {
        setEtiquetas((prev) => prev.filter((s) => s.id !== disco.dataset.sello));
        return;
      }
      const nx = clamp01((e.clientX - rect.left) / rect.width);
      const ny = clamp01((e.clientY - rect.top) / rect.height);
      const esBloque = selloArmado.startsWith("bloque-");
      const esCobertura = selloArmado.startsWith("cobertura-");
      const nueva: Sello = {
        id: `sello-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        clase: selloArmado,
        texto: esBloque
          ? BLOQUES.find((b) => b.clase === selloArmado)!.nombre
          : selloArmado === "crono"
            ? cronoMinuto
            : selloArmado === "numero"
              ? `P${numeroPizarra}`
              : esCobertura
                ? COBERTURAS.find((c) => c.clase === selloArmado)!.nombre
                : `P${numeroPizarra}`,
        x: nx * 100,
        y: ny * 100,
      };
      setEtiquetas((prev) => [...prev, nueva]);
      return;
    } else if (esTrazo(modo)) {
      // Herramienta de trazo: nace un objeto individual (flecha/recta/
      // círculo/sombreado).
      const nx = clamp01((e.clientX - rect.left) / rect.width);
      const ny = clamp01((e.clientY - rect.top) / rect.height);
      const figura: Figura = {
        id: `trazo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        tipo: modo,
        color:
          modo === "circulo"
            ? COLOR_CIRCULO
            : modo === "zona-libre"
              ? COLOR_ZONA_LIBRE
              : modo === "zona-ocupada"
                ? COLOR_ZONA_OCUPADA
                : ROTULADORES.find((r) => r.id === tinta)!.cuerpo,
        x1: nx,
        y1: ny,
        x2: nx,
        y2: ny,
      };
      gestoRef.current = { id: e.pointerId, tipo: "figura", rect, figura };
      setFiguraViva(figura);
    } else {
      // Modo rotulador / borrador: la tinta es lo único que reacciona.
      const ctx = ctxRef.current;
      const size = cssRef.current;
      if (!ctx || size.w === 0) return;
      const nx = clamp01((e.clientX - rect.left) / rect.width);
      const ny = clamp01((e.clientY - rect.top) / rect.height);
      const borrar = modo === "borrador";
      const ancho = borrar
        ? Math.max(18, rect.width * 0.05)
        : Math.max(2.5, rect.width * 0.0065);
      const trazo: Trazo = {
        color: borrar ? "" : ROTULADORES.find((r) => r.id === tinta)!.cuerpo,
        ancho,
        puntos: [[nx, ny]],
        borrar,
      };
      gestoRef.current = { id: e.pointerId, tipo: "tinta", rect, trazo, ultimo: [nx, ny] };
      pintarTrazo(ctx, trazo, size.w, size.h);
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const enPunteroMovido = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestoRef.current;
    if (!g || g.id !== e.pointerId) return;

    if (g.tipo === "mover") {
      const rect = g.rect!;
      const iman = imanes.find((it) => it.id === g.iman);
      if (!iman) return;
      // Límite físico: el imán nunca sale del borde del tapiz.
      const r = ((tamañoDe(iman) / 100) * rect.width) / 2;
      const px = Math.min(rect.width - r, Math.max(r, e.clientX - g.dx! - rect.left));
      const py = Math.min(rect.height - r, Math.max(r, e.clientY - g.dy! - rect.top));
      const x = (px / rect.width) * 100;
      const y = (py / rect.height) * 100;
      // Física real (6ª vuelta): la ficha agarrada va donde el dedo y
      // GOLPEA a las que encuentra, que se desplazan fuera del camino (el
      // balón también); si la cadena choca con el borde, la agarrada cede.
      setImanes((prev) => resolverImanes(iman.id, { x, y }, prev));
    } else if (g.tipo === "figura" && g.figura) {
      // Trazo con regla: el punto final sigue al puntero (vista en vivo).
      const rect = g.rect!;
      const nx = clamp01((e.clientX - rect.left) / rect.width);
      const ny = clamp01((e.clientY - rect.top) / rect.height);
      const figura = { ...g.figura, x2: nx, y2: ny };
      g.figura = figura;
      setFiguraViva(figura);
    } else {
      const ctx = ctxRef.current;
      const size = cssRef.current;
      const rect = g.rect!;
      const trazo = g.trazo!;
      if (!ctx || size.w === 0) return;
      const nx = clamp01((e.clientX - rect.left) / rect.width);
      const ny = clamp01((e.clientY - rect.top) / rect.height);
      const [ux, uy] = g.ultimo!;
      if (nx === ux && ny === uy) return;
      // Segmento en vivo (el borrador solo levanta tinta: destination-out).
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineWidth = trazo.ancho;
      ctx.strokeStyle = trazo.borrar ? "rgba(0,0,0,1)" : trazo.color;
      ctx.globalCompositeOperation = trazo.borrar ? "destination-out" : "source-over";
      ctx.beginPath();
      ctx.moveTo(ux * size.w, uy * size.h);
      ctx.lineTo(nx * size.w, ny * size.h);
      ctx.stroke();
      ctx.restore();
      trazo.puntos.push([nx, ny]);
      g.ultimo = [nx, ny];
    }
  };

  const enPunteroSuelto = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestoRef.current;
    if (!g || g.id !== e.pointerId) return;
    if (g.tipo === "figura" && g.figura) {
      const f = g.figura;
      const largo = Math.hypot((f.x2 - f.x1) * 100, (f.y2 - f.y1) * 62);
      if (largo >= LARGO_MINIMO) setFiguras((prev) => [...prev, f]);
      setFiguraViva(null);
    }
    if (g.tipo === "tinta" && g.trazo) trazosRef.current.push(g.trazo);
    if (g.tipo === "mover") setArrastrando(null);
    gestoRef.current = null;
  };

  // ---------- piezas de la bandeja ----------
  // Herramientas de la bandeja (8ª vuelta: todas SIEMPRE visibles): compactas
  // (h-9) y shrink-0 — con flex-wrap, ningún botón se aplasta y ninguno
  // queda fuera del borde del marco.
  const claseHerramienta = (activa: boolean) =>
    `relative flex shrink-0 items-center justify-center rounded-xl transition-all duration-150 ${
      activa
        ? "-translate-y-1 bg-white/75 shadow-md ring-2 ring-slate-500/50"
        : "hover:bg-white/40"
    }`;

  const lineaCampo = superficie === "verde" ? "rgba(255,255,255,0.78)" : "rgba(35,35,35,0.5)";

  // Botones de acción de la bandeja (superficie, guardar, abrir, toda
  // pantalla, reinicio): sobre el aluminio, oscuros y claros (5ª vuelta) —
  // h-8, icono de 16 px, sin fondo salvo el hover; shrink-0 para que con
  // flex-wrap ningún botón se aplaste ni desaparezca del marco.
  const claseRiel =
    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-600 transition hover:bg-black/10 active:bg-black/20";

  return (
    <div
      ref={envoltorioRef}
      className={
        todaPantalla
          ? "fixed inset-0 z-[90] flex flex-col select-none overflow-hidden"
          : "mx-auto w-full select-none"
      }
      style={
        todaPantalla
          ? {
              // Pared oscura SOLO en los milímetros de margen y safe area:
              // el tablero llena el viewport (iPhone horizontal incluido).
              background: "#191d23",
              padding:
                "calc(5px + env(safe-area-inset-top)) calc(5px + env(safe-area-inset-right)) calc(5px + env(safe-area-inset-bottom)) calc(5px + env(safe-area-inset-left))",
            }
          : {
              // 7ª vuelta: la barra única compacta libera 52 px de marco
              // (310 → 258) y el campo los gana — pizarra más grande.
              width: "min(100%, calc((100dvh - 258px) * 1.6129))",
            }
      }
    >
      {/* Marco de aluminio fino — a toda pantalla LLENA el viewport (columna:
          campo flexible + bandeja única) y el campo se estira hasta ocupar
          todo: nada de tablero pequeño con negro alrededor. 7ª vuelta: SIN
          riel superior — el marco abre con el campo de una vez. */}
      <div
        className={
          todaPantalla
            ? "flex min-h-0 w-full flex-1 flex-col rounded-[20px] p-[10px]"
            : "rounded-[26px] p-[11px]"
        }
        style={{
          background: ALUMINIO,
          boxShadow:
            "0 24px 48px -20px rgba(15,23,42,0.55), 0 4px 10px rgba(15,23,42,0.18)",
        }}
      >
        {/* Tapiz: SOLO campo completo — a toda pantalla, estirado hasta llenar
            el hueco hasta la bandeja (las líneas del campo ya se pintan con
            preserveAspectRatio none, así que estiran como tinta). */}
        <div
          className={
            todaPantalla
              ? "min-h-0 flex-1 overflow-hidden rounded-[10px]"
              : "overflow-hidden rounded-[10px]"
          }
          style={{ boxShadow: "0 1px 0 rgba(255,255,255,0.6)" }}
        >
          <div
            ref={tapizRef}
            className={todaPantalla ? "relative h-full w-full" : "relative aspect-[100/62] w-full"}
            style={{
              background: superficie === "verde" ? FONDO_VERDE : FONDO_BLANCO,
              boxShadow:
                "inset 0 2px 16px rgba(0,0,0,0.30), inset 0 0 0 1px rgba(0,0,0,0.22)",
              touchAction: "none",
            }}
            onPointerDown={enPunteroAbajo}
            onPointerMove={enPunteroMovido}
            onPointerUp={enPunteroSuelto}
            onPointerCancel={enPunteroSuelto}
            onContextMenu={(e) => e.preventDefault()}
          >
            {/* Líneas del campo completo */}
            <svg
              viewBox="0 0 100 62"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden
            >
              <g fill="none" stroke={lineaCampo} strokeWidth={0.42}>
                <rect x={3.5} y={3} width={93} height={56} />
                <line x1={50} y1={3} x2={50} y2={59} />
                <circle cx={50} cy={31} r={8.6} />
                <rect x={3.5} y={15.5} width={12.5} height={31} />
                <rect x={84} y={15.5} width={12.5} height={31} />
                <rect x={3.5} y={23.5} width={5} height={15} />
                <rect x={91.5} y={23.5} width={5} height={15} />
                <path d="M 16 23.02 A 8.6 8.6 0 0 1 16 38.98" />
                <path d="M 84 38.98 A 8.6 8.6 0 0 1 84 23.02" />
                <path d="M 3.5 4.2 A 1.2 1.2 0 0 0 4.7 3" />
                <path d="M 95.3 3 A 1.2 1.2 0 0 0 96.5 4.2" />
                <path d="M 96.5 57.8 A 1.2 1.2 0 0 0 95.3 59" />
                <path d="M 4.7 59 A 1.2 1.2 0 0 0 3.5 57.8" />
                <rect x={1.7} y={27} width={1.8} height={8} />
                <rect x={96.5} y={27} width={1.8} height={8} />
              </g>
              <circle cx={50} cy={31} r={0.55} fill={lineaCampo} />
              <circle cx={12.8} cy={31} r={0.55} fill={lineaCampo} />
              <circle cx={87.2} cy={31} r={0.55} fill={lineaCampo} />
            </svg>

            {/* Tinta (rotuladores / borrador) — bajo los imanes, como en la real */}
            <canvas
              ref={canvasRef}
              className="absolute inset-0 z-10 h-full w-full"
              style={{
                pointerEvents: modo === "mano" ? "none" : "auto",
                cursor: modo === "mano" ? "default" : "crosshair",
              }}
            />

            {/* Trazos con regla — objetos individuales, bajo los imanes.
                Los SOMBREADOS del Ciclo 11 (P3) hachuran sus zonas con DOS
                patrones fijos definidos una vez aquí. */}
            <svg
              viewBox="0 0 100 62"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 z-[12] h-full w-full"
              aria-hidden
            >
              <defs>
                <pattern id="hachura-zona-libre" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="2.4" height="2.4" fill="rgba(255,255,255,0.42)" />
                  <line x1="0" y1="0" x2="0" y2="2.4" stroke="rgba(20,19,17,0.30)" strokeWidth="0.7" />
                </pattern>
                <pattern id="hachura-zona-ocupada" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="2.4" height="2.4" fill="rgba(201,54,43,0.30)" />
                  <line x1="0" y1="0" x2="0" y2="2.4" stroke="rgba(124,31,24,0.45)" strokeWidth="0.7" />
                </pattern>
              </defs>
              {figuras.map((f) => (
                <PintarFigura
                  key={f.id}
                  f={f}
                  resaltar={seleccionada === f.id}
                  interactiva={modo === "mano"}
                />
              ))}
              {figuraViva && <PintarFigura f={figuraViva} resaltar={false} interactiva={false} />}
            </svg>

            {/* Botón ✕ del trazo seleccionado: lo quita a él SOLO */}
            {modo === "mano" && seleccionada &&
              (() => {
                const f = figuras.find((it) => it.id === seleccionada);
                if (!f) return null;
                const mx = (f.tipo === "circulo" ? f.x1 : (f.x1 + f.x2) / 2) * 100;
                const my = (f.tipo === "circulo" ? f.y1 : (f.y1 + f.y2) / 2) * 100;
                return (
                  <button
                    data-esquina
                    type="button"
                    onClick={() => quitarFigura(f.id)}
                    title="Quitar este trazo"
                    className="absolute z-30 flex h-6 w-6 items-center justify-center rounded-full border border-slate-300/80 bg-white/95 text-slate-700 shadow-md transition hover:bg-slate-100"
                    style={{
                      left: `${mx}%`,
                      top: `calc(${my}% - 18px)`,
                      transform: "translate(-50%, -50%)",
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                );
              })()}

            {/* EQUIPOS UNO/DOS (P1, 06:43): «el nombre se puede cambiar» —
                dos rótulos de tiza en las esquinas; un toque abre la edición
                inline (un gesto en el campo NUNCA dibuja desde aquí). */}
            {(["propio", "rival"] as EquipoIman[]).map((eq) => (
              <span
                key={eq}
                className={`pointer-events-auto absolute bottom-[3%] z-30 ${eq === "propio" ? "left-[2.5%]" : "right-[2.5%]"}`}
                onPointerDown={(e) => e.stopPropagation()}
              >
                {nombreEditando === eq ? (
                  <input
                    autoFocus
                    value={nombres[eq]}
                    maxLength={24}
                    onChange={(ev) => setNombres((prev) => ({ ...prev, [eq]: ev.target.value }))}
                    onBlur={() => setNombreEditando(null)}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter") {
                        ev.preventDefault();
                        setNombreEditando(null);
                      }
                      if (ev.key === "Escape") {
                        ev.preventDefault();
                        setNombreEditando(null);
                      }
                    }}
                    aria-label={`Nombre del ${eq === "propio" ? "equipo uno (izquierda)" : "equipo dos (derecha)"}`}
                    data-testid={`pizarra-nombre-${eq}`}
                    className="w-36 rounded-md border border-slate-500/70 bg-white/95 px-2 py-1 text-center text-[11px] font-black uppercase text-slate-800 shadow focus:outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setNombreEditando(eq)}
                    title="Cambiar el nombre del equipo — EQUIPO UNO (izquierda) / EQUIPO DOS (derecha)"
                    data-testid={`pizarra-nombre-${eq}`}
                    className="max-w-[46vw] truncate rounded-md bg-white/78 px-2 py-1 text-[11px] font-black uppercase leading-none tracking-wide text-slate-800 shadow-sm transition hover:bg-white/95"
                  >
                    {nombres[eq] || (eq === "propio" ? "EQUIPO UNO" : "EQUIPO DOS")}
                  </button>
                )}
              </span>
            ))}

            {/* Sellos del vídeo (07:41 y 08:10): los tres bloques y el número
                de pizarra, estampados sobre el tapiz — tocar uno lo quita */}
            {etiquetas.map((s) => (
              <span
                key={s.id}
                data-sello={s.id}
                className={
                  s.clase === "numero"
                    ? "absolute z-20 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#2e2c27]/85 text-[11px] font-black text-white shadow"
                    : s.clase === "crono" || s.clase === "cambio"
                      ? "absolute z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-[#2e2c27]/85 px-1.5 py-0.5 font-mono text-[10px] font-black text-white shadow"
                      : `absolute z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md border bg-white/90 px-1.5 py-0.5 text-[10px] font-black shadow ${
                          s.clase.startsWith("cobertura-")
                            ? ESTILO_COBERTURA[s.clase as "cobertura-2x1" | "cobertura-tercer-hombre" | "fallo-marcaje"]
                            : ESTILO_BLOQUE[s.clase as "bloque-bajo" | "bloque-medio" | "bloque-alto"]
                        }`
                }
                style={{ left: `${s.x}%`, top: `${s.y}%` }}
              >
                {s.texto}
              </span>
            ))}

            {/* Imanes — lisos por defecto; con los DORSALES activados
                (P2 del vídeo) el número vive dentro del disco */}
            {imanes.map((m) => {
              const levita = arrastrando === m.id;
              const cuerpo =
                m.tipo === "balon" ? "#f6f5f0" : COLOR_EQUIPO[m.equipo as EquipoIman];
              const anillo =
                m.tipo === "portero"
                  ? m.equipo === "propio"
                    ? "3px solid #f8fafc" // portero propio: anillo blanco
                    : "3px solid #1c1917" // portero rival: anillo negro
                  : m.tipo === "balon"
                    ? "2px solid rgba(25,25,25,0.75)"
                    : "1.5px solid rgba(0,0,0,0.30)";
              return (
                <div
                  key={m.id}
                  data-iman={m.id}
                  className="absolute"
                  style={{
                    left: `${m.x}%`,
                    top: `${m.y}%`,
                    width: `${tamañoDe(m)}%`,
                    aspectRatio: "1 / 1",
                    transform: levita
                      ? "translate(-50%, -50%) scale(1.16)"
                      : "translate(-50%, -50%)",
                    zIndex: levita ? 40 : 20,
                    pointerEvents:
                      modo === "mano" || (modo === "fichas" && m.tipo === "jugador")
                        ? "auto"
                        : "none",
                    cursor:
                      modo === "mano"
                        ? levita
                          ? "grabbing"
                          : "grab"
                        : modo === "fichas" && m.tipo === "jugador"
                          ? "pointer"
                          : "default",
                  }}
                >
                  <div
                    className="h-full w-full rounded-full will-change-transform"
                    style={{
                      background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.34), rgba(255,255,255,0) 46%), ${cuerpo}`,
                      border: anillo,
                      // Sombra de reposo; al despegarse, sombra separada.
                      boxShadow: levita
                        ? "0 14px 22px rgba(0,0,0,0.42), 0 4px 8px rgba(0,0,0,0.28)"
                        : "0 3px 6px rgba(0,0,0,0.35)",
                      transition: "box-shadow 150ms ease",
                    }}
                  >
                    {m.tipo === "balon" && (
                      /* El balón lleva pentágonos, como un balón de verdad */
                      <svg
                        viewBox="0 0 100 100"
                        className="pointer-events-none absolute inset-0 h-full w-full"
                        aria-hidden
                      >
                        <defs>
                          <clipPath id="disco-balon">
                            <circle cx="50" cy="50" r="48.5" />
                          </clipPath>
                        </defs>
                        <g clipPath="url(#disco-balon)" fill="#24272d">
                          <polygon points={pentagono(50, 50, 14.5, -90)} />
                          {PENTAGONOS_BORDE.map(([cx, cy, rot], i) => (
                            <polygon key={i} points={pentagono(cx, cy, 13.5, rot)} />
                          ))}
                        </g>
                      </svg>
                    )}
                    {dorsalesVisibles && m.dorsal != null && m.tipo !== "balon" && (
                      <span
                        className="pointer-events-none absolute inset-0 flex items-center justify-center text-[9px] font-black leading-none text-white"
                        style={{ textShadow: "0 1px 1.5px rgba(0,0,0,0.55)" }}
                        data-dorsal={m.dorsal}
                      >
                        {m.dorsal}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bandeja inferior fija — TODAS LAS HERRAMIENTAS, SIEMPRE VISIBLES
            (8ª vuelta): el míster avisó (24-12-2026) «no se ven todas
            herramientas en la pizarra táctica» — la fila de la 7ª vuelta se
            deslizaba de lado y las de la derecha (toda pantalla, reinicio)
            quedaban FUERA del borde. Ahora la fila puede partirse en dos
            (flex-wrap): en escritorio sigue cabiendo en UNA línea — gap
            apretado — y cuando no cabe (chips armados, pantallas estrechas)
            los últimos controles bajan a una segunda línea EN EL MARCO, a la
            vista: ninguna herramienta queda oculta más allá del borde, sin
            scroll horizontal ni scrollbar escondido. Los botones no se
            aplastan (shrink-0) y la barra sigue FUERA del campo (5ª vuelta),
            con flex-none: a toda pantalla el campo flexible manda. */}
        <div
          className="mt-2 flex flex-none flex-wrap items-center gap-x-1 gap-y-1 rounded-[12px] px-2 py-1.5"
          style={{
            background: BANDEJA,
            boxShadow:
              "inset 0 1px 3px rgba(0,0,0,0.35), inset 0 -1px 0 rgba(255,255,255,0.55)",
          }}
        >
          {/* Superficie verde/blanca — abre la línea, donde antes abría el riel */}
          <button
            data-esquina
            type="button"
            onClick={() => setSuperficie((s) => (s === "verde" ? "blanca" : "verde"))}
            title={
              superficie === "verde"
                ? "Cambiar a pizarra blanca"
                : "Cambiar a pizarra verde"
            }
            className={claseRiel}
          >
            <Contrast className="h-4 w-4" />
          </button>

          <span className="h-6 w-px shrink-0 bg-black/15" />

          {/* Mano — modo mover imanes (por defecto) */}
          <button
            type="button"
            onClick={() => setModo("mano")}
            title="Mano — mover imanes (y tocar un trazo para seleccionarlo)"
            className={`${claseHerramienta(modo === "mano")} h-9 flex-col gap-0.5 px-2`}
          >
            <Hand className="h-4 w-4 text-slate-700" />
            <span className="text-[8px] font-black uppercase leading-none tracking-wide text-slate-600">
              Mano
            </span>
          </button>

          <span className="h-6 w-px shrink-0 bg-black/15" />

          {/* 3 rotuladores de borrado en seco */}
          {ROTULADORES.map((r) => {
            const activo = modo === "rotulador" && tinta === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  if (activo) setModo("mano");
                  else {
                    setTinta(r.id);
                    setModo("rotulador");
                  }
                }}
                title={`Rotulador ${r.nombre.toLowerCase()}${activo ? " — clic para volver a mover" : ""}`}
                className={`${claseHerramienta(activo)} h-9 w-8 flex-col justify-end gap-0`}
              >
                <span
                  className="block h-[20px] w-[11px] rounded-t-[5px] rounded-b-[2px]"
                  style={{
                    background: `linear-gradient(90deg, ${r.cuerpo} 58%, rgba(0,0,0,0.22))`,
                    boxShadow: "0 2px 3px rgba(0,0,0,0.3)",
                  }}
                />
                <span
                  className="block h-[7px] w-[11px]"
                  style={{
                    background: r.punta,
                    clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                  }}
                />
              </button>
            );
          })}

          <span className="h-6 w-px shrink-0 bg-black/15" />

          {/* Borrador de fieltro — doble clic: limpiar todo lo dibujado */}
          <button
            type="button"
            onClick={() => setModo(modo === "borrador" ? "mano" : "borrador")}
            onDoubleClick={limpiarTinta}
            title="Borrador de fieltro — borra la tinta · doble clic: limpiar tinta y trazos"
            className={`${claseHerramienta(modo === "borrador")} h-9 w-12 flex-col justify-center`}
          >
            <span
              className="block h-[19px] w-[32px] overflow-hidden rounded-[3px]"
              style={{
                background:
                  "linear-gradient(180deg, #4a5058 0%, #3a4048 62%, #2f343b 100%)",
                boxShadow: "0 2px 4px rgba(0,0,0,0.32)",
              }}
            >
              <span
                className="mt-[13px] block h-[6px] w-full"
                style={{ background: "linear-gradient(180deg, #dde1e6, #b9bfc7)" }}
              />
            </span>
          </button>

          <span className="h-6 w-px shrink-0 bg-black/15" />

          {/* Flechas, recta y círculo — a continuación del borrador; trazos
              individuales que se quitan uno a uno desde el modo Mano */}
          {HERRAMIENTAS_FIGURA.map((h) => {
            const activo = modo === h.id;
            const deTinta = h.id !== "circulo";
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => {
                  if (activo) setModo("mano");
                  else setModo(h.id);
                }}
                title={
                  deTinta
                    ? `${h.nombre} — dibuja con la tinta del rotulador activo`
                    : `${h.nombre} — arrastra para marcar la zona (sin contorno)`
                }
                className={`${claseHerramienta(activo)} h-9 w-8`}
              >
                <IconoTrazo tipo={h.id} />
                {deTinta && (
                  <span
                    className="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full ring-1 ring-black/25"
                    style={{ background: colorTinta }}
                  />
                )}
              </button>
            );
          })}

          <span className="h-6 w-px shrink-0 bg-black/15" />

          {/* Herramienta Fichas (3ª vuelta): poner y quitar fichas rojas y
              azules — tocar una ficha la quita; tocar espacio libre pone una
              del color armado en los dos chips que aparecen al activarla */}
          <button
            type="button"
            onClick={() => setModo(modo === "fichas" ? "mano" : "fichas")}
            title="Fichas — tocar una ficha la quita · tocar espacio libre pone una del color armado"
            className={`${claseHerramienta(modo === "fichas")} h-9 w-10 flex-col gap-0.5 px-1`}
          >
            <IconoFichas />
            <span className="text-[8px] font-black uppercase leading-none tracking-wide text-slate-600">
              Fichas
            </span>
          </button>

          {/* Herramienta Sellos (T del vídeo, 07:41 y 08:10): los bloques
              bajo/medio/alto y el número de pizarra — tocar un sello lo
              quita; tocar espacio libre estampa el sello armado aquí al lado */}
          <button
            type="button"
            onClick={() => setModo(modo === "sellos" ? "mano" : "sellos")}
            title="Sellos — bloque bajo/medio/alto, número de pizarra y crono · tocar un sello lo quita"
            className={`${claseHerramienta(modo === "sellos")} h-9 w-10 flex-col gap-0.5 px-1`}
          >
            <Stamp className="h-4 w-4" aria-hidden />
            <span className="text-[8px] font-black uppercase leading-none tracking-wide text-slate-600">
              Sellos
            </span>
          </button>

          {/* CRONO (P4 del vídeo, 07:41): «ir poniendo el crono también para
              poder sincronizarlo» — marcador mm:ss con play/pausa y cero,
              SIEMPRE visible en la bandeja; se estampa con Sellos */}
          <span
            className="flex shrink-0 items-center gap-0.5 rounded-xl border border-slate-300/70 bg-white/80 px-1 py-0.5"
            data-testid="pizarra-crono"
          >
            <button
              type="button"
              onClick={() => setCronoCorriendo((v) => !v)}
              aria-label={cronoCorriendo ? "Pausar el crono" : "Arrancar el crono"}
              title={cronoCorriendo ? "Pausar el crono" : "Arrancar el crono"}
              className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-700 transition hover:bg-black/10"
              data-testid="pizarra-crono-toggle"
            >
              {cronoCorriendo ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />}
            </button>
            <span
              className="min-w-[44px] text-center font-mono text-[13px] font-black leading-none text-slate-800"
              data-testid="pizarra-crono-texto"
            >
              {cronoTexto}
            </span>
            <button
              type="button"
              onClick={() => {
                setCronoSegs(0);
                setCronoCorriendo(false);
              }}
              aria-label="Poner el crono a cero"
              title="Cero"
              className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-500 transition hover:bg-black/10"
              data-testid="pizarra-crono-cero"
            >
              <RotateCcw className="h-3 w-3" aria-hidden />
            </button>
          </span>

          {/* DORSALES (P2 del vídeo, 07:12): el número dentro de las fichas;
              un toque los enseña o los esconde */}
          <button
            type="button"
            onClick={() => setDorsalesVisibles((v) => !v)}
            title={dorsalesVisibles ? "Dorsales visibles — toque para esconderlos" : "Dorsales escondidos — toque para verlos"}
            aria-pressed={dorsalesVisibles}
            data-testid="pizarra-dorsales"
            className={`${claseHerramienta(dorsalesVisibles)} h-9 w-10 flex-col gap-0.5 px-1`}
          >
            <Hash className="h-4 w-4" aria-hidden />
            <span className="text-[8px] font-black uppercase leading-none tracking-wide text-slate-600">
              Dorsales
            </span>
          </button>

          {modo === "fichas" && (
            <span className="flex shrink-0 items-center gap-1 px-0.5">
              {(["rival", "propio"] as EquipoIman[]).map((eq) => (
                <button
                  key={eq}
                  type="button"
                  onClick={() => setColorFichas(eq)}
                  title={
                    eq === "rival"
                      ? "Armadas: fichas ROJAS — toca la pizarra para ponerlas"
                      : "Armadas: fichas AZULES — toca la pizarra para ponerlas"
                  }
                  className={`h-4 w-4 rounded-full transition-all ${
                    colorFichas === eq
                      ? "scale-110 ring-2 ring-slate-600 ring-offset-1"
                      : "opacity-60 hover:opacity-100"
                  }`}
                  style={{
                    background: COLOR_EQUIPO[eq],
                    border: "1.5px solid rgba(0,0,0,0.30)",
                    boxShadow: "0 2px 3px rgba(0,0,0,0.30)",
                  }}
                />
              ))}
            </span>
          )}

          {modo === "sellos" && (
            <span className="flex shrink-0 items-center gap-1 px-0.5">
              {BLOQUES.map((b) => (
                <button
                  key={b.clase}
                  type="button"
                  onClick={() => setSelloArmado(b.clase)}
                  title={`${b.nombre} armado — toca la pizarra para estamparlo`}
                  aria-pressed={selloArmado === b.clase}
                  className={`rounded-md border bg-white/90 px-1.5 py-0.5 text-[8px] font-black leading-none transition ${ESTILO_BLOQUE[b.clase]} ${selloArmado === b.clase ? "ring-2 ring-slate-500 ring-offset-1" : "opacity-65 hover:opacity-100"}`}
                >
                  {b.nombre.replace("BLOQUE ", "")}
                </button>
              ))}
              <span className="flex items-center gap-0.5 rounded-md border border-slate-400/60 bg-white/90 px-1 py-0.5">
                <button
                  type="button"
                  onClick={() => setNumeroPizarra((n) => Math.max(1, n - 1))}
                  aria-label="Bajar el número de pizarra"
                  className="px-1 text-[10px] font-black text-slate-600 hover:text-slate-900"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => setSelloArmado("numero")}
                  aria-pressed={selloArmado === "numero"}
                  title={`P${numeroPizarra} armado — toca la pizarra para estamparlo`}
                  className={`text-[10px] font-black leading-none transition ${selloArmado === "numero" ? "text-slate-900 underline decoration-2 underline-offset-2" : "text-slate-500 hover:text-slate-900"}`}
                >
                  P{numeroPizarra}
                </button>
                <button
                  type="button"
                  onClick={() => setNumeroPizarra((n) => Math.min(99, n + 1))}
                  aria-label="Subir el número de pizarra"
                  className="px-1 text-[10px] font-black text-slate-600 hover:text-slate-900"
                >
                  +
                </button>
              </span>
              {/* CRONO armable (P4 del vídeo): estampa el minuto en marcha
                  para sincronizar la pizarra con el vídeo */}
              <button
                type="button"
                onClick={() => setSelloArmado("crono")}
                aria-pressed={selloArmado === "crono"}
                title={`CRONO armado — estampa el minuto en marcha (${cronoMinuto})`}
                data-testid="pizarra-sello-crono"
                className={`rounded-md border border-slate-400/60 bg-white/90 px-1.5 py-0.5 font-mono text-[10px] font-black leading-none transition ${selloArmado === "crono" ? "text-slate-900 ring-2 ring-slate-500 ring-offset-1" : "text-slate-500 hover:text-slate-900"}`}
              >
                {cronoMinuto}
              </button>
              {/* COBERTURAS y MARCAJES armables (P6 del vídeo, 09:08) */}
              {COBERTURAS.map((c) => (
                <button
                  key={c.clase}
                  type="button"
                  onClick={() => setSelloArmado(c.clase)}
                  title={`${c.nombre} armado — toca la pizarra para estamparlo`}
                  aria-pressed={selloArmado === c.clase}
                  data-testid={`pizarra-sello-${c.clase}`}
                  className={`rounded-md border bg-white/90 px-1.5 py-0.5 text-[8px] font-black leading-none transition ${ESTILO_COBERTURA[c.clase]} ${selloArmado === c.clase ? "ring-2 ring-slate-500 ring-offset-1" : "opacity-65 hover:opacity-100"}`}
                >
                  {c.nombre === "2×1 BIEN RESUELTO" ? "2×1 OK" : c.nombre === "COBERTURA 3ER HOMBRE" ? "COBERTURA" : "FALLO"}
                </button>
              ))}
            </span>
          )}

          {/* El hueco crece en pantallas anchas para que las acciones cierren
              la línea a la derecha; si la fila parte en dos, el hueco viaja
              con ellas y las empuja al fondo de su línea — nunca encima de
              otra herramienta */}
          <span className="min-w-[6px] flex-1" />

          {/* Acciones de la pizarra — antes en el riel superior, ahora en la
              bandeja bajo el campo (siguen fuera del campo, 5ª vuelta) */}
          <button
            data-esquina
            type="button"
            onClick={() => {
              setPanelCambios(true);
              abrirFormCambio(null);
            }}
            title={`Cambios del partido — el 8 por el 15, con su minuto y su comentario (${cambios.length})`}
            data-testid="pizarra-cambios"
            className={claseRiel}
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
          <button
            data-esquina
            type="button"
            onClick={() => setPanel("guardar")}
            title="Guardar pizarra — elige el partido; el nombre sale de la app de partidos"
            className={claseRiel}
          >
            <Save className="h-4 w-4" />
          </button>
          <button
            data-esquina
            type="button"
            onClick={() => setPanel("abrir")}
            title="Abrir una pizarra guardada para seguir editándola"
            className={claseRiel}
          >
            <FolderOpen className="h-4 w-4" />
          </button>
          <button
            data-esquina
            type="button"
            onClick={alternarPantallaCompleta}
            title={todaPantalla ? "Salir de pantalla completa" : "Pizarra a toda pantalla"}
            className={claseRiel}
          >
            {todaPantalla ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
          <button
            data-esquina
            type="button"
            onClick={resetTotal}
            title="Reiniciar: formación inicial, sin tinta ni trazos"
            className={claseRiel}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ================= GUARDAR / ABRIR PIZARRAS (4ª vuelta) =================
          Tarjetas sobre el tablero (también a toda pantalla): el scrim tapa
          el tapiz, así que ningún gesto dibuja ni mueve mientras se elige. */}
      {panel && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-4"
          style={{ background: "rgba(16,22,18,0.52)", backdropFilter: "blur(3px)" }}
          onClick={cerrarPanel}
          role="presentation"
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-[18px] border border-slate-300/70 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={panel === "guardar" ? "Guardar pizarra" : "Abrir pizarra guardada"}
          >
            {/* Cabecera de la tarjeta */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                {panel === "guardar" ? (
                  <Save className="h-4 w-4 shrink-0 text-brand-600" />
                ) : (
                  <FolderOpen className="h-4 w-4 shrink-0 text-brand-600" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-black leading-tight text-peel">
                    {panel === "guardar" ? "Guardar pizarra" : "Pizarras guardadas"}
                  </p>
                  <p className="truncate text-[10px] leading-tight text-[#6c8070]">
                    {panel === "guardar"
                      ? "el nombre sale de la app de partidos"
                      : "toca una para seguir editándola"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={cerrarPanel}
                title="Cerrar"
                className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Lista: partidos para guardar / pizarras guardadas para abrir */}
            <div className="max-h-[62dvh] overflow-y-auto overscroll-contain px-3 py-2.5">
              {panel === "guardar" ? (
                <>
                  <p className="px-1 pb-2 text-[11px] text-[#6c8070]">
                    La pizarra se archiva con el nombre del partido. Un partido
                    puede acumular VARIAS: «Guardar nueva» añade otra, y cada
                    pizarra ya guardada se REEMPLAZA con dos toques sobre su chip.
                  </p>
                  {partidos.length === 0 && (
                    <p className="rounded-xl border border-dashed border-slate-300 px-3 py-5 text-center text-xs text-slate-500">
                      No hay partidos en la app de partidos. Crea uno allí y
                      vuelve a guardar.
                    </p>
                  )}
                  {partidosOrdenados.map((p) => {
                    const enCurso = guardandoId === p.id;
                    const esTuPartido = p.id === inicial;
                    return (
                      <div
                        key={p.id}
                        className={`mb-1.5 rounded-xl border bg-white px-3 py-2.5 transition ${
                          enCurso
                            ? "opacity-60"
                            : esTuPartido
                              ? "border-brand-600/60 ring-2 ring-brand-600/25"
                              : "border-slate-200"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="min-w-0 flex items-center gap-2">
                            <span className="min-w-0">
                              <span className="block truncate text-[13px] font-bold text-peel">
                                {p.nombre}
                              </span>
                              <span className="block truncate text-[10px] text-[#6c8070]">
                                {p.fecha}
                                {p.competencia ? ` · ${p.competencia}` : ""}
                              </span>
                            </span>
                            {esTuPartido && (
                              <span
                                className="shrink-0 rounded-full border border-emerald-500/40 bg-brand-600/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-brand-600"
                                title="Abro la pizarra desde la tarjeta de este partido en Partidos"
                              >
                                Tu partido
                              </span>
                            )}
                          </span>
                          <button
                            type="button"
                            disabled={guardandoId != null}
                            onClick={() => void guardarEn(p)}
                            title={`Guardar una pizarra NUEVA como «${p.nombre}»`}
                            className={`shrink-0 rounded-full border px-2.5 py-1 text-[9px] font-black uppercase tracking-wide transition ${
                              enCurso
                                ? "border-slate-300 bg-slate-100 text-slate-500"
                                : "border-brand-600/50 bg-brand-600/10 text-brand-600 hover:bg-brand-600/20"
                            }`}
                          >
                            {enCurso ? "Guardando…" : "Guardar nueva"}
                          </button>
                        </div>
                        {p.guardadas.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                            {p.guardadas.map((g) => {
                              const confirmar = reemplazoId === g.id;
                              return (
                                <button
                                  key={g.id}
                                  type="button"
                                  disabled={guardandoId != null}
                                  onClick={() =>
                                    confirmar ? void guardarEn(p, g.id) : setReemplazoId(g.id)
                                  }
                                  title={
                                    confirmar
                                      ? "Segundo toque: REEMPLAZA esta pizarra guardada"
                                      : `Este partido ya tiene esta pizarra — dos toques la reemplazan`
                                  }
                                  className={`rounded-full border px-2 py-1 text-[9px] font-black uppercase tracking-wide transition ${
                                    confirmar
                                      ? "animate-pulse border-amber-400 bg-amber-100 text-amber-700"
                                      : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20"
                                  }`}
                                >
                                  {confirmar ? "¿Reemplazar?" : `Reemplazar «${g.el}»`}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </>
              ) : (
                <>
                  {partidos.every((p) => p.guardadas.length === 0) && (
                    <p className="rounded-xl border border-dashed border-slate-300 px-3 py-5 text-center text-xs text-slate-500">
                      Aún no hay pizarras guardadas. Dibuja tu plan y guárdalo
                      con el icono de guardar.
                    </p>
                  )}
                  {partidosOrdenados
                    .flatMap((p) => p.guardadas.map((g) => ({ partido: p, guardada: g })))
                    .sort((a, b) => b.guardada.iso.localeCompare(a.guardada.iso))
                    .map(({ partido: p, guardada: g }) => {
                      const id = g.id;
                      const enCurso = abriendoId === id;
                      const borrando = borradoId === id;
                      const esTuPartido = p.id === inicial;
                      return (
                        <div
                          key={id}
                          className={`mb-1.5 flex items-stretch gap-1.5 ${
                            enCurso ? "opacity-60" : ""
                          }`}
                        >
                          <button
                            type="button"
                            disabled={abriendoId != null}
                            onClick={() => void abrir(id, g.nombre)}
                            title={`Abrir «${g.nombre}» para seguir editándola`}
                            className={`min-w-0 flex-1 rounded-xl border bg-white px-3 py-2.5 text-left transition hover:border-brand-600/50 hover:bg-brand-600/5 ${
                              esTuPartido
                                ? "border-brand-600/60 ring-2 ring-brand-600/25"
                                : "border-slate-200"
                            }`}
                          >
                            <span className="block truncate text-[13px] font-bold text-peel">
                              {g.nombre}
                            </span>
                            <span className="block truncate text-[10px] text-[#6c8070]">
                              Guardada · {g.el}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              borrando ? void quitar(id, g.nombre) : setBorradoId(id)
                            }
                            title={
                              borrando
                                ? "Segundo toque: TIRAR esta pizarra"
                                : "Tirar esta pizarra guardada"
                            }
                            className={`flex w-11 shrink-0 items-center justify-center rounded-xl border transition ${
                              borrando
                                ? "border-red-300 bg-red-50 text-red-600"
                                : "border-slate-200 bg-white text-slate-400 hover:border-red-300 hover:text-red-500"
                            }`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= CAMBIOS CON COMENTARIO (Ciclo 12 · P7) =================
          «clicar el cambio (el 8 por el 15) y escribir «minuto 73: cambio al
          jugador 8 por el 15; pasa a ocupar la posición de central…»» — la
          tarjeta sobre el tablero, igual que Guardar/Abrir. */}
      {panelCambios && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-4"
          style={{ background: "rgba(16,22,18,0.52)", backdropFilter: "blur(3px)" }}
          onClick={() => setPanelCambios(false)}
          role="presentation"
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-[18px] border border-slate-300/70 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Cambios del partido"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <ArrowLeftRight className="h-4 w-4 shrink-0 text-brand-600" />
                <div className="min-w-0">
                  <p className="text-sm font-black leading-tight text-peel">Cambios del partido</p>
                  <p className="truncate text-[10px] leading-tight text-[#6c8070]">
                    {cambios.length} anotados · el minuto sale del crono
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPanelCambios(false)}
                title="Cerrar"
                className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[62dvh] overflow-y-auto overscroll-contain px-3 py-2.5">
              {/* formulario: nuevo cambio o el que se está editando */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5" data-testid="pizarra-cambio-form">
                <p className="mb-2 text-[10px] font-black uppercase tracking-wide text-[#6c8070]">
                  {cambioEditando ? "Editar el cambio" : "Nuevo cambio — el 8 por el 15"}
                </p>
                <div className="flex items-center gap-1.5">
                  <label className="flex items-center gap-1 text-[10px] font-black text-slate-600">
                    Sale
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={cambioSale}
                      onChange={(e) => setCambioSale(parseInt(e.target.value, 10) || 0)}
                      aria-label="Dorsal que sale"
                      data-testid="pizarra-cambio-sale"
                      className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center font-mono text-[12px] font-black text-slate-800 focus:outline-none"
                    />
                  </label>
                  <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                  <label className="flex items-center gap-1 text-[10px] font-black text-slate-600">
                    Entra
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={cambioEntra}
                      onChange={(e) => setCambioEntra(parseInt(e.target.value, 10) || 0)}
                      aria-label="Dorsal que entra"
                      data-testid="pizarra-cambio-entra"
                      className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center font-mono text-[12px] font-black text-slate-800 focus:outline-none"
                    />
                  </label>
                  <label className="flex items-center gap-1 text-[10px] font-black text-slate-600">
                    Min
                    <input
                      type="number"
                      min={0}
                      max={130}
                      value={cambioMinuto}
                      onChange={(e) => setCambioMinuto(e.target.value)}
                      placeholder="—"
                      aria-label="Minuto del cambio (sale del crono)"
                      data-testid="pizarra-cambio-minuto"
                      className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center font-mono text-[12px] font-black text-slate-800 focus:outline-none"
                    />
                  </label>
                </div>
                <input
                  type="text"
                  value={cambioComentario}
                  maxLength={280}
                  onChange={(e) => setCambioComentario(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      guardarCambio();
                    }
                  }}
                  placeholder="minuto 73: el 8 pasa al central y el 16 al medio centro…"
                  aria-label="Comentario del cambio"
                  data-testid="pizarra-cambio-comentario"
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[12px] font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400">
                    {cambioComentario.length}/280 · el chip {cambioSale}↔{cambioEntra} se estampa al guardar
                  </span>
                  <div className="flex gap-1.5">
                    {cambioEditando && (
                      <button
                        type="button"
                        onClick={() => abrirFormCambio(null)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-[10px] font-black text-slate-500 transition hover:bg-slate-100"
                        data-testid="pizarra-cambio-cancel"
                      >
                        Cancelar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={guardarCambio}
                      disabled={cambioSale < 1 || cambioEntra < 1}
                      className="rounded-lg bg-brand-600 px-3 py-1.5 text-[10px] font-black text-cream transition hover:bg-brand-500 disabled:opacity-50"
                      data-testid="pizarra-cambio-guardar"
                    >
                      {cambioEditando ? "Guardar cambio" : "Anotar cambio"}
                    </button>
                  </div>
                </div>
              </div>

              {/* lista de cambios anotados */}
              {cambios.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 px-3 py-4 text-center text-[11px] italic text-slate-500" data-testid="pizarra-cambios-vacio">
                  Sin cambios anotados todavía. Los cambios son frecuentes: anótalos
                  con su minuto y lo que pasará en el campo.
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5" data-testid="pizarra-cambios-lista">
                  {cambios.map((c) => (
                    <li
                      key={c.id}
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-2"
                      data-testid={`pizarra-cambio-${c.id}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12px] font-black text-slate-800">
                          {c.minuto != null ? `${c.minuto}’ · ` : ""}{c.sale}↔{c.entra}
                        </span>
                        <span className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            onClick={() => abrirFormCambio(c)}
                            title="Clicar el cambio para escribir o corregir su comentario"
                            aria-label={`Editar el cambio ${c.sale} por ${c.entra}`}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                            data-testid="pizarra-cambio-editar"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => estamparCambio(c)}
                            title="Estampar el chip del cambio sobre el tapiz"
                            aria-label={`Estampar el chip ${c.sale}↔${c.entra}`}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-brand-600"
                            data-testid="pizarra-cambio-estampar"
                          >
                            <Stamp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => borrarCambio(c.id)}
                            title="Tirar este cambio (y su chip)"
                            aria-label={`Tirar el cambio ${c.sale} por ${c.entra}`}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-500"
                            data-testid="pizarra-cambio-borrar"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      </div>
                      {c.comentario && (
                        <p className="mt-1 text-[11px] leading-snug text-slate-600" data-testid="pizarra-cambio-texto">
                          {c.comentario}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Aviso discreto (guardada / abierta / tirada) — nunca roba un toque */}
      {aviso && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-[100] -translate-x-1/2">
          <div
            className="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black text-white shadow-2xl"
            style={{ background: "rgba(22,30,26,0.94)" }}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ background: aviso.tipo === "verde" ? "#34d399" : "#f87171" }}
            />
            {aviso.texto}
          </div>
        </div>
      )}
    </div>
  );
}
