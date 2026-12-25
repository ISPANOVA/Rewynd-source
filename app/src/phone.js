// Phone control: a small page served by Qumrh itself on the home Wi-Fi.
// Open the link (it carries a private key) on the phone -> big "save" buttons + the latest clips, playable on the phone.
// Off by default; nothing is reachable from outside the local network, and nothing works without the key.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const settings = require('./settings');

let server = null, hooks = {}, port = 0, version = 0;

function init(h) { hooks = h || {}; }
function changed() { version++; hooks.changed && hooks.changed(); }

function lanIp() {
  const all = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) all.push(a.address);
  return all.find((x) => /^192\.168\./.test(x)) || all.find((x) => /^10\./.test(x)) || all.find((x) => /^172\.(1[6-9]|2\d|3[01])\./.test(x)) || all[0] || '127.0.0.1';
}
function token() {
  let s = settings.load();
  if (!s.phone.token) s = settings.save({ phone: { ...s.phone, token: crypto.randomBytes(12).toString('hex') } });
  return s.phone.token;
}
function info() {
  const s = settings.load();
  return { enabled: !!s.phone.enabled, running: !!server, url: server ? `http://${lanIp()}:${port}/?k=${token()}` : '', port, ip: lanIp(), control: s.phone.control !== false, library: s.phone.library !== false, seen: lastSeen };
}
// a new private link: the old one stops working at once (for a lost or shared phone)
function newLink() { const s = settings.load(); settings.save({ phone: { ...s.phone, token: crypto.randomBytes(12).toString('hex') } }); lastSeen = 0; return info(); }
let lastSeen = 0;

function stop() { if (server) { try { server.close(); } catch {} server = null; } }
function start() {
  const s = settings.load();
  stop();
  if (!s.phone.enabled) return;
  token();
  port = Number(s.phone.port) || 7878;
  server = http.createServer(handle);
  server.on('error', (e) => { hooks.log && hooks.log('phone: ' + e.message); server = null; });
  server.listen(port, '0.0.0.0');
}

const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const safeEq = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length === y.length && crypto.timingSafeEqual(x, y); };

async function handle(req, res) {
  try {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/font.ttf') { const f = path.join(__dirname, '..', 'renderer', 'fonts', 'Alexandria.ttf'); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': 'font/ttf', 'Cache-Control': 'max-age=604800' }); return fs.createReadStream(f).on('error', () => res.end()).pipe(res); }
    if (u.pathname === '/themes.js') { const f = path.join(__dirname, '..', 'renderer', 'themes.js'); res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'max-age=3600' }); return fs.createReadStream(f).on('error', () => res.end()).pipe(res); }
    if (u.pathname === '/icon.png') { const f = path.join(__dirname, '..', 'assets', 'icon.png'); res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'max-age=86400' }); return fs.createReadStream(f).on('error', () => res.end()).pipe(res); }
    if (!safeEq(u.searchParams.get('k'), settings.load().phone.token)) { res.writeHead(403, { 'Content-Type': 'text/plain' }); return res.end('Qumrh: open the link shown in the app.'); }
    const k = u.searchParams.get('k');
    if (u.pathname === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(page(k)); }
    const s = settings.load(), canCtl = s.phone.control !== false, canLib = s.phone.library !== false;
    lastSeen = Date.now();
    if (u.pathname === '/api/state') {
      const st = hooks.status ? hooks.status() : {};
      const clips = (canLib && hooks.list ? await hooks.list() : []).sort((a, b) => b.created - a.created).slice(0, 1000).map((c) => ({ name: c.name, game: c.game, type: c.type, duration: c.duration, created: c.created, size: c.size, thumb: !!c.thumb, fav: !!c.favorite }));
      return json(res, 200, { v: version, lang: s.language, theme: s.theme || 'rewynd', running: !!st.running, rec: !!st.recording, recSince: st.recording ? st.recording.since : 0, saving: !!st.saving,
        hotkeys: s.hotkeys.map((h) => h.seconds), buffer: s.bufferSeconds, mic: !!(s.audio && s.audio.mic), mode: s.captureMode || 'game', win: s.captureWindow || '', device: !!s.captureDevice,
        screen: st.screen, screens: st.screens || 1, control: canCtl, library: canLib, clips });
    }
    if (req.method === 'POST' && /^\/api\//.test(u.pathname) && !canCtl) return json(res, 403, { error: 'control off' });
    if (!canLib && (u.pathname === '/thumb' || u.pathname === '/file')) { res.writeHead(403); return res.end(); }
    if (req.method === 'POST' && u.pathname === '/api/replay') { hooks.replay && await hooks.replay(); return json(res, 200, { ok: true }); }
    if (req.method === 'POST' && u.pathname === '/api/screen') { hooks.screen && hooks.screen(Number(u.searchParams.get('i')) || 0); return json(res, 200, { ok: true }); }
    if (req.method === 'POST' && u.pathname === '/api/mic') { hooks.set && await hooks.set({ audio: { ...s.audio, mic: !s.audio.mic } }); return json(res, 200, { ok: true }); }
    if (req.method === 'POST' && u.pathname === '/api/mode') { const m = u.searchParams.get('m'); if (['screen', 'game', 'window', 'device'].includes(m) && hooks.set) await hooks.set({ captureMode: m }); return json(res, 200, { ok: true }); }
    if (u.pathname === '/api/windows') { if (!canCtl) return json(res, 403, { error: 'control off' }); return json(res, 200, hooks.windows ? await hooks.windows().catch(() => []) : []); }
    if (req.method === 'POST' && u.pathname === '/api/window') { const v = String(u.searchParams.get('v') || '').slice(0, 600); if (v && hooks.set) await hooks.set({ captureMode: 'window', captureWindow: v }); return json(res, 200, { ok: true }); }
    if (req.method === 'POST' && u.pathname === '/api/save') { const sec = Math.max(5, Math.min(3600, Number(u.searchParams.get('s')) || 60)); hooks.save && hooks.save(sec); return json(res, 200, { ok: true }); }
    if (req.method === 'POST' && u.pathname === '/api/shot') { hooks.shot && hooks.shot(); return json(res, 200, { ok: true }); }
    if (req.method === 'POST' && u.pathname === '/api/rec') { hooks.rec && hooks.rec(); return json(res, 200, { ok: true }); }
    if (u.pathname === '/thumb' || u.pathname === '/file') {
      const clips = hooks.list ? await hooks.list() : [];
      const c = clips.find((x) => x.name === u.searchParams.get('n'));
      const f = c && (u.pathname === '/thumb' ? c.thumb : c.file);
      if (!f || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
      return stream(req, res, f, u.pathname === '/file' && u.searchParams.get('dl') === '1');
    }
    res.writeHead(404); res.end();
  } catch (e) { try { json(res, 500, { error: String(e.message || e) }); } catch {} }
}

function stream(req, res, file, download) {
  const size = fs.statSync(file).size;
  const type = /\.mp4$/i.test(file) ? 'video/mp4' : /\.png$/i.test(file) ? 'image/png' : 'image/jpeg';
  if (download) {
    const base = path.basename(file), ascii = base.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(base)}` });
    return fs.createReadStream(file).pipe(res);
  }
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  if (m) {
    const a = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), b = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
    if (a >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
    res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${a}-${b}/${size}`, 'Content-Length': b - a + 1 });
    return fs.createReadStream(file, { start: a, end: b }).pipe(res);
  }
  res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': size, 'Cache-Control': 'max-age=300' });
  fs.createReadStream(file).pipe(res);
}

function page(k) {
  return fs.readFileSync(path.join(__dirname, 'phone.html'), 'utf8').replace('__KEY__', JSON.stringify(k));
}

module.exports = { init, start, stop, info, changed, newLink };
