// Qumrh community (main process side): sign in with Google / Discord in the browser, then talk to the cloud API with the saved key.
// Clips are made small before posting (720p, up to 60 s) so the free storage lasts.
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { shell } = require('electron');
const settings = require('./settings');
const share = require('./share');
const library = require('./library');

const cloud = () => share.cloud();
const token = () => settings.load().socialToken || '';

async function api(method, p, body) {
  const sent = token(), headers = { authorization: 'Bearer ' + sent };
  let payload = null;
  if (body !== undefined && body !== null) { payload = Buffer.from(JSON.stringify(body)); headers['content-type'] = 'application/json'; headers['content-length'] = payload.length; }
  const r = await share.request(cloud() + p, { method, headers, body: payload });
  const j = r.json() || {};
  // the account is forgotten only when the server really no longer knows THIS sign-in: a request sent before signing in
  // (no key, or an old one) that comes back after the new sign-in never wipes it, and one refusal is checked again first
  // (a moment of trouble on the server used to sign people out right after they signed in)
  if (r.status === 401 && sent && token() === sent) { if (j.error === 'banned') out(sent, p, { banned: true, reason: String(j.reason || '').slice(0, 200) }); else recheck(sent, p); }
  if (r.status >= 400) { const e = new Error(j.error || 'HTTP ' + r.status); e.status = r.status; throw e; }
  if (method === 'GET' && sent) keep(sent, p, j);
  return j;
}

// What the app showed last time (your account, the games row, the first page of clips) is kept on disk for this
// sign-in, so a window that opens — even right after Windows starts, before the internet is ready — shows it at once
// and then brings it up to date. Only for the same sign-in; removed when you sign out.
const KEEP_PATHS = /^\/api\/s\/(me|games|games\/all|suggest|feed\?tab=(all|following|top)(&game=[^&]*)?)$/;
let kept = null, keptFor = '', keepT = null;
const keepFile = () => path.join(require('electron').app.getPath('userData'), 'account-cache.json');
const tokId = (t) => crypto.createHash('sha256').update(t).digest('hex').slice(0, 16);
function keptLoad(t) {
  const id = tokId(t);
  if (kept && keptFor === id) return kept;
  kept = {}; keptFor = id;
  try { const f = JSON.parse(fs.readFileSync(keepFile(), 'utf8')); if (f && f.id === id && f.data) kept = f.data; } catch {}
  return kept;
}
function keep(t, p, j) {
  if (!KEEP_PATHS.test(p)) return;
  keptLoad(t)[p] = j;
  clearTimeout(keepT); keepT = setTimeout(() => { try { fs.writeFileSync(keepFile(), JSON.stringify({ id: keptFor, data: kept })); } catch {} }, 1500);
}
function keptGet(p) { const t = token(); if (!t || !KEEP_PATHS.test(p)) return null; return keptLoad(t)[p] || null; }
function keptDrop() { kept = null; keptFor = ''; try { fs.unlinkSync(keepFile()); } catch {} }

/** A picture up to a ticket (the bytes come from the window; the server accepts pictures only). */
async function putBytes(p, type, bytes) {
  const buf = Buffer.from(bytes); if (!buf.length || buf.length > 5 * 1024 * 1024) throw new Error('too big');
  const r = await share.request(cloud() + p, { method: 'PUT', headers: { authorization: 'Bearer ' + token(), 'content-type': type, 'content-length': buf.length }, body: buf });
  const j = r.json() || {};
  if (r.status >= 400) throw new Error(j.error || 'HTTP ' + r.status);
  return j;
}
/** Plain text both ways (the app's logs up to a ticket; the team reads them back). */
async function apiText(method, p, text) {
  const headers = { authorization: 'Bearer ' + token() }; let payload = null;
  if (text !== undefined && text !== null) { payload = Buffer.from(String(text), 'utf8'); headers['content-type'] = 'text/plain; charset=utf-8'; headers['content-length'] = payload.length; }
  const r = await share.request(cloud() + p, { method, headers, body: payload });
  if (r.status >= 400) { const j = r.json() || {}; throw new Error(j.error || 'HTTP ' + r.status); }
  return r.text;
}

// 1.5.0: the server ended this sign-in (a ban, or signed out everywhere): the app hears it at once, stops recording and shows the way in
let onOut = () => {};
function out(sent, from, why) {
  if (token() !== sent) return;
  settings.save({ socialToken: '' }); keptDrop(); accountLog(`signed out: ${why.banned ? 'the account was banned' : 'the server no longer knows this sign-in'} (first refused at ${from})`);
  try { onOut(why); } catch {}
}
let rechecking = null;
function accountLog(line) { try { const { app } = require('electron'); fs.appendFileSync(path.join(app.getPath('userData'), 'engine.log'), `${new Date().toISOString()} account: ${line}\n`); } catch {} }
function recheck(sent, from) {
  if (rechecking === sent) return; rechecking = sent;
  (async () => {
    for (const wait of [1500, 4000]) {
      await new Promise((res) => setTimeout(res, wait));
      if (token() !== sent) { rechecking = null; return; }
      const r = await share.request(cloud() + '/api/s/me', { method: 'GET', headers: { authorization: 'Bearer ' + sent } }).catch(() => null);
      if (!r || r.status !== 401) { rechecking = null; accountLog(`refused once at ${from}, still signed in`); return; }
    }
    out(sent, from, {});
    rechecking = null;
  })();
}

let signing = null;
async function signIn(provider) {
  if (signing) signing.cancelled = true;
  const job = signing = { cancelled: false };
  const state = crypto.randomBytes(24).toString('hex').slice(0, 40);
  await shell.openExternal(`${cloud()}/auth/${provider}/start?s=${state}`);
  const end = Date.now() + 5 * 60e3;
  while (Date.now() < end && !job.cancelled) {
    await new Promise((r) => setTimeout(r, 1800));
    const r = await share.request(`${cloud()}/auth/poll?s=${state}`).catch(() => null);
    if (!r) continue;
    const j = r.json() || {};
    if (j.token) { settings.save({ socialToken: j.token }); return j.me; }
    if (r.status === 404 && Date.now() > end - 4 * 60e3) throw new Error('EXPIRED');
  }
  throw new Error(job.cancelled ? 'CANCELLED' : 'TIMEOUT');
}
// an account with a username and a password (no Google or Discord needed)
async function local(kind, body) {
  const path = { register: 'register', login: 'login', verify: 'verify', resend: 'verify/resend', forgot: 'forgot', reset: 'reset' }[kind] || 'login';
  const j = await api('POST', '/api/s/' + path, body);
  if (kind === 'resend' || kind === 'forgot') return j;
  if (j.verify) return { verify: true, handle: j.handle, email: j.email, mailError: !!j.mailError }; // the e-mail must be confirmed first
  if (!j.token) throw new Error('no token');
  settings.save({ socialToken: j.token }); return { ...j.me, recovery: j.recovery || '' }; // the code that gets the account back if the password is lost (shown once)
}
function cancelSignIn() { if (signing) signing.cancelled = true; }
async function signOut() { try { await api('POST', '/api/s/signout'); } catch {} settings.save({ socialToken: '' }); keptDrop(); return true; }

// 1.3.11 the quality a post goes out in. Free: 720p at 30 fps (small, the shared space lasts). Pro: up to 4K and 60 fps —
// never more than the clip itself has — at a bitrate that keeps the picture sharp without wasting space.
const POST_MBPS = { 720: [3.4, 5], 1080: [6, 9], 1440: [10, 14], 2160: [16, 24] }; // [30 fps, 60 fps]
function postQuality(info, want) {
  const pro = require('./pro').active();
  const srcH = Number(info.height) || 1080, srcF = Math.round(Number(info.fps) || 60);
  if (!pro) return { h: Math.min(720, srcH), fps: Math.min(30, srcF), hq: false };
  const steps = [720, 1080, 1440, 2160], wantH = steps.includes(Number(want && want.h)) ? Number(want.h) : 1080;
  const h = steps.filter((x) => x <= Math.max(720, srcH)).filter((x) => x <= wantH).pop() || 720;
  const fps = Number(want && want.fps) >= 60 && srcF >= 50 ? 60 : Math.min(30, srcF);
  return { h, fps, hq: h > 720 || fps > 30 };
}

/** Post a clip: made smaller (free 720p30, Pro up to 4K60), sent, then its picture. */
async function publish(file, { title, game, vis, max, start = 0, end, cover, at, quality, reply }, onProgress, onStage) {
  share.begin();
  const info = await library.probe(file);
  const q = postQuality(info, quality);
  const from = Math.max(0, start || 0), to = Math.min(info.duration || 0, end || info.duration || 0);
  const cap = max === 180 ? 180 : 60; // longer only when the owner allowed it (the server checks too)
  if (to - from > cap + 0.5) throw new Error('TOO_LONG');
  const tmp = path.join(os.tmpdir(), `rewynd-post-${Date.now()}.mp4`);
  onStage && onStage('compress');
  const dur = to - from, mbps = POST_MBPS[q.h][q.fps > 30 ? 1 : 0];
  const targetMB = q.hq ? Math.max(4, Math.round((mbps * dur) / 8 + 1)) : Math.min(dur > 61 ? 38 : 24, Math.max(4, Math.round(dur * 0.42))); // free: ~3.4 Mbps, sharp 720p, small file
  await library.exportClip(file, { start: from, end: to, targetMB, height: q.h, fps: q.fps, volumes: (info.tracks || []).map(() => 1), out: tmp }, (p) => onProgress && onProgress(p * 0.4)).catch((e) => { throw share.isCancelled() ? new Error('CANCELLED') : e; });
  if (share.isCancelled()) { try { fs.unlinkSync(tmp); } catch {} throw new Error('CANCELLED'); }
  const size = fs.statSync(tmp).size;
  if (/^(desktop|screenshots|imported)$/i.test(String(game || '').trim())) game = ''; // not a game: the server also checks every name
  const outInfo = await library.probe(tmp).catch(() => ({}));
  const qs = new URLSearchParams({ title: title || path.basename(file, '.mp4'), game: game || '', vis: ['public', 'unlisted', 'followers', 'private'].includes(vis) ? vis : 'public', dur: String(Math.round(dur)), w: String(outInfo.width || 1280), h: String(outInfo.height || q.h) });
  if (Number(at) > Date.now()) qs.set('at', String(Math.round(Number(at)))); // scheduled: it shows up by itself at that time
  if (/^[A-Za-z0-9]{4,20}$/.test(String(reply || ''))) qs.set('reply', String(reply)); // 1.4.4: an answer to another clip
  onStage && onStage('upload');
  try {
    let r;
    if (q.hq) { // Pro, full quality: sent in pieces to the own cloud first (big files), then made the post
      const up = await share.cloudUpload(tmp, { title: qs.get('title'), bare: true, onProgress: (p) => onProgress && onProgress(0.4 + p * 0.56) });
      qs.set('cloud', up.id);
      r = await share.request(`${cloud()}/api/s/posts?${qs}`, { method: 'POST', headers: { authorization: 'Bearer ' + token() } });
    } else r = await share.request(`${cloud()}/api/s/posts?${qs}`, { method: 'POST', headers: { authorization: 'Bearer ' + token(), 'content-type': 'video/mp4' }, stream: [tmp], size, onProgress: (p) => onProgress && onProgress(0.4 + p * 0.58) });
    const j = r.json() || {};
    if (r.status >= 400 || !j.id) throw new Error(j.error || 'HTTP ' + r.status);
    // the picture shown before the video plays
    const pic = path.join(os.tmpdir(), `rewynd-post-${j.id}.jpg`);
    const bin = require('./bin');
    const at = Number(cover) >= 0 && Number(cover) < dur ? Number(cover) : Math.min(1, dur / 3); // the frame the person picked as the cover
    await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-ss', at.toFixed(2), '-i', tmp, '-frames:v', '1', '-vf', 'scale=640:-2', '-q:v', '4', pic], { timeout: 20000 });
    if (fs.existsSync(pic)) {
      const buf = fs.readFileSync(pic);
      await share.request(`${cloud()}/api/s/posts/${j.id}/thumb`, { method: 'PUT', headers: { authorization: 'Bearer ' + token(), 'content-type': 'image/jpeg', 'content-length': buf.length }, body: buf }).catch(() => {});
      try { fs.unlinkSync(pic); } catch {}
    }
    // the game's own icon (once per game for everyone): shown on the game's circle on the home page
    try {
      const g = require('./games').byName(game);
      if (g && g.icon && fs.existsSync(g.icon)) {
        const ib = fs.readFileSync(g.icon);
        await share.request(`${cloud()}/api/s/games/icon?name=${encodeURIComponent(game)}`, { method: 'PUT', headers: { authorization: 'Bearer ' + token(), 'content-type': 'image/png', 'content-length': ib.length }, body: ib }).catch(() => {});
      }
    } catch {}
    onProgress && onProgress(1);
    return j;
  } finally { try { fs.unlinkSync(tmp); } catch {} }
}

/** A new cover for a clip already posted: one frame of the posted video (at the time the person paused on). */
async function cover(id, at) {
  if (!/^[A-Za-z0-9]{4,20}$/.test(String(id))) throw new Error('POST');
  const bin = require('./bin');
  const v = await api('GET', `/api/s/posts/${id}`); const src = v && v.post && v.post.video;
  if (!src || !/^https:\/\//.test(src)) throw new Error('POST');
  const out = path.join(os.tmpdir(), `qumrh-cover-${Date.now()}.jpg`);
  const r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-ss', Math.max(0, Number(at) || 0).toFixed(2), '-i', src, '-frames:v', '1', '-vf', 'scale=640:-2', '-q:v', '4', out], { timeout: 30000 });
  if (!r.ok || !fs.existsSync(out)) throw new Error('IMAGE');
  const buf = fs.readFileSync(out); try { fs.unlinkSync(out); } catch {}
  const res = await share.request(`${cloud()}/api/s/posts/${id}/thumb`, { method: 'PUT', headers: { authorization: 'Bearer ' + token(), 'content-type': 'image/jpeg', 'content-length': buf.length }, body: buf });
  const j = res.json() || {}; if (res.status >= 400) throw new Error(j.error || 'HTTP ' + res.status);
  return j;
}

/** Profile picture or banner from a file the person picked (made smaller first). */
async function image(kind, file) {
  const bin = require('./bin');
  const av = kind === 'avatar';
  // a GIF stays animated (cropped, up to 8 s, smaller frames until it fits); anything else becomes a sharp JPEG
  if (/\.gif$/i.test(file)) {
    const tries = av ? [[256, 15], [200, 12], [160, 10]] : [[960, 12], [800, 10], [640, 8]];
    for (const [w, fps] of tries) {
      const h = av ? w : Math.round(w / 3), out = path.join(os.tmpdir(), `rewynd-${kind}-${Date.now()}.gif`);
      const vf = `fps=${fps},scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h},split[a][b];[a]palettegen=max_colors=${av ? 128 : 160}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`;
      const r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-t', '8', '-i', file, '-filter_complex', vf, '-loop', '0', out], { timeout: 60000 });
      if (!r.ok || !fs.existsSync(out)) continue;
      const buf = fs.readFileSync(out); try { fs.unlinkSync(out); } catch {}
      if (buf.length > 7.5 * 1024 * 1024) continue;
      const res = await share.request(`${cloud()}/api/s/me/${kind}`, { method: 'PUT', headers: { authorization: 'Bearer ' + token(), 'content-type': 'image/gif', 'content-length': buf.length }, body: buf });
      const j = res.json() || {}; if (res.status >= 400) throw new Error(j.error || 'HTTP ' + res.status);
      return j.me;
    }
    throw new Error('IMAGE');
  }
  const out = path.join(os.tmpdir(), `rewynd-${kind}-${Date.now()}.jpg`);
  const vf = av ? "scale=400:400:force_original_aspect_ratio=increase,crop=400:400" : "scale=1800:600:force_original_aspect_ratio=increase,crop=1800:600";
  const r = await bin.run(bin.ffmpeg(), ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-frames:v', '1', '-vf', vf, '-q:v', '3', out], { timeout: 20000 });
  if (!r.ok || !fs.existsSync(out)) throw new Error('IMAGE');
  const buf = fs.readFileSync(out); try { fs.unlinkSync(out); } catch {}
  const res = await share.request(`${cloud()}/api/s/me/${kind}`, { method: 'PUT', headers: { authorization: 'Bearer ' + token(), 'content-type': 'image/jpeg', 'content-length': buf.length }, body: buf });
  const j = res.json() || {}; if (res.status >= 400) throw new Error(j.error || 'HTTP ' + res.status);
  return j.me;
}

/** Profile picture or cover from a GIF picked in the GIF search (downloaded first, then made smaller like any GIF). */
const GIF_HOST = /(^|\.)(klipy\.com|klipy\.co|giphy\.com)$/i;
function fetchGif(u, left = 3) {
  const https = require('https');
  return new Promise((resolve, reject) => {
    let url; try { url = new URL(u); } catch { return reject(new Error('IMAGE')); }
    if (url.protocol !== 'https:' || !GIF_HOST.test(url.hostname)) return reject(new Error('IMAGE'));
    const req = https.get(url, { timeout: 20000, headers: { 'user-agent': 'Qumrh' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && left > 0) { res.resume(); return fetchGif(new URL(res.headers.location, url).href, left - 1).then(resolve, reject); }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('IMAGE')); }
      const parts = []; let n = 0;
      res.on('data', (c) => { n += c.length; if (n > 20 * 1024 * 1024) { req.destroy(); reject(new Error('too big')); } else parts.push(c); });
      res.on('end', () => resolve(Buffer.concat(parts)));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('IMAGE'))); req.on('error', reject);
  });
}
async function imageUrl(kind, u) {
  if (kind !== 'avatar' && kind !== 'banner') throw new Error('IMAGE');
  const buf = await fetchGif(u);
  if (buf.slice(0, 4).toString('latin1') !== 'GIF8') throw new Error('IMAGE');
  const tmp = path.join(os.tmpdir(), `rewynd-pick-${Date.now()}.gif`);
  fs.writeFileSync(tmp, buf);
  try { return await image(kind, tmp); } finally { try { fs.unlinkSync(tmp); } catch {} }
}

/** Link Google or Discord to the account that is signed in (sign in with either one afterwards). */
async function link(provider) {
  const r = await api('POST', '/api/s/link', { provider });
  if (signing) signing.cancelled = true;
  const job = signing = { cancelled: false };
  await shell.openExternal(r.url);
  const end = Date.now() + 5 * 60e3;
  while (Date.now() < end && !job.cancelled) {
    await new Promise((res) => setTimeout(res, 1800));
    const p = await share.request(`${cloud()}/auth/poll?s=${r.state}`).catch(() => null);
    if (!p) continue;
    const j = p.json() || {};
    if (j.linked) return (await api('GET', '/api/s/me')).me;
    if (p.status === 404 && Date.now() > end - 4 * 60e3) throw new Error('EXPIRED');
  }
  throw new Error(job.cancelled ? 'CANCELLED' : 'TIMEOUT');
}

module.exports = { watchOut: (f) => { onOut = f; }, fetchGif, postQuality, cover, apiText, api, putBytes, keptGet, signIn, local, cancelSignIn, signOut, publish, image, imageUrl, link, signedIn: () => !!token(), token };
