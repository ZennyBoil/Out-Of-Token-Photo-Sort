"""เปิดเว็บ PhotoSort บนเครื่อง: python serve.py  (แล้วเปิด http://localhost:8080)
ใช้แทน python -m http.server ได้ และแก้ปัญหา Windows บางเครื่องส่งไฟล์ .js เป็น text/plain
ทำให้หน้าเว็บขาว"""
# -*- coding: utf-8 -*-
import http.server, socketserver, webbrowser, os, sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
os.chdir(os.path.dirname(os.path.abspath(__file__)))

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
                      '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

socketserver.TCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(('127.0.0.1', PORT), Handler) as httpd:
    url = f'http://localhost:{PORT}'
    try:
        print(f'PhotoSort พร้อมแล้วที่ {url}  (กด Ctrl+C เพื่อปิด)')
    except UnicodeEncodeError:
        print(f'PhotoSort is running at {url}  (press Ctrl+C to stop)')
    try: webbrowser.open(url)
    except Exception: pass
    httpd.serve_forever()
