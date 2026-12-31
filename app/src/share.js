// Sharing: free public links (no accounts), Discord webhooks, social networks, clipboard.
const fs = require('fs');
const path = require('path');
const https = require('https');
const { URL } = require('url');
const { shell } = require('electron');
const bin = require('./bin');
const settings = require('./settings');
const library = require('./library');

let CLOUD = '';
try { CLOUD = (require('../config.json').cloudUrl || '').replace(/\/$/, ''); } catch {}
const cloud = () => CLOUD;

// 1.4.1: every upload in flight is remembered, so "cancel" stops the one really sending (a question asked by another
// part of the app in the meantime no longer takes its place — cancel used to work only sometimes)
let cancelled = false; const sending = new Set();
function begin() { cancelled = false; }
function isCancelled() { return cancelled; }
const idle = () => !sending.size && !(bin.currentJob && bin.currentJob.exitCode === null && !bin.currentJob.killed); // nothing is being made or sent right now
function cancel() {
  cancelled = true;
  for (const r of sending) try { r.destroy(new Error('CANCELLED')); } catch {}
  if (bin.currentJob) try { bin.currentJob.kill(); } catch {}
}
function request(urlStr, { method = 'GET', headers = {}, body = null, stream = null, size = 0, onProgress } = {}) {
  return new Promise((resolve, reject) => {
    if (cancelled && stream) return reject(new Error('CANCELLED'));
    const u = new URL(urlStr);
    const req = https.request({ method, hostname: u.hostname, path: u.pathname + u.search, port: u.port || 443,
      headers: { 'user-agent': 'Qumrh', ...(urlStr.startsWith(cloud() + '/') ? { 'x-qumrh': 'pc' } : {}), ...headers, ...(size ? { 'content-length': size } : {}) } }, (res) => {
      let data = ''; res.setEncoding('utf8');
      res.on('data', (d) => (data += d));
      res.on('end', () => resolve({ status: res.statusCode, text: data, json: () => { try { return JSON.parse(data); } catch { return null; } } }));
    });
    if (stream) { sending.add(req); req.on('close', () => sending.delete(req)); }
    req.on('error', (e) => reject(cancelled && stream ? new Error('CANCELLED') : e));
    // uploads may take long; a plain question to the server gives up after 20 s of silence (a PC that just started can
    // have a half-ready network, and an answer that never comes left the app waiting forever)
    req.setTimeout(stream ? 10 * 60 * 1000 : 20 * 1000, () => req.destroy(new Error('timeout')));
    if (stream) {
      let sent = 0;
      const parts = Array.isArray(stream) ? stream : [stream];
      const next = (i) => {
        if (i >= parts.length) return req.end();
        const p = parts[i];
        if (Buffer.isBuffer(p)) { // sent in small steps: the bar follows what really left (it used to jump a whole piece ahead, then wait)
          let o = 0; const CH = 256 * 1024;
          const pump = () => {
            while (o < p.length) {
              if (cancelled) return req.destroy(new Error('CANCELLED'));
              const c = p.subarray(o, Math.min(p.length, o + CH)); o += c.length; sent += c.length;
              const ok = req.write(c); onProgress && size && onProgress(Math.max(0, sent - (req.writableLength || 0)) / size);
              if (!ok) return req.once('drain', pump);
            }
            next(i + 1);
          };
          return pump();
        }
        const rs = fs.createReadStream(p);
        rs.on('data', (c) => { if (cancelled) { rs.destroy(); return req.destroy(new Error('CANCELLED')); } sent += c.length; if (!req.write(c)) { rs.pause(); req.once('drain', () => rs.resume()); } onProgress && size && onProgress(Math.max(0, sent - (req.writableLength || 0)) / size); });
        rs.on('end', () => next(i + 1));
        rs.on('error', reject);
      };
      next(0);
    } else { if (body) req.write(body); req.end(); }
  });
}

async function config() {
  if (!CLOUD) return { uploads: false, storage: 'external', maxMB: 1000, ttlDays: 3 };
  try { const r = await request(`${CLOUD}/api/config`); return r.json() || { uploads: false }; } catch { return { uploads: false, storage: 'external', maxMB: 1000, ttlDays: 3 }; }
}

// Free hosts, no account. Tried in order until one answers; the clip itself never leaves the PC otherwise.
function multipart(fields, fileField, file, mime = 'video/mp4') {
  const boundary = '----rewynd' + Date.now().toString(16);
  let h = '';
  for (const [k, v] of Object.entries(fields)) h += `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`;
  h += `--${boundary}\r\nContent-Disposition: form-data; name="${fileField}"; filename="clip.mp4"\r\nContent-Type: ${mime}\r\n\r\n`;
  const head = Buffer.from(h), tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return { head, tail, type: `multipart/form-data; boundary=${boundary}`, size: head.length + fs.statSync(file).size + tail.length };
}
function logShare(m) { try { fs.appendFileSync(path.join(require('electron').app.getPath('userData'), 'engine.log'), `[${new Date().toISOString()}] share ${m}\n`); } catch {} }
const HOSTS = [
  { name: 'litterbox', max: 1000, hours: 72, url: 'https://litterbox.catbox.moe/resources/internals/api.php', field: 'fileToUpload', fields: { reqtype: 'fileupload', time: '72h' }, read: (r) => r.text.trim() },
  { name: 'uguu', max: 128, hours: 3, url: 'https://uguu.se/upload', field: 'files[]', fields: {}, read: (r) => { const j = r.json(); return j && j.files && j.files[0] && j.files[0].url; } },
  { name: 'tmpfiles', max: 100, hours: 1, url: 'https://tmpfiles.org/api/v1/upload', field: 'file', fields: {}, read: (r) => { const j = r.json(); return j && j.data && j.data.url && j.data.url.replace('tmpfiles.org/', 'tmpfiles.org/dl/').replace(/^http:/, 'https:'); } },
  { name: 'catbox', max: 200, hours: 72, url: 'https://catbox.moe/user/api.php', field: 'fileToUpload', fields: { reqtype: 'fileupload' }, read: (r) => r.text.trim() },
];
// Before sending the real clip, check which hosts actually accept an upload right now (a tiny test file, in parallel),
// so a big clip is uploaded once to a working host instead of failing halfway and starting over on the next one.
let goodHost = null; // { name, at }
function probe(h) {
  return new Promise((resolve) => {
    const boundary = '----rwprobe' + Date.now().toString(16);
    let b = '';
    for (const [k, v] of Object.entries(h.fields)) b += `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`;
    b += `--${boundary}\r\nContent-Disposition: form-data; name="${h.field}"; filename="rw.txt"\r\nContent-Type: text/plain\r\n\r\nrewynd\r\n--${boundary}--\r\n`;
    const body = Buffer.from(b), u = new URL(h.url);
    const done = (ok) => { clearTimeout(tm); resolve(ok); };
    const req = https.request({ method: 'POST', hostname: u.hostname, path: u.pathname + u.search, headers: { 'user-agent': 'Qumrh', 'content-type': `multipart/form-data; boundary=${boundary}`, 'content-length': body.length } }, (res) => {
      let d = ''; res.setEncoding('utf8'); res.on('data', (c) => (d += c));
      res.on('end', () => { let ok = false; try { const url = res.statusCode === 200 && h.read({ status: 200, text: d, json: () => { try { return JSON.parse(d); } catch { return null; } } }); ok = !!(url && /^https?:\/\//.test(url)); } catch {} if (!ok) logShare(`probe ${h.name} ${res.statusCode}: ${d.slice(0, 80)}`); done(ok); });
    });
    const tm = setTimeout(() => { req.destroy(); logShare(`probe ${h.name} timeout`); done(false); }, 12000);
    req.on('error', (e) => { logShare(`probe ${h.name} failed: ${e.message}`); done(false); });
    req.end(body);
  });
}
async function pickHosts(mb) {
  const fit = HOSTS.filter((h) => mb <= h.max);
  if (goodHost && Date.now() - goodHost.at < 10 * 60 * 1000) { const g = fit.find((h) => h.name === goodHost.name); if (g) return [g, ...fit.filter((h) => h !== g)]; }
  const res = await Promise.all(fit.map((h) => probe(h)));
  const ok = fit.filter((h, i) => res[i]);
  logShare(`probe ok: ${ok.map((h) => h.name).join(',') || 'none'}`);
  if (ok.length) goodHost = { name: ok[0].name, at: Date.now() };
  return ok.length ? ok : fit; // if every probe failed, still try in order
}
async function uploadExternal(file, onProgress) {
  const mb = fs.statSync(file).size / 1048576;
  const errors = [];
  for (const h of await pickHosts(mb)) {
    if (cancelled) throw new Error('CANCELLED');
    for (let attempt = 0; attempt < 1; attempt++) {
      if (cancelled) throw new Error('CANCELLED');
      try {
        const m = multipart(h.fields, h.field, file);
        const r = await request(h.url, { method: 'POST', headers: { 'content-type': m.type }, stream: [m.head, file, m.tail], size: m.size, onProgress });
        const url = r.status === 200 ? h.read(r) : '';
        if (url && /^https:\/\//.test(url)) { goodHost = { name: h.name, at: Date.now() }; return { src: url, expires: Date.now() + h.hours * 3600 * 1000 }; }
        if (goodHost && goodHost.name === h.name) goodHost = null;
        errors.push(`${h.name} ${r.status}`); logShare(`${h.name} answered ${r.status}: ${String(r.text || '').slice(0, 120)}`);
      } catch (e) { if (cancelled) throw new Error('CANCELLED'); errors.push(`${h.name}: ${String(e.message || e).slice(0, 60)}`); logShare(`${h.name} failed: ${e.message}`); if (goodHost && goodHost.name === h.name) goodHost = null; }
      await new Promise((res) => setTimeout(res, 1500));
    }
  }
  throw new Error('UPLOAD_HOSTS_DOWN ' + errors.join(', '));
}

/** Upload a clip and get a public share link. Big clips are compressed first so they fit the free limits. */
// 1.3.8 Qumrh Pro: the clip goes to the player's own cloud — the original quality, no mark, kept until they delete it.
// Big files go up in pieces (the server takes up to ~100 MB per request).
async function cloudUpload(file, { title, onProgress, onStage, bare, src } = {}) {
  const community = require('./community');
  const meta = await library.probe(file).catch(() => ({}));
  const size = fs.statSync(file).size, name = title || path.basename(file, '.mp4');
  const auth = { authorization: 'Bearer ' + community.token() };
  onStage && onStage('upload');
  let r = await request(`${CLOUD}/api/s/cloud/start`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ size, title: name, w: meta.width || 0, h: meta.height || 0, dur: Math.round(meta.duration || 0) }) });
  const st = r.json(); if (r.status !== 200 || !st || !st.id) throw new Error((st && st.error) || `cloud ${r.status}`);
  const parts = [], fd = fs.openSync(file, 'r');
  try {
    for (let n = 1, at = 0; at < size; n++) {
      if (cancelled) throw new Error('CANCELLED');
      const len = Math.min(st.partSize, size - at), buf = Buffer.alloc(len); fs.readSync(fd, buf, 0, len, at);
      let tries = 0, pr;
      for (;;) { // a short drop: the same piece again
        try { pr = await request(`${CLOUD}/api/s/cloud/${st.id}/part/${n}`, { method: 'PUT', headers: { ...auth, 'content-type': 'application/octet-stream' }, stream: buf, size: len, onProgress: (f) => onProgress && onProgress((at + f * len) / size) }); if (pr.status === 200) break; } catch (e) { if (cancelled) throw e; }
        if (++tries > 4) throw new Error(`cloud part ${n} failed`); await new Promise((x) => setTimeout(x, 1500 * tries));
      }
      parts.push(pr.json()); at += len;
    }
  } catch (e) { request(`${CLOUD}/api/s/cloud/${st.id}`, { method: 'DELETE', headers: auth }).catch(() => {}); throw e; } finally { fs.closeSync(fd); }
  r = await request(`${CLOUD}/api/s/cloud/${st.id}/finish`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ parts }) });
  const fin = r.json(); if (r.status !== 200 || !fin || !fin.url) throw new Error((fin && fin.error) || `cloud ${r.status}`);
  const result = { ...fin, deleteToken: st.deleteToken, expires: 0, cloud: true };
  if (bare) return result; // 1.3.11: a full-quality post — the post itself gets its picture
  onStage && onStage('finish'); // the link's picture (a few seconds)
  result.poster = await sendPoster(result, src || file);
  library.update(path.basename(src || file), { share: result });
  return result;
}

// 1.4.1 the quality a link goes out in (the same steps as a post). Free: 720p at 30 fps with the mark. Pro: the
// original file, or 4K / 1440p / 1080p / 720p at 30 or 60 fps — never more than the clip itself has.
const LINK_MBPS = { 720: [3.4, 5], 1080: [6, 9], 1440: [10, 14], 2160: [16, 24] }; // [30 fps, 60 fps]
function linkQuality(meta, want, pro) {
  const srcH = Number(meta.height) || 1080, srcF = Math.round(Number(meta.fps) || 60);
  if (!pro) return { h: Math.min(720, srcH), fps: Math.min(30, srcF) };
  if (!want || want.h === 'orig' || !want.h) return null; // the clip as it is
  const steps = [720, 1080, 1440, 2160];
  const h = steps.filter((x) => x <= Math.max(720, srcH)).filter((x) => x <= Number(want.h)).pop() || 720;
  const fps = Number(want.fps) >= 60 && srcF >= 50 ? 60 : Math.min(30, srcF);
  return { h, fps };
}
async function makeQuality(file, meta, q, cap, onProgress) {
  const dur = Math.max(1, meta.duration || 1), mbps = (LINK_MBPS[q.h] || LINK_MBPS[720])[q.fps > 30 ? 1 : 0];
  const targetMB = Math.max(3, Math.min(cap || 1e9, Math.round((mbps * dur) / 8 + 1)));
  const out = path.join(require('os').tmpdir(), `qumrh-link-${Date.now()}.mp4`);
  await library.exportClip(file, { start: 0, end: meta.duration, targetMB, height: q.h < (meta.height || 0) ? q.h : undefined, fps: q.fps < Math.round(meta.fps || 60) ? q.fps : undefined,
    volumes: (meta.tracks || []).map(() => 1), keepTracks: false, encoder: require('./recorder').ffEncoder(), out }, onProgress).catch((e) => { throw cancelled ? new Error('CANCELLED') : e; });
  if (cancelled) { try { fs.unlinkSync(out); } catch {} throw new Error('CANCELLED'); }
  return out;
}

async function upload(file, { title, quality, onProgress, onStage } = {}) {
  cancelled = false;
  const image = /\.png$/i.test(file);
  let pro = false; try { pro = !!(CLOUD && require('./pro').active() && require('./community').signedIn()); } catch {}
  if (pro) { // Pro: the own cloud, in the quality picked (else the usual link)
    let tmp = null;
    try {
      const meta = image ? {} : await library.probe(file);
      const q = image ? null : linkQuality(meta, quality, true);
      if (q) { onStage && onStage('compress'); tmp = await makeQuality(file, meta, q, 0, onProgress); }
      return await cloudUpload(tmp || file, { title: title || path.basename(file, path.extname(file)), onProgress, onStage, src: file });
    } catch (e) { if (/CANCELLED/.test(e.message) || /cloud full/.test(e.message)) throw e; }
    finally { if (tmp) try { fs.unlinkSync(tmp); } catch {} }
  }
  const cfg = await config();
  const meta = await library.probe(file);
  let toSend = file;
  const sizeMB = fs.statSync(file).size / 1048576;
  // links: a clip is shrunk on the graphics card first (a few seconds) so the upload takes seconds, not many minutes
  const limit = cfg.storage === 'r2' && cfg.uploads ? (cfg.maxMB || 95) : Math.max(40, Math.min(90, Math.round((meta.duration || 60) * 0.75)));
  if (!image) { // free: 720p · 30 fps with Qumrh's mark
    onStage && onStage('compress');
    toSend = await makeQuality(file, meta, linkQuality(meta, null, false), Math.floor(limit * 0.9), onProgress);
  } else if (sizeMB > limit) {
    onStage && onStage('compress');
    const recorder = require('./recorder');
    toSend = await library.compress(file, { out: path.join(require('os').tmpdir(), `rewynd-share-${Date.now()}.mp4`), targetMB: Math.floor(limit * 0.9), height: (meta.height || 1080) > 1080 ? 1080 : undefined, encoder: recorder.ffEncoder() }, onProgress).catch((e) => { throw cancelled ? new Error('CANCELLED') : e; });
  }
  else if (!library.isMarked(file)) { // the shared clip carries Qumrh's mark
    onStage && onStage('compress');
    toSend = await library.withMark(file, require('./recorder').ffEncoder(), onProgress).catch((e) => { throw cancelled ? new Error('CANCELLED') : e; });
  }
  if (cancelled) throw new Error('CANCELLED');
  onStage && onStage('upload');
  const name = title || path.basename(file, '.mp4');
  let result;
  if (CLOUD && cfg.uploads && cfg.storage === 'r2') {
    const size = fs.statSync(toSend).size;
    const q = new URLSearchParams({ title: name, dur: String(Math.round(meta.duration || 0)), w: String(meta.width || 0), h: String(meta.height || 0) });
    const r = await request(`${CLOUD}/api/upload?${q}`, { method: 'PUT', headers: { 'content-type': 'video/mp4' }, stream: toSend, size, onProgress });
    const j = r.json();
    if (r.status === 200 && j && j.url) result = j;
    else if (r.status !== 507 && r.status !== 503) throw new Error((j && j.error) || `upload failed (${r.status})`);
  }
  if (!result) { // storage full / not configured -> free external host, still with a pretty Qumrh page when possible
    const ext = await uploadExternal(toSend, onProgress);
    if (CLOUD) {
      const r = await request(`${CLOUD}/api/link`, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ src: ext.src, title: name, expires: ext.expires, w: meta.width, h: meta.height }) });
      const j = r.json();
      result = j && j.url ? j : { url: ext.src, expires: ext.expires };
    } else result = { url: ext.src, expires: ext.expires };
  }
  if (result && result.id && result.deleteToken) { onStage && onStage('finish'); result.poster = await sendPoster(result, toSend); }
  if (toSend !== file) try { fs.unlinkSync(toSend); } catch {}
  library.update(path.basename(file), { share: result });
  return result;
}

/** A frame of the clip as the link's picture (what Discord, X and WhatsApp show), instead of the Qumrh banner. */
async function sendPoster(share, file) {
  if (!CLOUD || !share || !share.id || !share.deleteToken) return false;
  const out = path.join(require('os').tmpdir(), `qumrh-poster-${Date.now()}.jpg`);
  try {
    const meta = await library.probe(file).catch(() => ({}));
    const at = Math.max(0, Math.min(3, (meta.duration || 2) / 3)); // a moment in, not the very first (often black) frame
    await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-ss', at.toFixed(2), '-i', file, '-frames:v', '1', '-vf', 'scale=1280:-2', '-q:v', '5', out], { timeout: 30000 });
    if (!fs.existsSync(out)) return false;
    const buf = fs.readFileSync(out);
    const r = await request(`${CLOUD}/api/clip/${share.id}/thumb`, { method: 'PUT', headers: { 'content-type': 'image/jpeg', 'x-delete-token': share.deleteToken }, body: buf, size: buf.length });
    return r.status === 200;
  } catch { return false; } finally { try { fs.unlinkSync(out); } catch {} }
}

async function unshare(file) {
  const entry = (await library.list()).find((c) => c.file === file);
  if (!entry || !entry.share) return;
  if (entry.share.id && entry.share.deleteToken && CLOUD) {
    await request(`${CLOUD}/api/clip/${entry.share.id}`, { method: 'DELETE', headers: { 'x-delete-token': entry.share.deleteToken } }).catch(() => {});
  }
  library.update(path.basename(file), { share: null });
}

/** Discord: attach the file directly when small, otherwise post the share link (Discord shows the video player). */
async function discord(file, { message, webhook } = {}) {
  const url = webhook || settings.load().discordWebhook;
  if (!/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(url || '')) throw new Error('NO_WEBHOOK');
  // the clip carries Qumrh's mark (a marked copy is made once, then removed)
  if (!/\.png$/i.test(file) && !library.isMarked(file)) {
    const marked = await library.withMark(file, require('./recorder').ffEncoder());
    try { return await discord(marked, { message, webhook }); } finally { try { fs.unlinkSync(marked); } catch {} }
  }
  const size = fs.statSync(file).size;
  const text = (message || '').slice(0, 1800);
  if (size <= 9.5 * 1048576) {
    const boundary = '----smrh' + Date.now().toString(16);
    const payload = JSON.stringify({ content: text, username: 'Qumrh', avatar_url: `${CLOUD}/icon.png?v=6` });
    const head = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="payload_json"\r\nContent-Type: application/json\r\n\r\n${payload}\r\n` +
      `--${boundary}\r\nContent-Disposition: form-data; name="files[0]"; filename="${path.basename(file).replace(/[^\w.\- ]/g, '_')}"\r\nContent-Type: ${/\.png$/i.test(file) ? 'image/png' : 'video/mp4'}\r\n\r\n`);
    const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
    const r = await request(url, { method: 'POST', headers: { 'content-type': `multipart/form-data; boundary=${boundary}` }, stream: [head, file, tail], size: head.length + size + tail.length });
    if (r.status >= 300) throw new Error('discord ' + r.status + ' ' + r.text.slice(0, 200));
    return { mode: 'file' };
  }
  // bigger than Discord's limit: a share link (Discord plays it inline); if no host answers, shrink the clip to fit and attach it
  const entry = (await library.list()).find((c) => c.file === file);
  let link = entry && entry.share && entry.share.url ? entry.share.url : null;
  if (link && entry.share.id && !entry.share.poster) { // a link made before 1.3.7: give it the clip's own picture now
    if (await sendPoster(entry.share, file)) library.update(path.basename(file), { share: { ...entry.share, poster: true } });
  }
  if (!link) { try { link = (await upload(file)).url; } catch (e) { if (/CANCELLED/.test(e.message)) throw e; link = null; } }
  if (!link) {
    const recorder = require('./recorder');
    const small = await library.compress(file, { out: path.join(require('os').tmpdir(), `rewynd-share-${Date.now()}.mp4`), targetMB: 9, encoder: recorder.ffEncoder() });
    try { return await discord(small, { message, webhook: url }); } finally { try { fs.unlinkSync(small); } catch {} }
  }
  const r = await request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: `${text}\n${link}`.trim(), username: 'Qumrh', avatar_url: `${CLOUD}/icon.png?v=6` }) });
  if (r.status >= 300) throw new Error('discord ' + r.status);
  return { mode: 'link', link };
}

/** Check a channel link and read its name (shown as "#channel" in Qumrh). */
async function hookInfo(url) {
  if (!/^https:\/\/(discord|discordapp|canary\.discord|ptb\.discord)\.com\/api\/webhooks\/\d+\/[\w-]+/.test(url || '')) throw new Error('BAD_WEBHOOK');
  const r = await request(url, { method: 'GET' });
  const j = r.json() || {};
  if (r.status >= 300 || !j.id) throw new Error('BAD_WEBHOOK');
  // Discord does not tell a webhook the names of its server and channel; the server's name is public only when its widget is on
  let server = '';
  if (j.guild_id) { try { const w = await request(`https://discord.com/api/guilds/${j.guild_id}/widget.json`, { method: 'GET' }); const wj = w.status === 200 ? w.json() : null; if (wj && wj.name) server = String(wj.name).slice(0, 60); } catch {} }
  return { name: j.name || 'Discord', channel: j.channel_id || '', guild: j.guild_id || '', server, avatar: j.avatar ? `https://cdn.discordapp.com/avatars/${j.id}/${j.avatar}.png?size=64` : '' };
}

/** No webhook? Copy the clip and open Discord so the user just presses Ctrl+V in any chat. */
async function openDiscord(file) {
  await copyFile(file);
  shell.openExternal('discord://-/channels/@me').catch(() => shell.openExternal('https://discord.com/channels/@me'));
}

function social(network, link, text = '') {
  const t = encodeURIComponent(text), l = encodeURIComponent(link || '');
  const urls = {
    x: `https://twitter.com/intent/tweet?text=${t}&url=${l}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${l}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent((text ? text + ' ' : '') + link)}`,
    telegram: `https://t.me/share/url?url=${l}&text=${t}`,
    reddit: `https://www.reddit.com/submit?url=${l}&title=${t}`,
    // these networks only accept uploads on their own page: open it, the file is already copied to the clipboard
    tiktok: 'https://www.tiktok.com/tiktokstudio/upload',
    youtube: 'https://www.youtube.com/upload',
    instagram: 'https://www.instagram.com/'
  };
  if (urls[network]) shell.openExternal(urls[network]);
}

/** Copy the file itself so it can be pasted into Discord, WhatsApp Desktop, Explorer... */
function copyFile(file) {
  return bin.run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Set-Clipboard -Path '${file.replace(/'/g, "''")}'`], { timeout: 8000 });
}

module.exports = { idle, begin, isCancelled, hookInfo, cancel, openDiscord, upload, cloudUpload, unshare, discord, social, copyFile, config, cloud, request };
