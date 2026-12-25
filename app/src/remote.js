// 1.4.10 The phone app's "My PC": once the player connects their PC from the phone, this sends the account the LIST of the clips
// (name, game, date, length, size) with a small picture of each, and sends a clip itself only when the phone opens it (a light 720p
// copy; the server deletes it a day later). Nothing runs while no phone is connected: the answer comes with the check the app
// already makes every 30 seconds.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { app, nativeImage } = require('electron');
const settings = require('./settings');
const library = require('./library');
const share = require('./share');

let ctl = null, hot = false; // 1.4.11 the phone as a remote: what it may ask for, and whether its remote page is open right now
let community = null, pro = null, log = () => {}, onState = () => {};
let st = { on: false, live: false, sent: 0 }, dirty = true, syncing = false, working = false, fast = null, wantAt = 0, dead = false;

const file = () => path.join(app.getPath('userData'), 'phone-app.json');
let mem = null;
const load = () => { if (!mem) { try { mem = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { mem = {}; } mem.thumbs = mem.thumbs || {}; } return mem; };
const save = () => { try { fs.writeFileSync(file(), JSON.stringify(mem)); } catch {} };
function id() { const m = load(); if (!/^[a-f0-9]{20}$/.test(m.id || '')) { m.id = crypto.randomBytes(10).toString('hex'); save(); } return m.id; }
const keyOf = (name) => crypto.createHash('sha1').update(name).digest('hex').slice(0, 16);
const enabled = () => settings.load().phoneApp !== false;
const who = () => crypto.createHash('sha1').update(community.token() || '').digest('hex').slice(0, 12);

function init(o) { community = o.community; pro = o.pro; log = o.log || log; onState = o.onState || onState; ctl = o.ctl || null; }
/** Added to the regular check, so the server knows which PC is asking. */
const mayCtl = () => !!ctl && settings.load().phoneCtl !== false;
const query = () => { if (!enabled()) return ''; let s = ''; if (hot && mayCtl()) try { s = '&st=' + encodeURIComponent(JSON.stringify(ctl.state())); } catch {} return `?pc=${id()}${s}`; };
/** Something in the library changed: the list goes up again, a little later (several changes at once = one list). */
function changed(now) { dirty = true; const w = now ? 1500 : 15e3; wantAt = Date.now() + w; if (st.on) later(w + 100); } // now = a clip was just saved: the phone is told at once
let laterT = null; const later = (ms) => { clearTimeout(laterT); laterT = setTimeout(() => sync().catch(() => {}), ms); };

/** The server's answer to the check. */
function heard(pc) {
  const wasHot = hot; hot = !!(pc && pc.on && pc.hot && enabled());
  if (hot && pc.cmds && pc.cmds.length) for (const c of pc.cmds) order(c);
  if (hot && !wasHot) setTimeout(() => pro.ping().catch(() => {}), 50); // the page was just opened: say at once how things are
  if (!pc || !enabled()) { if (st.on) { st = { ...st, on: false, live: false }; onState(st); } return pace(); }
  const m = load(), was = st.on;
  st = { ...st, on: !!pc.on, live: !!pc.on && !!pc.live };
  if (pc.on) {
    // connected again, or another account: everything is sent anew
    if (m.since !== pc.since || m.who !== who()) { m.since = pc.since; m.who = who(); m.thumbs = {}; m.hash = ''; save(); dirty = true; }
    if (!pc.rev && m.hash) { m.hash = ''; dirty = true; }
    if (dirty && Date.now() >= wantAt) sync().catch(() => {});
    if (pc.asks && pc.asks.length) work(pc.asks).catch(() => {});
  }
  if (was !== st.on) onState(st);
  pace();
}
// while the phone is looking at the library the check runs every 4 seconds, so a clip opens quickly; while its remote is open, every
// second and a half; connected but not looking, every 15; else only the usual one
let every = 0, asking = false;
function pace() {
  const want = hot ? 1500 : st.live ? 4000 : st.on ? 15e3 : 0;
  if (want === every) return; every = want; clearInterval(fast); fast = null;
  if (want) fast = setInterval(() => { if (asking) return; asking = true; pro.ping().catch(() => {}).finally(() => { asking = false; }); }, want);
}
/** One order from the phone. It is refused, not queued, when the player switched the remote off here. */
async function order(c) {
  const say = (b) => community.api('POST', `/api/s/pc/cmd/${c.id}`, b).catch(() => {});
  if (!mayCtl()) return say({ ok: false, err: 'off' });
  try { const r = await ctl.run(c.act, Number(c.sec) || 0, Math.max(0, Math.min(30e3, Number(c.ago) || 0)), { clips: Array.isArray(c.clips) ? c.clips.filter((k) => /^[a-f0-9]{16}$/.test(k)).slice(0, 100) : [], name: String(c.name || '') }); await say(r === false ? { ok: false, err: 'none' } : { ok: true }); }
  catch (e) { log('phone remote: ' + (e && e.message)); await say({ ok: false, err: ['gone', 'busy', 'exists', 'name'].includes(e && e.message) ? e.message : 'error' }); }
  pro.ping().catch(() => {});
}

const AUTO = /^(.*?) ?\d{4}-\d\d-\d\d[ _]\d\d-\d\d-\d\d( \(\d+m?\d*s?\))?( \(\d+\))?$/;
async function put(p, type, buf) {
  const r = await share.request(share.cloud() + p, { method: 'PUT', headers: { authorization: 'Bearer ' + community.token(), 'content-type': type, 'content-length': buf.length }, body: buf });
  if (r.status >= 400) { const e = new Error((r.json() || {}).error || 'HTTP ' + r.status); e.status = r.status; throw e; }
  return r.json() || {};
}
async function sync() {
  if (syncing || dead || !st.on || !enabled() || !community.signedIn()) return; syncing = true;
  try {
    dirty = false;
    const m = load(), me = who();
    const all = (await library.list()).filter((c) => c.type !== 'image').slice(0, 3000);
    const rows = () => all.map((c) => {
      const base = path.basename(c.name, path.extname(c.name)), k = keyOf(c.name);
      const o = { k, t: AUTO.test(base) ? '' : base, g: /\.(mp4|png)$/i.test(c.game || '') ? '' : c.game || '', c: Math.round(c.created), d: Math.round(c.duration || 0), s: c.size };
      if (c.favorite) o.f = 1; if (m.thumbs[k]) o.p = 1;
      if (c.share && c.share.cloud && c.share.id) o.cl = c.share.id;
      return o;
    });
    const send = async () => {
      const list = rows(), body = Buffer.from(JSON.stringify({ name: os.hostname(), v: app.getVersion(), clips: list })), hash = crypto.createHash('sha1').update(body).digest('hex');
      if (hash === m.hash) return;
      const have = new Set(list.map((x) => x.k)), gone = Object.keys(m.thumbs).filter((k) => !have.has(k));
      const full = gone.length ? Buffer.from(JSON.stringify({ name: os.hostname(), v: app.getVersion(), clips: list, gone: gone.slice(0, 500) })) : body;
      await put(`/api/s/pc/${id()}/list`, 'application/json', full);
      gone.slice(0, 500).forEach((k) => delete m.thumbs[k]);
      m.hash = hash; save(); st.sent = list.length; onState(st);
    };
    await send(); // names first: the phone shows the list at once, the pictures follow
    let n = 0;
    for (const c of all.slice(0, 1500)) {
      if (dead || !st.on || !enabled() || who() !== me) return;
      const k = keyOf(c.name); if (m.thumbs[k] || !c.thumb) continue;
      const im = nativeImage.createFromPath(c.thumb); if (im.isEmpty()) continue;
      const j = (im.getSize().width > 384 ? im.resize({ width: 384, quality: 'good' }) : im).toJPEG(72);
      if (j.length > 68000) continue;
      await put(`/api/s/pc/${id()}/thumb/${k}`, 'image/jpeg', j); m.thumbs[k] = 1;
      if (++n % 24 === 0) await send();
      await new Promise((r) => setTimeout(r, 60)); // one by one, quietly
    }
    if (n) await send();
  } catch (e) { if (e.status === 409) st.on = false; else { dirty = true; wantAt = Date.now() + 60e3; } log('phone app: ' + e.message); }
  finally { syncing = false; }
}

// ---------------- a clip the phone opened ----------------
async function work(asks) {
  if (working) return; working = true;
  try { for (const a of asks) await one(a); } finally { working = false; }
}
async function one(a) {
  const say = (b) => community.api('POST', `/api/s/pc/ask/${a.id}`, b).catch(() => {});
  let tmp = '';
  try {
    const c = (await library.list()).find((x) => keyOf(x.name) === a.clip);
    if (!c || !library.isOwnFile(c.file)) return void await say({ state: 'fail', err: 'gone' });
    await say({ state: 'work', pct: 1 });
    for (let i = 0; i < 120 && !share.idle(); i++) await new Promise((r) => setTimeout(r, 5000)); // something the player is sending goes first
    let last = Date.now(); const pct = (p) => { if (Date.now() - last > 1500) { last = Date.now(); say({ state: 'work', pct: p }); } };
    share.begin();
    if (a.kind === 'cloud') { // Pro: the clip itself, in full quality, into the player's own cloud
      const r = await share.cloudUpload(c.file, { title: path.basename(c.name, path.extname(c.name)), onProgress: (p) => pct(Math.round(p * 97)) });
      changed(); return void await say({ state: 'done', cloud: r.id });
    }
    const info = await library.probe(c.file), dur = info.duration || c.duration || 0;
    if (dur > 20 * 60) return void await say({ state: 'fail', err: 'long' });
    let out = c.file;
    // a small file goes as it is; otherwise a light copy: 720p, and never over the 95 MB one request may carry
    if (c.size > 24 * 1048576 || (settings.load().videoFormat || 'h264') !== 'h264') {
      tmp = out = path.join(os.tmpdir(), `qumrh-phone-${a.id.slice(0, 10)}.mp4`);
      const targetMB = Math.max(4, Math.min(dur > 61 ? 88 : 30, Math.round(dur * 0.5)));
      await library.exportClip(c.file, { start: 0, end: dur, targetMB, height: Math.min(dur > 400 ? 540 : 720, info.height || 720), fps: Math.min(30, Math.round(info.fps || 30)), volumes: (info.tracks || []).map(() => 1), out }, (p) => pct(Math.round(p * 60)));
    }
    const size = fs.statSync(out).size; if (size > 95 * 1048576) return void await say({ state: 'fail', err: 'long' });
    const r = await share.request(`${share.cloud()}/api/s/pc/ask/${a.id}/file`, { method: 'PUT', headers: { authorization: 'Bearer ' + community.token(), 'content-type': 'video/mp4' }, stream: out, size, onProgress: (p) => pct(60 + Math.round(p * 39)) });
    if (r.status >= 400) throw new Error((r.json() || {}).error || 'HTTP ' + r.status);
  } catch (e) { log('phone app clip: ' + e.message); await say({ state: 'fail', err: 'error' }); }
  finally { if (tmp) try { fs.unlinkSync(tmp); } catch {} }
}
/** The list goes up right now (the phone changed something and is waiting to see it). */
async function now() { for (let i = 0; i < 20 && syncing; i++) await new Promise((r) => setTimeout(r, 250)); dirty = true; wantAt = 0; await sync(); }
/** Switched on again: everything is sent anew. */
function fresh() { const m = load(); m.hash = ''; m.thumbs = {}; save(); dirty = true; wantAt = 0; }
function stop() { dead = true; clearInterval(fast); clearTimeout(laterT); }
module.exports = { init, now, fresh, pcId: id, query, heard, changed, stop, state: () => ({ ...st, enabled: enabled() }), keyOf, AUTO };
