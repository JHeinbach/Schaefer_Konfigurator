"""Entwicklungsserver: liefert das Projekt statisch aus und nimmt Renderings
per POST /__shot/<name> entgegen (speichert nach previews/<name>.png).
Nur für die lokale Entwicklung gedacht."""
import http.server, base64, os, sys, functools
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
# Port: Umgebungsvariable PORT (z. B. von der Vorschau zugewiesen), sonst Aufrufargument, sonst 5178
PORT = int(os.environ.get('PORT') or (sys.argv[1] if len(sys.argv) > 1 else 5178))
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def do_POST(self):
        # Vorberechnete Assets (z. B. Drehteller-Bilder) als Rohdaten ablegen – nur unterhalb von assets/
        if self.path.startswith('/__asset/'):
            rel = os.path.normpath(self.path[len('/__asset/'):]).lstrip('/')
            dst = os.path.abspath(os.path.join(ROOT, 'assets', rel))
            if not dst.startswith(os.path.join(ROOT, 'assets') + os.sep):
                self.send_response(403); self.end_headers(); return
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with open(dst, 'wb') as f: f.write(self.rfile.read(int(self.headers['Content-Length'])))
            self.send_response(200); self.end_headers(); self.wfile.write(b'ok'); return
        if not self.path.startswith('/__shot/'):
            self.send_response(404); self.end_headers(); return
        name = os.path.basename(self.path[len('/__shot/'):]) or 'shot'
        data = self.rfile.read(int(self.headers['Content-Length'])).decode()
        os.makedirs(os.path.join(ROOT, 'previews'), exist_ok=True)
        with open(os.path.join(ROOT, 'previews', name + '.png'), 'wb') as f:
            f.write(base64.b64decode(data.split(',', 1)[1]))
        self.send_response(200); self.end_headers(); self.wfile.write(b'ok')
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(H, directory=ROOT)).serve_forever()
