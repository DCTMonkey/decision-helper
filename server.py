from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json
import re
import webbrowser
import sys

ROOT = Path(__file__).resolve().parent
def assets():
    result = {'pointers': [], 'dice': {str(i): [] for i in range(1, 7)}, 'coin': {'heads': [], 'tails': []}}
    for folder in ['指針', '骰子', '硬幣']:
        for p in sorted((ROOT / folder).rglob('*')):
            if not p.is_file() or p.suffix.lower() not in ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif']:
                continue
            url = p.relative_to(ROOT).as_posix()
            if folder == '指針': result['pointers'].append(url)
            elif folder == '骰子':
                match = re.match(r'^([1-6])(?:$|[^0-9])', p.stem)
                group = p.parent.name if p.parent.name in result['dice'] else (match.group(1) if match else None)
                if group: result['dice'][group].append(url)
            else:
                group = 'heads' if '正面' in url else 'tails' if '反面' in url else None
                if group: result['coin'][group].append(url)
    return result

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs): super().__init__(*args, directory=str(ROOT), **kwargs)
    def do_GET(self):
        if self.path.split('?')[0] == '/api/assets':
            body = json.dumps(assets(), ensure_ascii=False).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(body)
        else: super().do_GET()

if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 8765), Handler)
    url = f'http://127.0.0.1:{server.server_port}'
    print(url, flush=True)
    if '--no-browser' not in sys.argv: webbrowser.open(url)
    server.serve_forever()
