#!/usr/bin/env python3
# ============================================================================
# VERIFICACIÓN DE PRODUCCIÓN (solo lectura + análisis sin persistir)
# https://catedra-sooty.vercel.app
# ----------------------------------------------------------------------------
# 1. Login NextAuth del míster demo (mister@cfmetodo.es / metodo2025).
# 2. SALUD: /api/tasks/import-pdf responde (400 sin archivo = ruta viva),
#    GET /api/calendar/events dice si el CALENDARIO YA ESTÁ desplegado
#    (404 = aún no, 200 = Autopilot aplicado con la migración).
# 3. E2E GEMINI: genera un PDF de tarea (reportlab, cabecera CF Método +
#    campo dibujado + 2 MOMENTOS + flecha de pase), lo manda a
#    /api/tasks/import-pdf e imprime la ANIMACIÓN extraída (fotogramas,
#    fichas, balón, flechas) — la IA debe devolver animacion != null.
#    Ese endpoint ANALIZA y NO escribe en la base.
# 4. E2E CALENDARIO (solo tras el despliegue): POST del mismo motor contra
#    /api/calendar/import-pdf con un PDF de calendario real — CREA filas en
#    producción, así que por defecto SOLO se prueba la pantalla de guardia
#    (--calendario-e2e lo permite explícitamente).
# Uso: python3 scripts/verify-prod-gemini.py [--calendario-e2e]
# ============================================================================
import json
import sys
import time
import http.cookiejar
import urllib.error
import urllib.parse
import urllib.request

BASE = "https://catedra-sooty.vercel.app"
EMAIL = "mister@cfmetodo.es"
PASSWORD = "metodo2025"

QUERER_CALENDARIO_E2E = "--calendario-e2e" in sys.argv

fallos = []
def check(cond, label):
    print(("OK  " if cond else "FAIL") + " " + label)
    if not cond:
        fallos.append(label)

jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))

def pedir(url, data=None, headers=None, method=None):
    req = urllib.request.Request(BASE + url, data=data, headers=headers or {}, method=method)
    try:
        res = opener.open(req, timeout=120)
        return res.status, res.read(), res.headers
    except urllib.error.HTTPError as e:
        return e.code, e.read(), e.headers

# ---------- 1. LOGIN ----------
print("== LOGIN ==")
status, body, _ = pedir("/api/auth/csrf")
csrf = json.loads(body.decode())["csrfToken"]
form = urllib.parse.urlencode({
    "csrfToken": csrf,
    "email": EMAIL,
    "password": PASSWORD,
    "callbackUrl": BASE + "/dashboard",
    "json": "true",
}).encode()
status, body, _ = pedir("/api/auth/callback/credentials", data=form,
                        headers={"Content-Type": "application/x-www-form-urlencoded"}, method="POST")
check(status in (200, 302), f"login NextAuth (HTTP {status})")
sesion = any("session" in c.name.lower() or "token" in c.name.lower() for c in jar)
check(sesion, "cookie de sesión de producción recibida")

# ---------- 2. SALUD DE LAS RUTAS ----------
print("\n== SALUD ==")
status, body, _ = pedir("/api/tasks/import-pdf", data=b"", method="POST")
check(status == 400, f"importador de tareas vivo (400 sin archivo, recibido {status})")

status, body, _ = pedir("/api/calendar/events")
calendario_desplegado = status == 200
check(calendario_desplegado, f"calendario de temporada desplegado (GET /api/calendar/events → {status})")
if calendario_desplegado:
    eventos = json.loads(body.decode())
    n = len(eventos.get("eventos", []))
    print(f"     · la ventana emergente ya tiene {n} evento(s) en el equipo activo")
elif status == 404:
    print("     · aún 404: el Autopilot no ha desplegado el calendario todavía")

# ---------- 3. PDF DE TAREA CON DIBUJO (reportlab) ----------
print("\n== E2E GEMINI · TAREA CON ANIMACIÓN ==")
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas as canvas_mod
import io

buf = io.BytesIO()
c = canvas_mod.Canvas(buf, pagesize=A4)
W, H = A4

def campo(x, y, w, h):
    c.setFillColorRGB(0.08, 0.5, 0.24)
    c.rect(x, y, w, h, fill=1, stroke=0)
    c.setStrokeColorRGB(1, 1, 1)
    c.setLineWidth(1.2)
    c.rect(x + 2, y + 2, w - 4, h - 4)
    c.line(x + w / 2, y + 2, x + w / 2, y + h - 2)
    c.circle(x + w / 2, y + h / 2, 8, stroke=1, fill=0)

def ficha(x, y, azul=True, num=""):
    c.setFillColorRGB(0.11, 0.31, 0.85) if azul else c.setFillColorRGB(0.94, 0.14, 0.14)
    c.circle(x, y, 5, fill=1, stroke=0)
    if num:
        c.setFillColorRGB(1, 1, 1)
        c.setFont("Helvetica-Bold", 4)
        c.drawCentredString(x, y - 1.4, num)

def flecha(x1, y1, x2, y2):
    import math
    c.setStrokeColorRGB(1, 1, 1)
    c.setLineWidth(1.4)
    c.line(x1, y1, x2, y2)
    ang = math.atan2(y2 - y1, x2 - x1)
    L = 6
    p = c.beginPath()
    p.moveTo(x2, y2)
    p.lineTo(x2 - L * math.cos(ang - 0.45), y2 - L * math.sin(ang - 0.45))
    p.lineTo(x2 - L * math.cos(ang + 0.45), y2 - L * math.sin(ang + 0.45))
    p.close()
    c.setFillColorRGB(1, 1, 1)
    c.drawPath(p, fill=1, stroke=0)

# Página 1: cabecera + campo con 2 MOMENTOS
c.setFillColorRGB(0, 0, 0)
c.setFont("Helvetica-Bold", 14)
c.drawString(40, H - 50, "TITULO: Salida de balon 4+3 bajo presion media")
c.setFont("Helvetica", 9)
c.drawString(40, H - 64, "OBJETIVO: Salir jugando desde el portero superando la presion rival.")
c.drawString(40, H - 76, "DURACION: 20 min")
c.drawString(40, H - 88, "JUGADORES: 8")
c.drawString(40, H - 100, "ESPACIO: 35x25 m")
c.drawString(40, H - 112, "FASE: Fase Ofensiva")

gx, gy, gw, gh = 60, H - 320, 300, 190
campo(gx, gy, gw, gh)
# MOMENTO 1: portero + línea de 4 + balón en el portero
c.setFont("Helvetica-Bold", 8)
c.setFillColorRGB(0, 0, 0)
c.drawString(gx, gy + gh + 10, "MOMENTO 1")
ficha(gx + 25, gy + gh / 2, True, "1")      # portero
ficha(gx + 70, gy + 40, True, "2")
ficha(gx + 70, gy + 75, True, "4")
ficha(gx + 70, gy + 110, True, "3")
ficha(gx + 70, gy + 145, True, "5")
ficha(gx + 160, gy + 60, False, "R1")
ficha(gx + 160, gy + 120, False, "R2")
ficha(gx + 25, gy + gh / 2 + 9, False, "")  # balón junto al portero
c.setFillColorRGB(0.98, 0.45, 0.1)
c.circle(gx + 25, gy + gh / 2 + 9, 3, fill=1, stroke=0)

# MOMENTO 2 (segundo mini-campo): pase del 4 al 2
campo(gx, gy - 230, gw, gh)
c.setFillColorRGB(0, 0, 0)
c.setFont("Helvetica-Bold", 8)
c.drawString(gx, gy - 230 + gh + 10, "MOMENTO 2")
ficha(gx + 25, gy - 230 + gh / 2, True, "1")
ficha(gx + 110, gy - 230 + 40, True, "2")
ficha(gx + 70, gy - 230 + 75, True, "4")
ficha(gx + 70, gy - 230 + 110, True, "3")
ficha(gx + 70, gy - 230 + 145, True, "5")
flecha(gx + 70, gy - 230 + 75, gx + 103, gy - 230 + 45)  # pase 4 → 2
c.showPage()
c.save()
pdf_tarea = buf.getvalue()
print(f"     · PDF de prueba generado ({len(pdf_tarea)} bytes)")

# multipart real
boundary = "----qa" + str(int(time.time()))
partes = []
partes.append(("--" + boundary).encode())
partes.append('Content-Disposition: form-data; name="file"; filename="salida-balon.pdf"'.encode())
partes.append(b"Content-Type: application/pdf")
partes.append(b"")
partes.append(pdf_tarea)
partes.append(("--" + boundary + "--").encode())
cuerpo = b"\r\n".join(partes)
status, body, _ = pedir("/api/tasks/import-pdf", data=cuerpo,
                        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"}, method="POST")
check(status == 200, f"análisis del PDF en producción (HTTP {status})")
if status == 200:
    data = json.loads(body.decode())
    tareas = data.get("import", {}).get("tasks", [])
    check(len(tareas) > 0, f"la IA detectó {len(tareas)} tarea(s)")
    anim = tareas[0].get("animacion") if tareas else None
    if anim:
        fotogramas = anim.get("fotogramas", [])
        flechas = anim.get("flechas", [])
        print(f"     · ANIMACIÓN: {len(fotogramas)} fotogramas, {len(flechas)} flecha(s)")
        for i, f in enumerate(fotogramas[:2]):
            print(f"       - fotograma {i + 1}: {len(f.get('fichas', []))} fichas, balón={'sí' if f.get('balon') else 'no'}")
        check(len(fotogramas) >= 2, "la animación trae al menos 2 MOMENTOS")
        check(all(len(f.get("fichas", [])) >= 5 for f in fotogramas), "cada momento trae sus fichas")
    else:
        check(False, "animacion == null: la IA no extrajo el dibujo (revisar)")

# ---------- 4. CALENDARIO E2E (opcional: ESCRIBE en producción) ----------
if QUERER_CALENDARIO_E2E and calendario_desplegado:
    print("\n== E2E CALENDARIO (ESCRIBE filas de prueba) ==")
    b2 = io.BytesIO()
    c2 = canvas_mod.Canvas(b2, pagesize=A4)
    W2, H2 = A4
    c2.setFont("Helvetica-Bold", 16)
    c2.drawString(40, H2 - 50, "CALENDARIO DE TEMPORADA 2026/27")
    filas = [
        ("13/09/2026", "12:00", "vs CF Damm (fuera)", "Pretemporada"),
        ("20/09/2026", "17:00", "vs Levante QA", "Jornada 1"),
        ("23/09/2026", "18:30", "Entrenamiento · Tactica", "MD-2"),
        ("27/09/2026", "12:00", "vs Sant Andreu", "Jornada 2"),
    ]
    c2.setFont("Helvetica", 10)
    y = H2 - 90
    c2.drawString(40, y, "FECHA        HORA    EVENTO                     COMPETICION")
    for fila in filas:
        y -= 18
        c2.drawString(40, y, f"{fila[0]}    {fila[1]}    {fila[2]:<26} {fila[3]}")
    c2.showPage()
    c2.save()
    pdf_cal = b2.getvalue()
    boundary2 = "----cal" + str(int(time.time()))
    partes2 = [
        ("--" + boundary2).encode(),
        'Content-Disposition: form-data; name="file"; filename="calendario.pdf"'.encode(),
        b"Content-Type: application/pdf",
        b"",
        pdf_cal,
        ("--" + boundary2 + "--").encode(),
    ]
    cuerpo2 = b"\r\n".join(partes2)
    status, body, _ = pedir("/api/calendar/import-pdf", data=cuerpo2,
                            headers={"Content-Type": f"multipart/form-data; boundary={boundary2}"}, method="POST")
    check(status == 200, f"importación del calendario (HTTP {status})")
    if status == 200:
        resumen = json.loads(body.decode()).get("resumen", {})
        print(f"     · resumen: {json.dumps(resumen, ensure_ascii=False)}")
        check(resumen.get("eventosCreados", 0) >= 3, "eventos creados en producción")
        status, body, _ = pedir("/api/calendar/events")
        n = len(json.loads(body.decode()).get("eventos", []))
        print(f"     · GET eventos ahora devuelve {n}")
elif not calendario_desplegado:
    print("\n== CALENDARIO E2E OMITIDO (no desplegado aún) ==")

print("\n────────────────────────────")
print("VERIFICACIÓN PRODUCCIÓN:", "VERDE" if not fallos else f"ROJO ({len(fallos)} fallos)")
sys.exit(0 if not fallos else 1)
