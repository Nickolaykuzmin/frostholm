#!/usr/bin/env python3
"""Local server for Frostholm: no caching, so updated files always load. Usage: python3 serve.py [port]"""
import http.server, sys, webbrowser, threading
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def log_message(self, *a): pass
with http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H) as s:
    url = f'http://localhost:{PORT}/'
    print(f'Frostholm: {url}  (Ctrl+C — зупинити)')
    if '--open' in sys.argv: threading.Timer(.5, lambda: webbrowser.open(url)).start()
    s.serve_forever()
