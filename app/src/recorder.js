// Qumrh's replay: starts Qumrh's own capture engine (bin/qumrh-capture.exe, written in app/native/rec) and looks after its pieces.
//  * The engine takes the picture and packs it on the graphics card, and every sound on its own track, on one clock.
//  * The replay lives on DISK as 2-second mp4 pieces; old ones are deleted. RAM use stays flat no matter how long it is.
//  * Saving a clip = joining pieces without packing them again (instant).
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { EventEmitter } = require('events');
const { screen } = require('electron');
const bin = require('./bin');
const APP_T0 = Math.round((process.getCreationTime && process.getCreationTime()) || Date.now() - process.uptime() * 1000); // when Qumrh itself was opened
const settingsAll = require('./settings');
// 1.4.4: per-game settings — while a game with its own settings is in front, its quality, buffer and sound levels are used
let PROFILE = null;
const PROF_KEYS = ['bufferSeconds', 'fps', 'resolution', 'bitrate'];
function cfg() {
  const s = settings.load(); if (!PROFILE) return s;
  const o = { ...s, audio: { ...s.audio } };
  for (const k of PROF_KEYS) if (PROFILE[k] != null && PROFILE[k] !== '') o[k] = PROFILE[k];
  for (const k of ['gameVolume', 'micVolume', 'voiceVolume']) if (PROFILE[k] != null && PROFILE[k] !== '') o.audio[k] = Number(PROFILE[k]);
  return o;
}
// 1.3.9 what the recorder records with: without Qumrh Pro the picture is at most 1080p tall (1440p, 4K and "native" on a
// taller screen are made 1080p). The saved setting itself is left as the person picked it.
function freeHeight(s) {
  if (!s || require('./pro').active()) return s;
  const lim = require('./pro').FREE.height;
  if (Number(s.fps) > require('./pro').FREE.fps) s = { ...s, fps: require('./pro').FREE.fps }; // 1.3.11: 120 fps and up are Pro
  if (s.resolution === 'native') {
    let tall = 0; try { const { screen: scr } = require('electron'); tall = Math.max(0, ...scr.getAllDisplays().map((d) => Math.round(d.size.height * d.scaleFactor))); } catch {}
    return tall > lim ? { ...s, resolution: String(lim) } : s;
  }
  return Number(s.resolution) > lim ? { ...s, resolution: String(lim) } : s;
}
const settings = { ...settingsAll, load: (...a) => freeHeight(settingsAll.load(...a)) };

const SEG = 2; // seconds per segment
const APP_LABELS = { 'microsoft.mediaplayer': 'Media Player', 'microsoft.media.player': 'Media Player', 'zunemusic': 'Media Player', chrome: 'Chrome', msedge: 'Microsoft Edge', firefox: 'Firefox', brave: 'Brave', opera: 'Opera', spotify: 'Spotify', vlc: 'VLC', steam: 'Steam', telegram: 'Telegram', whatsapp: 'WhatsApp', zoom: 'Zoom', teams: 'Teams' };
const TRACK_NAMES = { mix: 'Mix (all sounds)', game: 'Game & PC', voice: 'Discord', mic: 'Microphone' };

/** Length of an mp4 piece, read from its index (a few small reads; no other program is started for it). 0 = unfinished. */
function mp4Seconds(file) {
  let fd; try { fd = fs.openSync(file, 'r'); } catch { return 0; }
  try {
    const h = Buffer.alloc(16); let pos = 0, end = fs.fstatSync(fd).size, inside = false;
    for (let n = 0; n < 4000 && pos + 8 <= end; n++) {
      if (fs.readSync(fd, h, 0, 16, pos) < 8) break;
      let len = h.readUInt32BE(0), hl = 8; const type = h.toString('latin1', 4, 8);
      if (len === 1) { len = Number(h.readBigUInt64BE(8)); hl = 16; } else if (len === 0) len = end - pos;
      if (len < hl) break;
      if (type === 'moov' && !inside) { inside = true; end = pos + len; pos += hl; continue; }
      if (type === 'mvhd') { const b = Buffer.alloc(32); fs.readSync(fd, b, 0, 32, pos + hl); const v = b[0], ts = v ? b.readUInt32BE(20) : b.readUInt32BE(12); return ts ? (v ? Number(b.readBigUInt64BE(24)) : b.readUInt32BE(16)) / ts : 0; }
      pos += len;
    }
  } catch {} finally { try { fs.closeSync(fd); } catch {} }
  return 0;
}

const SEG_RE = /^s[a-z0-9]+_(m\d+|mc|au)_\d{6,14}\.(ts|mp4)$/;   // the only files the buffer cleaner may ever delete
/** when a piece was begun (its file is made at its first picture) */
const born = (x) => { try { const st = fs.statSync(x.p); return st.birthtimeMs || st.ctimeMs || 0; } catch { return 0; } };
/** Buffer always lives in its own sub-folder, never mixed with saved clips. */
function bufDir(s) {
  const base = s.bufferDir || require('os').tmpdir();
  const dir = path.basename(base).toLowerCase() === '.rewynd-buffer' ? base : path.join(base, '.rewynd-buffer');
  return dir;
}

const pro = require('./pro');
// which graphics card family an encoder id belongs to, and the ids for each format
const encFamily = (id) => { const x = String(id || ''); return /nvenc/.test(x) ? 'nvenc' : /amf/.test(x) ? 'amf' : /qsv/.test(x) ? 'qsv' : /x264|_cpu_/.test(x) ? 'x264' : ''; };
const FMT_RATE = { hevc: 0.65, av1: 0.55 }; // the same picture quality needs less data: clips come out that much smaller

class Recorder extends EventEmitter {
  constructor() {
    super();
    this.procs = [];       // the capture engine
    this.session = '';
    this.running = false;
    this.encoder = null;   // what the engine said it packs the picture with
    this.saving = 0;
    this.adding = 0;       // clips being named, pictured and put in the library (main.js)
    this.rec = null;       // manual recording state
    this.fails = 0;        // times the engine stopped by itself, one after the other
    this.lighter = 0;      // 1 = the card is asked through Windows, 2 = the processor packs the picture (after the engine was taken down twice)
    this.muted = {};       // { mic: true, voice: true }: silenced from the quick menu until it is turned on again or Qumrh is closed
    this.holdTill = 0;     // the quick menu is open: old pieces wait, so what it shows can still be saved
    this.voicePid = 0;
    this.tracks = [];
  }

  // ---------- asking the helpers ----------
  /** Which voice-chat app is running (Discord, TeamSpeak, Teams, Zoom, WhatsApp...) — detected automatically. */
  async findVoiceApp() {
    const r = await bin.run(bin.audioHelper(), ['voice-apps'], { timeout: 4000 });
    try { const list = JSON.parse(r.stdout.trim() || '[]'); return list[0] || null; } catch { return null; }
  }

  trackName(kind) {
    if (kind === 'voice') return this.voiceName || 'Voice chat';
    if (/^app\d$/.test(kind)) return (this.appNames && this.appNames[kind]) || '';
    if (kind === 'game' && this.perApp) return 'Other sounds';
    return TRACK_NAMES[kind];
  }

  async listMics() {
    const r = await bin.run(bin.audioHelper(), ['list-mics'], { timeout: 8000 });
    try { return JSON.parse(r.stdout.trim()); } catch { return []; }
  }

  async foreground() {
    const r = await bin.run(bin.audioHelper(), ['foreground'], { timeout: 4000 });
    const [exe = '', title = ''] = r.stdout.trim().split('|');
    return { exe, title };
  }

  displays() {
    return screen.getAllDisplays().map((d, i) => ({
      index: i, id: d.id, primary: d.id === screen.getPrimaryDisplay().id,
      width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor),
      x: Math.round(d.bounds.x * d.scaleFactor), y: Math.round(d.bounds.y * d.scaleFactor)
    }));
  }

  /** Small preview of each screen so the user can see which number is which. */
  async monitorPreview(index, out) {
    const r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i',
      `ddagrab=output_idx=${index}:framerate=5,hwdownload,format=bgra`, '-frames:v', '1', '-vf', 'scale=320:-2', out], { timeout: 10000 });
    return r.ok && bin.has(out);
  }

  // ---------- lifecycle ----------
  // 1.4.7: one start at a time. Two of them together (a game seen while Qumrh itself was starting the replay) could leave
  // two capture engines running: twice the graphics work and twice the writing to the drive, until Qumrh was closed.
  start() {
    if (this._starting) return this._starting.then(() => (this.running ? undefined : this.start())); // turned off and on again while it was starting: it starts now
    if (this.running) return Promise.resolve();
    this.ready = false;
    this._starting = this._start().finally(() => { this._starting = null; });
    return this._starting;
  }
  /** the replay is not rolling yet, but it is about to: it is starting, or starting again with new settings */
  get coming() { return !!(this._starting || this._restarting) && !(this.running && this.ready); }

  async _start() {
    if (this.waitFor) { const w = this.waitFor; this.waitFor = null; await w.catch(() => {}); } // main.js: what this account may record with
    const s = cfg();
    fs.mkdirSync(bufDir(s), { recursive: true });
    try { require('child_process').execFile('attrib', ['+h', bufDir(s)], { windowsHide: true }, () => {}); } catch {}
    fs.mkdirSync(s.clipsDir, { recursive: true });
    for (let i = 0; this.saving && i < 120; i++) await new Promise((r) => setTimeout(r, 500)); // the last replay's pieces are still being made into a clip
    this.cleanBuffer(true);
    // tidy replay pieces older versions left next to saved clips (only files with the exact buffer-piece name)
    for (const d of [s.clipsDir, s.bufferDir]) { try { for (const n of fs.readdirSync(d)) if (SEG_RE.test(n)) fs.unlinkSync(path.join(d, n)); } catch {} }
    this.session = 's' + Date.now().toString(36);
    const monitors = (s.monitors && s.monitors.length ? s.monitors : [0]).slice(0, 4);

    // which sounds: each app on its own track (Windows 10 2004 and later), or everything the PC plays on older ones
    const audioInputs = [], each = Number(os.release().split('.')[2]) >= 19041;
    this.voicePid = 0;
    this.voiceName = '';
    if (s.audio.voiceApp && each) { const v = await this.findVoiceApp(); if (v) { this.voicePid = v.pid; this.voiceName = v.name; } }
    this.perApp = !!(s.audio.game && each);
    this.appNames = {};
    if (this.perApp) audioInputs.push({ kind: 'game', mode: 'apps', arg: String(this.voicePid || '') });
    else if (s.audio.game) audioInputs.push({ kind: 'game', mode: 'system', arg: '' });
    if (s.audio.voiceApp && each) audioInputs.push({ kind: 'voice', mode: 'include', arg: String(this.voicePid || 0) }); // its place is kept: opened later, its sound goes there
    if (s.audio.mic) audioInputs.push({ kind: 'mic', mode: 'mic', arg: s.audio.micId || 'default' });
    this.appActive = {};
    // free tracks: the engine gives each one to the next app that really plays sound and tells us that app's name
    if (this.perApp) for (let i = audioInputs.length, n = 1; i < 6; i++, n++) audioInputs.push({ kind: 'app' + n, mode: 'appsrc', arg: '' });
    this.tracks = audioInputs.length ? ['mix', ...audioInputs.map((a) => a.kind)] : [];

    await this.startEngine(s, monitors, audioInputs);
  }

  async startEngine(s, monitors, audioInputs) {
    const all = this.displays();
    const disp = (m) => all[m] || all[0];
    const outSize = (w, h) => { const oh = s.resolution === 'native' ? h : Math.min(h, Number(s.resolution) || h); return [Math.round(w * oh / h / 2) * 2, oh]; };
    const pics = [];
    const mode = this.forceMode || s.captureMode || 'screen'; // 1.4.1: a long recording with no game open records the screen
    if (mode === 'device') {
      // capture card: a 1080p picture (the card's own picture is fitted inside it)
      const [ow, oh] = outSize(1920, 1080);
      pics.push({ tag: 'm0', line: [`${this.session}_m0`, 'device', 0, 0, 1920, 1080, ow, oh, '', -1].join('|') });
    } else if (mode === 'window' || mode === 'game') {
      const d = disp(monitors[0]); const [ow, oh] = outSize(d.width, d.height);
      pics.push({ tag: 'm0', line: [`${this.session}_m0`, mode, d.x, d.y, d.width, d.height, ow, oh, '', d.index].join('|') });
    } else if (s.monitorMode === 'combined' && monitors.length > 1) {
      const ds = monitors.map(disp); const H = Math.max(...ds.map((d) => d.height));
      const W = Math.round(ds.reduce((a, d) => a + d.width * H / d.height, 0) / 2) * 2; const [ow, oh] = outSize(W, H);
      pics.push({ tag: 'mc', line: [`${this.session}_mc`, 'combined', 0, 0, W, H, ow, oh, ds.map((d) => `${d.x}:${d.y}:${d.width}:${d.height}:${d.index}`).join(','), -1].join('|') });
    } else {
      for (const m of monitors) { const d = disp(m); const [ow, oh] = outSize(d.width, d.height); pics.push({ tag: `m${m}`, line: [`${this.session}_m${m}`, 'screen', d.x, d.y, d.width, d.height, ow, oh, '', d.index].join('|') }); }
    }
    const lines = [
      `work=${path.join(require('electron').app.getPath('userData'))}`, `dir=${bufDir(s)}`,
      `window=${s.captureWindow || ''}`, `pics=${pics.length}`, ...pics.map((p, i) => `pic.${i}=${p.line}`), `fps=${s.fps}`, `kbps=${pro.cap('bitrate', s.bitrate) * 1000}`,
      `appstart=${APP_T0}`, ...(mode === 'game' && this.gameWin ? [`game=${String(this.gameWin).replace(/[\r\n]/g, ' ').trim()}`] : []), // 1.4.6: the game is known to the engine from its first moment
      `cursor=${s.showCursor ? 1 : 0}`, `noise=${s.audio.noiseSuppression ? 1 : 0}`,
      `encoder=${this.fmtWanted(s)}`, `kbps_fmt=${Math.round(pro.cap('bitrate', s.bitrate) * 1000 * (FMT_RATE[this.fmtWanted(s)] || 1))}`,
      // the graphics card packs the picture, unless the person picked the processor. A card whose driver took the engine down twice
      // is asked the other way (through Windows), and the processor does it if that fails too, until Qumrh is opened again.
      `gpu=${s.encoder === 'libx264' || this.lighter >= 2 ? 'x264' : 'auto'}`, ...(this.lighter === 1 && s.encoder !== 'libx264' ? ['order=windows,cpu'] : []),
    ];
    for (const a of audioInputs) {
      lines.push(`audio.${a.kind}=${a.mode}|${a.arg || ''}|${this.level(a.kind)}`);
    }
    if (mode === 'device' && s.captureDevice) lines.push(`device=${String(s.captureDevice).replace(/[|\r\n]/g, '')}`);
    if (mode === 'device' && s.captureDeviceAudio) lines.push(`device.audio=${String(s.captureDeviceAudio).replace(/[|\r\n]/g, '')}`);
    if (s.facecam && s.facecam.enabled && s.facecam.device) lines.push(`cam=${String(s.facecam.device).replace(/[|\r\n]/g, '')}|${s.facecam.corner || 'br'}|${s.facecam.size || 24}`);
    this.emit('log', `asked for: ${mode}, ${pics.map((p) => p.line.split('|').slice(2, 8).join(' ')).join(' + ')} (x y w h -> w h), ${s.fps} fps, ${s.bitrate} Mbps, ${this.fmtWanted(s)}, ${s.encoder === 'libx264' ? 'processor' : 'card'}${this.lighter ? ', way ' + this.lighter : ''}, sounds ${audioInputs.map((a) => a.kind + ':' + a.mode).join(' ') || 'none'}${s.facecam && s.facecam.enabled ? ', camera' : ''}, replay ${s.bufferSeconds} s`);
    const cfgFile = path.join(require('electron').app.getPath('userData'), 'capture-run.txt');
    fs.writeFileSync(cfgFile, lines.join('\n'), 'utf8');
    this.tracks = ['mix', ...audioInputs.map((a) => a.kind)];
    if (this.tracks.length === 1) this.tracks = [];
    this.running = true; this.tags = pics.map((p) => p.tag);
    this.levels = {}; for (const a of audioInputs) this.levels[a.kind] = this.level(a.kind); // what the engine records each sound at now
    this.liveScreen = mode === 'screen' && pics.length === 1 && pics[0].tag !== 'mc' ? Number(monitors[0]) : null; // the screen being recorded (can be switched live)
    const host = bin.capture();
    if (!bin.has(host)) { this.emit('log', 'capture engine missing'); this.emit('problem-shown', 'missing'); this.running = false; this.emit('status', this.status()); this.emit('problem', { kind: 'engine', msg: 'capture engine missing', info: {} }); return; }
    const p = bin.start(host, [cfgFile], { priority: -5, cwd: path.dirname(host) });
    this.procs.push(p); this.engineProc = p;
    if (this.gameWin) setTimeout(() => this.aimGame(this.gameWin, true), 1500);
    let buf = '', err = '';
    let stoppedEarly = () => {};
    const started = new Promise((res) => {
      const to = setTimeout(() => res(false), 20000); stoppedEarly = (v) => { clearTimeout(to); res(v); };
      p.stdout.on('data', (dd) => {
        buf += dd.toString(); let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (line.startsWith('STARTED')) {
            this.encoder = line.split(' ')[1]; if (cfg().lastEncoder !== this.encoder) try { settings.save({ lastEncoder: this.encoder }); } catch {}
            this.ready = true; setTimeout(() => { if (this.engineProc === p && this.ready) this.fails = 0; }, 60e3); // a quiet minute: all is well again
            this.soundNow(); // a level moved while it was starting
            this.emit('log', 'engine ' + line); this.emit('status', this.status()); clearTimeout(to); res(true);
          }
          else if (line.startsWith('ERROR')) { err = line; this.emit('log', 'engine ' + line); }
          else if (line.startsWith('LOG apptrack ')) { // "<track number>|<app name>": that track now belongs to this app
            const [n, label] = line.slice(13).split('|'); const kind = this.tracks[Number(n)];
            if (kind && /^app\d$/.test(kind)) { this.appNames[kind] = APP_LABELS[String(label || '').toLowerCase()] || label || kind; this.appActive[kind] = Date.now(); this.emit('log', `app track ${n} = ${label}`); this.emit('status', this.status()); }
          }
          else if (line.startsWith('LOG appactive ')) { const kind = this.tracks[Number(line.slice(14))]; if (kind) this.appActive[kind] = Date.now(); }
          else if (line.startsWith('LOG')) this.emit('log', 'engine ' + line.slice(4));
        }
      });
    });
    p.stderr.on('data', (dd) => { err = (err + dd.toString()).slice(-2000); });
    p.on('close', (code) => { stoppedEarly(false); this.onExit(p, code, err); });
    this.retention = setInterval(() => this.cleanBuffer(false), 4000);
    this.voiceWatch = setInterval(() => this.checkVoiceApp(), 30000);
    this.startedAt = Date.now();
    this.emit('status', this.status());
    const ok = await started;
    if (!ok && this.running && this.procs.includes(p)) { this.emit('log', 'engine did not start: ' + err); try { p.kill(); } catch {} }
  }

  onExit(p, code, err) {
    if (!this.running || !this.procs.includes(p)) return;
    this.ready = false; this.fails++;
    this.emit('log', `engine stopped (${code}): ${err}`);
    if (this.fails >= 2 && this.lighter < 2) { this.lighter++; this.emit('log', this.lighter === 1 ? 'the card is asked through Windows from now on' : 'the processor packs the picture from now on'); }
    if (/Media Feature Pack/i.test(err)) this.emit('problem-shown', 'media');
    if (this.fails === 3) this.emit('problem', { kind: 'engine', msg: `capture engine stopped 3 times (${code}): ${String(err || '').slice(-300)}`, info: { perApp: !!this.perApp } });
    const again = () => this.restart(this.fails < 6 ? 1500 : 15000), busy = this._restarting || this._starting;
    if (busy) busy.catch(() => {}).then(() => { if (this.running && this.engineProc === p) again(); }); else again(); // it stopped while starting: that start ends first
  }

  async stop(again) {
    if (!again) this._stops = (this._stops || 0) + 1;
    if (this.rec && this.running) await this.recordStop().catch((e) => this.emit('log', 'recording save failed ' + e.message)); // never lose a long recording
    this.running = false; this.ready = false; this.recOnly = false; this.forceMode = '';
    clearInterval(this.retention); clearInterval(this.voiceWatch);
    for (const p of this.procs) { try { p.stdin.write('stop\n'); } catch {} }
    await new Promise((r) => setTimeout(r, 600));
    for (const p of this.procs) { try { p.kill(); } catch {} }
    this.procs = [];
    this.emit('status', this.status());
  }

  restart(delay = 0) {
    if (this._restarting) return this._restarting; // already on its way: it reads the newest settings when it starts
    this._restarting = (async () => {
      if (this._starting) await this._starting.catch(() => {});
      if (this.rec) await this.recordStop();
      for (let i = 0; this.saving && i < 120; i++) await new Promise((r) => setTimeout(r, 500)); // a clip being saved needs the pieces a new start clears away
      const w = this._stops = (this._stops || 0);
      await this.stop(true);
      if (delay) await new Promise((r) => setTimeout(r, delay));
      if (w !== this._stops) return; // turned off by hand meanwhile: it stays off
      await this.start();
    })().finally(() => { this._restarting = null; });
    return this._restarting;
  }

  async checkVoiceApp() {
    if (!this.levels || !('voice' in this.levels)) return;
    const v = await this.findVoiceApp(), pid = v ? v.pid : 0, p = this.engineProc;
    // the voice chat was opened, closed or started again: its track follows it (nothing starts again, the replay keeps what it holds)
    if (pid === this.voicePid || !p || p.killed || !this.running) return;
    this.voicePid = pid; if (v) this.voiceName = v.name;
    try { p.stdin.write(`voice ${pid}\n`); } catch {}
    this.emit('log', pid ? 'voice app on its own track' : 'voice app closed'); this.emit('status', this.status());
  }

  /** The name FFmpeg gives this graphics card's encoder (for exporting / compressing in the editor). */
  // exports and shares are always H.264 (plays everywhere), on the same graphics card that records
  ffEncoder() { return ({ nvenc: 'h264_nvenc', amf: 'h264_amf', qsv: 'h264_qsv', x264: 'libx264' })[encFamily(this.encoder || settingsAll.load().lastEncoder)] || 'libx264'; }
  // 1.3.7: H.264, HEVC or AV1. A card that can't do the chosen format records H.264 by itself (the engine tries it next).
  fmtWanted(s) { return ['hevc', 'av1'].includes(s.videoFormat) && !this.fmtFailed ? s.videoFormat : 'h264'; }
  get format() { return /hevc|h265/.test(this.encoder || '') ? 'hevc' : /av1/.test(this.encoder || '') ? 'av1' : 'h264'; }

  status() {
    return { running: this.running && !this.recOnly, recOnly: !!(this.running && this.recOnly), encoder: this.encoder, tracks: this.tracks.filter((t) => t !== 'voice' || this.voicePid).map((t) => this.trackName(t)), muted: { ...this.muted }, sounds: Object.keys(this.levels || {}), voiceName: this.voiceName || '',
      recording: this.rec ? { since: this.rec.since, paused: !!this.rec.pausedAt } : null, startedAt: this.startedAt, voiceApp: !!this.voicePid,
      saving: (this.saving || 0) + (this.adding || 0), // a small notice in the window says so until the clip is in the library
      held: this.running && !this.recOnly ? Math.round(this.bufferedSeconds()) : 0, // seconds in memory now (the window counts on from here)
      screen: this.running && this.liveScreen != null ? this.liveScreen : null, screens: this.displays().length, format: this.format, formatWanted: this.fmtWanted(cfg()) };
  }

  /** capture card: let it go for the app's live preview (on = hold off), or take it back. */
  devHold(on) {
    const p = this.engineProc; if (!p || p.killed || (cfg().captureMode || 'screen') !== 'device') return false;
    try { p.stdin.write(on ? 'dev off\n' : 'dev on\n'); return true; } catch { return false; }
  }

  /** screen recording: move the picture to another screen without stopping (the clip and the long recording carry on). */
  switchScreen(index) {
    const p = this.engineProc, all = this.displays(), d = all[Number(index)];
    if (!p || p.killed || this.liveScreen == null || !d) return false;
    try { p.stdin.write(`screen ${d.x}|${d.y}|${d.index}\n`); } catch { return false; }
    this.liveScreen = d.index; this.emit('log', 'screen -> ' + (d.index + 1)); this.emit('status', this.status());
    return true;
  }

  /** game only: point the game capture at this window ("title:class:exe" in the engine's format). */
  aimGame(win, force) {
    if (!force && win === this.gameWin) return; this.gameWin = win;
    const p = this.engineProc; if (!p || p.killed || (cfg().captureMode || 'screen') !== 'game') return;
    try { p.stdin.write('game ' + win + '\n'); } catch {}
  }

  /** how loud a sound is recorded: the person's level, or silence while it is muted */
  level(k) { const a = cfg().audio; return this.muted[k] ? 0 : Number((k === 'mic' ? a.micVolume : k === 'voice' ? a.voiceVolume : a.gameVolume) ?? 1); }
  /** 1.4.8: louder, softer or muted while it records: nothing starts again, so the replay keeps what it holds. false = not possible now. */
  soundNow() {
    const p = this.engineProc; if (!p || p.killed || !this.running || !this.ready || !this.levels) return false;
    for (const k of ['game', 'voice', 'mic']) {
      const v = this.level(k); if (!(k in this.levels) || this.levels[k] === v) continue;
      if (!v) this.quietSince = { ...this.quietSince, [k]: Date.now() };
      this.levels[k] = v; try { p.stdin.write(`vol ${k} ${v}\n`); } catch { return false; }
    }
    return true;
  }
  mute(k, on) { this.muted[k] = !!on; const ok = this.soundNow(); this.emit('log', `${k} ${on ? 'muted' : 'on again'}`); this.emit('status', this.status()); return ok; }

  // ---------- buffer ----------
  segments(tag) {
    const s = cfg();
    let names = [];
    try { names = fs.readdirSync(bufDir(s)); } catch {}
    const prefix = `${this.session}_${tag}_`;
    return names.filter((n) => n.startsWith(prefix) && /\.(ts|mp4)$/.test(n))
      .map((n) => ({ n, i: Number(n.slice(prefix.length).replace(/\.(ts|mp4)$/, '')), p: path.join(bufDir(s), n) }))
      .sort((a, b) => a.i - b.i);
  }

  cleanBuffer(all) {
    const s = cfg();
    const dir = bufDir(s);
    let names = [];
    try { names = fs.readdirSync(dir).filter((n) => SEG_RE.test(n)); } catch { return; } // never touch anything else
    const rm = (n) => { try { fs.unlinkSync(path.join(dir, n)); } catch {} };
    if (all) { names.forEach(rm); return; }
    if (this.saving || this.holdTill > Date.now()) return;
    const keep = Math.ceil(pro.cap('bufferSeconds', s.bufferSeconds) / SEG) + 2; // above 20 min: Qumrh Pro
    for (const tag of this.tags || []) {
      const segs = this.segments(tag);
      const minKeep = this.rec ? this.rec.start[tag] : Infinity;
      for (const seg of segs.slice(0, Math.max(0, segs.length - keep))) if (seg.i < minKeep) rm(seg.n);
    }
    for (const n of names) if (!n.startsWith(this.session + '_')) rm(n); // leftovers from older sessions
  }

  // ---------- clips ----------
  /** The game a clip is from: only a real game (one seen full screen, known by its .exe) — never a window title
   *  (that gave "Discord voice rooms" and "Desktop" as games). Nothing found = "Desktop". */
  async gameName() {
    try {
      const games = require('./games');
      const { exe } = await this.foreground();
      const known = exe && games.byExe(exe);
      // only a program recognised as a game (1.3.1: marked when detected); Windows' own programs never name a clip
      if (known && known.name && games.knownGame(exe)) return known.name;
      // the game is behind (Discord, the desktop or Qumrh in front): the game played in the last half hour
      const g = this.lastGame && Date.now() - (this.lastGameAt || 0) < 30 * 60e3 && games.byExe(this.lastGame);
      if (g && g.name) return g.name;
      // 1.4.4: still nothing — look at what is running right now (a game behind Discord or the desktop)
      const run = await Promise.race([games.runningGame().catch(() => null), new Promise((r) => setTimeout(() => r(null), 4000))]);
      return (run && run.name) || 'Desktop';
    } catch { return 'Desktop'; }
  }

  stamp() {
    const d = new Date(), z = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}`;
  }

  /** Join buffer pieces into one clip (stream copy = instant). */
  joinSegments(...a) {
    const turn = (this._joins || Promise.resolve()).then(() => this.joinTurn(...a));
    this._joins = turn.catch(() => {}); return turn;
  }
  async joinTurn(segs, finalOut, tag, wantSeconds = 0, limit = 0, keepPart = false, tail = 0) {
    // written under a hidden .part name and renamed only when complete: the library never sees a half-made clip (no flicker)
    const out = finalOut + '.part';
    try { await this.joinOnce(segs, out, tag, wantSeconds, limit, tail); }
    catch (e) { // the newest piece may still be open for writing: try again without it
      if (!(segs.length > 1 && /\.mp4$/.test(segs[segs.length - 1].n))) throw e;
      await this.joinOnce(segs.slice(0, -1), out, tag, wantSeconds, limit);
    }
    // 1.4.4: a new clip keeps its unfinished name until the library has its picture and details, then moves to its place
    // in one step (it used to show up half-ready, vanish while being moved into its game's folder, then come back)
    if (keepPart) return out;
    try { fs.renameSync(out, finalOut); } catch (e) { fs.copyFileSync(out, finalOut); try { fs.unlinkSync(out); } catch {} }
    return finalOut;
  }
  /** 1.4.7: the most a save may read and write a second. While someone plays, a save takes a little longer and leaves the
   *  drive to the game (it used to run flat out: the drive went to 100% for a minute and the game stuttered). */
  saveRate(bytes, secs) {
    const mb = this.quiet && !this.quiet() ? 40e6 : 12e6;          // bytes read a second (as much again is written)
    const rate = Math.max(mb, Math.min(bytes / 90, 30e6)) / Math.max(1, bytes / Math.max(1, secs)); // a clip: about a minute and a half for the longest usual ones
    return rate < 200 ? ['-readrate', Math.max(2, rate).toFixed(1)] : [];
  }
  /** a process that only moves files: its reading and writing waits for everyone else's (the capture engine sets it) */
  beganAt(part) { const b = this._begin; return b && b.out === part && b.t0 ? b : null; }
  ioLow(p) { try { if (p && p.pid && this.engineProc && !this.engineProc.killed) this.engineProc.stdin.write('iolow ' + p.pid + '\n'); } catch {} }

  /** The pieces -> one clip, reading each piece once and writing the clip once.
   *  Before 1.4.7 a save wrote the clip, wrote it again to move its index to the front, then did both once more to cut the
   *  start: every clip cost 4 times its size in reading and 4 times in writing. The start is cut in the same pass now, and
   *  room for the index is left at the front from the beginning. false = these pieces need the older way. */
  async joinFast(segs, out, wantSeconds, limit, tail = 0) {
    if (!segs.length || !segs.every((x) => /\.mp4$/.test(x.n))) return false;
    let sum = 0, bytes = 0, begin = Infinity, wall = 0; const marks = [], durs = [];
    // begin: when the first piece's first picture was taken (each piece's file is made as it begins; the earliest of these answers is
    // the closest). Pieces say their exact length and nothing is left out between them.
    // marks holds the real moment each piece began next to its place in the clip (to put the keys pressed exactly where they belong).
    for (const x of segs) { const d = mp4Seconds(x.p); try { const b = fs.statSync(x.p).birthtimeMs; if (b > 0) begin = Math.min(begin, b - wall * 1000); } catch {} marks.push([wall * 1000, sum * 1000]); if (d > 0) wall += d; if (!(d > 0) || d > 60) { this.emit('log', `save: piece ${x.n} is not finished (${d})`); return false; } sum += d; durs.push(d); try { bytes += fs.statSync(x.p).size; } catch { return false; } }
    if (!limit && tail > 0.05) limit = Math.max(1, sum - tail); // what came after the key was pressed is left out
    const total = limit > 0 ? Math.min(sum, limit) : sum, extra = wantSeconds > 0 ? total - wantSeconds : 0, cut = extra > 0.02;
    const { maps, meta, sounds } = this.joinTracks(wantSeconds);
    const list = path.join(os.tmpdir(), `rewynd_${Date.now()}_${Math.random().toString(36).slice(2)}.txt`);
    fs.writeFileSync(list, segs.map((x, i) => `file '${x.p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'\nduration ${durs[i].toFixed(6)}`).join('\n'));
    const fps = Number(cfg().fps) || 60, room = Math.round(200e3 + total * (fps * 28 + sounds * 47 * 28));
    const args = (index) => ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', ...this.saveRate(bytes, sum), ...(cut ? ['-itsoffset', (-extra).toFixed(3)] : []),
      '-f', 'concat', '-safe', '0', '-i', list, ...maps, '-c', 'copy', '-bsf:a', 'aac_adtstoasc', ...(limit > 0 ? ['-t', (total - (cut ? extra : 0)).toFixed(3)] : []),
      ...(cut ? ['-avoid_negative_ts', 'disabled', '-use_editlist', '1'] : ['-fflags', '+genpts', '-avoid_negative_ts', 'make_zero']), ...index, ...meta, '-f', 'mp4', out];
    const opts = { timeout: 40 * 60e3, priority: 10, onSpawn: (p) => this.ioLow(p) }, t0 = Date.now();
    const eye = setInterval(() => { try { this.emit('saving', Math.min(0.99, fs.statSync(out).size / bytes)); } catch {} }, 500); // how far it is, from the size of what is written
    try {
      let r = await bin.run(bin.ffmpeg(), args(['-moov_size', String(room)]), opts);
      if (!r.ok && /moov_size|too small/i.test(r.stderr || '')) { this.emit('log', 'save: more room needed for the index'); r = await bin.run(bin.ffmpeg(), args([]), opts); } // the index goes at the end: every player reads that too
      if (!r.ok) { this.emit('log', 'save (one pass) failed: ' + String(r.stderr || '').trim().slice(-300)); try { fs.unlinkSync(out); } catch {} return false; }
      this._begin = { out, t0: Number.isFinite(begin) ? begin : 0, marks, cut: cut ? extra * 1000 : 0 };
      this.emit('log', `save: ${Math.round(bytes / 1e6)} MB, ${total.toFixed(1)} s of video, in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
      return true;
    } finally { clearInterval(eye); try { fs.unlinkSync(list); } catch {} }
  }
  /** only tracks that mean something go into a clip: an app's when it played sound during (or just before) it, the voice chat's
   *  when one was open, and one that was muted all along is left out */
  kept(secs) {
    const span = ((secs || 600) + 30) * 1000, now = Date.now(), silent = (t) => this.levels && this.levels[t] === 0 && now - ((this.quietSince || {})[t] || 0) > span;
    return this.tracks.map((t, i) => i).filter((i) => { const t = this.tracks[i]; if (silent(t)) return false; if (t === 'voice') return !!this.voiceName; return !/^app\d$/.test(t) || !!(this.appNames[t] && now - (this.appActive[t] || 0) < span); });
  }
  keptNames(secs) { return this.kept(secs).map((i) => this.trackName(this.tracks[i])); }
  /** which sounds go in the clip, with their names (sound is inside the same pieces, already in sync) */
  joinTracks(wantSeconds) {
    const maps = ['-map', '0:v'], meta = ['-metadata:s:v:0', 'handler_name=Video', ...(this.format === 'hevc' ? ['-tag:v', 'hvc1'] : [])]; // hvc1: the tag Windows and browsers play
    if (!this.tracks.length) return { maps, meta, sounds: 0 };
    const keep = this.kept(wantSeconds);
    keep.forEach((i, o) => { maps.push('-map', `0:a:${i}?`); meta.push(`-metadata:s:a:${o}`, `title=${this.trackName(this.tracks[i])}`, `-metadata:s:a:${o}`, `handler_name=${this.trackName(this.tracks[i])}`); });
    meta.push('-disposition:a:0', 'default');
    return { maps, meta, sounds: keep.length };
  }
  async joinOnce(segs, out, tag, wantSeconds = 0, limit = 0, tail = 0) {
    if (await this.joinFast(segs, out, wantSeconds, limit, tail)) return;
    // the slower, more forgiving way (a piece whose length could not be read)
    const list = path.join(os.tmpdir(), `rewynd_${Date.now()}_${Math.random().toString(36).slice(2)}.txt`);
    fs.writeFileSync(list, segs.map((x) => `file '${x.p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
    const inputs = ['-f', 'concat', '-safe', '0', '-i', list], { maps, meta } = this.joinTracks(wantSeconds), ts = ['-fflags', '+genpts', '-avoid_negative_ts', 'make_zero'];
    const r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', ...inputs, ...maps, '-c', 'copy', '-bsf:a', 'aac_adtstoasc',
      ...ts, ...(limit > 0 ? ['-t', limit.toFixed(3)] : []), '-movflags', '+faststart', ...meta, '-f', 'mp4', out], { timeout: 120000 });
    try { fs.unlinkSync(list); } catch {}
    if (!r.ok) { try { fs.unlinkSync(out); } catch {} throw new Error(r.stderr || 'join failed'); }
    // exact length: pieces start on keyframes (every 2 s); the extra start is hidden with an mp4 edit list (no re-encode, ~1 s)
    if (wantSeconds > 0) {
      const pr = await bin.run(bin.ffmpeg(), ['-hide_banner', '-nostdin', '-i', out], { timeout: 20000 });
      const dm = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(pr.stderr || ''), extra = (dm ? Number(dm[1]) * 3600 + Number(dm[2]) * 60 + Number(dm[3]) : NaN) - wantSeconds;
      if (extra > 0.02) {
        const tmp = out + '.trim.part';
        const t = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-itsoffset', (-extra).toFixed(3), '-i', out, '-map', '0', '-c', 'copy',
          '-avoid_negative_ts', 'disabled', '-use_editlist', '1', '-movflags', '+faststart', ...meta, '-f', 'mp4', tmp], { timeout: 120000 });
        if (t.ok) { try { fs.unlinkSync(out); fs.renameSync(tmp, out); } catch {} } else try { fs.unlinkSync(tmp); } catch {}
      }
    }
  }

  /** monitor: 'all' or a screen index (0, 1, ...) -> save only that screen. */
  /** Seconds of picture the replay holds right now (leaving out the last `skipEnd` seconds). */
  bufferedSeconds(skipEnd = 0, whole = false) {
    if (!this.running || !this.tags || !this.tags.length) return 0;
    const tag = this.tags[0], drop = Math.ceil((skipEnd || 0) / SEG);
    let segs = this.segments(tag); if (drop) segs = segs.slice(0, -drop);
    // "don't overlap" on: only what came after the previous clip counts (so the message says the clip's real length)
    const ls = this.lastSaved && this.lastSaved[tag];
    if (!whole && cfg().noOverlap && ls && ls.session === this.session) segs = segs.filter((x) => x.i > ls.i);
    return Math.max(0, segs.length * SEG);
  }

  /** the picture at each of these moments (seconds before `at`), side by side in one small JPEG, for the quick menu */
  async frames(list, at) {
    const tag = this.tags && this.tags[0]; if (!this.running || !tag) return '';
    const segs = this.segments(tag).filter((x) => /\.mp4$/.test(x.n)).slice(0, -1).map((x) => ({ ...x, b: born(x) })); if (!segs.length) return '';
    const pick = list.map((sec) => { const t = at - sec * 1000; let k = segs.length - 1; while (k > 0 && segs[k].b > t) k--; return segs[k]; });
    const out = path.join(os.tmpdir(), `smrh_ov_${Date.now()}.jpg`), fc = pick.map((_, i) => `[${i}:v]trim=end_frame=1,scale=320:180:force_original_aspect_ratio=increase:flags=fast_bilinear,crop=320:180,setsar=1,format=yuvj420p[v${i}]`).join(';') + (pick.length > 1 ? `;${pick.map((_, i) => `[v${i}]`).join('')}hstack=inputs=${pick.length}[o]` : ';[v0]null[o]');
    const r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', ...pick.flatMap((x) => ['-probesize', '32', '-analyzeduration', '0', '-t', '0.05', '-threads', '1', '-an', '-i', x.p]), '-filter_complex', fc, '-map', '[o]', '-frames:v', '1', '-q:v', '5', out], { timeout: 8000, priority: 0 }); // someone is waiting for it, and it is over in a moment
    try { const b = fs.readFileSync(out); fs.unlinkSync(out); return b.length ? 'data:image/jpeg;base64,' + b.toString('base64') : ''; } catch { this.emit('log', 'quick menu pictures: ' + String(r.stderr || '').slice(0, 200)); return ''; }
  }

  /** a very small picture of the last seconds (the phone shows it blurred, as the background of its remote) */
  async still() {
    const tag = this.tags && this.tags[0]; if (!this.running || !tag) return '';
    const seg = this.segments(tag).slice(0, -1).pop(); if (!seg) return '';
    const out = path.join(os.tmpdir(), `smrh_st_${Date.now()}.jpg`);
    await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-threads', '1', '-an', '-i', seg.p, '-frames:v', '1', '-vf', 'scale=72:-2:flags=fast_bilinear', '-pix_fmt', 'yuvj420p', '-q:v', '7', out], { timeout: 8000 });
    try { const b = fs.readFileSync(out); fs.unlinkSync(out); return b.length < 2500 ? b.toString('base64') : ''; } catch { return ''; }
  }

  async saveClip(seconds, source = 'hotkey', monitor = 'all', opts = {}) {
    if (!this.running) throw new Error('buffer not running');
    const drop = Math.ceil(Math.max(0, Number(opts.skipEnd) || 0) / SEG); // pieces recorded after the moment that matters (a game that closed 20 s ago)
    const s = cfg(), endAt = Number(opts.endAt) > 0 ? Math.min(Date.now(), Number(opts.endAt)) : Date.now(); // endAt: the clip ends when the quick menu was opened, not when its button was pressed
    this.emit('log', `clip asked: ${seconds} s by ${source}, ${Math.round(this.bufferedSeconds())} s held${this.ready ? '' : ', engine NOT ready'}`);
    this.saving++; this.emit('status', this.status());
    try {
      // name lookup runs while the current segment receives the moment the user reacted to
      const [game] = await Promise.all([this.gameName(), new Promise((r) => setTimeout(r, 300))]);
      let base = `${game} ${this.stamp()}`; // two saves in the same second (1 min and 5 min together): each has its own file
      this._names = (this._names || []).slice(-20); for (let i = 2, b = base; this._names.includes(base); i++) base = `${b} ${i}`;
      this._names.push(base);
      const n = Math.ceil(seconds / SEG) + 2;
      const files = [];
      this.lastSaved = this.lastSaved || {};
      const only = monitor === 'all' || monitor === undefined || monitor === null ? null : `m${monitor}`;
      const tags = only && this.tags.includes(only) ? [only] : this.tags;
      for (const tag of tags) {
        const all = drop ? this.segments(tag).slice(0, -drop) : this.segments(tag).filter((x, i) => !i || !opts.endAt || born(x) < endAt);
        let segs = all.slice(-n);
        // "don't overlap": start right after the previous clip of this session
        // (opts.whole: the person pointed at the very moment in the quick menu: it is that long, whatever was saved before)
        if (!opts.whole && s.noOverlap && this.lastSaved[tag] && this.lastSaved[tag].session === this.session) segs = segs.filter((x) => x.i > this.lastSaved[tag].i);
        if (!segs.length) { this.emit('log', `! clip: nothing to save from ${tag} (${all.length} pieces there)`); continue; }
        this.lastSaved[tag] = { session: this.session, i: segs[segs.length - 1].i };
        const suffix = this.tags.length > 1 ? ` (${tag === 'mc' ? 'all screens' : 'screen ' + (Number(tag.slice(1)) + 1)})` : '';
        const out = path.join(s.clipsDir, `${base}${suffix}.mp4`);
        if (segs.length < 2 && s.noOverlap) continue; // nothing new since the previous clip
        const whole = segs.length === Math.min(n, all.length); // not shortened by "don't overlap"
        // the newest piece is still being written: it closes within two seconds, then the clip is cut at the moment of the press
        let last = segs[segs.length - 1], tail = 0;
        if (/\.mp4$/.test(last.n)) {
          const until = Date.now() + SEG * 1000 + 1500;
          while (!(mp4Seconds(last.p) > 0) && this.running && Date.now() < until) await new Promise((r) => setTimeout(r, 120));
          const d = mp4Seconds(last.p);
          if (d > 0) { let b = 0; try { b = fs.statSync(last.p).birthtimeMs || 0; } catch {} if (b && !drop) tail = Math.max(0, Math.min(d - 0.1, (b + d * 1000 - endAt) / 1000 - 0.3)); }
          else if (segs.length > 1) segs = segs.slice(0, -1);
        }
        const part = await this.joinSegments(segs, out, tag, whole ? seconds : 0, 0, true, tail);
        files.push(out);
        this.emit('clip', { file: part, final: out, game, seconds, source, endAt, began: this.beganAt(part), tracks: this.keptNames(seconds) });
      }
      return files;
    } finally { this.saving--; this.emit('status', this.status()); }
  }

  // ---------- manual recording (uses the same segments: zero extra load) ----------
  recordStart() {
    if (!this.running || this.rec) return;
    const start = {};
    for (const tag of this.tags) { const segs = this.segments(tag); start[tag] = segs.length ? segs[segs.length - 1].i : 0; }
    this.rec = { start, since: Date.now(), ranges: [], pausedAt: null, ignore: {}, pausedMs: 0, pauseT: 0 }; this.emit('log', 'recording started');
    this.emit('status', this.status());
  }

  recordPause() {
    if (!this.rec) return;
    const cur = {};
    for (const tag of this.tags) { const segs = this.segments(tag); cur[tag] = segs.length ? segs[segs.length - 1].i : 0; }
    if (!this.rec.pausedAt) { this.rec.pausedAt = cur; this.rec.pauseT = Date.now(); }
    else { // resume: drop the paused range
      for (const tag of this.tags) this.rec.ranges.push({ tag, from: this.rec.pausedAt[tag] + 1, to: cur[tag] - 1 });
      this.rec.pausedMs += Date.now() - (this.rec.pauseT || Date.now()); this.rec.pausedAt = null;
    }
    this.emit('status', this.status());
  }

  async recordStop() {
    if (!this.rec) return [];
    const rec = this.rec; const s = cfg();
    if (rec.pausedAt) this.recordPause();
    const stopAt = Date.now(); this.emit('log', `recording stopped after ${Math.round((stopAt - rec.since) / 1000)} s`);
    this.saving++; this.emit('status', this.status());
    const files = [];
    try {
      // 1.4.1: the recording is exactly from "start" to "stop". The piece being written when stop was pressed is still
      // open: wait until it closes (the next piece begins) so the end is not lost, then cut the extra before the start
      // and after the stop (pieces are 2 s long and begin on their own clock).
      const until = Date.now() + SEG * 1000 + 2500;
      const closed = () => this.tags.every((tag) => this.segments(tag).some((x) => born(x) > stopAt));
      while (this.running && !closed() && Date.now() < until) await new Promise((r) => setTimeout(r, 150));
      const game = await this.gameName();
      for (const tag of this.tags) {
        let segs = this.segments(tag).filter((x) => x.i >= rec.start[tag] &&
          !rec.ranges.some((r) => r.tag === tag && x.i >= r.from && x.i <= r.to));
        segs = segs.filter((x, k) => k === 0 || born(x) <= stopAt); // a piece that began after stop is not part of it
        if (!segs.length) continue;
        const out = path.join(s.clipsDir, `${game} recording ${this.stamp()}${this.tags.length > 1 ? ' ' + tag : ''}.mp4`);
        const b0 = born(segs[0]), head = b0 ? Math.max(0, Math.min(SEG + 1, (rec.since - b0) / 1000)) : 0;
        const want = Math.max(1, (stopAt - rec.since - (rec.pausedMs || 0)) / 1000);
        const part = rec.ranges.length ? await this.joinSegments(segs, out, tag, 0, 0, true) // paused in between: pieces are cut at their edges
          : await this.joinSegments(segs, out, tag, want, head + want, true);
        files.push(out);
        this.emit('clip', { file: part, final: out, game, seconds: Math.round(want), source: 'recording', endAt: stopAt, startAt: rec.since, began: rec.ranges.length ? null : this.beganAt(part), tracks: this.keptNames(want) });
      }
    } finally { this.rec = null; this.saving--; this.emit('status', this.status()); }
    return files;
  }

  async screenshot() {
    const s = cfg();
    const game = await this.gameName();
    const out = path.join(s.clipsDir, `${game} ${this.stamp()}.png`);
    const idx = (s.monitors && s.monitors[0]) || 0;
    let r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i',
      `ddagrab=output_idx=${idx}:framerate=10,hwdownload,format=bgra`, '-frames:v', '1', out], { timeout: 8000 });
    if (!r.ok && this.tags && this.tags[0]) { // fallback: last frame of the newest segment
      const segs = this.segments(this.tags[0]); const last = segs[segs.length - 2] || segs[segs.length - 1];
      if (last) r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-sseof', '-0.2', '-i', last.p, '-frames:v', '1', out], { timeout: 8000 });
    }
    if (!r.ok) throw new Error('screenshot failed');
    this.emit('clip', { file: out, game, source: 'screenshot', seconds: 0, tracks: [] });
    return out;
  }
}

module.exports = new Recorder();
module.exports.TRACK_NAMES = TRACK_NAMES;
module.exports.mp4Seconds = mp4Seconds;
/** 1.4.4: use a game's own settings (null = the normal ones). true when that changes what is recorded. */
module.exports.setProfile = (p) => { const before = JSON.stringify(PROFILE); PROFILE = p || null; return before !== JSON.stringify(PROFILE); };
module.exports.profile = () => PROFILE;
