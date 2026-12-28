// 1.5.0 The open line. Every account has one small room (a Durable Object) that its phone, its PCs and the site can stay connected to:
// what happens is said the moment it happens (an order from the phone, a new message, Pro given or taken, a ban) instead of being
// asked about every few seconds. While nothing is said the room sleeps and costs nothing; the lines stay open.
// Everything here has a slower way behind it (the regular checks), so a network that blocks open lines only makes things slower.
const now = () => Date.now();
const txt = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u200b\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, max = 1e15) => { const x = Math.round(Number(v) || 0); return x > 0 && x <= max ? x : 0; };
const GRACE = 20e3; // a PC whose line dropped for a moment is not "offline" yet
const ACTS = ['save', 'shot', 'rec', 'stop', 'on', 'off'];

/** What the PC says about itself (only the known fields, as short values). */
export function pcState(s) {
  let o = s; if (typeof s === 'string') { try { o = JSON.parse(s.slice(0, 1200)); } catch { return ''; } } if (!o || typeof o !== 'object') return '';
  return JSON.stringify({ on: o.on ? 1 : 0, rec: num(o.rec), save: o.save ? 1 : 0, buf: num(o.buf, 36000), ...(o.held !== undefined ? { held: num(o.held, 36000) } : {}),  len: (Array.isArray(o.len) ? o.len : []).map((x) => num(x, 3600)).filter(Boolean).slice(0, 6), game: txt(o.game, 60), v: txt(o.v, 16) });
}

const room = (env, uid) => env.HUB.get(env.HUB.idFromName(uid));
/** Says something to an account's open lines: to = 'all' | 'pc' | 'phone' | 'pc:<id>'. Answers how many heard it. */
export async function tell(env, uid, m, to = 'all') {
  if (!env.HUB || !uid) return 0;
  try { const r = await room(env, uid).fetch('https://hub/say', { method: 'POST', body: JSON.stringify({ to, m }) }); return Number(await r.text()) || 0; } catch { return 0; }
}
/** Which of the account's PCs are on the line right now: { id: state } (null: there is no way to know). */
export async function who(env, uid) {
  if (!env.HUB) return null;
  try { return await (await room(env, uid).fetch('https://hub/who')).json(); } catch { return null; }
}
// what is to be said once the answer to the request is on its way (the same thing twice is said once)
const WAIT = new Map();
export function nudge(uid, m, to = 'all') { if (uid && WAIT.size < 500) WAIT.set(uid + JSON.stringify(m) + to, [uid, m, to]); }
export async function flushNudges(env) { if (!WAIT.size) return; const l = [...WAIT.values()]; WAIT.clear(); await Promise.all(l.map(([u, m, to]) => tell(env, u, m, to))); }
/** The sign-ins of an account ended (a ban, signed out everywhere): each line hears why, then closes. sess: only that one. */
export async function hangUp(env, uid, m, sess = '') {
  if (!env.HUB || !uid) return;
  try { await room(env, uid).fetch('https://hub/end', { method: 'POST', body: JSON.stringify({ m, sess }) }); } catch {}
}
/** A device opens its line. */
export function openLine(env, uid, { kind, pc, sess, v }) {
  const q = new URLSearchParams({ uid, kind, pc: pc || '', s: String(sess || '').slice(0, 40), v: txt(v, 16) });
  return room(env, uid).fetch('https://hub/line?' + q, { headers: { upgrade: 'websocket' } });
}

export class Hub {
  constructor(state, env) {
    this.s = state; this.env = env;
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // answered without waking anything
  }
  at(ws) { try { return ws.deserializeAttachment() || {}; } catch { return {}; } }
  say(tag, m, not) {
    const t = typeof m === 'string' ? m : JSON.stringify(m); let n = 0;
    for (const ws of tag === 'all' ? this.s.getWebSockets() : this.s.getWebSockets(tag)) { if (ws === not) continue; try { ws.send(t); n++; } catch {} }
    return n;
  }
  /** Every PC on the line, and those that dropped a moment ago. */
  async pcs() {
    const o = {}; for (const ws of this.s.getWebSockets('pc')) { const a = this.at(ws); if (a.pc && !a.bye) o[a.pc] = a.st || ''; }
    for (const [k, t] of (await this.s.storage.list({ prefix: 'off:' }))) { const id = k.slice(4); if (!(id in o) && now() - t.at < GRACE) o[id] = t.st || ''; }
    return o;
  }
  async fetch(req) {
    const u = new URL(req.url), p = u.pathname;
    if (p === '/say') { const { to, m } = await req.json(); return new Response(String(this.say(to, m))); }
    if (p === '/who') return new Response(JSON.stringify(await this.pcs()));
    if (p === '/end') {
      const { m, sess } = await req.json();
      for (const ws of sess ? this.s.getWebSockets('s:' + sess.slice(0, 40)) : this.s.getWebSockets()) { try { ws.send(JSON.stringify(m)); ws.close(4003, 'signed out'); } catch {} }
      return new Response('1');
    }
    // ---- a new line ----
    const uid = u.searchParams.get('uid'), kind = u.searchParams.get('kind'), pc = u.searchParams.get('pc') || '', s = u.searchParams.get('s') || '', v = u.searchParams.get('v') || '';
    const [client, server] = Object.values(new WebSocketPair());
    if (pc) for (const old of this.s.getWebSockets('pc:' + pc)) { const a = this.at(old); old.serializeAttachment({ ...a, bye: 1 }); try { old.close(4001, 'opened again'); } catch {} }
    const all = this.s.getWebSockets(); if (all.length >= 24) try { all[0].close(4002, 'too many'); } catch {}
    this.s.acceptWebSocket(server, [kind, 's:' + s, ...(pc ? ['pc:' + pc] : [])]);
    server.serializeAttachment({ uid, kind, pc, v, st: '', n: 0, t: now() });
    if (kind === 'pc') {
      await this.s.storage.delete('off:' + pc);
      this.say('phone', { t: 'pc', id: pc, on: true });
    } else server.send(JSON.stringify({ t: 'hi', pcs: await this.pcs() }));
    return new Response(null, { status: 101, webSocket: client, headers: { 'sec-websocket-protocol': 'qumrh' } });
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 4000) return;
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    const a = this.at(ws), t = now();
    // nobody needs more than this; more is not heard
    if (t - a.t > 10e3) { a.t = t; a.n = 0; } if (++a.n > 60) return ws.serializeAttachment(a);
    if (a.kind === 'pc') {
      if (m.t === 'st') { const st = pcState(m.st); if (st) { a.st = st; this.say('phone', { t: 'st', pc: a.pc, st }); } }
      // 1.5.1 a tiny picture of the game for the remote's background: passed on, never kept
      else if (m.t === 'pic') { if (typeof m.d === 'string' && /^[A-Za-z0-9+/]{80,3500}={0,2}$/.test(m.d)) this.say('phone', { t: 'pic', pc: a.pc, d: m.d }); }
      else if (m.t === 'got' || m.t === 'done') this.say('phone', { t: m.t, pc: a.pc, id: txt(m.id, 24), ok: !!m.ok, err: txt(m.err, 40) });
      else if (m.t === 'bye') { a.bye = 1; ws.serializeAttachment(a); await this.gone(a); return; }
    } else if (m.t === 'cmd' && ACTS.includes(m.act) && /^[A-Za-z0-9]{6,24}$/.test(m.id || '') && /^[A-Za-z0-9]{8,32}$/.test(m.pc || '')) {
      const n = this.say('pc:' + m.pc, { t: 'cmd', id: m.id, act: m.act, sec: num(m.sec, 3600) });
      if (!n) try { ws.send(JSON.stringify({ t: 'done', id: m.id, pc: m.pc, ok: false, err: 'late' })); } catch {}
    } else if (m.t === 'look' && /^[A-Za-z0-9]{8,32}$/.test(m.pc || '')) this.say('pc:' + m.pc, { t: 'state', ...(m.pic ? { pic: 1 } : {}) });
    ws.serializeAttachment(a);
  }
  async webSocketClose(ws, code) { try { ws.close(code === 1006 || code === 1005 ? 1000 : code); } catch {} await this.left(ws); }
  async webSocketError(ws) { await this.left(ws); }
  /** A line dropped. A PC gets a moment to come back before the phone is told. */
  async left(ws) {
    const a = this.at(ws); if (a.kind !== 'pc' || a.bye) return;
    if (this.s.getWebSockets('pc:' + a.pc).some((x) => x !== ws && x.readyState === 1)) return;
    await this.s.storage.put('off:' + a.pc, { at: now(), uid: a.uid, st: a.st || '' });
    await this.s.storage.setAlarm(now() + GRACE + 500);
  }
  async alarm() {
    let more = 0;
    for (const [k, t] of (await this.s.storage.list({ prefix: 'off:' }))) {
      const pc = k.slice(4); if (now() - t.at < GRACE) { more = Math.max(more, t.at + GRACE + 500); continue; }
      if (!this.s.getWebSockets('pc:' + pc).some((x) => x.readyState === 1)) await this.gone({ pc, uid: t.uid }); else await this.s.storage.delete(k);
    }
    if (more) await this.s.storage.setAlarm(more);
  }
  async gone(a) {
    await this.s.storage.delete('off:' + a.pc);
    this.say('phone', { t: 'pc', id: a.pc, on: false });
    // the slower way of knowing (when it was last seen) agrees with it
    try { await this.env.DB.prepare('UPDATE pcs SET seen = MIN(seen, ?) WHERE uid = ? AND id = ?').bind(now() - 151e3, a.uid, a.pc).run(); } catch {}
  }
}
