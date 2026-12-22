// ============================================================================
// FÍSICA DE LA PIZARRA TÁCTICA — imanes que NUNCA se superponen
// ----------------------------------------------------------------------------
// Petición del míster 23-12-2026 (6ª vuelta): «la pizarra táctica: que las
// fichas no se puedan superponer, que sea real, que puedan como golpear y
// desplazar las otras, igualmente el balón».
//
// Como en una pizarra metálica de verdad, cada imán es un cuerpo rígido:
//   · Al arrastrar un imán, los demás SE APARTAN: el que recibe el golpe se
//     desplaza fuera del camino y, si tropieza con otro, lo empuja a él
//     (cadena de empuje, como imanes reales deslizándose por el tablero).
//   · Si la cadena queda atascada contra el borde, el imán agarrado CEDE lo
//     mínimo — la mano no puede atravesar una pared de fichas apoyada en la
//     pared de la pizarra.
//   · El BALÓN se comporta igual: cuando una ficha lo golpea, se desplaza.
//   · Colocar una ficha nueva con la herramienta Fichas también aparta a las
//     vecinas: dos imanes no pueden ocupar el mismo sitio.
//   · Al ABRIR una pizarra guardada (quizá con solapes de antes de la
//     física), los imanes se acomodan para quedar limpios, sin solapes.
//
// Todo es UNA función pura y DETERMINISTA (misma entrada → misma salida, sin
// azar): los escenarios reales se verifican en scripts/qa-pizarra-fisica.ts.
//
// ESPACIO DE TRABAJO: unidades de campo 100 × 62 (el tapiz es 100 de ancho y
// 62 de alto; 1 unidad mide EXACTAMENTE lo mismo en ambos ejes porque el
// tapiz es aspect-[100/62]). En el componente, Iman.x es % del ancho (igual
// a la coordenada de campo) e Iman.y es % del ALTO → se convierte con
// aCampoY()/aPctAlto(). Los radios: TAM_JUGADOR y TAM_BALON son % del ancho
// → radio = TAM/2 en unidades de campo.
// ============================================================================

export const CAMPO_ALTO = 62; // unidades de campo de alto del tapiz

export type PiezaFisica = {
  id: string;
  r: number; // radio del imán, en unidades de campo
  fx: number; // 0..100 horizontal
  fy: number; // 0..62 vertical
};

export type PosicionFisica = { fx: number; fy: number };

/** % del alto (0..100) → unidades de campo verticales (0..62). */
export const aCampoY = (yPct: number): number => (yPct / 100) * CAMPO_ALTO;

/** Unidades de campo verticales (0..62) → % del alto (0..100). */
export const aPctAlto = (fy: number): number => (fy / CAMPO_ALTO) * 100;

/** Recorta al borde: un imán nunca sale del tapiz. */
export function clampBorde(fx: number, fy: number, r: number): PosicionFisica {
  return {
    fx: Math.min(100 - r, Math.max(r, fx)),
    fy: Math.min(CAMPO_ALTO - r, Math.max(r, fy)),
  };
}

const EPS = 1e-6;

/** ¿Los discos de dos piezas se tocan o se solapan? */
export function seSolapan(a: PiezaFisica, b: PiezaFisica): boolean {
  return Math.hypot(a.fx - b.fx, a.fy - b.fy) < a.r + b.r - EPS;
}

/**
 * Resuelve TODOS los choques y devuelve la posición RESULTANTE de cada pieza.
 *
 * @param idArrastrada la pieza que sigue al dedo: manda (empuja a las demás
 *   con todo su peso) y solo retrocede ella si la cadena que empuja queda
 *   atascada contra el borde. `null` = acomodar todas por igual (al abrir
 *   una pizarra guardada).
 * @param destino posición deseada para la arrastrada, en unidades de campo
 *   (se recorta al borde). Ignorada si idArrastrada es null.
 * @param piezas todas las piezas del tablero con su radio y posición actual.
 * @returns la MISMA lista de piezas con fx/fy corregidos (sin solapes y
 *   siempre dentro del tapiz).
 */
export function resolverChoques(
  idArrastrada: string | null,
  destino: PosicionFisica | null,
  piezas: PiezaFisica[],
  iteraciones = 40, // la relajación por parejas converge geométricamente: con 40 pasadas el residuo es ~1e-12 (invisible y por debajo del EPS de «sin solapes»)
): Array<PiezaFisica> {
  const pos = new Map<string, PosicionFisica>();
  for (const p of piezas) pos.set(p.id, { fx: p.fx, fy: p.fy });
  if (!piezas.length) return [];

  if (idArrastrada && destino) {
    const r = piezas.find((p) => p.id === idArrastrada)?.r ?? 1;
    pos.set(idArrastrada, clampBorde(destino.fx, destino.fy, r));
  }

  const esArrastrada = (id: string) => id === idArrastrada;

  // Fase A — EMPUJE: cada par solapado se aparta por la línea de centros.
  // La arrastrada no se mueve aquí (manda); las libres reparten a medias,
  // que es como se comprime una cadena de imanes deslizándose.
  const empujar = (): boolean => {
    let movio = false;
    for (let i = 0; i < piezas.length; i++) {
      for (let j = i + 1; j < piezas.length; j++) {
        const a = piezas[i];
        const b = piezas[j];
        const pa = pos.get(a.id)!;
        const pb = pos.get(b.id)!;
        let dx = pa.fx - pb.fx;
        let dy = pa.fy - pb.fy;
        let dist = Math.hypot(dx, dy);
        const objetivo = a.r + b.r;
        if (dist >= objetivo - EPS) continue;
        movio = true;
        if (dist < EPS) {
          // Centros coincidentes (imposible en la práctica): separación
          // determinista horizontal, cada pieza la mitad de su diámetro.
          if (esArrastrada(a.id) || esArrastrada(b.id)) {
            const otra = esArrastrada(a.id) ? b : a;
            const q = clampBorde(pb.fx + objetivo * 0.5, pb.fy, otra.r);
            pos.set(otra.id, q);
          } else {
            pos.set(a.id, clampBorde(pa.fx + a.r, pa.fy, a.r));
            pos.set(b.id, clampBorde(pb.fx - b.r, pb.fy, b.r));
          }
          continue;
        }
        dx /= dist;
        dy /= dist;
        const solape = objetivo - dist;
        if (esArrastrada(b.id)) {
          // a recibe TODO el empuje y se ALEJA de la arrastrada (b manda).
          // dx,dy apunta de b hacia a: a sigue esa dirección.
          pos.set(a.id, clampBorde(pa.fx + dx * solape, pa.fy + dy * solape, a.r));
        } else if (esArrastrada(a.id)) {
          // b recibe TODO el empuje y se ALEJA de la arrastrada:
          // b va en dirección contraria (de a hacia b es -dx,-dy).
          pos.set(b.id, clampBorde(pb.fx - dx * solape, pb.fy - dy * solape, b.r));
        } else {
          // Dos libres: medias cada una (cadena que se comprime).
          pos.set(a.id, clampBorde(pa.fx + dx * solape * 0.5, pa.fy + dy * solape * 0.5, a.r));
          pos.set(b.id, clampBorde(pb.fx - dx * solape * 0.5, pb.fy - dy * solape * 0.5, b.r));
        }
      }
    }
    return movio;
  };

  // Fase B — CEDER: si la arrastrada sigue solapada (pared atascada contra
  // el borde), es ELLA la que retrocede lo mínimo, como la mano que no puede
  // atravesar. Elige el solape más profundo y retrocede justo para no tocar.
  const ceder = (): boolean => {
    if (!idArrastrada) return false;
    const arrastrada = piezas.find((p) => p.id === idArrastrada);
    if (!arrastrada) return false;
    const pa = pos.get(idArrastrada)!;
    let peor: { dx: number; dy: number; solape: number } | null = null;
    for (const p of piezas) {
      if (p.id === idArrastrada) continue;
      const pb = pos.get(p.id)!;
      let dx = pa.fx - pb.fx;
      let dy = pa.fy - pb.fy;
      const dist = Math.hypot(dx, dy);
      const solape = arrastrada.r + p.r - dist;
      if (solape <= EPS) continue;
      if (dist < EPS) {
        dx = -1;
        dy = 0;
      } else {
        dx /= dist;
        dy /= dist;
      }
      if (!peor || solape > peor.solape) peor = { dx, dy, solape };
    }
    if (!peor) return false;
    pos.set(
      idArrastrada,
      clampBorde(
        pa.fx + peor.dx * (peor.solape + EPS),
        pa.fy + peor.dy * (peor.solape + EPS),
        arrastrada.r,
      ),
    );
    return true;
  };

  // Rondas: empuje hasta quieto + una cesión si hace falta. Al terminar cada
  // ronda sin cesión, el tablero queda limpio (nada solapado, nada fuera).
  for (let ronda = 0; ronda < 4; ronda++) {
    for (let it = 0; it < iteraciones; it++) {
      if (!empujar()) break;
    }
    if (!ceder()) break;
  }
  // Último pase de seguridad (p. ej. la cesión final rozó a una vecina).
  for (let it = 0; it < iteraciones; it++) {
    if (!empujar()) break;
  }

  return piezas.map((p) => ({ ...p, ...(pos.get(p.id)!) }));
}
