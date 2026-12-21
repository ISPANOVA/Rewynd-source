// Clip library: metadata, thumbnails, editor exports, compression. All local.
const fs = require('fs');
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

async function thumb(file) {
  fs.mkdirSync(thumbsDir(), { recursive: true });
  const out = path.join(thumbsDir(), path.basename(file) + '.jpg');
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
  // one folder per game (made at save time; edits stay next to their original)
  if (s.organizeByGame && path.dirname(file) === path.resolve(s.clipsDir) && info.source !== 'edit' && info.source !== 'compress') {
    const dir = path.join(s.clipsDir, safeDir(info.game));
    try {
      fs.mkdirSync(dir, { recursive: true });
      const to = path.join(dir, path.basename(file));
      for (let i = 0; i < 5; i++) { try { fs.renameSync(file, to); file = to; break; } catch { await new Promise((r) => setTimeout(r, 300)); } }
    } catch {}
  }
  let p = /\.png$/i.test(file) ? { duration: 0, tracks: [] } : await probe(file);
  // smart name: "Game 2026-11-21 18-13-05 (1m05s).mp4" -> the length is in the name too
  if (p.duration && ['hotkey', 'voice', 'phone', 'recording', 'overlay', 'kill'].includes(info.source) && !/\(\d+m?\d*s?\)\.mp4$/i.test(file)) {
    const d = Math.round(p.duration), lab = d >= 60 ? `${Math.floor(d / 60)}m${d % 60 ? String(d % 60).padStart(2, '0') + 's' : ''}` : `${d}s`;
    const to = file.replace(/\.mp4$/i, ` (${lab}).mp4`);
    if (!fs.existsSync(to)) for (let i = 0; i < 5; i++) { try { fs.renameSync(file, to); file = to; break; } catch { await new Promise((r) => setTimeout(r, 300)); } }
  }
  const name = path.basename(file);
  const t = await thumb(file);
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
      favorite: !!m.favorite, tags: m.tags || [], cols: m.cols || [], markers: m.markers || [], share: m.share || null, facecam: m.facecam || null, folder: path.dirname(file) === path.resolve(s.clipsDir) ? '' : path.basename(path.dirname(file)), type: /\.png$/i.test(n) ? 'image' : 'video'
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

async function remove(file) {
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
  delete d[n]; saveDb();
  const dir = path.dirname(file);
  if (path.resolve(dir) !== path.resolve(settings.load().clipsDir)) try { if (!fs.readdirSync(dir).length) fs.rmdirSync(dir); } catch {}
}

function rename(file, newBase) {
  const clean = newBase.replace(/[\\/:*?"<>|]/g, '').trim();
  if (!clean) return file;
  const out = path.join(path.dirname(file), clean + path.extname(file));
  if (fs.existsSync(out)) return file;
  fs.renameSync(file, out);
  const d = loadDb(); const o = path.basename(file);
  if (d[o]) { d[path.basename(out)] = d[o]; delete d[o]; saveDb(); }
  return out;
}

/** Put an edited export in place of the original clip: same name and place, the old file goes to the Recycle Bin. */
async function replaceClip(orig, edited) {
  const d = loadDb(), on = path.basename(orig), en = path.basename(edited);
  const keep = { ...(d[on] || {}) }, fresh = { ...(d[en] || {}) };
  const tmp = orig + '.old-' + Date.now();
  let moved = false;
  for (let i = 0; i < 8 && !moved; i++) { try { fs.renameSync(orig, tmp); moved = true; } catch { await new Promise((r) => setTimeout(r, 400)); } }
  if (!moved) throw new Error('FILE_BUSY');
  try { fs.renameSync(edited, orig); } catch (e) { try { fs.renameSync(tmp, orig); } catch {} throw e; }
  if (keep.thumb && keep.thumb !== fresh.thumb) try { fs.unlinkSync(keep.thumb); } catch {}
  delete keep.share; delete keep.highlights; delete keep.markers;
  d[on] = { ...keep, ...fresh }; if (!fresh.thumb) delete d[on].thumb; delete d[en]; saveDb();
  Promise.race([shell.trashItem(tmp), new Promise((r) => setTimeout(r, 3000))]).catch(() => {}).then(() => { if (fs.existsSync(tmp)) try { fs.unlinkSync(tmp); } catch {} });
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
// sound effects made here (no recordings from anywhere): a deep boom, a whoosh, a bright ding, a horn
const SFX = {
  boom: { d: 1.4, e: '0.95*sin(2*PI*(42+110*exp(-14*t))*t)*exp(-3.2*t)' },
  whoosh: { d: 0.7, e: '(random(0)*2-1)*0.55*sin(PI*t/0.7)*sin(PI*t/0.7)', f: ',highpass=f=500,lowpass=f=4500' },
  ding: { d: 1.6, e: '0.42*sin(2*PI*1568*t)*exp(-4*t)+0.22*sin(2*PI*3136*t)*exp(-6.5*t)+0.12*sin(2*PI*2349*t)*exp(-5*t)' },
  horn: { d: 1.0, e: '0.2*(sgn(sin(2*PI*415*t))+sgn(sin(2*PI*419*t))+sgn(sin(2*PI*523*t)))*lt(t,0.85)*min(1,t*40)', f: ',lowpass=f=3200' },
};
/** the picture "punches" in for a moment (zoom in fast, back out smoothly) at each time — before any speed change */
function punchExpr(list, fps) {
  const t = `(in/${fps.toFixed(3)})`;
  return list.map((T) => `if(between(${t},${f3(T)},${f3(T + 0.07)}),(${t}-${f3(T)})/0.07,if(between(${t},${f3(T + 0.07)},${f3(T + 0.55)}),pow(1-(${t}-${f3(T + 0.07)})/0.48,2),0))`).join('+');
}
/** text / stickers drawn in the app (PNG, any language and emoji) laid on the picture with their entry animation */
function overlayFilters(fc, args, job, v, list, W, H, cr, start, dur, next) {
  list.forEach((o, i) => {
    const f = path.join(job, `ov${i}.png`);
    try { fs.writeFileSync(f, Buffer.from(String(o.png || '').replace(/^data:image\/png;base64,/, ''), 'base64')); } catch { return; }
    const idx = args.filter((a) => a === '-i').length;
    args.push('-loop', '1', '-framerate', '30', '-t', f3(dur + 0.5), '-i', f);
    const S = Math.max(0, (o.start ?? 0) - start), E = Math.min(dur, (o.end ?? dur) - start); if (E - S < 0.05) { fc.push(`[${idx}:v]nullsink`); return; }
    const w = Math.max(2, Math.round(o.w || 100)), h = Math.max(2, Math.round(o.h || 50));
    const cx = (cr ? ((o.x ?? 0.5) - cr.x) / cr.w : (o.x ?? 0.5)) * W, cy = (cr ? ((o.y ?? 0.5) - cr.y) / cr.h : (o.y ?? 0.5)) * H;
    const X = Math.round(cx - w / 2), Y = Math.round(cy - h / 2);
    const P = (d) => `min(1,max(0,(t-${f3(S)})/${d}))`, an = o.anim || 'pop', L = E - S;
    const chain = ['format=rgba'];
    if (an === 'pop') chain.push(`scale=w='max(2,iw*(0.55+0.45*(1-pow(1-${P(0.28)},3))+0.08*sin(PI*${P(0.28)})))':h=-1:eval=frame`, `pad=w=${Math.ceil(w * 1.1)}:h=${Math.ceil(h * 1.1)}:x=(ow-iw)/2:y=(oh-ih)/2:color=0x00000000:eval=frame`);
    if (an !== 'none') { const fi = Math.min(0.25, L / 3), fo = Math.min(0.3, L / 3); chain.push(`fade=t=in:st=${f3(S)}:d=${f3(fi)}:alpha=1`, `fade=t=out:st=${f3(E - fo)}:d=${f3(fo)}:alpha=1`); }
    const lab = `[ovs${i}]`, o2 = next();
    fc.push(`[${idx}:v]${chain.join(',')}${lab}`);
    const ox = an === 'pop' ? Math.round(cx - w * 0.55) : an === 'side' ? `'${X}+${Math.round(W * 0.08)}*pow(1-${P(0.4)},3)'` : X;
    const oy = an === 'pop' ? Math.round(cy - h * 0.55) : an === 'slide' ? `'${Y}+${Math.round(H * 0.06)}*pow(1-${P(0.4)},3)'` : Y;
    fc.push(`${v}${lab}overlay=x=${ox}:y=${oy}:shortest=1:enable='between(t,${f3(S)},${f3(E)})'${o2}`);
    v = o2;
  });
  return v;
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
const LOOK_FILTERS = {
  normal: {}, grayscale: { m: 'gray' }, sepia: { m: [[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]] }, invert: { neg: 1 },
  warm: { m: [[1.12, 0, 0], [0, 1.02, 0], [0, 0, 0.86]] }, cold: { m: [[0.88, 0, 0], [0, 1, 0], [0, 0, 1.14]] }, vibrant: { sat: 1.45, con: 1.08 },
  dramatic: { sat: 0.85, con: 1.35, bri: 0.92 }, bright: { bri: 1.18, con: 0.95 }, faded: { sat: 0.7, con: 0.85, bri: 1.05 }, noir: { m: 'gray', con: 1.4 },
  bluehour: { m: [[0.85, 0, 0], [0, 0.95, 0], [0, 0, 1.15]], sat: 1.1 }, golden: { m: [[1.15, 0.05, 0], [0.04, 1.05, 0], [0, 0, 0.8]], sat: 1.1 }, matrix: { m: [[0.6, 0.2, 0], [0.2, 1.15, 0.1], [0.1, 0.2, 0.6]], con: 1.1 },
};
function lookMatrix(L) {
  const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const f = LOOK_FILTERS[L.filter] || {};
  const sat = (Number(L.sat) || 1) * (f.sat || 1), hue = (Number(L.hue) || 0) * Math.PI / 180, bri = (L.bri == null ? 1 : Number(L.bri)) * (f.bri || 1);
  const S = [[0.213 + 0.787 * sat, 0.715 - 0.715 * sat, 0.072 - 0.072 * sat], [0.213 - 0.213 * sat, 0.715 + 0.285 * sat, 0.072 - 0.072 * sat], [0.213 - 0.213 * sat, 0.715 - 0.715 * sat, 0.072 + 0.928 * sat]];
  const c = Math.cos(hue), s = Math.sin(hue);
  const H = [[0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928], [0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283], [0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072]];
  const F = f.m === 'gray' ? [[0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722]] : f.m || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const C = [[L.r == null ? 1 : Number(L.r), 0, 0], [0, L.g == null ? 1 : Number(L.g), 0], [0, 0, L.b == null ? 1 : Number(L.b)]];
  return { m: mul(C, mul(F, mul(S, H))).map((r) => r.map((x) => x * bri)), con: (L.con == null ? 1 : Number(L.con)) * (f.con || 1), neg: !!f.neg };
}
function lookActive(L) {
  if (!L) return false;
  const x = L.fx || {};
  return !!((L.filter && L.filter !== 'normal') || [L.r, L.g, L.b, L.bri, L.con, L.sat].some((v) => v != null && Math.abs(Number(v) - 1) > 0.005) || Math.abs(Number(L.hue) || 0) > 0.5
    || x.blur > 0.01 || x.vig > 0.01 || x.sharp > 0.01 || x.grain > 0.01 || x.mirror || (L.ain && L.ain !== 'none') || (L.aout && L.aout !== 'none'));
}
/** colour + effects (on the picture, before anything is drawn on it) */
function lookChain(L, W, H) {
  if (!L) return [];
  const out = [], x = L.fx || {};
  if (x.mirror) out.push('hflip');
  const { m, con, neg } = lookMatrix(L);
  const id = m.every((r, i) => r.every((v, j) => Math.abs(v - (i === j ? 1 : 0)) < 0.002));
  if (!id) out.push('format=gbrp', `colorchannelmixer=rr=${f3(m[0][0])}:rg=${f3(m[0][1])}:rb=${f3(m[0][2])}:gr=${f3(m[1][0])}:gg=${f3(m[1][1])}:gb=${f3(m[1][2])}:br=${f3(m[2][0])}:bg=${f3(m[2][1])}:bb=${f3(m[2][2])}`);
  if (Math.abs(con - 1) > 0.005) out.push(`eq=contrast=${f3(con)}`);
  if (neg) out.push('negate');
  if (x.blur > 0.01) out.push(`gblur=sigma=${f3(Math.max(0.5, x.blur * 0.008 * H))}`);
  if (x.sharp > 0.01) out.push(`unsharp=5:5:${f3(x.sharp * 1.6)}:5:5:0`);
  if (x.grain > 0.01) out.push(`noise=alls=${Math.round(x.grain * 28)}:allf=t`);
  if (x.vig > 0.01) out.push(`vignette=angle=${f3(0.25 + x.vig * 0.55)}`);
  if (out.length) out.push('format=yuv420p');
  return out;
}
/** fade in / out of the whole clip (black or white), on the finished picture */
function lookFades(L, outDur) {
  if (!L) return [];
  const d = Math.min(Math.max(0.15, Number(L.adur) || 0.6), outDur / 2.2), out = [];
  if (L.ain === 'fade' || L.ain === 'white') out.push(`fade=t=in:st=0:d=${f3(d)}${L.ain === 'white' ? ':color=white' : ''}`);
  if (L.aout === 'fade' || L.aout === 'white') out.push(`fade=t=out:st=${f3(Math.max(0, outDur - d))}:d=${f3(d)}${L.aout === 'white' ? ':color=white' : ''}`);
  return out;
}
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
  const sfx = (opts.sfx || []).filter((x) => SFX[x.kind]).map((x) => ({ ...x, x: (Number(x.at) || 0) - start })).filter((x) => x.x >= 0 && x.x < dur);
  const overlays = (opts.overlays || []).filter((o) => o && o.png);
  const texts = (opts.texts || []).filter((x) => String(x.text || '').trim());
  let blurs = opts.blurs || [];
  const caps = (opts.captions || []).filter((c) => c.end > start && c.start < end);
  const vertical = opts.vertical && opts.vertical.mode ? opts.vertical : opts.crop === '9:16' ? { mode: 'center' } : null;
  const vols = opts.volumes || p.tracks.map(() => 1);
  const offs = (opts.offsets || []).map((x) => Math.round((Number(x) || 0) * 1000) / 1000); // seconds each sound is moved (+ later, - earlier)
  const moved = offs.some((x) => x !== 0);
  const shift = (i) => { const o = offs[i] || 0; return o > 0 ? `,adelay=${Math.round(o * 1000)}:all=1` : o < 0 ? `,atrim=start=${f3(-o)},asetpts=PTS-STARTPTS` : ''; };
  const look = opts.look || null, aLook = look && ((look.vol != null && Math.abs(Number(look.vol) - 1) > 0.005) || Number(look.afin) > 0.01 || Number(look.afout) > 0.01);
  const audioTouched = vols.some((v, i) => i > 0 && v !== 1) || vols[0] !== 1 || moved || sfx.length > 0 || !!aLook;
  const had = isMarked(file), wm = opts.watermark !== false && !had && !proOn(); // every video that leaves Qumrh carries its mark (once) — not with Pro
  const needsEncode = !!(lookActive(look) || wm || cropF || vertical || retimed || punches.length || overlays.length || texts.length || blurs.length || caps.length || opts.targetMB || opts.height || opts.fps);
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
  { const lc = lookChain(look, W, H); if (lc.length) { const o = next(); fc.push(`${v}${lc.join(',')}${o}`); v = o; } } // 1.4.4: colour, filter, effects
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
  if (punches.length || holds.length) { const o = next(); fc.push(`${v}fps=${Math.min(120, Math.max(10, p.fps || 60)).toFixed(3)}${o}`); v = o; }
  if (punches.length) { const o = next(), fps = Math.min(120, Math.max(10, p.fps || 60)); fc.push(`${v}zoompan=z='1+0.32*(${punchExpr(punches, fps)})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${even(W)}x${even(H)}:fps=${fps.toFixed(3)}${o}`); v = o; }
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
  if (caps.length) {
    // caption times follow the new timing (slow part stretched / whole clip sped up)
    const map = (x) => retimeMap(segs, x - start);
    writeSrt(path.join(job, 'cap.srt'), caps.map((c) => ({ ...c, start: map(Math.max(start, c.start)), end: map(Math.min(end, c.end)) })), 0, outDur);
    const vert = !!vertical, o = next();
    fc.push(`${v}subtitles=cap.srt:fontsdir=.:force_style='FontName=Alexandria,Bold=1,Fontsize=${vert ? 15 : 20},PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=2,Shadow=0,Alignment=2,MarginV=${vert ? 70 : 24}'${o}`);
    v = o;
  }

  { const fd = lookFades(look, outDur); if (fd.length) { const o = next(); fc.push(`${v}${fd.join(',')}${o}`); v = o; } } // 1.4.4: fade in / out
  // 6) the watermark, on the final picture
  if (wm) {
    let Wo = W, Ho = H;
    if (vertical) { Wo = 1080; Ho = 1920; } else if (opts.height) { Ho = opts.height; Wo = even(W * opts.height / H); }
    args.push(...wmInputs(job));
    v = wmFilter(fc, v, Wo, Ho, 1, 2);
  }

  // audio: track 0 is the original mix; tracks 1..n are separate sources.
  const separate = p.tracks.length > 1;
  let aOut = null;
  if (p.tracks.length) {
    if (separate && (vols.slice(1).some((x) => x !== 1) || moved)) {
      const ins = [];
      for (let i = 1; i < p.tracks.length; i++) { fc.push(`[0:a:${i}]volume=${vols[i] ?? 1}${shift(i)}[a${i}]`); ins.push(`[a${i}]`); }
      fc.push(`${ins.join('')}amix=inputs=${ins.length}:normalize=0:duration=longest,atrim=0:${f3(dur)},asetpts=PTS-STARTPTS[amx]`);
    } else fc.push(`[0:a:0]volume=${vols[0] ?? 1}${shift(0)}${moved ? `,atrim=0:${f3(dur)},asetpts=PTS-STARTPTS` : ''}[amx]`);
    const tempo = (r) => (Math.abs(r - 1) > 1e-3 ? ',' + atempoChain(r) : '');
    if (segs.length > 1) {
      fc.push(`[amx]asplit=${segs.length}${segs.map((_, i) => `[sa${i}]`).join('')}`);
      segs.forEach((g, i) => { if (g.hold) fc.push(`[sa${i}]anullsink`, `anullsrc=r=48000:cl=stereo,atrim=0:${f3(g.hold)}[spa${i}]`); else fc.push(`[sa${i}]a${trimOf(g, i, '')},asetpts=PTS-STARTPTS${tempo(g.rate)},aformat=sample_rates=48000:channel_layouts=stereo[spa${i}]`); });
      fc.push(`${segs.map((_, i) => `[spa${i}]`).join('')}concat=n=${segs.length}:v=0:a=1[aout]`);
    } else fc.push(`[amx]${retimed ? atempoChain(segs[0].rate) : 'anull'}[aout]`);
    aOut = '[aout]';
    // the sound effects, each where it was put (moved along with any speed change before it)
    if (sfx.length) {
      fc.push('[aout]aformat=sample_rates=48000:channel_layouts=stereo[aoutf]');
      sfx.forEach((x, i) => { const ms = Math.round(retimeMap(segs, x.x) * 1000), S0 = SFX[x.kind]; fc.push(`aevalsrc='${S0.e}':s=48000:c=stereo:d=${S0.d}${S0.f || ''},volume=${f3(Math.min(2, Math.max(0.1, Number(x.vol) || 1)))},adelay=${ms}:all=1[fx${i}]`); });
      fc.push(`[aoutf]${sfx.map((_, i) => `[fx${i}]`).join('')}amix=inputs=${sfx.length + 1}:normalize=0:duration=first,alimiter=limit=0.95[aoutx]`);
      aOut = '[aoutx]';
    }
  }
  if (aOut && aLook) { // 1.4.4: the clip's own volume and sound fades
    const vol = look.vol == null ? 1 : Math.max(0, Math.min(3, Number(look.vol))), fi = Math.min(outDur / 2, Math.max(0, Number(look.afin) || 0)), fo = Math.min(outDur / 2, Math.max(0, Number(look.afout) || 0));
    const ch = [`volume=${f3(vol)}`]; if (fi > 0.01) ch.push(`afade=t=in:st=0:d=${f3(fi)}`); if (fo > 0.01) ch.push(`afade=t=out:st=${f3(Math.max(0, outDur - fo))}:d=${f3(fo)}`);
    fc.push(`${aOut}${ch.join(',')}[alook]`); aOut = '[alook]';
  }
  if (fc.length) args.push('-filter_complex', fc.join(';'));
  args.push('-map', v === '[0:v]' ? '0:v:0' : v);
  if (segs.length > 1 || punches.length) args.push('-r', fps0.toFixed(3), '-fps_mode', 'cfr'); // a joined / frozen video keeps a known frame rate (see cutJoin)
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
async function cutJoin(file, ranges, encoder, onProgress) {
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
  fc.push(`${ranges.map((_, k) => `[cv${k}]`).join('')}concat=n=${K}:v=1:a=0[cvo]`);
  for (let j = 0; j < nA; j++) fc.push(`${ranges.map((_, k) => `[ca${j}_${k}]`).join('')}concat=n=${K}:v=0:a=1[cao${j}]`);
  const total = ranges.reduce((t, [a, b]) => t + (b - a), 0);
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
async function exportEdit(file, opts, onProgress) {
  const ranges = (opts.ranges || []).filter(([a, b]) => b - a > 0.04).sort((x, y) => x[0] - y[0]);
  if (ranges.length < 2) return exportClip(file, ranges.length ? { ...opts, start: ranges[0][0], end: ranges[0][1] } : opts, onProgress);
  const at = (t) => { let acc = 0; for (const [a, b] of ranges) { if (t < a) return acc; if (t <= b) return acc + (t - a); acc += b - a; } return acc; };
  const span = (s, e) => { const ns = at(s), ne = at(e); return ne - ns > 0.04 ? [ns, ne] : null; };
  const moveAll = (list, ks = 'start', ke = 'end') => (list || []).map((x) => { const sp = span(x[ks] ?? 0, x[ke] ?? 1e9); return sp ? { ...x, [ks]: sp[0], [ke]: sp[1] } : null; }).filter(Boolean);
  const kept = (t) => ranges.some(([a, b]) => t >= a - 0.01 && t <= b + 0.01);
  const movePts = (list) => (list || []).filter((x) => kept(x.at)).map((x) => ({ ...x, at: at(x.at) }));
  const cut = await cutJoin(file, ranges, opts.encoder, (p) => onProgress && onProgress(p * 0.5));
  try {
    const sl = opts.slow ? span(opts.slow.from, opts.slow.to) : null;
    const speeds = (opts.speeds || []).map((r) => { const sp = span(r.from, r.to); return sp ? { ...r, from: sp[0], to: sp[1] } : null; }).filter(Boolean);
    return await exportClip(cut.file, { ...opts, ranges: null, start: 0, end: cut.total, out: opts.out || file.replace(/\.mp4$/i, ` (edit ${Date.now().toString(36)}).mp4`),
      texts: moveAll(opts.texts), blurs: moveAll(opts.blurs), captions: moveAll(opts.captions), overlays: moveAll(opts.overlays), speeds, punches: movePts(opts.punches), freezes: movePts(opts.freezes), sfx: movePts(opts.sfx), slow: sl ? { ...opts.slow, from: sl[0], to: sl[1] } : null }, (p) => onProgress && onProgress(0.5 + p * 0.5));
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
async function captions(file, { start = 0, end = 0, lang = 'auto', track = 0 } = {}, onProgress) {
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
    const r2 = await bin.run(whisperCli(), ['-m', whisperModel(), '-f', wav, '-l', lang || 'auto', '-t', threads, '-osrt', '-of', path.join(job, 'cap'), '-ml', '32', '-sow', '-np'],
      { timeout: 1800000, cwd: path.dirname(whisperCli()), priority: 10 });
    const srt = path.join(job, 'cap.srt');
    if (!bin.has(srt)) throw new Error(cleanErr(r2.stderr || r2.stdout) || 'WHISPER_FAILED');
    if (onProgress) onProgress(1);
    return parseSrt(fs.readFileSync(srt, 'utf8')).map((c) => ({ ...c, start: c.start + start, end: c.end + start }));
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
module.exports = { cols, colsSave, meta, isOwnFile, parseInfo, withMark, isMarked, exportEdit, importScan, importClips, replaceClip, gif, highlights, copyTo, disk, cleanup, exportAudio, montage, captions, whisperState, downloadWhisper, proxy, setOnThumbs, list, register, remove, rename, update, probe, extractTracks, filmstrip, exportClip, compress, thumb };
