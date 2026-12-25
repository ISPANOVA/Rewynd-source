# A stand-in for the server while scrolling is measured: a long list of made-up clips with full-size pictures and real videos.
import http.server, json, os, re, subprocess, sys, time, urllib.parse
D = sys.argv[1]; os.makedirs(D, exist_ok=True); H = 'http://10.0.2.2:8799'
for i, src in enumerate(['testsrc2=s=1280x720:r=30:d=8', 'mandelbrot=s=1280x720:r=30', 'life=s=1280x720:r=30:mold=10:ratio=0.2:death_color=#C83232:life_color=#00ff00', 'gradients=s=1280x720:r=30:d=8', 'testsrc2=s=720x1280:r=30:d=8']):
    if not os.path.exists(f'{D}/v{i}.mp4'):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', src, '-t', '8', '-vf', 'noise=alls=12:allf=t', '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', '3M', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', f'{D}/v{i}.mp4'], check=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '2', '-i', f'{D}/v{i}.mp4', '-frames:v', '1', '-q:v', '4', f'{D}/t{i}.jpg'], check=True)
NOW = int(time.time() * 1000)
def user(i):
    return {'id': f'u{i%9}', 'handle': f'player{i%9}', 'name': ['عمر الصقر', 'Lina Frost', 'ZED', 'نور خالد', 'Max Power'][i % 5], 'avatar': f'{H}/t{i%4}.jpg?a={i%9}', 'verified': i % 3 == 0, 'frame': ['', 'neon', 'gold', 'ember'][i % 4], 'nfx': ['', 'gradient', 'glow', 'rainbow'][i % 4], 'role': 'dev' if i % 9 == 0 else '', 'pro': i % 2 == 0, 'followed': i % 2 == 0}
def post(i):
    v = i % 5; tall = v == 4
    return {'id': f'p{i}', 'title': f'لحظة رقم {i} لا تُصدق في آخر ثانية #clutch #ace @player{i%9}', 'game': ['VALORANT', 'Rocket League', 'Minecraft'][i % 3], 'video': f'{H}/v{v}.mp4?i={i}', 'thumb': f'{H}/t{v}.jpg?i={i}', 'vis': 'public', 'w': 720 if tall else 1280, 'h': 1280 if tall else 720, 'dur': 8, 'views': 1234 + i, 'likes': 20 + i, 'comments': i % 7, 'created': NOW - i * 3600000, 'rx': {'fire': 3}, 'user': user(i)}
class S(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def out(self, b, ct, code=200, extra={}):
        self.send_response(code); self.send_header('content-type', ct); self.send_header('content-length', str(len(b)))
        for k, v in extra.items(): self.send_header(k, v)
        self.end_headers()
        try: self.wfile.write(b)
        except OSError: pass
    def do_GET(self):
        u = urllib.parse.urlparse(self.path); q = dict(urllib.parse.parse_qsl(u.query))
        if u.path.startswith('/api/'):
            j = {}
            if u.path == '/api/s/feed':
                at = round((NOW - int(q['before'])) / 3600000) + 1 if 'before' in q else 0
                j = {'posts': [post(i) for i in range(at, at + 20)]}
            return self.out(json.dumps(j).encode(), 'application/json')
        f = D + u.path
        if not re.fullmatch(r'/[vt]\d\.(mp4|jpg)', u.path) or not os.path.exists(f): return self.out(b'no', 'text/plain', 404)
        b = open(f, 'rb').read(); ct = 'video/mp4' if f.endswith('4') else 'image/jpeg'; m = re.match(r'bytes=(\d+)-(\d*)', self.headers.get('range') or '')
        if m:
            a = int(m[1]); e = int(m[2]) if m[2] else len(b) - 1
            return self.out(b[a:e + 1], ct, 206, {'content-range': f'bytes {a}-{min(e, len(b)-1)}/{len(b)}', 'accept-ranges': 'bytes'})
        self.out(b, ct, 200, {'accept-ranges': 'bytes', 'cache-control': 'max-age=3600'})
    def do_POST(self): self.rfile.read(int(self.headers.get('content-length') or 0)); self.out(b'{}', 'application/json')
print('ready', flush=True)
http.server.ThreadingHTTPServer(('0.0.0.0', 8799), S).serve_forever()
