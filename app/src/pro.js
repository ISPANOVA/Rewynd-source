// Qumrh 1.3.8 — Qumrh Pro: is this player Pro, and the way to buy it (Microsoft Store, in the Store version of the app).
// Pro is on when either says so:
//   • the account (qumrh.com checks the Store subscription with Microsoft, or the owner gave Pro) — needed for the cloud and badges
//   • this Windows account's Store licence (works signed out and offline) — enough for the things done on the PC
const path = require('path');
const fs = require('fs');

const bin = require('./bin');

const FREE = { bufferSeconds: 1200, bitrate: 60, height: 1080, fps: 60 }; // what stays free (1.3.9: pictures taller than 1080p are Pro)
let state = { active: false, until: 0, src: '', plan: '', local: false, store: !!process.windowsStore };
let community = null, cfg = () => ({}), onChange = () => {};
let lastRefresh = 0, busy = null, lastRev = -1, lastSig = '', onAccount = () => {};

const helper = () => path.join(bin.binDir(), 'qumrh-store.exe');
function storeCall(args, ms = 15000) {
  return new Promise((res) => {
    const f = helper();
    if (!state.store || !fs.existsSync(f)) return res({ error: 'not the store version', notStore: true });
    const p = require('child_process').execFile(f, args, { windowsHide: true, timeout: ms }, (e, out) => {
      try { res(JSON.parse(String(out || '').trim().split(/\r?\n/).pop())); } catch { res({ error: e ? e.message : 'no answer' }); }
    });
    p.on('error', () => {});
  });
}

const active = () => state.active;
/** The setting the recorder may use: above the free limit only with Pro. */
function cap(key, v) { const lim = FREE[key]; return lim && !state.active ? Math.min(Number(v) || 0, lim) : v; }

function set(next) {
  const was = JSON.stringify(state); state = { ...state, ...next };
  // the owner can switch Pro off for an account (off): then not even a Store licence on this PC counts
  state.active = !state.off && !!(state.local || (state.until && state.until > Date.now()));
  if (JSON.stringify(state) !== was) onChange(state);
}

/** Ask the Store (licence on this PC) and qumrh.com (the account); if the Store says Pro and the account doesn't know yet, prove it. */
async function refresh(force) {
  if (busy) return busy;
  if (!force && Date.now() - lastRefresh < 10 * 60e3) return state;
  busy = (async () => {
    lastRefresh = Date.now();
    const c = cfg() || {}, ids = [c.proMonth, c.proYear, ...(c.proIds || [])].filter(Boolean).map((x) => String(x).toUpperCase()); // an older plan still counts
    // 1) this PC's Store licence
    if (state.store) {
      const l = await storeCall(['license']);
      if (l && Array.isArray(l.addons)) {
        const mine = l.addons.filter((x) => x.active && (!ids.length || ids.includes(String(x.id || '').split('/')[0].toUpperCase())));
        const until = mine.reduce((m, x) => Math.max(m, Date.parse(x.until) || 0), 0);
        set({ local: mine.length > 0, localUntil: until });
      }
    }
    // 2) the account
    if (community && community.signedIn && community.signedIn()) {
      let me = null; try { me = (await community.api('GET', '/api/s/me')).me; } catch {}
      if (me && me.proInfo) { set({ until: me.proInfo.until || 0, src: me.proInfo.src || '', plan: me.proInfo.plan || '', off: !!me.proInfo.off, since: me.proInfo.since || 0, tier: me.proTier || '' }); lastRev = Number(me.proInfo.rev || 0); }
      if (me && me.proInfo && me.proInfo.off) return state;
      // the Store says Pro but the account doesn't (or not for as long): let qumrh.com check it with Microsoft
      if (state.store && state.local && (!me || !me.proInfo || !me.proInfo.active || me.proInfo.until < (state.localUntil || 0) - 864e5)) await linkAccount().catch(() => {});
    } else set({ until: 0, src: '', plan: '', off: false, since: 0, tier: '' }); // signed out: only this PC's Store licence counts
    return state;
  })().finally(() => { busy = null; });
  return busy;
}

/** qumrh.com gives a one-time ticket, the Store on this PC turns it into a key, qumrh.com asks Microsoft with it. */
async function linkAccount() {
  const t = await community.api('GET', '/api/s/pro/ticket');
  const k = await storeCall(['key', t.ticket, t.user]);
  if (!k.key) throw new Error(k.error || 'no key');
  const v = await community.api('POST', '/api/s/pro/verify', { purchaseKey: k.key });
  if (v.pro) set({ until: v.until, src: 'store', plan: v.plan });
  return v;
}

/** The plans with the price the Store shows in this country. */
async function products() {
  const c = cfg() || {}, ids = [c.proMonth, c.proYear].filter(Boolean);
  if (!ids.length) return { products: [], ready: false };
  const r = await storeCall(['products', ids.join(',')]);
  return { ...r, ready: true, month: c.proMonth, year: c.proYear };
}

/** Opens the Store's payment window over Qumrh's window; Qumrh never sees the card. */
async function buy(storeId, win) {
  if (!state.store) return { status: 'NotStore' };
  const h = win && win.getNativeWindowHandle ? win.getNativeWindowHandle() : null;
  const hwnd = h ? (h.length >= 8 ? h.readBigUInt64LE(0) : BigInt(h.readUInt32LE(0))).toString() : '0';
  const r = await storeCall(['buy', storeId, hwnd], 10 * 60e3);
  if (r.status === 'Succeeded' || r.status === 'AlreadyPurchased') await refresh(true);
  return { ...r, state };
}

function init(opts) { community = opts.community; cfg = opts.cfg || cfg; onChange = opts.onChange || onChange; onAccount = opts.onAccount || onAccount; } // nothing kept in a file: a file could be edited

// 1.3.9 the Store's updates for Qumrh itself (the Store version only)
async function storeUpdates() { const r = await storeCall(['updates'], 30000); return r && typeof r.count === 'number' ? r.count : 0; }
async function storeUpdate(win) {
  const h = win && !win.isDestroyed() ? win.getNativeWindowHandle() : null;
  const hwnd = h ? (h.length >= 8 ? h.readBigUInt64LE(0).toString() : String(h.readUInt32LE(0))) : '0';
  return storeCall(['update', hwnd], 30 * 60e3);
}
// 1.3.9 a gift, a code or a removal by the owner shows within seconds: a tiny check of the account's Pro version
let pingedAt = 0;
/** The regular check: every half a minute, or every five while the open line tells what changes. */
const tick = () => (require('./live').isUp() && Date.now() - pingedAt < 290e3 && !(state.active && !state.local && state.until && state.until <= Date.now()) ? Promise.resolve() : ping());
async function ping() {
  pingedAt = Date.now();
  // a Pro that runs out while the server can't be reached ends on time too
  if (state.active && !state.local && state.until && state.until <= Date.now()) set({});
  const remote = require('./remote'); // 1.4.10: the same check tells whether the phone app wants something from this PC
  if (!community || !community.signedIn || !community.signedIn()) return remote.heard(null);
  const r = await community.api('GET', '/api/s/pro/ping' + remote.query()).catch(() => null);
  if (!r || typeof r.rev !== 'number') return;
  remote.heard(r.pc);
  // 1.5.0: anything else about the account changed (its role, permissions, name, picture, level): the window reads it again
  if (r.sig) { const was = lastSig; lastSig = r.sig; if (was && was !== r.sig) onAccount(); }
  if (lastRev < 0) { lastRev = r.rev; if (!!r.active === state.active || state.local) return; }
  if (r.rev !== lastRev || (!!r.active !== state.active && !state.local)) { lastRev = r.rev; await refresh(true); }
}
/** A Pro code from the owner: the account gets its days at once. */
async function redeem(code) {
  const r = await community.api('POST', '/api/s/pro/redeem', { code: String(code || '').trim() });
  await refresh(true); return r;
}
module.exports = { tick, init, ping, redeem, refresh, active, cap, buy, products, linkAccount, storeUpdates, storeUpdate, state: () => state, FREE };
