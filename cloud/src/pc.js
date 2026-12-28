// 1.4.10 The player's PC library in the phone app.
// The phone app asks the account to connect ("link"). From then on each PC signed in to the same account sends the LIST of its
// clips (name, game, date, length, size) and a small picture of each. A video itself leaves the PC only when the phone opens it:
// the phone leaves an "ask", the PC makes a light copy (720p), sends it, and it is deleted from here a day later.
// 1.5.0: to WATCH a clip the PC sends it in pieces of two seconds while it is still making the rest, so it starts within moments (kind 'play').
import { push } from './phone.js';
import { tell, who, pcState } from './hub.js';
const J = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' } });
const now = () => Date.now();
const rnd = (n) => { const a = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(n))].map((x) => a[x % a.length]).join(''); };
const txt = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u200b\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, max = 1e15) => { const x = Math.round(Number(v) || 0); return x > 0 && x <= max ? x : 0; };

/** 1.4.12 is at least 1.4.9, and so on. */
const newer = (a, b) => { const x = String(a || '').split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 4; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; } return true; };
const LIVE = 100e3;                 // the phone looked at the library this recently: the PC checks for asks every few seconds
const KEEP = 24 * 3600e3;           // a sent video stays this long
const MAX_CLIPS = 3000, MAX_THUMB = 70 * 1024, MAX_VIDEO = 95 * 1048576;
const USER_SPACE = 600 * 1048576, ALL_SPACE = 1.5 * 1073741824;   // sent videos: per account, and all together

export async function pcSchema(env) {
  for (const q of [
    'CREATE TABLE IF NOT EXISTS pc_link (uid TEXT PRIMARY KEY, since INTEGER, live INTEGER DEFAULT 0, k TEXT)',
    'CREATE TABLE IF NOT EXISTS pcs (uid TEXT, id TEXT, name TEXT, seen INTEGER, rev INTEGER, n INTEGER DEFAULT 0, list TEXT, PRIMARY KEY (uid, id))',
    "CREATE TABLE IF NOT EXISTS pc_asks (id TEXT PRIMARY KEY, uid TEXT, pc TEXT, clip TEXT, kind TEXT, state TEXT DEFAULT 'wait', pct INTEGER DEFAULT 0, err TEXT DEFAULT '', cloud TEXT DEFAULT '', size INTEGER DEFAULT 0, created INTEGER, at INTEGER)",
    // the phone as a remote: what it asked the PC to do, and what the PC last said about itself
    "CREATE TABLE IF NOT EXISTS pc_cmds (id TEXT PRIMARY KEY, uid TEXT, pc TEXT, act TEXT, sec INTEGER DEFAULT 0, state TEXT DEFAULT 'wait', err TEXT DEFAULT '', created INTEGER)",
    'CREATE INDEX IF NOT EXISTS pc_cmds_u ON pc_cmds (uid, pc, created)', 'ALTER TABLE pcs ADD COLUMN st TEXT', "ALTER TABLE pc_cmds ADD COLUMN clips TEXT DEFAULT ''", "ALTER TABLE pc_cmds ADD COLUMN name TEXT DEFAULT ''", "ALTER TABLE pcs ADD COLUMN v TEXT DEFAULT ''", 'ALTER TABLE pcs ADD COLUMN st_at INTEGER DEFAULT 0', 'ALTER TABLE pc_link ADD COLUMN hot INTEGER DEFAULT 0',
    "ALTER TABLE pcs ADD COLUMN ses TEXT DEFAULT ''", // 1.5.1 its play sessions: game, from, to, seconds really played
    'ALTER TABLE pc_asks ADD COLUMN dur REAL DEFAULT 0', 'ALTER TABLE pc_asks ADD COLUMN seg REAL DEFAULT 0',
    'CREATE INDEX IF NOT EXISTS pc_asks_u ON pc_asks (uid, pc, state)', 'CREATE INDEX IF NOT EXISTS pc_asks_t ON pc_asks (at)',
  ]) await env.DB.prepare(q).run().catch(() => {});
}

const vkey = (uid, id) => `pc/${uid}/v/${id}.mp4`;
const skey = (uid, id, n) => `pc/${uid}/h/${id}/${n}.ts`;
const pieces = (a) => (a.dur && a.seg ? Math.max(1, Math.ceil(a.dur / a.seg - 0.05)) : 0);
async function dropAsk(env, a) {
  if (a.kind === 'play' && env.CLIPS) { const k = Array.from({ length: pieces(a) }, (_, i) => skey(a.uid, a.id, i)); for (let i = 0; i < k.length; i += 500) await env.CLIPS.delete(k.slice(i, i + 500)).catch(() => {}); }
  else if (a.size && env.CLIPS) await env.CLIPS.delete(vkey(a.uid, a.id)).catch(() => {}); await env.DB.prepare('DELETE FROM pc_asks WHERE id = ?').bind(a.id).run(); }
async function dropPc(env, uid, id) {
  const p = await env.DB.prepare('SELECT list FROM pcs WHERE uid = ? AND id = ?').bind(uid, id).first();
  let l = []; try { l = JSON.parse(p.list); } catch {}
  const keys = l.filter((c) => c.p).map((c) => `pc/${uid}/t/${id}/${c.k}.jpg`);
  if (env.CLIPS) for (let i = 0; i < keys.length; i += 500) await env.CLIPS.delete(keys.slice(i, i + 500)).catch(() => {});
  await env.DB.prepare('DELETE FROM pcs WHERE uid = ? AND id = ?').bind(uid, id).run();
}
/** Everything the phone link ever put here for an account (unlinking, or deleting the account). */
export async function pcWipe(env, uid) {
  const { results: a } = await env.DB.prepare('SELECT * FROM pc_asks WHERE uid = ?').bind(uid).all();
  for (const x of a || []) await dropAsk(env, x);
  const { results: p } = await env.DB.prepare('SELECT id FROM pcs WHERE uid = ?').bind(uid).all();
  for (const x of p || []) await dropPc(env, uid, x.id);
  await env.DB.prepare('DELETE FROM pc_cmds WHERE uid = ?').bind(uid).run();
  await env.DB.prepare('DELETE FROM pc_link WHERE uid = ?').bind(uid).run(); KEYS.delete(uid);
}
/** Every few hours: videos older than a day go, and PCs not seen for 90 days. */
export async function pcCleanup(env) {
  const { results } = await env.DB.prepare('SELECT * FROM pc_asks WHERE at < ? LIMIT 300').bind(now() - KEEP).all();
  for (const a of results || []) await dropAsk(env, a);
  const { results: old } = await env.DB.prepare('SELECT uid, id FROM pcs WHERE seen < ? LIMIT 20').bind(now() - 90 * 864e5).all();
  for (const p of old || []) await dropPc(env, p.uid, p.id);
  await env.DB.prepare('DELETE FROM pc_cmds WHERE created < ?').bind(now() - 3600e3).run().catch(() => {});
}

// ---------------- the small pictures and the sent videos ----------------
const KEYS = new Map(); // the key of an account's pictures, remembered for a minute
async function linkKey(env, uid) {
  const h = KEYS.get(uid); if (h && now() - h.at < 60e3) return h.k;
  const r = await env.DB.prepare('SELECT k FROM pc_link WHERE uid = ?').bind(uid).first().catch(() => null);
  if (KEYS.size > 500) KEYS.clear(); KEYS.set(uid, { at: now(), k: r ? r.k : '' }); return r ? r.k : '';
}
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
/** A clip that is still being made: its list of pieces is known from the start, and a piece that is not here yet is waited for. */
async function playMedia(env, uid, id, what) {
  const h = { 'access-control-allow-origin': '*' }, bad = (s, t) => new Response(t, { status: s, headers: { ...h, 'cache-control': 'no-store' } });
  const read = () => env.DB.prepare("SELECT * FROM pc_asks WHERE id = ? AND uid = ? AND kind = 'play'").bind(id, uid).first();
  let a = await read(); if (!a) return bad(404, 'not found');
  if (what === 'i.m3u8') {
    for (let i = 0; i < 100 && a && !a.dur && a.state !== 'fail'; i++) { await nap(200); a = await read(); }
    if (!a || !a.dur) return bad(a && a.state === 'fail' ? 410 : 504, 'not ready');
    const n = pieces(a); let l = `#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:${Math.ceil(a.seg)}\n#EXT-X-MEDIA-SEQUENCE:0\n#EXT-X-PLAYLIST-TYPE:VOD\n#EXT-X-INDEPENDENT-SEGMENTS\n`;
    for (let i = 0; i < n; i++) l += `#EXTINF:${(i < n - 1 ? a.seg : Math.max(0.1, a.dur - a.seg * (n - 1))).toFixed(3)},\n${i}.ts\n`;
    return new Response(l + '#EXT-X-ENDLIST\n', { headers: { ...h, 'content-type': 'application/vnd.apple.mpegurl', 'cache-control': 'no-store' } });
  }
  const n = Number(what.slice(0, -3)); if (n >= pieces(a)) return bad(404, 'not found');
  let o = await env.CLIPS.get(skey(uid, id, n));
  // the PC is told where the player is: it sends that part first, and never far more than is being watched
  if (!o || (n % 4 === 0 && a.state !== 'done')) await tell(env, uid, { t: 'want', id, clip: a.clip, n }, 'pc:' + a.pc);
  for (let i = 0; i < 90 && !o; i++) { await nap(i < 40 ? 200 : 350); o = await env.CLIPS.get(skey(uid, id, n)); if (!o && i % 12 === 11) { const b = await read(); if (!b || b.state === 'fail') return bad(410, 'stopped'); } }
  if (!o) return bad(504, 'late');
  return new Response(o.body, { headers: { ...h, 'content-type': 'video/mp2t', 'content-length': String(o.size), 'cache-control': 'private, max-age=3600' } });
}
export async function pcMedia(env, req, key) {
  const no = () => new Response('not found', { status: 404 });
  { const h = /^pc\/([A-Za-z0-9]+)\/h\/([A-Za-z0-9]{30})\/(i\.m3u8|\d{1,4}\.ts)$/.exec(key); if (h) return env.CLIPS ? playMedia(env, h[1], h[2], h[3]) : no(); }
  const t = /^pc\/([A-Za-z0-9]+)\/t\/[A-Za-z0-9]{8,32}\/[a-f0-9]{16}\.jpg$/.exec(key), v = /^pc\/[A-Za-z0-9]+\/v\/[A-Za-z0-9]{30}\.mp4$/.test(key);
  if (!env.CLIPS || (!t && !v)) return no();
  if (t) { const k = await linkKey(env, t[1]); if (!k || new URL(req.url).searchParams.get('k') !== k) return no(); }
  const base = { 'content-type': t ? 'image/jpeg' : 'video/mp4', 'accept-ranges': 'bytes', 'cache-control': t ? 'private, max-age=2592000' : 'private, max-age=3600', 'access-control-allow-origin': '*' };
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
  if (m && (m[1] || m[2])) {
    const h = await env.CLIPS.head(key); if (!h) return no();
    const a = m[1] ? Number(m[1]) : Math.max(0, h.size - Number(m[2])), b = m[1] && m[2] ? Math.min(Number(m[2]), h.size - 1) : h.size - 1;
    if (a > b || a >= h.size) return new Response('', { status: 416, headers: { 'content-range': `bytes */${h.size}` } });
    const o = await env.CLIPS.get(key, { range: { offset: a, length: b - a + 1 } });
    return new Response(o.body, { status: 206, headers: { ...base, 'content-range': `bytes ${a}-${b}/${h.size}`, 'content-length': String(b - a + 1) } });
  }
  const o = await env.CLIPS.get(key); if (!o) return no();
  return new Response(o.body, { headers: { ...base, 'content-length': String(o.size) } });
}

// ---------------- what the PC hears with its regular check ----------------
const SEEN = 150e3; // not heard of for this long = offline (a PC on the open line is known to the second)
const HOT = 15e3;   // the remote is open on the phone: the PC looks every second and a half
const CMD_OLD = 25e3; // an order the PC did not hear in time is not carried out later by surprise
export async function pcPing(env, uid, pc, say) {
  if (!/^[A-Za-z0-9]{8,32}$/.test(pc || '')) return undefined;
  const l = await env.DB.prepare('SELECT since, live, hot FROM pc_link WHERE uid = ?').bind(uid).first().catch(() => null);
  if (!l) return { on: false };
  const p = await env.DB.prepare('SELECT seen, rev, st, st_at FROM pcs WHERE uid = ? AND id = ?').bind(uid, pc).first();
  const hot = now() - Number(l.hot || 0) < HOT;
  if (p && say && hot) { const s = pcState(say); if (s && (s !== p.st || now() - Number(p.st_at || 0) > 8e3)) await env.DB.prepare('UPDATE pcs SET st = ?, st_at = ?, seen = ? WHERE uid = ? AND id = ?').bind(s, now(), now(), uid, pc).run(); }
  const live = now() - Number(l.live || 0) < LIVE;
  // "seen" is written once a minute (every ~20 s while the phone is looking). It used to be every 5 minutes until the phone looked, and then
  // a PC that was there all along read as offline until its next check: that was the "offline, then connected" on the phone
  if (p && now() - Number(p.seen || 0) > (live ? 20e3 : 60e3)) await env.DB.prepare('UPDATE pcs SET seen = ? WHERE uid = ? AND id = ?').bind(now(), uid, pc).run();
  let asks = [];
  if (live) asks = (await env.DB.prepare("SELECT id, clip, kind FROM pc_asks WHERE uid = ? AND pc = ? AND state = 'wait' ORDER BY created LIMIT 3").bind(uid, pc).all()).results || [];
  let cmds = [];
  if (hot) {
    cmds = ((await env.DB.prepare("UPDATE pc_cmds SET state = 'sent' WHERE uid = ? AND pc = ? AND state = 'wait' AND created > ? RETURNING id, act, sec, created, clips, name").bind(uid, pc, now() - CMD_OLD).all()).results || []).sort((a, b) => a.created - b.created).map((c) => ({ id: c.id, act: c.act, sec: c.sec, ago: Math.max(0, now() - c.created), ...(c.clips ? { clips: c.clips.split(',') } : {}), ...(c.name ? { name: c.name } : {}) }));
  }
  return { on: true, since: l.since, live: live || hot, hot, rev: p ? p.rev : 0, asks, cmds };
}

/** Room for a video that is coming: this account's older sent videos go first, then the oldest of everyone. */
async function room(env, uid, len) {
  for (const [q, args, max] of [['SELECT * FROM pc_asks WHERE uid = ? AND size > 0 ORDER BY at', [uid], USER_SPACE], ['SELECT * FROM pc_asks WHERE size > 0 ORDER BY at', [], ALL_SPACE]]) {
    const l = (await env.DB.prepare(q).bind(...args).all()).results || []; let sum = len + l.reduce((s, x) => s + Number(x.size), 0);
    for (const x of l) { if (sum <= max) break; sum -= Number(x.size); await dropAsk(env, x); }
  }
}

export async function pcApi(req, env, url, uid, p, M) {
  const origin = env.SITE_URL || url.origin;
  const isPro = async () => { const u = await env.DB.prepare('SELECT pro_until, pro_off FROM users WHERE id = ?').bind(uid).first(); return !!(u && !u.pro_off && Number(u.pro_until || 0) > now()); };
  let m;
  // ---- the phone ----
  if (p === '/api/s/pc' && M === 'GET') {
    const l = await env.DB.prepare('SELECT since, live, k FROM pc_link WHERE uid = ?').bind(uid).first();
    if (!l) return J({ on: false, pcs: [] });
    if (now() - Number(l.live || 0) > 20e3) await env.DB.prepare('UPDATE pc_link SET live = ? WHERE uid = ?').bind(now(), uid).run();
    const { results } = await env.DB.prepare('SELECT id, name, seen, rev, n FROM pcs WHERE uid = ? ORDER BY seen DESC').bind(uid).all(), on = await who(env, uid);
    const pcs = (results || []).map((x) => ({ ...x, online: !!(on && x.id in on) || now() - x.seen < SEEN, ...(on && x.id in on ? { live: 1 } : {}) }));
    const want = url.searchParams.get('id') || (pcs[0] && pcs[0].id) || '', pc = pcs.find((x) => x.id === want) || pcs[0];
    const out = { on: true, pcs, id: pc ? pc.id : '', base: pc ? `${origin}/m/pc/${uid}/t/${pc.id}/` : '', k: l.k };
    if (pc && Number(url.searchParams.get('rev')) !== pc.rev) { const r = await env.DB.prepare('SELECT list, ses FROM pcs WHERE uid = ? AND id = ?').bind(uid, pc.id).first(); try { out.clips = JSON.parse(r.list); } catch { out.clips = []; } try { out.ses = JSON.parse(r.ses || '[]'); } catch { out.ses = []; } }
    return J(out);
  }
  if (p === '/api/s/pc/link' && M === 'POST') {
    await env.DB.prepare('INSERT INTO pc_link (uid, since, live, k) VALUES (?, ?, ?, ?) ON CONFLICT(uid) DO UPDATE SET live = excluded.live').bind(uid, now(), now(), rnd(24)).run(); KEYS.delete(uid);
    await tell(env, uid, { t: 'look' }, 'pc');
    return J({ on: true });
  }
  if (p === '/api/s/pc/link' && M === 'DELETE') { await pcWipe(env, uid); await tell(env, uid, { t: 'look' }, 'pc'); return J({ on: false }); }
  // ---- the phone as a remote ----
  if (p === '/api/s/pc/remote' && M === 'GET') {
    const l = await env.DB.prepare('SELECT hot FROM pc_link WHERE uid = ?').bind(uid).first(); if (!l) return J({ on: false });
    const t = now(), pc = String(url.searchParams.get('pc') || '');
    if (t - Number(l.hot || 0) > 5e3) await env.DB.prepare('UPDATE pc_link SET hot = ?, live = ? WHERE uid = ?').bind(t, t, uid).run();
    const r = await env.DB.prepare('SELECT id, name, st, st_at, seen FROM pcs WHERE uid = ? AND (id = ? OR ? = \'\') ORDER BY seen DESC LIMIT 1').bind(uid, pc, pc).first(); if (!r) return J({ error: 'not found' }, 404);
    // a PC on the open line says how it is the moment anything changes there
    const on = await who(env, uid), here = !!(on && r.id in on);
    let st = null; try { st = JSON.parse((here && on[r.id]) || r.st || ''); } catch {}
    const c = url.searchParams.get('cmd') ? await env.DB.prepare('SELECT id, act, state, err, created FROM pc_cmds WHERE id = ? AND uid = ?').bind(url.searchParams.get('cmd'), uid).first() : null;
    return J({ on: true, id: r.id, name: r.name, online: here || t - Number(r.st_at || 0) < 14e3, seen: r.seen, now: t, st, cmd: c ? { id: c.id, state: c.state === 'done' || c.state === 'fail' ? c.state : c.state === 'sent' ? (t - c.created > (c.act === 'del' ? 240e3 : 120e3) ? 'late' : 'work') : t - c.created > CMD_OLD ? 'late' : 'wait', err: c.err } : null });
  }
  if (p === '/api/s/pc/cmd' && M === 'POST') {
    const b = await req.json().catch(() => ({})), pc = String(b.pc || ''), act = ['save', 'shot', 'rec', 'stop', 'on', 'off', 'del', 'ren'].includes(b.act) ? b.act : ''; if (!act) return J({ error: 'bad' }, 400);
    const own = await env.DB.prepare('SELECT list, v FROM pcs WHERE uid = ? AND id = ?').bind(uid, pc).first(); if (!own) return J({ error: 'not found' }, 404);
    // the clips of this PC: to the Recycle Bin there, or another name. Only clips that are on its own list
    let clips = [], name = '';
    if (act === 'del' || act === 'ren') {
      if (!newer(own.v, '1.4.12')) return J({ error: 'pc old' }, 409);
      let have = new Set(); try { have = new Set(JSON.parse(own.list).map((c) => c.k)); } catch {}
      clips = [...new Set((Array.isArray(b.clips) ? b.clips : []).map(String))].filter((k) => /^[a-f0-9]{16}$/.test(k) && have.has(k)).slice(0, 100); if (!clips.length) return J({ error: 'not found' }, 404);
      if (act === 'ren') { name = txt(b.name, 100).replace(/[\\/:*?"<>|]/g, '').trim(); if (clips.length !== 1 || !name) return J({ error: 'bad name' }, 400); }
    }
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM pc_cmds WHERE uid = ? AND created > ?').bind(uid, now() - 60e3).first(); if (n && n.n >= 20) return J({ error: 'slow down' }, 429);
    const id = rnd(16);
    await env.DB.batch([env.DB.prepare('INSERT INTO pc_cmds (id, uid, pc, act, sec, created, clips, name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, uid, pc, act, Math.max(0, Math.min(3600, num(b.sec, 3600))), now(), clips.join(','), name), env.DB.prepare('UPDATE pc_link SET hot = ?, live = ? WHERE uid = ?').bind(now(), now(), uid)]);
    // on the open line it gets there now; otherwise with the PC's next check
    if (await tell(env, uid, { t: 'cmd', id, act, sec: Math.max(0, Math.min(3600, num(b.sec, 3600))), db: 1, ...(clips.length ? { clips } : {}), ...(name ? { name } : {}) }, 'pc:' + pc)) await env.DB.prepare("UPDATE pc_cmds SET state = 'sent' WHERE id = ? AND state = 'wait'").bind(id).run();
    return J({ id });
  }
  if ((m = /^\/api\/s\/pc\/cmd\/([A-Za-z0-9]{16})$/.exec(p)) && M === 'POST') { // the PC: done, or why not
    const b = await req.json().catch(() => ({}));
    await env.DB.prepare("UPDATE pc_cmds SET state = ?, err = ? WHERE id = ? AND uid = ? AND state = 'sent'").bind(b.ok ? 'done' : 'fail', txt(b.err, 40), m[1], uid).run(); await tell(env, uid, { t: 'done', id: m[1], ok: !!b.ok, err: txt(b.err, 40) }, 'phone'); return J({ ok: true });
  }
  if (p === '/api/s/pc/ask' && M === 'POST') {
    const b = await req.json().catch(() => ({})), pc = String(b.pc || ''), clip = String(b.clip || ''), kind = ['cloud', 'play'].includes(b.kind) ? b.kind : 'view';
    const r = await env.DB.prepare('SELECT list, seen, v FROM pcs WHERE uid = ? AND id = ?').bind(uid, pc).first(); if (!r) return J({ error: 'not found' }, 404);
    let c; try { c = JSON.parse(r.list).find((x) => x.k === clip); } catch {} if (!c) return J({ error: 'not found' }, 404);
    if (kind === 'play' && !newer(r.v, '1.5.0')) return J({ error: 'pc old' }, 409);
    if (kind === 'cloud' && !(await isPro())) return J({ error: 'pro only' }, 402);
    const had = await env.DB.prepare("SELECT * FROM pc_asks WHERE uid = ? AND pc = ? AND clip = ? AND kind = ? AND state != 'fail' ORDER BY created DESC LIMIT 1").bind(uid, pc, clip, kind).first();
    const t = now();
    await env.DB.prepare('UPDATE pc_link SET live = ? WHERE uid = ?').bind(t, uid).run();
    // still there (and not about to go), or on its way right now: the same one
    if (had && (had.state === 'done' || (kind === 'play' && had.dur) ? t - had.at < KEEP - 3600e3 : t - had.at < 120e3)) return J(out(origin, had));
    if (had) await dropAsk(env, had);
    const busy = await env.DB.prepare('SELECT COUNT(*) n FROM pc_asks WHERE uid = ? AND created > ?').bind(uid, t - 3600e3).first(); if (busy && busy.n >= 60) return J({ error: 'slow down' }, 429);
    const a = { id: rnd(30), uid, pc, clip, kind, state: 'wait', pct: 0, err: '', cloud: '', size: 0, at: t };
    await env.DB.prepare('INSERT INTO pc_asks (id, uid, pc, clip, kind, created, at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(a.id, uid, pc, clip, kind, t, t).run();
    if (kind === 'play') await room(env, uid, Math.min(1200, Number(c.d) || 60) * 360e3);
    await tell(env, uid, { t: 'ask', asks: [{ id: a.id, clip, kind }] }, 'pc:' + pc);
    return J(out(origin, a));
  }
  if ((m = /^\/api\/s\/pc\/ask\/([A-Za-z0-9]{30})$/.exec(p))) {
    const a = await env.DB.prepare('SELECT * FROM pc_asks WHERE id = ? AND uid = ?').bind(m[1], uid).first(); if (!a) return J({ error: 'not found' }, 404);
    if (M === 'GET') { const l = await env.DB.prepare('SELECT live FROM pc_link WHERE uid = ?').bind(uid).first(); if (l && now() - l.live > 30e3) await env.DB.prepare('UPDATE pc_link SET live = ? WHERE uid = ?').bind(now(), uid).run(); return J(out(origin, a)); }
    if (M === 'DELETE') { if (a.state !== 'done') await dropAsk(env, a); return J({ ok: true }); }
    if (M === 'POST') { // the PC: how far it is, or why it can't
      const b = await req.json().catch(() => ({})), s = ['work', 'fail', 'done'].includes(b.state) ? b.state : 'work';
      if (a.state === 'done') return J({ ok: true });
      if (s === 'done' && a.kind === 'view') return J({ error: 'no file' }, 400);
      if (a.kind === 'play' && Number(b.dur) > 0) { // how long it is and how long each piece is: the player can start
        await env.DB.prepare("UPDATE pc_asks SET dur = ?, seg = ?, state = 'work', at = ? WHERE id = ? AND COALESCE(dur, 0) = 0").bind(Math.min(7200, Number(b.dur)), Math.max(1, Math.min(10, Number(b.seg) || 2)), now(), a.id).run(); return J({ ok: true });
      }
      await env.DB.prepare('UPDATE pc_asks SET state = ?, pct = ?, err = ?, cloud = ?, at = ? WHERE id = ?').bind(s, Math.max(0, Math.min(100, Math.round(Number(b.pct) || 0))), txt(b.err, 40), String(b.cloud || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 20), now(), a.id).run();
      await tell(env, uid, { t: 'ask', id: a.id, state: s, pct: Math.max(0, Math.min(100, Math.round(Number(b.pct) || 0))), err: txt(b.err, 40) }, 'phone');
      return J({ ok: true });
    }
  }
  // ---- the PC ----
  if ((m = /^\/api\/s\/pc\/([A-Za-z0-9]{8,32})\/list$/.exec(p)) && M === 'PUT') {
    const l = await env.DB.prepare('SELECT since FROM pc_link WHERE uid = ?').bind(uid).first(); if (!l) return J({ error: 'off' }, 409);
    if (Number(req.headers.get('content-length') || 0) > 1.6e6) return J({ error: 'too big' }, 413);
    const b = await req.json().catch(() => ({})); if (!Array.isArray(b.clips)) return J({ error: 'bad list' }, 400);
    const seen = new Set();
    const clips = b.clips.filter((c) => c && /^[a-f0-9]{16}$/.test(c.k) && !seen.has(c.k) && seen.add(c.k)).slice(0, MAX_CLIPS).map((c) => {
      const o = { k: c.k, t: txt(c.t, 100), g: txt(c.g, 60), c: num(c.c), d: num(c.d, 864e3), s: num(c.s) };
      if (c.w) o.w = num(c.w, 20000); if (c.h) o.h = num(c.h, 20000); if (c.f) o.f = 1; if (c.i) o.i = 1; if (c.p) o.p = 1; if (/^[A-Za-z0-9]{4,20}$/.test(c.cl || '')) o.cl = c.cl; return o;
    });
    const ses = (Array.isArray(b.ses) ? b.ses : []).filter((x) => x && num(x.a) && num(x.b) >= num(x.a)).slice(0, 200).map((x) => ({ g: txt(x.g, 60), a: num(x.a), b: num(x.b), s: num(x.s, 864e3) }));
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM pcs WHERE uid = ? AND id != ?').bind(uid, m[1]).first(); if (n && n.n >= 6) return J({ error: 'too many' }, 429);
    const rev = now();
    const was = await env.DB.prepare('SELECT list, rev FROM pcs WHERE uid = ? AND id = ?').bind(uid, m[1]).first();
    await env.DB.prepare('INSERT INTO pcs (uid, id, name, seen, rev, n, list, v, ses) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(uid, id) DO UPDATE SET v = excluded.v, ses = excluded.ses, name = excluded.name, seen = excluded.seen, rev = excluded.rev, n = excluded.n, list = excluded.list')
      .bind(uid, m[1], txt(b.name, 40) || 'PC', rev, rev, clips.length, JSON.stringify(clips), txt(b.v, 16), JSON.stringify(ses)).run();
    // pictures of clips that are gone from the PC
    const gone = (Array.isArray(b.gone) ? b.gone : []).filter((k) => /^[a-f0-9]{16}$/.test(k) && !seen.has(k)).slice(0, 500).map((k) => `pc/${uid}/t/${m[1]}/${k}.jpg`);
    if (gone.length && env.CLIPS) await env.CLIPS.delete(gone).catch(() => {});
    // a clip saved just now: the phone hears it at once
    if (was) {
      let had = new Set(), at = new Set(); try { const l = JSON.parse(was.list); had = new Set(l.map((c) => c.k)); at = new Set(l.map((c) => c.c)); } catch {}
      const nw = clips.filter((c) => !had.has(c.k) && !at.has(c.c) && !c.i && rev - Number(c.c || 0) < 10 * 60e3).sort((a, b) => b.c - a.c);
      if (nw.length && had.size + nw.length <= clips.length + 50) {
        const c = nw[0], g = c.g || c.t, more = nw.length > 1;
        await push(env, uid, 'pc', { ar: ['وصل مقطعك 🎬', more ? `${nw.length} مقاطع جديدة من الكمبيوتر` : g ? `مقطع جديد من ${g}` : 'مقطع جديد من الكمبيوتر'], en: ['Your clip is here 🎬', more ? `${nw.length} new clips from your PC` : g ? `A new clip from ${g}` : 'A new clip from your PC'], tag: 'pc', data: { kind: 'clip', pc: m[1], clip: c.k } }).catch(() => {});
      }
    }
    await tell(env, uid, { t: 'list', pc: m[1], rev }, 'phone');
    return J({ ok: true, rev });
  }
  if ((m = /^\/api\/s\/pc\/([A-Za-z0-9]{8,32})$/.exec(p)) && M === 'DELETE') { await dropPc(env, uid, m[1]); return J({ ok: true }); }
  if ((m = /^\/api\/s\/pc\/([A-Za-z0-9]{8,32})\/thumb\/([a-f0-9]{16})$/.exec(p)) && M === 'PUT') {
    if (!env.CLIPS) return J({ error: 'storage not configured' }, 503);
    if (!(await linkKey(env, uid))) return J({ error: 'off' }, 409);
    const len = Number(req.headers.get('content-length') || 0); if (!len || len > MAX_THUMB) return J({ error: 'too big' }, 413);
    const b = new Uint8Array(await req.arrayBuffer()); if (b.length > MAX_THUMB || b[0] !== 0xff || b[1] !== 0xd8) return J({ error: 'not a picture' }, 400);
    await env.CLIPS.put(`pc/${uid}/t/${m[1]}/${m[2]}.jpg`, b, { httpMetadata: { contentType: 'image/jpeg' } });
    return J({ ok: true });
  }
  if ((m = /^\/api\/s\/pc\/ask\/([A-Za-z0-9]{30})\/file$/.exec(p)) && M === 'PUT') {
    if (!env.CLIPS) return J({ error: 'storage not configured' }, 503);
    const a = await env.DB.prepare('SELECT * FROM pc_asks WHERE id = ? AND uid = ?').bind(m[1], uid).first(); if (!a || a.state === 'done') return J({ error: 'not found' }, 404);
    const len = Number(req.headers.get('content-length') || 0); if (!len || len > MAX_VIDEO) return J({ error: 'too big' }, 413);
    await room(env, uid, len);
    const o = await env.CLIPS.put(vkey(uid, a.id), req.body, { httpMetadata: { contentType: 'video/mp4' } });
    await env.DB.prepare("UPDATE pc_asks SET state = 'done', pct = 100, size = ?, at = ? WHERE id = ?").bind((o && o.size) || len, now(), a.id).run();
    await tell(env, uid, { t: 'ask', id: a.id, state: 'done', pct: 100, err: '' }, 'phone');
    return J({ ok: true });
  }
  // one piece of a clip that is being watched
  if ((m = /^\/api\/s\/pc\/ask\/([A-Za-z0-9]{30})\/seg\/(\d{1,4})$/.exec(p)) && M === 'PUT') {
    if (!env.CLIPS) return J({ error: 'storage not configured' }, 503);
    const a = await env.DB.prepare("SELECT * FROM pc_asks WHERE id = ? AND uid = ? AND kind = 'play'").bind(m[1], uid).first(); if (!a || Number(m[2]) >= pieces(a)) return J({ error: 'not found' }, 404);
    const len = Number(req.headers.get('content-length') || 0); if (!len || len > 14 * 1048576) return J({ error: 'too big' }, 413);
    await env.CLIPS.put(skey(uid, a.id, Number(m[2])), req.body, { httpMetadata: { contentType: 'video/mp2t' } });
    await env.DB.prepare('UPDATE pc_asks SET size = size + ?, at = ? WHERE id = ?').bind(len, now(), a.id).run();
    return J({ ok: true });
  }
  return null;
}
const out = (origin, a) => ({ id: a.id, state: a.state, pct: a.pct, err: a.err, kind: a.kind, cloud: a.cloud, size: a.size, url: a.kind === 'play' ? `${origin}/m/pc/${a.uid}/h/${a.id}/i.m3u8` : a.state === 'done' && a.kind === 'view' ? `${origin}/m/${vkey(a.uid, a.id)}` : '' });
