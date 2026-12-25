// Clip library: metadata, thumbnails, editor exports, compression. All local.
const fs = require('fs');
const LM = require('../renderer/lookmath.js');
const lnum = LM.num;
const path = require('path');
const os = require('os');
const { shell } = require('electron');
const bin = require('./bin');
const settings = require('./settings');

const metaDir = () => path.join(settings.load().clipsDir, '.smrh');
const metaFile = () => path.join(metaDir(), 'library.json');
const thumbsDir = () => path.join(metaDir(), 'thumbs');

let db = null;
function loadDb() {
  if (db && db.__dir === settings.load().clipsDir) return db;
  try { db = JSON.parse(fs.readFileSync(metaFile(), 'utf8')); } catch { db = {}; }
  Object.defineProperty(db, '__dir', { value: settings.load().clipsDir, enumerable: false, writable: true });
  return db;
}
function saveDb() { fs.mkdirSync(metaDir(), { recursive: true }); fs.writeFileSync(metaFile(), JSON.stringify(loadDb(), null, 1)); }
function update(name, patch) { const d = loadDb(); d[name] = { ...(d[name] || {}), ...patch }; saveDb(); return d[name]; }

// 1.3.7: collections (named groups a clip can be in, several at once) and tags (#clutch, #funny…), kept next to the clips
const colFile = () => path.join(metaDir(), 'collections.json');
function cols() { try { const x = JSON.parse(fs.readFileSync(colFile(), 'utf8')); return Array.isArray(x) ? x : []; } catch { return []; } }
function colsSave(list) {
  const seen = new Set();
  const clean = (Array.isArray(list) ? list : []).slice(0, 60).map((c) => ({ id: String(c.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 16) || Math.random().toString(36).slice(2, 10), name: String(c.name || '').trim().slice(0, 40), color: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#ffc93c' }))
    .filter((c) => c.name && !seen.has(c.id) && seen.add(c.id));
  fs.mkdirSync(metaDir(), { recursive: true }); fs.writeFileSync(colFile(), JSON.stringify(clean, null, 1));
  const ids = new Set(clean.map((c) => c.id)), d = loadDb(); let ch = false; // a deleted collection leaves no trace on clips (the clips stay)
  for (const k of Object.keys(d)) if (Array.isArray(d[k].cols) && d[k].cols.some((x) => !ids.has(x))) { d[k].cols = d[k].cols.filter((x) => ids.has(x)); ch = true; }
  if (ch) saveDb();
  return clean;
}
const tagClean = (t) => String(t || '').replace(/^#+/, '').replace(/[\s,#]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30);
/** Change several clips at once: { tags } replaces, { addTags, removeTags, addCol, removeCol } adjust. */
function meta(names, patch) {
  const d = loadDb(), p = patch || {};
  for (const n of (Array.isArray(names) ? names : [names]).slice(0, 2000)) {
    const e = d[n] = { ...(d[n] || {}) };
    let tags = Array.isArray(p.tags) ? p.tags.map(tagClean) : [...(e.tags || [])];
    if (p.addTags) tags.push(...p.addTags.map(tagClean));
    if (p.removeTags) { const r = new Set(p.removeTags.map((x) => tagClean(x).toLowerCase())); tags = tags.filter((x) => !r.has(x.toLowerCase())); }
    const seenT = new Set(); e.tags = tags.filter((x) => x && !seenT.has(x.toLowerCase()) && seenT.add(x.toLowerCase())).slice(0, 20);
    let cs = Array.isArray(p.cols) ? p.cols.map(String) : [...(e.cols || [])];
    if (p.addCol && !cs.includes(String(p.addCol))) cs.push(String(p.addCol));
    if (p.removeCol) cs = cs.filter((x) => x !== String(p.removeCol));
    e.cols = [...new Set(cs)].slice(0, 30);
  }
  saveDb(); return true;
}

/** What a video holds (length, picture size, frame rate, its sound tracks and their names), read from ffmpeg's own
 *  description of the file (Qumrh no longer ships a second, separate program just for this). */
function parseInfo(txt) {
  const out = { duration: 0, width: undefined, height: undefined, fps: 60, streams: [] };
  const d = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(txt); if (d) out.duration = Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]);
  let cur = null, inMeta = false;
  for (const line of String(txt).split(/\r?\n/)) {
    const st = /^\s*Stream #\d+:\d+(?:\[[^\]]*\])?(?:\([^)]*\))?:\s*(Video|Audio|Data|Subtitle|Attachment):\s*(.*)$/.exec(line);
    if (st) { cur = { type: st[1].toLowerCase(), info: st[2], tags: {} }; out.streams.push(cur); inMeta = false; continue; }
    if (!cur) continue;
    if (/^\s{4,}Metadata:\s*$/.test(line)) { inMeta = true; continue; }
    const kv = /^\s{6,}([A-Za-z_]+)\s*:\s?(.*)$/.exec(line);
    if (inMeta && kv) { const k = kv[1].toLowerCase(); if (!(k in cur.tags)) cur.tags[k] = kv[2].trim(); continue; }
    if (!/^\s{6,}/.test(line)) { inMeta = false; if (!/^\s{4}/.test(line)) cur = null; }
  }
  const v = out.streams.find((x) => x.type === 'video');
  if (v) {
    const wh = /(?:^|[\s,(])(\d{2,5})x(\d{2,5})(?=[\s,\[]|$)/.exec(v.info); if (wh) { out.width = Number(wh[1]); out.height = Number(wh[2]); }
    const fr = /([\d.]+)(k?) (?:fps|tbr)/.exec(v.info); if (fr) out.fps = Number(fr[1]) * (fr[2] ? 1000 : 1) || 60;
    // a screen recording is often "variable": its average (fps) is low when little moves; its real rate is the tbr
    const tb = /([\d.]+)(k?) tbr/.exec(v.info); if (tb) { const r = Number(tb[1]) * (tb[2] ? 1000 : 1); if (r > out.fps && r <= 240) out.fps = r; }
  }
  return out;
}
async function probe(file) {
  const r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-nostdin', '-i', file], { timeout: 15000 });
  try {
    const j = parseInfo(r.stderr);
    if (!j.streams.length && !j.duration) throw new Error('unreadable');
    return {
      duration: j.duration, width: j.width, height: j.height, fps: j.fps,
      tracks: (() => {
        const au = j.streams.filter((x) => x.type === 'audio');
        const guess = au.length === 4 ? ['Mix (all sounds)', 'Game & PC', 'Voice chat', 'Microphone'] : au.length === 3 ? ['Mix (all sounds)', 'Game & PC', 'Microphone'] : ['Mix (all sounds)', 'Game & PC'];
        return au.map((x, i) => {
          const tg = x.tags || {}; const h = tg.handler_name && !/^(SoundHandler|Sound Media Handler)$/i.test(tg.handler_name) ? tg.handler_name : '';
          return tg.title || h || guess[i] || `Track ${i + 1}`;
        });
      })()
    };
  } catch { return { duration: 0, tracks: [], fps: 60 }; }
}

async function thumb(file, as) {
  fs.mkdirSync(thumbsDir(), { recursive: true });
  const out = path.join(thumbsDir(), (as || path.basename(file)) + '.jpg');
  if (bin.has(out)) return out;
  if (/\.png$/i.test(file)) {
    await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-vf', 'scale=384:-2', out], { timeout: 15000 });
  } else {
    await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-ss', '1', '-i', file, '-frames:v', '1', '-vf', 'scale=384:-2', '-q:v', '4', out], { timeout: 15000 });
  }
  return bin.has(out) ? out : '';
}

const safeDir = (g) => String(g || 'Desktop').replace(/[\\/:*?"<>|.]/g, '').trim().slice(0, 60) || 'Desktop';
async function register(info) {
  let file = info.file;
  const s = settings.load();
  // 1.4.4: a new clip arrives under its unfinished ".part" name: its details and picture are made first, then it moves to its
  // final place (game folder, length in the name) in ONE step — the library never shows it half-ready or moving
  const part = /\.part$/i.test(file), real = info.final || (part ? file.replace(/\.part$/i, '') : file);
  let dir = path.dirname(real), base = path.basename(real);
  if (s.organizeByGame && path.resolve(dir) === path.resolve(s.clipsDir) && info.source !== 'edit' && info.source !== 'compress') {
    const gd = path.join(s.clipsDir, safeDir(info.game));
    try { fs.mkdirSync(gd, { recursive: true }); dir = gd; } catch {}
  }
  const p = /\.png$/i.test(real) ? { duration: 0, tracks: [] } : await probe(file);
  // smart name: "Game 2026-11-21 18-13-05 (1m05s).mp4" -> the length is in the name too
  if (p.duration && ['hotkey', 'voice', 'phone', 'recording', 'overlay', 'kill'].includes(info.source) && !/\(\d+m?\d*s?\)\.mp4$/i.test(base)) {
    const d = Math.round(p.duration), lab = d >= 60 ? `${Math.floor(d / 60)}m${d % 60 ? String(d % 60).padStart(2, '0') + 's' : ''}` : `${d}s`;
    base = base.replace(/\.mp4$/i, ` (${lab}).mp4`);
  }
  let to = path.join(dir, base);
  if (to !== file && fs.existsSync(to)) { const ext = path.extname(base), st = base.slice(0, -ext.length); for (let i = 2; i < 50 && fs.existsSync(to); i++) to = path.join(dir, `${st} (${i})${ext}`); }
  const t = await thumb(file, path.basename(to));
  if (to !== file) {
    let moved = false;
    for (let i = 0; i < 8 && !moved; i++) { try { fs.renameSync(file, to); moved = true; } catch { await new Promise((r) => setTimeout(r, 300)); } }
    if (!moved && part) { try { fs.copyFileSync(file, to); fs.unlinkSync(file); moved = true; } catch {} }
    if (moved) file = to;
  }
  const name = path.basename(file);
  const entry = update(name, { game: info.game, source: info.source, created: Date.now(), ...p, thumb: t, ...(info.facecam ? { facecam: info.facecam } : {}) });
  enforceLimit().catch(() => {}); cleanup().catch(() => {});
  return { name, file, ...entry };
}

// ---------------------------------------------------------------- 1.1.5 tools
/** A part of a clip -> animated GIF (two passes: own colour palette, so it looks clean and stays small). */
async function gif(file, { start = 0, end = 0, fps = 15, width = 480 } = {}, onProgress) {
  const p = await probe(file); const e = Math.min(end || p.duration, start + 30); // GIFs longer than 30 s get huge
  const out = file.replace(/\.mp4$/i, ` ${Math.floor(start)}s.gif`);
  const job = jobDir();
  try {
    const vf = `fps=${fps},scale=${width}:-2:flags=lanczos`;
    if (onProgress) onProgress(0.1);
    const pal = path.join(job, 'pal.png');
    let r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-ss', f3(start), '-t', f3(e - start), '-i', file, '-vf', `${vf},palettegen=stats_mode=diff`, pal], { timeout: 300000, cwd: job });
    if (!r.ok) throw new Error(cleanErr(r.stderr));
    if (onProgress) onProgress(0.5);
    r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-ss', f3(start), '-t', f3(e - start), '-i', file, '-i', pal, '-lavfi', `${vf}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`, '-loop', '0', out], { timeout: 600000, cwd: job });
    if (!r.ok) throw new Error(cleanErr(r.stderr));
    if (onProgress) onProgress(1);
    return out;
  } finally { rmJob(job); }
}

/** Loud moments (shouts, explosions, laughs): sudden jumps of the sound above the clip's usual level. Cached per clip. */
async function highlights(file) {
  const n = path.basename(file); const d = loadDb();
  if (d[n] && Array.isArray(d[n].highlights)) return d[n].highlights;
  const p = await probe(file);
  if (!p.duration || !p.tracks.length) return [];
  const r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-nostats', '-i', file, '-map', '0:a:0', '-af', 'aresample=8000,asetnsamples=n=4000:p=0,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level', '-f', 'null', '-'], { timeout: 300000 });
  const txt = r.stderr + r.stdout; const vals = [];
  const re = /pts_time:([\d.]+)[\s\S]*?RMS_level=(-?[\d.]+|-inf)/g; let m;
  while ((m = re.exec(txt))) vals.push({ t: Number(m[1]), db: m[2] === '-inf' ? -90 : Number(m[2]) });
  if (vals.length < 8) { update(n, { highlights: [] }); return []; }
  const sorted = vals.map((v) => v.db).sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)], top = sorted[Math.floor(sorted.length * 0.97)];
  const thr = Math.max(med + 9, top - 3, -30);
  const out = [];
  for (let i = 0; i < vals.length; i++) {
    const v = vals[i]; if (v.db < thr) continue;
    const before = vals.slice(Math.max(0, i - 6), i).reduce((a, x) => a + x.db, 0) / Math.max(1, Math.min(6, i));
    if (i > 0 && v.db - before < 6) continue; // a jump, not a steady loud part
    if (out.length && v.t - out[out.length - 1].t < 8) { if (v.db > out[out.length - 1].db) out[out.length - 1] = { t: v.t, db: v.db }; continue; }
    out.push({ t: v.t, db: v.db });
  }
  const res = out.sort((a, b) => b.db - a.db).slice(0, 12).sort((a, b) => a.t - b.t).map((x) => Math.max(0, +(x.t - 1).toFixed(2)));
  update(n, { highlights: res });
  return res;
}

/** Copy or move clips to another folder (their notes, thumbnails and stars go with a move). */
async function copyTo(files, dir, move) {
  fs.mkdirSync(dir, { recursive: true }); let ok = 0;
  for (const f of files) {
    let to = path.join(dir, path.basename(f));
    for (let i = 2; fs.existsSync(to); i++) to = path.join(dir, path.basename(f, path.extname(f)) + ` (${i})` + path.extname(f));
    try {
      if (move) { try { fs.renameSync(f, to); } catch { fs.copyFileSync(f, to); fs.unlinkSync(f); }
        const d = loadDb(), o = path.basename(f); if (d[o] && path.basename(to) !== o) { d[path.basename(to)] = d[o]; delete d[o]; saveDb(); } }
      else fs.copyFileSync(f, to);
      ok++;
    } catch {}
  }
  return ok;
}

/** Free / total space of the drive the clips are saved on. */
function disk() {
  try { const st = fs.statfsSync(settings.load().clipsDir); return { free: st.bavail * st.bsize, total: st.blocks * st.bsize }; } catch { return null; }
}

// clips that older versions named after a window or a Windows part ("brave", "chatting - Discord", "Microsoft Windows Operating
// System"…) are shown as Desktop: the game filters and "top game" only list real games (the files keep their names)
const NOT_A_GAME_NAME = /operating system|^microsoftr? windowsr?$|^(brave|chrome|google chrome|microsoft edge|msedge|firefox|opera( gx)?|discord|steam|explorer|file explorer|spotify|telegram|whatsapp|vlc|youtube|netflix|twitch|qumrh|rewynd|electron|task manager|settings|notepad|visual studio code|code)$| - (discord|brave|google chrome|microsoft edge|mozilla firefox|opera|youtube|visual studio code|file explorer)$/i;
const cleanGame = (g) => (g && NOT_A_GAME_NAME.test(String(g).trim()) ? 'Desktop' : g);
async function list() {
  const s = settings.load();
  const files = [];
  const scan = (dir, depth) => {
    let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (e.isDirectory()) { if (depth < 1 && !e.name.startsWith('.')) scan(path.join(dir, e.name), depth + 1); }
      else if (/\.(mp4|png)$/i.test(e.name)) files.push(path.join(dir, e.name));
    }
  };
  scan(s.clipsDir, 0);
  const d = loadDb();
  const out = [];
  for (const file of files) {
    const n = path.basename(file);
    let st; try { st = fs.statSync(file); } catch { continue; }
    const m = d[n] || {};
    out.push({
      name: n, file, size: st.size, created: m.created || st.mtimeMs, game: cleanGame(m.game || n.replace(/ \d{4}-\d\d-\d\d.*$/, '')),
      duration: m.duration || 0, tracks: m.tracks || [], thumb: m.thumb && bin.has(m.thumb) ? m.thumb : '',
      favorite: !!m.favorite, tags: m.tags || [], cols: m.cols || [], markers: m.markers || [], share: m.share || null, facecam: m.facecam || null, keys: !!m.keys, folder: path.dirname(file) === path.resolve(s.clipsDir) ? '' : path.basename(path.dirname(file)), type: /\.png$/i.test(n) ? 'image' : 'video'
    });
  }
  // missing thumbnails are made in the background; the list returns instantly
  const missing = out.filter((c) => !c.thumb && !pending.has(c.file) && !(Date.now() - (failedThumb.get(c.file) || 0) < 60000));
  if (missing.length) fillThumbs(missing.map((c) => c.file));
  return out.sort((a, b) => b.created - a.created);
}

const pending = new Set(); let onThumbs = null;
const failedThumb = new Map(); // file -> when it failed (a file still being written is retried a minute later, not in a loop)
async function fillThumbs(files) {
  files.forEach((f) => pending.add(f));
  let made = 0;
  for (const f of files) {
    const t = await thumb(f);
    if (t) { const n = path.basename(f); const d = loadDb(); d[n] = { ...(d[n] || {}), thumb: t }; saveDb(); made++; failedThumb.delete(f); }
    else failedThumb.set(f, Date.now());
    pending.delete(f);
  }
  if (made && onThumbs) onThumbs(); // only when something new can be shown
}
function setOnThumbs(fn) { onThumbs = fn; }

/** A browser-friendly copy for clips the player can't show (some GPUs/drivers). */
async function proxy(file) {
  const out = path.join(os.tmpdir(), 'rewynd-proxy', path.basename(file).replace(/\.mp4$/i, '') + '.proxy.mp4');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (bin.has(out)) return out;
  const r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-map', '0:v:0', '-map', '0:a:0?', '-vf', 'scale=-2:min(1080\\,ih),format=yuv420p',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '26', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out], { timeout: 600000 });
  return r.ok ? out : '';
}

async function enforceLimit() {
  const s = settings.load();
  if (!s.folderLimitGB) return;
  const all = (await list()).filter((c) => !c.favorite).sort((a, b) => a.created - b.created);
  let total = all.reduce((t, c) => t + c.size, 0);
  const limit = s.folderLimitGB * 1024 ** 3;
  for (const c of all) { if (total <= limit) break; await remove(c.file); total -= c.size; }
}

/** Auto clean-up: unstarred clips older than N days, and the oldest ones when the drive is almost full. */
let cleaning = false;
async function cleanup() {
  const s = settings.load();
  if (cleaning || (!s.cleanupDays && !s.cleanupMinFreeGB)) return 0;
  cleaning = true; let n = 0;
  try {
    const all = (await list()).filter((c) => !c.favorite).sort((a, b) => a.created - b.created);
    if (s.cleanupDays) {
      const cut = Date.now() - s.cleanupDays * 86400000;
      for (const c of all.filter((x) => x.created < cut)) { try { await remove(c.file); n++; } catch {} }
    }
    if (s.cleanupMinFreeGB) {
      const free = () => { try { const st = fs.statfsSync(s.clipsDir); return st.bavail * st.bsize; } catch { return Infinity; } };
      const want = s.cleanupMinFreeGB * 1024 ** 3;
      for (const c of all) { if (free() >= want) break; if (!fs.existsSync(c.file)) continue; try { await remove(c.file); n++; } catch {} }
    }
  } finally { cleaning = false; }
  return n;
}

/** [bin]: only into the Recycle Bin (asked for from the phone); a file that can't go there stays where it is. */
async function remove(file, bin = false) {
  if (bin) {
    if (!isOwnFile(file)) throw new Error('NOT_ALLOWED');
    await Promise.race([shell.trashItem(file).catch(() => {}), new Promise((r) => setTimeout(r, 20000))]);
    if (fs.existsSync(file)) throw new Error('FILE_BUSY');
  }
  // Recycle Bin first (never waits more than 3 s for Windows); if that can't be done, delete the file directly.
  const trash = () => Promise.race([shell.trashItem(file).then(() => true, () => false), new Promise((r) => setTimeout(() => r(false), 3000))]);
  for (let i = 0; i < 5 && fs.existsSync(file); i++) {
    if (i === 0) await trash();
    if (fs.existsSync(file)) { try { fs.unlinkSync(file); } catch {} }
    if (fs.existsSync(file)) await new Promise((r) => setTimeout(r, 350)); // still open somewhere for a moment: try again
  }
  if (fs.existsSync(file)) throw new Error('FILE_BUSY');
  const d = loadDb(); const n = path.basename(file);
  if (d[n] && d[n].thumb) try { fs.unlinkSync(d[n].thumb); } catch {}
  if (keysFile(d[n])) try { fs.unlinkSync(keysFile(d[n])); } catch {}
  delete d[n]; saveDb();
  const dir = path.dirname(file);
  if (path.resolve(dir) !== path.resolve(settings.load().clipsDir)) try { if (!fs.readdirSync(dir).length) fs.rmdirSync(dir); } catch {}
}

function rename(file, newBase) {
  const clean = newBase.replace(/[\\/:*?"<>|]/g, '').trim();
  if (!clean) return file;
  const out = path.join(path.dirname(file), clean + path.extname(file));
  if (fs.existsSync(out) && out.toLowerCase() !== file.toLowerCase()) return file; // only capitals changed: the same file on Windows
  fs.renameSync(file, out);
  const d = loadDb(); const o = path.basename(file);
  if (d[o]) { d[path.basename(out)] = d[o]; delete d[o]; saveDb(); }
  return out;
}

/** 1.4.7: the keys pressed during a clip (src/inputs.js), in a small file of its own inside the clips folder */
const keysDir = () => path.join(metaDir(), 'keys');
function keysSave(name, ev) {
  const f = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.json`;
  fs.mkdirSync(keysDir(), { recursive: true }); fs.writeFileSync(path.join(keysDir(), f), JSON.stringify({ v: 1, ev })); return update(name, { keys: f });
}
const keysFile = (m) => (m && /^[a-z0-9]+\.json$/.test(m.keys || '') ? path.join(keysDir(), m.keys) : '');
function keysLoad(name) { try { const x = JSON.parse(fs.readFileSync(keysFile(loadDb()[name]), 'utf8')); return Array.isArray(x.ev) ? x.ev : null; } catch { return null; } }

/** Put an edited export in place of the original clip: same name and place, the old file goes to the Recycle Bin. */
async function replaceClip(orig, edited) {
  const d = loadDb(), on = path.basename(orig), en = path.basename(edited);
  const keep = { ...(d[on] || {}) }, fresh = { ...(d[en] || {}) };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // 1.4.5: Windows can keep the old name "in use" for a moment after a player lets go of the clip, and the save stopped with
  // "file already exists" / "in use". Each step is now tried for a few seconds, and the edit is copied in when a rename is refused.
  const tryMove = async (a, b, tries = 25) => {
    for (let i = 0; i < tries; i++) { try { fs.renameSync(a, b); return true; } catch { await wait(200 + i * 40); } }
    return false;
  };
  const tmp = orig + '.old-' + Date.now() + '.part';
  let old = await tryMove(orig, tmp);
  if (!old) { // the original is still open somewhere: put the edit over it instead (same name, same place)
    let ok = false;
    for (let i = 0; i < 20 && !ok; i++) { try { fs.copyFileSync(edited, orig); ok = true; } catch { await wait(250); } }
    if (!ok) throw new Error(require('./settings').load().language === 'en' ? 'The clip is open in another program. Close it and save again.' : 'المقطع مفتوح في برنامج آخر. أغلقه ثم احفظ مرة أخرى.');
    try { fs.unlinkSync(edited); } catch {}
  } else if (!(await tryMove(edited, orig))) {
    let ok = false;
    try { fs.copyFileSync(edited, orig); ok = true; try { fs.unlinkSync(edited); } catch {} } catch {}
    if (!ok) { await tryMove(tmp, orig, 10); throw new Error(require('./settings').load().language === 'en' ? 'Could not save over the clip. Try again.' : 'تعذّر الحفظ في نفس المقطع. حاول مرة أخرى.'); }
  }
  if (keep.thumb && keep.thumb !== fresh.thumb) try { fs.unlinkSync(keep.thumb); } catch {}
  if (keysFile(keep)) try { fs.unlinkSync(keysFile(keep)); } catch {} // the edit has its own length: the presses no longer fit it
  delete keep.keys; delete keep.share; delete keep.highlights; delete keep.markers;
  d[on] = { ...keep, ...fresh }; if (!fresh.thumb) delete d[on].thumb; delete d[en]; saveDb();
  if (old) Promise.race([shell.trashItem(tmp), new Promise((r) => setTimeout(r, 3000))]).catch(() => {}).then(() => { if (fs.existsSync(tmp)) try { fs.unlinkSync(tmp); } catch {} });
  return orig;
}

/** Extract every audio track to a small file so the editor can mute / change each one live. */
async function extractTracks(file) {
  const p = await probe(file);
  const dir = path.join(os.tmpdir(), 'smrh-editor');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) try { fs.unlinkSync(path.join(dir, f)); } catch {}
  const outs = [];
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', file];
  p.tracks.forEach((t, i) => { const o = path.join(dir, `t${i}_${Date.now()}.m4a`); outs.push({ name: t, file: o }); args.push('-map', `0:a:${i}`, '-c', 'copy', o); });
  if (outs.length) await bin.run(bin.ffmpeg(), args, { timeout: 60000 });
  // a small picture of each sound (its waveform) for the timeline lanes
  if (outs.length) {
    const wa = ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-filter_complex', outs.map((_, i) => `[0:a:${i}]aformat=channel_layouts=mono,showwavespic=s=1600x56:colors=white[w${i}]`).join(';')];
    outs.forEach((o, i) => { o.wave = o.file.replace(/\.m4a$/, '.png'); wa.push('-map', `[w${i}]`, '-frames:v', '1', o.wave); });
    const r = await bin.run(bin.ffmpeg(), wa, { timeout: 60000 });
    if (!r.ok) outs.forEach((o) => { if (!bin.has(o.wave)) o.wave = ''; });
  }
  // an app that was only open (no sound came out of it) is marked silent, so the editor can leave its lane out
  await Promise.all(outs.map(async (o) => {
    const r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-nostats', '-i', o.file, '-af', 'volumedetect', '-f', 'null', '-'], { timeout: 30000 });
    const m = /max_volume:\s*(-?[\d.]+|-inf)/.exec(r.stderr || '');
    o.silent = !!m && (m[1] === '-inf' || Number(m[1]) < -55);
  }));
  return { ...p, trackFiles: outs };
}

/** Timeline frames: one small picture every ~half second (up to 240) in one sheet, so the editor can show sharp frames at any zoom. */
async function filmstrip(file, duration) {
  const dir = path.join(os.tmpdir(), 'smrh-editor'); fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, `strip_${Date.now()}.jpg`);
  const d = Math.max(1, Number(duration) || 1);
  const n = Math.max(24, Math.min(240, Math.ceil(d / 0.5))), every = d / n, cols = 20, rows = Math.ceil(n / cols);
  // long clips: read only the key frames (much faster); short clips: every frame, for exact pictures
  const pre = d > 90 ? ['-skip_frame', 'nokey'] : [];
  await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', ...pre, '-i', file, '-an',
    '-vf', `fps=1/${every.toFixed(4)},scale=192:108:force_original_aspect_ratio=increase,crop=192:108,tile=${cols}x${rows}`, '-frames:v', '1', '-q:v', '4', out], { timeout: 120000 });
  return bin.has(out) ? { file: out, n, cols, rows, every } : null;
}

function encoderFor(enc) {
  switch (enc) {
    case 'h264_nvenc': return ['-c:v', 'h264_nvenc', '-preset', 'p3'];
    case 'h264_amf': return ['-c:v', 'h264_amf', '-quality', 'speed'];
    case 'h264_qsv': return ['-c:v', 'h264_qsv', '-preset', 'fast'];
    default: return ['-c:v', 'libx264', '-preset', 'superfast'];
  }
}

// ---------------------------------------------------------------- editor exports
// Every job runs inside its own temp folder, so files used by filters (font, text, captions) are plain relative names
// (Windows paths inside FFmpeg filters need painful escaping).
function jobDir() {
  const d = path.join(os.tmpdir(), 'rewynd-job-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
  fs.mkdirSync(d, { recursive: true });
  const font = path.join(__dirname, '..', 'renderer', 'fonts', 'Alexandria.ttf');
  try { fs.copyFileSync(font, path.join(d, 'font.ttf')); } catch {}
  return d;
}
const proOn = () => { try { return require('./pro').active(); } catch { return false; } };
// files that already carry the watermark (so it is never put on twice)
const markFile = () => path.join(metaDir(), 'marked.json');
let MARKED = null;
const marks = () => { if (!MARKED) { try { MARKED = new Set(JSON.parse(fs.readFileSync(markFile(), 'utf8'))); } catch { MARKED = new Set(); } } return MARKED; };
const mkey = (f) => path.resolve(f).toLowerCase();
function isMarked(f) { return marks().has(mkey(f)); }
function setMarked(f) { const m = marks(); m.add(mkey(f)); if (m.size > 4000) MARKED = new Set([...m].slice(-3000)); try { fs.mkdirSync(metaDir(), { recursive: true }); fs.writeFileSync(markFile(), JSON.stringify([...MARKED])); } catch {} }
/** A copy of the clip with the watermark (made on the graphics card), or the clip itself when it already has it. */
async function withMark(file, encoder, onProgress) {
  if (/\.png$/i.test(file) || isMarked(file) || proOn()) return file; // Qumrh Pro: no mark
  const p = await probe(file);
  return exportClip(file, { start: 0, end: p.duration, encoder, volumes: p.tracks.map(() => 1), keepTracks: false, out: path.join(os.tmpdir(), `qumrh-mark-${Date.now()}.mp4`) }, onProgress);
}
// ---- Qumrh's watermark: the logo (it turns back like a rewind every few seconds) with the name under it, bottom-right ----
const even = (x) => Math.max(2, Math.round(x / 2) * 2);
/** a see-through picture of the same size as this one (between two captions nothing is shown) */
function blankPng(like) {
  const zlib = require('zlib'), h = fs.readFileSync(like).subarray(16, 24), w = h.readUInt32BE(0), ht = h.readUInt32BE(4);
  const ch = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
  const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(ht, 4); hd[8] = 8; hd[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', zlib.deflateSync(Buffer.alloc((w * 4 + 1) * ht))), ch('IEND', Buffer.alloc(0))]);
}
function crc32(b) { let c = ~0; for (let i = 0; i < b.length; i++) { c ^= b[i]; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; }
function wmInputs(job) {
  for (const f of ['wm-logo.png', 'wm-text.png']) { try { fs.copyFileSync(path.join(__dirname, '..', 'assets', f), path.join(job, f)); } catch {} }
  return ['-framerate', '30', '-loop', '1', '-i', path.join(job, 'wm-logo.png'), '-i', path.join(job, 'wm-text.png')];
}
function wmFilter(fc, v, Wo, Ho, li, ti) {
  const base = Math.min(Ho, Wo * 1.2); // a tall (9:16) picture gets the same size of mark as a wide one
  const S = even(base * 0.085), th = even(base * 0.034), tw = even(th * 398 / 130), m = Math.round(base * 0.028);
  const cw = Math.max(Math.round(S * 0.66), tw), cx = Wo - m - cw / 2;
  const tx = Math.round(cx - tw / 2), ty = Ho - m - th, lx = Math.round(cx - S / 2), ly = Math.round(ty - S + S * 0.19);
  fc.push(`[${li}:v]format=rgba,scale=${S}:${S},rotate=a='-2*PI*(1-cos(PI*clip((mod(t,5)-4)/0.9,0,1)))/2':c=none:ow=iw:oh=ih,colorchannelmixer=aa=0.92[wml]`,
    `[${ti}:v]format=rgba,scale=${tw}:${th},colorchannelmixer=aa=0.92[wmt]`,
    `${v}[wmt]overlay=${tx}:${ty}[wmv1]`, `[wmv1][wml]overlay=${lx}:${ly}:shortest=1[wmv]`);
  return '[wmv]';
}
const rmJob = (d) => { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} };
const f3 = (x) => Number(x).toFixed(3);
function atempoChain(rate) { // atempo accepts 0.5..2 per step
  const out = []; let r = rate;
  while (r < 0.5) { out.push('atempo=0.5'); r /= 0.5; }
  while (r > 2) { out.push('atempo=2'); r /= 2; }
  out.push(`atempo=${r.toFixed(4)}`);
  return out.join(',');
}
/** Parts of the clip at their own speed (slow motion / fast) on top of the whole-clip speed: [{a, b, rate}] covering 0..dur. */
function retimeSegs(ranges, dur, speed) {
  const rs = (ranges || []).map((r) => ({ a: Math.max(0, Number(r.from) || 0), b: Math.min(dur, Number(r.to) || 0), rate: Math.min(4, Math.max(0.1, Number(r.rate) || 1)) })).filter((r) => r.b - r.a >= 0.1).sort((x, y) => x.a - y.a);
  const segs = []; let c = 0;
  for (const r of rs) { let a = Math.max(r.a, c); if (r.b - a < 0.05) continue; if (a - c > 0.02) segs.push({ a: c, b: a, rate: speed }); else a = c; segs.push({ a, b: r.b, rate: r.rate * speed }); c = r.b; }
  if (dur - c > 0.02 || !segs.length) segs.push({ a: c, b: dur, rate: speed }); else segs[segs.length - 1].b = dur;
  return segs;
}
/** time in the cut clip -> time in the retimed result */
function retimeMap(segs, x) { let acc = 0; for (const g of segs) { if (g.hold) { acc += g.hold; continue; } if (x <= g.b) return acc + Math.max(0, x - g.a) / g.rate; acc += (g.b - g.a) / g.rate; } return acc; }
/** length of the result: every part at its speed, plus the frozen moments */
const segsLen = (segs) => segs.reduce((n, g) => n + (g.hold || (g.b - g.a) / g.rate), 0);
/** a speed part with "smooth" on: it eases in and out (a few short steps from 1× to its speed and back) instead of jumping */
function rampParts(list) {
  const out = [];
  for (const r of list || []) {
    const len = (Number(r.to) || 0) - (Number(r.from) || 0), rate = Number(r.rate) || 1;
    if (!r.ramp || Math.abs(rate - 1) < 0.01 || len < 0.6) { out.push(r); continue; }
    const R = Math.min(0.6, len / 3), n = Math.max(2, Math.min(5, Math.floor(R / 0.1))), st = R / n, ease = (k) => k * k * (3 - 2 * k);
    for (let k = 0; k < n; k++) out.push({ from: r.from + st * k, to: r.from + st * (k + 1), rate: 1 + (rate - 1) * ease((k + 1) / (n + 1)) });
    out.push({ from: r.from + R, to: r.to - R, rate });
    for (let k = n - 1; k >= 0; k--) out.push({ from: r.to - st * (k + 1), to: r.to - st * k, rate: 1 + (rate - 1) * ease((k + 1) / (n + 1)) });
  }
  return out;
}
/** frozen moments: the picture stops at x for `hold` seconds (silence under it), then the clip goes on */
function addHolds(segs, holds) {
  for (const h of [...holds].sort((p, q) => p.x - q.x)) {
    const i = segs.findIndex((g) => !g.hold && h.x >= g.a && h.x <= g.b); if (i < 0) continue;
    const g = segs[i], parts = [];
    if (h.x - g.a >= 0.05) parts.push({ ...g, b: h.x });
    parts.push({ a: h.x, b: h.x, rate: 1, hold: h.hold });
    if (g.b - h.x >= 0.05) parts.push({ ...g, a: h.x });
    else if (!parts.some((q) => !q.hold)) parts.unshift({ ...g }); // never lose the piece itself
    segs.splice(i, 1, ...parts);
  }
  return segs;
}
// sound effects made here (no recordings from anywhere): shared with the editor's preview (renderer/lookmath.js)
const SND = require('../renderer/sounds.js'); // the sound board: the editor and the saved video use the same samples
/** the picture "punches" in for a moment (zoom in fast, back out smoothly) at each time — before any speed change */
function punchExpr(list, fps) {
  const t = `(in/${fps.toFixed(3)})`;
  return list.map((T) => `if(between(${t},${f3(T)},${f3(T + 0.07)}),(${t}-${f3(T)})/0.07,if(between(${t},${f3(T + 0.07)},${f3(T + 0.55)}),pow(1-(${t}-${f3(T + 0.07)})/0.48,2),0))`).join('+');
}
/** A keyframed value as an ffmpeg expression of time T: eased between the keys (the same curve as lookmath.js kfAt). */
function kfExpr(list, key, def, T = 't', map = (v) => v) {
  const v = (k) => f3(map(k[key] ?? def));
  if (!list || !list.length) return f3(map(def));
  let e = v(list[list.length - 1]);
  for (let i = list.length - 1; i >= 1; i--) {
    const a = list[i - 1], b = list[i], d = Math.max(0.001, b.t - a.t), P = `((${T}-${f3(a.t)})/${f3(d)})`;
    e = `if(lte(${T},${f3(b.t)}),${v(a)}+(${v(b)}-${v(a)})*${P}*${P}*(3-2*${P}),${e})`;
  }
  return `if(lte(${T},${f3(list[0].t)}),${v(list[0])},${e})`;
}
/** text / stickers / shapes / pictures drawn in the app (PNG, any language and emoji) and GIF stickers, laid on the picture
 *  with their way in and out, and — when they have keyframes — moving, growing, turning and fading over time. */
function overlayFilters(fc, args, job, v, list, W, H, cr, start, dur, next) {
  list.forEach((o, i) => {
    const idx = args.filter((a) => a === '-i').length;
    if (o.gifFile) args.push('-ignore_loop', '0', '-t', f3(dur + 0.5), '-i', o.gifFile);
    else {
      const f = path.join(job, `ov${i}.png`);
      try { fs.writeFileSync(f, Buffer.from(String(o.png || '').replace(/^data:image\/png;base64,/, ''), 'base64')); } catch { return; }
      args.push('-loop', '1', '-framerate', '30', '-t', f3(dur + 0.5), '-i', f);
    }
    const S = Math.max(0, (o.start ?? 0) - start), E = Math.min(dur, (o.end ?? dur) - start); if (E - S < 0.05) { fc.push(`[${idx}:v]nullsink`); return; }
    const w = Math.max(2, Math.round(o.w || 100)), h = Math.max(2, Math.round(o.h || 50));
    const mx = (x) => (cr ? (x - cr.x) / cr.w : x) * W, my = (y) => (cr ? (y - cr.y) / cr.h : y) * H;
    const kf = (o.kf || []).map((k) => ({ ...k, t: Number(k.t) - start })).sort((a, b) => a.t - b.t);
    const P = (d) => `min(1,max(0,(t-${f3(S)})/${d}))`, Q = (d) => `min(1,max(0,(t-${f3(E - d)})/${d}))`, an = o.anim || 'pop', ao = o.aout || (an === 'none' ? 'none' : 'fade'), L = E - S;
    // the same maths as the editor (edlayers.js elAnim): size, place and fade over time
    const ks = [];
    if (an === 'pop') ks.push(`(0.55+0.45*(1-pow(1-${P(0.28)},3))+0.08*sin(PI*${P(0.28)}))`);
    if (an === 'zoom') ks.push(`(1+0.6*pow(1-${P(0.35)},3))`);
    if (ao === 'shrink') ks.push(`(1-0.5*pow(${Q(0.3)},2))`);
    const sMax = kf.length ? Number(o.kbase) || Math.max(...kf.map((k) => Number(k.size) || 0.08)) : 0;
    if (kf.length && kf.some((k) => Math.abs((Number(k.size) || 0.08) - sMax) > 1e-4)) ks.push(`(${kfExpr(kf, 'size', 0.08)}/${f3(sMax)})`);
    const big = an === 'zoom' ? 1.65 : an === 'pop' ? 1.1 : 1;
    const rotK = kf.length && kf.some((k) => Math.abs(Number(k.rot) || 0) > 0.1), opK = kf.length && kf.some((k) => (k.op ?? 1) < 0.999);
    const rotS = o.gifFile && Math.abs(Number(o.rot) || 0) > 0.1 ? Number(o.rot) : 0, opS = o.gifFile ? Math.max(0.05, Math.min(1, o.op ?? 1)) : 1;
    const chain = [];
    if (o.gifFile) chain.push(`scale=${w}:${h}:flags=bicubic`);
    chain.push('format=rgba');
    let bw = w, bh = h;
    if (ks.length) { bw = Math.ceil(w * big); bh = Math.ceil(h * big); chain.push(`scale=w='max(2,iw*${ks.join('*')})':h=-1:eval=frame`, `pad=w=${bw}:h=${bh}:x=(ow-iw)/2:y=(oh-ih)/2:color=0x00000000:eval=frame`); }
    if (rotK || rotS) { const D = Math.ceil(Math.hypot(bw, bh)) + 2; chain.push(`rotate=a='${rotK ? kfExpr(kf, 'rot', 0) : f3(rotS)}*PI/180':c=none:ow=${D}:oh=${D}`); bw = D; bh = D; }
    if (opK) chain.push(`geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*(${kfExpr(kf, 'op', 1, 'T')})'`);
    else if (opS < 0.999) chain.push(`colorchannelmixer=aa=${f3(opS)}`);
    if (an !== 'none') chain.push(`fade=t=in:st=${f3(S)}:d=${f3(Math.min(0.25, L / 3))}:alpha=1`);
    if (ao !== 'none') { const fo = Math.min(0.3, L / 3); chain.push(`fade=t=out:st=${f3(E - fo)}:d=${f3(fo)}:alpha=1`); }
    const lab = `[ovs${i}]`, o2 = next();
    fc.push(`[${idx}:v]${chain.join(',')}${lab}`);
    // where its middle is (keyframes move it), then the way-in offsets
    const cxE = kf.length ? kfExpr(kf, 'x', 0.5, 't', mx) : f3(mx(o.x ?? 0.5)), cyE = kf.length ? kfExpr(kf, 'y', 0.5, 't', my) : f3(my(o.y ?? 0.5));
    const dx = an === 'side' ? `+${Math.round(W * 0.08)}*pow(1-${P(0.4)},3)` : '';
    const dy = [an === 'slide' ? `+${Math.round(H * 0.06)}*pow(1-${P(0.4)},3)` : '', an === 'drop' ? `-${Math.round(H * 0.08)}*pow(1-${P(0.4)},3)` : '', ao === 'down' ? `+${Math.round(H * 0.06)}*pow(${Q(0.35)},2)` : ''].join('');
    const ox = kf.length || dx ? `'${cxE}-${(bw / 2).toFixed(1)}${dx}'` : Math.round(mx(o.x ?? 0.5) - bw / 2), oy = kf.length || dy ? `'${cyE}-${(bh / 2).toFixed(1)}${dy}'` : Math.round(my(o.y ?? 0.5) - bh / 2);
    fc.push(`${v}${lab}overlay=x=${ox}:y=${oy}:shortest=1:enable='between(t,${f3(S)},${f3(E)})'${o2}`);
    v = o2;
  });
  return v;
}
/** time for an .ass file: h:mm:ss.cc */
const assTime = (t) => { t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = t % 60; return `${h}:${String(m).padStart(2, '0')}:${sec.toFixed(2).padStart(5, '0')}`; };
const assCol = (hex, a = 0) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || '') || [0, 'ffffff']; const n = m[1]; return `&H${a.toString(16).padStart(2, '0').toUpperCase()}${n.slice(4, 6)}${n.slice(2, 4)}${n.slice(0, 2)}`.toUpperCase(); };
const assEsc = (x) => String(x || '').replace(/[{}\\]/g, '').replace(/\r?\n/g, ' ');
/** 1.4.4 vertical video that follows the action: where things move in each moment (small grey frames, 6 a second;
 *  the middle of what changed, the HUD at the top and bottom left out), smoothed so the frame glides. -> [{ t, x }] x = 0..1 */
async function trackAction(file, start = 0, end = 0) {
  const p = await probe(file), e0 = end || p.duration, dur = Math.max(0.2, e0 - start), FW = 96, FH = 54, FPS = 6;
  const buf = await new Promise((res, rej) => {
    const cp = require('child_process').spawn(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-ss', start.toFixed(3), '-t', dur.toFixed(3), '-i', file, '-an', '-vf', `fps=${FPS},scale=${FW}:${FH},format=gray`, '-f', 'rawvideo', 'pipe:1'], { windowsHide: true });
    const parts = []; cp.stdout.on('data', (d) => parts.push(d)); cp.on('error', rej); cp.on('close', () => res(Buffer.concat(parts)));
    setTimeout(() => { try { cp.kill(); } catch {} }, 180000);
  });
  const n = Math.floor(buf.length / (FW * FH)), out = []; let x = 0.5, prev = null;
  const y0 = Math.round(FH * 0.12), y1 = Math.round(FH * 0.88);
  for (let i = 0; i < n; i++) {
    const f = buf.subarray(i * FW * FH, (i + 1) * FW * FH);
    if (prev) {
      let sum = 0, mom = 0;
      for (let c = 0; c < FW; c++) { let e = 0; for (let r = y0; r < y1; r++) { const d = Math.abs(f[r * FW + c] - prev[r * FW + c]); if (d > 12) e += d; } sum += e; mom += e * (c + 0.5) / FW; }
      const want = sum > FW * FH * 2 ? mom / sum : 0.5 * 0.1 + x * 0.9; // little movement: drift slowly back toward the middle
      const step = Math.max(-0.06, Math.min(0.06, (want - x) * 0.35)); x = Math.min(1, Math.max(0, x + step));
    }
    prev = f; out.push({ t: +(start + i / FPS).toFixed(3), x: +x.toFixed(4) });
  }
  return out;
}
/** the words of a caption with their times: from speech recognition, or shared out by length when the text was edited */
function capWords(c) {
  const ws = Array.isArray(c.words) ? c.words.filter((w) => w && String(w.w || '').trim()) : [];
  if (ws.length && ws.map((w) => String(w.w).trim()).join(' ') === String(c.text || '').trim().split(/\s+/).join(' ')) return ws.map((w) => ({ w: String(w.w).trim(), s: Number(w.s), e: Number(w.e) }));
  const parts = String(c.text || '').trim().split(/\s+/).filter(Boolean), tot = parts.reduce((n, w) => n + w.length + 1, 0) || 1, out = [];
  let t = c.start; for (const w of parts) { const d = (c.end - c.start) * (w.length + 1) / tot; out.push({ w, s: t, e: t + d }); t += d; }
  return out;
}
/** animated captions, word by word, as an .ass file the subtitles filter draws (same looks as the editor, lookmath.js CAPS) */
function writeAss(file, caps, st, Wo, Ho, vert) {
  const S0 = LM.CAPS[st.style] || LM.CAPS.classic, sz = Math.max(0.5, Math.min(2.5, Number(st.size) || 1));
  const fs0 = Math.round(Ho * (vert ? 0.042 : 0.062) * (S0.size || 1) * sz), pos = st.pos || 'bottom';
  const al = pos === 'top' ? 8 : pos === 'mid' ? 5 : 2, mv = Math.round(Ho * (pos === 'mid' ? 0 : vert ? 0.16 : 0.08));
  const head = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${Wo}\nPlayResY: ${Ho}\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n`
    + `Style: Q,${S0.font},${fs0},${assCol(S0.col)},${assCol(S0.col)},${assCol(S0.ol)},${assCol('#000000', 96)},1,0,0,0,100,100,0,0,1,${Math.round((S0.olw || 0) * fs0 / 40 * 10) / 10},${S0.shadow ? Math.max(1, Math.round(fs0 / 30)) : 0},${al},${Math.round(Wo * 0.06)},${Math.round(Wo * 0.06)},${mv},1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;
  const A = S0.act || {}, up = (w) => (st.upper ? w.toUpperCase() : w), glow = S0.glow ? `\\blur${Math.max(2, Math.round(fs0 / 10))}` : '';
  const actTags = `${A.col ? `\\c${assCol(A.col)}` : ''}${A.k ? `\\fscx${Math.round(A.k * 100)}\\fscy${Math.round(A.k * 100)}` : ''}${A.box ? `\\3c${assCol(A.box)}\\bord${Math.max(4, Math.round(fs0 / 5))}` : ''}`;
  const lines = [];
  // a line never wraps (wrapping mixes up the order of Arabic words): long lines are shown a few words at a time
  const maxCh = Math.max(8, Math.floor((vert ? 17 : 34) / sz / (S0.size || 1)));
  const chunks = [];
  for (const c of caps) {
    const all = capWords(c); let cur = [];
    for (const w of all) { const len = cur.reduce((n, x) => n + x.w.length + 1, 0); if (cur.length && len + w.w.length > maxCh) { chunks.push(cur); cur = []; } cur.push(w); }
    if (cur.length) chunks.push(cur);
    chunks.forEach((ch, k) => { if (!ch.c) { ch.c = c; } });
    for (let k = chunks.length - 1; k >= 0 && chunks[k].c === c; k--) { const ch = chunks[k], nx = chunks[k + 1]; ch.start = ch === chunks.find((q) => q.c === c) ? c.start : ch[0].s; ch.end = nx && nx.c === c ? nx[0].s : c.end; }
  }
  for (const ws of chunks) {
    const c = { start: ws.start, end: ws.end };
    ws.forEach((w, i) => {
      const s = i === 0 ? c.start : w.s, e = i < ws.length - 1 ? ws[i + 1].s : c.end; if (e - s < 0.02) return;
      let txt;
      if (S0.one) txt = `{${glow}${A.pop ? '\\fscx70\\fscy70\\t(0,110,\\fscx100\\fscy100)' : ''}}${assEsc(up(w.w))}`;
      else txt = `{${glow}}` + ws.map((x, j) => (j === i ? `{${actTags}}${assEsc(up(x.w))}{\\r${glow ? `{${glow}}` : ''}}` : j > i && S0.next ? `{\\c${assCol(S0.next)}}${assEsc(up(x.w))}{\\r}` : assEsc(up(x.w)))).join(' ').replace(/\{\\r\{([^}]*)\}\}/g, '{\\r$1}');
      lines.push(`Dialogue: 0,${assTime(s)},${assTime(e)},Q,,0,0,0,,${txt}`);
    });
  }
  fs.writeFileSync(file, '\ufeff' + head + lines.join('\n') + '\n', 'utf8');
}
function srtTime(t) { t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = Math.floor(t) % 60, ms = Math.round((t % 1) * 1000) % 1000; const z = (n, k = 2) => String(n).padStart(k, '0'); return `${z(h)}:${z(m)}:${z(s)},${z(ms, 3)}`; }
function writeSrt(file, cues, offset = 0, endLimit = Infinity) {
  let i = 0; const lines = [];
  for (const c of cues || []) {
    const a = c.start - offset, b = Math.min(c.end, endLimit) - offset; if (b <= 0 || a >= endLimit - offset || !String(c.text || '').trim()) continue;
    lines.push(String(++i), `${srtTime(a)} --> ${srtTime(b)}`, String(c.text).trim(), '');
  }
  fs.writeFileSync(file, lines.join('\r\n'), 'utf8');
  return i;
}
const corners = { tl: [0, 0], tr: [1, 0], bl: [0, 1], br: [1, 1] };
/** facecam {corner, size(% of width)} -> crop rectangle in source pixels (the camera keeps 16:9 + the 2% margin used when recording) */
function camRect(fc, W, H) {
  const w = Math.round(W * (fc.size || 24) / 100), h = Math.round(w * 9 / 16), m = Math.round(W * 0.02);
  const [cx, cy] = corners[fc.corner] || corners.br;
  return { x: cx ? W - w - m : m, y: cy ? H - h - m : m, w, h };
}

/**
 * Export from the editor.
 * opts: { start, end, volumes, keepTracks, crop:'none'|'9:16', vertical:{mode:'center'|'blur'|'cam', facecam}, speed,
 *         slow:{from,to,rate}, texts:[{text,x,y,size,start,end,color}], blurs:[{x,y,w,h,start,end}], captions:[{start,end,text}],
 *         targetMB, height, encoder, out }
 * Without changes that need re-encoding we cut instantly with stream copy.
 */
// ---------------- 1.4.4: the look of the whole clip (Color / Filters / Effects / Animation / sound fades) ----------------
// Same maths as the editor's preview (edlook.js): one 3×3 colour matrix (channels × hue × saturation × filter × brightness),
// then contrast, then invert. The preview draws it with an SVG colour matrix in sRGB, ffmpeg with colorchannelmixer.
function lookActive(L) {
  if (!L) return false;
  const x = L.fx || {}, tf = L.tf || {};
  return !LM.isId(LM.matrix(L).m) || Math.abs(LM.matrix(L).con - 1) > 0.005 || LM.curveActive(L)
    || ['blur', 'vig', 'sharp', 'grain', 'pix', 'rgb', 'glow', 'bars'].some((k) => lnum(x[k], 0) > 0.01) || x.mirror
    || (tf.kf && tf.kf.length) || Math.abs(lnum(tf.z, 1) - 1) > 0.005 || Math.abs(lnum(tf.x, 0)) > 0.005 || Math.abs(lnum(tf.y, 0)) > 0.005 || Math.abs(lnum(tf.rot, 0)) > 0.2 || tf.fh || tf.fv
    || (L.ain && L.ain !== 'none') || (L.aout && L.aout !== 'none');
}
/** colour, effects and the picture's position (before anything is drawn on it). Pushes to the filter graph, returns the new label. */
function lookGraph(fc, v, next, L, W, H, fps = 60) {
  if (!L) return v;
  const x = L.fx || {}, tf = L.tf || {}, k = (n) => lnum(x[n], 0), ev = (n) => Math.max(2, Math.round(n / 2) * 2);
  const ch = [];
  if (tf.fh || x.mirror) ch.push('hflip');
  if (tf.fv) ch.push('vflip');
  const { m, con } = LM.matrix(L);
  ch.push('format=gbrp');
  if (!LM.isId(m)) ch.push(`colorchannelmixer=rr=${f3(m[0][0])}:rg=${f3(m[0][1])}:rb=${f3(m[0][2])}:gr=${f3(m[1][0])}:gg=${f3(m[1][1])}:gb=${f3(m[1][2])}:br=${f3(m[2][0])}:bg=${f3(m[2][1])}:bb=${f3(m[2][2])}`);
  if (LM.curveActive(L)) ch.push(`curves=all='${LM.curvePts(L).map(([a, b]) => `${a.toFixed(3)}/${Math.min(1, Math.max(0, b)).toFixed(4)}`).join(' ')}'`);
  if (Math.abs(con - 1) > 0.005) ch.push(`eq=contrast=${f3(con)}`, 'format=gbrp');
  if (k('blur') > 0.01) ch.push(`gblur=sigma=${f3(Math.max(0.5, k('blur') * 0.008 * H))}`);
  if (k('sharp') > 0.01) ch.push(`unsharp=5:5:${f3(k('sharp') * 1.6)}:5:5:0`);
  if (k('pix') > 0.01) { const n = Math.max(2, Math.round((2 + k('pix') * 38) * H / 1080)); ch.push(`scale=${Math.max(2, Math.ceil(W / n))}:${Math.max(2, Math.ceil(H / n))}:flags=neighbor`, `scale=${W}:${H}:flags=neighbor`); }
  if (k('rgb') > 0.01) { const d = Math.max(1, Math.round(k('rgb') * 14 * H / 1080)); ch.push(`rgbashift=rh=${-d}:bh=${d}:edge=smear`); }
  let o = next(); fc.push(`${v}${ch.join(',')}${o}`); v = o;
  if (k('glow') > 0.01) { // soft light around bright parts: the picture + a blurred copy, screen-blended
    const a = next(), b = next(), bb = next(); o = next();
    fc.push(`${v}split${a}${b}`, `${b}gblur=sigma=${f3(Math.max(2, 0.02 * H))}${bb}`, `${a}${bb}blend=all_mode=screen:all_opacity=${f3(Math.min(1, k('glow')))}${o}`); v = o;
  }
  // position: flip, zoom, move, turn (what is outside the frame is black)
  const z = Math.min(4, Math.max(0.2, lnum(tf.z, 1))), rot = lnum(tf.rot, 0), px = Math.max(-1, Math.min(1, lnum(tf.x, 0))), py = Math.max(-1, Math.min(1, lnum(tf.y, 0)));
  const kf = (tf.kf || []).filter((k) => Number.isFinite(Number(k.t))).sort((a, b) => a.t - b.t);
  if (kf.length) { // 1.4.4: the picture moves from key to key (zoom 1× and more, a still turn)
    const T = `(in/${fps.toFixed(3)})`, cl = (k) => ({ ...k, z: Math.min(4, Math.max(1, lnum(k.z, 1))) });
    const K = kf.map(cl), zE = kfExpr(K, 'z', 1, T), xE = kfExpr(K, 'x', 0, T), yE = kfExpr(K, 'y', 0, T);
    const ch2 = [];
    if (Math.abs(rot) > 0.2) ch2.push(`rotate=${f3(rot * Math.PI / 180)}:c=black`);
    ch2.push(`fps=${fps.toFixed(3)}`, `zoompan=z='${zE}':x='iw/2-iw/zoom/2-(${xE})*iw/2/zoom':y='ih/2-ih/zoom/2-(${yE})*ih/2/zoom':d=1:s=${ev(W)}x${ev(H)}:fps=${fps.toFixed(3)}`);
    o = next(); fc.push(`${v}${ch2.join(',')}${o}`); v = o;
  } else if (Math.abs(z - 1) > 0.005 || Math.abs(rot) > 0.2 || Math.abs(px) > 0.005 || Math.abs(py) > 0.005) {
    const Wz = ev(W * z), Hz = ev(H * z), ch2 = [`scale=${Wz}:${Hz}`];
    let iw = Wz, ih = Hz;
    if (Math.abs(rot) > 0.2) { const D = ev(Math.ceil(Math.hypot(Wz, Hz))); ch2.push(`rotate=${f3(rot * Math.PI / 180)}:ow=${D}:oh=${D}:c=black`); iw = D; ih = D; }
    const PW = ev(Math.max(iw, W) + W), PH = ev(Math.max(ih, H) + H);
    ch2.push(`pad=${PW}:${PH}:${Math.round((PW - iw) / 2)}:${Math.round((PH - ih) / 2)}:color=black`);
    ch2.push(`crop=${W}:${H}:${Math.round((PW - W) / 2 - px * W / 2)}:${Math.round((PH - H) / 2 - py * H / 2)}`);
    o = next(); fc.push(`${v}${ch2.join(',')}${o}`); v = o;
  }
  const ch3 = [];
  if (k('grain') > 0.01) ch3.push(`noise=alls=${Math.round(k('grain') * 28)}:allf=t`);
  if (k('vig') > 0.01) ch3.push(`vignette=angle=${f3(0.25 + k('vig') * 0.55)}`);
  if (k('bars') > 0.01) { const bh = Math.round(k('bars') * 0.15 * H); ch3.push(`drawbox=x=0:y=0:w=iw:h=${bh}:color=black:t=fill`, `drawbox=x=0:y=ih-${bh}:w=iw:h=${bh}:color=black:t=fill`); }
  ch3.push('format=yuv420p');
  o = next(); fc.push(`${v}${ch3.join(',')}${o}`);
  return o;
}
/** the whole clip's way in and out (black / white fade, zoom, blur), on the finished picture */
function lookAnims(fc, v, next, L, outDur, Wo, Ho, fps) {
  if (!L) return v;
  const din = Math.min(Math.max(0.15, lnum(L.adur, 0.6)), outDur / 2.2), dout = Math.min(Math.max(0.15, lnum(L.adur2, lnum(L.adur, 0.6))), outDur / 2.2);
  const fades = [];
  if (L.ain === 'fade' || L.ain === 'white') fades.push(`fade=t=in:st=0:d=${f3(din)}${L.ain === 'white' ? ':color=white' : ''}`);
  if (L.aout === 'fade' || L.aout === 'white') fades.push(`fade=t=out:st=${f3(Math.max(0, outDur - dout))}:d=${f3(dout)}${L.aout === 'white' ? ':color=white' : ''}`);
  const s0 = f3(outDur - dout), zin = L.ain === 'zoom' ? `0.3*pow(max(0,1-T/${f3(din)}),2)` : '', zout = L.aout === 'zoom' ? `0.3*pow(max(0,(T-${s0})/${f3(dout)}),2)` : '';
  if (zin || zout) {
    const T = `(in/${fps.toFixed(3)})`, ze = `1+${[zin, zout].filter(Boolean).join('+')}`.replace(/T/g, T), o = next();
    fc.push(`${v}fps=${fps.toFixed(3)},zoompan=z='${ze}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${Wo}x${Ho}:fps=${fps.toFixed(3)}${o}`); v = o;
  }
  const bin_ = L.ain === 'blur' ? `max(0,1-T/${f3(din)})` : '', bout = L.aout === 'blur' ? `max(0,(T-${s0})/${f3(dout)})` : '';
  if (bin_ || bout) {
    const a = next(), b = next(), bb = next(), o = next();
    fc.push(`${v}split${a}${b}`, `${b}gblur=sigma=${f3(Math.max(4, Ho * 0.03))}${bb}`, `${a}${bb}blend=all_expr='A+(B-A)*min(1,${[bin_, bout].filter(Boolean).join('+')})'${o}`); v = o;
  }
  if (fades.length) { const o = next(); fc.push(`${v}${fades.join(',')}${o}`); v = o; }
  return v;
}
/** short effects at their own time (before any speed change): shake, flash, glitch, black & white, blur, invert */
function timedFx(fc, v, next, list, W, H) {
  const en = (x) => `enable='between(t,${f3(x.s)},${f3(x.e)})'`;
  const ch = [];
  for (const x of list) {
    const k = Math.max(0.1, Math.min(1, lnum(x.k, 0.6)));
    if (x.kind === 'bw') ch.push(`hue=s=0:${en(x)}`);
    else if (x.kind === 'invert') ch.push(`negate=${en(x)}`);
    else if (x.kind === 'blur') ch.push(`gblur=sigma=${f3(Math.max(1, k * 0.02 * H))}:${en(x)}`);
    else if (x.kind === 'glitch') { const d = Math.max(2, Math.round(k * 18 * H / 1080)); ch.push(`rgbashift=rh=${d}:bh=${-d}:gv=${Math.round(d / 2)}:edge=smear:${en(x)}`, `noise=alls=${Math.round(10 + k * 30)}:allf=t:${en(x)}`); }
  }
  const fl = list.filter((x) => x.kind === 'flash');
  if (fl.length) ch.push(`eq=brightness='min(1,${fl.map((x) => `${f3(Math.max(0.1, Math.min(1, lnum(x.k, 0.6))))}*between(t,${f3(x.s)},${f3(x.e)})*(1-(t-${f3(x.s)})/${f3(Math.max(0.05, x.e - x.s))})`).join('+')})':eval=frame`);
  if (!ch.length) return v;
  const o = next(); fc.push(`${v}${ch.join(',')}${o}`); return o;
}
/** shakes, done with the zoom punches in one zoompan: a little zoom while shaking leaves room to move */
function shakeExpr(list, fps) {
  const t = `(in/${fps.toFixed(3)})`;
  const on = (x) => `between(${t},${f3(x.s)},${f3(x.e)})`, k = (x) => f3(Math.max(0.1, Math.min(1, lnum(x.k, 0.6))));
  return {
    z: list.map((x) => `0.08*${k(x)}*${on(x)}`).join('+'),
    x: list.map((x) => `iw*0.03*${k(x)}*${on(x)}*sin(${t}*57)`).join('+'),
    y: list.map((x) => `ih*0.03*${k(x)}*${on(x)}*cos(${t}*43)`).join('+'),
  };
}
// 1.4.4: voice changer (on the microphone when it has its own track, else on the whole sound)
const VOICE_FX = {
  deep: 'aresample=48000,asetrate=37440,aresample=48000,atempo=1.2821',
  high: 'aresample=48000,asetrate=67200,aresample=48000,atempo=0.7143',
  robot: "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75",
  radio: 'highpass=f=400,lowpass=f=3200,acompressor=threshold=0.1:ratio=6:makeup=2',
  cave: 'aecho=0.8:0.9:500|900:0.4|0.25',
  alien: 'aresample=48000,asetrate=60000,aresample=48000,atempo=0.8,aphaser=type=t:speed=2:decay=0.6',
};
async function exportClip(file, opts, onProgress) {
  const p = await probe(file);
  const start = Math.max(0, opts.start || 0), end = Math.min(p.duration || 1e9, opts.end || p.duration);
  const dur = Math.max(0.1, end - start);
  const finalOut = opts.out || file.replace(/\.mp4$/i, ` (edit ${Date.now().toString(36)}).mp4`);
  const out = finalOut + '.part'; // hidden from the library until it is complete
  let W = p.width || 1920, H = p.height || 1080;
  // the picture cut down to a part of the frame (drawn on the video in the editor); boxes and text follow it
  const cr = opts.cropRect && (opts.cropRect.w < 0.995 || opts.cropRect.h < 0.995) ? opts.cropRect : null;
  const cropF = cr ? (() => { const cw = Math.max(16, Math.round(cr.w * W / 2) * 2), ch = Math.max(16, Math.round(cr.h * H / 2) * 2), cx = Math.min(W - cw, Math.max(0, Math.round(cr.x * W))), cy = Math.min(H - ch, Math.max(0, Math.round(cr.y * H))); W = cw; H = ch; return `crop=${cw}:${ch}:${cx}:${cy}`; })() : '';
  if (cr) opts = { ...opts, blurs: (opts.blurs || []).map((b) => ({ ...b, x: (b.x - cr.x) / cr.w, y: (b.y - cr.y) / cr.h, w: b.w / cr.w, h: b.h / cr.h })).filter((b) => b.x < 1 && b.y < 1 && b.x + b.w > 0 && b.y + b.h > 0).map((b) => ({ ...b, x: Math.max(0, b.x), y: Math.max(0, b.y), w: Math.min(1 - Math.max(0, b.x), b.w), h: Math.min(1 - Math.max(0, b.y), b.h) })) };
  const parts = rampParts(opts.speeds || (opts.slow && opts.slow.rate ? [opts.slow] : []));
  const holds = (opts.freezes || []).map((h) => ({ x: Math.max(0, Math.min(dur, (Number(h.at) || 0) - start)), hold: Math.min(5, Math.max(0.2, Number(h.dur) || 1)) })).filter((h) => (Number(h.x) >= 0));
  const segs = addHolds(retimeSegs(parts.map((r) => ({ from: r.from - start, to: r.to - start, rate: r.rate })), dur, Number(opts.speed) || 1), holds);
  const retimed = segs.some((g) => g.hold || Math.abs(g.rate - 1) > 1e-3);
  const punches = (opts.punches || []).map((x) => (Number(x.at) || 0) - start).filter((x) => x >= 0 && x < dur);
  const sfx = (opts.sfx || []).filter((x) => SND.BY[x.kind]).map((x) => ({ ...x, x: (Number(x.at) || 0) - start })).filter((x) => x.x >= 0 && x.x < dur);
  const overlays = (opts.overlays || []).filter((o) => o && o.png);
  const texts = (opts.texts || []).filter((x) => String(x.text || '').trim());
  let blurs = opts.blurs || [];
  const caps = (opts.captions || []).filter((c) => c.end > start && c.start < end);
  const vertical = opts.vertical && opts.vertical.mode ? opts.vertical : opts.crop === '9:16' ? { mode: 'center' } : null;
  const vols = opts.volumes || p.tracks.map(() => 1);
  const offs = (opts.offsets || []).map((x) => Math.round((Number(x) || 0) * 1000) / 1000); // seconds each sound is moved (+ later, - earlier)
  const moved = offs.some((x) => x !== 0);
  const shift = (i) => { const o = offs[i] || 0; return o > 0 ? `,adelay=${Math.round(o * 1000)}:all=1` : o < 0 ? `,atrim=start=${f3(-o)},asetpts=PTS-STARTPTS` : ''; };
  const look = opts.look || null, au = (look && look.au) || {};
  const aEnh = !!((au.voicefx && VOICE_FX[au.voicefx]) || lnum(au.nr, 0) > 0.01 || au.voice || Math.abs(lnum(au.bass, 0)) > 0.1 || Math.abs(lnum(au.treble, 0)) > 0.1 || au.norm || lnum(au.echo, 0) > 0.01);
  const vfx = VOICE_FX[au.voicefx || ''] || '', micI = p.tracks.findIndex((n, i) => i > 0 && /^Micro(phone)?$/i.test(n || ''));
  const voiceMic = !!(vfx && p.tracks.length > 1 && micI > 0);
  const aLook = look && ((look.vol != null && Math.abs(Number(look.vol) - 1) > 0.005) || Number(look.afin) > 0.01 || Number(look.afout) > 0.01 || aEnh);
  const tfx = (opts.tfx || []).map((x) => ({ ...x, s: Math.max(0, (Number(x.start) || 0) - start), e: Math.min(dur, (Number(x.end) || 0) - start) })).filter((x) => x.e - x.s > 0.03);
  const shakes = tfx.filter((x) => x.kind === 'shake');
  const music = (opts.music || []).filter((m) => m && m.file && fs.existsSync(m.file));
  const audioTouched = vols.some((v, i) => i > 0 && v !== 1) || vols[0] !== 1 || moved || sfx.length > 0 || !!aLook || music.length > 0;
  const had = isMarked(file), wm = opts.watermark !== false && !had && !proOn(); // every video that leaves Qumrh carries its mark (once) — not with Pro
  const needsEncode = !!(lookActive(look) || tfx.length || wm || cropF || vertical || retimed || punches.length || overlays.length || texts.length || blurs.length || caps.length || (opts.capTrack && opts.capTrack.states && opts.capTrack.states.length) || (opts.keyTrack && opts.keyTrack.states && opts.keyTrack.states.length) || opts.targetMB || opts.height || opts.fps);
  const outDur = segsLen(segs);
  const gpu = /nvenc|amf|qsv/.test(opts.encoder || '');
  const job = jobDir();
  const done = (r) => { rmJob(job); if (!r.ok) { try { fs.unlinkSync(out); } catch {} throw new Error(cleanErr(r.err)); } fs.renameSync(out, finalOut); if (wm || had) setMarked(finalOut); return finalOut; };
  const args = [...(gpu && !blurs.length && !texts.length && !overlays.length ? ['-hwaccel', 'auto'] : []), '-ss', start.toFixed(3), '-t', dur.toFixed(3), '-i', file];

  if (!needsEncode && !audioTouched) {
    args.push('-map', '0', '-c', 'copy', '-avoid_negative_ts', 'make_zero', '-movflags', '+faststart', '-f', 'mp4', out);
    return done(await bin.ffmpegProgress(args, dur, onProgress, job));
  }

  const fc = []; let v = '[0:v]'; let n = 0;
  const next = () => `[v${++n}]`;
  if (cropF) { const o = next(); fc.push(`${v}${cropF}${o}`); v = o; }
  if (lookActive(look)) v = lookGraph(fc, v, next, look.tf && look.tf.kf ? { ...look, tf: { ...look.tf, kf: look.tf.kf.map((k) => ({ ...k, t: Number(k.t) - start })) } } : look, W, H, Math.min(120, Math.max(10, p.fps || 60))); // 1.4.4: colour, filter, effects, position
  v = timedFx(fc, v, next, tfx.filter((x) => x.kind !== 'shake'), W, H);
  // 1) blur boxes (only during their time range)
  for (const b of blurs) {
    const bw = Math.max(8, Math.round(b.w * W / 2) * 2), bh = Math.max(8, Math.round(b.h * H / 2) * 2), bx = Math.round(b.x * W), by = Math.round(b.y * H);
    const base = next(), cp = next(), bl = next(), o = next();
    const en = b.end > b.start ? `:enable='between(t,${f3(Math.max(0, b.start - start))},${f3(b.end - start)})'` : '';
    fc.push(`${v}split${base}${cp}`, `${cp}crop=${bw}:${bh}:${bx}:${by},boxblur=${Math.max(4, Math.round(Math.min(bw, bh) / 6))}:2${bl}`, `${base}${bl}overlay=${bx}:${by}${en}${o}`);
    v = o;
  }
  // 2) text (Arabic shaping on, font shipped with the app)
  texts.forEach((tx, i) => {
    fs.writeFileSync(path.join(job, `t${i}.txt`), String(tx.text), 'utf8');
    const size = Math.round((tx.size || 0.07) * H), o = next();
    const en = tx.end > tx.start ? `:enable='between(t,${f3(Math.max(0, tx.start - start))},${f3(tx.end - start)})'` : '';
    fc.push(`${v}drawtext=fontfile=font.ttf:textfile=t${i}.txt:fontsize=${size}:fontcolor=${tx.color || 'white'}:borderw=${Math.max(2, Math.round(size / 14))}:bordercolor=black@0.85:x=(w-text_w)*${f3(tx.x ?? 0.5)}:y=(h-text_h)*${f3(tx.y ?? 0.85)}${en}${o}`);
    v = o;
  });
  // 2b) text and stickers made in the editor
  if (overlays.length) v = overlayFilters(fc, args, job, v, overlays, W, H, cr, start, dur, next);
  // 2c) zoom punches (meme style). A screen recording has gaps between frames when nothing moves: one frame every 1/fps first,
  // so the punch lands at its time and a frozen moment always has its picture
  if (punches.length || holds.length || shakes.length) { const o = next(); fc.push(`${v}fps=${Math.min(120, Math.max(10, p.fps || 60)).toFixed(3)}${o}`); v = o; }
  if (punches.length || shakes.length) {
    const o = next(), fps = Math.min(120, Math.max(10, p.fps || 60)), sh = shakes.length ? shakeExpr(shakes, fps) : null;
    const z = [punches.length ? `0.32*(${punchExpr(punches, fps)})` : '', sh ? sh.z : ''].filter(Boolean).join('+');
    fc.push(`${v}zoompan=z='1+${z}':x='iw/2-(iw/zoom/2)${sh ? '+' + sh.x : ''}':y='ih/2-(ih/zoom/2)${sh ? '+' + sh.y : ''}':d=1:s=${even(W)}x${even(H)}:fps=${fps.toFixed(3)}${o}`); v = o;
  }
  // 3) speed: the whole clip and/or parts of it (slow motion, fast forward), each part at its own rate; frozen moments
  const fps0 = Math.min(120, Math.max(10, p.fps || 60));
  const trimOf = (g, i, a) => (g.hold ? `${a}trim=start=${f3(Math.max(0, Math.min(g.a, dur - 1.5 / fps0)))}:end=${f3(Math.max(0, Math.min(g.a, dur - 1.5 / fps0)) + 1.5 / fps0)}` : `${a}trim=${f3(g.a)}${i < segs.length - 1 ? `:${f3(g.b)}` : ''}`);
  if (segs.length > 1) {
    const o = next(), labels = segs.map((_, i) => `[sv${i}]`);
    fc.push(`${v}split=${segs.length}${labels.join('')}`);
    segs.forEach((g, i) => fc.push(g.hold ? `${labels[i]}${trimOf(g, i, '')},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=${f3(g.hold + 0.1)},trim=duration=${f3(g.hold)},setpts=PTS-STARTPTS[sp${i}]` : `${labels[i]}${trimOf(g, i, '')},setpts=(PTS-STARTPTS)/${g.rate.toFixed(4)}[sp${i}]`));
    fc.push(`${segs.map((_, i) => `[sp${i}]`).join('')}concat=n=${segs.length}:v=1:a=0${o}`); v = o;
  } else if (retimed) { const o = next(); fc.push(`${v}setpts=PTS/${segs[0].rate.toFixed(4)}${o}`); v = o; }
  // 4) vertical 9:16 (1080x1920): center crop / whole picture on a blurred background / camera on top + game below
  if (vertical) {
    const o = next();
    // 1.3.8: the frame the player placed in the editor (a part of the picture; anywhere, and smaller = zoomed in)
    const win = vertical.win && vertical.win.w > 0 && vertical.win.h > 0 ? vertical.win : null;
    const winCrop = (A) => { // A = width / height of the result
      // the quick vertical window: the full height, slid right / left (px 0 = left edge, 1 = right edge)
      if (!win && Number.isFinite(Number(vertical.px))) { const cw = Math.max(16, Math.floor(Math.min(W, H * A) / 2) * 2); return `crop=${cw}:${Math.floor(H / 2) * 2}:${Math.round((W - cw) * Math.min(1, Math.max(0, Number(vertical.px))))}:0`; }
      if (!win) return `crop='min(iw,ih*${A.toFixed(5)})':ih`;
      let ch = Math.max(16, win.h * H), cw = ch * A; if (cw > W) { cw = W; ch = cw / A; } ch = Math.min(H, ch);
      const ev = (x) => Math.max(16, Math.floor(x / 2) * 2); cw = ev(Math.min(W, cw)); ch = ev(Math.min(H, ch));
      const cx = Math.round(Math.min(W - cw, Math.max(0, win.x * W + (win.w * W - cw) / 2))), cy = Math.round(Math.min(H - ch, Math.max(0, win.y * H + (win.h * H - ch) / 2)));
      // 1.4.4: the frame follows the action (its place over time, worked out in the editor) — sent to the crop as it plays
      const tr = (vertical.track || []).map((k) => ({ t: retimeMap(segs, Math.max(0, Math.min(dur, Number(k.t) - start))), x: Number(k.x) })).filter((k) => Number.isFinite(k.t) && Number.isFinite(k.x));
      if (tr.length > 1) {
        const px = (x) => Math.round(Math.min(W - cw, Math.max(0, x * W - cw / 2)));
        fs.writeFileSync(path.join(job, 'vt.cmd'), tr.map((k) => `${k.t.toFixed(3)} crop@vt x ${px(k.x)};`).join('\n') + '\n');
        return `sendcmd=f=vt.cmd,crop@vt=${cw}:${ch}:${px(tr[0].x)}:${cy}`;
      }
      return `crop=${cw}:${ch}:${cx}:${cy}`;
    };
    if (vertical.mode === 'cam' && vertical.facecam) {
      const r = camRect(vertical.facecam, W, H), camH = 640, gameH = 1920 - camH;
      fc.push(`${v}split[vc][vg]`, `[vc]crop=${r.w}:${r.h}:${r.x}:${r.y},scale=1080:${camH}:force_original_aspect_ratio=increase,crop=1080:${camH}[vct]`,
        `[vg]${winCrop(1080 / gameH)},scale=1080:${gameH}[vgb]`, `[vct][vgb]vstack${o}`);
    } else if (vertical.mode === 'blur') {
      fc.push(`${v}split[vb][vf]`, `[vb]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=24:3,eq=brightness=-0.08[vbb]`,
        `[vf]scale=1080:-2[vff]`, `[vbb][vff]overlay=0:(H-h)/2${o}`);
    } else fc.push(`${v}${winCrop(9 / 16)},scale=1080:1920${o}`);
    v = o;
  }
  if (opts.height && !vertical) { const o = next(); fc.push(`${v}scale=-2:${opts.height}${o}`); v = o; }
  if (opts.fps) { const o = next(); fc.push(`${v}fps=${Number(opts.fps)}${o}`); v = o; } // 1.3.11: posts at a set frame rate (free 30, Pro up to 60)
  // 5) captions burned in (big, bold, centred low - TikTok / Reels style)
  // 1.4.4: pictures drawn by the app (exactly what the editor shows): one for each moment, played as one see-through video over
  // the picture. Used by the animated captions and (1.4.7) by the keys pressed.
  const Wt = vertical ? 1080 : opts.height ? even(W * opts.height / H) : W, Ht = vertical ? 1920 : opts.height || H;
  const drawn = (ct, tag, box) => {
    const imgs = (ct.imgs || []).map((d, i) => { const f = path.join(job, `${tag}${i}.png`); fs.writeFileSync(f, Buffer.from(String(d).replace(/^data:image\/png;base64,/, ''), 'base64')); return f; });
    const map = (x) => retimeMap(segs, Math.max(0, Math.min(dur, x - start)));
    const st = ct.states.map((x) => ({ s: map(x.s), e: map(x.e), i: x.i })).filter((x) => x.e - x.s > 0.004 && imgs[x.i]).sort((a, b) => a.s - b.s); if (!st.length) return;
    const lines = ['ffconcat version 1.0']; let t = 0; const q = (f) => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`;
    const put = (f, d) => { if (d > 0.003) { lines.push(q(f), `duration ${d.toFixed(3)}`); t += d; } }, blank = path.join(job, tag + '-blank.png'); fs.writeFileSync(blank, blankPng(imgs[0]));
    for (const x of st) { const s0 = Math.max(t, x.s); put(blank, s0 - t); put(imgs[x.i], x.e - Math.max(t, s0)); }
    put(blank, Math.max(0.1, outDur - t + 0.5)); lines.push(q(blank));
    fs.writeFileSync(path.join(job, tag + '.txt'), lines.join('\n') + '\n');
    const idx = args.filter((a) => a === '-i').length; args.push('-f', 'concat', '-safe', '0', '-i', path.join(job, tag + '.txt'));
    const o = next(), pv = `[${tag}v]`; fc.push(`[${idx}:v]format=rgba,scale=${box.w}:${box.h}${pv}`, `${v}${pv}overlay=x=${box.x}:y=${box.y}:eof_action=pass:format=auto${o}`); v = o;
  };
  const kt = opts.keyTrack && Array.isArray(opts.keyTrack.states) && opts.keyTrack.states.length ? opts.keyTrack : null;
  if (kt) drawn(kt, 'key', { x: Math.round(Wt * lnum(kt.x, 0)), y: Math.round(Ht * lnum(kt.y, 0)), w: Math.max(2, Math.round(Wt * lnum(kt.w, 0.2))), h: Math.max(2, Math.round(Ht * lnum(kt.h, 0.2))) });
  const ct = opts.capTrack && Array.isArray(opts.capTrack.states) && opts.capTrack.states.length ? opts.capTrack : null;
  if (ct) {
    drawn(ct, 'cap', { x: 0, y: Math.round(Ht * (Number(ct.y) || 0)), w: Wt, h: even(Wt * (Number(ct.h) || 0.2)) });
  } else if (caps.length) {
    // caption times follow the new timing (slow part stretched / whole clip sped up)
    const map = (x) => retimeMap(segs, x - start);
    const vert = !!vertical, o = next();
    if (opts.capStyle) { // 1.4.4: animated captions, word by word
      for (const f of ['Amiri-Bold.ttf', 'IBMPlexSansArabic-SemiBold.ttf']) { try { fs.copyFileSync(path.join(__dirname, '..', 'renderer', 'fonts', f), path.join(job, f)); } catch {} }
      const Wo = vertical ? 1080 : opts.height ? even(W * opts.height / H) : W, Ho = vertical ? 1920 : opts.height || H;
      const mc = caps.map((c) => ({ ...c, start: map(Math.max(start, c.start)), end: map(Math.min(end, c.end)), words: capWords(c).filter((w) => w.e > start && w.s < end).map((w) => ({ ...w, s: map(Math.max(start, w.s)), e: map(Math.min(end, w.e)) })) }));
      writeAss(path.join(job, 'cap.ass'), mc.map((c) => ({ ...c, text: c.words.map((w) => w.w).join(' ') })), opts.capStyle, Wo, Ho, vert);
      fc.push(`${v}subtitles=cap.ass:fontsdir=.${o}`);
    } else {
      try { fs.copyFileSync(path.join(__dirname, '..', 'renderer', 'fonts', 'IBMPlexSansArabic-SemiBold.ttf'), path.join(job, 'IBMPlexSansArabic-SemiBold.ttf')); } catch {}
      writeSrt(path.join(job, 'cap.srt'), caps.map((c) => ({ ...c, start: map(Math.max(start, c.start)), end: map(Math.min(end, c.end)) })), 0, outDur);
      fc.push(`${v}subtitles=cap.srt:fontsdir=.:force_style='FontName=IBM Plex Sans Arabic,Bold=1,Fontsize=${vert ? 15 : 20},PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=2,Shadow=0,Alignment=2,MarginV=${vert ? 70 : 24}'${o}`);
    }
    v = o;
  }

  { // 1.4.4: the clip's way in and out
    let Wa = W, Ha = H; if (vertical) { Wa = 1080; Ha = 1920; } else if (opts.height) { Ha = opts.height; Wa = even(W * opts.height / H); }
    v = lookAnims(fc, v, next, look, outDur, Wa, Ha, Number(opts.fps) || fps0);
  }
  // 6) the watermark, on the final picture
  if (wm) {
    let Wo = W, Ho = H;
    if (vertical) { Wo = 1080; Ho = 1920; } else if (opts.height) { Ho = opts.height; Wo = even(W * opts.height / H); }
    const li = args.filter((a) => a === '-i').length; // after the pictures of the texts, stickers and captions
    args.push(...wmInputs(job));
    v = wmFilter(fc, v, Wo, Ho, li, li + 1);
  }

  // audio: track 0 is the original mix; tracks 1..n are separate sources.
  const separate = p.tracks.length > 1;
  let aOut = null;
  if (!p.tracks.length && (sfx.length || music.length)) { fc.push(`anullsrc=r=48000:cl=stereo,atrim=0:${f3(outDur)}[aout]`); aOut = '[aout]'; } // a clip without sound still gets the sounds put on it
  if (p.tracks.length) {
    if (separate && (vols.slice(1).some((x) => x !== 1) || moved || voiceMic)) {
      const ins = [];
      for (let i = 1; i < p.tracks.length; i++) { fc.push(`[0:a:${i}]volume=${vols[i] ?? 1}${shift(i)}${voiceMic && i === micI ? ',' + vfx : ''}[a${i}]`); ins.push(`[a${i}]`); }
      fc.push(`${ins.join('')}amix=inputs=${ins.length}:normalize=0:duration=longest,atrim=0:${f3(dur)},asetpts=PTS-STARTPTS[amx]`);
    } else fc.push(`[0:a:0]volume=${vols[0] ?? 1}${shift(0)}${moved ? `,atrim=0:${f3(dur)},asetpts=PTS-STARTPTS` : ''}[amx]`);
    const tempo = (r) => (Math.abs(r - 1) > 1e-3 ? ',' + atempoChain(r) : '');
    if (segs.length > 1) {
      fc.push(`[amx]asplit=${segs.length}${segs.map((_, i) => `[sa${i}]`).join('')}`);
      segs.forEach((g, i) => { if (g.hold) fc.push(`[sa${i}]anullsink`, `anullsrc=r=48000:cl=stereo,atrim=0:${f3(g.hold)}[spa${i}]`); else fc.push(`[sa${i}]a${trimOf(g, i, '')},asetpts=PTS-STARTPTS${tempo(g.rate)},aformat=sample_rates=48000:channel_layouts=stereo[spa${i}]`); });
      fc.push(`${segs.map((_, i) => `[spa${i}]`).join('')}concat=n=${segs.length}:v=0:a=1[aout]`);
    } else fc.push(`[amx]${retimed ? atempoChain(segs[0].rate) : 'anull'}[aout]`);
    aOut = '[aout]';
  }
  // the sounds of the board, each where it was put (moved along with any speed change before it)
  if (aOut && sfx.length) {
    fc.push(`${aOut}aformat=sample_rates=48000:channel_layouts=stereo,apad[aoutf]`);
    const kinds = [...new Set(sfx.map((x) => x.kind))], ins = [];
    kinds.forEach((k, q) => {
      fs.writeFileSync(path.join(job, `snd${q}.wav`), SND.wav(k));
      const idx = args.filter((a) => a === '-i').length, mine = sfx.filter((x) => x.kind === k); args.push('-i', path.join(job, `snd${q}.wav`));
      fc.push(`[${idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit=${mine.length}${mine.map((_, i) => `[fs${q}_${i}]`).join('')}`);
      mine.forEach((x, i) => { ins.push(`[fx${q}_${i}]`); fc.push(`[fs${q}_${i}]volume=${f3(Math.min(2, Math.max(0, lnum(x.vol, 0.8))))},adelay=${Math.round(retimeMap(segs, x.x) * 1000)}:all=1,apad[fx${q}_${i}]`); });
    });
    fc.push(`[aoutf]${ins.join('')}amix=inputs=${ins.length + 1}:normalize=0:duration=longest,alimiter=limit=0.95:level=0,atrim=0:${f3(outDur)}[aoutx]`);
    aOut = '[aoutx]';
  }
  if (aOut && aLook) { // 1.4.4: the clip's own volume and sound fades
    const vol = look.vol == null ? 1 : Math.max(0, Math.min(3, Number(look.vol))), fi = Math.min(outDur / 2, Math.max(0, Number(look.afin) || 0)), fo = Math.min(outDur / 2, Math.max(0, Number(look.afout) || 0));
    const ch = [`volume=${f3(vol)}`];
    if (vfx && !voiceMic) ch.push(vfx); // no separate microphone: the whole sound
    if (lnum(au.nr, 0) > 0.01) ch.push(`afftdn=nr=${f3(6 + lnum(au.nr, 0) * 30)}:nf=-40`);
    if (au.voice) ch.push('highpass=f=90', 'equalizer=f=3000:t=q:w=1.2:g=5', 'acompressor=threshold=0.125:ratio=3:attack=10:release=200:makeup=1.6');
    if (Math.abs(lnum(au.bass, 0)) > 0.1) ch.push(`bass=g=${f3(lnum(au.bass, 0))}`);
    if (Math.abs(lnum(au.treble, 0)) > 0.1) ch.push(`treble=g=${f3(lnum(au.treble, 0))}`);
    if (lnum(au.echo, 0) > 0.01) ch.push(`aecho=0.8:0.85:${Math.round(60 + lnum(au.echo, 0) * 340)}:${f3(0.15 + lnum(au.echo, 0) * 0.35)}`);
    if (au.norm) ch.push('dynaudnorm=f=200:g=15');
    if (fi > 0.01) ch.push(`afade=t=in:st=0:d=${f3(fi)}`); if (fo > 0.01) ch.push(`afade=t=out:st=${f3(Math.max(0, outDur - fo))}:d=${f3(fo)}`);
    fc.push(`${aOut}${ch.join(',')}[alook]`); aOut = '[alook]';
  }
  if (aOut && music.length) { // 1.4.4: music / sounds from the PC, each from its place to the end (not sped up, not cut)
    const mins = [];
    music.forEach((m, i) => {
      const idx = args.filter((a) => a === '-i').length; args.push('-i', m.file);
      const at = Math.max(0, (Number(m.at) || 0) - start), ms = Math.round(retimeMap(segs, Math.min(dur, at)) * 1000), len = Math.max(0.1, outDur - ms / 1000);
      const off = Math.max(0, Number(m.off) || 0), vol = Math.max(0, Math.min(2, lnum(m.vol, 0.8))), fi = Math.min(len / 2, Math.max(0, lnum(m.fin, 0))), fo = Math.min(len / 2, Math.max(0, lnum(m.fout, 0)));
      const mlen = Math.min(len, Math.max(0.1, (Number(m.len) || 1e5) - off));
      const c = [`atrim=start=${f3(off)}:duration=${f3(mlen)}`, 'asetpts=PTS-STARTPTS', 'aformat=sample_rates=48000:channel_layouts=stereo', `volume=${f3(vol)}`];
      if (fi > 0.01) c.push(`afade=t=in:st=0:d=${f3(fi)}`); if (fo > 0.01) c.push(`afade=t=out:st=${f3(Math.max(0, mlen - fo))}:d=${f3(fo)}`);
      c.push(`adelay=${ms}:all=1`);
      fc.push(`[${idx}:a:0]${c.join(',')}[mu${i}]`); mins.push(`[mu${i}]`);
    });
    fc.push(`${aOut}aformat=sample_rates=48000:channel_layouts=stereo,apad[amb]`, `[amb]${mins.join('')}amix=inputs=${mins.length + 1}:normalize=0:duration=longest,alimiter=limit=0.95,atrim=0:${f3(outDur)}[amus]`); aOut = '[amus]';
  }
  if (fc.length) args.push('-filter_complex', fc.join(';'));
  args.push('-map', v === '[0:v]' ? '0:v:0' : v);
  if (segs.length > 1 || punches.length || shakes.length || (look && (look.ain === 'zoom' || look.aout === 'zoom' || (look.tf && look.tf.kf && look.tf.kf.length)))) args.push('-r', (Number(opts.fps) || fps0).toFixed(3), '-fps_mode', 'cfr'); // a joined / frozen video keeps a known frame rate (see cutJoin)
  if (aOut) args.push('-map', aOut);
  if (opts.keepTracks && separate && !retimed && !moved) for (let i = 1; i < p.tracks.length; i++) args.push('-map', `0:a:${i}`);

  const enc = opts.encoder || 'libx264';
  const budget = opts.targetMB ? (opts.targetMB * 8192 * 0.94) / outDur : 0;
  const aKbps = !opts.targetMB ? 160 : budget < 450 ? 48 : budget < 900 ? 64 : opts.targetMB < 15 ? 96 : 160;
  if (needsEncode) {
    args.push(...encoderFor(enc));
    if (opts.targetMB) {
      // the whole budget (picture + sound) has to fit the size; long clips at small sizes get a lighter sound track
      const kbps = Math.max(60, Math.floor((opts.targetMB * 8192 * 0.94) / outDur - (budget < 900 ? aKbps + 8 : 160)));
      args.push('-b:v', `${kbps}k`, '-maxrate', `${kbps}k`, '-bufsize', `${kbps * 2}k`);
    } else args.push('-b:v', vertical ? '10M' : '12M');
    args.push('-pix_fmt', 'yuv420p');
  } else args.push('-c:v', 'copy');
  args.push('-c:a', 'aac', '-b:a', aKbps + 'k', '-movflags', '+faststart', '-f', 'mp4', out);
  let r = await bin.ffmpegProgress(args, outDur, onProgress, job);
  if (!r.ok && /nvenc|amf|qsv/.test(enc) && needsEncode) { // GPU encoder refused this size/format: same job on the CPU
    const i = args.indexOf(encoderFor(enc)[1]); args.splice(i - 1, encoderFor(enc).length, ...encoderFor('libx264'));
    const h = args.indexOf('-hwaccel'); if (h >= 0) args.splice(h, 2);
    r = await bin.ffmpegProgress(args, outDur, onProgress, job);
  }
  return done(r);
}
// ---------------- cut out parts: keep only these pieces, joined in order (frame-accurate) ----------------
/** Joins the kept pieces [[from, to], ...] of a clip into one file with the same sound tracks (names kept). */
async function cutJoin(file, ranges, encoder, onProgress, trans) {
  const p = await probe(file), nA = p.tracks.length, K = ranges.length;
  const out = path.join(require('os').tmpdir(), `qumrh-cut-${Date.now()}.mp4`);
  const fc = [];
  // one frame every 1/fps, to the very end (a screen recording leaves gaps where nothing moved: those must stay too)
  const F = Math.min(120, Math.max(10, p.fps || 60)).toFixed(3);
  fc.push(`[0:v]fps=${F},tpad=stop_mode=clone:stop_duration=10,trim=end=${f3(p.duration || 1e5)},setpts=PTS-STARTPTS,split=${K}${ranges.map((_, k) => `[cs${k}]`).join('')}`);
  ranges.forEach(([a, b], k) => {
    fc.push(`[cs${k}]trim=start=${f3(a)}:end=${f3(b)},setpts=PTS-STARTPTS[cv${k}]`);
    for (let j = 0; j < nA; j++) fc.push(`[0:a:${j}]atrim=start=${f3(a)}:end=${f3(b)},asetpts=PTS-STARTPTS[ca${j}_${k}]`);
  });
  const tj = joinTrans(ranges, trans);
  let total = ranges.reduce((t, [a, b]) => t + (b - a), 0);
  if (!tj.some((x) => x.d > 0)) {
    fc.push(`${ranges.map((_, k) => `[cv${k}]`).join('')}concat=n=${K}:v=1:a=0[cvo]`);
    for (let j = 0; j < nA; j++) fc.push(`${ranges.map((_, k) => `[ca${j}_${k}]`).join('')}concat=n=${K}:v=0:a=1[cao${j}]`);
  } else { // 1.4.4: a transition at each join that has one (the two parts overlap for its length)
    let v = '[cv0]', len = ranges[0][1] - ranges[0][0];
    const as = Array.from({ length: nA }, (_, j) => `[ca${j}_0]`);
    for (let k = 1; k < K; k++) {
      const x = tj[k - 1], o = k === K - 1 ? '[cvo]' : `[cx${k}]`;
      if (x.d > 0) { fc.push(`${v}[cv${k}]xfade=transition=${x.type}:duration=${f3(x.d)}:offset=${f3(len - x.d)}${o}`); len += (ranges[k][1] - ranges[k][0]) - x.d; }
      else { fc.push(`${v}[cv${k}]concat=n=2:v=1:a=0${o}`); len += ranges[k][1] - ranges[k][0]; }
      v = o;
      for (let j = 0; j < nA; j++) { const ao = k === K - 1 ? `[cao${j}]` : `[cy${j}_${k}]`; fc.push(x.d > 0 ? `${as[j]}[ca${j}_${k}]acrossfade=d=${f3(x.d)}${ao}` : `${as[j]}[ca${j}_${k}]concat=n=2:v=0:a=1${ao}`); as[j] = ao; }
    }
    total = len;
  }
  // the frame rate said out loud: without it the encoder can take the joined video for a million frames a second and starve the first frames (grey)
  const args = ['-i', file, '-filter_complex', fc.join(';'), '-map', '[cvo]', '-r', F, '-fps_mode', 'cfr'];
  for (let j = 0; j < nA; j++) args.push('-map', `[cao${j}]`);
  const enc = /nvenc|amf|qsv/.test(encoder || '') ? encoder : 'libx264';
  args.push(...encoderFor(enc), '-b:v', '40M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k');
  for (let j = 0; j < nA; j++) args.push(`-metadata:s:a:${j}`, `title=${p.tracks[j]}`, `-metadata:s:a:${j}`, `handler_name=${p.tracks[j]}`);
  args.push('-movflags', '+faststart', '-f', 'mp4', out);
  let r = await bin.ffmpegProgress(args, total, onProgress);
  if (!r.ok && enc !== 'libx264') { const i = args.indexOf(encoderFor(enc)[1]); args.splice(i - 1, encoderFor(enc).length, ...encoderFor('libx264')); r = await bin.ffmpegProgress(args, total, onProgress); }
  if (!r.ok) { try { fs.unlinkSync(out); } catch {} throw new Error(cleanErr(r.err)); }
  return { file: out, total };
}
/** An edit with parts cut out: join the kept pieces first, then the usual export on the joined file (all times moved along). */
/** the transition at each join of kept parts: [{type, d}] (d = 0: a plain cut). Never longer than half of either part. */
function joinTrans(ranges, trans) {
  return ranges.slice(1).map((r, k) => {
    const x = (trans || [])[k] || {}, type = LM.TRANS.includes(x.type) ? x.type : 'none';
    if (type === 'none') return { type, d: 0 };
    const lim = Math.min(ranges[k][1] - ranges[k][0], r[1] - r[0]) / 2 - 0.05;
    const d = Math.min(Math.max(0.1, Number(x.d) || 0.5), 2, lim);
    return d >= 0.1 ? { type, d } : { type: 'none', d: 0 };
  });
}
async function exportEdit(file, opts, onProgress) {
  const out = await exportEditOnly(file, opts, opts.append && opts.append.length ? (p) => onProgress && onProgress(p * 0.7) : onProgress);
  const add = (opts.append || []).filter((f) => f && isOwnFile(f) && fs.existsSync(f)).slice(0, 10);
  if (!add.length) return out;
  // 1.4.4: other clips from the library put after this one (the same joins as a montage)
  try {
    const m = await montage([out, ...add], { transition: opts.appendTrans || 'fade', encoder: opts.encoder }, (p) => onProgress && onProgress(0.7 + p * 0.3));
    try { fs.unlinkSync(out); } catch {}
    fs.renameSync(m, out);
    return out;
  } catch (e) { return out; }
}
async function exportEditOnly(file, opts, onProgress) {
  const ranges = (opts.ranges || []).filter(([a, b]) => b - a > 0.04).sort((x, y) => x[0] - y[0]);
  if (ranges.length < 2) return exportClip(file, ranges.length ? { ...opts, start: ranges[0][0], end: ranges[0][1] } : opts, onProgress);
  const tj = joinTrans(ranges, opts.trans);
  // time in the clip -> time in the joined file (each transition makes the rest come earlier by its length)
  const at = (t) => { let acc = 0; for (let k = 0; k < ranges.length; k++) { const [a, b] = ranges[k]; if (t < a) return acc; if (t <= b) return acc + (t - a); acc += b - a - (tj[k] ? tj[k].d : 0); } return acc; };
  const span = (s, e) => { const ns = at(s), ne = at(e); return ne - ns > 0.04 ? [ns, ne] : null; };
  const moveAll = (list, ks = 'start', ke = 'end') => (list || []).map((x) => { const sp = span(x[ks] ?? 0, x[ke] ?? 1e9); return sp ? { ...x, [ks]: sp[0], [ke]: sp[1] } : null; }).filter(Boolean);
  const kept = (t) => ranges.some(([a, b]) => t >= a - 0.01 && t <= b + 0.01);
  const movePts = (list) => (list || []).filter((x) => kept(x.at)).map((x) => ({ ...x, at: at(x.at) }));
  const cut = await cutJoin(file, ranges, opts.encoder, (p) => onProgress && onProgress(p * 0.5), opts.trans);
  try {
    const sl = opts.slow ? span(opts.slow.from, opts.slow.to) : null;
    const speeds = (opts.speeds || []).map((r) => { const sp = span(r.from, r.to); return sp ? { ...r, from: sp[0], to: sp[1] } : null; }).filter(Boolean);
    return await exportClip(cut.file, { ...opts, ranges: null, start: 0, end: cut.total, out: opts.out || file.replace(/\.mp4$/i, ` (edit ${Date.now().toString(36)}).mp4`),
      texts: moveAll(opts.texts), blurs: moveAll(opts.blurs), overlays: moveAll(opts.overlays).map((o) => (o.kf ? { ...o, kf: o.kf.filter((k) => kept(k.t)).map((k) => ({ ...k, t: at(k.t) })) } : o)),
      capTrack: opts.capTrack ? { ...opts.capTrack, states: (opts.capTrack.states || []).map((x) => { const sp = span(x.s, x.e); return sp ? { ...x, s: sp[0], e: sp[1] } : null; }).filter(Boolean) } : undefined,
      keyTrack: opts.keyTrack ? { ...opts.keyTrack, states: (opts.keyTrack.states || []).map((x) => { const sp = span(x.s, x.e); return sp ? { ...x, s: sp[0], e: sp[1] } : null; }).filter(Boolean) } : undefined,
      captions: (opts.captions || []).map((c) => { const sp = span(c.start, c.end); if (!sp) return null; const words = capWords(c).map((w) => { const ws = span(w.s, w.e); return ws ? { ...w, s: ws[0], e: ws[1] } : null; }).filter(Boolean); return { ...c, start: sp[0], end: sp[1], words, text: words.map((w) => w.w).join(' ') }; }).filter(Boolean),
      vertical: opts.vertical && opts.vertical.track ? { ...opts.vertical, track: opts.vertical.track.filter((k) => kept(k.t)).map((k) => ({ ...k, t: at(k.t) })) } : opts.vertical,
      look: opts.look && opts.look.tf && opts.look.tf.kf ? { ...opts.look, tf: { ...opts.look.tf, kf: opts.look.tf.kf.filter((k) => kept(k.t)).map((k) => ({ ...k, t: at(k.t) })) } } : opts.look, speeds, punches: movePts(opts.punches), freezes: movePts(opts.freezes), sfx: movePts(opts.sfx), tfx: moveAll(opts.tfx), music: (opts.music || []).map((m) => ({ ...m, at: at(m.at || 0) })), slow: sl ? { ...opts.slow, from: sl[0], to: sl[1] } : null }, (p) => onProgress && onProgress(0.5 + p * 0.5));
  } finally { try { fs.unlinkSync(cut.file); } catch {} }
}
function cleanErr(e) { const l = String(e || '').trim().split(/\r?\n/).filter(Boolean); return (l[l.length - 1] || 'failed').slice(0, 160); }

/** One audio track (mic, Discord, game...) saved on its own as an .m4a file next to the clip. */
async function exportAudio(file, track, start, end) {
  const p = await probe(file);
  const i = Math.max(0, Math.min(p.tracks.length - 1, track | 0));
  const nm = String(p.tracks[i] || `Track ${i + 1}`).replace(/[\\/:*?"<>|]/g, '');
  const out = file.replace(/\.mp4$/i, ` - ${nm}.m4a`);
  const s0 = Math.max(0, start || 0), e0 = Math.min(p.duration || 1e9, end || p.duration || 1e9);
  const r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-ss', s0.toFixed(3), '-i', file, '-t', (e0 - s0).toFixed(3), '-map', `0:a:${i}`, '-c:a', 'aac', '-b:a', '192k', '-vn', out], { timeout: 300000 });
  if (!r.ok) throw new Error(cleanErr(r.stderr));
  return out;
}

/** Several clips -> one montage with simple transitions (fade / slide / none). Same size + fps for all. */
async function montage(files, opts = {}, onProgress) {
  if (!files || files.length < 2) throw new Error('NEED_TWO');
  const infos = []; for (const f of files) infos.push(await probe(f));
  const W = Math.min(1920, infos[0].width || 1920), H = Math.round(W * 9 / 16 / 2) * 2, FPS = Math.min(60, Math.round(infos[0].fps || 60));
  const tr = opts.transition || 'fade', T = tr === 'none' ? 0 : Math.min(0.6, ...infos.map((x) => x.duration / 3));
  const args = ['-threads', '4'], fc = [], job = jobDir();
  files.forEach((f, i) => { args.push('-i', f); });
  args.push(...wmInputs(job));
  files.forEach((f, i) => {
    fc.push(`[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${FPS},format=yuv420p,settb=AVTB[v${i}]`);
    if (infos[i].tracks.length) fc.push(`[${i}:a:0]aformat=sample_rates=48000:channel_layouts=stereo,asetpts=PTS-STARTPTS[a${i}]`);
    else fc.push(`anullsrc=r=48000:cl=stereo,atrim=0:${f3(infos[i].duration)}[a${i}]`);
  });
  let v = '[v0]', a = '[a0]', t = infos[0].duration, total = infos[0].duration;
  for (let i = 1; i < files.length; i++) {
    if (T > 0) {
      const xf = { fade: 'fade', slide: 'slideleft', zoom: 'zoomin', black: 'fadeblack' }[tr] || 'fade';
      fc.push(`${v}[v${i}]xfade=transition=${xf}:duration=${f3(T)}:offset=${f3(t - T)}[vx${i}]`, `${a}[a${i}]acrossfade=d=${f3(T)}[ax${i}]`);
      t = t - T + infos[i].duration;
    } else {
      fc.push(`${v}${a}[v${i}][a${i}]concat=n=2:v=1:a=1[vx${i}][ax${i}]`); t += infos[i].duration;
    }
    v = `[vx${i}]`; a = `[ax${i}]`; total = t;
  }
  v = wmFilter(fc, v, W, H, files.length, files.length + 1);
  const s = settings.load();
  const finalOut = path.join(s.clipsDir, `Montage ${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.mp4`), out = finalOut + '.part';
  args.push('-filter_complex', fc.join(';'), '-map', v, '-map', a, ...encoderFor(opts.encoder || 'libx264'), '-b:v', '12M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-f', 'mp4', out);
  let r = await bin.ffmpegProgress(args, total, onProgress, job);
  if (!r.ok && /nvenc|amf|qsv/.test(opts.encoder || '')) { const e = encoderFor(opts.encoder); const i = args.indexOf(e[1]); args.splice(i - 1, e.length, ...encoderFor('libx264')); r = await bin.ffmpegProgress(args, total, onProgress, job); }
  rmJob(job);
  if (!r.ok) { try { fs.unlinkSync(out); } catch {} throw new Error(cleanErr(r.err)); }
  fs.renameSync(out, finalOut);
  return finalOut;
}

// ---------------------------------------------------------------- captions (Whisper, on this PC, no internet once the model is here)
const WHISPER_MODEL = 'ggml-small-q5_1.bin';
const WHISPER_URL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/' + WHISPER_MODEL;
const whisperModel = () => path.join(require('electron').app.getPath('userData'), 'whisper', WHISPER_MODEL);
const whisperCli = () => path.join(bin.binDir(), 'whisper', 'whisper-cli.exe');
function whisperState() { return { cli: bin.has(whisperCli()), model: bin.has(whisperModel()), sizeMB: 190 }; }
let dl = null;
async function downloadWhisper(onProgress) {
  if (bin.has(whisperModel())) return true;
  if (dl) return dl;
  dl = (async () => {
    const dst = whisperModel(), tmp = dst + '.part';
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    const res = await fetch(WHISPER_URL, { redirect: 'follow' });
    if (!res.ok || !res.body) throw new Error('DOWNLOAD_FAILED ' + res.status);
    const total = Number(res.headers.get('content-length')) || 190e6; let got = 0;
    const fd = fs.openSync(tmp, 'w');
    try { const rd = res.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; fs.writeSync(fd, value); got += value.length; if (onProgress) onProgress(Math.min(1, got / total)); } }
    finally { fs.closeSync(fd); }
    if (got < 50e6) { try { fs.unlinkSync(tmp); } catch {} throw new Error('DOWNLOAD_FAILED'); }
    fs.renameSync(tmp, dst); return true;
  })();
  try { return await dl; } finally { dl = null; }
}
function parseSrt(txt) {
  const t = (x) => { const m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(x); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000 : 0; };
  return String(txt).replace(/\r/g, '').split(/\n\n+/).map((b) => { const l = b.trim().split('\n'); const i = l.findIndex((x) => x.includes('-->')); if (i < 0) return null; const [a, z] = l[i].split('-->'); return { start: t(a), end: t(z), text: l.slice(i + 1).join(' ').trim() }; }).filter((c) => c && c.text);
}
/** Speech -> timed captions (times are in the clip's own time). lang: 'auto' | 'ar' | 'en' */
/** words from speech recognition (one per line of its output) -> caption lines of a few words, each word with its own time */
function groupWords(words, maxWords = 5, maxChars = 30) {
  const out = []; let cur = null;
  for (const w0 of words) {
    const w = String(w0.text || '').trim(); if (!w) continue;
    if (/^[.,!?؟،:;…"'»«)\]-]+$/.test(w) && cur && cur.words.length) { const last = cur.words[cur.words.length - 1]; last.w += w; last.e = Math.max(last.e, w0.end); cur.end = Math.max(cur.end, w0.end); continue; }
    const gap = cur ? w0.start - cur.end : 0, len = cur ? cur.words.reduce((n, x) => n + x.w.length + 1, 0) : 0;
    const stop = cur && (cur.words.length >= maxWords || len + w.length > maxChars || gap > 0.7 || /[.!?؟]$/.test(cur.words[cur.words.length - 1].w));
    if (!cur || stop) { cur = { start: w0.start, end: w0.end, words: [] }; out.push(cur); }
    cur.words.push({ w, s: w0.start, e: w0.end }); cur.end = Math.max(cur.end, w0.end);
  }
  return out.map((c) => ({ start: c.start, end: c.end, text: c.words.map((x) => x.w).join(' '), words: c.words }));
}
async function captions(file, { start = 0, end = 0, lang = 'auto', track = 0, translate = false } = {}, onProgress) {
  if (!bin.has(whisperCli())) throw new Error('NO_WHISPER');
  if (!bin.has(whisperModel())) await downloadWhisper((p) => onProgress && onProgress(p * 0.5));
  const p = await probe(file);
  const e0 = end || p.duration;
  const job = jobDir();
  try {
    const wav = path.join(job, 'a.wav');
    const r1 = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-ss', start.toFixed(3), '-i', file, '-t', (e0 - start).toFixed(3), '-map', `0:a:${Math.min(track, Math.max(0, p.tracks.length - 1))}`, '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wav], { timeout: 300000 });
    if (!r1.ok) throw new Error(cleanErr(r1.stderr));
    if (onProgress) onProgress(0.55);
    const threads = String(Math.max(2, Math.min(8, require('os').cpus().length - 2)));
    // 1.4.4: one word per line of output (its own time) -> grouped into short lines here, for captions that light up word by word.
    // Arabic gets a short Arabic hint so the words come out in proper spelling; "translate" writes English whatever was spoken.
    const args = ['-m', whisperModel(), '-f', wav, '-l', translate ? (lang === 'en' ? 'auto' : lang || 'auto') : lang || 'auto', '-t', threads, '-osrt', '-of', path.join(job, 'cap'), '-ml', '1', '-sow', '-np'];
    if (translate) args.push('-tr');
    if (!translate && lang === 'ar') args.push('--prompt', 'مرحبًا، هذا مقطع من لعبة.');
    const r2 = await bin.run(whisperCli(), args, { timeout: 1800000, cwd: path.dirname(whisperCli()), priority: 10 });
    const srt = path.join(job, 'cap.srt');
    if (!bin.has(srt)) throw new Error(cleanErr(r2.stderr || r2.stdout) || 'WHISPER_FAILED');
    if (onProgress) onProgress(1);
    const words = parseSrt(fs.readFileSync(srt, 'utf8')).map((c) => ({ ...c, start: c.start + start, end: c.end + start }));
    return groupWords(words);
  } finally { rmJob(job); }
}

/** Compress a whole clip to a target size (MB) or a quality preset. */
async function compress(file, { targetMB, height, encoder, out }, onProgress) {
  const p = await probe(file);
  return exportClip(file, { start: 0, end: p.duration, targetMB, height, encoder, volumes: p.tracks.map(() => 1),
    out: out || file.replace(/\.mp4$/i, ` (${targetMB ? targetMB + 'MB' : height + 'p'}).mp4`) }, onProgress);
}

// ---------------- bring in clips from other recording apps ----------------
// Looks in the usual places other clipping / recording apps keep their videos (inside the Videos folder) and groups what it finds by game.
const GENERIC_DIRS = /^(clips?|captures?|videos?|recordings?|highlights?|moments?|replays?|instant replays?|m\x65dal|outplayed|overwolf|nvidia|radeon relive|amd|steelseries moments|steelseries|insights capture|geforce experience|shadowplay|xbox|game bar|screenshots?|rewynd|obs|desktop)$/i;
function gameOfImport(file, root) {
  let dir = path.dirname(file);
  while (dir && dir.length > root.length) { const b = path.basename(dir); if (!GENERIC_DIRS.test(b)) return b.slice(0, 60); dir = path.dirname(dir); }
  // "Game Name 2024-05-01 18-30-12.mp4" / "Game_Name_20240501.mp4"
  const n = path.basename(file).replace(/\.(mp4|mkv|mov)$/i, '').replace(/[_]+/g, ' ').replace(/\s*[-–]?\s*\(?\d{4}[-_. ]?\d{2}[-_. ]?\d{2}.*$/, '').replace(/\s*(clip|replay|highlight)\s*\d*$/i, '').trim();
  return n && n.length > 1 && !/^\d+$/.test(n) ? n.slice(0, 60) : 'Imported';
}
async function importScan(extraDir) {
  const s = settings.load(), mine = path.resolve(s.clipsDir).toLowerCase();
  const { app } = require('electron');
  let vids = ''; try { vids = app.getPath('videos'); } catch { vids = path.join(os.homedir(), 'Videos'); }
  const roots = extraDir ? [extraDir] : [vids];
  const known = new Set(Object.keys(loadDb()));
  const found = [];
  const walk = (dir, depth, root) => {
    if (found.length > 4000) return;
    let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) { if (depth < 4 && !e.name.startsWith('.') && !path.resolve(f).toLowerCase().startsWith(mine) && !/^(\$recycle|node_modules|appdata)/i.test(e.name)) walk(f, depth + 1, root); continue; }
      if (!/\.(mp4|mkv|mov)$/i.test(e.name) || / \((edit|vertical|Discord)[^)]*\)\.mp4$/i.test(e.name)) continue;
      if (path.resolve(dir).toLowerCase() === path.resolve(root).toLowerCase() && !extraDir) continue; // loose videos right in Videos are the person's own files, not clips
      let st; try { st = fs.statSync(f); } catch { continue; }
      if (st.size < 200 * 1024 || known.has(e.name)) continue;
      found.push({ file: f, size: st.size, mtime: st.mtimeMs, game: gameOfImport(f, root) });
    }
  };
  for (const r of roots) walk(r, 0, r);
  const groups = {};
  for (const x of found) { const g = groups[x.game] || (groups[x.game] = { game: x.game, files: [], size: 0, newest: 0 }); g.files.push(x.file); g.size += x.size; g.newest = Math.max(g.newest, x.mtime); }
  return { total: found.length, size: found.reduce((a, b) => a + b.size, 0), groups: Object.values(groups).sort((a, b) => b.files.length - a.files.length) };
}
// copies only: the originals always stay where they are
async function importClips(items, _opts, onProgress) {
  const s = settings.load(); let done = 0, ok = 0;
  for (const { file, game } of items) {
    try {
      const dir = path.join(s.clipsDir, safeDir(game)); fs.mkdirSync(dir, { recursive: true });
      const base = path.basename(file).replace(/\.(mkv|mov)$/i, '.mp4');
      let to = path.join(dir, base);
      for (let i = 2; fs.existsSync(to); i++) to = path.join(dir, base.replace(/\.mp4$/i, ` (${i}).mp4`));
      if (/\.(mkv|mov)$/i.test(file)) { // the library plays .mp4: re-wrap without re-encoding
        const r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-map', '0', '-c', 'copy', '-movflags', '+faststart', to], { timeout: 600000 });
        if (!r.ok) throw new Error('remux');
      } else fs.copyFileSync(file, to);
      const st = fs.statSync(file);
      await register({ file: to, game, source: 'import' });
      try { const t0 = new Date(st.mtimeMs); fs.utimesSync(to, t0, t0); update(path.basename(to), { created: st.mtimeMs }); } catch {}
      ok++;
    } catch {}
    done++; if (onProgress) onProgress(done / items.length);
  }
  return ok;
}

// a file inside the clips folder (the only files Qumrh hands out by drag or sends anywhere)
function isOwnFile(f) { try { const root = path.resolve(settings.load().clipsDir).toLowerCase() + path.sep; return path.resolve(String(f)).toLowerCase().startsWith(root); } catch { return false; } }
module.exports = { keysSave, keysLoad, writeAss, trackAction, groupWords, probeFile: probe, cols, colsSave, meta, isOwnFile, parseInfo, withMark, isMarked, exportEdit, importScan, importClips, replaceClip, gif, highlights, copyTo, disk, cleanup, exportAudio, montage, captions, whisperState, downloadWhisper, proxy, setOnThumbs, list, register, remove, rename, update, probe, extractTracks, filmstrip, exportClip, compress, thumb };
