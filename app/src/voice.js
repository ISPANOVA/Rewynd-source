// Smart Save manager: the neural phrase spotter runs in its own process (src/voice-proc.js).
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { app, utilityProcess } = require('electron');
const bin = require('./bin');
const settings = require('./settings');

const modelsDir = () => app.isPackaged ? path.join(process.resourcesPath, 'models') : path.join(__dirname, '..', 'models');
const sensName = (v) => (typeof v === 'string' && ['strict', 'normal', 'easy'].includes(v) ? v : 'normal');

const WMODEL = 'ggml-base.en-q5_1.bin'; // ~57 MB, downloaded once when voice commands are turned on
const WURL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/' + WMODEL;
const wdir = () => path.join(app.getPath('userData'), 'whisper');

class Voice extends EventEmitter {
  constructor() { super(); this.proc = null; this.debug = false; this.restarts = 0; this.downloading = null; }
  modelPath() { return path.join(wdir(), WMODEL); }
  hasModel() { try { return fs.statSync(this.modelPath()).size > 40e6; } catch { return false; } }

  config() {
    const s = settings.load(), v = s.voice || {};
    return {
      modelsDir: modelsDir(), audioHelper: bin.audioHelper(), micId: s.audio.micId || 'default',
      enabled: !!v.enabled, debug: this.debug, ignorePc: v.ignorePc !== false,
      whisperCli: path.join(bin.binDir(), 'whisper', 'whisper-cli.exe'), whisperServer: path.join(bin.binDir(), 'whisper', 'whisper-server.exe'),
      whisperModel: this.modelPath(),
    };
  }

  /** the speech model, once (progress through 'model' events) */
  download() {
    if (this.hasModel()) return Promise.resolve(true);
    if (this.downloading) return this.downloading;
    const https = require('https');
    fs.mkdirSync(wdir(), { recursive: true });
    const dst = this.modelPath(), tmp = dst + '.part';
    const get = (url, n = 0) => new Promise((resolve, reject) => {
      https.get(url, { headers: { 'user-agent': 'Rewynd' } }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && n < 8) { res.resume(); return get(new URL(res.headers.location, url).toString(), n + 1).then(resolve, reject); }
        if (res.statusCode !== 200) { res.resume(); return reject(new Error('download ' + res.statusCode)); }
        const total = Number(res.headers['content-length'] || 0); let got = 0;
        const ws = fs.createWriteStream(tmp);
        res.on('data', (c) => { got += c.length; if (total) this.emit('model', { p: got / total }); });
        res.pipe(ws); ws.on('finish', () => ws.close(() => resolve())); ws.on('error', reject);
      }).on('error', reject);
    });
    this.downloading = get(WURL).then(() => { fs.renameSync(tmp, dst); this.emit('model', { p: 1, done: true }); return true; })
      .catch((e) => { try { fs.unlinkSync(tmp); } catch {} this.emit('model', { error: e.message }); this.emit('log', 'voice model download failed: ' + e.message); return false; })
      .finally(() => { this.downloading = null; });
    return this.downloading;
  }

  ensure() {
    if (this.proc) return this.proc;
    if (!fs.existsSync(path.join(modelsDir(), 'silero_vad.onnx'))) { this.emit('log', 'voice models missing'); return null; }
    const p = utilityProcess.fork(path.join(__dirname, 'voice-proc.js'), [], { serviceName: 'Rewynd Voice', stdio: 'pipe' });
    this.proc = p;
    p.on('message', (m) => this.onMessage(m));
    if (p.stderr) p.stderr.on('data', (d) => this.emit('log', 'voice: ' + d.toString().trim()));
    p.on('exit', () => { if (this.proc !== p) return; this.proc = null; if (this.restarts++ < 5) setTimeout(() => this.start(), 3000); });
    return p;
  }

  note(text) { try { const f = path.join(app.getPath('userData'), 'voice.log'); if (fs.existsSync(f) && fs.statSync(f).size > 400000) fs.writeFileSync(f, ''); fs.appendFileSync(f, `[${new Date().toISOString()}] ${text}\n`); } catch {} }

  onMessage(m) {
    if (m.type === 'hit') { this.note('SAVE heard: ' + m.text); if (settings.load().voice.enabled) this.emit('hit', m); }
    else if (m.type === 'heard') this.emit('heard', m);
    else if (m.type === 'level') this.emit('level', m.v);
    else if (m.type === 'log') { this.note(m.text); this.emit('log', m.text); }
    else if (m.type === 'ready') this.restarts = 0;
  }

  /** sound devices changed (a mic was plugged in or removed): reopen the chosen mic */
  remic() { if (this.proc) try { this.proc.postMessage({ type: 'remic' }); } catch {} }

  async start() {
    const s = settings.load();
    if (!(this.debug || s.voice.enabled)) { this.stop(); return; }
    if (!this.hasModel()) { const ok = await this.download(); if (!ok) return; }
    const p = this.ensure(); if (!p) return;
    p.postMessage({ type: 'config', cfg: this.config() });
  }
  stop() { const p = this.proc; this.proc = null; if (p) try { p.postMessage({ type: 'stop' }); setTimeout(() => { try { p.kill(); } catch {} }, 500); } catch {} }
  setDebug(on) { this.debug = on; this.start(); }
  state() { return { model: this.hasModel(), downloading: !!this.downloading }; }
}

module.exports = new Voice();
