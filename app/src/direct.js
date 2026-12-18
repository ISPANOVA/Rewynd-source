// Qumrh 1.3.7 — send a clip straight to YouTube or TikTok.
// The player connects once in the browser; the long-lived key is kept on this PC, encrypted by Windows (never in settings.json).
// The secret part of the connection lives on qumrh.com; the app asks it for a fresh short-lived key when needed.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app, shell, safeStorage } = require('electron');
const share = require('./share');

const cloud = () => share.cloud();
const file = () => path.join(app.getPath('userData'), 'links.bin');
const NAMES = { yt: 'YouTube', tiktok: 'TikTok' };

function loadAll() {
  try {
    const raw = fs.readFileSync(file());
    const txt = safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(raw) : raw.toString('utf8');
    const x = JSON.parse(txt); return x && typeof x === 'object' ? x : {};
  } catch { return {}; }
}
function saveAll(x) {
  const txt = JSON.stringify(x);
  fs.writeFileSync(file(), safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(txt) : Buffer.from(txt));
}

/** What's connected (names only — the keys never leave this file). */
function state() { const a = loadAll(); return Object.fromEntries(Object.keys(NAMES).map((k) => [k, a[k] ? { name: a[k].name || NAMES[k] } : null])); }
function disconnect(kind) { const a = loadAll(); delete a[kind]; saveAll(a); return state(); }

let connecting = null;
/** Opens the browser to connect; resolves when the player said yes there (or after 10 minutes). */
async function connect(kind) {
  if (!NAMES[kind]) throw new Error('bad kind');
  if (connecting) connecting.stop = true;
  const s = crypto.randomBytes(24).toString('hex'), job = { stop: false }; connecting = job;
  shell.openExternal(`${cloud()}/auth/${kind}/start?s=${s}`);
  const until = Date.now() + 10 * 60e3;
  while (Date.now() < until && !job.stop) {
    await new Promise((r) => setTimeout(r, 2000));
    let j; try { const r = await fetch(`${cloud()}/auth/link/poll?s=${s}`); if (r.status === 404 && Date.now() > until - 9 * 60e3) continue; j = await r.json(); } catch { continue; }
    if (!j || j.waiting || j.error) continue;
    if (!j.access) throw new Error('refused');
    const a = loadAll(); a[kind] = { access: j.access, refresh: j.refresh || '', expires: j.expires || 0, name: j.name || '', openid: j.openid || '' }; saveAll(a);
    return state();
  }
  throw new Error(job.stop ? 'CANCELLED' : 'TIMEOUT');
}
function cancelConnect() { if (connecting) connecting.stop = true; }

async function access(kind) {
  const a = loadAll(), l = a[kind]; if (!l) throw new Error('NOT_CONNECTED');
  if (l.access && l.expires - Date.now() > 120e3) return l.access;
  if (!l.refresh) throw new Error('NOT_CONNECTED');
  const r = await fetch(`${cloud()}/api/s/${kind === 'yt' ? 'yt' : 'tiktok'}/token`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refresh: l.refresh }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access) { if (r.status === 401) { delete a[kind]; saveAll(a); } throw new Error(r.status === 401 ? 'NOT_CONNECTED' : j.error || 'HTTP ' + r.status); }
  Object.assign(l, { access: j.access, refresh: j.refresh || l.refresh, expires: j.expires }); saveAll(a);
  return l.access;
}

function readPart(fd, start, len) { const b = Buffer.alloc(len); let got = 0; while (got < len) { const n = fs.readSync(fd, b, got, len - got, start + got); if (!n) break; got += n; } return got === len ? b : b.subarray(0, got); }

let current = null;
function cancel() { if (current) current.stop = true; }

/** YouTube: a resumable upload (big files survive a short drop), then the link. */
async function youtube(src, { title, description, privacy, tags }, onProgress) {
  const tok = await access('yt'), size = fs.statSync(src).size, job = { stop: false }; current = job;
  const meta = { snippet: { title: String(title || 'Qumrh clip').slice(0, 100), description: String(description || '').slice(0, 4900), tags: (tags || []).slice(0, 15), categoryId: '20' },
    status: { privacyStatus: ['public', 'unlisted', 'private'].includes(privacy) ? privacy : 'unlisted', selfDeclaredMadeForKids: false } };
  const init = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-length': String(size), 'x-upload-content-type': 'video/mp4' }, body: JSON.stringify(meta) });
  if (!init.ok) { const t = await init.text().catch(() => ''); throw new Error(/quotaExceeded/.test(t) ? 'QUOTA' : /youtubeSignupRequired/.test(t) ? 'NO_CHANNEL' : 'YouTube ' + init.status + ' ' + t.slice(0, 200)); }
  const url = init.headers.get('location');
  const CH = 8 * 1024 * 1024, fd = fs.openSync(src, 'r');
  try {
    let at = 0, tries = 0;
    while (at < size) {
      if (job.stop) throw new Error('CANCELLED');
      const part = readPart(fd, at, Math.min(CH, size - at));
      let r;
      try { r = await fetch(url, { method: 'PUT', headers: { 'content-length': String(part.length), 'content-range': `bytes ${at}-${at + part.length - 1}/${size}` }, body: part }); }
      catch (e) { if (++tries > 5) throw e; await new Promise((x) => setTimeout(x, 2000 * tries)); continue; } // a short drop: carry on from where it stopped
      if (r.status === 308) { const rg = r.headers.get('range'); at = rg ? Number(rg.split('-')[1]) + 1 : at + part.length; tries = 0; onProgress && onProgress(at / size); continue; }
      if (r.ok) { const j = await r.json(); onProgress && onProgress(1); return { id: j.id, url: `https://youtu.be/${j.id}`, privacy: j.status && j.status.privacyStatus }; }
      if (r.status >= 500 && ++tries <= 5) { await new Promise((x) => setTimeout(x, 2000 * tries)); continue; }
      throw new Error('YouTube ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 200));
    }
    throw new Error('upload ended early');
  } finally { fs.closeSync(fd); current = null; }
}

/** TikTok: the video goes to the player's TikTok inbox; they add the caption and post it from the TikTok app. */
async function tiktok(src, onProgress) {
  const tok = await access('tiktok'), size = fs.statSync(src).size, job = { stop: false }; current = job;
  // TikTok's rules: pieces of 5–64 MB (the last one may be bigger); a video under 5 MB goes in one piece
  const chunk = size < 5 * 1024 * 1024 ? size : 10 * 1024 * 1024, count = Math.max(1, Math.floor(size / chunk));
  const init = await fetch('https://open.tiktokapis.com/v2/post/publish/inbox/video/init/', {
    method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ source_info: { source: 'FILE_UPLOAD', video_size: size, chunk_size: chunk, total_chunk_count: count } }) });
  const ij = await init.json().catch(() => ({}));
  if (!init.ok || !ij.data || !ij.data.upload_url) throw new Error('TikTok ' + ((ij.error && (ij.error.code + ' ' + ij.error.message)) || init.status));
  const fd = fs.openSync(src, 'r');
  try {
    for (let i = 0; i < count; i++) {
      if (job.stop) throw new Error('CANCELLED');
      const start = i * chunk, end = i === count - 1 ? size : start + chunk, part = readPart(fd, start, end - start);
      const r = await fetch(ij.data.upload_url, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'content-length': String(part.length), 'content-range': `bytes ${start}-${end - 1}/${size}` }, body: part });
      if (!r.ok && r.status !== 206) throw new Error('TikTok upload ' + r.status);
      onProgress && onProgress(end / size);
    }
    return { id: ij.data.publish_id };
  } finally { fs.closeSync(fd); current = null; }
}

module.exports = { state, connect, cancelConnect, disconnect, youtube, tiktok, cancel };
