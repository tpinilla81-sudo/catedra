#!/usr/bin/env python3
# Smoke e2e local del CALENDARIO DE TEMPORADA (ventana emergente de Partidos).
# 1. Login NextAuth con el míster demo (mister@cfmetodo.es).
# 2. GET /dashboard/matches → 200 y la ventana emergente presente en el RSC.
# 3. GET /api/calendar/events → ok:true con la lista (vacía al principio).
# 4. POST /api/calendar/import-pdf sin GEMINI_API_KEY → 500 con el aviso
#    amable (el guard completo de la ruta funciona).
# Solo lectura + un POST que rechaza por falta de clave: no deja filas.
import json
import sys
import urllib.request
import urllib.parse
import http.cookiejar

BASE = "http://localhost:3111"
EMAIL = "mister@cfmetodo.es"
PASSWORD = "metodo2025"

jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))

fallos = []
def check(cond, label):
    print(("OK " if cond else "FAIL ") + label)
    if not cond:
        fallos.append(label)

# ---------- 1. Login ----------
csrf_res = opener.open(BASE + "/api/auth/csrf")
csrf = json.loads(csrf_res.read().decode())["csrfToken"]
body = urllib.parse.urlencode({
    "csrfToken": csrf,
    "email": EMAIL,
    "password": PASSWORD,
    "callbackUrl": BASE + "/dashboard",
    "json": "true",
}).encode()
req = urllib.request.Request(
    BASE + "/api/auth/callback/credentials",
    data=body,
    headers={"Content-Type": "application/x-www-form-urlencoded"},
    method="POST",
)
login_res = opener.open(req)
check(login_res.status in (200, 302), "login NextAuth del míster demo")
cookies = [c.name for c in jar]
check(any("session" in c.lower() or "token" in c.lower() for c in cookies), "cookie de sesión recibida")

# ---------- 2. Página Partidos ----------
page = opener.open(BASE + "/dashboard/matches").read().decode()
check("Abrir el calendario de temporada" in page, "el botón «Calendario» (ventana emergente) viaja en la página de Partidos (RSC)")
check(">Calendario<" in page, "la etiqueta visible del botón Calendario está en la cabecera")
check("Nuevo partido" in page, "el botón Nuevo partido sigue en su sitio")

# ---------- 3. GET eventos ----------
events_raw = opener.open(BASE + "/api/calendar/events").read().decode()
events = json.loads(events_raw)
check(events.get("ok") is True and isinstance(events.get("eventos"), list), "GET /api/calendar/events devuelve ok con lista")

# ---------- 4. POST importación sin clave Gemini ----------
data = urllib.parse.urlencode({"probe": "1"}).encode()
req = urllib.request.Request(
    BASE + "/api/calendar/import-pdf",
    data=data,
    headers={"Content-Type": "application/x-www-form-urlencoded"},
    method="POST",
)
try:
    res = opener.open(req)
    status = res.status
    payload = res.read().decode()
except urllib.error.HTTPError as e:
    status = e.code
    payload = e.read().decode()
check(status == 500, f"sin GEMINI_API_KEY la importación responde 500 amable (recibido {status})")
check("GEMINI_API_KEY" in payload, "el aviso explica cómo activar la clave en Vercel")

print()
print("SMOKE CALENDARIO:", "VERDE" if not fallos else f"ROJO ({len(fallos)} fallos)")
sys.exit(0 if not fallos else 1)
