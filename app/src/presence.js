// Qumrh on Discord: "Playing FC 27 · clipping with Qumrh" on the player's Discord profile, with a "Get Qumrh" button.
// Talks to the Discord app on this PC through its local pipe (\\?\pipe\discord-ipc-N). Nothing is sent anywhere else,
// and when Discord is closed nothing happens (it is looked for again every 30 s).
const net = require('net');
const { EventEmitter } = require('events');

class Presence extends EventEmitter {
  constructor() { super(); this.on('error', () => {}); this.sock = null; this.ready = false; this.want = null; this.appId = ''; this.timer = null; this.buf = Buffer.alloc(0); this.on_ = false; }
  frame(op, obj) { const j = Buffer.from(JSON.stringify(obj)), h = Buffer.alloc(8); h.writeInt32LE(op, 0); h.writeInt32LE(j.length, 4); return Buffer.concat([h, j]); }
  start(appId) {
    if (!appId) return; if (this.on_ && appId === this.appId) return;
    this.stop(); this.appId = appId; this.on_ = true; this.connect(0);
  }
  connect(n) {
    if (!this.on_) return;
    if (n > 9) { this.retry(); return; }
    const s = net.createConnection(`\\\\?\\pipe\\discord-ipc-${n}`);
    let opened = false;
    s.once('connect', () => { opened = true; this.sock = s; this.buf = Buffer.alloc(0); s.write(this.frame(0, { v: 1, client_id: this.appId })); });
    s.on('data', (d) => this.read(d));
    s.on('error', () => { if (!opened) this.connect(n + 1); });
    s.on('close', () => { if (this.sock === s) { this.sock = null; this.ready = false; this.emit('log', 'discord presence: Discord closed'); this.retry(); } });
  }
  retry() { clearTimeout(this.timer); if (this.on_) this.timer = setTimeout(() => this.connect(0), 30000); }
  read(d) {
    this.buf = Buffer.concat([this.buf, d]);
    while (this.buf.length >= 8) {
      const len = this.buf.readInt32LE(4); if (this.buf.length < 8 + len) break;
      const op = this.buf.readInt32LE(0), body = this.buf.slice(8, 8 + len); this.buf = this.buf.slice(8 + len);
      let j = {}; try { j = JSON.parse(body.toString('utf8')); } catch {}
      if (op === 1 && j.evt === 'READY') { this.ready = true; this.emit('log', 'discord presence: connected'); this.push(); }
      else if (op === 1 && j.evt === 'ERROR') this.emit('log', 'discord presence error: ' + (j.data && j.data.message));
      else if (op === 2) { this.emit('log', 'discord presence closed: ' + (j.message || '')); try { this.sock.destroy(); } catch {} }
      else if (op === 3 && this.sock) this.sock.write(this.frame(4, j)); // ping -> pong
    }
  }
  /** what to show: { details, state, start, buttons:[{label,url}] } or null to clear */
  set(activity) { this.want = activity; this.push(); }
  push() {
    if (!this.sock || !this.ready) return;
    const a = this.want;
    const activity = a ? {
      details: String(a.details || '').slice(0, 120), state: String(a.state || '').slice(0, 120),
      timestamps: a.start ? { start: Math.floor(a.start / 1000) } : undefined,
      assets: { large_image: 'https://qumrh.com/icon.png', large_text: 'Qumrh' },
      buttons: (a.buttons || []).slice(0, 2).map((b) => ({ label: String(b.label).slice(0, 30), url: b.url })),
    } : undefined;
    try { this.sock.write(this.frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity }, nonce: String(Date.now()) })); } catch {}
  }
  stop() {
    this.on_ = false; clearTimeout(this.timer);
    if (this.sock) { try { this.want = null; this.push(); } catch {} try { this.sock.destroy(); } catch {} }
    this.sock = null; this.ready = false;
  }
}
module.exports = new Presence();
module.exports.Presence = Presence;
