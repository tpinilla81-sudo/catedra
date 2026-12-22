#!/usr/bin/env python3
"""PLANTILLA POWERPOINT CF MÉTODO — ESPEJO EXACTO DE LA APP (míster 22-12-2026:
«la plantilla a bajar para rellenar y subir tiene que ser igual que la app»).

Genera public/plantilla-tareas-cf-metodo.pptx: cada diapositiva replica la
pantalla NUEVA TAREA del editor — formulario a la IZQUIERDA con las MISMAS
etiquetas que la app (TÍTULO DE LA TAREA · FASE con las 9 clases del
desplegable · OBJETIVO · DESCRIPCIÓN / DEFINICIÓN DEL TRABAJO · REGLAS DE
PROVOCACIÓN · PUNTUACIÓN / EVALUACIÓN DEL ENTRENADOR · ESPACIO · TIEMPO /
DURACIÓN · JUGADORES) y a la DERECHA la pizarra verde (césped #15803d con las
líneas blancas del campo, fichas azul #1d4ed8 / roja #ef2323 y balón #f97316,
los colores reales del tapiz) partida en MOMENTO 1 = Fase 1 (posición inicial) y
MOMENTO 2 = Fase 2 (posición final + flechas de pase).

El formato sigue siendo EXACTAMENTE el que la regla 6 del prompt de extracción
(src/lib/task-pdf-import.ts) ya espera: cabecera TÍTULO/OBJETIVO/DURACIÓN/
JUGADORES/ESPACIO/FASE + viñeta de campo + líneas MOMENTO n. Así lo rellenado
en PowerPoint entra limpio por el MISMO flujo «Generar desde PDF» de la app y
sale con tarea + animación.

Uso:
  python3 scripts/gen-plantilla-pptx.py                          # asset real
  python3 scripts/gen-plantilla-pptx.py --sin-banner --salida /tmp/e2e.pptx --solo-ejemplo
      (copia para verificación e2e contra producción: ejemplo sin el banner rojo)
"""
import sys
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.enum.dml import MSO_LINE
from pptx.oxml.ns import qn

# --- tokens de la app (globals.css + pizarra-animada.tsx + task-editor.tsx) ---
PEEL = "123A20"       # texto fuerte
BRAND = "17552C"      # verde marca
BRAND600 = "1F7A3D"   # verde acción
CREAM = "F4F1E6"      # fondo del editor
CREAM2 = "FCFAF3"     # tarjetas
NAVY = "1C2B36"       # bordes/texto oscuro
GREEN_BADGE = "2A4630"  # badge «Clase: …»
CESPED = "15803D"     # césped de la pizarra
AZUL = "1D4ED8"       # ficha equipo propio
ROJO = "EF2323"       # ficha rival
NARANJA = "F97316"    # balón / cono
AMARILLO = "FACC15"   # valla
LINEA_ECRU = "C9C2A3"  # líneas de escritura
BORDE_CARD = "DCD6BE"

FUENTE = "Arial"


def rgb(hex6: str) -> RGBColor:
    return RGBColor.from_string(hex6)


def _clean(shape) -> None:
    shape.shadow.inherit = False


def add_rect(slide, x, y, w, h, fill=None, line=None, lw=1.0, radius=None, dash=None):
    shape_kind = MSO_SHAPE.ROUNDED_RECTANGLE if radius is not None else MSO_SHAPE.RECTANGLE
    sp = slide.shapes.add_shape(shape_kind, Inches(x), Inches(y), Inches(w), Inches(h))
    if radius is not None:
        try:
            sp.adjustments[0] = radius
        except Exception:
            pass
    if fill is None:
        sp.fill.background()
    else:
        sp.fill.solid()
        sp.fill.fore_color.rgb = rgb(fill)
    if line is None:
        sp.line.fill.background()
    else:
        sp.line.color.rgb = rgb(line)
        sp.line.width = Pt(lw)
        if dash:
            sp.line.dash_style = dash
    _clean(sp)
    return sp


def add_text(slide, x, y, w, h, text, size=8, bold=False, color=NAVY,
             align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, italic=False, wrap=True):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = wrap
    tf.vertical_anchor = anchor
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    lines = text.split("\n")
    for i, ln in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        r = p.add_run()
        r.text = ln
        r.font.name = FUENTE
        r.font.size = Pt(size)
        r.font.bold = bold
        r.font.italic = italic
        r.font.color.rgb = rgb(color)
    _clean(tb)
    return tb


def add_shape_text(sp, text, size=8, bold=True, color="FFFFFF"):
    tf = sp.text_frame
    tf.word_wrap = False
    tf.margin_left = Pt(2)
    tf.margin_right = Pt(2)
    tf.margin_top = Pt(0)
    tf.margin_bottom = Pt(0)
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = text
    r.font.name = FUENTE
    r.font.size = Pt(size)
    r.font.bold = bold
    r.font.color.rgb = rgb(color)


def add_arrow(slide, x1, y1, x2, y2, color=NAVY, w_pt=1.75, dash=None, head=True):
    ln = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    ln.line.color.rgb = rgb(color)
    ln.line.width = Pt(w_pt)
    if dash:
        ln.line.dash_style = dash
    if head:
        ln_el = ln.line._get_or_add_ln()
        tail = ln_el.find(qn("a:tailEnd"))
        if tail is None:
            tail = ln_el.makeelement(qn("a:tailEnd"), {})
            ln_el.append(tail)
        tail.set("type", "arrow")
        tail.set("w", "med")
        tail.set("len", "med")
    _clean(ln)
    return ln


def ficha(slide, cx, cy, num, eq="propia", d=0.30):
    """Ficha de jugador como en el tapiz: círculo azul/rojo con borde oscuro y dorsal blanco."""
    color = AZUL if eq == "propia" else ROJO
    sp = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(cx - d / 2), Inches(cy - d / 2), Inches(d), Inches(d))
    sp.fill.solid()
    sp.fill.fore_color.rgb = rgb(color)
    sp.line.color.rgb = rgb("0F172A")
    sp.line.width = Pt(1.25)
    add_shape_text(sp, str(num), size=8, bold=True, color="FFFFFF")
    _clean(sp)
    return sp


def balon(slide, cx, cy, d=0.20):
    sp = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(cx - d / 2), Inches(cy - d / 2), Inches(d), Inches(d))
    sp.fill.solid()
    sp.fill.fore_color.rgb = rgb(NARANJA)
    sp.line.color.rgb = rgb("0F172A")
    sp.line.width = Pt(1.0)
    _clean(sp)
    return sp


def cono(slide, cx, cy, w=0.22, h=0.20):
    sp = slide.shapes.add_shape(MSO_SHAPE.ISOSCELES_TRIANGLE, Inches(cx - w / 2), Inches(cy - h / 2), Inches(w), Inches(h))
    sp.fill.solid()
    sp.fill.fore_color.rgb = rgb(NARANJA)
    sp.line.color.rgb = rgb("0F172A")
    sp.line.width = Pt(1.0)
    _clean(sp)
    return sp


def valla(slide, cx, cy, w=0.34, h=0.14):
    sp = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(cx - w / 2), Inches(cy - h / 2), Inches(w), Inches(h))
    sp.fill.solid()
    sp.fill.fore_color.rgb = rgb(AMARILLO)
    sp.line.color.rgb = rgb("0F172A")
    sp.line.width = Pt(1.0)
    _clean(sp)
    return sp


def porteria(slide, cx, cy, w=0.12, h=0.30):
    sp = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(cx - w / 2), Inches(cy - h / 2), Inches(w), Inches(h))
    sp.fill.solid()
    sp.fill.fore_color.rgb = rgb("FFFFFF")
    sp.line.color.rgb = rgb("0F172A")
    sp.line.width = Pt(0.75)
    _clean(sp)
    return sp


def checkbox(slide, x, y, label, checked=False, size=7.5):
    box = add_rect(slide, x, y, 0.14, 0.14, fill=BRAND600 if checked else "FFFFFF", line=NAVY, lw=1.0, radius=0.15)
    if checked:
        add_shape_text(box, "✓", size=7.5, bold=True, color="FFFFFF")
    add_text(slide, x + 0.19, y - 0.015, 1.28, 0.18, label, size=size, bold=False, color=NAVY)
    return box


def campo(slide, x, y, w, h, with_balon_flechas_hint=True):
    """Viñeta de campo verde con las líneas blancas del tapiz (borde, medio campo,
    círculo central, áreas y porterías) + «Ataque →» arriba a la derecha."""
    add_rect(slide, x, y, w, h, fill=CESPED, line="0F172A", lw=1.0, radius=0.03)
    li = "FFFFFF"
    lw = 1.4
    inset = 0.13
    ix, iy, iw, ih = x + inset, y + inset, w - 2 * inset, h - 2 * inset
    # borde del campo
    add_rect(slide, ix, iy, iw, 0.016, fill=li)
    add_rect(slide, ix, iy + ih - 0.016, iw, 0.016, fill=li)
    add_rect(slide, ix, iy, 0.016, ih, fill=li)
    add_rect(slide, ix + iw - 0.016, iy, 0.016, ih, fill=li)
    # medio campo + círculo central
    add_rect(slide, ix + iw / 2 - 0.008, iy, 0.016, ih, fill=li)
    circ = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(ix + iw / 2 - 0.36), Inches(iy + ih / 2 - 0.36), Inches(0.72), Inches(0.72))
    circ.fill.background()
    circ.line.color.rgb = rgb(li)
    circ.line.width = Pt(lw)
    _clean(circ)
    # áreas
    area_w, area_h = 0.62, ih * 0.52
    for ax in (ix + 0.02, ix + iw - area_w - 0.02):
        ar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(ax), Inches(iy + (ih - area_h) / 2), Inches(area_w), Inches(area_h))
        ar.fill.background()
        ar.line.color.rgb = rgb(li)
        ar.line.width = Pt(lw)
        _clean(ar)
    # porterías pegadas al borde
    porteria(slide, x + 0.05, y + h / 2)
    porteria(slide, x + w - 0.05, y + h / 2)
    if with_balon_flechas_hint:
        add_text(slide, x + w - 1.05, y + 0.06, 0.95, 0.22, "Ataque →", size=8, bold=True, color="FFFFFF", align=PP_ALIGN.RIGHT)


NOTAS = """PLANTILLA CF MÉTODO — CÓMO USARLA (esta nota NO se exporta al PDF)

1. UNA tarea por diapositiva: duplica una diapositiva en blanco (botón derecho sobre ella → Duplicar) para cada tarea que quieras subir.
2. Rellena la IZQUIERDA con los mismos campos que la app: Título de la tarea, Fase (marca UNA casilla), Objetivo, Descripción / Definición del trabajo, Reglas de provocación, Puntuación / Evaluación del entrenador y Espacio (Largo × Ancho), Tiempo y Jugadores.
3. Dibuja en la DERECHA como en la pizarra de la app: MOMENTO 1 = posición inicial (Fase 1) y MOMENTO 2 = posición final (Fase 2). Fichas AZULES = tu equipo (pon el número si quieres), fichas ROJAS = rival, balón NARANJA junto al jugador que lo porta, y FLECHAS para los pases (una flecha va de la ficha de un jugador a la ficha de OTRO jugador; el movimiento de cada jugador lo anima la app sola entre MOMENTO 1 y MOMENTO 2; flecha discontinua = conducción). Ataque siempre hacia la DERECHA.
4. ¿Necesitas más momentos? Copia un campo verde arriba y renómbralo MOMENTO 3, MOMENTO 4… (máximo 8 por tarea).
5. Borra la diapositiva de ejemplo (y las que no uses): deja SOLO tus tareas.
6. Exporta a PDF: Archivo → Guardar como → PDF.
7. En la app: NUEVA TAREA → Generar desde PDF → sube ese PDF. La IA leerá cada diapositiva como UNA tarea y generará la tarea CON SU ANIMACIÓN en la pizarra del editor.
8. No cambies las etiquetas de los campos (TÍTULO, OBJETIVO, FASE, ESPACIO, TIEMPO, JUGADORES, MOMENTO n): son las que la IA reconoce."""


def set_notes(slide, text):
    slide.notes_slide.notes_text_frame.text = text


def cabecera(slide, clase_texto, y=0.0):
    add_text(slide, 0.35, 0.10, 3.1, 0.42, "NUEVA TAREA", size=19, bold=True, color=PEEL)
    pill = add_rect(slide, 3.55, 0.17, 3.05, 0.32, fill=GREEN_BADGE, radius=0.5)
    add_shape_text(pill, f"Clase: {clase_texto}", size=10, bold=True, color="FFFFFF")
    pill2 = add_rect(slide, 8.95, 0.17, 4.03, 0.32, fill=BRAND600, radius=0.5)
    add_shape_text(pill2, "PLANTILLA CF MÉTODO · 1 DIAPOSITIVA = 1 TAREA", size=9, bold=True, color="FFFFFF")
    add_rect(slide, 0.35, 0.58, 12.63, 0.014, fill=NAVY)


def columna_formulario(slide, y0, h_card, ejemplo=None):
    """Tarjeta izquierda — MISMOS campos que el formulario de la app."""
    add_rect(slide, 0.35, y0, 4.85, h_card, fill=CREAM2, line=NAVY, lw=1.25, radius=0.045)
    lx, lw = 0.55, 4.42
    lab = dict(size=8, bold=True, color=NAVY)

    def linea_escritura(y, w=None):
        add_rect(slide, lx, y, w or lw, 0.016, fill=LINEA_ECRU)

    def texto_relleno(y_linea, text, size=9.5):
        add_text(slide, lx, y_linea - 0.24, lw, 0.24, text, size=size, bold=True, color=PEEL, anchor=MSO_ANCHOR.BOTTOM)

    # TÍTULO
    add_text(slide, lx, y0 + 0.12, lw, 0.18, "TÍTULO DE LA TAREA", **lab)
    linea_escritura(y0 + 0.48)
    if ejemplo:
        texto_relleno(y0 + 0.48, ejemplo["titulo"], size=10.5)

    # FASE (casillas = las 9 clases del desplegable de la app)
    add_text(slide, lx, y0 + 0.64, lw, 0.18, "FASE (CLASE / TIPO DE TAREA — marca una)", **lab)
    clases = ["Activación", "Fase Ofensiva", "Transición Ofensiva",
              "Fase Defensiva", "Transición Defensiva", "Rondos",
              "SSG (juegos reducidos)", "Partidos Condicionados", "Balón Parado (ABP)"]
    cols = [lx, lx + 1.52, lx + 2.94]
    filas = [y0 + 0.92, y0 + 1.14, y0 + 1.36]
    marcada = ejemplo.get("fase") if ejemplo else None
    for i, c in enumerate(clases):
        checkbox(slide, cols[i // 3], filas[i % 3], c, checked=(c == marcada), size=7.5)

    # OBJETIVO
    add_text(slide, lx, y0 + 1.66, lw, 0.18, "OBJETIVO", **lab)
    linea_escritura(y0 + 1.98)
    linea_escritura(y0 + 2.20)
    if ejemplo:
        texto_relleno(y0 + 1.98, ejemplo["objetivo"], size=8.5)

    # DESCRIPCIÓN
    add_text(slide, lx, y0 + 2.42, lw, 0.18, "DESCRIPCIÓN / DEFINICIÓN DEL TRABAJO", **lab)
    for k, yy in enumerate([y0 + 2.74, y0 + 2.96, y0 + 3.18]):
        linea_escritura(yy)
        if ejemplo and k < len(ejemplo["descripcion"]) - 1:
            texto_relleno(yy, ejemplo["descripcion"][k], size=8)
    if ejemplo:
        texto_relleno(y0 + 3.18, ejemplo["descripcion"][-1], size=8)

    # REGLAS DE PROVOCACIÓN
    add_text(slide, lx, y0 + 3.40, lw, 0.18, "REGLAS DE PROVOCACIÓN", **lab)
    add_text(slide, lx + 1.85, y0 + 3.40, lw - 1.85, 0.18, "ej. «robo en 5s = gol vale doble»", size=7, italic=True, color="6C8070")
    for k, yy in enumerate([y0 + 3.72, y0 + 3.94]):
        linea_escritura(yy)
        if ejemplo and k < len(ejemplo["reglas"]):
            texto_relleno(yy, ejemplo["reglas"][k], size=8)

    # PUNTUACIÓN / EVALUACIÓN
    add_text(slide, lx, y0 + 4.16, lw, 0.18, "PUNTUACIÓN / EVALUACIÓN DEL ENTRENADOR", **lab)
    linea_escritura(y0 + 4.48)
    if ejemplo:
        texto_relleno(y0 + 4.48, ejemplo["evaluacion"], size=8)

    # mini-casillas ESPACIO / TIEMPO / JUGADORES
    my, mh = y0 + 4.78, 1.18
    add_rect(slide, lx, my, 1.70, mh, fill="FFFFFF", line=BORDE_CARD, lw=1.0, radius=0.10)
    add_text(slide, lx + 0.10, my + 0.08, 1.50, 0.16, "ESPACIO (M)", **{**lab, "size": 7.5})
    add_text(slide, lx + 0.10, my + 0.36, 0.44, 0.16, "Largo", size=7.5)
    add_rect(slide, lx + 0.54, my + 0.50, 0.66, 0.014, fill=LINEA_ECRU)
    add_text(slide, lx + 0.10, my + 0.72, 0.44, 0.16, "Ancho", size=7.5)
    add_rect(slide, lx + 0.54, my + 0.86, 0.66, 0.014, fill=LINEA_ECRU)
    if ejemplo:
        add_text(slide, lx + 0.56, my + 0.34, 0.62, 0.16, str(ejemplo["largo"]), size=8, bold=True, color=PEEL)
        add_text(slide, lx + 0.56, my + 0.70, 0.62, 0.16, str(ejemplo["ancho"]), size=8, bold=True, color=PEEL)

    add_rect(slide, lx + 1.84, my, 1.20, mh, fill="FFFFFF", line=BORDE_CARD, lw=1.0, radius=0.10)
    add_text(slide, lx + 1.94, my + 0.08, 1.04, 0.30, "TIEMPO /\nDURACIÓN (MIN)", **{**lab, "size": 7.5})
    add_rect(slide, lx + 1.94, my + 0.86, 0.70, 0.014, fill=LINEA_ECRU)
    if ejemplo:
        add_text(slide, lx + 1.96, my + 0.70, 0.50, 0.16, str(ejemplo["tiempo"]), size=8, bold=True, color=PEEL)

    add_rect(slide, lx + 3.18, my, 1.24, mh, fill="FFFFFF", line=BORDE_CARD, lw=1.0, radius=0.10)
    add_text(slide, lx + 3.28, my + 0.08, 1.08, 0.16, "JUGADORES", **{**lab, "size": 7.5})
    add_text(slide, lx + 3.28, my + 0.24, 1.08, 0.14, "total (ej. 6v6)", size=6.5, italic=True, color="6C8070")
    add_rect(slide, lx + 3.28, my + 0.86, 0.70, 0.014, fill=LINEA_ECRU)
    if ejemplo:
        add_text(slide, lx + 3.30, my + 0.70, 0.50, 0.16, str(ejemplo["jugadores"]), size=8, bold=True, color=PEEL)


def columna_pizarra(slide, y0, h_campo, con_hint_y=None):
    """Dos viñetas de campo verde MOMENTO 1 / MOMENTO 2 (Fase 1 / Fase 2 de la pizarra)."""
    px, pw = 5.45, 7.53
    for idx, (chip, sub) in enumerate([
        ("MOMENTO 1", "FASE 1 · POSICIÓN INICIAL"),
        ("MOMENTO 2", "FASE 2 · POSICIÓN FINAL + FLECHAS DE PASE"),
    ]):
        cy = y0 + idx * (h_campo + 0.58)
        pill = add_rect(slide, px, cy, 1.42, 0.26, fill=GREEN_BADGE, radius=0.5)
        add_shape_text(pill, chip, size=9, bold=True, color="FFFFFF")
        add_text(slide, px + 1.55, cy + 0.03, 4.6, 0.2, sub, size=8, bold=True, color=NAVY)
        add_text(slide, px + pw - 2.6, cy + 0.03, 2.6, 0.2, "dibuja aquí encima", size=7, italic=True, color="6C8070", align=PP_ALIGN.RIGHT)
        campo(slide, px, cy + 0.32, pw, h_campo)
    hy = con_hint_y if con_hint_y is not None else y0 + 2 * h_campo + 0.96
    add_text(slide, px, hy, pw, 0.2, "¿Necesitas más momentos? Copia un campo verde y renómbralo MOMENTO 3, MOMENTO 4… (máx. 8 por tarea)", size=7.5, italic=True, color="6C8070")
    leyenda(slide, px, hy + 0.26, pw, 0.70)


def leyenda(slide, x, y, w, h):
    """Barra de leyenda con los MISMOS colores y material que la barra de herramientas de la app."""
    add_rect(slide, x, y, w, h, fill=CREAM2, line=BORDE_CARD, lw=1.0, radius=0.10)
    cy1 = y + 0.22
    ficha(slide, x + 0.18, cy1, "", eq="propia", d=0.20)
    add_text(slide, x + 0.33, cy1 - 0.09, 1.42, 0.18, "azul = jugador propio", size=7)
    ficha(slide, x + 1.95, cy1, "", eq="rival", d=0.20)
    add_text(slide, x + 2.10, cy1 - 0.09, 0.80, 0.18, "rojo = rival", size=7)
    balon(slide, x + 3.05, cy1, d=0.17)
    add_text(slide, x + 3.20, cy1 - 0.09, 0.45, 0.18, "balón", size=7)
    add_arrow(slide, x + 3.80, cy1, x + 4.20, cy1, color=NAVY, w_pt=1.75)
    add_text(slide, x + 4.26, cy1 - 0.09, 1.62, 0.18, "flecha = pase / desplazamiento", size=7)
    add_arrow(slide, x + 5.95, cy1, x + 6.35, cy1, color=NAVY, w_pt=1.75, dash=MSO_LINE.DASH)
    add_text(slide, x + 6.41, cy1 - 0.09, 1.12, 0.18, "discontinua = conducción", size=7)
    cy2 = y + 0.54
    cono(slide, x + 0.18, cy2)
    add_text(slide, x + 0.33, cy2 - 0.09, 0.45, 0.18, "cono", size=7)
    valla(slide, x + 0.95, cy2)
    add_text(slide, x + 1.17, cy2 - 0.09, 0.45, 0.18, "valla", size=7)
    porteria(slide, x + 1.80, cy2, h=0.22)
    add_text(slide, x + 1.95, cy2 - 0.09, 0.62, 0.18, "portería", size=7)
    add_text(slide, x + 2.65, cy2 - 0.09, w - 2.75, 0.18, "· el mismo material que la barra de herramientas de la app — colócalo donde quieras sobre el campo", size=7, italic=True, color="6C8070")


EJEMPLO = {
    "titulo": "«Salida de balón 4+3 bajo presión media»",
    "fase": "Fase Ofensiva",
    "objetivo": "Progresar superando la presión media del rival.",
    "descripcion": [
        "Portero + 4 salen frente a 3 rivales que presionan a media altura.",
        "El portero abre al 4 y se progresa con pases al lado libre.",
        "Si roban, los rivales atacan la portería contraria en 10 segundos.",
    ],
    "reglas": ["Robo en 5 s = gol vale doble", "Máximo 2 toques en la salida"],
    "evaluacion": "Ángulos de pase > 45°",
    "largo": 35,
    "ancho": 25,
    "tiempo": 20,
    "jugadores": 8,
}


def dibujar_ejemplo(slide, y0, h_campo):
    """Fichas y flechas del ejemplo (los colores del tapiz: azul propio, rojo rival, balón naranja)."""
    px, pw = 5.45, 7.53
    f1y = y0 + 0.32
    f2y = y0 + h_campo + 0.58 + 0.32

    def px_x(fx, fx_pct):
        return fx + pw * fx_pct / 100.0

    def py_x(fy, fy_pct, fh):
        return fy + fh * fy_pct / 100.0

    fh = h_campo
    # MOMENTO 1 — disposición inicial, balón con el portero
    m1 = {
        "1": (6, 50), "4": (26, 28), "6": (22, 72), "8": (44, 50),
        "r5": (60, 38), "r7": (60, 66), "r10": (76, 50),
    }
    for pid, (fx, fy) in m1.items():
        eq = "rival" if pid.startswith("r") else "propia"
        num = pid.lstrip("r")
        ficha(slide, px_x(px, fx), py_x(f1y, fy, fh), num, eq=eq)
    balon(slide, px_x(px, 6) + 0.21, py_x(f1y, 50, fh))
    add_arrow(slide, px_x(px, 9), py_x(f1y, 54, fh), px_x(px, 23), py_x(f1y, 31, fh), color="FFFFFF", w_pt=2.0)
    add_text(slide, px + 0.12, f1y + fh - 0.26, 1.9, 0.2, "pase 1 → 4 · balón: portero", size=7, bold=True, color="FFFFFF")

    # MOMENTO 2 — posición final, balón con el 8 tras el pase 4→8
    m2 = {
        "1": (8, 50), "4": (32, 36), "6": (26, 76), "8": (66, 26),
        "r5": (64, 42), "r7": (62, 70), "r10": (80, 52),
    }
    for pid, (fx, fy) in m2.items():
        eq = "rival" if pid.startswith("r") else "propia"
        num = pid.lstrip("r")
        ficha(slide, px_x(px, fx), py_x(f2y, fy, fh), num, eq=eq)
    balon(slide, px_x(px, 66) + 0.21, py_x(f2y, 26, fh))
    add_arrow(slide, px_x(px, 34), py_x(f2y, 38, fh), px_x(px, 62), py_x(f2y, 28, fh), color="FFFFFF", w_pt=2.0)
    add_text(slide, px + 0.12, f2y + fh - 0.26, 2.6, 0.2, "pase 4 → 8 (flecha blanca)", size=7, bold=True, color="FFFFFF")


def build(salida, sin_banner=False, solo_ejemplo=False):
    prs = Presentation()
    prs.slide_width = Emu(12192000)   # 16:9 (13,333 in)
    prs.slide_height = Emu(6858000)   # 7,5 in
    blank = prs.slide_layouts[6]

    def nueva_slide():
        return prs.slides.add_slide(blank)

    # --- diapositiva 1: EJEMPLO rellenado con la tarea de la propia app ---
    s1 = nueva_slide()
    add_rect(s1, 0, 0, 13.333, 7.5, fill=CREAM)
    cabecera(s1, "FASE OFENSIVA")
    y0 = 0.78 if sin_banner else 1.04
    if not sin_banner:
        banner = add_rect(s1, 0.35, 0.66, 12.63, 0.30, fill=ROJO, radius=0.3)
        add_shape_text(banner, "BORRA ESTA DIAPOSITIVA ANTES DE EXPORTAR A PDF — es solo un ejemplo rellenado", size=9.5, bold=True, color="FFFFFF")
    h_campo_ej = 2.38 if sin_banner else 2.26
    h_card_ej = 6.32 if sin_banner else 6.06
    y_pizarra = 0.78 if sin_banner else 1.00
    columna_formulario(s1, y0, h_card_ej, ejemplo=EJEMPLO)
    columna_pizarra(s1, y_pizarra, h_campo_ej)
    dibujar_ejemplo(s1, y_pizarra, h_campo_ej)
    set_notes(s1, NOTAS)

    if not solo_ejemplo:
        # --- diapositivas 2-4: plantilla EN BLANCO (igual layout, sin ejemplo) ---
        for _ in range(3):
            sb = nueva_slide()
            add_rect(sb, 0, 0, 13.333, 7.5, fill=CREAM)
            cabecera(sb, "____________")
            columna_formulario(sb, 0.78, 6.32)
            columna_pizarra(sb, 0.78, 2.38)
            set_notes(sb, NOTAS)

    prs.save(salida)
    print(f"OK → {salida}")


if __name__ == "__main__":
    args = sys.argv[1:]
    sin_banner = "--sin-banner" in args
    solo_ejemplo = "--solo-ejemplo" in args
    salida = "public/plantilla-tareas-cf-metodo.pptx"
    if "--salida" in args:
        salida = args[args.index("--salida") + 1]
    build(salida, sin_banner=sin_banner, solo_ejemplo=solo_ejemplo)
