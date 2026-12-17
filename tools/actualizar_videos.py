"""Lee el RSS de los canales de YouTube y guarda los últimos vídeos en datos/videos.json.

Lo ejecuta la tarea automática de GitHub (.github/workflows/videos.yml) cada 3 horas.
También se puede ejecutar a mano en el PC:  py tools/actualizar_videos.py
Solo usa Python (sin librerías extra) y no necesita clave de YouTube.
Solo reescribe videos.json si hay algún cambio en los vídeos, para no crear cambios vacíos en GitHub.
"""
import json
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
CANALES = RAIZ / "datos" / "canales.json"
SALIDA = RAIZ / "datos" / "videos.json"
POR_CANAL = 15
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015", "media": "http://search.yahoo.com/mrss/"}


def leer_canal(id_canal):
    url = f"https://www.youtube.com/feeds/videos.xml?channel_id={id_canal}"
    pet = urllib.request.Request(url, headers={"User-Agent": "GuaridaOS/1.0 (+RSS)"})
    with urllib.request.urlopen(pet, timeout=30) as r:
        raiz = ET.fromstring(r.read())
    videos = []
    for e in raiz.findall("a:entry", NS):
        vid = e.findtext("yt:videoId", namespaces=NS)
        if not vid:
            continue
        mini = e.find("media:group/media:thumbnail", NS)
        videos.append({
            "id": vid,
            "titulo": e.findtext("a:title", default="", namespaces=NS),
            "fecha": e.findtext("a:published", default="", namespaces=NS),
            "miniatura": mini.get("url") if mini is not None else f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg",
        })
    videos.sort(key=lambda v: v["fecha"], reverse=True)
    return videos[:POR_CANAL]


def main():
    canales = json.loads(CANALES.read_text(encoding="utf-8"))
    anterior = json.loads(SALIDA.read_text(encoding="utf-8")) if SALIDA.exists() else {"canales": {}}
    nuevos = {}
    errores = 0
    for clave, info in canales.items():
        if not isinstance(info, dict) or not info.get("id"):
            continue
        try:
            nuevos[clave] = leer_canal(info["id"])
            print(f"{clave}: {len(nuevos[clave])} vídeos")
        except Exception as e:  # si YouTube falla, se queda lo que había
            errores += 1
            nuevos[clave] = anterior.get("canales", {}).get(clave, [])
            print(f"{clave}: no se ha podido leer ({e}); se mantiene lo anterior", file=sys.stderr)

    if nuevos == anterior.get("canales"):
        print("Sin cambios.")
        return 0
    datos = {"actualizado": datetime.now(timezone.utc).isoformat(timespec="seconds"), "canales": nuevos}
    SALIDA.write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Guardado {SALIDA.relative_to(RAIZ)}")
    return 1 if errores == len(nuevos) else 0


if __name__ == "__main__":
    sys.exit(main())
