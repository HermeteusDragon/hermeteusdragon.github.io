"""Envía los avisos de vídeos nuevos (Web Push) a quien los ha pedido en la Guarida.

Lo ejecuta la tarea de GitHub (.github/workflows/videos.yml) justo después de actualizar_videos.py.
- Pide la lista de suscripciones al Worker de Cloudflare (worker/avisos.js), con contraseña.
- Manda un aviso por cada vídeo nuevo a quien esté suscrito a ese canal.
- Quita del Worker los buzones que ya no existen (el servicio push responde 404 o 410).
- Apunta en datos/avisados.json los vídeos ya avisados, para no avisar dos veces.

Variables de entorno (secrets de GitHub): VAPID_PRIVADA, AVISOS_URL, AVISOS_TOKEN.
Librería: pywebpush (la tarea la instala en la máquina de GitHub; no hace falta en el PC).

Uso:
  python tools/enviar_avisos.py            avisos de vídeos nuevos
  python tools/enviar_avisos.py --prueba   un aviso de prueba a todos los suscritos
  python tools/enviar_avisos.py --simular  dice qué enviaría, sin conectarse a nada ni cambiar archivos

Nunca escribe en el registro direcciones de buzones ni claves: solo cuántos avisos se han enviado.
"""
import json
import os
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
VIDEOS = RAIZ / "datos" / "videos.json"
CANALES = RAIZ / "datos" / "canales.json"
AVISADOS = RAIZ / "datos" / "avisados.json"
CONFIG = RAIZ / "datos" / "avisos.json"
HORAS_MAX = 48          # solo se avisa de vídeos publicados en las últimas 48 horas
GUARDAR = 100           # cuántos vídeos avisados se recuerdan
WEB = "https://hermeteusdragon.github.io"
ICONOS = {"dragon": "img/escritorio/dragon.png", "dreamforge": "img/escritorio/dreamforge.png"}


def leer_json(ruta, defecto):
    try:
        return json.loads(ruta.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return defecto


def guardar_avisados(ids):
    datos = {
        "_ayuda": "Lo escribe la tarea de GitHub (tools/enviar_avisos.py): vídeos de los que ya se ha mandado aviso, para no repetir. No hace falta tocarlo.",
        "ids": ids[-GUARDAR:],
    }
    AVISADOS.write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def todos_los_ids(videos):
    return [v["id"] for lista in videos.get("canales", {}).values() for v in lista]


def pendientes(videos, avisados):
    limite = datetime.now(timezone.utc) - timedelta(hours=HORAS_MAX)
    salida = []
    for canal, lista in videos.get("canales", {}).items():
        for v in lista:
            try:
                fecha = datetime.fromisoformat(v["fecha"])
            except (KeyError, ValueError):
                continue
            if v["id"] not in avisados and fecha > limite:
                salida.append((fecha, canal, v))
    salida.sort(key=lambda x: x[0])           # el más antiguo primero
    return [(canal, v) for _, canal, v in salida]


def mensaje(canal, v, nombres):
    return {
        "titulo": f"Nuevo vídeo en {nombres.get(canal, canal)}",
        "titulo_en": f"New video on {nombres.get(canal, canal)}",
        "cuerpo": v.get("titulo", ""),
        "url": f"https://www.youtube.com/watch?v={v['id']}",
        "icono": ICONOS.get(canal, "img/app/icono-192.png"),
        "etiqueta": v["id"],
    }


def pedir(url, token, metodo="GET", cuerpo=None):
    req = urllib.request.Request(url, method=metodo, data=json.dumps(cuerpo).encode() if cuerpo is not None else None,
                                 headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json",
                                          "User-Agent": "GuaridaOS-avisos"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def main():
    prueba = "--prueba" in sys.argv
    simular = "--simular" in sys.argv
    if leer_json(CONFIG, {}).get("emergencia") is True:
        print("EMERGENCIA activada en datos/avisos.json: no se envía ningún aviso.")
        return
    videos = leer_json(VIDEOS, {})
    nombres = {k: v.get("nombre", k) for k, v in leer_json(CANALES, {}).items() if isinstance(v, dict)}

    # Primera vez: se apuntan los vídeos que ya hay, sin avisar (si no, llegarían avisos de vídeos viejos)
    if not AVISADOS.exists():
        if simular:
            print("Primera vez: se apuntarían", len(todos_los_ids(videos)), "vídeos como ya avisados, sin enviar nada.")
            return
        guardar_avisados(todos_los_ids(videos))
        print("Primera vez: vídeos actuales apuntados como ya avisados. Desde ahora se avisará de los nuevos.")
        if not prueba:
            return

    avisados = leer_json(AVISADOS, {}).get("ids", [])
    if prueba:
        envios = [(None, {"titulo": "Aviso de prueba · GuaridaOS", "cuerpo": "Si ves esto, los avisos de vídeos nuevos funcionan.",
                          "titulo_en": "Test alert · GuaridaOS", "cuerpo_en": "If you can see this, new video alerts are working.",
                          "url": WEB + "/", "icono": "img/app/icono-192.png", "etiqueta": "prueba"})]
        nuevos_ids = []
    else:
        lista = pendientes(videos, set(avisados))
        envios = [(canal, mensaje(canal, v, nombres)) for canal, v in lista]
        nuevos_ids = [v["id"] for _, v in lista]

    if not envios:
        print("Sin vídeos nuevos que avisar.")
        return
    if simular:
        for canal, m in envios:
            print(f"Se avisaría ({canal or 'todos'}): {m['titulo']} · {m['cuerpo']}")
        return

    privada, url, token = (os.environ.get(k, "").strip() for k in ("VAPID_PRIVADA", "AVISOS_URL", "AVISOS_TOKEN"))
    if not (privada and url and token):
        print("Faltan los secrets VAPID_PRIVADA, AVISOS_URL o AVISOS_TOKEN: no se envía nada (y no se marca como avisado).")
        return
    url = url.rstrip("/")

    from pywebpush import webpush, WebPushException   # solo hace falta al enviar de verdad

    try:
        subs = pedir(url + "/lista", token).get("suscripciones", [])
    except Exception as e:  # noqa: BLE001
        print("No se ha podido leer la lista del Worker:", type(e).__name__, getattr(e, "code", ""))
        sys.exit(1)        # sin marcar como avisado: se reintentará en la siguiente pasada

    enviados = fallos = 0
    caducadas = set()
    for canal, m in envios:
        datos = json.dumps(m, ensure_ascii=False)
        for s in subs:
            if s["id"] in caducadas or (canal and canal not in s.get("canales", [])):
                continue
            try:
                webpush(subscription_info=s["suscripcion"], data=datos, vapid_private_key=privada,
                        vapid_claims={"sub": WEB},          # un diccionario nuevo cada vez (pywebpush le añade «aud»)
                        ttl=24 * 3600, headers={"Urgency": "high"}, timeout=20)
                enviados += 1
            except WebPushException as e:
                codigo = getattr(e.response, "status_code", None)
                if codigo in (404, 410):
                    caducadas.add(s["id"])
                else:
                    fallos += 1
                    print("Aviso no entregado, código", codigo)
            except Exception as e:  # noqa: BLE001
                fallos += 1
                print("Aviso no entregado:", type(e).__name__)

    if caducadas:
        try:
            pedir(url + "/borrar", token, "POST", {"ids": sorted(caducadas)})
        except Exception as e:  # noqa: BLE001
            print("No se han podido borrar los buzones caducados:", type(e).__name__)

    if nuevos_ids:
        guardar_avisados(avisados + nuevos_ids)
    print(f"Suscripciones: {len(subs)} · avisos enviados: {enviados} · caducadas borradas: {len(caducadas)} · fallos: {fallos}")


if __name__ == "__main__":
    main()
