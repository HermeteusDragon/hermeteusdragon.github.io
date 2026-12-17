"""Servidor local para ver GuaridaOS en el PC (lo usa iniciar.bat): http://127.0.0.1:8090

Es el servidor de Python de siempre, pero le dice al navegador que no guarde copias de los archivos,
para que cada cambio se vea al recargar (sin Ctrl+F5). Solo para el PC: GitHub Pages usa el suyo.
"""
import functools
import http.server
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8090


class SinCopias(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".webmanifest": "application/manifest+json", ".js": "text/javascript"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    manejador = functools.partial(SinCopias, directory=str(RAIZ))
    with http.server.ThreadingHTTPServer(("127.0.0.1", PUERTO), manejador) as srv:
        print(f"GuaridaOS en http://127.0.0.1:{PUERTO}  (cierra esta ventana o usa cerrar.bat para apagarlo)")
        srv.serve_forever()
