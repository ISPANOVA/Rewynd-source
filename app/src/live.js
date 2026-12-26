// 1.5.0 The open line to qumrh.com: one quiet connection that stays open while Qumrh runs, so an order from the phone, a message,
// Pro given or taken, or a ban arrives the moment it happens instead of with the next check. Nothing is said on it while nothing
// happens (a 4-letter "still there?" every 45 seconds). If a network does not allow it, the regular checks do the work as before.
const http = require('http');
const https = require('https');
const crypto = require('crypto');

let get = () => null, onMsg = () => {}, onUp = () => {}, log = () => {};
let sock = null, up = false, key = '', tries = 0, again = null, beat = null, waiting = 0, dead = false, req = null;

/** o.where(): { url, token } or null when nobody is signed in. */
function init(o) { get = o.where; onMsg = o.onMsg; onUp = o.onUp || onUp; log = o.log || log; check(); setInterval(check, 5000).unref?.(); }

/** Opens the line when somebody is signed in, closes it when not, and moves it to another account. */
function check() {
  if (dead) return; const w = get(), k = w ? w.url + w.token : '';
  if (k !== key) { key = k; tries = 0; drop(); clearTimeout(again); again = null; }
  if (k && !sock && !req && !again) open(w);
}
function open(w) {
  let u; try { u = new URL(w.url); } catch { return; }
  const mine = key, nonce = crypto.randomBytes(16).toString('base64');
  const r = req = (u.protocol === 'http:' ? http : https).request({ hostname: u.hostname, port: u.port || (u.protocol === 'http:' ? 80 : 443), path: u.pathname + u.search, timeout: 15000,
    headers: { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': nonce, 'sec-websocket-protocol': 'qumrh', authorization: 'Bearer ' + w.token, 'user-agent': 'Qumrh' } });
  const fail = (why) => { if (req === r) req = null; r.destroy(); if (mine === key) later(why); };
  r.on('timeout', () => fail('no answer')); r.on('error', (e) => fail(e.message));
  r.on('response', (res) => { res.resume(); fail('HTTP ' + res.statusCode); if (res.statusCode === 401) onMsg({ t: 'out' }); });
  r.on('upgrade', (res, s, head) => {
    if (req === r) req = null;
    const ok = crypto.createHash('sha1').update(nonce + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    if (mine !== key || dead || res.headers['sec-websocket-accept'] !== ok) { s.destroy(); if (mine === key) later('refused'); return; }
    s.setTimeout(0); s.setNoDelay(true); s.setKeepAlive(true, 60e3); sock = s; up = true; waiting = 0;
    const since = Date.now(); const read = reader(s, (t) => { waiting = 0; if (t === 'pong') return; let m = null; try { m = JSON.parse(t); } catch {} if (m && sock === s) onMsg(m); }, (code) => end(code));
    const end = (code) => { if (sock !== s) return; sock = null; up = false; clearInterval(beat); s.destroy(); if (Date.now() - since > 60e3) tries = 0; onUp(false); if (code === 4003) onMsg({ t: 'out' }); if (code !== 4001) later('closed ' + code); };
    s.on('data', read); s.on('close', () => end(1006)); s.on('error', () => end(1006));
    clearInterval(beat); beat = setInterval(() => { if (waiting && Date.now() - waiting > 20e3) return end(1006); if (!waiting) waiting = Date.now(); send('ping'); }, 45e3);
    onUp(true); if (head && head.length) read(head);
  });
  r.end();
}
function later(why) {
  if (dead || again || !key) return; const wait = Math.min(60e3, 1000 * 2 ** Math.min(6, tries++)) * (0.8 + Math.random() * 0.4);
  if (tries === 3) log(`open line: ${why}; the regular checks go on`);
  again = setTimeout(() => { again = null; check(); }, wait);
}
function drop() { const s = sock, r = req; sock = null; req = null; clearInterval(beat); if (r) r.destroy(); if (s) { try { s.write(frame(8, Buffer.from([3, 232]))); } catch {} s.destroy(); } if (up) { up = false; onUp(false); } }
/** The PC woke up, or the network is back: no waiting for the next try. */
function now() { if (dead) return; tries = 0; clearTimeout(again); again = null; if (sock) { waiting = Date.now() - 12e3; send('ping'); setTimeout(() => { if (waiting && sock && Date.now() - waiting > 15e3) { drop(); check(); } }, 5000); } else check(); }
function stop() { say({ t: 'bye' }); dead = true; clearTimeout(again); const s = sock; if (s) { try { s.end(frame(8, Buffer.from([3, 232]))); } catch {} } sock = null; up = false; clearInterval(beat); }

// ---- the few rules of a WebSocket that are needed here: short text both ways ----
function frame(op, body) {
  const n = body.length, m = crypto.randomBytes(4), h = n < 126 ? Buffer.from([0x80 | op, 0x80 | n]) : Buffer.from([0x80 | op, 0x80 | 126, n >> 8, n & 255]), b = Buffer.from(body);
  for (let i = 0; i < n; i++) b[i] ^= m[i & 3]; return Buffer.concat([h, m, b]);
}
function send(t) { if (!sock) return false; const b = Buffer.from(t); if (b.length > 60000) return false; try { sock.write(frame(1, b)); return true; } catch { return false; } }
const say = (m) => send(JSON.stringify(m));
function reader(s, text, close) {
  let buf = Buffer.alloc(0), part = [];
  return (d) => {
    buf = buf.length ? Buffer.concat([buf, d]) : d;
    for (;;) {
      if (buf.length < 2) return; let n = buf[1] & 127, at = 2; const op = buf[0] & 15, fin = buf[0] & 128;
      if (buf[1] & 128) return close(1002);
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); at = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); at = 10; }
      if (n > 1 << 20) return close(1009); if (buf.length < at + n) return;
      const body = buf.subarray(at, at + n); buf = buf.subarray(at + n);
      if (op === 8) return close(n >= 2 ? body.readUInt16BE(0) : 1005);
      if (op === 9) { try { s.write(frame(10, body)); } catch {} continue; }
      if (op === 0 || op === 1) { part.push(Buffer.from(body)); if (fin) { const t = Buffer.concat(part).toString('utf8'); part = []; text(t); } }
    }
  };
}
module.exports = { init, check, now, stop, say, isUp: () => up };
