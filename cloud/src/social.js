// Qumrh community: sign in with Google or Discord, post clips, follow people, like and comment.
// Everything runs on the free Cloudflare plan: D1 for the data, R2 for the videos and pictures.
// Storage is kept under a hard cap: when it is close to full, the oldest and least-watched clips are removed first
// (the person who uploads is told this before posting).

import { clean as filterText } from './filter.js';
import { parseMail, stripQuoted, buildMail } from './mime.js';
import { gameMeta, tidyGames, serveCover, coverUrl, warmGames, gameRow, gameOut, metaMap, gkey, CATALOG } from './games.js';
export { warmGames };
import { pcApi, pcPing, pcMedia, pcSchema, pcWipe } from './pc.js';
import { tell as line, openLine, hangUp, nudge, flushNudges } from './hub.js';
import { playOn, playVerify, playRecheck, playHealth, playSchema } from './play.js';
import { appleSchema, appleVerify, appleNotice, appleSweep } from './appstore.js';
import { phoneSchema, phoneWipe, pushOn, pushNotes, pushDm, push, quietFor, appleOn, appleNote, appleKeep } from './phone.js';
const J = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' } });
const now = () => Date.now();
const rnd = (n = 24) => { const a = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map((x) => a[x % a.length]).join(''); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f​‌‎‏‪-‮]/g, ' ') /* the joiner (U+200D) stays: emoji like ❤️‍🔥 need it */.replace(/\s+/g, ' ').trim().slice(0, n);

const CAP = 100 * 1024 ** 3;   // social videos + pictures, total (the share links have their own small cap)
const FLOOR = 99.5 * 1024 ** 3; // when over CAP, remove until under this
const MAX_VIDEO = 40 * 1024 ** 2, MAX_IMG = 3 * 1024 ** 2, MAX_SEC = 65;

// the owner of Qumrh: the only account that sees the control panel inside the app
export const OWNER_ID = 'X6t3gn9eXyfw';
export async function isOwnerReq(env, req) { await schema(env); return (await who(env, req)) === OWNER_ID; }
// ---------------- permissions (given by the owner only, account by account, apart from the badge/role) ----------------
// panel: what the account may do in the control panel. self: extras for the account itself.
export const PERMS = {
  view_stats: 'panel', manage_reports: 'panel', manage_posts: 'panel', manage_tickets: 'panel', edit_users: 'panel', change_handles: 'panel',
  verify_users: 'panel', ban_users: 'panel', delete_users: 'panel', signout_users: 'panel', view_emails: 'panel', manage_settings: 'panel', view_logs: 'panel',
  handle_anytime: 'self', handle_any: 'self', no_daily_limit: 'self', long_clips: 'self',
  delete_comments: 'mod', // remove anyone's comment from the clip page itself
};
const PANEL_PERMS = Object.keys(PERMS).filter((k) => PERMS[k] === 'panel');
const TEAM_PERMS = ['view_stats', 'manage_reports', 'manage_posts', 'manage_tickets', 'delete_comments']; // the Qumrh Team rank's default, until the owner changes it
const permList = (s) => String(s || '').split(',').filter((k) => k in PERMS);
// what every Qumrh Team member gets from the rank itself (set by the owner); on top of it each account can have its own extras
let teamCache = null;
async function teamPerms(env) {
  if (teamCache && Date.now() - teamCache.t < 15000) return teamCache.v;
  const r = await env.DB.prepare("SELECT v FROM s_settings WHERE k = 'team_perms'").first().catch(() => null);
  const v = r ? permList(r.v) : TEAM_PERMS.slice(); teamCache = { t: Date.now(), v }; return v;
}
async function permsOf(env, uid) {
  if (!uid) return new Set();
  if (uid === OWNER_ID) return new Set(Object.keys(PERMS));
  const r = await env.DB.prepare('SELECT role, perms, banned FROM users WHERE id = ?').bind(uid).first();
  if (!r || r.banned) return new Set();
  const s = new Set(permList(r.perms)); if (r.role === 'team') (await teamPerms(env)).forEach((k) => s.add(k));
  return s;
}
// the log: who did what (only the owner and the accounts allowed to read it see it)
const clientIp = (req) => (req && (req.headers.get('cf-connecting-ip') || '')) || '';
async function logIt(env, req, actor, action, target = '', detail = '') {
  try {
    await env.DB.prepare('INSERT INTO audit (id, at, actor, action, target, detail, ip) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(rnd(14), now(), actor || '', action, String(target || '').slice(0, 80), String(detail || '').slice(0, 400), clientIp(req)).run();
    if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM audit WHERE at < ?').bind(now() - 180 * 864e5).run(); // kept 6 months
  } catch {}
}
// trophies: earned by the number of clips an account has posted
export const TROPHIES = [1, 5, 10, 25, 50, 100, 250, 500];
async function trophyCheck(env, uid) {
  try {
    const c = await env.DB.prepare('SELECT COUNT(*) n FROM posts WHERE uid = ?').bind(uid).first();
    const total = Math.max(c ? c.n : 0, 0);
    const have = await env.DB.prepare('SELECT level FROM trophies WHERE uid = ?').bind(uid).all();
    const got = new Set((have.results || []).map((x) => x.level));
    const off = await env.DB.prepare('SELECT tr_off FROM users WHERE id = ?').bind(uid).first().catch(() => null);
    for (const k of String((off && off.tr_off) || '').split(',').filter(Boolean)) got.add(Number(k)); // taken away by the owner: not given back
    for (const lv of TROPHIES) if (total >= lv && !got.has(lv)) {
      await env.DB.batch([
        env.DB.prepare('INSERT OR IGNORE INTO trophies (uid, level, at) VALUES (?, ?, ?)').bind(uid, lv, now()),
        env.DB.prepare('INSERT INTO notes (id, uid, actor, kind, post, body, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(rnd(12), uid, uid, 'trophy', '', String(lv), now()),
      ]);
    }
  } catch {}
}
// ---------------- 1.3.7: achievements, weekly challenges, seasons, showcase, name effects ----------------
// every achievement: what it counts, how many, its tier (bronze → silver → gold → legend)
export const ACH = [
  ['first_post', 'bronze', 'posts', 1], ['posts_10', 'silver', 'posts', 10], ['posts_50', 'gold', 'posts', 50], ['posts_200', 'legend', 'posts', 200],
  ['likes_100', 'silver', 'likes', 100], ['likes_1000', 'gold', 'likes', 1000], ['views_1000', 'silver', 'views', 1000], ['views_10000', 'gold', 'views', 10000],
  ['games_5', 'silver', 'games', 5], ['fans_10', 'bronze', 'followers', 10], ['fans_100', 'gold', 'followers', 100], ['talk_25', 'bronze', 'comments', 25],
  ['montage', 'bronze', 'act_montage', 1], ['vertical', 'bronze', 'act_vertical', 1], ['editor', 'bronze', 'act_edit', 1], ['streak_7', 'gold', 'streak', 7], ['streak_30', 'legend', 'streak', 30],
  ['invite_1', 'silver', 'invites', 1], ['invite_10', 'legend', 'invites', 10], ['invited', 'bronze', 'invited', 1],
].map(([id, tier, k, n]) => ({ id, tier, k, n }));
export const ACT_KINDS = ['play', 'montage', 'vertical', 'edit'];
// weekly challenges: three a week, picked from this list the same way for everyone; done = points (XP) once
const CHAL = { post3: { n: 3, xp: 60 }, likes20: { n: 20, xp: 60 }, comment5: { n: 5, xp: 40 }, react10: { n: 10, xp: 30 }, tag1: { n: 1, xp: 30 }, play3: { n: 3, xp: 50 }, edit1: { n: 1, xp: 30 }, views100: { n: 100, xp: 60 } };
const SEASON_NEED = 6; // weekly challenges in a season (three months) for that season's badge
// name effects: opened by level
export const NFX = { glow: 10, gradient: 20, rainbow: 35 };
// 1.3.8 Qumrh Pro: an account is Pro while pro_until is in the future (set by a Microsoft Store subscription, or given by the owner)
const isPro = (until) => Number(until || 0) > now();
// 1.3.11 Pro for life (a code or a gift without an end) and since when an account has Pro
const PRO_LIFE = Date.UTC(9999, 0, 1);
// a Pro code as the owner wrote it: any letters (even one), no spaces, Latin letters in capitals
const codeNorm = (c) => String(c || '').normalize('NFC').replace(/\s+/g, '').toUpperCase().slice(0, 32);
const proSinceOf = (u) => (u && isPro(u.pro_until) ? (Number(u.pro_since || 0) > Date.UTC(2026, 0, 1) ? Number(u.pro_since) : now()) : 0);
/** Turn Pro on (or longer) for an account: since stays when Pro just carries on (3 days grace), else starts now.
 *  A brand-new Pro member gets the «Early one» frame while the owner keeps that on. */
async function proGrant(env, uid, until, src, plan, extra = '') {
  const u = await env.DB.prepare('SELECT pro_until, pro_since, frames FROM users WHERE id = ?').bind(uid).first(); if (!u) return null;
  const goingOn = Number(u.pro_until || 0) > now() - 3 * 864e5 && Number(u.pro_since || 0) > 0;
  const since = goingOn ? Number(u.pro_since) : now();
  let frames = String(u.frames || '');
  if (!goingOn && (await sget(env)).earlyPro !== false) { const f = new Set(frames.split(',').filter(Boolean)); f.add('og'); frames = [...f].join(','); }
  await env.DB.prepare(`UPDATE users SET pro_until = ?, pro_src = ?, pro_plan = ?, pro_since = ?, frames = ?, pro_rev = COALESCE(pro_rev, 0) + 1${extra} WHERE id = ?`).bind(until, src, plan, since, frames, uid).run();
  await proSync(env, uid).catch(() => {});
  return { until, since, early: !goingOn };
}

// ---------------- 1.5.0: what Pro opened goes away with it, and comes back with it ----------------
const proOnOf = (u) => !Number(u.pro_off || 0) && isPro(u.pro_until);
/** The first picture of a moving GIF, as a GIF of its own (null: not one, or it does not move). */
export function gifStill(b) {
  if (b.length < 20 || String.fromCharCode(b[0], b[1], b[2]) !== 'GIF') return null;
  let i = 13 + (b[10] & 128 ? 3 * 2 ** ((b[10] & 7) + 1) : 0);
  const blocks = () => { while (i < b.length && b[i]) i += b[i] + 1; i++; };
  while (i < b.length) {
    if (b[i] === 0x21) { i += 2; blocks(); continue; }
    if (b[i] !== 0x2c) return null;
    const f = b[i + 9]; i += 10 + (f & 128 ? 3 * 2 ** ((f & 7) + 1) : 0) + 1; blocks();
    if (i > b.length || b[i] === 0x3b) return null;
    const o = new Uint8Array(i + 1); o.set(b.subarray(0, i)); o[i] = 0x3b; return o;
  }
  return null;
}
/** Pro began or ended for this account since the last look: its moving pictures stop (or move again), a frame that only Pro opened
 *  comes off (or goes back on), and its phone hears about it. Does nothing when nothing changed; two at once do it once. */
export async function proSync(env, uid) {
  const u = await env.DB.prepare('SELECT id, pro_until, pro_off, pro_live, pro_kept, avatar, banner, frame FROM users WHERE id = ?').bind(uid).first(); if (!u) return false;
  const on = proOnOf(u), was = !!Number(u.pro_live || 0); if (on === was) return false;
  const one = await env.DB.prepare('UPDATE users SET pro_live = ? WHERE id = ? AND COALESCE(pro_live, 0) = ?').bind(on ? 1 : 0, uid, was ? 1 : 0).run(); if (!one.meta || !one.meta.changes) return false;
  let kept = {}; try { kept = JSON.parse(u.pro_kept || '{}') || {}; } catch {}
  const set = {};
  if (uid !== OWNER_ID && on) {
    for (const k of ['avatar', 'banner']) if (kept[k] && u[k] === kept[k].still) { set[k] = kept[k].was; if (env.CLIPS) await env.CLIPS.delete(kept[k].still).catch(() => {}); await env.DB.prepare('DELETE FROM media WHERE key = ?').bind(kept[k].still).run(); }
    if (kept.frame && !u.frame) set.frame = kept.frame;
    kept = {};
  } else if (uid !== OWNER_ID) {
    kept = {};
    if (u.frame && !(await framesOf(env, uid)).includes(u.frame)) { kept.frame = u.frame; set.frame = ''; }
    for (const k of ['avatar', 'banner']) {
      if (!String(u[k] || '').startsWith('s/') || !env.CLIPS) continue;
      const o = await env.CLIPS.get(u[k]).catch(() => null); if (!o || !/gif/.test((o.httpMetadata && o.httpMetadata.contentType) || '')) continue;
      const st = gifStill(new Uint8Array(await o.arrayBuffer())); if (!st) continue;
      const key = `s/i/${uid}/${k}-${rnd(6)}`; await env.CLIPS.put(key, st, { httpMetadata: { contentType: 'image/gif' } });
      await env.DB.prepare('INSERT INTO media (key, uid, size, created) VALUES (?, ?, ?, ?)').bind(key, uid, st.length, now()).run();
      kept[k] = { still: key, was: u[k] }; set[k] = key;
    }
  }
  // a picture changed by the player in this very moment is left alone
  for (const k of Object.keys(set)) await env.DB.prepare(`UPDATE users SET ${k} = ? WHERE id = ? AND COALESCE(${k}, '') = ?`).bind(set[k], uid, u[k] || '').run();
  await env.DB.prepare('UPDATE users SET pro_kept = ? WHERE id = ?').bind(Object.keys(kept).length ? JSON.stringify(kept) : '', uid).run();
  if (!on) await push(env, uid, 'team', { ar: ['Qumrh Pro', 'انتهى Qumrh Pro في حسابك. يمكنك الاشتراك مرة أخرى في أي وقت.'], en: ['Qumrh Pro', 'Qumrh Pro has ended on your account. You can subscribe again at any time.'], tag: 'pro', data: { kind: 'proend' } }).catch(() => {});
  else await (await quietFor(env, uid))().catch(() => {});
  nudge(uid, { t: 'me' });
  return true;
}
/** A short mark that changes whenever something about the account changed that its apps should show: Pro, role, permissions, name, picture, level. */
export async function sigOf(env, uid) {
  const u = await env.DB.prepare('SELECT pro_until, pro_off, pro_rev, role, perms, verified, handle, name, avatar, banner, frame, frames, nfx, accent, private, xp FROM users WHERE id = ?').bind(uid).first(); if (!u) return '';
  const s = JSON.stringify([proOnOf(u), u.pro_rev || 0, u.role || '', u.perms || '', u.verified ? 1 : 0, u.handle, u.name, u.avatar || '', u.banner || '', u.frame || '', u.frames || '', u.nfx || '', u.accent || '', u.private ? 1 : 0, levelOf(u.xp).level]);
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length.toString(36);
}
/** What the apps ask every little while: is this sign-in still good, did Pro or anything else about the account change. */
async function lookAt(env, uid) {
  let u = await env.DB.prepare('SELECT pro_until, pro_off, pro_rev, pro_live FROM users WHERE id = ?').bind(uid).first();
  if (u && proOnOf(u) !== !!Number(u.pro_live || 0)) await proSync(env, uid).catch(() => {});
  return { rev: Number((u && u.pro_rev) || 0), active: !!(u && proOnOf(u)), until: Number((u && u.pro_until) || 0), off: !!(u && u.pro_off), sig: await sigOf(env, uid) };
}
// 1.3.11 the owner's own badges (level, Pro colour, trophy) set by hand in the panel; kept a minute between requests
let OWNERB = { at: 0, v: {} };
async function ownerBadges(env) { if (Date.now() - OWNERB.at > 60000) { try { OWNERB = { at: Date.now(), v: (await sget(env)).ownerBadges || {} }; } catch { OWNERB.at = Date.now(); } } return OWNERB.v; }
// the Pro badge: since when (its colour follows), or the owner's own pick
const PRO_TIERS = ['rec', 'clip', 'replay', 'spotlight', 'montage', 'director', 'legend', 'timeless'];
const proBadge = (u) => { const since = proSinceOf(u); if (!since && !(u && u.id === OWNER_ID && OWNERB.v.proTier)) return {}; return u.id === OWNER_ID && OWNERB.v.proTier ? { proSince: since, proTier: OWNERB.v.proTier } : { proSince: since }; };
const lvObj = (uid, xp) => (uid === OWNER_ID && OWNERB.v.lv ? { level: OWNERB.v.lv, xp: lvStart(OWNERB.v.lv), from: lvStart(OWNERB.v.lv), to: lvStart(OWNERB.v.lv + 1) } : levelOf(xp));
const obLv = (uid, xp) => (uid === OWNER_ID && OWNERB.v.lv ? OWNERB.v.lv : levelOf(xp).level);
// «dev» = the developer's gold, only for that role; nothing picked is a plain name for everyone
const nfxOk = (fx, xp, uid, proUntil, role) => (fx === 'dev' ? (role === 'dev' ? fx : '') : fx && NFX[fx] && (uid === OWNER_ID || isPro(proUntil) || levelOf(xp).level >= NFX[fx]) ? fx : '');
const dayOf = (t = now()) => new Date(t).toISOString().slice(0, 10);
const weekStart = (t = now()) => { const d = new Date(t); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.getTime(); };
const seasonOf = (t = now()) => { const d = new Date(t), q = Math.floor(d.getUTCMonth() / 3); return { id: `s${d.getUTCFullYear()}q${q + 1}`, n: (d.getUTCFullYear() - 2026) * 4 + q - 2, from: Date.UTC(d.getUTCFullYear(), q * 3, 1), to: Date.UTC(d.getUTCFullYear(), q * 3 + 3, 1) }; };
function weekChallenges(ws) {
  const keys = Object.keys(CHAL); let h = Math.floor(ws / 864e5); const out = [];
  // 1.4.4 fix: the number sequence can get stuck on fewer than 3 different challenges (it did for the week of 21 Dec 2026 and
  // hung every request that checks achievements) — after a few hundred tries the rest are taken in order
  for (let i = 0; out.length < 3; i++) {
    if (i > 400) { for (const k of keys) if (out.length < 3 && !out.includes(k)) out.push(k); break; }
    h = (h * 1103515245 + 12345) % 2147483648; const k = keys[h % keys.length]; if (!out.includes(k)) out.push(k);
  }
  return out;
}
// the numbers an account's achievements and challenges are measured on
async function achStats(env, uid) {
  const ws = weekStart(), q = (sql, ...b) => env.DB.prepare(sql).bind(...b).first().catch(() => null);
  const [po, fo, co, acts, days, wPost, wLikes, wCom, wRx, wTag, wPlay, wEdit, wViews, inv] = await Promise.all([
    q("SELECT COUNT(*) n, COALESCE(SUM(likes),0) l, COALESCE(SUM(views),0) v, COUNT(DISTINCT CASE WHEN COALESCE(game,'') <> '' THEN lower(game) END) g FROM posts WHERE uid = ?", uid),
    q('SELECT COUNT(*) n FROM follows WHERE b = ?', uid), q('SELECT COUNT(*) n FROM comments WHERE uid = ?', uid),
    env.DB.prepare('SELECT kind, COUNT(*) n FROM acts WHERE uid = ? GROUP BY kind').bind(uid).all().catch(() => ({ results: [] })),
    env.DB.prepare("SELECT day FROM acts WHERE uid = ? AND kind = 'play' ORDER BY day").bind(uid).all().catch(() => ({ results: [] })),
    q('SELECT COUNT(*) n FROM posts WHERE uid = ? AND created >= ?', uid, ws),
    q('SELECT COUNT(*) n FROM likes l JOIN posts p ON p.id = l.pid WHERE p.uid = ? AND l.created >= ? AND l.uid <> ?', uid, ws, uid),
    q('SELECT COUNT(*) n FROM comments WHERE uid = ? AND created >= ?', uid, ws), q('SELECT COUNT(*) n FROM reactions WHERE uid = ? AND created >= ?', uid, ws),
    q("SELECT COUNT(*) n FROM posts WHERE uid = ? AND created >= ? AND title LIKE '%#%'", uid, ws),
    q("SELECT COUNT(*) n FROM acts WHERE uid = ? AND kind = 'play' AND day >= ?", uid, dayOf(ws)), q("SELECT COUNT(*) n FROM acts WHERE uid = ? AND kind = 'edit' AND day >= ?", uid, dayOf(ws)),
    q('SELECT COUNT(*) n FROM views v JOIN posts p ON p.id = v.pid WHERE p.uid = ? AND v.created >= ?', uid, ws),
    q("SELECT (SELECT COUNT(*) FROM users WHERE invited_by = ?) n, (SELECT CASE WHEN COALESCE(invited_by, '') <> '' THEN 1 ELSE 0 END FROM users WHERE id = ?) me", uid, uid),
  ]);
  const act = {}; for (const r of (acts && acts.results) || []) act[r.kind] = r.n;
  // the longest run of days in a row with a game played
  let best = 0, run = 0, prev = 0; for (const r of (days && days.results) || []) { const t = Date.parse(r.day + 'T00:00:00Z'); run = prev && t - prev === 864e5 ? run + 1 : 1; prev = t; best = Math.max(best, run); }
  return { posts: po ? po.n : 0, likes: po ? po.l : 0, views: po ? po.v : 0, games: po ? po.g : 0, followers: fo ? fo.n : 0, comments: co ? co.n : 0, streak: best,
    act_montage: act.montage || 0, act_vertical: act.vertical || 0, act_edit: act.edit || 0, invites: inv ? inv.n : 0, invited: inv ? inv.me : 0,
    week: { post3: wPost ? wPost.n : 0, likes20: wLikes ? wLikes.n : 0, comment5: wCom ? wCom.n : 0, react10: wRx ? wRx.n : 0, tag1: wTag ? wTag.n : 0, play3: wPlay ? wPlay.n : 0, edit1: wEdit ? wEdit.n : 0, views100: wViews ? wViews.n : 0 } };
}
// how many players have each achievement (kept a few minutes: it changes slowly)
let rare = null, rareAt = 0;
async function rarity(env) {
  if (rare && now() - rareAt < 10 * 60e3) return rare;
  const [tot, rows] = await Promise.all([env.DB.prepare('SELECT COUNT(*) n FROM users WHERE COALESCE(banned,0) = 0').first().catch(() => null), env.DB.prepare('SELECT id, COUNT(*) n FROM ach GROUP BY id').all().catch(() => ({ results: [] }))]);
  const all = Math.max(1, tot ? tot.n : 1), r = {}; for (const x of rows.results || []) r[x.id] = Math.round((x.n / all) * 1000) / 10;
  rare = r; rareAt = now(); return r;
}
// new achievements and finished challenges are written (with a notification) when they happen; returns what is new
export async function achCheck(env, uid) {
  if (!uid) return { fresh: [] };
  const st = await achStats(env, uid), have = new Set(((await env.DB.prepare('SELECT id FROM ach WHERE uid = ?').bind(uid).all().catch(() => ({ results: [] }))).results || []).map((x) => x.id));
  { const o = await env.DB.prepare('SELECT ach_off FROM users WHERE id = ?').bind(uid).first().catch(() => null); for (const k of String((o && o.ach_off) || '').split(',').filter(Boolean)) have.add(k); } // taken away by the owner: not given back
  const fresh = [], put = [];
  for (const a of ACH) if ((st[a.k] || 0) >= a.n && !have.has(a.id)) { fresh.push(a.id); put.push(env.DB.prepare('INSERT OR IGNORE INTO ach (uid, id, at) VALUES (?, ?, ?)').bind(uid, a.id, now()), env.DB.prepare('INSERT INTO notes (id, uid, actor, kind, post, body, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(rnd(12), uid, uid, 'ach', '', a.id, now())); }
  const ws = weekStart(), wk = dayOf(ws), done = new Set(((await env.DB.prepare('SELECT id FROM chal WHERE uid = ? AND week = ?').bind(uid, wk).all().catch(() => ({ results: [] }))).results || []).map((x) => x.id));
  for (const k of weekChallenges(ws)) if (st.week[k] >= CHAL[k].n && !done.has(k)) { fresh.push('chal:' + k); put.push(env.DB.prepare('INSERT OR IGNORE INTO chal (uid, week, id, at) VALUES (?, ?, ?, ?)').bind(uid, wk, k, now()), env.DB.prepare('UPDATE users SET xp = COALESCE(xp, 0) + ? WHERE id = ?').bind(CHAL[k].xp, uid)); }
  if (put.length) await env.DB.batch(put).catch(() => {});
  // the season's badge: enough weekly challenges inside these three months
  const se = seasonOf();
  if (!have.has(se.id)) { const c = await env.DB.prepare('SELECT COUNT(*) n FROM chal WHERE uid = ? AND at >= ? AND at < ?').bind(uid, se.from, se.to).first().catch(() => null); if (c && c.n >= SEASON_NEED) { fresh.push(se.id); await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO ach (uid, id, at) VALUES (?, ?, ?)').bind(uid, se.id, now()), env.DB.prepare('INSERT INTO notes (id, uid, actor, kind, post, body, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(rnd(12), uid, uid, 'ach', '', se.id, now())]).catch(() => {}); } }
  if (fresh.length) rare = null;
  return { fresh, st };
}
// the whole picture for one account (its own page shows progress; someone else's shows what is earned)
export async function achOf(env, uid, mine) {
  const [got, rr, u] = await Promise.all([env.DB.prepare('SELECT id, at FROM ach WHERE uid = ?').bind(uid).all().catch(() => ({ results: [] })), rarity(env), env.DB.prepare('SELECT xp, showcase, nfx, pro_until, role FROM users WHERE id = ?').bind(uid).first().catch(() => null)]);
  const at = new Map((got.results || []).map((x) => [x.id, x.at])), st = mine ? await achStats(env, uid) : null;
  const list = ACH.map((a) => ({ id: a.id, tier: a.tier, need: a.n, have: st ? Math.min(a.n, st[a.k] || 0) : undefined, got: at.has(a.id), at: at.get(a.id) || 0, rare: rr[a.id] || 0 }));
  const seasons = [...at.keys()].filter((k) => /^s\d{4}q\d$/.test(k)).sort().map((k) => ({ id: k, n: (Number(k.slice(1, 5)) - 2026) * 4 + Number(k.slice(6)) - 3, at: at.get(k), rare: rr[k] || 0 }));
  let sc = {}; try { sc = JSON.parse((u && u.showcase) || '{}') || {}; } catch {}
  const out = { list, seasons, showcase: { ach: (Array.isArray(sc.ach) ? sc.ach : []).filter((k) => at.has(k)).slice(0, 3), post: typeof sc.post === 'string' ? sc.post : '' }, nfx: nfxOk(u && u.nfx, u && u.xp, uid, u && u.pro_until, u && u.role) };
  if (mine) {
    const ws = weekStart(), wk = dayOf(ws), se = seasonOf();
    const [done, sn] = await Promise.all([env.DB.prepare('SELECT id FROM chal WHERE uid = ? AND week = ?').bind(uid, wk).all().catch(() => ({ results: [] })), env.DB.prepare('SELECT COUNT(*) n FROM chal WHERE uid = ? AND at >= ? AND at < ?').bind(uid, se.from, se.to).first().catch(() => null)]);
    const dn = new Set((done.results || []).map((x) => x.id));
    out.week = { ends: ws + 7 * 864e5, list: weekChallenges(ws).map((k) => ({ id: k, need: CHAL[k].n, have: Math.min(CHAL[k].n, st.week[k] || 0), xp: CHAL[k].xp, done: dn.has(k) })) };
    out.season = { id: se.id, n: se.n, ends: se.to, done: sn ? sn.n : 0, need: SEASON_NEED, got: at.has(se.id) };
    const lv = levelOf(u && u.xp).level; out.nfxOpen = Object.keys(NFX).filter((k) => uid === OWNER_ID || isPro(u && u.pro_until) || lv >= NFX[k]); out.nfxNeed = NFX;
  }
  return out;
}
// ---------------- hashtags (#clutch, #ضحك …) written in a clip's title ----------------
export const tagsOf = (title) => [...new Set([...String(title || '').matchAll(/#([\p{L}\p{N}_]{2,30})/gu)].map((x) => x[1].toLowerCase()))].slice(0, 8);
async function setTags(env, pid, title, created) {
  const t = tagsOf(title);
  await env.DB.prepare('DELETE FROM post_tags WHERE pid = ?').bind(pid).run().catch(() => {});
  for (const tag of t) await env.DB.prepare('INSERT OR IGNORE INTO post_tags (pid, tag, created) VALUES (?, ?, ?)').bind(pid, tag, created || now()).run().catch(() => {});
}
// ---------------- levels: points (XP) for posting and for what people do with your clips ----------------
export const XP = { post: 20, like: 2, comment: 3, comment_out: 1, react: 1 };
// level L starts at 50·L·(L−1) points: 1 → 0, 2 → 100, 3 → 300, 5 → 1000, 10 → 4500, 20 → 19000
const lvStart = (l) => 50 * l * (l - 1);
export function levelOf(xp) { xp = Math.max(0, Number(xp) || 0); let l = 1; while (lvStart(l + 1) <= xp && l < 999) l++; return { level: l, xp, from: lvStart(l), to: lvStart(l + 1) }; }
const addXp = (env, uid, n) => (uid && n ? env.DB.prepare('UPDATE users SET xp = MAX(0, COALESCE(xp, 0) + ?) WHERE id = ?').bind(n, uid).run().catch(() => {}) : null);
// ---------------- avatar frames: opened by level, by trophy, or given by the owner ----------------
export const FRAMES = { ember: { lv: 5 }, gold: { tr: 10 }, neon: { lv: 10 }, rewind: { tr: 50 }, aurora: { lv: 20 }, royal: { tr: 100 }, inferno: { lv: 35 }, legend: { tr: 500 }, staff: { team: 1 }, founder: { gift: 1 }, og: { gift: 1 } };
async function framesOf(env, uid) {
  const u = await env.DB.prepare('SELECT xp, role, frames, pro_until FROM users WHERE id = ?').bind(uid).first(); if (!u) return [];
  if (uid === OWNER_ID) return Object.keys(FRAMES);
  const gift = new Set(String(u.frames || '').split(',').filter(Boolean));
  // Pro: every frame opened by level or trophy; the given ones (Founder, Early one) stay only for who was given them
  if (isPro(u.pro_until)) return Object.keys(FRAMES).filter((k) => (FRAMES[k].team ? u.role === 'team' || u.role === 'dev' : FRAMES[k].gift ? gift.has(k) : true));
  const lv = levelOf(u.xp).level, tr = await trophiesOf(env, uid), got = new Set(tr.list.filter((x) => x.got).map((x) => x.level));
  return Object.keys(FRAMES).filter((k) => { const f = FRAMES[k]; return gift.has(k) || (f.lv && lv >= f.lv) || (f.tr && got.has(f.tr)) || (f.team && (u.role === 'team' || u.role === 'dev')); });
}
// ---------------- block / mute: a = the one who blocks or mutes, b = the other account ----------------
const idq = (v) => String(v || '').replace(/[^A-Za-z0-9]/g, '');
// accounts hidden from this viewer: the ones they blocked or muted, and the ones who blocked them
const hideU = (uid, col) => { const v = idq(uid); return v ? ` AND NOT EXISTS(SELECT 1 FROM blocks k WHERE (k.a = '${v}' AND k.b = ${col}) OR (k.kind = 'block' AND k.a = ${col} AND k.b = '${v}'))` : ''; };
const blockedBetween = async (env, a, b) => !!(a && b && a !== b && (await env.DB.prepare("SELECT 1 x FROM blocks WHERE kind = 'block' AND ((a = ? AND b = ?) OR (a = ? AND b = ?))").bind(a, b, b, a).first()));
// what the viewer did to each clip (liked, saved)
const mineCols = (uid) => { const v = idq(uid); return v ? `, EXISTS(SELECT 1 FROM likes l WHERE l.pid = p.id AND l.uid = '${v}') liked, EXISTS(SELECT 1 FROM saves sv WHERE sv.pid = p.id AND sv.uid = '${v}') saved` : ''; };
// quick reactions (like Discord): counts are kept on the clip; which ones the viewer picked is looked up for a whole page at once
export const REACTS = ['fire', 'lol', 'wow', 'skull'];
const rxParse = (s) => { let o = {}; try { o = JSON.parse(s || '{}') || {}; } catch {} const r = {}; for (const e of REACTS) if (o[e] > 0) r[e] = o[e]; return r; };
async function withRx(env, uid, list) {
  if (!uid || !list.length) return list;
  const ids = list.map((x) => idq(x.id)).filter(Boolean); if (!ids.length) return list;
  const { results } = await env.DB.prepare(`SELECT pid, e FROM reactions WHERE uid = ? AND pid IN (${ids.map(() => '?').join(',')})`).bind(uid, ...ids).all();
  const m = new Map(); for (const r of results || []) { if (!m.has(r.pid)) m.set(r.pid, []); m.get(r.pid).push(r.e); }
  for (const x of list) x.myRx = m.get(x.id) || [];
  return list;
}
async function trophiesOf(env, uid) {
  const [c, t, o] = await Promise.all([env.DB.prepare('SELECT COUNT(*) n FROM posts WHERE uid = ?').bind(uid).first(), env.DB.prepare('SELECT level, at FROM trophies WHERE uid = ?').bind(uid).all(), env.DB.prepare('SELECT tr_off FROM users WHERE id = ?').bind(uid).first().catch(() => null)]);
  const off = new Set(String((o && o.tr_off) || '').split(',').filter(Boolean).map(Number));
  const at = new Map((t.results || []).map((x) => [x.level, x.at]));
  const clips = c ? c.n : 0;
  // a trophy stays once earned, even if clips are deleted later
  const own = uid === OWNER_ID && OWNERB.v.trophy ? Number(OWNERB.v.trophy) : 0; // the owner's own pick in the panel
  return { clips, list: TROPHIES.map((lv) => ({ level: lv, got: own ? lv <= own : at.has(lv) || (clips >= lv && !off.has(lv)), at: own && lv <= own ? at.get(lv) || 1 : at.get(lv) || 0 })) };
}
// handles: players pick a-z 0-9 . _ (3-20); the owner can set anything (Arabic, one letter, a number...)
const ownerHandle = (h) => String(h || '').normalize('NFC').replace(/[\u0000-\u001f\u007f\/\\?#%&+@\s<>"'`]/g, '').slice(0, 30);
let ready = false;
const DM_RX = ['❤️', '😂', '😮', '😢', '🔥', '👍'];
/** Messages as one side sees them: the words, the message they answer (a short piece of it), and the reactions. */
async function dmOut(env, uid, pair, rows) {
  const ids = [...new Set(rows.map((x) => x.re).filter(Boolean))], q = {};
  if (ids.length) for (const x of ((await env.DB.prepare(`SELECT id, sender, body, gone FROM dms WHERE pair = ? AND id IN (${ids.map(() => '?').join(',')})`).bind(pair, ...ids).all()).results || [])) q[x.id] = x;
  return rows.map((x) => {
    if (x.gone) return { id: x.id, gone: true };
    const o = { id: x.id, body: x.body, created: x.created, mine: x.sender === uid, seen: !!x.seen };
    if (x.re) { const a = q[x.re]; o.re = a && !a.gone ? { id: a.id, body: String(a.body).slice(0, 140), mine: a.sender === uid } : { id: x.re, gone: true }; }
    const my = x.sender === uid ? x.rs : x.rr, his = x.sender === uid ? x.rr : x.rs; if (my) o.my = my; if (his) o.his = his;
    return o;
  });
}
// the tables are checked once per schema version, not on every cold start (that was ~50 database calls before the
// first answer, which made the panel and tickets slow to open). Change SCHEMA_V whenever the schema below changes.
const SCHEMA_V = '1.5.4-apple'; // 1.4.7: private accounts (follow requests), clips that are not public open only with their own key
async function schema(env) {
  if (ready) return;
  try { const r = await env.DB.prepare("SELECT v FROM meta WHERE k = 'schema'").first(); if (r && r.v === SCHEMA_V) { ready = true; return; } } catch {}
  const q = [
    `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, provider TEXT, pid TEXT, handle TEXT UNIQUE, name TEXT, bio TEXT DEFAULT '', avatar TEXT DEFAULT '', banner TEXT DEFAULT '', accent TEXT DEFAULT '', created INTEGER, UNIQUE(provider, pid))`,
    `CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, uid TEXT, created INTEGER)`,
    `CREATE TABLE IF NOT EXISTS auth_states (state TEXT PRIMARY KEY, created INTEGER, token TEXT)`,
    `CREATE TABLE IF NOT EXISTS posts (id TEXT PRIMARY KEY, uid TEXT, title TEXT, game TEXT, vkey TEXT, tkey TEXT, w INTEGER, h INTEGER, dur INTEGER, size INTEGER, views INTEGER DEFAULT 0, likes INTEGER DEFAULT 0, comments INTEGER DEFAULT 0, created INTEGER)`,
    `CREATE INDEX IF NOT EXISTS posts_created ON posts (created)`,
    `CREATE INDEX IF NOT EXISTS posts_uid ON posts (uid, created)`,
    `CREATE TABLE IF NOT EXISTS likes (pid TEXT, uid TEXT, created INTEGER, PRIMARY KEY (pid, uid))`,
    `CREATE TABLE IF NOT EXISTS comments (id TEXT PRIMARY KEY, pid TEXT, uid TEXT, body TEXT, created INTEGER)`,
    `CREATE INDEX IF NOT EXISTS comments_pid ON comments (pid, created)`,
    `CREATE TABLE IF NOT EXISTS follows (a TEXT, b TEXT, created INTEGER, PRIMARY KEY (a, b))`,
    `CREATE INDEX IF NOT EXISTS follows_b ON follows (b)`,
    `CREATE TABLE IF NOT EXISTS media (key TEXT PRIMARY KEY, uid TEXT, size INTEGER, created INTEGER)`,
    `CREATE TABLE IF NOT EXISTS bans (provider TEXT, pid TEXT, email TEXT, reason TEXT, created INTEGER, PRIMARY KEY (provider, pid))`,
    `CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, kind TEXT, target TEXT, post TEXT, uid TEXT, reason TEXT, created INTEGER, status TEXT DEFAULT 'open')`,
    `CREATE INDEX IF NOT EXISTS reports_status ON reports (status, created)`,
    `CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY, uid TEXT, actor TEXT, kind TEXT, post TEXT, body TEXT, created INTEGER, seen INTEGER DEFAULT 0)`,
    `CREATE INDEX IF NOT EXISTS notes_uid ON notes (uid, created)`,
    `CREATE TABLE IF NOT EXISTS game_icons (name TEXT PRIMARY KEY, key TEXT, created INTEGER)`,
    `CREATE TABLE IF NOT EXISTS tickets (id TEXT PRIMARY KEY, uid TEXT, kind TEXT, subject TEXT, status TEXT DEFAULT 'open', logs TEXT DEFAULT '', info TEXT DEFAULT '', created INTEGER, updated INTEGER)`,
    `CREATE INDEX IF NOT EXISTS tickets_status ON tickets (status, updated)`,
    `CREATE INDEX IF NOT EXISTS tickets_uid ON tickets (uid, updated)`,
    `CREATE TABLE IF NOT EXISTS ticket_msgs (id TEXT PRIMARY KEY, tid TEXT, uid TEXT, staff INTEGER DEFAULT 0, body TEXT, created INTEGER)`,
    `CREATE INDEX IF NOT EXISTS ticket_msgs_tid ON ticket_msgs (tid, created)`,
    `CREATE TABLE IF NOT EXISTS game_meta2 (key TEXT PRIMARY KEY, name TEXT, ok INTEGER, cover TEXT, logo INTEGER DEFAULT 0, c1 TEXT DEFAULT '', c2 TEXT DEFAULT '', text TEXT DEFAULT '', checked INTEGER)`,
    `CREATE TABLE IF NOT EXISTS identities (provider TEXT, pid TEXT, uid TEXT, email TEXT, created INTEGER, PRIMARY KEY (provider, pid))`,
    `CREATE INDEX IF NOT EXISTS identities_uid ON identities (uid)`,
    `CREATE TABLE IF NOT EXISTS s_settings (k TEXT PRIMARY KEY, v TEXT)`,
    `CREATE TABLE IF NOT EXISTS email_codes (uid TEXT PRIMARY KEY, hash TEXT, exp INTEGER, tries INTEGER DEFAULT 0, sent INTEGER)`,
    `CREATE TABLE IF NOT EXISTS activity (day INTEGER, uid TEXT, PRIMARY KEY (day, uid))`,
    `CREATE TABLE IF NOT EXISTS game_follows (uid TEXT, game TEXT, created INTEGER, PRIMARY KEY (uid, game))`,
    `CREATE INDEX IF NOT EXISTS game_follows_g ON game_follows (game)`,
    `CREATE TABLE IF NOT EXISTS views (pid TEXT, viewer TEXT, created INTEGER, PRIMARY KEY (pid, viewer))`,
    `CREATE TABLE IF NOT EXISTS passwords (uid TEXT PRIMARY KEY, hash TEXT, salt TEXT, created INTEGER)`,
    `CREATE TABLE IF NOT EXISTS login_fail (k TEXT PRIMARY KEY, n INTEGER, t INTEGER)`,
  ];
  await env.DB.batch(q.map((s) => env.DB.prepare(s)));
  await env.DB.prepare('ALTER TABLE users ADD COLUMN email_ok INTEGER DEFAULT 1').run().catch(() => {}); // accounts made before 1.2.4 count as confirmed
  await env.DB.prepare('ALTER TABLE users ADD COLUMN mail_ok INTEGER DEFAULT 0').run().catch(() => {}); // 1.5.2: when this account's e-mail was really proven (0 = never)
  for (const c of ["mail TEXT DEFAULT ''", "link TEXT DEFAULT ''"]) await env.DB.prepare(`ALTER TABLE email_codes ADD COLUMN ${c}`).run().catch(() => {});
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS act_in (code TEXT PRIMARY KEY, uid TEXT, exp INTEGER)').run().catch(() => {}); // activation by a mail the player sends us
  for (const c of ['email TEXT DEFAULT \'\'', 'verified INTEGER DEFAULT 0', 'handle_changed INTEGER DEFAULT 0', 'banned INTEGER DEFAULT 0', 'ban_reason TEXT DEFAULT \'\'', 'role TEXT DEFAULT \'\'', 'links TEXT DEFAULT \'\'', 'pinned TEXT DEFAULT \'\''])
    await env.DB.prepare(`ALTER TABLE users ADD COLUMN ${c}`).run().catch(() => {});
  await env.DB.prepare('ALTER TABLE auth_states ADD COLUMN link_uid TEXT').run().catch(() => {});
  await env.DB.prepare('ALTER TABLE comments ADD COLUMN reply_to TEXT').run().catch(() => {});
  await env.DB.prepare("ALTER TABLE ticket_msgs ADD COLUMN img TEXT DEFAULT ''").run().catch(() => {}); // a picture in a ticket (pictures only)
  // 1.3.4: tickets that came by e-mail to support@qumrh.com (the sender, their private follow-up key, the last mail id)
  for (const c of ["email TEXT DEFAULT ''", "ename TEXT DEFAULT ''", "ekey TEXT DEFAULT ''", "emsg TEXT DEFAULT ''"])
    await env.DB.prepare(`ALTER TABLE tickets ADD COLUMN ${c}`).run().catch(() => {});
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS tickets_email ON tickets (email, updated)').run().catch(() => {});
  await env.DB.prepare("ALTER TABLE posts ADD COLUMN vis TEXT DEFAULT 'public'").run().catch(() => {}); // who can see a clip: public / followers / private
  await env.DB.prepare("ALTER TABLE users ADD COLUMN perms TEXT DEFAULT ''").run().catch(() => {}); // what the owner allowed this account (see PERMS)
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS audit (id TEXT PRIMARY KEY, at INTEGER, actor TEXT, action TEXT, target TEXT, detail TEXT, ip TEXT)').run().catch(() => {});
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS audit_at ON audit (at)').run().catch(() => {});
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS trophies (uid TEXT, level INTEGER, at INTEGER, PRIMARY KEY (uid, level))').run().catch(() => {});
  // 1.2.9: blocking / muting, saved clips, quick reactions, levels (XP) and avatar frames
  for (const q of ['CREATE TABLE IF NOT EXISTS blocks (a TEXT, b TEXT, kind TEXT, created INTEGER, PRIMARY KEY (a, b, kind))', 'CREATE INDEX IF NOT EXISTS blocks_b ON blocks (b)',
    'CREATE TABLE IF NOT EXISTS saves (uid TEXT, pid TEXT, created INTEGER, PRIMARY KEY (uid, pid))', 'CREATE INDEX IF NOT EXISTS saves_p ON saves (pid)',
    'CREATE TABLE IF NOT EXISTS reactions (pid TEXT, uid TEXT, e TEXT, created INTEGER, PRIMARY KEY (pid, uid, e))'])
    await env.DB.prepare(q).run().catch(() => {});
  for (const c of ["users ADD COLUMN xp INTEGER DEFAULT 0", "users ADD COLUMN frame TEXT DEFAULT ''", "users ADD COLUMN frames TEXT DEFAULT ''", "posts ADD COLUMN rx TEXT DEFAULT ''", 'users ADD COLUMN hide_fol INTEGER DEFAULT 0', "posts ADD COLUMN pin_cid TEXT DEFAULT ''", "users ADD COLUMN fol_label TEXT DEFAULT ''", 'users ADD COLUMN hide_fwg INTEGER DEFAULT 0', 'users ADD COLUMN hide_rep INTEGER DEFAULT 0', 'users ADD COLUMN hide_ach INTEGER DEFAULT 0'])
    await env.DB.prepare('ALTER TABLE ' + c).run().catch(() => {});
  // 1.3.0: reposts, verification requests, game IDs on profiles
  for (const q of ['CREATE TABLE IF NOT EXISTS reposts (uid TEXT, pid TEXT, body TEXT, created INTEGER, PRIMARY KEY (uid, pid))', 'CREATE INDEX IF NOT EXISTS reposts_p ON reposts (pid)', 'CREATE INDEX IF NOT EXISTS reposts_u ON reposts (uid, created)',
    'CREATE TABLE IF NOT EXISTS verify_req (uid TEXT PRIMARY KEY, note TEXT, created INTEGER, status TEXT DEFAULT \'wait\', done INTEGER)'])
    await env.DB.prepare(q).run().catch(() => {});
  await env.DB.prepare("ALTER TABLE users ADD COLUMN gids TEXT DEFAULT ''").run().catch(() => {});
  // 1.4.4: direct messages between players (who may write to you: everyone / people you follow / nobody)
  for (const q of ['CREATE TABLE IF NOT EXISTS dms (id TEXT PRIMARY KEY, pair TEXT, sender TEXT, recip TEXT, body TEXT, created INTEGER, seen INTEGER DEFAULT 0)',
    'CREATE INDEX IF NOT EXISTS dms_pair ON dms (pair, created)', 'CREATE INDEX IF NOT EXISTS dms_recip ON dms (recip, seen)',
    'CREATE TABLE IF NOT EXISTS dm_hidden (uid TEXT, pair TEXT, at INTEGER, PRIMARY KEY (uid, pair))'])
    await env.DB.prepare(q).run().catch(() => {});
  await env.DB.prepare("ALTER TABLE users ADD COLUMN dm_mode TEXT DEFAULT 'all'").run().catch(() => {});
  // 1.5.0: accounts follow what happens to them by themselves. pro_live = what Pro opened is in place (moving pictures, frames);
  // pro_kept = what was put aside when it ended, to come back with it; ban_at = banned under the rule that takes the clips too;
  // kicked = sign-ins that were ended by a ban (as hashes), so their app can say why
  if (await env.DB.prepare('ALTER TABLE users ADD COLUMN pro_live INTEGER DEFAULT 0').run().then(() => true, () => false)) await env.DB.prepare('UPDATE users SET pro_live = 1 WHERE COALESCE(pro_until, 0) > 0').run().catch(() => {});
  for (const c of ["pro_kept TEXT DEFAULT ''", 'ban_at INTEGER DEFAULT 0', "hero TEXT DEFAULT ''"]) await env.DB.prepare('ALTER TABLE users ADD COLUMN ' + c).run().catch(() => {});
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS kicked (token TEXT PRIMARY KEY, reason TEXT DEFAULT '', at INTEGER)").run().catch(() => {});
  // 1.4.12: answering one message (re), a reaction from each side (rs = who wrote it, rr = who got it), and taking a message back
  // (gone: its words are removed at once, the empty line stays a week so both sides see that it left). chg = when any of these happened
  for (const c of ["re TEXT DEFAULT ''", "rs TEXT DEFAULT ''", "rr TEXT DEFAULT ''", 'gone INTEGER DEFAULT 0', 'chg INTEGER DEFAULT 0']) await env.DB.prepare('ALTER TABLE dms ADD COLUMN ' + c).run().catch(() => {});
  // 1.4.4: a clip can answer another clip (reply_to = that post); invites now give both a week of Pro (counted per inviter)
  await env.DB.prepare("ALTER TABLE posts ADD COLUMN reply_to TEXT DEFAULT ''").run().catch(() => {});
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS posts_reply ON posts (reply_to)').run().catch(() => {});
  await env.DB.prepare('ALTER TABLE users ADD COLUMN inv_pro INTEGER DEFAULT 0').run().catch(() => {});
  // 1.3.2: your Discord channels (webhooks) follow your account to every PC you sign in on
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS user_hooks (uid TEXT PRIMARY KEY, data TEXT, updated INTEGER)').run().catch(() => {});
  // 1.3.7: achievements (one row per account and achievement), what the app reports (played today, made a montage…),
  // weekly challenges done, the profile's showcase and the name effect picked
  for (const q of ['CREATE TABLE IF NOT EXISTS ach (uid TEXT, id TEXT, at INTEGER, PRIMARY KEY (uid, id))', 'CREATE INDEX IF NOT EXISTS ach_id ON ach (id)',
    'CREATE TABLE IF NOT EXISTS acts (uid TEXT, kind TEXT, day TEXT, PRIMARY KEY (uid, kind, day))',
    'CREATE TABLE IF NOT EXISTS chal (uid TEXT, week TEXT, id TEXT, at INTEGER, PRIMARY KEY (uid, week, id))'])
    await env.DB.prepare(q).run().catch(() => {});
  for (const c of ["users ADD COLUMN showcase TEXT DEFAULT ''", "users ADD COLUMN nfx TEXT DEFAULT ''"]) await env.DB.prepare('ALTER TABLE ' + c).run().catch(() => {});
  // 1.3.8: Qumrh Pro (until when, where it came from, which plan) and the Pro cloud (clips kept until the player deletes them)
  for (const c of ["users ADD COLUMN pro_until INTEGER DEFAULT 0", "users ADD COLUMN pro_src TEXT DEFAULT ''", "users ADD COLUMN pro_plan TEXT DEFAULT ''",
    "clips ADD COLUMN uid TEXT DEFAULT ''", "clips ADD COLUMN keep INTEGER DEFAULT 0", "clips ADD COLUMN pend TEXT DEFAULT ''"]) await env.DB.prepare('ALTER TABLE ' + c).run().catch(() => {});
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS clips_uid ON clips (uid, keep)').run().catch(() => {});
  // 1.3.9: the owner can switch Pro off for anyone (pro_off) and every change bumps pro_rev so the app hears it within seconds;
  // Pro codes the owner makes (how many days, how many accounts may use each) and who used which
  for (const c of ["users ADD COLUMN pro_off INTEGER DEFAULT 0", "users ADD COLUMN pro_rev INTEGER DEFAULT 0"]) await env.DB.prepare('ALTER TABLE ' + c).run().catch(() => {});
  // 1.3.11: since when an account has Pro (its badge changes colour the longer it stays) and posts kept in full quality (Pro: up to 4K,
  // counted in the owner's own cloud, never removed to make room)
  for (const c of ["users ADD COLUMN pro_since INTEGER DEFAULT 0", "posts ADD COLUMN hq INTEGER DEFAULT 0", "users ADD COLUMN ach_off TEXT DEFAULT ''", "users ADD COLUMN tr_off TEXT DEFAULT ''"]) await env.DB.prepare('ALTER TABLE ' + c).run().catch(() => {});
  // members from before: since their first code, else from now (the join date can be set by hand, so it is not used)
  await env.DB.prepare("UPDATE users SET pro_since = COALESCE((SELECT MIN(r.created) FROM pro_redeems r WHERE r.uid = users.id), ?) WHERE pro_until > ? AND COALESCE(pro_since, 0) < ?").bind(now(), now(), Date.UTC(2026, 0, 1)).run().catch(() => {});
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS pro_codes (code TEXT PRIMARY KEY, days REAL NOT NULL, uses INTEGER DEFAULT 1, used INTEGER DEFAULT 0, expires INTEGER DEFAULT 0, note TEXT DEFAULT \'\', created INTEGER, active INTEGER DEFAULT 1)').run().catch(() => {});
  // 1.4.9: which account a Store subscription belongs to (one subscription, one account), and what is needed to ask Microsoft about it again
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS pro_store (rid TEXT PRIMARY KEY, uid TEXT, skey TEXT DEFAULT \'\', key_at INTEGER DEFAULT 0, base INTEGER DEFAULT 0, checked INTEGER DEFAULT 0, created INTEGER)').run().catch(() => {});
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS pro_store_uid ON pro_store (uid)').run().catch(() => {});
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS pro_redeems (code TEXT, uid TEXT, created INTEGER, PRIMARY KEY (code, uid))').run().catch(() => {});
  // 1.3.7: invites (each account's code, who invited whom), crash reports the player agreed to send, YouTube / TikTok connections waiting for the app
  for (const c of ["users ADD COLUMN invite TEXT DEFAULT ''", "users ADD COLUMN invited_by TEXT DEFAULT ''"]) await env.DB.prepare('ALTER TABLE ' + c).run().catch(() => {});
  for (const q of ['CREATE INDEX IF NOT EXISTS users_invite ON users (invite)', 'CREATE INDEX IF NOT EXISTS users_invby ON users (invited_by)',
    "CREATE TABLE IF NOT EXISTS crashes (id TEXT PRIMARY KEY, created INTEGER, version TEXT, kind TEXT, msg TEXT, sig TEXT, info TEXT, log TEXT, uid TEXT DEFAULT '', ip TEXT DEFAULT '', status TEXT DEFAULT 'new')",
    'CREATE INDEX IF NOT EXISTS crashes_c ON crashes (created)', 'CREATE INDEX IF NOT EXISTS crashes_s ON crashes (sig)',
    'CREATE TABLE IF NOT EXISTS link_states (state TEXT PRIMARY KEY, created INTEGER, kind TEXT, data TEXT)'])
    await env.DB.prepare(q).run().catch(() => {});
  // hashtags: one row per clip and tag (from the clip's title)
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS post_tags (pid TEXT, tag TEXT, created INTEGER, PRIMARY KEY (pid, tag))').run().catch(() => {});
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS post_tags_t ON post_tags (tag, created)').run().catch(() => {});
  if (!(await env.DB.prepare("SELECT v FROM meta WHERE k = 'tags_fill'").first().catch(() => null))) {
    const { results } = await env.DB.prepare("SELECT id, title, created FROM posts WHERE title LIKE '%#%'").all().catch(() => ({ results: [] }));
    for (const r of results || []) await setTags(env, r.id, r.title, r.created);
    await env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('tags_fill', '1')").run().catch(() => {});
  }
  // the Qumrh Team rank gets the new "delete comments" right once (the owner can take it away later)
  if (!(await env.DB.prepare("SELECT v FROM meta WHERE k = 'team_delc'").first().catch(() => null))) {
    const r = await env.DB.prepare("SELECT v FROM s_settings WHERE k = 'team_perms'").first().catch(() => null);
    if (r && !permList(r.v).includes('delete_comments')) await env.DB.prepare("UPDATE s_settings SET v = ? WHERE k = 'team_perms'").bind([...permList(r.v), 'delete_comments'].join(',')).run().catch(() => {});
    await env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('team_delc', '1')").run().catch(() => {});
  }
  // the points everyone already earned before levels existed (once)
  if (!(await env.DB.prepare("SELECT v FROM meta WHERE k = 'xp_fill'").first().catch(() => null))) {
    await env.DB.prepare('UPDATE users SET xp = (SELECT COUNT(*) * 20 + COALESCE(SUM(likes), 0) * 2 + COALESCE(SUM(comments), 0) * 3 FROM posts WHERE posts.uid = users.id) + (SELECT COUNT(*) FROM comments c WHERE c.uid = users.id)').run().catch(() => {});
    await env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('xp_fill', '1')").run().catch(() => {});
  }
  // 1.4.7: private accounts. vis0 = what a clip was before its account became private (it goes back to it afterwards);
  // mkey = the key in the address of a clip that is not public (the file never opens without it)
  for (const c of ["users ADD COLUMN private INTEGER DEFAULT 0", "posts ADD COLUMN vis0 TEXT DEFAULT ''", "posts ADD COLUMN mkey TEXT DEFAULT ''"]) await env.DB.prepare('ALTER TABLE ' + c).run().catch(() => {});
  for (const q of ['CREATE TABLE IF NOT EXISTS follow_req (a TEXT, b TEXT, created INTEGER, PRIMARY KEY (a, b))', 'CREATE INDEX IF NOT EXISTS follow_req_b ON follow_req (b, created)',
    "UPDATE posts SET mkey = lower(hex(randomblob(12))) WHERE COALESCE(vis, 'public') IN ('followers', 'private') AND COALESCE(mkey, '') = ''"]) await env.DB.prepare(q).run().catch(() => {});
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS tickets_st ON tickets (status, updated)').run().catch(() => {});
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS tickets_uid ON tickets (uid, updated)').run().catch(() => {});
  // every account's own sign-in becomes its first identity (Google or Discord); more can be linked later
  await env.DB.prepare('INSERT OR IGNORE INTO identities (provider, pid, uid, email, created) SELECT provider, pid, id, email, created FROM users').run().catch(() => {});
  // the owner's account is marked as the developer of Qumrh (can be changed from the admin panel)
  await env.DB.prepare("UPDATE users SET role = 'dev' WHERE id = 'X6t3gn9eXyfw' AND (role IS NULL OR role = '')").run().catch(() => {});
  await pcSchema(env); // 1.4.10: the PC library in the phone app
  await phoneSchema(env); // phone app 1.1.0
  await playSchema(env);
  await appleSchema(env);
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)').run();
  await env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('schema', ?)").bind(SCHEMA_V).run();
  ready = true;
}

// ---------------- community settings (set from the control panel) ----------------
const DEFAULTS = { filter: true, perMinute: 5, announce: null };
async function sget(env) { const r = await env.DB.prepare("SELECT v FROM s_settings WHERE k = 'main'").first(); try { return { ...DEFAULTS, ...(r ? JSON.parse(r.v) : {}) }; } catch { return { ...DEFAULTS }; } }
async function sput(env, patch) { const v = { ...(await sget(env)), ...patch }; await env.DB.prepare("INSERT OR REPLACE INTO s_settings (k, v) VALUES ('main', ?)").bind(JSON.stringify(v)).run(); return v; }

// ---------------- sign in ----------------
const PROVIDERS = {
  google: {
    auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token', scope: 'openid email profile',
    id: (e) => e.GOOGLE_CLIENT_ID, secret: (e) => e.GOOGLE_CLIENT_SECRET,
    async me(at) { const r = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: 'Bearer ' + at } }); const u = await r.json(); return { pid: u.sub, name: u.name || (u.email || '').split('@')[0], avatar: u.picture || '', hint: (u.email || '').split('@')[0], email: u.email || '' }; },
  },
  discord: {
    auth: 'https://discord.com/oauth2/authorize', token: 'https://discord.com/api/oauth2/token', scope: 'identify email',
    id: (e) => e.DISCORD_CLIENT_ID, secret: (e) => e.DISCORD_CLIENT_SECRET,
    async me(at) { const r = await fetch('https://discord.com/api/users/@me', { headers: { authorization: 'Bearer ' + at } }); const u = await r.json(); return { pid: u.id, name: u.global_name || u.username, avatar: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=256` : '', hint: u.username, email: u.email || '' }; },
  },
};

async function uniqueHandle(env, hint) {
  let base = String(hint || 'player').toLowerCase().replace(/[^a-z0-9_.]/g, '').replace(/^\.+|\.+$/g, '').slice(0, 20) || 'player';
  while (base.length < 3) base += '_';
  for (let i = 0; i < 20; i++) {
    const h = i ? base.slice(0, 16) + Math.floor(Math.random() * 900 + 100) : base;
    if (!(await env.DB.prepare('SELECT 1 FROM users WHERE handle = ?').bind(h).first())) return h;
  }
  return 'p' + rnd(9).toLowerCase();
}

function donePage(ok, msg, state) {
  const app = /^qapp/.test(state || ''); // started from the phone app: the page closes itself and the app comes back
  return new Response(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Qumrh</title>
<style>@font-face{font-family:Q;src:url(/fonts/alexandria.woff) format('woff');font-weight:100 900;font-display:swap}html,body{margin:0;height:100%;color:#f5f5f7;font:16px/1.7 Q,'Segoe UI',system-ui,sans-serif}body{display:grid;place-items:center;padding:0 14px;box-sizing:border-box;background:linear-gradient(180deg,rgba(24,10,6,.25),#170b08 92%),#170b08 url(/m/run-end.webp) center 30%/cover no-repeat fixed}
.c{text-align:center;max-width:440px;padding:42px 30px 36px;border-radius:44px 44px 14px 44px;background:rgba(12,10,10,.9)}.i{width:84px;height:84px;margin:0 auto 22px;border-radius:50% 50% 12px 50%;display:grid;place-items:center;background:${ok ? '#ffc93c' : '#28282f'};color:${ok ? '#17120a' : '#ffc93c'};font-size:38px;font-weight:800}
h1{font-size:24px;line-height:1.5;margin:0 0 8px}p{margin:0;color:#bdbec5}</style></head><body><div class="c"><div class="i">${ok ? '✓' : '!'}</div><h1>${ok ? 'You are signed in · تم تسجيل الدخول' : 'Sign in failed · تعذّر تسجيل الدخول'}</h1><p>${esc(msg)}</p>${app ? '<p style="margin-top:22px"><a href="qumrh-auth://done" style="display:inline-block;background:#ffc93c;color:#141005;font-weight:700;text-decoration:none;padding:13px 26px;border-radius:12px">Back to Qumrh · العودة إلى Qumrh</a></p>' : ''}</div>
${app ? `<script>${ok ? "location.replace('qumrh-auth://done')" : ''}</script>` : ok ? '<script>setTimeout(()=>{try{window.close()}catch(e){}},1500)</script>' : ''}</body></html>`, { status: ok ? 200 : 400, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

// Google and Discord only accept return addresses that were registered with them: each has its own (OAUTH_GOOGLE / OAUTH_DISCORD),
// sign-in starts on any of our addresses and comes back there
const backTo = (env, prov, url) => `${env['OAUTH_' + prov.toUpperCase()] || env.OAUTH_ORIGIN || url.origin}/auth/${prov}/callback`;
async function authStart(env, prov, url) {
  const P = PROVIDERS[prov]; if (!P || !P.id(env)) return J({ error: 'provider not set up' }, 400);
  const state = clean(url.searchParams.get('s'), 64);
  if (!/^[A-Za-z0-9]{24,64}$/.test(state)) return J({ error: 'bad state' }, 400);
  const had = await env.DB.prepare('SELECT link_uid FROM auth_states WHERE state = ?').bind(state).first();
  if (!had || !had.link_uid) await env.DB.prepare('INSERT OR REPLACE INTO auth_states (state, created, token) VALUES (?, ?, NULL)').bind(state, now()).run();
  const q = new URLSearchParams({ client_id: P.id(env), redirect_uri: backTo(env, prov, url), response_type: 'code', scope: P.scope, state, prompt: prov === 'google' ? 'select_account' : 'consent' });
  return Response.redirect(`${P.auth}?${q}`, 302);
}

/** The account of a Google or Discord player (made on the first sign-in) and a new sign-in key for it. */
async function enter(env, prov, me, ban, idn) {
  let u = idn ? await env.DB.prepare('SELECT id, banned, ban_reason FROM users WHERE id = ?').bind(idn.uid).first() : null;
  if (ban || (u && u.banned)) return { ban: (ban && ban.reason) || (u && u.ban_reason) || '' };
  if (!u) {
    const id = rnd(12), handle = await uniqueHandle(env, me.hint);
    await env.DB.batch([
      env.DB.prepare('INSERT INTO users (id, provider, pid, handle, name, avatar, created, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, prov, String(me.pid), handle, clean(me.name, 40) || handle, me.avatar, now(), clean(me.email, 120)),
      env.DB.prepare('INSERT OR REPLACE INTO identities (provider, pid, uid, email, created) VALUES (?, ?, ?, ?, ?)').bind(prov, String(me.pid), id, clean(me.email, 120), now()),
    ]);
    u = { id }; logIt(env, null, id, 'signup', id, prov);
  } else if (me.email) await env.DB.prepare("UPDATE users SET email = ? WHERE id = ? AND (email IS NULL OR email = '')").bind(clean(me.email, 120), u.id).run();
  logIt(env, null, u.id, 'login', u.id, prov);
  const token = rnd(40);
  await env.DB.prepare('INSERT INTO sessions (token, uid, created, via) VALUES (?, ?, ?, ?)').bind(await tokHash(token), u.id, now(), prov).run();
  return { token, uid: u.id };
}

// 1.4.10 the phone's own Google account picker (no web page): Google signs a note saying who it is; its signature, its age and that it
// was made for Qumrh are all checked here before anyone is let in.
let GKEYS = { at: 0, keys: [] };
const unb64 = (x) => Uint8Array.from(atob(x.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function googleNote(env, jwt) {
  try {
    const [h, b, sig] = String(jwt).split('.'); const head = JSON.parse(new TextDecoder().decode(unb64(h))), x = JSON.parse(new TextDecoder().decode(unb64(b)));
    if (head.alg !== 'RS256') return null;
    let k = GKEYS.keys.find((y) => y.kid === head.kid);
    if (!k || now() - GKEYS.at > 6 * 3600e3) { const r = await fetch('https://www.googleapis.com/oauth2/v3/certs'); GKEYS = { at: now(), keys: (await r.json()).keys || [] }; k = GKEYS.keys.find((y) => y.kid === head.kid); }
    if (!k) return null;
    const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: k.n, e: k.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64(sig), new TextEncoder().encode(`${h}.${b}`)))) return null;
    if (!['accounts.google.com', 'https://accounts.google.com'].includes(x.iss) || x.aud !== env.GOOGLE_CLIENT_ID || !x.sub) return null;
    if (Number(x.exp) * 1000 < now() - 60e3 || Number(x.iat) * 1000 > now() + 300e3) return null;
    return { pid: String(x.sub), name: x.name || String(x.email || '').split('@')[0], avatar: x.picture || '', hint: String(x.email || '').split('@')[0], email: x.email_verified ? x.email || '' : '' };
  } catch { return null; }
}
async function googleToken(env, req) {
  const b = await req.json().catch(() => ({})), me = await googleNote(env, b.idToken); if (!me) return J({ error: 'google refused' }, 401);
  const ban = await env.DB.prepare("SELECT reason FROM bans WHERE (provider = 'google' AND pid = ?) OR (email != '' AND email = ?)").bind(me.pid, clean(me.email, 120) || '-').first();
  const idn = await env.DB.prepare("SELECT uid FROM identities WHERE provider = 'google' AND pid = ?").bind(me.pid).first();
  const r = await enter(env, 'google', me, ban, idn); if (r.ban !== undefined) return J({ error: 'banned', reason: r.ban }, 403);
  return J({ token: r.token, me: await meOf(env, r.uid) });
}
/** "Continue with Apple" on the iPhone. With a session it links Apple to that account instead. */
async function appleToken(env, req, uid, origin) {
  if (!appleOn(env)) return J({ error: 'provider not set up' }, 400);
  const b = await req.json().catch(() => ({})), me = await appleNote(env, b.idToken, String(b.nonce || '')); if (!me) return J({ error: 'apple refused' }, 401);
  me.name = clean(b.name, 40); me.hint = clean(b.name, 20) || (me.email && !/privaterelay/.test(me.email) ? me.email.split('@')[0] : '') || 'player'; me.avatar = '';
  const ban = await env.DB.prepare("SELECT reason FROM bans WHERE (provider = 'apple' AND pid = ?) OR (email != '' AND email = ?)").bind(me.pid, clean(me.email, 120) || '-').first();
  const idn = await env.DB.prepare("SELECT uid FROM identities WHERE provider = 'apple' AND pid = ?").bind(me.pid).first();
  if (uid) {
    if (ban) return J({ error: 'banned' }, 403);
    if (idn && idn.uid !== uid) return J({ error: 'linked elsewhere' }, 409);
    await env.DB.prepare('INSERT OR REPLACE INTO identities (provider, pid, uid, email, created) VALUES (?, ?, ?, ?, ?)').bind('apple', me.pid, uid, clean(me.email, 120), now()).run();
    await appleKeep(env, uid, b.code).catch(() => {});
    return J({ linked: true, me: await meFull(env, uid, origin) });
  }
  const r = await enter(env, 'apple', me, ban, idn); if (r.ban !== undefined) return J({ error: 'banned', reason: r.ban }, 403);
  await appleKeep(env, r.uid, b.code).catch(() => {});
  return J({ token: r.token, me: await meOf(env, r.uid) });
}

async function authCallback(env, prov, url) {
  const state0 = url.searchParams.get('state') || '', done = (ok, msg) => donePage(ok, msg, state0);
  const P = PROVIDERS[prov]; if (!P) return done(false, 'Unknown provider');
  const state = url.searchParams.get('state') || '', code = url.searchParams.get('code') || '';
  const st = await env.DB.prepare('SELECT created, link_uid FROM auth_states WHERE state = ?').bind(state).first();
  if (!st || now() - st.created > 15 * 60e3 || !code) return done(false, 'This sign-in link expired. Try again from Qumrh.');
  const tr = await fetch(P.token, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: P.id(env), client_secret: P.secret(env), grant_type: 'authorization_code', code, redirect_uri: backTo(env, prov, url) }) });
  const tj = await tr.json().catch(() => ({}));
  if (!tj.access_token) return done(false, 'The provider did not accept the sign-in.');
  const me = await P.me(tj.access_token);
  if (!me.pid) return done(false, 'Could not read your account.');
  const ban = await env.DB.prepare('SELECT reason FROM bans WHERE (provider = ? AND pid = ?) OR (email != \'\' AND email = ?)').bind(prov, String(me.pid), clean(me.email, 120) || '-').first();
  const idn = await env.DB.prepare('SELECT uid FROM identities WHERE provider = ? AND pid = ?').bind(prov, String(me.pid)).first();
  // linking a second sign-in (Google or Discord) to an account that is already signed in
  if (st.link_uid) {
    if (ban) return done(false, 'This account is banned. هذا الحساب محظور.');
    if (idn && idn.uid !== st.link_uid) return done(false, 'This ' + prov + ' account already belongs to another Qumrh account. Delete that account first, or use another one. هذا الحساب مرتبط بحساب Qumrh آخر.');
    await env.DB.batch([
      env.DB.prepare('INSERT OR REPLACE INTO identities (provider, pid, uid, email, created) VALUES (?, ?, ?, ?, ?)').bind(prov, String(me.pid), st.link_uid, clean(me.email, 120), now()),
      env.DB.prepare("UPDATE auth_states SET token = 'linked' WHERE state = ?").bind(state),
    ]);
    return done(true, 'Linked. You can sign in with it from now on. تم الربط، ويمكنك الدخول به من الآن.');
  }
  const r = await enter(env, prov, me, ban, idn); if (r.ban !== undefined) return done(false, 'This account is banned from the Qumrh community. هذا الحساب محظور من مجتمع Qumrh.' + (r.ban ? ' — ' + r.ban : ''));
  await env.DB.prepare('UPDATE auth_states SET token = ? WHERE state = ?').bind(r.token, state).run();
  return done(true, 'You can go back to Qumrh now. يمكنك العودة إلى Qumrh الآن.');
}

async function authPoll(env, url) {
  const state = url.searchParams.get('s') || '';
  const r = await env.DB.prepare('SELECT token FROM auth_states WHERE state = ?').bind(state).first();
  if (!r) return J({ error: 'expired' }, 404);
  if (!r.token) return J({ waiting: true });
  if (r.token === 'linked') { await env.DB.prepare('DELETE FROM auth_states WHERE state = ?').bind(state).run(); return J({ linked: true }); }
  await env.DB.prepare('DELETE FROM auth_states WHERE state = ?').bind(state).run();
  const ss = await env.DB.prepare('SELECT uid FROM sessions WHERE token IN (?, ?)').bind(await tokHash(r.token), r.token).first();
  return J({ token: r.token, me: ss ? await meOf(env, ss.uid) : null });
}

// sign-in tokens are stored only as a hash (a copy of the database can't be used to sign in); old plain ones are upgraded on use
async function tokHash(t) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('qumrh-session:' + t)); return 'h' + [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
async function who(env, req) {
  const h = req.headers.get('authorization') || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!t || t.length > 200) return null;
  const th = await tokHash(t);
  const s = await env.DB.prepare('SELECT s.uid, s.token, s.via, s.created FROM sessions s JOIN users u ON u.id = s.uid WHERE s.token IN (?, ?) AND COALESCE(u.banned, 0) = 0').bind(th, t).first();
  // a key for sending one clip while the app is closed (the phone keeps it on disk until then): good for that only, for two days
  if (s && s.via === 'up' && (now() - Number(s.created) > 2 * 864e5 || !(req.method === 'POST' && /\/api\/s\/posts(\?|$)/.test(req.url)) && !(req.method === 'PUT' && /\/api\/s\/cloud\/[A-Za-z0-9]+\/part\/\d+$/.test(req.url)))) return null;
  if (s && s.token === t) await env.DB.prepare('UPDATE sessions SET token = ? WHERE token = ?').bind(th, t).run().catch(() => {});
  if (s) seen(env, s.uid);
  return s ? s.uid : null;
}
// who used Qumrh today (signed-in players): one row per player per day, written at most once a day per player
const SEEN = new Map();
function seen(env, uid) {
  const d = Math.floor(Date.now() / 864e5); if (SEEN.get(uid) === d) return;
  if (SEEN.size > 20000) SEEN.clear(); SEEN.set(uid, d);
  env.DB.prepare('INSERT OR IGNORE INTO activity (day, uid) VALUES (?, ?)').bind(d, uid).run().catch(() => SEEN.delete(uid));
}
// ready-made answers for tickets (shared by the team, editable in the panel)
const CANNED_DEFAULT = [
  { id: 'black', title: 'شاشة سوداء', body: 'أهلًا {name}، شكرًا لتواصلك معنا.\nإذا ظهرت اللقطة سوداء فجرّب ما يلي:\n1. من الإعدادات ← التسجيل، غيّر المصدر إلى «الشاشة كاملة».\n2. إذا كانت اللعبة تعمل بوضع ملء الشاشة الحصري، اجعلها «ملء الشاشة بلا حدود» (Borderless).\n3. أعد تشغيل Qumrh بعد التغيير.\nإن استمرت المشكلة أرسل لنا السجلات من صفحة المساعدة وسنتابع معك.',
    title_en: 'Black screen', body_en: 'Hi {name}, thanks for reaching out.\nIf your clip shows black, try this:\n1. In Settings → Recording, change the source to "Whole screen".\n2. If the game runs in exclusive full screen, switch it to borderless full screen.\n3. Restart Qumrh after the change.\nIf it still happens, send us your logs from the Help page and we will follow up.' },
  { id: 'sound', title: 'لا يوجد صوت', body: 'أهلًا {name}،\nتأكد من أن جهاز الصوت الصحيح مختار في الإعدادات ← الصوت (السماعات والميكروفون)، ثم سجّل لقطة تجريبية.\nإذا كنت تستخدم سماعة USB أو كارت صوت خارجي فاختره بالاسم بدل «الافتراضي».\nإن لم يُحل الأمر أرسل السجلات من صفحة المساعدة.',
    title_en: 'No sound', body_en: 'Hi {name},\nMake sure the right sound devices are picked in Settings → Audio (speakers and microphone), then record a test clip.\nIf you use a USB headset or an external sound card, pick it by name instead of "Default".\nIf that doesn’t fix it, send your logs from the Help page.' },
  { id: 'capture', title: 'كارت الالتقاط', body: 'أهلًا {name}،\nلكارت الالتقاط: أغلق أي برنامج آخر يستخدم الكارت (برامج البث أو الكاميرا)، ثم افتح Qumrh ← المصدر ← كارت الالتقاط واختره من جديد.\nإذا ظهرت الصورة بلا صوت فاختر صوت الكارت يدويًا من نفس القائمة.',
    title_en: 'Capture card', body_en: 'Hi {name},\nFor your capture card: close any other app using it (streaming or camera apps), then open Qumrh → Source → Capture card and pick it again.\nIf the picture shows without sound, pick the card’s audio by hand in the same list.' },
  { id: 'lag', title: 'بطء أو تقطيع', body: 'أهلًا {name}،\nلتخفيف الضغط على جهازك: من الإعدادات ← التسجيل اختر جودة 1080p و60 إطارًا أو أقل، وتأكد أن الترميز على كارت الشاشة (NVIDIA / AMD / Intel) وليس على المعالج.\nويمكنك تفعيل «التسجيل أثناء اللعب فقط».',
    title_en: 'Lag or stutter', body_en: 'Hi {name},\nTo ease the load on your PC: in Settings → Recording pick 1080p at 60 fps or lower, and make sure encoding runs on your graphics card (NVIDIA / AMD / Intel), not the processor.\nYou can also turn on "Record only while playing".' },
  { id: 'logs', title: 'طلب السجلات', body: 'أهلًا {name}،\nحتى نعرف السبب بدقة، افتح Qumrh ← المساعدة ← «أرسل السجلات» وأضفها إلى هذه التذكرة. لا تحتوي السجلات على أي كلمات مرور أو بيانات خاصة.',
    title_en: 'Ask for logs', body_en: 'Hi {name},\nSo we can find the exact cause, open Qumrh → Help → "Send logs" and add them to this ticket. Logs never contain passwords or private data.' },
  { id: 'update', title: 'حدّث التطبيق', body: 'أهلًا {name}،\nتم إصلاح هذه المشكلة في آخر إصدار من Qumrh. حدّث التطبيق من الإعدادات ← حول، أو حمّله من جديد من الموقع، ثم أخبرنا بالنتيجة.',
    title_en: 'Update the app', body_en: 'Hi {name},\nThis is fixed in the latest version of Qumrh. Update from Settings → About, or download it again from the website, then let us know how it goes.' },
  { id: 'done', title: 'تم الحل', body: 'سعداء بأن المشكلة حُلّت يا {name}! إذا احتجت أي شيء آخر افتح تذكرة جديدة في أي وقت. لعب ممتع 🎮',
    title_en: 'Solved', body_en: 'Glad it’s sorted, {name}! If you need anything else, open a new ticket any time. Have fun 🎮' }
];
// the answer every new ticket gets at once, in the player's language
const TICKET_ACK = {
  ar: 'شكرًا لك! وصلتنا تذكرتك رقم #{id}، وسيرد عليك فريق Qumrh هنا في أقرب وقت (عادةً خلال 24 ساعة). سيصلك إشعار عند الرد.',
  en: 'Thanks! We got your ticket #{id}. The Qumrh Team will answer here as soon as we can (usually within 24 hours). You’ll get a notification when we reply.'
};
async function canned(env) {
  const r = await env.DB.prepare("SELECT v FROM s_settings WHERE k = 'canned'").first(); let a = null; try { a = r ? JSON.parse(r.v) : null; } catch {}
  if (!Array.isArray(a)) return CANNED_DEFAULT;
  // lists saved before replies had English: the built-in ones get their English back
  return a.map((x) => { const d = CANNED_DEFAULT.find((y) => y.id === x.id); return d && !x.body_en ? { ...x, title_en: d.title_en, body_en: d.body_en } : x; });
}

// ---------------- shapes ----------------
const media = (origin, key) => (!key ? '' : /^https?:/.test(key) ? key : `${origin}/m/${key}`);
// a clip's file or picture: one that is not public carries its key
const pmedia = (origin, p, key) => (key && p.mkey && (p.vis === 'followers' || p.vis === 'private') && !/^https?:/.test(key) ? `${media(origin, key)}?k=${p.mkey}` : media(origin, key));
async function meOf(env, uid) {
  const u = await env.DB.prepare('SELECT id, handle, name, bio, avatar, banner, accent, created, verified, handle_changed, role, links, gids, pinned, hero, xp, frame, hide_fol, fol_label, hide_fwg, hide_rep, hide_ach, nfx, pro_until, pro_since, pro_off, pro_rev, pro_src, pro_plan, private FROM users WHERE id = ?').bind(uid).first();
  return u;
}
async function meFull(env, uid, origin) {
  const u = await meOf(env, uid); const ids = await env.DB.prepare('SELECT provider, email FROM identities WHERE uid = ?').bind(uid).all();
  const pm = await permsOf(env, uid), panel = PANEL_PERMS.some((k) => pm.has(k));
  const rq = u.private ? await env.DB.prepare('SELECT COUNT(*) n FROM follow_req WHERE b = ?').bind(uid).first() : null;
  return { ...userOut(u, origin), activate: await needsAct(env, uid), private: !!u.private, requests: rq ? rq.n : 0, nfx: nfxOk(u.nfx, u.xp, uid, u.pro_until, u.role), sig: await sigOf(env, uid), proInfo: { active: !u.pro_off && isPro(u.pro_until), until: Number(u.pro_until || 0), src: u.pro_src || '', plan: u.pro_plan || '', off: !!u.pro_off, rev: Number(u.pro_rev || 0), since: proSinceOf(u), life: Number(u.pro_until || 0) >= PRO_LIFE }, level: lvObj(uid, u.xp), framesOpen: await framesOf(env, uid), hideFollowers: !!u.hide_fol, followersLabel: u.fol_label || '', hideFollowing: !!u.hide_fwg, hideReposts: !!u.hide_rep, hideAch: !!u.hide_ach, owner: uid === OWNER_ID, staff: uid === OWNER_ID ? 'owner' : panel ? 'team' : '', perms: [...pm], identities: (ids.results || []).map((x) => ({ provider: x.provider, email: x.email || '' })) };
}
function userOut(u, origin) {
  return u && { id: u.id, handle: u.handle, name: u.name, bio: u.bio || '', avatar: media(origin, u.avatar), banner: media(origin, u.banner), accent: u.accent || '', created: u.created, verified: !!u.verified, handleChanged: u.handle_changed || 0, role: u.role || '', links: parseLinks(u.links), gids: gidsParse(u.gids), pinned: u.pinned || '', hero: u.hero === 'cover' ? 'cover' : '', frame: FRAMES[u.frame] ? u.frame : '', lv: obLv(u.id, u.xp), pro: isPro(u.pro_until), ...proBadge(u) };
}
const LINK_KINDS = { youtube: /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i, twitch: /^https:\/\/(www\.)?twitch\.tv\//i, tiktok: /^https:\/\/(www\.)?tiktok\.com\//i, x: /^https:\/\/(www\.)?(x|twitter)\.com\//i, instagram: /^https:\/\/(www\.)?instagram\.com\//i, kick: /^https:\/\/(www\.)?kick\.com\//i, discord: /^https:\/\/(www\.)?(discord\.gg|discord\.com\/invite)\//i };
function parseLinks(s) { try { const o = JSON.parse(s || '{}'); const r = {}; for (const k in LINK_KINDS) if (typeof o[k] === 'string' && LINK_KINDS[k].test(o[k])) r[k] = o[k]; return r; } catch { return {}; } }
// game accounts shown on a profile (as text with a copy button): Riot ID, Steam, Epic, PlayStation, Xbox
export const GAME_IDS = ['riot', 'steam', 'epic', 'psn', 'xbox'];
const gidsParse = (s) => { let o = {}; try { o = JSON.parse(s || '{}') || {}; } catch {} const r = {}; for (const k of GAME_IDS) if (typeof o[k] === 'string' && o[k]) r[k] = o[k].slice(0, 40); return r; };
const gidsClean = (b) => { const r = {}; if (!b || typeof b !== 'object') return r; for (const k of GAME_IDS) { const v = clean(String(b[k] || ''), 40); if (v) r[k] = v; } return r; };
function cleanLinks(b) {
  const r = {}; if (!b || typeof b !== 'object') return r;
  for (const k in LINK_KINDS) { let v = String(b[k] || '').trim().slice(0, 200); if (!v) continue; if (!/^https?:\/\//i.test(v)) v = 'https://' + v.replace(/^\/+/, ''); v = v.replace(/^http:/i, 'https:'); if (LINK_KINDS[k].test(v)) r[k] = v; else throw new Error('bad link: ' + k); }
  return r;
}
function postOut(p, origin) {
  return { replyTo: p.reply_to && p.rhandle ? { id: p.reply_to, handle: p.rhandle } : null, replies: Number(p.nrep) || 0, id: p.id, title: p.title, game: p.game, video: pmedia(origin, p, p.vkey), thumb: pmedia(origin, p, p.tkey), w: p.w, h: p.h, dur: p.dur, views: p.views, likes: p.likes, comments: p.comments, created: p.created, liked: !!p.liked, saved: !!p.saved, vis: p.vis || 'public', rx: rxParse(p.rx),
    user: { id: p.uid, handle: p.handle, name: p.name, avatar: media(origin, p.avatar), verified: !!p.verified, role: p.role || '', frame: FRAMES[p.frame] ? p.frame : '', lv: obLv(p.uid, p.xp), nfx: nfxOk(p.nfx, p.xp, p.uid, p.pro_until, p.role), pro: isPro(p.pro_until), ...proBadge({ id: p.uid, pro_until: p.pro_until, pro_since: p.pro_since, created: p.ucreated }) } };
}
const POST_COLS = `p.*, u.handle, u.name, u.avatar, u.verified, u.role, u.frame, u.xp, u.nfx, u.pro_until, u.pro_since, u.created ucreated, (SELECT ru.handle FROM posts rp JOIN users ru ON ru.id = rp.uid WHERE rp.id = p.reply_to) rhandle, (SELECT COUNT(*) FROM posts r2 WHERE r2.reply_to = p.id AND r2.vis = 'public') nrep`;
// who can see a clip: everyone (public), anyone with the link (unlisted: never listed anywhere, opens by its link),
// the owner's followers, or only the owner (private)
const VIS = ['public', 'unlisted', 'followers', 'private'];
const PUB = "COALESCE(p.vis, 'public') = 'public'";
const LINKED = "COALESCE(p.vis, 'public') IN ('public', 'unlisted')"; // what a link opens for anyone
// who may see a clip; a scheduled clip (its time is still ahead) is seen only by its owner
// 1.4.7: all = the clip or the profile itself was opened: Qumrh's owner may see it (reports and moderation); lists never use it
const visOk = (uid, byLink, all) => { if (all && uid === OWNER_ID) return '1 = 1'; const v = String(uid || '').replace(/[^A-Za-z0-9]/g, ''); const base = byLink ? LINKED : PUB, t = Date.now();
  return v ? `((${base} OR (p.vis = 'followers' AND EXISTS(SELECT 1 FROM follows f WHERE f.a = '${v}' AND f.b = p.uid))) AND p.created <= ${t} OR p.uid = '${v}')` : `(${base} AND p.created <= ${t})`; };
const seePost = (env, id, uid) => env.DB.prepare(`SELECT p.uid, p.vis FROM posts p WHERE p.id = ? AND ${visOk(uid, true, true)}`).bind(id).first();
// a private account: its public clips become followers' clips (their files get a new key), and go back when it is public again
async function setPrivate(env, uid, on) {
  if (on) await env.DB.batch([
    env.DB.prepare('UPDATE users SET private = 1 WHERE id = ?').bind(uid),
    env.DB.prepare("UPDATE posts SET vis0 = COALESCE(vis, 'public'), vis = 'followers', mkey = lower(hex(randomblob(12))) WHERE uid = ? AND COALESCE(vis, 'public') IN ('public', 'unlisted')").bind(uid)]);
  else {
    const { results } = await env.DB.prepare('SELECT a FROM follow_req WHERE b = ?').bind(uid).all(); // everyone who was waiting is let in
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET private = 0 WHERE id = ?').bind(uid),
      env.DB.prepare("UPDATE posts SET vis = vis0, vis0 = '' WHERE uid = ? AND vis = 'followers' AND COALESCE(vis0, '') IN ('public', 'unlisted')").bind(uid),
      env.DB.prepare('INSERT OR IGNORE INTO follows (a, b, created) SELECT a, b, ? FROM follow_req WHERE b = ?').bind(now(), uid),
      env.DB.prepare('DELETE FROM follow_req WHERE b = ?').bind(uid), env.DB.prepare("DELETE FROM notes WHERE uid = ? AND kind = 'freq'").bind(uid)]);
    for (const r of (results || []).slice(0, 40)) await notify(env, r.a, uid, 'faccept');
  }
  MEDIA_OK.clear();
}
const isPrivate = async (env, id) => !!(await env.DB.prepare('SELECT 1 x FROM users WHERE id = ? AND COALESCE(private, 0) = 1').bind(id).first());
// a private account seen by someone it has not let in
const lockedFor = async (env, u, uid) => !!u.private && u.id !== uid && uid !== OWNER_ID && !(uid && (await env.DB.prepare('SELECT 1 x FROM follows WHERE a = ? AND b = ?').bind(uid, u.id).first()));
const OK_USER = 'COALESCE(u.banned, 0) = 0';
const VIEW_MARKS = [100, 500, 1000, 5000, 10000, 50000, 100000, 1000000];
// someone did something to your clip / your account: one line in your notifications (never for your own actions)
async function notify(env, to, actor, kind, post, body) {
  if (!to || to === actor) return;
  if (actor && (await env.DB.prepare('SELECT 1 x FROM blocks WHERE a = ? AND b = ?').bind(to, actor).first())) return; // blocked or muted: no notice
  if (kind === 'like' || kind === 'follow' || kind === 'react' || kind === 'freq' || kind === 'faccept') { // no repeats when someone likes, unlikes and likes again
    const dup = await env.DB.prepare('SELECT 1 x FROM notes WHERE uid = ? AND actor = ? AND kind = ? AND COALESCE(post, \'\') = ?').bind(to, actor, kind, post || '').first();
    if (dup) return;
  }
  await env.DB.prepare('INSERT INTO notes (id, uid, actor, kind, post, body, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(rnd(12), to, actor, kind, post || '', clean(body, 140), now()).run();
  nudge(to, { t: 'n' });
}

// ---------------- storage cap ----------------
async function used(env) {
  const a = await env.DB.prepare('SELECT COALESCE(SUM(size),0) s FROM posts WHERE COALESCE(hq, 0) = 0').first(); // Pro posts in full quality are counted in their owner's cloud
  const b = await env.DB.prepare('SELECT COALESCE(SUM(size),0) s FROM media').first();
  return Number(a.s) + Number(b.s);
}
async function makeRoom(env, incoming) {
  let total = (await used(env)) + incoming;
  if (total <= CAP) return 0;
  let removed = 0;
  // least-watched, oldest first (likes count 5 views each); never a clip less than a day old unless nothing else is left
  const { results } = await env.DB.prepare('SELECT id, vkey, tkey, size FROM posts WHERE COALESCE(hq, 0) = 0 ORDER BY (created > ?) ASC, (views + likes * 5) ASC, created ASC LIMIT 200').bind(now() - 864e5).all();
  for (const p of results || []) {
    if (total <= FLOOR) break;
    await deletePost(env, p);
    total -= p.size; removed++;
  }
  return removed;
}
async function deletePost(env, p) {
  if (env.CLIPS) { if (p.vkey) await env.CLIPS.delete(p.vkey).catch(() => {}); if (p.tkey) await env.CLIPS.delete(p.tkey).catch(() => {}); }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(p.id),
    env.DB.prepare('DELETE FROM likes WHERE pid = ?').bind(p.id),
    env.DB.prepare('DELETE FROM comments WHERE pid = ?').bind(p.id),
    env.DB.prepare('DELETE FROM saves WHERE pid = ?').bind(p.id),
    env.DB.prepare('DELETE FROM reactions WHERE pid = ?').bind(p.id),
    env.DB.prepare('DELETE FROM post_tags WHERE pid = ?').bind(p.id),
    env.DB.prepare('DELETE FROM reposts WHERE pid = ?').bind(p.id),
  ]);
}

// ---------------- media files (range requests for video seeking) ----------------
// the clip a file belongs to, remembered for half a minute (a video is read in many small pieces): '' = open to everyone, else its key
const MEDIA_OK = new Map();
async function mediaKey(env, key) {
  const m = /^s\/[vt]\/([A-Za-z0-9]+)[.-]/.exec(key); if (!m && !key.startsWith('cloud/')) return '';
  const id = m ? m[1] : key, had = MEDIA_OK.get(id); if (had && Date.now() - had.at < 30000) return had.k;
  const r = await env.DB.prepare(`SELECT vis, mkey FROM posts WHERE ${m ? 'id' : 'vkey'} = ? LIMIT 1`).bind(id).first().catch(() => null);
  const k = r && (r.vis === 'followers' || r.vis === 'private') ? r.mkey || '-' : '';
  if (MEDIA_OK.size > 500) MEDIA_OK.clear(); MEDIA_OK.set(id, { at: Date.now(), k }); return k;
}
async function serveMedia(env, req, key) {
  if (key.startsWith('pc/')) return pcMedia(env, req, key);
  if (!env.CLIPS || key.startsWith('s/logs/')) return new Response('not found', { status: 404 }); // logs are for the team only
  // 1.4.5: a Pro full-quality post keeps its file in the owner's cloud ("cloud/<uid>/<id>.mp4"): it is served only while a post
  // uses it (it used to answer "not found", so the clip showed 0:00 and never played)
  const cloudKey = /^cloud\/[A-Za-z0-9]+\/[A-Za-z0-9]+\.mp4$/.test(key);
  if (!cloudKey && !/^s\/[A-Za-z0-9_\-\/.]+$/.test(key)) return new Response('not found', { status: 404 });
  if (cloudKey && !(await env.DB.prepare('SELECT 1 FROM posts WHERE vkey = ? LIMIT 1').bind(key).first().catch(() => null))) return new Response('not found', { status: 404 });
  const lock = await mediaKey(env, key); if (lock && new URL(req.url).searchParams.get('k') !== lock) return new Response('not found', { status: 404 });
  const cc = lock ? 'private, max-age=86400' : 'public, max-age=31536000, immutable';
  const range = req.headers.get('range');
  let obj;
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    const head = await env.CLIPS.head(key); if (!head) return new Response('not found', { status: 404 });
    const size = head.size, start = m && m[1] ? Number(m[1]) : 0, end = m && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    obj = await env.CLIPS.get(key, { range: { offset: start, length: end - start + 1 } });
    return new Response(obj.body, { status: 206, headers: { 'content-type': head.httpMetadata?.contentType || 'video/mp4', 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(end - start + 1), 'accept-ranges': 'bytes', 'cache-control': cc, 'access-control-allow-origin': '*' } });
  }
  obj = await env.CLIPS.get(key); if (!obj) return new Response('not found', { status: 404 });
  return new Response(obj.body, { headers: { 'content-type': obj.httpMetadata?.contentType || 'application/octet-stream', 'content-length': String(obj.size), 'accept-ranges': 'bytes', 'cache-control': cc, 'access-control-allow-origin': '*' } });
}


// ---------------- username + password accounts ----------------
const b64 = (u8) => btoa(String.fromCharCode(...u8));
async function pwHash(pass, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256);
  return b64(new Uint8Array(bits));
}
const pwOk = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 128;
async function newSession(env, uid) {
  const token = rnd(40);
  await env.DB.prepare('INSERT INTO sessions (token, uid, created) VALUES (?, ?, ?)').bind(await tokHash(token), uid, now()).run();
  return token;
}
// ---------------- confirming the e-mail of a new account (a 6-digit code, sent through Resend) ----------------
// only the key's own characters: a key piped in from a Windows window can carry an invisible mark in front, and then nothing is ever sent
const mailKey = (env) => String(env.RESEND_API_KEY || '').replace(/[^\x21-\x7e]/g, '');
const mailOn = (env) => !!mailKey(env);
const MAIL_FROM = 'Qumrh <account@qumrh.com>';
// who has to activate: 'off' nobody, 'me' only the owner's account (to try it), 'all' everyone. The owner switches it in the control panel.
let ACTM = { at: 0, v: 'off' };
async function actMode(env) {
  if (now() - ACTM.at > 20e3) { const v = (await sget(env)).activation; ACTM = { at: now(), v: ['off', 'me', 'all'].includes(v) ? v : mailOn(env) ? 'me' : 'off' }; }
  return ACTM.v;
}
// 1.5.2 and later (and the site) say who they are; older apps have no activation page and keep the way they know
const newApp = (req) => !!req.headers.get('x-qumrh');
const emailOk = (e) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i.test(e || '');
const maskMail = (e) => { const [a, d] = String(e).split('@'); return (a.length <= 2 ? a[0] + '*' : a.slice(0, 2) + '*'.repeat(Math.min(6, a.length - 2))) + '@' + d; };
async function codeHash(uid, code) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid + ':' + code + ':qumrh')); return b64(new Uint8Array(d)); }
// the language of a mail: what the app said, else the letters of the name, else where the request comes from
const ARAB = new Set('EG SA AE KW QA BH OM YE JO LB SY IQ PS LY TN DZ MA SD MR SO DJ KM'.split(' '));
const mailLang = (req, b, name) => (b && (b.lang === 'ar' || b.lang === 'en') ? b.lang : /[؀-ۿ]/.test(name || '') || ARAB.has((req && req.cf && req.cf.country) || '') ? 'ar' : 'en');
const CODE_MAILS = {
  ar: { act: { subj: 'رمز تفعيل حسابك في Qumrh', title: 'فعّل حسابك', lead: 'اكتب هذا الرمز في Qumrh لتفعيل حسابك:', or: 'أو اضغط هنا بدون كتابة الرمز:', btn: 'تفعيل الحساب' }, done: { subj: 'تم تفعيل حسابك في Qumrh', title: 'تم تفعيل حسابك', lead: 'حسابك جاهز. ارجع إلى Qumrh وانشر لقطاتك وتابع اللاعبين.', btn: 'افتح Qumrh' }, taken: { subj: 'لم يتم تفعيل الحساب', title: 'هذا البريد مستخدم', lead: 'هذا البريد مرتبط بحساب ثاني في Qumrh. ارجع إلى صفحة التفعيل وأرسل الرسالة من بريد مختلف.' }, old: { subj: 'لم يتم تفعيل الحساب', title: 'انتهت صلاحية الرسالة', lead: 'ارجع إلى صفحة التفعيل في Qumrh وافتح رسالة جديدة، ثم أرسلها.' }, reset: { subj: 'رمز تغيير كلمة المرور في Qumrh', title: 'كلمة مرور جديدة', lead: 'اكتب هذا الرمز في Qumrh لاختيار كلمة مرور جديدة:' },
    hi: 'مرحبًا', after: 'الرمز صالح لمدة 30 دقيقة، ولا تشاركه مع أي شخص. فريق Qumrh لن يطلبه منك أبدًا.', ign: 'لم تطلب هذا الرمز؟ تجاهل الرسالة، ولن يتغير شيء.', acc: 'الحساب', team: 'فريق Qumrh', tag: 'الحسابات' },
  en: { act: { subj: 'is your Qumrh activation code', title: 'Activate your account', lead: 'Type this code in Qumrh to activate your account:', or: 'Or press here, no typing:', btn: 'Activate account' }, done: { subj: 'Your Qumrh account is active', title: 'Your account is active', lead: 'You’re all set. Go back to Qumrh to post your clips and follow players.', btn: 'Open Qumrh' }, taken: { subj: 'Account not activated', title: 'This e-mail is already used', lead: 'This address belongs to another Qumrh account. Go back to the activation page and send the message from a different one.' }, old: { subj: 'Account not activated', title: 'This message is too old', lead: 'Go back to the activation page in Qumrh, open a new message and send it.' }, reset: { subj: 'is your Qumrh password code', title: 'A new password', lead: 'Type this code in Qumrh to choose a new password:' },
    hi: 'Hi', after: 'The code works for 30 minutes. Don’t share it with anyone: the Qumrh team will never ask you for it.', ign: 'Didn’t ask for this code? Ignore this e-mail and nothing will change.', acc: 'Account', team: 'The Qumrh team', tag: 'Accounts' },
};
/** the same light design as the support mails (tables and inline styles only, so every mail app shows it) */
function codeDesign(env, { name, handle, code, link, lang, reset, kind }) {
  const T = CODE_MAILS[lang], W = kind ? T[kind] : reset ? T.reset : T.act, rtl = lang === 'ar', dir = rtl ? 'rtl' : 'ltr', al = rtl ? 'right' : 'left';
  const font = rtl ? "Tahoma,'Segoe UI',Arial,sans-serif" : "'Segoe UI',Helvetica,Arial,sans-serif", P = `font:15px/1.75 ${font};color:#3a3d44`;
  if (kind === 'done') link = siteOf(env);
  const subject = code ? `${code} ${W.subj}` : W.subj;
  const html = `<!DOCTYPE html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${hEsc(W.title)}</title></head>
<body style="margin:0;padding:0;background:#eef0f3" dir="${dir}"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${hEsc(W.lead)} ${code || ''}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef0f3"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;text-align:${al}" dir="${dir}">
<tr><td style="background:#1e1f23;padding:22px 32px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-${rtl ? 'left' : 'right'}:12px"><img src="${siteOf(env)}/icon.png" width="36" height="36" alt="Qumrh" style="display:block;border-radius:9px"></td>
<td style="font:700 18px ${font};color:#ffffff">Qumrh <span style="font-weight:400;color:#ffc93c">${T.tag}</span></td></tr></table></td></tr>
<tr><td style="height:4px;background:#ffc93c;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:30px 32px 6px;font:700 24px/1.4 ${font};color:#15161a">${W.title}</td></tr>
<tr><td style="padding:6px 32px 0;${P}">${T.hi}${name ? ` <bdi>${hEsc(name)}</bdi>` : ''}${rtl ? '،' : ','}</td></tr>
<tr><td style="padding:4px 32px 0;${P}">${W.lead}</td></tr>
${code ? `<tr><td style="padding:20px 32px 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" dir="ltr" style="background:#1e1f23;border-radius:14px;padding:20px 8px;font:700 38px/1.2 Consolas,'Courier New',monospace;letter-spacing:10px;text-indent:10px;color:#ffc93c">${code}</td></tr></table></td></tr>` : ''}
${link ? `${W.or ? `<tr><td align="center" style="padding:16px 32px 0;font:14px/1.7 ${font};color:#6b6f77">${W.or}</td></tr>` : ''}
<tr><td align="center" style="padding:${W.or ? 10 : 22}px 32px 4px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#ffc93c;border-radius:12px"><a href="${hEsc(link)}" style="display:inline-block;padding:14px 34px;font:700 16px ${font};color:#1e1f23;text-decoration:none">${W.btn}</a></td></tr></table></td></tr>` : ''}
${code ? `<tr><td style="padding:20px 32px 4px;font:13px/1.8 ${font};color:#6b6f77">${T.after}</td></tr>
<tr><td style="padding:0 32px 28px;font:13px/1.8 ${font};color:#6b6f77">${T.ign}</td></tr>` : '<tr><td style="height:28px;font-size:0;line-height:0">&nbsp;</td></tr>'}
<tr><td style="padding:18px 32px;background:#f6f7f9;border-top:1px solid #e6e8ec;font:12px/1.8 ${font};color:#8a8d93">${handle ? `${T.acc}: <span dir="ltr" style="unicode-bidi:isolate">@${hEsc(handle)}</span><br>` : ''}<span dir="${dir}" style="unicode-bidi:isolate">${T.team}</span>${rtl ? '&#8207;' : ''} · <a href="mailto:${SUPPORT_FROM}" style="color:#8a8d93">${SUPPORT_FROM}</a>${rtl ? '&#8207;' : ''} · <a href="${siteOf(env)}" style="color:#8a8d93">qumrh.com</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = [W.title, '', `${T.hi}${name ? ' ' + name : ''}${rtl ? '،' : ','}`, W.lead, ...(code ? ['', code] : []), ...(link ? ['', ...(W.or ? [W.or] : []), link] : []), ...(code ? ['', T.after, T.ign] : []), '', `— ${T.team}`, SUPPORT_FROM].join('\n');
  return { subject, html, text };
}
// The free mail plan sends 100 a day: activation stops a little earlier, so a lost password can always be recovered that day.
const MAIL_DAY = 98, MAIL_DAY_ACT = 85;
/** A 6-digit code to `opt.mail` (or the account's own e-mail). → { ok } | { wait } | { error: 'mail' | 'mail full' | 'too many' } */
async function sendCode(env, u, reset, opt = {}) {
  const to = opt.mail || u.email, row = await env.DB.prepare('SELECT sent, mail FROM email_codes WHERE uid = ?').bind(u.id).first();
  if (row && now() - row.sent < 55e3 && (row.mail || to) === to) return { wait: Math.ceil((55e3 - (now() - row.sent)) / 1000) };
  const dk = 'mail:' + new Date().toISOString().slice(0, 10), day = await env.DB.prepare('SELECT n FROM login_fail WHERE k = ?').bind(dk).first();
  if (day && day.n >= (reset ? MAIL_DAY : MAIL_DAY_ACT)) return { error: 'mail full' };
  // eight a day for one account and one address; only mails that really left count
  const mine = ['ms:' + u.id, 'ma:' + to.toLowerCase()];
  for (const k of mine) { const f = await env.DB.prepare('SELECT n, t FROM login_fail WHERE k = ?').bind(k).first(); if (f && now() - f.t < 864e5 && f.n >= 8) return { error: 'too many' }; }
  const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)), key = reset ? '' : rnd(32);
  await env.DB.prepare('INSERT OR REPLACE INTO email_codes (uid, hash, exp, tries, sent, mail, link) VALUES (?, ?, ?, 0, ?, ?, ?)').bind(u.id, await codeHash(u.id, (reset ? 'reset' : '') + code), now() + 30 * 60e3, now(), to, key ? await codeHash(u.id, 'link' + key) : '').run();
  const m = codeDesign(env, { name: u.name || u.handle, handle: u.handle, code, lang: opt.lang || 'ar', reset, link: key ? `${siteOf(env)}/verify?u=${u.id}&k=${key}&lang=${opt.lang || 'ar'}` : '' });
  const r = await fetch(env.MAIL_API || 'https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + mailKey(env), 'content-type': 'application/json', 'user-agent': 'Qumrh/1.5' }, // without a name for the sender it is refused at the door (403, 1010)
    body: JSON.stringify({ from: env.MAIL_FROM || MAIL_FROM, to: [to], reply_to: SUPPORT_FROM, subject: m.subject, html: m.html, text: m.text }) }).catch((e) => { console.log('mail', e && e.message); return null; });
  if (!r || !r.ok) {
    console.log('mail', r ? r.status : 'no answer', r ? (await r.text().catch(() => '')).slice(0, 200) : '');
    await env.DB.prepare('DELETE FROM email_codes WHERE uid = ?').bind(u.id).run(); return { error: r && r.status === 429 ? 'mail full' : 'mail' };
  }
  await env.DB.prepare('INSERT INTO login_fail (k, n, t) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = n + 1, t = ?').bind(dk, now(), now()).run();
  for (const k of mine) await hit(env, k, 1e9, 864e5);
  return { ok: true };
}
// ---------------- 1.5.2: every account has to be activated ----------------
// Activated = its e-mail was proven with a code or the button in the mail, or it signs in with Google, Discord or Apple (they proved it).
// Known activated accounts are remembered, so this costs one read per account and server.
const ACTIVE = new Set();
async function needsAct(env, uid) {
  if (!uid || ACTIVE.has(uid)) return false;
  const mode = await actMode(env); if (mode === 'off' || (mode === 'me' && uid !== OWNER_ID)) return false;
  const u = await env.DB.prepare("SELECT mail_ok, (SELECT COUNT(*) FROM identities i WHERE i.uid = users.id AND i.provider IN ('google', 'discord', 'apple')) ids FROM users WHERE id = ?").bind(uid).first();
  if (!u) return false;
  if (u.mail_ok || u.ids) { if (ACTIVE.size > 20000) ACTIVE.clear(); ACTIVE.add(uid); return false; }
  return true;
}
// what an account that is not activated can still do: activate, leave, link a sign-in, ask for help, delete its own things, use its own PC
const ACT_FREE = /^\/api\/s\/(me\/mail|signout|link|password|recovery|push|crash|apple|google|pro\/|pc(\/|$)|report|tickets|upkey|yt\/|tiktok\/|posts\/[A-Za-z0-9]+\/view)/;
// is the address somebody else's? (an account that never proved it does not hold it)
// Only an account's own e-mail counts: the address behind a second linked sign-in (its Discord, say) is free for another account
const mailTaken = (env, mail, uid) => env.DB.prepare("SELECT 1 x FROM users WHERE lower(email) = ? AND id != ? AND (mail_ok > 0 OR id IN (SELECT uid FROM identities WHERE provider IN ('google', 'discord', 'apple'))) UNION SELECT 1 x FROM identities i JOIN users u ON u.id = i.uid WHERE lower(i.email) = ? AND i.uid != ? AND i.provider IN ('google', 'discord', 'apple') AND COALESCE(u.email, '') = '' UNION SELECT 1 x FROM bans WHERE lower(email) = ?").bind(mail, uid, mail, uid, mail).first();
async function actDone(env, uid, mail) {
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET email = '' WHERE lower(email) = ? AND id != ? AND mail_ok = 0 AND provider = 'local' AND id NOT IN (SELECT uid FROM identities WHERE provider IN ('google', 'discord', 'apple'))").bind(mail.toLowerCase(), uid),
    env.DB.prepare('UPDATE users SET email = ?, email_ok = 1, mail_ok = ? WHERE id = ?').bind(mail, now(), uid),
    env.DB.prepare("UPDATE identities SET email = ? WHERE uid = ? AND provider = 'local'").bind(mail, uid),
    env.DB.prepare('DELETE FROM email_codes WHERE uid = ?').bind(uid),
  ]);
  ACTIVE.add(uid); nudge(uid, { t: 'me' });
}
/** the right code? → '' (yes, with the address it proves) or what is wrong */
async function codeCheck(env, uid, code, own) {
  const c = await env.DB.prepare('SELECT hash, exp, tries, mail FROM email_codes WHERE uid = ?').bind(uid).first();
  if (!c || c.exp < now()) return { error: 'code expired', status: 410 };
  if (c.tries >= 6) return { error: 'too many', status: 429 };
  if ((await codeHash(uid, String(code || '').replace(/\D/g, ''))) !== c.hash) { await env.DB.prepare('UPDATE email_codes SET tries = tries + 1 WHERE uid = ?').bind(uid).run(); return { error: 'code', status: 400 }; }
  return { mail: c.mail || own || '' };
}
/** the signed-in side: GET = how it stands, POST {email} = send a code, POST /confirm {code} */
async function meMail(env, req, uid, p, M, origin) {
  const u = await env.DB.prepare('SELECT id, handle, name, email FROM users WHERE id = ?').bind(uid).first(); if (!u) return J({ error: 'sign in first' }, 401);
  if (M === 'GET') { const c = await env.DB.prepare('SELECT mail, sent FROM email_codes WHERE uid = ? AND exp > ?').bind(uid, now()).first(); return J({ need: await needsAct(env, uid), codes: mailOn(env), email: u.email || '', sentTo: c && c.mail ? maskMail(c.mail) : '', wait: c ? Math.max(0, Math.ceil((55e3 - (now() - c.sent)) / 1000)) : 0 }); }
  if (!(await needsAct(env, uid))) return J({ ok: true, already: true, me: await meFull(env, uid, origin) });
  const b = await req.json().catch(() => ({}));
  if (p === '/api/s/me/mail/confirm') {
    const c = await codeCheck(env, uid, b.code, u.email); if (c.error) return J({ error: c.error }, c.status);
    if (await mailTaken(env, c.mail.toLowerCase(), uid)) return J({ error: 'email taken' }, 409);
    await actDone(env, uid, c.mail); logIt(env, req, uid, 'activate', uid, 'code');
    return J({ ok: true, me: await meFull(env, uid, origin) });
  }
  // the other way: a ready mail the player sends us from their own address (free, no daily limit)
  if (p === '/api/s/me/mail/self') {
    let c = await env.DB.prepare('SELECT code FROM act_in WHERE uid = ? AND exp > ?').bind(uid, now() + 6 * 3600e3).first();
    if (!c) { c = { code: rnd(10).toUpperCase() }; await env.DB.batch([env.DB.prepare('DELETE FROM act_in WHERE uid = ? OR exp < ?').bind(uid, now()), env.DB.prepare('INSERT INTO act_in (code, uid, exp) VALUES (?, ?, ?)').bind(c.code, uid, now() + 2 * 864e5)]); }
    const ar = mailLang(req, b, u.name) === 'ar';
    return J({ to: SUPPORT_FROM, subject: `${ar ? 'تفعيل حساب Qumrh' : 'Activate my Qumrh account'} QM-${c.code}`, body: ar ? `أرسل هذه الرسالة كما هي لتفعيل حسابك @${u.handle}.` : `Send this message as it is to activate your account @${u.handle}.` });
  }
  if (!mailOn(env)) return J({ error: 'mail full' }, 503);
  const mail = String(b.email || '').trim().toLowerCase().slice(0, 254); if (!emailOk(mail)) return J({ error: 'email' }, 400);
  if (await hit(env, 'mi:' + (req.headers.get('cf-connecting-ip') || ''), 20, 3600e3)) return J({ error: 'too many' }, 429);
  if (await mailTaken(env, mail, uid)) return J({ error: 'email taken' }, 409);
  const s0 = await sendCode(env, u, false, { mail, lang: mailLang(req, b, u.name) });
  if (s0.error) return J({ error: s0.error }, s0.error === 'too many' ? 429 : 503);
  return J({ ok: true, sentTo: maskMail(mail), wait: s0.wait || 55 });
}
/** the button in the mail (the page asks for one press, so a mail scanner that opens every link activates nothing) */
async function mailLinkGo(env, req) {
  const b = await req.json().catch(() => ({})), uid = String(b.u || '').slice(0, 40), k = String(b.k || '').slice(0, 80);
  if (await hit(env, 'ml:' + (req.headers.get('cf-connecting-ip') || ''), 30, 3600e3)) return J({ error: 'too many' }, 429);
  const u = await env.DB.prepare('SELECT id, handle, name, email, mail_ok, banned FROM users WHERE id = ?').bind(uid).first(), c = u && await env.DB.prepare('SELECT link, exp, mail FROM email_codes WHERE uid = ?').bind(uid).first();
  if (!u || !c || !c.link || c.exp < now() || (await codeHash(uid, 'link' + k)) !== c.link) return J({ error: u && u.mail_ok && !c ? 'done' : 'code expired' }, u && u.mail_ok && !c ? 409 : 410);
  const mail = (c.mail || u.email || '').toLowerCase(); if (await mailTaken(env, mail, uid)) return J({ error: 'email taken' }, 409);
  await actDone(env, uid, mail); logIt(env, req, uid, 'activate', uid, 'link');
  return J({ ok: true, name: u.name || u.handle });
}
async function register(env, req, origin) {
  const b = await req.json().catch(() => ({}));
  const handle = String(b.handle || '').trim().toLowerCase(), pass = b.password, name = clean(b.name, 40);
  const email = String(b.email || '').trim().toLowerCase().slice(0, 254);
  if (!/^[a-z0-9_.]{3,20}$/.test(handle)) return J({ error: 'handle' }, 400);
  if (!pwOk(pass)) return J({ error: 'password' }, 400);
  // new apps make the account at once and their activation page asks for the e-mail; older ones ask for it here
  const actAll = (await actMode(env)) === 'all', late = actAll && newApp(req), verify = actAll && !late && mailOn(env);
  if (verify) {
    if (!emailOk(email)) return J({ error: 'email' }, 400);
    if (await mailTaken(env, email, '')) return J({ error: 'email taken' }, 409);
    // the same person again before activating (a mistyped address): same name and password, so only the address changes
    const w = await env.DB.prepare('SELECT u.id, u.handle, u.name, p.hash, p.salt FROM users u JOIN passwords p ON p.uid = u.id WHERE lower(u.handle) = ? AND u.email_ok = 0').bind(handle).first();
    if (w && !(await hit(env, 'rg:' + handle, 12, 3600e3)) && (await pwHash(pass, w.salt)) === w.hash) {
      await env.DB.prepare('UPDATE users SET email = ? WHERE id = ?').bind(email, w.id).run();
      const s1 = await sendCode(env, { ...w, email }, false, { mail: email, lang: mailLang(req, b, w.name) });
      return J({ verify: true, handle, email: maskMail(email), mailError: !!s1.error });
    }
  }
  if (filterText(handle).hits || (name && filterText(name).hits)) return J({ error: 'bad words' }, 400);
  // a name held by an account that was never confirmed (over a day old) becomes free again
  const stale = await env.DB.prepare('SELECT id FROM users WHERE (lower(handle) = ? OR (? != \'\' AND lower(email) = ?)) AND email_ok = 0 AND mail_ok = 0 AND created < (CASE WHEN email = \'\' THEN ? ELSE ? END) AND id NOT IN (SELECT uid FROM identities WHERE provider != \'local\')').bind(handle, email, email, now() - 14 * 864e5, now() - 864e5).all();
  for (const x of stale.results || []) await env.DB.batch(['users', 'passwords', 'identities', 'email_codes', 'sessions', 'recovery', 'act_in'].map((tb) => env.DB.prepare(`DELETE FROM ${tb} WHERE ${tb === 'users' ? 'id' : 'uid'} = ?`).bind(x.id)));
  if (await env.DB.prepare('SELECT 1 x FROM users WHERE lower(handle) = ?').bind(handle).first()) return J({ error: 'handle taken' }, 409);
  const ip = req.headers.get('cf-connecting-ip') || '';
  const k = 'reg:' + ip, f = await env.DB.prepare('SELECT n, t FROM login_fail WHERE k = ?').bind(k).first();
  if (f && now() - f.t < 3600e3 && f.n >= 10) return J({ error: 'too many' }, 429);
  await env.DB.prepare('INSERT INTO login_fail (k, n, t) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN ? - t > 3600000 THEN 1 ELSE n + 1 END, t = CASE WHEN ? - t > 3600000 THEN ? ELSE t END').bind(k, now(), now(), now(), now()).run();
  const id = rnd(12), salt = rnd(24), hash = await pwHash(pass, salt), mail = verify ? email : '';
  logIt(env, req, id, 'signup', id, 'password @' + handle);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO users (id, provider, pid, handle, name, avatar, created, email, email_ok) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id, 'local', id, handle, name || handle, '', now(), mail, verify || late ? 0 : 1),
    env.DB.prepare('INSERT OR REPLACE INTO identities (provider, pid, uid, email, created) VALUES (?, ?, ?, ?, ?)').bind('local', id, id, mail, now()),
    env.DB.prepare('INSERT INTO passwords (uid, hash, salt, created) VALUES (?, ?, ?, ?)').bind(id, hash, salt, now()),
  ]);
  // the account works only once its e-mail is confirmed with the code we send
  if (verify) { const s0 = await sendCode(env, { id, email: mail, name: name || handle, handle }, false, { lang: mailLang(req, b, name) }); return J({ verify: true, handle, email: maskMail(mail), mailError: !!s0.error }); }
  return J({ token: await newSession(env, id), me: await meFull(env, id, origin), recovery: await backMake(env, id, 'own', 0) });
}
async function verifyEmail(env, req, origin, resend) {
  const b = await req.json().catch(() => ({}));
  const handle = String(b.handle || '').trim().replace(/^@/, '').toLowerCase();
  const u = await env.DB.prepare('SELECT id, handle, name, email, email_ok, banned FROM users WHERE lower(handle) = ? AND provider = ?').bind(handle, 'local').first();
  if (!u || !u.email) return J({ error: 'not found' }, 404);
  if (u.email_ok) return J({ error: 'already' }, 409);
  if (resend) { const r = await sendCode(env, u, false, { lang: mailLang(req, b, u.name) }); return r.error ? J({ error: r.error === 'too many' ? 'too many' : 'mail' }, r.error === 'too many' ? 429 : 502) : J({ ok: true, wait: r.wait || 0, email: maskMail(u.email) }); }
  const c = await codeCheck(env, u.id, b.code, u.email); if (c.error) return J({ error: c.error }, c.status);
  if (await mailTaken(env, c.mail.toLowerCase(), u.id)) return J({ error: 'email taken' }, 409);
  await actDone(env, u.id, c.mail); logIt(env, req, u.id, 'activate', u.id, 'code');
  if (u.banned) return J({ error: 'banned' }, 403);
  return J({ token: await newSession(env, u.id), me: await meFull(env, u.id, origin), recovery: await backMake(env, u.id, 'own', 0) });
}
// ---------------- a lost password ----------------
// Four ways back in: a code by e-mail (when outgoing mail is set up), the player's own recovery code, a one-time code from Qumrh's
// owner, or a sign-in with the Google / Discord / Apple account that is linked (see /api/s/password).
const backCode = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const c = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => a[x % 32]).join(''); return c.match(/.{4}/g).join('-'); };
const backNorm = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
async function backMake(env, uid, kind, ms) {
  const code = backCode();
  await env.DB.prepare('INSERT OR REPLACE INTO recovery (uid, kind, hash, exp, created) VALUES (?, ?, ?, ?, ?)').bind(uid, kind, await codeHash(uid, kind + backNorm(code)), ms ? now() + ms : 0, now()).run();
  return code;
}
async function hit(env, k, max, win) { // true = too many tries
  const f = await env.DB.prepare('SELECT n, t FROM login_fail WHERE k = ?').bind(k).first();
  if (f && now() - f.t < win && f.n >= max) return true;
  await env.DB.prepare('INSERT INTO login_fail (k, n, t) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN ? - t > ? THEN 1 ELSE n + 1 END, t = CASE WHEN ? - t > ? THEN ? ELSE t END').bind(k, now(), now(), win, now(), win, now()).run();
  return false;
}
async function forgot(env, req) {
  const b = await req.json().catch(() => ({})), who0 = String(b.handle || '').trim().replace(/^@/, '').toLowerCase(), ip = req.headers.get('cf-connecting-ip') || '';
  if (!mailOn(env)) return J({ error: 'mail off' }, 503);
  if (await hit(env, 'fg:' + ip, 8, 3600e3)) return J({ error: 'too many' }, 429);
  const u = who0 && (await env.DB.prepare('SELECT id, handle, name, email, banned FROM users WHERE lower(handle) = ? OR lower(email) = ?').bind(who0, who0).first());
  // the same answer whether the account exists or not
  if (u && u.email && !u.banned) await sendCode(env, u, true, { lang: mailLang(req, b, u.name) });
  return J({ ok: true });
}
async function resetPass(env, req, origin) {
  const b = await req.json().catch(() => ({})), handle = String(b.handle || '').trim().replace(/^@/, '').toLowerCase(), ip = req.headers.get('cf-connecting-ip') || '';
  if (!pwOk(b.password)) return J({ error: 'password' }, 400);
  if ((await hit(env, 'rs:' + handle, 8, 3600e3)) || (await hit(env, 'rsi:' + ip, 20, 3600e3))) return J({ error: 'too many' }, 429);
  const u = await env.DB.prepare('SELECT id, handle, banned, email_ok FROM users WHERE lower(handle) = ? OR (? LIKE \'%@%\' AND lower(email) = ?)').bind(handle, handle, handle).first();
  const code = backNorm(b.code); let ok = '';
  if (u && /^\d{6}$/.test(code)) {
    const c = await env.DB.prepare('SELECT hash, exp, tries FROM email_codes WHERE uid = ?').bind(u.id).first();
    if (c && c.exp > now() && c.tries < 6) { if ((await codeHash(u.id, 'reset' + code)) === c.hash) ok = 'mail'; else await env.DB.prepare('UPDATE email_codes SET tries = tries + 1 WHERE uid = ?').bind(u.id).run(); }
  } else if (u && code.length === 12) {
    const { results } = await env.DB.prepare('SELECT kind, hash, exp FROM recovery WHERE uid = ? AND (exp = 0 OR exp > ?)').bind(u.id, now()).all();
    for (const r of results || []) if ((await codeHash(u.id, r.kind + code)) === r.hash) ok = r.kind;
  }
  if (!ok) { logIt(env, req, '', 'reset.fail', u ? u.id : '', '@' + handle); return J({ error: 'code' }, 400); }
  if (u.banned) return J({ error: 'banned' }, 403);
  const salt = rnd(24);
  await env.DB.batch([
    env.DB.prepare('INSERT OR REPLACE INTO passwords (uid, hash, salt, created) VALUES (?, ?, ?, ?)').bind(u.id, await pwHash(b.password, salt), salt, now()),
    env.DB.prepare('INSERT OR IGNORE INTO identities (provider, pid, uid, email, created) VALUES (?, ?, ?, ?, ?)').bind('local', u.id, u.id, '', now()),
    env.DB.prepare('DELETE FROM sessions WHERE uid = ?').bind(u.id), // whoever was signed in has to sign in again
    env.DB.prepare('DELETE FROM recovery WHERE uid = ?').bind(u.id), env.DB.prepare('DELETE FROM email_codes WHERE uid = ?').bind(u.id),
    env.DB.prepare('DELETE FROM login_fail WHERE k IN (?, ?)').bind('in:' + u.handle.toLowerCase(), 'rs:' + handle),
    ...(ok === 'mail' ? [env.DB.prepare('UPDATE users SET email_ok = 1, mail_ok = ? WHERE id = ?').bind(now(), u.id)] : []),
  ]);
  logIt(env, req, u.id, 'reset', u.id, ok);
  await hangUp(env, u.id, { t: 'out' });
  return J({ token: await newSession(env, u.id), me: await meFull(env, u.id, origin), recovery: await backMake(env, u.id, 'own', 0) });
}
async function login(env, req, origin) {
  const b = await req.json().catch(() => ({}));
  const handle = String(b.handle || '').trim().replace(/^@/, '').toLowerCase(), pass = String(b.password || '');
  const k = 'in:' + handle, f = await env.DB.prepare('SELECT n, t FROM login_fail WHERE k = ?').bind(k).first();
  if (f && now() - f.t < 900e3 && f.n >= 8) return J({ error: 'too many' }, 429);
  const u = await env.DB.prepare('SELECT u.id, u.banned, u.ban_reason, u.email, u.email_ok, u.name, u.handle, p.hash, p.salt FROM users u JOIN passwords p ON p.uid = u.id WHERE lower(u.handle) = ?').bind(handle).first();
  // a missing account takes as long as a wrong password (no telling which accounts exist)
  const hh = await pwHash(pass, u ? u.salt : 'qumrh-none');
  if (!u || !sameKey(hh, u.hash)) {
    logIt(env, req, u ? u.id : '', 'login.fail', u ? u.id : '', '@' + handle);
    await env.DB.prepare('INSERT INTO login_fail (k, n, t) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN ? - t > 900000 THEN 1 ELSE n + 1 END, t = CASE WHEN ? - t > 900000 THEN ? ELSE t END').bind(k, now(), now(), now(), now()).run();
    return J({ error: 'wrong' }, 401);
  }
  if (u.banned) return J({ error: 'banned', reason: u.ban_reason || '' }, 403);
  await env.DB.prepare('DELETE FROM login_fail WHERE k = ?').bind(k).run();
  logIt(env, req, u.id, 'login', u.id, 'password');
  // e-mail not confirmed yet: no session; a fresh code is sent and the app asks for it
  if (!u.email_ok && u.email && !newApp(req) && (await actMode(env)) === 'all' && !(await env.DB.prepare("SELECT 1 x FROM identities WHERE uid = ? AND provider != 'local'").bind(u.id).first())) { const r = mailOn(env) ? await sendCode(env, u, false, { lang: mailLang(req, b, u.name) }) : {}; return J({ verify: true, handle: u.handle, email: maskMail(u.email), mailError: !!r.error }); }
  return J({ token: await newSession(env, u.id), me: await meFull(env, u.id, origin) });
}

// ---------------- 1.3.7: crash reports (only what the player agreed to send) ----------------
const INVITE_XP = 150;
const INVITE_PRO_MAX = 10; // 1.4.4: an inviter earns a Pro week for each of their first 10 friends
/** seven more days of Pro: added on top of the time left (a Store subscription keeps its own source and plan) */
async function proWeek(env, uid, src) {
  const u = await env.DB.prepare('SELECT pro_until, pro_src, pro_plan FROM users WHERE id = ?').bind(uid).first(); if (!u) return null;
  const on = isPro(u.pro_until), until = Math.max(now(), Number(u.pro_until || 0)) + 7 * 864e5;
  return proGrant(env, uid, until, on && u.pro_src ? u.pro_src : src, on && u.pro_plan ? u.pro_plan : 'week');
}
const crashHits = new Map();
async function crashIn(env, req) {
  const ip = req.headers.get('cf-connecting-ip') || '', t = now();
  const h = crashHits.get(ip) || []; const recent = h.filter((x) => t - x < 3600e3); if (recent.length >= 12) return J({ error: 'slow down' }, 429); recent.push(t); crashHits.set(ip, recent);
  const b = await req.json().catch(() => ({}));
  const kind = ['crash', 'engine', 'save', 'export', 'renderer', 'phone', 'other'].includes(b.kind) ? b.kind : 'other';
  const msg = clean(b.msg, 400), version = clean(b.version, 20), log = String(b.log || '').slice(-60000);
  const sig = clean(`${kind}:${String(b.msg || '').replace(/[0-9a-f]{6,}|\d+/gi, '#').slice(0, 120)}`, 160);
  const uid = await who(env, req).catch(() => '');
  const id = rnd(10);
  await env.DB.prepare('INSERT INTO crashes (id, created, version, kind, msg, sig, info, log, uid, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, t, version, kind, msg, sig, clean(JSON.stringify(b.info || {}), 2000), log, uid || '', ip ? ip.replace(/\.\d+$/, '.x').replace(/:[0-9a-f]*$/i, ':x') : '').run();
  // the table keeps the last 3000 reports
  if (Math.random() < 0.05) await env.DB.prepare('DELETE FROM crashes WHERE id NOT IN (SELECT id FROM crashes ORDER BY created DESC LIMIT 3000)').run().catch(() => {});
  return J({ id });
}

// ---------------- 1.3.7: YouTube and TikTok — the app sends clips there itself after the player connects once ----------------
// The keys that must stay secret live here; the app gets the long-lived token once (to keep on the PC) and asks here for fresh ones.
const LINKS = {
  yt: { on: (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.YOUTUBE_ON), auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token',
    q: (env, red, state) => ({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: red, response_type: 'code', scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly', state, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true' }),
    ex: (env, red, code) => ({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, grant_type: 'authorization_code', code, redirect_uri: red }),
    rf: (env, rt) => ({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, grant_type: 'refresh_token', refresh_token: rt }) },
  tiktok: { on: (env) => !!(env.TIKTOK_CLIENT_KEY && env.TIKTOK_CLIENT_SECRET), auth: 'https://www.tiktok.com/v2/auth/authorize/', token: 'https://open.tiktokapis.com/v2/oauth/token/',
    q: (env, red, state) => ({ client_key: env.TIKTOK_CLIENT_KEY, redirect_uri: red, response_type: 'code', scope: 'user.info.basic,video.upload', state }),
    ex: (env, red, code) => ({ client_key: env.TIKTOK_CLIENT_KEY, client_secret: env.TIKTOK_CLIENT_SECRET, grant_type: 'authorization_code', code, redirect_uri: red }),
    rf: (env, rt) => ({ client_key: env.TIKTOK_CLIENT_KEY, client_secret: env.TIKTOK_CLIENT_SECRET, grant_type: 'refresh_token', refresh_token: rt }) },
};
const linkRed = (env, url, k) => `${env.OAUTH_ORIGIN || url.origin}/auth/${k}/callback`;
async function linkStart(env, k, url) {
  const L0 = LINKS[k]; if (!L0.on(env)) return donePage(false, k === 'yt' ? 'YouTube is not ready in Qumrh yet.' : 'TikTok is not ready in Qumrh yet.');
  const state = clean(url.searchParams.get('s'), 64); if (!/^[A-Za-z0-9]{24,64}$/.test(state)) return J({ error: 'bad state' }, 400);
  await env.DB.prepare('INSERT OR REPLACE INTO link_states (state, created, kind, data) VALUES (?, ?, ?, NULL)').bind(state, now(), k).run();
  return Response.redirect(`${L0.auth}?${new URLSearchParams(L0.q(env, linkRed(env, url, k), state))}`, 302);
}
async function linkCallback(env, k, url) {
  const L0 = LINKS[k], state = url.searchParams.get('state') || '', code = url.searchParams.get('code') || '';
  const st = await env.DB.prepare('SELECT created FROM link_states WHERE state = ? AND kind = ?').bind(state, k).first();
  if (!st || now() - st.created > 15 * 60e3 || !code) return donePage(false, 'This link expired. Try again from Qumrh.');
  const tr = await fetch(L0.token, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(L0.ex(env, linkRed(env, url, k), code)) });
  const tj = await tr.json().catch(() => ({})), tok = tj.data || tj;
  if (!tok.access_token) return donePage(false, 'The connection was not accepted.');
  let name = '';
  try {
    if (k === 'yt') { const r = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { authorization: 'Bearer ' + tok.access_token } }).then((x) => x.json()); name = (r.items && r.items[0] && r.items[0].snippet.title) || ''; }
    else { const r = await fetch('https://open.tiktokapis.com/v2/user/info/?fields=display_name', { headers: { authorization: 'Bearer ' + tok.access_token } }).then((x) => x.json()); name = (r.data && r.data.user && r.data.user.display_name) || ''; }
  } catch {}
  await env.DB.prepare('UPDATE link_states SET data = ? WHERE state = ?').bind(JSON.stringify({ access: tok.access_token, refresh: tok.refresh_token || '', expires: now() + (Number(tok.expires_in) || 3600) * 1000, name, openid: tok.open_id || '' }), state).run();
  return donePage(true, k === 'yt' ? 'YouTube is connected to Qumrh. You can go back to the app.' : 'TikTok is connected to Qumrh. You can go back to the app.');
}
async function linkPoll(env, url) {
  const state = url.searchParams.get('s') || '';
  const r = await env.DB.prepare('SELECT data, created FROM link_states WHERE state = ?').bind(state).first();
  if (!r || now() - r.created > 20 * 60e3) return J({ error: 'expired' }, 404);
  if (!r.data) return J({ waiting: true });
  await env.DB.prepare('DELETE FROM link_states WHERE state = ?').bind(state).run();
  return J(JSON.parse(r.data));
}
async function linkRefresh(env, req, k) {
  const L0 = LINKS[k]; if (!L0.on(env)) return J({ error: 'off' }, 400);
  const b = await req.json().catch(() => ({})); if (!b.refresh) return J({ error: 'no token' }, 400);
  const tr = await fetch(L0.token, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(L0.rf(env, String(b.refresh).slice(0, 2000))) });
  const tj = await tr.json().catch(() => ({})), tok = tj.data || tj;
  if (!tok.access_token) return J({ error: 'refused' }, 401);
  return J({ access: tok.access_token, refresh: tok.refresh_token || b.refresh, expires: now() + (Number(tok.expires_in) || 3600) * 1000 });
}

// ---------------- 1.3.8: Microsoft Store check (Azure app the owner registers; off until its keys are set) ----------------
let MSOK = { at: 0, ok: false };
const msOn = (env) => !!(env.MS_TENANT_ID && env.MS_CLIENT_ID && env.MS_CLIENT_SECRET);
async function msToken(env, resource) {
  const r = await fetch(`https://login.microsoftonline.com/${env.MS_TENANT_ID}/oauth2/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.MS_CLIENT_ID, client_secret: env.MS_CLIENT_SECRET, resource }) }).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  return j.access_token || '';
}
/** The player's Store subscriptions (recurrences), read with the key their PC made. */
async function msRecurrences(env, b2bKey) {
  const t = await msToken(env, 'https://onestore.microsoft.com'); if (!t) return null;
  const out = []; let cont = '';
  for (let i = 0; i < 5; i++) {
    const r = await fetch('https://purchase.mp.microsoft.com/v8.0/b2b/recurrences/query', { method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' },
      body: JSON.stringify({ b2bKey, pageSize: 25, ...(cont ? { continuationToken: cont } : {}) }) }).catch(() => null);
    if (!r || !r.ok) return i ? out : null;
    const j = await r.json().catch(() => ({})); out.push(...(j.items || [])); cont = j.continuationToken || ''; if (!cont) break;
  }
  return out;
}
// 1.4.9: one subscription = one account, and the server asks Microsoft again by itself (a refund ends Pro here too)
const subIds = (env) => String(env.MS_PRO_IDS || '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);
const subMine = (env, x) => { const ids = subIds(env); return !ids.length || ids.includes(String(x.productId || '').toUpperCase()); };
const subLive = (x) => ['Active', 'InDunning'].includes(x.recurrenceState) && Date.parse(x.expirationTime) > now(); // Canceled is an end, with or without the money back (auto-renew switched off stays Active)
const subOver = (x) => ['Canceled', 'Inactive', 'Failed'].includes(x.recurrenceState);
const subUntil = (x) => Date.parse(x.expirationTime) + 2 * 864e5; // two days of grace while the Store renews
const subPlan = (env, x) => { const id = String(x.productId || '').toUpperCase(); return id && (id === String(env.MS_PRO_YEAR || '').toUpperCase() || id === nextPlans(env)[1]) ? 'year' : 'month'; };
// 1.5.4: the Store never lets a subscription's price go up, so new prices are new plans (MS_PRO_NEXT = "month,year"). The app sells the old ones
// until Microsoft shows both new ones, then the new ones for good; whoever has an old plan keeps it (MS_PRO_IDS has all of them).
const nextPlans = (env) => String(env.MS_PRO_NEXT || '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);
export async function storePlans(env) {
  const old = [env.MS_PRO_MONTH || '', env.MS_PRO_YEAR || ''], next = nextPlans(env);
  if (next.length !== 2) return old;
  const row = await env.DB.prepare('SELECT value FROM kv WHERE key = ?').bind('storePlans').first().catch(() => null);
  let s = null; try { s = row ? JSON.parse(row.value) : null; } catch {}
  const ids = next.join(',');
  if (s && s.ids === ids && s.live) return next;
  if (s && s.ids === ids && now() - (s.at || 0) < 20 * 60e3) return old;
  let live = false;
  try {
    const r = await fetch(`https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=${ids}&market=US&languages=en-us`, { headers: { 'user-agent': 'Qumrh' }, signal: AbortSignal.timeout(6000) });
    const j = r.ok ? await r.json() : {};
    const sells = (p) => (p.DisplaySkuAvailabilities || []).some((k) => (k.Availabilities || []).some((a) => (a.Actions || []).includes('Purchase') && Number(((a.OrderManagementData || {}).Price || {}).ListPrice) > 0));
    live = next.every((id) => (j.Products || []).some((p) => String(p.ProductId || '').toUpperCase() === id && sells(p)));
  } catch {}
  await env.DB.prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind('storePlans', JSON.stringify({ ids, live, at: now() })).run().catch(() => {});
  return live ? next : old;
}
/** The account the app named when the Store made the key: a key made for one account is no use to another. */
function keyUser(key) {
  try { const p = JSON.parse(atob(String(key).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return String(p['http://schemas.microsoft.com/marketplace/2015/08/claims/key/userId'] || ''); } catch { return ''; }
}
/** Tie a subscription to this account; false when it already belongs to another one (that still exists). */
async function subBind(env, rid, uid, key, base) {
  const t = now();
  await env.DB.prepare('INSERT OR IGNORE INTO pro_store (rid, uid, skey, key_at, base, checked, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(rid, uid, key, t, base, t, t).run();
  await env.DB.prepare('UPDATE pro_store SET uid = ?, base = 0 WHERE rid = ? AND uid != ? AND NOT EXISTS (SELECT 1 FROM users WHERE id = pro_store.uid)').bind(uid, rid, uid).run();
  const r = await env.DB.prepare('UPDATE pro_store SET skey = ?, key_at = ?, checked = ?, base = MAX(base, ?) WHERE rid = ? AND uid = ?').bind(key, t, t, base, rid, uid).run();
  return !!(r.meta && r.meta.changes);
}
/** Pro from the Store is over: what a gift or a code had given before stays. */
async function subEnd(env, uid, base, src = 'store') {
  const t = now(), left = Number(base || 0) > t;
  await env.DB.prepare("UPDATE users SET pro_until = ?, pro_src = ?, pro_plan = ?, pro_rev = COALESCE(pro_rev, 0) + 1 WHERE id = ? AND pro_src = ?").bind(left ? Number(base) : t, left ? 'gift' : src, left ? 'gift' : '', uid, src).run();
  await proSync(env, uid).catch(() => {});
}
// what the Google Play part needs from here
const playDeps = (env, src = 'play') => ({ isPro, grant: (uid, until, s, plan) => proGrant(env, uid, until, s, plan), end: (uid, base) => subEnd(env, uid, base, src), sync: (uid) => proSync(env, uid).catch(() => {}) });
export const appleAgain = (env) => appleSweep(env, playDeps(env, 'apple'));
export const playAgain = (env, uid) => playRecheck(env, uid, playDeps(env));
/** Ask Microsoft again about subscriptions not looked at for 20 hours: one account's (when its app says hello) or the oldest few (every 6 hours). */
export async function subRecheck(env, uid) {
  if (!msOn(env)) return 0;
  const old = now() - 20 * 3600e3;
  const q = uid ? env.DB.prepare('SELECT * FROM pro_store WHERE uid = ? AND checked < ? LIMIT 3').bind(uid, old) : env.DB.prepare('SELECT * FROM pro_store WHERE checked < ? ORDER BY checked LIMIT 8').bind(old);
  const rows = (await q.all().catch(() => ({ results: [] }))).results || []; if (!rows.length) return 0;
  let ended = 0;
  for (const row of rows) {
    const mine = await env.DB.prepare('UPDATE pro_store SET checked = ? WHERE rid = ? AND checked = ?').bind(now(), row.rid, row.checked).run();
    if (!mine.meta || !mine.meta.changes) continue; // someone else is on it
    let key = row.skey;
    if (key && now() - Number(row.key_at || 0) > 20 * 864e5) { // a key lasts 30 days
      const t = await msToken(env, 'https://onestore.microsoft.com');
      const r = t && await fetch('https://purchase.mp.microsoft.com/v6.0/b2b/keys/renew', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ serviceTicket: t, key }) }).catch(() => null);
      const j = r && r.ok ? await r.json().catch(() => ({})) : {};
      if (j.key) { key = String(j.key).slice(0, 8000); await env.DB.prepare('UPDATE pro_store SET skey = ?, key_at = ? WHERE rid = ?').bind(key, now(), row.rid).run(); }
    }
    const list = key ? await msRecurrences(env, key) : null; if (!list) continue; // no answer: nothing changes, the date it has still counts
    const x = list.find((i) => String(i.id || '') === row.rid); if (!x) continue;
    if (subOver(x)) { await env.DB.prepare('DELETE FROM pro_store WHERE rid = ?').bind(row.rid).run(); await subEnd(env, row.uid, row.base); ended++; }
    else if (subLive(x)) await env.DB.prepare("UPDATE users SET pro_until = ?, pro_rev = COALESCE(pro_rev, 0) + 1 WHERE id = ? AND pro_src = 'store' AND COALESCE(pro_off, 0) = 0 AND pro_until < ?").bind(subUntil(x), row.uid, subUntil(x)).run();
  }
  return ended;
}
// ---------------- 1.3.8: the Pro cloud ----------------
const CLOUD_PART = 64 * 1048576; // pieces of 64 MB (a request may carry up to ~100 MB)
const cloudQuota = (env) => Math.max(1, Number(env.PRO_CLOUD_GB || 100)) * 1073741824;
async function cloudUsed(env, uid, parts) {
  const [r, q] = await Promise.all([env.DB.prepare('SELECT COALESCE(SUM(size), 0) s, COUNT(*) n FROM clips WHERE uid = ? AND keep = 1').bind(uid).first(),
    env.DB.prepare('SELECT COALESCE(SUM(size), 0) s, COUNT(*) n FROM posts WHERE uid = ? AND hq = 1').bind(uid).first()]); // 1.3.11: + full-quality posts
  const a = Number(r ? r.s : 0), b = Number(q ? q.s : 0);
  return parts ? { links: a, linksN: Number(r ? r.n : 0), posts: b, postsN: Number(q ? q.n : 0), all: a + b } : a + b;
}

// ---------------- API ----------------
// 1.3.9 is Qumrh on the Microsoft Store yet? (Microsoft's own catalogue answers 404 until the listing is published.)
// Asked at most every 20 minutes; once it is live it stays live. Until then the site and the app keep the direct download.
export async function storeLive(env) {
  if (!env.MS_STORE_ID) return false;
  if (env.MS_STORE_LIVE === '1') return true;
  const row = await env.DB.prepare('SELECT value FROM kv WHERE key = ?').bind('storeLive').first().catch(() => null);
  let s = null; try { s = row ? JSON.parse(row.value) : null; } catch {}
  if (s && s.live) return true;
  if (s && Date.now() - (s.at || 0) < 20 * 60e3) return false;
  let live = false;
  try {
    const r = await fetch(`https://storeedgefd.dsx.mp.microsoft.com/v9.0/products/${encodeURIComponent(env.MS_STORE_ID)}?market=US&locale=en-US&deviceFamily=Windows.Desktop`, { headers: { 'user-agent': 'Qumrh' }, signal: AbortSignal.timeout(6000) });
    live = r.status === 200;
  } catch {}
  await env.DB.prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind('storeLive', JSON.stringify({ live, at: Date.now() })).run().catch(() => {});
  return live;
}

/** After anything that can leave a line in someone's notifications, the new lines go out to their phones. */
export async function social(req, env, url, ctx) {
  let r = await route(req, env, url, ctx);
  // a sign-in ended by a ban: its app is told so (and why), not only "sign in first"
  if (r && r.status === 401 && url.pathname.startsWith('/api/s/')) {
    const h = req.headers.get('authorization') || '', t = h.startsWith('Bearer ') ? h.slice(7) : '';
    const k = t && t.length <= 200 ? await env.DB.prepare('SELECT reason FROM kicked WHERE token = ?').bind(await tokHash(t)).first().catch(() => null) : null;
    if (k) r = J({ error: 'banned', reason: k.reason || '' }, 401);
  }
  // 1.5.0 what changed is said on the open lines at once: to the account itself (its other devices), or to the one the team changed
  if (r && req.method !== 'GET' && r.status < 400) {
    const a = /^\/api\/s\/admin\/users\/([A-Za-z0-9]+)(\/[a-z]+)?$/.exec(url.pathname);
    if (a && !['/ban', '/signout'].includes(a[2] || '')) nudge(a[1], { t: 'me' });
    const w = flushNudges(env); if (ctx && ctx.waitUntil) ctx.waitUntil(w); else await w;
  }
  if (r && req.method !== 'GET' && r.status < 400 && pushOn(env) && /^\/api\/(s|admin)\//.test(url.pathname)) { const w = pushNotes(env).catch(() => {}); if (ctx && ctx.waitUntil) ctx.waitUntil(w); else await w; }
  return r;
}
async function route(req, env, url, ctx) {
  const p = url.pathname, origin = url.origin, M = req.method;
  { const t = /^\/api\/t\/([A-Za-z0-9]{4,16})$/.exec(p); if (t) return mailApi(req, env, url, t[1]); } // a support e-mail's own page
  if (!p.startsWith('/auth/') && !p.startsWith('/api/s/') && !p.startsWith('/m/') && !p.startsWith('/g/cover/')) return null;
  await schema(env);
  if (p.startsWith('/api/s/')) await ownerBadges(env);
  if (p.startsWith('/g/cover/')) return serveCover(env, decodeURIComponent(p.slice(9)));

  if (p.startsWith('/m/')) return serveMedia(env, req, decodeURIComponent(p.slice(3)));
  let m;
  if ((m = /^\/auth\/(google|discord)\/start$/.exec(p))) return authStart(env, m[1], url);
  if ((m = /^\/auth\/(google|discord)\/callback$/.exec(p))) return authCallback(env, m[1], url);
  if (p === '/auth/poll') return authPoll(env, url);
  if (p === '/api/s/google' && M === 'POST') return googleToken(env, req);
  if (p === '/api/s/register' && M === 'POST') return register(env, req, origin);
  if (p === '/api/s/verify' && M === 'POST') return verifyEmail(env, req, origin, false);
  if (p === '/api/s/verify/resend' && M === 'POST') return verifyEmail(env, req, origin, true);
  if (p === '/api/s/mailon') return J({ on: newApp(req) ? mailOn(env) : mailOn(env) && (await actMode(env)) === 'all' });
  if (p === '/api/s/mail/link' && M === 'POST') return mailLinkGo(env, req);
  if (p === '/api/s/login' && M === 'POST') return login(env, req, origin);
  if (p === '/api/s/forgot' && M === 'POST') return forgot(env, req);
  if (p === '/api/s/reset' && M === 'POST') return resetPass(env, req, origin);
  // the phone app asks this when it opens: does this version still work, is there a newer one, what is switched on
  if (p === '/api/s/phone') { const f = (await sget(env)).phone || {}; return J({ min: f.min || '', latest: f.latest || '', android: f.android || 'https://play.google.com/store/apps/details?id=com.qumrh.app', ios: f.ios || '', id: f.id || '', ar: f.ar || '', en: f.en || '', push: pushOn(env), apple: appleOn(env), mail: mailOn(env) }); }
  if (p === '/api/s/providers') return J({ googleApp: env.GOOGLE_CLIENT_ID || '', google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET), discord: !!(env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET) });

  // 1.3.12 «storeMove»: the website version is locked and must move to the Microsoft Store. Older website copies are told the
  // Store is not live, so they take the last website update (1.3.12, which carries the lock) instead of the soft «move later» window.
  if (p === '/api/s/config') { const sm = !!(await sget(env)).storeMove, [pm, py] = await storePlans(env); return J({ storeId: env.MS_STORE_ID || '', storeLive: sm ? false : await storeLive(env), storeMove: sm, storePfn: env.MS_STORE_PFN || '', proMonth: pm, proYear: py, proIds: subIds(env), proCloudGB: Number(env.PRO_CLOUD_GB || 100), discordApp: env.DISCORD_CLIENT_ID || '', youtube: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.YOUTUBE_ON), tiktok: !!(env.TIKTOK_CLIENT_KEY && env.TIKTOK_CLIENT_SECRET) }); }
  if (p === '/api/s/crash' && M === 'POST') return crashIn(env, req);
  if ((m = /^\/auth\/(yt|tiktok)\/(start|callback)$/.exec(p))) return m[2] === 'start' ? linkStart(env, m[1], url) : linkCallback(env, m[1], url);
  if (p === '/auth/link/poll') return linkPoll(env, url);
  if (p === '/api/s/yt/token' && M === 'POST') return linkRefresh(env, req, 'yt');
  if (p === '/api/s/tiktok/token' && M === 'POST') return linkRefresh(env, req, 'tiktok');
  if ((m = /^\/api\/s\/invite\/([A-Za-z0-9]{4,12})$/.exec(p)) && M === 'GET') {
    const u = await env.DB.prepare('SELECT handle, name, avatar FROM users WHERE invite = ? AND COALESCE(banned, 0) = 0').bind(m[1].toUpperCase()).first();
    return u ? J({ handle: u.handle, name: u.name, avatar: u.avatar ? media(origin, u.avatar) : '' }) : J({ error: 'not found' }, 404);
  }
  if (p.startsWith('/api/s/admin/')) return admin(req, env, url);
  const uid = await who(env, req);
  const need = () => J({ error: 'sign in first' }, 401);
  if (/^\/api\/s\/me\/mail(\/(confirm|self))?$/.test(p)) return uid ? meMail(env, req, uid, p, M, origin) : need();
  // an account that is not activated can look around, nothing more. Apps from before 1.5.2 have no page for it and are left alone until ACT_ALL is set
  if (uid && M !== 'GET' && M !== 'HEAD' && M !== 'DELETE' && (newApp(req) || env.ACT_ALL) && !ACT_FREE.test(p) && (await needsAct(env, uid))) return J({ error: 'activate' }, 403);
  // 1.5.0 the open line of a phone, a PC or the site (see hub.js). A browser can't send the key as a header: it comes as the second protocol
  if (p === '/api/s/live' && M === 'GET') {
    if (!env.HUB) return J({ error: 'off' }, 503);
    if ((req.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return J({ error: 'upgrade' }, 426);
    const tk = (req.headers.get('authorization') || '').slice(7) || (req.headers.get('sec-websocket-protocol') || '').split(',').map((x) => x.trim())[1] || '';
    const id = uid || (tk ? await who(env, new Request(req.url, { headers: { authorization: 'Bearer ' + tk } })) : null); if (!id) return need();
    const pc = String(url.searchParams.get('pc') || ''), isPc = /^[A-Za-z0-9]{8,32}$/.test(pc);
    if (isPc) await env.DB.prepare('UPDATE pcs SET seen = ? WHERE uid = ? AND id = ?').bind(now(), id, pc).run().catch(() => {});
    return openLine(env, id, { kind: isPc ? 'pc' : 'phone', pc: isPc ? pc : '', sess: await tokHash(tk), v: url.searchParams.get('v') || '' });
  }
  if (uid && M !== 'GET' && /^\/api\/s\/(me(\/(avatar|banner|nfx|showcase|invite))?|pro\/(redeem|verify))$/.test(p)) nudge(uid, { t: 'me' }); // the account's other devices follow
  const signed = (req.headers.get('authorization') || '').length > 12; // a key was sent: when it is not good any more the app must hear it

  // ---------------- 1.3.8 Qumrh Pro ----------------
  // Microsoft Store: the app asks here for a one-time ticket, turns it into a key with the Store on the player's PC, and sends the key
  // back; with it this server asks Microsoft which Pro subscription the player really has (the app is never trusted on its own).
  if (p === '/api/s/pro/ticket' && M === 'GET') {
    if (!uid) return need();
    if (!msOn(env)) return J({ error: 'store check not set up' }, 503);
    const t = await msToken(env, 'https://onestore.microsoft.com/b2b/keys/create/purchase');
    return t ? J({ ticket: t, user: uid }) : J({ error: 'microsoft refused' }, 502);
  }
  // are the Store check's keys there, and does Microsoft take them? (yes / no only, asked at most every 10 minutes)
  if (p === '/api/s/pro/health' && M === 'GET') {
    if (msOn(env) && now() - MSOK.at > 600e3) MSOK = { at: now(), ok: !!(await msToken(env, 'https://onestore.microsoft.com')) };
    return J({ keys: msOn(env), ok: msOn(env) && MSOK.ok, play: await playHealth(env) });
  }
  // 1.3.9 the app asks every ~30 s whether this account's Pro changed (one indexed row), so a gift, a code or a removal shows at once
  if (p === '/api/s/pro/ping' && M === 'GET') {
    if (!uid) return signed ? need() : J({ rev: 0, active: false }); // 1.5.0: a sign-in that is over (a ban, signed out everywhere) hears it here, within half a minute
    return J({ ...(await lookAt(env, uid)), pc: await pcPing(env, uid, url.searchParams.get('pc'), url.searchParams.get('st')).catch(() => undefined) });
  }
  if (p === '/api/s/pc' || p.startsWith('/api/s/pc/')) { if (!uid) return need(); const x = await pcApi(req, env, url, uid, p, M); if (x) return x; return J({ error: 'not found' }, 404); }
  // 1.3.9 a Pro code from the owner: any signed-in account may use it once, while it has uses left and has not expired
  if (p === '/api/s/pro/redeem' && M === 'POST') {
    if (!uid) return need();
    const b = await req.json().catch(() => ({})); const code = codeNorm(b.code);
    if (!code) return J({ error: 'bad code' }, 400);
    const c = await env.DB.prepare('SELECT * FROM pro_codes WHERE code = ?').bind(code).first();
    if (!c || !c.active) return J({ error: 'bad code' }, 404);
    if (c.expires && c.expires < now()) return J({ error: 'code expired' }, 410);
    if (c.uses > 0 && c.used >= c.uses) return J({ error: 'code used up' }, 410);
    const u = await env.DB.prepare('SELECT pro_until, pro_src, pro_off FROM users WHERE id = ?').bind(uid).first();
    if (!u) return need();
    if (u.pro_off) return J({ error: 'pro blocked' }, 403);
    if (['store', 'play', 'apple'].includes(u.pro_src) && isPro(u.pro_until)) return J({ error: 'store subscription active' }, 409);
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO pro_redeems (code, uid, created) VALUES (?, ?, ?)').bind(code, uid, now()).run();
    if (!ins.meta || !ins.meta.changes) return J({ error: 'already used' }, 409);
    const upd = await env.DB.prepare('UPDATE pro_codes SET used = used + 1 WHERE code = ? AND active = 1 AND (uses <= 0 OR used < uses)').bind(code).run();
    if (!upd.meta || !upd.meta.changes) { await env.DB.prepare('DELETE FROM pro_redeems WHERE code = ? AND uid = ?').bind(code, uid).run(); return J({ error: 'code used up' }, 410); }
    const until = Number(c.days) < 0 ? PRO_LIFE : Math.min(PRO_LIFE, Math.max(now(), Number(u.pro_until || 0)) + Math.round(Number(c.days) * 864e5));
    await proGrant(env, uid, until, 'code', 'code');
    return J({ ok: true, until, days: Number(c.days), life: until >= PRO_LIFE });
  }
  // bought in the phone app (Google Play): the token is checked with Google
  if (p === '/api/s/pro/play' && M === 'POST') {
    if (!uid) return need();
    if (!playOn(env)) return J({ error: 'store check not set up' }, 503);
    const b = await req.json().catch(() => ({})), r = await playVerify(env, uid, b.token, playDeps(env));
    return J(r.error ? { error: r.error } : r, r.status || 200);
  }
  // bought on the iPhone (App Store): the signed note is checked against Apple's own certificate
  if (p === '/api/s/pro/apple' && M === 'POST') {
    if (!uid) return need();
    const b = await req.json().catch(() => ({})), r = await appleVerify(env, uid, b.token, playDeps(env, 'apple'));
    return J(r.error ? { error: r.error } : r, r.status || 200);
  }
  // Apple itself: a renewal, a cancellation, money given back (App Store Server Notifications; only what Apple signed counts)
  if (p === '/api/s/pro/apple/notice' && M === 'POST') {
    const r = await appleNotice(env, await req.json().catch(() => null), playDeps(env, 'apple'));
    return J({ ok: r.ok }, r.status);
  }
  if (p === '/api/s/pro/verify' && M === 'POST') {
    if (!uid) return need();
    if (!msOn(env)) return J({ error: 'store check not set up' }, 503);
    const b = await req.json().catch(() => ({})); const key = String(b.purchaseKey || '').slice(0, 8000); if (!key) return J({ error: 'no key' }, 400);
    const ku = keyUser(key); if (ku && ku !== uid) return J({ error: 'key of another account' }, 403);
    const r = await msRecurrences(env, key); if (!r) return J({ error: 'microsoft refused' }, 502);
    const u = await env.DB.prepare('SELECT pro_until, pro_src, pro_off FROM users WHERE id = ?').bind(uid).first(); if (!u) return need();
    if (u.pro_off) return J({ pro: false, off: true }); // the owner switched Pro off for this account
    const live = r.filter((x) => subMine(env, x) && subLive(x)).sort((a, c) => Date.parse(c.expirationTime) - Date.parse(a.expirationTime));
    const given = ['gift', 'code'].includes(u.pro_src) && isPro(u.pro_until) ? Number(u.pro_until) : 0;
    for (const best of live) {
      const rid = String(best.id || '');
      if (rid && !(await subBind(env, rid, uid, key, given))) continue; // this one is another account's
      const row = rid ? await env.DB.prepare('SELECT base FROM pro_store WHERE rid = ?').bind(rid).first() : null;
      const until = Math.max(subUntil(best), Number((row && row.base) || given)), plan = subPlan(env, best);
      await proGrant(env, uid, until, 'store', plan);
      return J({ pro: true, until, plan, autoRenew: !!best.autoRenew });
    }
    const over = live.length || (r.some((x) => subMine(env, x) && subOver(x)) && !r.some((x) => subMine(env, x) && !subOver(x))); // an empty or half-renewed answer ends nothing
    if (over && u.pro_src === 'store' && isPro(u.pro_until)) {
      const row = await env.DB.prepare('SELECT MAX(base) b FROM pro_store WHERE uid = ?').bind(uid).first();
      await env.DB.prepare('DELETE FROM pro_store WHERE uid = ?').bind(uid).run(); await subEnd(env, uid, row && row.b);
    }
    return J({ pro: !over && u.pro_src === 'store' && isPro(u.pro_until), until: Number(u.pro_until || 0), other: live.length > 0 });
  }
  // the Pro cloud: clips kept until the player deletes them, within a storage quota; big files go up in parts
  if (p === '/api/s/cloud' && M === 'GET') {
    if (!uid) return need();
    const u = await env.DB.prepare('SELECT pro_until FROM users WHERE id = ?').bind(uid).first();
    const { results } = await env.DB.prepare("SELECT id, title, size, w, h, dur, created, views FROM clips WHERE uid = ? AND keep = 1 AND COALESCE(pend, '') = '' ORDER BY created DESC LIMIT 500").bind(uid).all();
    const pt = await cloudUsed(env, uid, true);
    return J({ pro: isPro(u && u.pro_until), usedBytes: pt.all, parts: pt, quotaBytes: cloudQuota(env), clips: (results || []).map((c) => ({ ...c, url: `${origin}/v/${c.id}`, file: `${origin}/f/${c.id}.mp4`, thumb: `${origin}/t/${c.id}.jpg` })) });
  }
  if (p === '/api/s/cloud/start' && M === 'POST') {
    if (!uid) return need();
    if (!env.CLIPS) return J({ error: 'storage not configured' }, 503);
    const u = await env.DB.prepare('SELECT pro_until FROM users WHERE id = ?').bind(uid).first();
    if (!isPro(u && u.pro_until)) return J({ error: 'pro only' }, 402);
    const b = await req.json().catch(() => ({})), size = Math.floor(Number(b.size) || 0);
    if (size <= 0 || size > 20 * 1073741824) return J({ error: 'bad size' }, 400);
    if ((await cloudUsed(env, uid)) + size > cloudQuota(env)) return J({ error: 'cloud full' }, 507);
    const id = rnd(8), key = `cloud/${uid}/${id}.mp4`, del = rnd(24);
    const mp = await env.CLIPS.createMultipartUpload(key, { httpMetadata: { contentType: 'video/mp4', cacheControl: 'public, max-age=86400' } });
    await env.DB.prepare('INSERT INTO clips (id, title, src, r2key, size, w, h, dur, created, expires, del_token, views, uid, keep, pend) VALUES (?,?,?,?,?,?,?,?,?,?,?,0,?,1,?)')
      .bind(id, clean(b.title, 120), null, key, size, Number(b.w) || 0, Number(b.h) || 0, Number(b.dur) || 0, now(), now() + 100 * 365 * 864e5, del, uid, mp.uploadId).run();
    // the phone may be closed before the last part is in: then the server finishes the file, and posts it, by itself
    if (b.auto) await env.DB.prepare('UPDATE clips SET autopost = ? WHERE id = ?').bind(JSON.stringify({ n: Math.ceil(size / CLOUD_PART), post: typeof b.post === 'string' ? b.post.slice(0, 3000) : '' }), id).run();
    return J({ id, partSize: CLOUD_PART, deleteToken: del });
  }
  if ((m = /^\/api\/s\/cloud\/([A-Za-z0-9]+)\/part\/(\d{1,5})$/.exec(p)) && M === 'PUT') {
    if (!uid) return need();
    const c = await env.DB.prepare('SELECT r2key, pend, autopost FROM clips WHERE id = ? AND uid = ?').bind(m[1], uid).first();
    if (c && !c.pend && c.autopost) return J({ ok: true }); // sent again after it was finished
    if (!c || !c.pend) return J({ error: 'not found' }, 404);
    const n = Number(m[2]), len = Number(req.headers.get('content-length') || 0);
    if (n < 1 || n > 10000 || !len || len > CLOUD_PART) return J({ error: 'bad part' }, 400);
    const part = await env.CLIPS.resumeMultipartUpload(c.r2key, c.pend).uploadPart(n, req.body);
    if (c.autopost) {
      await env.DB.prepare('INSERT OR REPLACE INTO up_parts (id, n, etag) VALUES (?, ?, ?)').bind(m[1], n, part.etag).run();
      const au = JSON.parse(c.autopost), all = (await env.DB.prepare('SELECT n, etag FROM up_parts WHERE id = ? ORDER BY n').bind(m[1]).all()).results || [];
      if (all.length >= au.n) {
        const one = await env.DB.prepare("UPDATE clips SET autopost = ? WHERE id = ? AND autopost = ?").bind('done', m[1], c.autopost).run(); // two last parts at once: only one finishes
        if (one.meta && one.meta.changes) {
          const obj = await env.CLIPS.resumeMultipartUpload(c.r2key, c.pend).complete(all.map((x) => ({ partNumber: x.n, etag: x.etag })));
          await env.DB.batch([env.DB.prepare("UPDATE clips SET pend = '', size = ? WHERE id = ?").bind(obj.size, m[1]), env.DB.prepare('DELETE FROM up_parts WHERE id = ?').bind(m[1])]);
          if (au.post) {
            const q = new URLSearchParams(au.post); q.set('cloud', m[1]);
            const u2 = new URL(`${url.origin}/api/s/posts?${q}`), r = await social(new Request(u2, { method: 'POST', headers: { authorization: req.headers.get('authorization') } }), env, u2, ctx), j = await r.clone().json().catch(() => ({}));
            if (!j.id && q.get('once')) await env.DB.prepare('INSERT OR REPLACE INTO once (uid, k, post, err, at) VALUES (?, ?, ?, ?, ?)').bind(uid, q.get('once'), '', String(j.error || 'error').slice(0, 60), now()).run();
            return J({ n, etag: part.etag, post: j.id || '', error: j.id ? undefined : j.error });
          }
        }
      }
    }
    return J({ n, etag: part.etag });
  }
  if ((m = /^\/api\/s\/cloud\/([A-Za-z0-9]+)\/finish$/.exec(p)) && M === 'POST') {
    if (!uid) return need();
    const c = await env.DB.prepare('SELECT r2key, pend FROM clips WHERE id = ? AND uid = ?').bind(m[1], uid).first();
    if (!c || !c.pend) return J({ error: 'not found' }, 404);
    const b = await req.json().catch(() => ({})), parts = (Array.isArray(b.parts) ? b.parts : []).map((x) => ({ partNumber: Number(x.n), etag: String(x.etag || '') })).sort((a, z) => a.partNumber - z.partNumber);
    const obj = await env.CLIPS.resumeMultipartUpload(c.r2key, c.pend).complete(parts);
    await env.DB.prepare("UPDATE clips SET pend = '', size = ? WHERE id = ?").bind(obj.size, m[1]).run();
    if (!(await alive(env, uid))) { await wipeClips(env, uid); return need(); }
    return J({ id: m[1], url: `${origin}/v/${m[1]}`, file: `${origin}/f/${m[1]}.mp4`, size: obj.size });
  }
  if ((m = /^\/api\/s\/cloud\/([A-Za-z0-9]+)$/.exec(p)) && M === 'DELETE') {
    if (!uid) return need();
    const c = await env.DB.prepare('SELECT r2key, pend FROM clips WHERE id = ? AND uid = ?').bind(m[1], uid).first();
    if (!c) return J({ error: 'not found' }, 404);
    if (c.pend) await env.CLIPS.resumeMultipartUpload(c.r2key, c.pend).abort().catch(() => {});
    await Promise.all([env.CLIPS.delete(c.r2key).catch(() => {}), env.CLIPS.delete(`thumbs/${m[1]}.jpg`).catch(() => {})]);
    await env.DB.prepare('DELETE FROM clips WHERE id = ?').bind(m[1]).run();
    return J({ ok: true, usedBytes: await cloudUsed(env, uid) });
  }

  // 1.3.7: invite a friend — every account has a short code; a new account (first 7 days) can enter one: both get points and a badge
  if (p === '/api/s/me/invite' && M === 'GET') {
    if (!uid) return need();
    let r = await env.DB.prepare("SELECT invite, invited_by, created FROM users WHERE id = ?").bind(uid).first();
    if (!r.invite) { for (let i = 0; i < 5; i++) { const c = rnd(6).toUpperCase(); const ok = await env.DB.prepare("UPDATE users SET invite = ? WHERE id = ? AND COALESCE(invite, '') = '' AND NOT EXISTS (SELECT 1 FROM users WHERE invite = ?)").bind(c, uid, c).run().catch(() => null); if (ok && ok.meta && ok.meta.changes) break; } r = await env.DB.prepare('SELECT invite, invited_by, created FROM users WHERE id = ?').bind(uid).first(); }
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM users WHERE invited_by = ?').bind(uid).first();
    const by = r.invited_by ? await env.DB.prepare('SELECT handle, name FROM users WHERE id = ?').bind(r.invited_by).first() : null;
    return J({ code: r.invite, link: `${env.SITE_URL || origin}/i/${r.invite}`, count: n ? n.n : 0, xp: INVITE_XP, proDays: 7, proMax: INVITE_PRO_MAX, canEnter: !r.invited_by && now() - r.created < 7 * 864e5, invitedBy: by ? { handle: by.handle, name: by.name } : null });
  }
  if (p === '/api/s/me/invite' && M === 'POST') {
    if (!uid) return need();
    const b = await req.json().catch(() => ({})), code = String(b.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    const me = await env.DB.prepare('SELECT invited_by, created FROM users WHERE id = ?').bind(uid).first();
    if (me.invited_by) return J({ error: 'already' }, 409);
    if (now() - me.created > 7 * 864e5) return J({ error: 'too late' }, 409);
    const from = await env.DB.prepare('SELECT id, handle, name FROM users WHERE invite = ? AND COALESCE(banned, 0) = 0').bind(code).first();
    if (!from) return J({ error: 'no such code' }, 404);
    if (from.id === uid) return J({ error: 'own code' }, 400);
    const ch = await env.DB.prepare("UPDATE users SET invited_by = ? WHERE id = ? AND COALESCE(invited_by, '') = ''").bind(from.id, uid).run();
    if (!ch.meta || !ch.meta.changes) return J({ error: 'already' }, 409);
    // 1.4.4: a week of Pro for both (the inviter: for their first INVITE_PRO_MAX friends)
    const pro = await Promise.all([proWeek(env, uid, 'invite'), env.DB.prepare('UPDATE users SET inv_pro = COALESCE(inv_pro, 0) + 1 WHERE id = ? AND COALESCE(inv_pro, 0) < ?').bind(from.id, INVITE_PRO_MAX).run().then((r) => (r.meta && r.meta.changes ? proWeek(env, from.id, 'invite') : null)).catch(() => null)]);
    await Promise.all([addXp(env, uid, INVITE_XP), addXp(env, from.id, INVITE_XP),
      env.DB.prepare('INSERT INTO notes (id, uid, actor, kind, post, body, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(rnd(12), from.id, uid, 'invite', '', String(INVITE_XP) + (pro[1] ? '|pro' : ''), now()).run().catch(() => {})]);
    await Promise.all([achCheck(env, uid), achCheck(env, from.id)]);
    return J({ ok: true, from: { handle: from.handle, name: from.name }, xp: INVITE_XP, proDays: pro[0] ? 7 : 0, inviterPro: !!pro[1] });
  }

  // 1.3.7: what the app did today (a game played, a montage, a vertical video, an edit) → achievements and challenges
  if (p === '/api/s/me/act' && M === 'POST') {
    if (!uid) return need();
    const b = await req.json().catch(() => ({})), kind = String(b.kind || '');
    if (!ACT_KINDS.includes(kind)) return J({ error: 'bad kind' }, 400);
    await env.DB.prepare('INSERT OR IGNORE INTO acts (uid, kind, day) VALUES (?, ?, ?)').bind(uid, kind, dayOf()).run().catch(() => {});
    const r = await achCheck(env, uid); return J({ ok: true, fresh: r.fresh });
  }
  if (p === '/api/s/me/ach' && M === 'GET') {
    if (!uid) return need();
    const r = await achCheck(env, uid); const a = await achOf(env, uid, true);
    return J({ ...a, fresh: r.fresh });
  }
  // the three achievements and the clip shown at the top of the profile
  if (p === '/api/s/me/showcase' && M === 'PUT') {
    if (!uid) return need();
    const b = await req.json().catch(() => ({}));
    const have = new Set(((await env.DB.prepare('SELECT id FROM ach WHERE uid = ?').bind(uid).all()).results || []).map((x) => x.id));
    const ach = [...new Set((Array.isArray(b.ach) ? b.ach : []).map(String))].filter((k) => have.has(k)).slice(0, 3);
    let post = typeof b.post === 'string' ? b.post.replace(/[^A-Za-z0-9]/g, '').slice(0, 40) : '';
    if (post && !(await env.DB.prepare('SELECT 1 x FROM posts WHERE id = ? AND uid = ?').bind(post, uid).first())) post = '';
    await env.DB.prepare('UPDATE users SET showcase = ? WHERE id = ?').bind(JSON.stringify({ ach, post }), uid).run();
    return J({ ok: true, showcase: { ach, post } });
  }
  if (p === '/api/s/me/nfx' && M === 'PUT') {
    if (!uid) return need();
    const b = await req.json().catch(() => ({})), fx = String(b.fx || '');
    const u = await env.DB.prepare('SELECT xp, pro_until, role FROM users WHERE id = ?').bind(uid).first();
    if (fx && !nfxOk(fx, u && u.xp, uid, u && u.pro_until, u && u.role)) return J({ error: 'locked' }, 403);
    await env.DB.prepare('UPDATE users SET nfx = ? WHERE id = ?').bind(fx, uid).run();
    return J({ ok: true, nfx: fx });
  }
  if (p === '/api/s/me') {
    if (!uid) return need();
    if (M === 'GET') { if (ctx && ctx.waitUntil) ctx.waitUntil(Promise.all([subRecheck(env, uid).catch(() => {}), playAgain(env, uid).catch(() => {})])); return J({ me: await meFull(env, uid, origin), usedGB: +((await used(env)) / 1024 ** 3).toFixed(2), capGB: CAP / 1024 ** 3 }); }
    if (M === 'PATCH') {
      const b = await req.json().catch(() => ({}));
      const sets = [], args = [];
      if (b.name !== undefined) { sets.push('name = ?'); args.push(clean(b.name, 40) || 'Player'); }
      if (b.bio !== undefined) { sets.push('bio = ?'); args.push(clean(b.bio, 160)); }
      if (b.accent !== undefined) { sets.push('accent = ?'); args.push(/^#[0-9a-f]{6}$/i.test(b.accent) ? b.accent : ''); }
      // the owner only: his own join date and hiding how many people follow him
      if (uid === OWNER_ID && b.created !== undefined) { const c = Number(b.created); if (!Number.isFinite(c) || Math.abs(c) > 8.64e15) return J({ error: 'bad date' }, 400); sets.push('created = ?'); args.push(Math.round(c)); }
      if (uid === OWNER_ID && b.hideFollowers !== undefined) { sets.push('hide_fol = ?'); args.push(b.hideFollowers ? 1 : 0); }
      // anyone: what other people may see on the profile (the account itself always sees everything)
      for (const [k, col] of [['hideFollowing', 'hide_fwg'], ['hideReposts', 'hide_rep'], ['hideAch', 'hide_ach']]) if (typeof b[k] === 'boolean') { sets.push(col + ' = ?'); args.push(b[k] ? 1 : 0); }
      if (b.gids !== undefined) { sets.push('gids = ?'); args.push(JSON.stringify(gidsClean(b.gids))); }
      if (uid === OWNER_ID && b.followersLabel !== undefined) { sets.push('fol_label = ?'); args.push(clean(String(b.followersLabel || ''), 16)); } // shown instead of the number
      if (b.frame !== undefined) { const f = String(b.frame || ''); if (f && !(await framesOf(env, uid)).includes(f)) return J({ error: 'frame locked' }, 403); sets.push('frame = ?'); args.push(f); }
      if (b.links !== undefined) { let l; try { l = cleanLinks(b.links); } catch (e) { return J({ error: e.message }, 400); } sets.push('links = ?'); args.push(JSON.stringify(l)); }
      if (b.hero !== undefined) { sets.push('hero = ?'); args.push(b.hero === 'cover' ? 'cover' : ''); } // the top of the profile in the phone app: the pinned clip, or always the cover picture
      if (b.pinned !== undefined) {
        const pid = String(b.pinned || '');
        if (pid && !(await env.DB.prepare('SELECT 1 x FROM posts WHERE id = ? AND uid = ?').bind(pid, uid).first())) return J({ error: 'not yours' }, 403);
        sets.push('pinned = ?'); args.push(pid);
      }
      if (b.handle !== undefined) {
        const pm = await permsOf(env, uid);
        const own = uid === OWNER_ID || pm.has('handle_any'), anytime = uid === OWNER_ID || pm.has('handle_anytime');
        const h = own ? ownerHandle(b.handle) : String(b.handle).toLowerCase();
        if (own ? !h : !/^[a-z0-9_.]{3,20}$/.test(h)) return J({ error: 'handle: 3-20 letters, numbers, . or _' }, 400);
        const cur = await env.DB.prepare('SELECT handle, handle_changed, created FROM users WHERE id = ?').bind(uid).first();
        if (cur.handle !== h) {
          const next = (cur.handle_changed || 0) + 14 * 864e5;
          if (!anytime && cur.handle_changed && now() < next) return J({ error: 'handle wait', until: next }, 429);
          const taken = await env.DB.prepare('SELECT id FROM users WHERE lower(handle) = lower(?) AND id != ?').bind(h, uid).first();
          if (taken) return J({ error: 'handle taken' }, 409);
          sets.push('handle = ?', 'handle_changed = ?'); args.push(h, anytime ? 0 : now());
          logIt(env, req, uid, 'handle', uid, `${cur.handle} → ${h}`);
        }
      }
      if (sets.length) await env.DB.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).bind(...args, uid).run();
      if (typeof b.private === 'boolean' && b.private !== (await isPrivate(env, uid))) { await setPrivate(env, uid, b.private); logIt(env, req, uid, 'private', uid, b.private ? 'on' : 'off'); }
      return J({ me: await meFull(env, uid, origin) });
    }
    if (M === 'DELETE') { if (uid === OWNER_ID) return J({ error: 'forbidden' }, 403); await logIt(env, req, uid, 'account.delete', uid); await deleteUser(env, uid); return J({ ok: true }); }
  }
  // set or change the password, so the account can also sign in with its username
  if (p === '/api/s/password' && M === 'POST') {
    if (!uid) return need();
    const b = await req.json().catch(() => ({}));
    if (!pwOk(b.password)) return J({ error: 'password' }, 400);
    const cur = await env.DB.prepare('SELECT hash, salt FROM passwords WHERE uid = ?').bind(uid).first();
    // forgot it, but just signed in with a linked Google, Discord or Apple account: that is proof enough
    const h = (req.headers.get('authorization') || '').slice(7), ses = await env.DB.prepare('SELECT via, created FROM sessions WHERE token = ?').bind(await tokHash(h)).first();
    const proof = ses && ses.via && now() - Number(ses.created) < 15 * 60e3;
    if (cur && !proof && (await pwHash(String(b.old || ''), cur.salt)) !== cur.hash) return J({ error: 'wrong' }, 401);
    const salt = rnd(24);
    await env.DB.batch([
      env.DB.prepare('INSERT OR REPLACE INTO passwords (uid, hash, salt, created) VALUES (?, ?, ?, ?)').bind(uid, await pwHash(b.password, salt), salt, now()),
      env.DB.prepare('INSERT OR IGNORE INTO identities (provider, pid, uid, email, created) VALUES (?, ?, ?, ?, ?)').bind('local', uid, uid, '', now()),
    ]);
    return J({ ok: true, me: await meFull(env, uid, origin), recovery: await backMake(env, uid, 'own', 0) });
  }
  // a new recovery code (the old one stops working): only with the password
  if (p === '/api/s/recovery' && M === 'POST') {
    if (!uid) return need();
    const b = await req.json().catch(() => ({})), cur = await env.DB.prepare('SELECT hash, salt FROM passwords WHERE uid = ?').bind(uid).first();
    if (!cur) return J({ error: 'no password' }, 400);
    if (await hit(env, 'rc:' + uid, 8, 3600e3)) return J({ error: 'too many' }, 429);
    if ((await pwHash(String(b.password || ''), cur.salt)) !== cur.hash) return J({ error: 'wrong' }, 401);
    return J({ code: await backMake(env, uid, 'own', 0) });
  }
  if (p === '/api/s/apple' && M === 'POST') return appleToken(env, req, uid, origin);
  // this phone's address for notices
  if (p === '/api/s/push' && M === 'POST') {
    if (!uid) return need();
    const b = await req.json().catch(() => ({})), t = String(b.token || ''); if (!/^[A-Za-z0-9_:\-.]{20,400}$/.test(t)) return J({ error: 'token' }, 400);
    const off = (Array.isArray(b.off) ? b.off : []).filter((x) => ['dm', 'act', 'fol', 'pc', 'team'].includes(x)).join(',');
    await env.DB.prepare('INSERT OR REPLACE INTO push (token, uid, sess, plat, lang, off, at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(t, uid, await tokHash((req.headers.get('authorization') || '').slice(7)), b.plat === 'ios' ? 'ios' : 'android', b.lang === 'en' ? 'en' : 'ar', off, now()).run();
    return J({ ok: true, on: pushOn(env) });
  }
  if (p === '/api/s/push' && M === 'DELETE') { if (!uid) return need(); await env.DB.prepare('DELETE FROM push WHERE token = ? AND uid = ?').bind(String(url.searchParams.get('token') || ''), uid).run(); return J({ ok: true }); }
  if (p === '/api/s/upkey' && M === 'POST') {
    if (!uid) return need();
    // over the day's posts: said now, before the whole video goes up for nothing
    const b = await req.json().catch(() => ({})), k = String((b && b.once) || '').slice(0, 40), had = k ? await env.DB.prepare('SELECT post FROM once WHERE uid = ? AND k = ?').bind(uid, k).first() : null;
    if (!(had && had.post)) {
      const d = await env.DB.prepare('SELECT COUNT(*) n FROM posts WHERE uid = ? AND created > ?').bind(uid, now() - 864e5).first();
      if (d.n >= 15 && !(await permsOf(env, uid)).has('no_daily_limit')) return J({ error: 'daily limit' }, 429);
    }
    const t = rnd(40);
    await env.DB.batch([env.DB.prepare("DELETE FROM sessions WHERE uid = ? AND via = 'up' AND created < ?").bind(uid, now() - 2 * 864e5), env.DB.prepare("INSERT INTO sessions (token, uid, created, via) VALUES (?, ?, ?, 'up')").bind(await tokHash(t), uid, now())]);
    return J({ key: t });
  }
  // the cover goes up first, so a post sent while the app is closed already has it
  if (p === '/api/s/cover' && M === 'PUT') {
    if (!uid) return need(); if (!env.CLIPS) return J({ error: 'storage off' }, 503);
    const buf = new Uint8Array(await req.arrayBuffer()); if (!buf.length || buf.length > MAX_IMG || buf[0] !== 0xff || buf[1] !== 0xd8) return J({ error: 'too big' }, 413);
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM covers WHERE uid = ?').bind(uid).first(); if (n && n.n >= 40) return J({ error: 'slow down' }, 429);
    const id = rnd(16); await env.CLIPS.put(`tmpc/${id}.jpg`, buf, { httpMetadata: { contentType: 'image/jpeg' } });
    await env.DB.prepare('INSERT INTO covers (id, uid, at) VALUES (?, ?, ?)').bind(id, uid, now()).run(); return J({ cover: id });
  }
  // what became of a post that was sent while the app was closed
  if ((m = /^\/api\/s\/once\/([A-Za-z0-9]{8,40})$/.exec(p)) && M === 'GET') {
    if (!uid) return need();
    const r = await env.DB.prepare('SELECT post, err FROM once WHERE uid = ? AND k = ?').bind(uid, m[1]).first();
    return J({ id: (r && r.post) || '', err: (r && r.err) || '' });
  }
  // link another sign-in to this account: the app opens the returned address in the browser, then polls /auth/poll
  if (p === '/api/s/link' && M === 'POST') {
    if (!uid) return need();
    const b = await req.json().catch(() => ({})); const prov = b.provider;
    if (!PROVIDERS[prov] || !PROVIDERS[prov].id(env)) return J({ error: 'provider not set up' }, 400);
    if (await env.DB.prepare('SELECT 1 x FROM identities WHERE uid = ? AND provider = ?').bind(uid, prov).first()) return J({ error: 'already linked' }, 409);
    const state = (b.app ? 'qapp' : '') + rnd(32);
    await env.DB.prepare('INSERT OR REPLACE INTO auth_states (state, created, token, link_uid) VALUES (?, ?, NULL, ?)').bind(state, now(), uid).run();
    return J({ url: `${origin}/auth/${prov}/start?s=${state}`, state });
  }
  if ((m = /^\/api\/s\/link\/(google|discord|apple)$/.exec(p)) && M === 'DELETE') {
    if (!uid) return need();
    const ids = (await env.DB.prepare('SELECT provider, pid FROM identities WHERE uid = ?').bind(uid).all()).results || [];
    if (ids.length < 2) return J({ error: 'last sign-in' }, 400);
    const gone = ids.find((x) => x.provider === m[1]); if (!gone) return J({ ok: true });
    const keep = ids.find((x) => x.provider !== m[1]);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM identities WHERE uid = ? AND provider = ?').bind(uid, m[1]),
      env.DB.prepare('UPDATE users SET provider = ?, pid = ? WHERE id = ? AND provider = ?').bind(keep.provider, keep.pid, uid, m[1]),
    ]);
    return J({ ok: true });
  }
  // 1.4.7: private account — who asked to follow (let in / turn away), and taking a follower out
  if (p === '/api/s/me/requests' && M === 'GET') {
    if (!uid) return need();
    const { results } = await env.DB.prepare(`SELECT r.created at, u.id, u.handle, u.name, u.avatar, u.bio, u.verified, u.role, u.xp, u.frame, u.created FROM follow_req r JOIN users u ON u.id = r.a WHERE r.b = ? AND ${OK_USER} ORDER BY r.created DESC LIMIT 200`).bind(uid).all();
    return J({ list: (results || []).map((x) => ({ at: x.at, user: userOut(x, origin) })) });
  }
  if ((m = /^\/api\/s\/me\/requests\/([A-Za-z0-9]+)$/.exec(p)) && (M === 'POST' || M === 'DELETE')) {
    if (!uid) return need();
    const r = await env.DB.prepare('DELETE FROM follow_req WHERE a = ? AND b = ?').bind(m[1], uid).run();
    await env.DB.prepare("DELETE FROM notes WHERE uid = ? AND actor = ? AND kind = 'freq'").bind(uid, m[1]).run();
    if (r.meta.changes && M === 'POST') { await env.DB.prepare('INSERT OR IGNORE INTO follows (a, b, created) VALUES (?, ?, ?)').bind(m[1], uid, now()).run(); await notify(env, m[1], uid, 'faccept'); }
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM follow_req WHERE b = ?').bind(uid).first();
    return J({ ok: true, done: !!r.meta.changes, requests: n.n });
  }
  if ((m = /^\/api\/s\/me\/followers\/([A-Za-z0-9]+)$/.exec(p)) && M === 'DELETE') {
    if (!uid) return need();
    await env.DB.prepare('DELETE FROM follows WHERE a = ? AND b = ?').bind(m[1], uid).run();
    await env.DB.prepare("DELETE FROM notes WHERE uid = ? AND actor = ? AND kind = 'faccept'").bind(m[1], uid).run();
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM follows WHERE b = ?').bind(uid).first();
    return J({ ok: true, followers: n.n });
  }
  if (p === '/api/s/announce') { const st = await sget(env); return J({ announce: st.announce || null }); }
  // block / mute an account (by its id); a block also ends following both ways
  if ((m = /^\/api\/s\/users\/([A-Za-z0-9]+)\/(block|mute)$/.exec(p)) && (M === 'POST' || M === 'DELETE')) {
    if (!uid) return need();
    const t = m[1], kind = m[2];
    if (t === uid) return J({ error: 'self' }, 400);
    if (t === OWNER_ID && kind === 'block') return J({ error: 'forbidden' }, 403);
    if (!(await env.DB.prepare('SELECT 1 x FROM users WHERE id = ?').bind(t).first())) return J({ error: 'not found' }, 404);
    if (M === 'POST') {
      await env.DB.prepare('INSERT OR IGNORE INTO blocks (a, b, kind, created) VALUES (?, ?, ?, ?)').bind(uid, t, kind, now()).run();
      if (kind === 'block') for (const tb of ['follows', 'follow_req']) await env.DB.prepare(`DELETE FROM ${tb} WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)`).bind(uid, t, t, uid).run();
    } else await env.DB.prepare('DELETE FROM blocks WHERE a = ? AND b = ? AND kind = ?').bind(uid, t, kind).run();
    return J({ ok: true, [kind === 'block' ? 'blocked' : 'muted']: M === 'POST' });
  }
  if (p === '/api/s/me/blocks' && M === 'GET') {
    if (!uid) return need();
    const { results } = await env.DB.prepare('SELECT k.kind, k.created at, u.id, u.handle, u.name, u.avatar, u.verified, u.role, u.xp, u.frame FROM blocks k JOIN users u ON u.id = k.b WHERE k.a = ? ORDER BY k.created DESC LIMIT 500').bind(uid).all();
    return J({ list: (results || []).map((x) => ({ kind: x.kind, at: x.at, user: userOut(x, origin) })) });
  }
  // saved clips (only the account itself sees its list)
  if ((m = /^\/api\/s\/posts\/([A-Za-z0-9]+)\/save$/.exec(p)) && (M === 'POST' || M === 'DELETE')) {
    if (!uid) return need();
    if (M === 'POST') { const sp = await seePost(env, m[1], uid); if (!sp) return J({ error: 'not found' }, 404); await env.DB.prepare('INSERT OR IGNORE INTO saves (uid, pid, created) VALUES (?, ?, ?)').bind(uid, m[1], now()).run(); }
    else await env.DB.prepare('DELETE FROM saves WHERE uid = ? AND pid = ?').bind(uid, m[1]).run();
    return J({ ok: true, saved: M === 'POST' });
  }
  if (p === '/api/s/me/saved' && M === 'GET') {
    if (!uid) return need();
    const before = Number(url.searchParams.get('before')) || now() + 1;
    const { results } = await env.DB.prepare(`SELECT ${POST_COLS}${mineCols(uid)}, sv0.created saved_at FROM saves sv0 JOIN posts p ON p.id = sv0.pid JOIN users u ON u.id = p.uid WHERE sv0.uid = ? AND sv0.created < ? AND ${OK_USER} AND ${visOk(uid, true)}${hideU(uid, 'p.uid')} ORDER BY sv0.created DESC LIMIT 40`).bind(uid, before).all();
    return J({ posts: await withRx(env, uid, (results || []).map((x) => ({ ...postOut(x, origin), savedAt: x.saved_at }))) });
  }
  // quick reactions: one tap adds, the same tap removes
  if ((m = /^\/api\/s\/posts\/([A-Za-z0-9]+)\/react$/.exec(p)) && M === 'POST') {
    if (!uid) return need();
    const b = await req.json().catch(() => ({})); const e = String(b.e || ''); if (!REACTS.includes(e)) return J({ error: 'reaction' }, 400);
    const sp = await seePost(env, m[1], uid); if (!sp || (await blockedBetween(env, uid, sp.uid))) return J({ error: 'not found' }, 404);
    const had = await env.DB.prepare('SELECT 1 x FROM reactions WHERE pid = ? AND uid = ? AND e = ?').bind(m[1], uid, e).first();
    if (had) await env.DB.prepare('DELETE FROM reactions WHERE pid = ? AND uid = ? AND e = ?').bind(m[1], uid, e).run();
    else await env.DB.prepare('INSERT OR IGNORE INTO reactions (pid, uid, e, created) VALUES (?, ?, ?, ?)').bind(m[1], uid, e, now()).run();
    const { results } = await env.DB.prepare('SELECT e, COUNT(*) n FROM reactions WHERE pid = ? GROUP BY e').bind(m[1]).all();
    const rx = {}; for (const r of results || []) if (REACTS.includes(r.e) && r.n > 0) rx[r.e] = r.n;
    await env.DB.prepare('UPDATE posts SET rx = ? WHERE id = ?').bind(JSON.stringify(rx), m[1]).run();
    if (sp.uid !== uid) { await addXp(env, sp.uid, had ? -XP.react : XP.react); if (!had) await notify(env, sp.uid, uid, 'react', m[1], e); }
    const mine = ((await env.DB.prepare('SELECT e FROM reactions WHERE pid = ? AND uid = ?').bind(m[1], uid).all()).results || []).map((x) => x.e);
    return J({ rx, myRx: mine });
  }
  if ((m = /^\/api\/s\/u\/([^/]{1,120})\/(followers|following)$/.exec(p))) {
    let hd; try { hd = decodeURIComponent(m[1]).normalize('NFC'); } catch { hd = m[1]; }
    const u = await env.DB.prepare('SELECT id, hide_fol, fol_label, hide_fwg, private FROM users WHERE handle = ? AND COALESCE(banned, 0) = 0').bind(hd).first(); if (!u) return J({ error: 'not found' }, 404);
    if (await lockedFor(env, u, uid)) return J({ users: [], hidden: true, private: true });
    if (m[2] === 'followers' && (u.hide_fol || u.fol_label) && uid !== u.id) return J({ users: [], hidden: true });
    if (m[2] === 'following' && u.hide_fwg && uid !== u.id) return J({ users: [], hidden: true });
    const q = m[2] === 'followers' ? 'SELECT u.id, u.handle, u.name, u.avatar, u.bio, u.banner, u.accent, u.created, u.verified, u.role FROM follows f JOIN users u ON u.id = f.a WHERE f.b = ? AND COALESCE(u.banned, 0) = 0 ORDER BY f.created DESC LIMIT 300'
      : 'SELECT u.id, u.handle, u.name, u.avatar, u.bio, u.banner, u.accent, u.created, u.verified, u.role FROM follows f JOIN users u ON u.id = f.b WHERE f.a = ? AND COALESCE(u.banned, 0) = 0 ORDER BY f.created DESC LIMIT 300';
    const { results } = await env.DB.prepare(q).bind(u.id).all();
    const mine = uid ? new Set(((await env.DB.prepare('SELECT b FROM follows WHERE a = ?').bind(uid).all()).results || []).map((x) => x.b)) : new Set();
    const asked = uid ? new Set(((await env.DB.prepare('SELECT b FROM follow_req WHERE a = ?').bind(uid).all()).results || []).map((x) => x.b)) : new Set();
    return J({ users: (results || []).map((x) => ({ ...userOut(x, origin), followed: mine.has(x.id), requested: asked.has(x.id), isMe: x.id === uid })) });
  }
  // ---------- direct messages (1.4.4, answers and reactions 1.4.12) ----------
  if (p === '/api/s/dm/count') { if (!uid) return signed ? need() : J({ unread: 0 }); const un = await env.DB.prepare('SELECT COUNT(*) n FROM dms d WHERE d.recip = ? AND d.seen = 0 AND d.gone = 0 AND NOT EXISTS (SELECT 1 FROM blocks k WHERE k.a = ? AND k.b = d.sender)').bind(uid, uid).first(); return J({ unread: un.n }); }
  if (p === '/api/s/dm/settings') {
    if (!uid) return need();
    if (M === 'POST') { const b = await req.json().catch(() => ({})); const mode = ['all', 'followers', 'none'].includes(b.mode) ? b.mode : 'all'; await env.DB.prepare('UPDATE users SET dm_mode = ? WHERE id = ?').bind(mode, uid).run(); return J({ mode }); }
    const r = await env.DB.prepare('SELECT dm_mode FROM users WHERE id = ?').bind(uid).first(); return J({ mode: (r && r.dm_mode) || 'all' });
  }
  if (p === '/api/s/dm') {
    if (!uid) return need();
    const { results } = await env.DB.prepare(`SELECT d.pair, d.sender, d.recip, d.body, d.created, d.seen FROM dms d JOIN (SELECT pair, MAX(created) mc FROM dms WHERE (sender = ? OR recip = ?) AND gone = 0 GROUP BY pair) t ON t.pair = d.pair AND t.mc = d.created
      LEFT JOIN dm_hidden h ON h.uid = ? AND h.pair = d.pair WHERE d.gone = 0 AND (h.at IS NULL OR d.created > h.at) ORDER BY d.created DESC LIMIT 100`).bind(uid, uid, uid).all();
    const others = [...new Set((results || []).map((x) => (x.sender === uid ? x.recip : x.sender)))];
    const users = {}; for (const id of others) { const u = await env.DB.prepare(`SELECT u.id, u.handle, u.name, u.avatar, u.bio, u.banner, u.accent, u.created, u.verified, u.role FROM users u WHERE u.id = ? AND ${OK_USER}`).bind(id).first(); if (u) users[id] = userOut(u, origin); }
    const unread = {}; for (const x of ((await env.DB.prepare('SELECT sender, COUNT(*) n FROM dms WHERE recip = ? AND seen = 0 AND gone = 0 GROUP BY sender').bind(uid).all()).results || [])) unread[x.sender] = x.n;
    const seen = new Set(), list = [];
    for (const x of results || []) { const o = x.sender === uid ? x.recip : x.sender; if (seen.has(o) || !users[o]) continue; seen.add(o); list.push({ user: users[o], last: { body: x.body, created: x.created, mine: x.sender === uid }, unread: unread[o] || 0 }); }
    return J({ chats: list });
  }
  if ((m = /^\/api\/s\/dm\/([^/]{1,120})(?:\/([A-Za-z0-9]{12}))?$/.exec(p))) {
    if (!uid) return need();
    const mid = m[2] || '';
    let hd; try { hd = decodeURIComponent(m[1]).normalize('NFC'); } catch { hd = m[1]; }
    const o = await env.DB.prepare(`SELECT u.id, u.handle, u.name, u.avatar, u.bio, u.banner, u.accent, u.created, u.verified, u.role, u.dm_mode FROM users u WHERE u.handle = ? AND ${OK_USER}`).bind(hd).first();
    if (!o) return J({ error: 'not found' }, 404);
    if (o.id === uid) return J({ error: 'self' }, 400);
    const pair = [uid, o.id].sort().join(':');
    const blocked = await blockedBetween(env, uid, o.id);
    const followsMe = !!(await env.DB.prepare('SELECT 1 x FROM follows WHERE a = ? AND b = ?').bind(o.id, uid).first());
    const replied = !!(await env.DB.prepare('SELECT 1 x FROM dms WHERE pair = ? AND sender = ? LIMIT 1').bind(pair, o.id).first());
    const mode = o.dm_mode || 'all';
    // why you cannot write (none = you can): blocked / they closed their messages / they only take messages from people they follow
    const why = blocked ? 'blocked' : mode === 'none' ? 'closed' : mode === 'followers' && !followsMe && !replied ? 'followers' : '';
    // one message: a reaction on it, or taking back my own
    if (mid) {
      const x = await env.DB.prepare('SELECT * FROM dms WHERE id = ? AND pair = ? AND gone = 0').bind(mid, pair).first(); if (!x) return J({ error: 'not found' }, 404);
      const t = now();
      if (M === 'DELETE') {
        if (x.sender !== uid) return J({ error: 'forbidden' }, 403);
        await env.DB.prepare("UPDATE dms SET body = '', re = '', rs = '', rr = '', gone = 1, seen = 1, chg = ? WHERE id = ?").bind(t, mid).run(); nudge(o.id, { t: 'dm', from: uid }); return J({ ok: true });
      }
      if (M === 'POST') {
        if (blocked) return J({ error: 'blocked' }, 403);
        const b = await req.json().catch(() => ({})), e = DM_RX.includes(b.react) ? b.react : ''; if (b.react && !e) return J({ error: 'bad' }, 400);
        const mine = x.sender === uid ? 'rs' : 'rr', had = x[mine] || '';
        await env.DB.prepare(`UPDATE dms SET ${mine} = ?, chg = ? WHERE id = ?`).bind(e, t, mid).run(); nudge(o.id, { t: 'dm', from: uid });
        // told once per message, however often it is changed
        if (e && !had && x.sender !== uid && t - Number(x.chg || 0) > 60e3 && pushOn(env)) { const w = pushDm(env, x.sender, uid, x.body, e).catch(() => {}); if (ctx && ctx.waitUntil) ctx.waitUntil(w); else await w; }
        return J({ msg: (await dmOut(env, uid, pair, [{ ...x, [mine]: e }]))[0] });
      }
      return J({ error: 'not found' }, 404);
    }
    if (M === 'POST') {
      if (why) return J({ error: why }, 403);
      const b = await req.json().catch(() => ({})); const body = clean(b.body, 1000); if (!body) return J({ error: 'empty' }, 400);
      const recent = await env.DB.prepare('SELECT COUNT(*) n FROM dms WHERE sender = ? AND created > ?').bind(uid, now() - 60e3).first();
      if (recent.n >= 30) return J({ error: 'slow down' }, 429);
      const re = /^[A-Za-z0-9]{12}$/.test(b.re || '') && (await env.DB.prepare('SELECT 1 x FROM dms WHERE id = ? AND pair = ? AND gone = 0').bind(b.re, pair).first()) ? b.re : '';
      const msg = { id: rnd(12), pair, sender: uid, recip: o.id, body, created: now(), re };
      await env.DB.prepare('INSERT INTO dms (id, pair, sender, recip, body, created, seen, re) VALUES (?, ?, ?, ?, ?, ?, 0, ?)').bind(msg.id, pair, uid, o.id, body, msg.created, re).run();
      nudge(o.id, { t: 'dm', from: uid }); nudge(uid, { t: 'dm', from: o.id });
      if (pushOn(env)) { const w = pushDm(env, o.id, uid, body).catch(() => {}); if (ctx && ctx.waitUntil) ctx.waitUntil(w); else await w; }
      return J({ msg: (await dmOut(env, uid, pair, [msg]))[0] });
    }
    if (M === 'DELETE') { await env.DB.prepare('INSERT OR REPLACE INTO dm_hidden (uid, pair, at) VALUES (?, ?, ?)').bind(uid, pair, now()).run(); return J({ ok: true }); }
    const hid = await env.DB.prepare('SELECT at FROM dm_hidden WHERE uid = ? AND pair = ?').bind(uid, pair).first();
    const after = Math.max(hid ? hid.at : 0, Number(url.searchParams.get('after')) || 0), before = Number(url.searchParams.get('before')) || 9e15;
    const { results } = await env.DB.prepare('SELECT id, sender, body, created, seen, re, rs, rr FROM dms WHERE pair = ? AND created > ? AND created < ? AND gone = 0 ORDER BY created DESC LIMIT 60').bind(pair, after, before).all();
    await env.DB.prepare('UPDATE dms SET seen = 1 WHERE pair = ? AND recip = ? AND seen = 0').bind(pair, uid).run();
    const out = await dmOut(env, uid, pair, (results || []).reverse());
    // what changed on messages the phone already has: seen, reactions, taken back
    const since = Number(url.searchParams.get('since')) || 0; let chg;
    if (since) chg = await dmOut(env, uid, pair, (await env.DB.prepare('SELECT id, sender, body, created, seen, re, rs, rr, gone FROM dms WHERE pair = ? AND chg >= ? AND created > ? ORDER BY chg DESC LIMIT 60').bind(pair, since, hid ? hid.at : 0).all()).results || []);
    const sn = await env.DB.prepare('SELECT MAX(created) t FROM dms WHERE pair = ? AND sender = ? AND seen = 1 AND gone = 0').bind(pair, uid).first();
    return J({ user: userOut(o, origin), msgs: out, can: !why, why, chg, now: now(), seenTo: (sn && sn.t) || 0 });
  }
  // notifications
  if (p === '/api/s/notes') {
    if (!uid) return need();
    if (M === 'POST') { await env.DB.prepare('UPDATE notes SET seen = 1 WHERE uid = ? AND seen = 0').bind(uid).run(); return J({ ok: true }); }
    const { results } = await env.DB.prepare(`SELECT n.*, u.handle, u.name, u.avatar, u.verified, u.role, p.tkey, p.title, p.vis, p.mkey, (SELECT 1 FROM follow_req fr WHERE fr.a = n.actor AND fr.b = n.uid) waiting FROM notes n JOIN users u ON u.id = n.actor LEFT JOIN posts p ON p.id = n.post WHERE n.uid = ? AND ${OK_USER} ORDER BY n.created DESC LIMIT 60`).bind(uid).all();
    const un = await env.DB.prepare('SELECT COUNT(*) n FROM notes WHERE uid = ? AND seen = 0').bind(uid).first();
    return J({ unread: un.n, notes: (results || []).map((n) => ({ id: n.id, kind: n.kind, post: n.post, body: n.body, created: n.created, seen: !!n.seen, waiting: n.kind === 'freq' && !!n.waiting, thumb: pmedia(origin, n, n.tkey), title: n.title || '', user: { id: n.actor, handle: n.handle, name: n.name, avatar: media(origin, n.avatar), verified: !!n.verified, role: n.role || '' } })) });
  }
  // 1.5.0 the phone's one question while it is open: anything unread, and is the account still as it was
  if (p === '/api/s/pulse' && M === 'GET') {
    if (!uid) return need();
    const [n, d, a] = await Promise.all([env.DB.prepare('SELECT COUNT(*) n FROM notes WHERE uid = ? AND seen = 0').bind(uid).first(),
      env.DB.prepare('SELECT COUNT(*) n FROM dms d WHERE d.recip = ? AND d.seen = 0 AND d.gone = 0 AND NOT EXISTS (SELECT 1 FROM blocks k WHERE k.a = ? AND k.b = d.sender)').bind(uid, uid).first(), lookAt(env, uid)]);
    return J({ notes: n.n, dm: d.n, pro: a.active, sig: a.sig });
  }
  if (p === '/api/s/notes/count') { if (!uid) return signed ? need() : J({ unread: 0 }); const un = await env.DB.prepare('SELECT COUNT(*) n FROM notes WHERE uid = ? AND seen = 0').bind(uid).first(); return J({ unread: un.n }); }
  // reports: anyone signed in can flag a clip, a comment or an account; the owner sees them in the admin panel
  if (p === '/api/s/report' && M === 'POST') {
    if (!uid) return need();
    const b = await req.json().catch(() => ({}));
    const kind = ['post', 'comment', 'user'].includes(b.kind) ? b.kind : ''; const target = clean(b.id, 40);
    if (!kind || !/^[A-Za-z0-9]+$/.test(target)) return J({ error: 'bad report' }, 400);
    const today = await env.DB.prepare('SELECT COUNT(*) n FROM reports WHERE uid = ? AND created > ?').bind(uid, now() - 864e5).first();
    if (today.n >= 20) return J({ error: 'daily limit' }, 429);
    if (await env.DB.prepare('SELECT 1 x FROM reports WHERE uid = ? AND kind = ? AND target = ?').bind(uid, kind, target).first()) return J({ ok: true });
    let post = '';
    if (kind === 'comment') { const c = await env.DB.prepare('SELECT pid FROM comments WHERE id = ?').bind(target).first(); if (!c) return J({ error: 'not found' }, 404); post = c.pid; }
    if (kind === 'post') post = target;
    await env.DB.prepare('INSERT INTO reports (id, kind, target, post, uid, reason, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(rnd(10), kind, target, post, uid, clean(b.reason, 300), now()).run();
    return J({ ok: true });
  }
  if (p === '/api/s/games/icon' && M === 'PUT') {
    if (!uid) return need();
    const name = clean(url.searchParams.get('name'), 60); if (!name || !env.CLIPS) return J({ error: 'bad' }, 400);
    if ((req.headers.get('content-type') || '') !== 'image/png') return J({ error: 'png' }, 400);
    if (await env.DB.prepare('SELECT 1 x FROM game_icons WHERE name = ?').bind(name).first()) return J({ ok: true, had: true });
    if (!(await env.DB.prepare('SELECT 1 x FROM posts WHERE uid = ? AND game = ?').bind(uid, name).first())) return J({ error: 'no post' }, 403);
    const buf = await req.arrayBuffer(); if (buf.byteLength > 200 * 1024) return J({ error: 'too big' }, 413);
    const key = `s/g/${rnd(10)}.png`;
    await env.CLIPS.put(key, buf, { httpMetadata: { contentType: 'image/png' } });
    await env.DB.prepare('INSERT OR IGNORE INTO game_icons (name, key, created) VALUES (?, ?, ?)').bind(name, key, now()).run();
    return J({ ok: true });
  }
  if (p === '/api/s/gifs' && M === 'GET') { if (!uid) return need(); return gifSearch(env, url, uid); }
  if ((m = /^\/api\/s\/me\/(avatar|banner)$/.exec(p)) && M === 'PUT') {
    if (!uid) return need();
    const ct = req.headers.get('content-type') || ''; if (!/^image\/(png|jpeg|webp|gif)$/.test(ct)) return J({ error: 'png, jpg, webp or gif' }, 400);
    if (ct === 'image/gif' && uid !== OWNER_ID) { const pu = await env.DB.prepare('SELECT pro_until FROM users WHERE id = ?').bind(uid).first(); if (!isPro(pu && pu.pro_until)) return J({ error: 'pro only gif' }, 402); } // 1.3.11: moving pictures are Pro
    const buf = await req.arrayBuffer(); if (buf.byteLength > (ct === 'image/gif' ? 8 * 1024 ** 2 : MAX_IMG)) return J({ error: 'too big' }, 413); // animated GIFs may be bigger
    const key = `s/i/${uid}/${m[1]}-${rnd(6)}`;
    const old = await env.DB.prepare(`SELECT ${m[1]} k FROM users WHERE id = ?`).bind(uid).first();
    await makeRoom(env, buf.byteLength);
    await env.CLIPS.put(key, buf, { httpMetadata: { contentType: ct } });
    await env.DB.batch([env.DB.prepare(`UPDATE users SET ${m[1]} = ? WHERE id = ?`).bind(key, uid), env.DB.prepare('INSERT INTO media (key, uid, size, created) VALUES (?, ?, ?, ?)').bind(key, uid, buf.byteLength, now())]);
    if (old && old.k && old.k.startsWith('s/')) { await env.CLIPS.delete(old.k).catch(() => {}); await env.DB.prepare('DELETE FROM media WHERE key = ?').bind(old.k).run(); }
    { // the moving picture put aside when Pro ended is not wanted any more
      const kr = await env.DB.prepare('SELECT pro_kept k FROM users WHERE id = ?').bind(uid).first(); let k = {}; try { k = JSON.parse((kr && kr.k) || '{}') || {}; } catch {}
      if (k[m[1]]) { await env.CLIPS.delete(k[m[1]].was).catch(() => {}); await env.DB.prepare('DELETE FROM media WHERE key = ?').bind(k[m[1]].was).run(); delete k[m[1]]; await env.DB.prepare('UPDATE users SET pro_kept = ? WHERE id = ?').bind(Object.keys(k).length ? JSON.stringify(k) : '', uid).run(); }
    }
    return J({ me: await meFull(env, uid, origin) });
  }
  if (p === '/api/s/signout' && M === 'POST') { const h = (req.headers.get('authorization') || '').slice(7); await env.DB.prepare('DELETE FROM sessions WHERE token IN (?, ?)').bind(await tokHash(h), h).run(); if (uid) await hangUp(env, uid, { t: 'out' }, await tokHash(h)); return J({ ok: true }); }

  // new post: the video is the body; title/game/size come in the query; the thumbnail follows in a second request
  if (p === '/api/s/posts' && M === 'POST') {
    if (!uid) return need();
    if (!env.CLIPS) return J({ error: 'storage off' }, 503);
    // sent again by a phone that never heard the answer: the same post, not a second one
    const once = /^[A-Za-z0-9]{8,40}$/.test(url.searchParams.get('once') || '') ? url.searchParams.get('once') : '';
    if (once) { const o = await env.DB.prepare('SELECT post FROM once WHERE uid = ? AND k = ?').bind(uid, once).first(); if (o && o.post) return J({ id: o.post, again: true }); }
    // 1.3.11 Pro: a full-quality clip (up to 4K) already sent in parts to the owner's cloud becomes the post
    const fromCloud = /^[A-Za-z0-9]{4,20}$/.test(url.searchParams.get('cloud') || '') ? url.searchParams.get('cloud') : '';
    let cl = null;
    if (fromCloud) {
      const pu = await env.DB.prepare('SELECT pro_until FROM users WHERE id = ?').bind(uid).first(); if (!isPro(pu && pu.pro_until)) return J({ error: 'pro only' }, 402);
      cl = await env.DB.prepare("SELECT id, r2key, size FROM clips WHERE id = ? AND uid = ? AND keep = 1 AND COALESCE(pend, '') = ''").bind(fromCloud, uid).first();
      if (!cl) return J({ error: 'not found' }, 404);
    }
    const len = cl ? Number(cl.size) : Number(req.headers.get('content-length') || 0);
    if (!len || (!cl && len > MAX_VIDEO)) return J({ error: 'video too big' }, 413);
    const pm = await permsOf(env, uid);
    const dur = Math.round(Number(url.searchParams.get('dur')) || 0); if (dur > (pm.has('long_clips') ? 185 : MAX_SEC)) return J({ error: 'video too long' }, 400);
    const recent = await env.DB.prepare('SELECT COUNT(*) n FROM posts WHERE uid = ? AND created > ?').bind(uid, now() - 864e5).first();
    if (recent.n >= 15 && !pm.has('no_daily_limit')) return J({ error: 'daily limit' }, 429);
    // the game: only a real one, by its proper name (checked against Steam / Wikipedia); a window title or "Desktop" is not a game
    let game = clean(url.searchParams.get('game'), 60);
    if (game) { const gm = await gameMeta(env, game).catch(() => null); game = gm && gm.ok === 1 ? gm.name : gm && gm.ok === -1 ? game : ''; }
    let vis = VIS.includes(url.searchParams.get('vis')) ? url.searchParams.get('vis') : 'public', vis0 = '';
    if ((vis === 'public' || vis === 'unlisted') && (await isPrivate(env, uid))) { vis0 = vis; vis = 'followers'; } // a private account
    const mkey = vis === 'followers' || vis === 'private' ? rnd(24) : '';
    // 1.4.4: an answer to another clip — only one this account can see, from an account that has not blocked it
    let replyTo = '', replyOwner = '';
    const rq = url.searchParams.get('reply') || '';
    if (/^[A-Za-z0-9]{4,20}$/.test(rq)) {
      const t0 = await seePost(env, rq, uid);
      if (!t0 || (t0.uid !== uid && (await blockedBetween(env, uid, t0.uid)))) return J({ error: 'reply target' }, 404);
      replyTo = rq; replyOwner = t0.uid;
    }
    const at = Number(url.searchParams.get('at')) || 0, when = at > now() + 60000 && at < now() + 30 * 864e5 ? Math.round(at) : now(); // scheduled: shows up by itself at that time
    const removed = cl ? 0 : await makeRoom(env, len);
    const id = rnd(10), vkey = cl ? cl.r2key : `s/v/${id}.mp4`;
    if (!cl) await env.CLIPS.put(vkey, req.body, { httpMetadata: { contentType: 'video/mp4' } });
    await env.DB.prepare('INSERT INTO posts (id, uid, title, game, vkey, tkey, w, h, dur, size, created, vis, hq, vis0, mkey) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, uid, (await sget(env)).filter ? filterText(clean(url.searchParams.get('title'), 120) || 'Clip').text : clean(url.searchParams.get('title'), 120) || 'Clip', game, vkey, Number(url.searchParams.get('w')) || 1280, Number(url.searchParams.get('h')) || 720, dur, len, when, vis, cl ? 1 : 0, vis0, mkey).run();
    if (!(await alive(env, uid))) { await wipeClips(env, uid); return need(); } // banned (or deleted) while it was on its way
    if (cl) await env.DB.prepare('DELETE FROM clips WHERE id = ?').bind(cl.id).run(); // the file now belongs to the post (deleted with it)
    if (once) await env.DB.prepare('INSERT OR REPLACE INTO once (uid, k, post, at) VALUES (?, ?, ?, ?)').bind(uid, once, id, now()).run();
    const cv = /^[A-Za-z0-9]{16}$/.test(url.searchParams.get('cover') || '') && (await env.DB.prepare('SELECT id FROM covers WHERE id = ? AND uid = ?').bind(url.searchParams.get('cover'), uid).first());
    if (cv) {
      const o = await env.CLIPS.get(`tmpc/${cv.id}.jpg`), tkey = `s/t/${id}-${rnd(4)}.jpg`;
      if (o) { const im = await o.arrayBuffer(); await env.CLIPS.put(tkey, im, { httpMetadata: { contentType: 'image/jpeg' } }); await env.DB.prepare('UPDATE posts SET tkey = ?, size = size + ? WHERE id = ?').bind(tkey, im.byteLength, id).run(); }
      await env.CLIPS.delete(`tmpc/${cv.id}.jpg`).catch(() => {}); await env.DB.prepare('DELETE FROM covers WHERE id = ?').bind(cv.id).run();
    }
    if (replyTo) {
      await env.DB.prepare('UPDATE posts SET reply_to = ? WHERE id = ?').bind(replyTo, id).run();
      if (replyOwner && replyOwner !== uid) await env.DB.prepare('INSERT INTO notes (id, uid, actor, kind, post, body, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(rnd(12), replyOwner, uid, 'replyclip', id, '', now()).run().catch(() => {});
    }
    if (ctx && ctx.waitUntil) ctx.waitUntil(trophyCheck(env, uid).then(() => achCheck(env, uid)).then(() => pushNotes(env)).catch(() => {})); else { await trophyCheck(env, uid); await achCheck(env, uid); }
    await addXp(env, uid, XP.post);
    await setTags(env, id, url.searchParams.get('title') || '', when);
    logIt(env, req, uid, 'post', id, url.searchParams.get('title') || '');
    return J({ id, vis, removedOld: removed, at: when > now() ? when : undefined });
  }
  if ((m = /^\/api\/s\/posts\/([A-Za-z0-9]+)\/thumb$/.exec(p)) && M === 'PUT') {
    if (!uid) return need();
    const post = await env.DB.prepare('SELECT uid, tkey, vis, mkey FROM posts WHERE id = ?').bind(m[1]).first();
    if (!post || post.uid !== uid) return J({ error: 'not yours' }, 403);
    const buf = await req.arrayBuffer(); if (buf.byteLength > MAX_IMG) return J({ error: 'too big' }, 413);
    // a new cover replaces the old one (its size no longer counts)
    let old = 0; if (post.tkey) { try { const h = await env.CLIPS.head(post.tkey); old = h ? h.size : 0; } catch {} }
    const tkey = `s/t/${m[1]}-${rnd(4)}.jpg`;
    await env.CLIPS.put(tkey, buf, { httpMetadata: { contentType: 'image/jpeg' } });
    await env.DB.prepare('UPDATE posts SET tkey = ?, size = MAX(0, size + ? - ?) WHERE id = ?').bind(tkey, buf.byteLength, old, m[1]).run();
    if (post.tkey && post.tkey !== tkey) await env.CLIPS.delete(post.tkey).catch(() => {});
    return J({ ok: true, thumb: pmedia(origin, post, tkey) });
  }
  // what Qumrh knows about a game name (real game or not, proper name, cover) — public, the result is kept
  if (p === '/api/s/gamecheck') { const n = clean(url.searchParams.get('name'), 60); if (!n) return J({ error: 'name' }, 400); const g = await gameMeta(env, n).catch((e) => ({ error: String(e.message || e) })); return J({ ...g, cover: g.ok === 1 ? coverUrl(origin, g.name) : '' }); }
  // every game Qumrh knows (for the game picker when posting): name + cover
  if (p === '/api/s/games/all') {
    const mm = await metaMap(env), out = [], seen = new Set();
    for (const g of mm.values()) { const k = gkey(g.name); if (seen.has(k)) continue; seen.add(k); out.push({ name: g.name, cover: g.cover ? coverUrl(origin, g.name) : '' }); }
    for (const n of CATALOG) { const k = gkey(n); if (seen.has(k)) continue; seen.add(k); out.push({ name: n, cover: '' }); }
    out.sort((a, b) => a.name.localeCompare(b.name));
    return new Response(JSON.stringify({ games: out }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  }
  if (p === '/api/s/games') {
    await tidyGames(env, 3).catch(() => {}); // older clips: proper game names, and no more "games" that aren't
    const warm = warmGames(env, 6).catch(() => {});
    if (ctx && ctx.waitUntil) ctx.waitUntil(warm); else await warm;
    const followed = uid ? ((await env.DB.prepare('SELECT game FROM game_follows WHERE uid = ?').bind(uid).all()).results || []).map((x) => x.game) : [];
    return J({ games: await gameRow(env, origin, visOk(uid) + hideU(uid, 'p.uid')), followed });
  }
  // a game's page: its art, how many clips / players / followers, the best clips of the week
  if (p === '/api/s/game') {
    const name = clean(url.searchParams.get('name'), 60); if (!name) return J({ error: 'name' }, 400);
    const m = (await metaMap(env)).get(gkey(name)); const gname = m ? m.name : name;
    const lk = mineCols(uid);
    const week = now() - 7 * 864e5;
    const [st, fo, me, top, tk] = await Promise.all([
      env.DB.prepare(`SELECT COUNT(*) n, COUNT(DISTINCT p.uid) players, COALESCE(SUM(p.created > ?), 0) wk, COALESCE(SUM(p.views), 0) views FROM posts p JOIN users u ON u.id = p.uid WHERE ${OK_USER} AND ${visOk(uid)} AND p.game = ?`).bind(week, gname).first(),
      env.DB.prepare('SELECT COUNT(*) n FROM game_follows WHERE game = ?').bind(gname).first(),
      uid ? env.DB.prepare('SELECT 1 x FROM game_follows WHERE uid = ? AND game = ?').bind(uid, gname).first() : null,
      env.DB.prepare(`SELECT ${POST_COLS}${lk} FROM posts p JOIN users u ON u.id = p.uid WHERE ${OK_USER} AND ${visOk(uid)} AND p.game = ? AND p.created > ? ${hideU(uid, 'p.uid')} ORDER BY (p.likes * 5 + p.views + p.comments * 3) DESC LIMIT 12`).bind(gname, week).all(),
      env.DB.prepare(`SELECT tkey FROM posts p WHERE p.game = ? AND ${PUB} AND p.tkey IS NOT NULL ORDER BY p.likes DESC, p.created DESC LIMIT 1`).bind(gname).first()
    ]);
    let best = top.results || [], allTime = false;
    if (best.length < 3) { best = (await env.DB.prepare(`SELECT ${POST_COLS}${lk} FROM posts p JOIN users u ON u.id = p.uid WHERE ${OK_USER} AND ${visOk(uid)} AND p.game = ?${hideU(uid, 'p.uid')} ORDER BY (p.likes * 5 + p.views + p.comments * 3) DESC LIMIT 12`).bind(gname).all()).results || []; allTime = true; }
    return J({ game: gameOut(origin, m || { name: gname }, st ? st.n : 0, tk && tk.tkey), stats: { posts: st ? st.n : 0, players: st ? st.players : 0, week: st ? st.wk : 0, views: st ? st.views : 0, followers: fo ? fo.n : 0 }, following: !!me, allTime, top: await withRx(env, uid, best.map((x) => postOut(x, origin))) });
  }
  if (p === '/api/s/game/follow' && (M === 'POST' || M === 'DELETE')) {
    if (!uid) return need();
    const name = clean(url.searchParams.get('name'), 60); if (!name) return J({ error: 'name' }, 400);
    const m = (await metaMap(env)).get(gkey(name)); if (!m) return J({ error: 'not a game' }, 404);
    if (M === 'POST') await env.DB.prepare('INSERT OR IGNORE INTO game_follows (uid, game, created) VALUES (?, ?, ?)').bind(uid, m.name, now()).run();
    else await env.DB.prepare('DELETE FROM game_follows WHERE uid = ? AND game = ?').bind(uid, m.name).run();
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM game_follows WHERE game = ?').bind(m.name).first();
    return J({ ok: true, following: M === 'POST', followers: n ? n.n : 0 });
  }
  if (p === '/api/s/feed') {
    const tab = url.searchParams.get('tab') || 'all', before = Number(url.searchParams.get('before')) || now() + 1, game = clean(url.searchParams.get('game'), 60);
    const lk = mineCols(uid);
    let q;
    if (tab === 'following') {
      if (!uid) return need();
      q = env.DB.prepare(`SELECT ${POST_COLS}${lk} FROM posts p JOIN users u ON u.id = p.uid WHERE ${OK_USER} AND ${visOk(uid)}${hideU(uid, 'p.uid')} AND p.created < ? AND (p.uid IN (SELECT b FROM follows WHERE a = ?) OR p.uid = ? OR p.game IN (SELECT game FROM game_follows WHERE uid = ?)) ORDER BY p.created DESC LIMIT 20`).bind(before, uid, uid, uid);
    } else if (tab === 'top') {
      q = env.DB.prepare(`SELECT ${POST_COLS}${lk} FROM posts p JOIN users u ON u.id = p.uid WHERE ${OK_USER} AND ${visOk(uid)}${hideU(uid, 'p.uid')} AND p.created > ? ORDER BY (p.likes * 5 + p.views + p.comments * 3) DESC LIMIT 30`).bind(now() - 7 * 864e5);
    } else if (game && url.searchParams.get('sort') === 'top') q = env.DB.prepare(`SELECT ${POST_COLS}${lk} FROM posts p JOIN users u ON u.id = p.uid WHERE ${OK_USER} AND ${visOk(uid)}${hideU(uid, 'p.uid')} AND p.created < ? AND p.game = ? ORDER BY (p.likes * 5 + p.views + p.comments * 3) DESC LIMIT 60`).bind(now() + 1, game); // 1.4.10: a game's most popular clips
    else if (game) q = env.DB.prepare(`SELECT ${POST_COLS}${lk} FROM posts p JOIN users u ON u.id = p.uid WHERE ${OK_USER} AND ${visOk(uid)}${hideU(uid, 'p.uid')} AND p.created < ? AND p.game = ? ORDER BY p.created DESC LIMIT 20`).bind(before, game);
    else q = env.DB.prepare(`SELECT ${POST_COLS}${lk} FROM posts p JOIN users u ON u.id = p.uid WHERE ${OK_USER} AND ${visOk(uid)}${hideU(uid, 'p.uid')} AND p.created < ? ORDER BY p.created DESC LIMIT 20`).bind(before);
    const { results } = await q.all();
    const posts = await withRx(env, uid, (results || []).map((x) => postOut(x, origin)));
    // 1.4.10: whom you follow among these players (the phone app shows a follow button on the others)
    if (uid && posts.length) {
      const ids = [...new Set(posts.map((x) => x.user && x.user.id).filter(Boolean))];
      const fol = new Set(((await env.DB.prepare(`SELECT b FROM follows WHERE a = ? AND b IN (${ids.map(() => '?').join()})`).bind(uid, ...ids).all().catch(() => ({ results: [] }))).results || []).map((x) => x.b));
      for (const x of posts) if (x.user) x.user.followed = fol.has(x.user.id);
    }
    return J({ posts });
  }
  if ((m = /^\/api\/s\/u\/([^/]{1,120})$/.exec(p))) {
    let hd; try { hd = decodeURIComponent(m[1]).normalize('NFC'); } catch { hd = m[1]; }
    const u = await env.DB.prepare('SELECT id, handle, name, bio, avatar, banner, accent, created, verified, role, links, gids, pinned, hero, banned, xp, frame, hide_fol, fol_label, hide_fwg, hide_rep, hide_ach, nfx, showcase, pro_since, pro_until, private FROM users WHERE handle = ?').bind(hd).first();
    if (!u || u.banned) return J({ error: 'not found' }, 404);
    // blocks: someone who blocked you is "not found" for you; someone you blocked shows only the way to unblock
    let rel = { blocked: false, muted: false };
    if (uid && uid !== u.id) {
      const ks = ((await env.DB.prepare('SELECT a, kind FROM blocks WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)').bind(uid, u.id, u.id, uid).all()).results || []);
      if (ks.some((k) => k.a === u.id && k.kind === 'block') && uid !== OWNER_ID) return J({ error: 'not found' }, 404);
      rel = { blocked: ks.some((k) => k.a === uid && k.kind === 'block'), muted: ks.some((k) => k.a === uid && k.kind === 'mute') };
      if (rel.blocked) return J({ user: { ...userOut(u, origin), isMe: false, blockedByMe: true, mutedByMe: rel.muted, followers: 0, following: 0, likes: 0, views: 0, posts: 0 }, posts: [] });
    }
    const lk = mineCols(uid);
    const [posts, fo, fi, st, me] = await Promise.all([
      env.DB.prepare(`SELECT ${POST_COLS}${lk} FROM posts p JOIN users u ON u.id = p.uid WHERE p.uid = ? AND ${visOk(uid, false, true)} ORDER BY p.created DESC LIMIT 60`).bind(u.id).all(),
      env.DB.prepare('SELECT COUNT(*) n FROM follows WHERE b = ?').bind(u.id).first(),
      env.DB.prepare('SELECT COUNT(*) n FROM follows WHERE a = ?').bind(u.id).first(),
      env.DB.prepare(`SELECT COALESCE(SUM(p.likes),0) l, COALESCE(SUM(p.views),0) v, COUNT(*) n FROM posts p WHERE p.uid = ? AND ${visOk(uid, false, true)}`).bind(u.id).first(),
      uid ? env.DB.prepare('SELECT 1 x FROM follows WHERE a = ? AND b = ?').bind(uid, u.id).first() : null,
    ]);
    const asked = u.private && uid && !me ? !!(await env.DB.prepare('SELECT 1 x FROM follow_req WHERE a = ? AND b = ?').bind(uid, u.id).first()) : false;
    const [tr, ach] = await Promise.all([trophiesOf(env, u.id), achOf(env, u.id, false)]);
    const other = uid !== u.id; // what the player chose to hide is hidden from everyone but them
    if (other && u.hide_ach) { ach.list = []; ach.seasons = []; ach.showcase.ach = []; tr.list = []; }
    // the pinned clip is on the page however old it is
    if (u.pinned && !(posts.results || []).some((x) => x.id === u.pinned)) { const pn = await env.DB.prepare(`SELECT ${POST_COLS}${lk} FROM posts p JOIN users u ON u.id = p.uid WHERE p.id = ? AND p.uid = ? AND ${visOk(uid, false, true)}`).bind(u.pinned, u.id).first(); if (pn) posts.results.push(pn); }
    // the games this player posts from the most
    const seeAll = !u.private || uid === u.id || me || uid === OWNER_ID;
    const gl = seeAll ? ((await env.DB.prepare(`SELECT p.game g, COUNT(*) n, (SELECT x.tkey FROM posts x WHERE x.uid = p.uid AND x.game = p.game AND COALESCE(x.vis, 'public') = 'public' ORDER BY x.views DESC LIMIT 1) t FROM posts p WHERE p.uid = ? AND COALESCE(p.game, '') != '' AND ${visOk(uid, false, true)} GROUP BY p.game ORDER BY n DESC, MAX(p.created) DESC LIMIT 8`).bind(u.id).all()).results || []) : [];
    const gm = gl.length ? await metaMap(env) : null, gamesOut = gl.map((x) => { const q = gm.get(gkey(x.g)); return { name: x.g, n: x.n, cover: q && q.cover ? `${origin}/g/cover/${gkey(x.g)}` : '', thumb: media(origin, x.t) }; });
    const scPost = ach.showcase.post ? (posts.results || []).find((x) => x.id === ach.showcase.post) : null;
    return J({ user: { ...userOut(u, origin), nfx: ach.nfx, ach: { list: ach.list.filter((x) => x.got), seasons: ach.seasons, showcase: { ach: ach.showcase.ach, post: scPost ? postOut(scPost, origin) : null } }, level: lvObj(u.id, u.xp), followers: (u.hide_fol || u.fol_label) && uid !== u.id ? null : fo.n, hideFollowers: !!u.hide_fol, followersLabel: u.hide_fol ? '' : u.fol_label || '', following: other && u.hide_fwg ? null : fi.n, hideFollowing: !!u.hide_fwg, hideReposts: !!u.hide_rep, hideAch: !!u.hide_ach, likes: st.l, views: st.v, posts: st.n, games: gamesOut, isMe: uid === u.id, followed: !!me, private: !!u.private, requested: asked, locked: !!u.private && uid !== u.id && !me && uid !== OWNER_ID, mutedByMe: rel.muted, blockedByMe: false, trophies: tr }, posts: await withRx(env, uid, (posts.results || []).map((x) => postOut(x, origin))) });
  }
  // 1.4.4: the clips that answer a clip (newest first)
  if ((m = /^\/api\/s\/posts\/([A-Za-z0-9]+)\/replies$/.exec(p)) && M === 'GET') {
    const t0 = await seePost(env, m[1], uid); if (!t0) return J({ error: 'not found' }, 404);
    const { results } = await env.DB.prepare(`SELECT ${POST_COLS}${mineCols(uid)} FROM posts p JOIN users u ON u.id = p.uid WHERE p.reply_to = ? AND ${OK_USER} AND ${visOk(uid)}${hideU(uid, 'p.uid')} ORDER BY p.created DESC LIMIT 40`).bind(m[1]).all();
    return J({ posts: await withRx(env, uid, (results || []).map((x) => postOut(x, origin))) });
  }
  if ((m = /^\/api\/s\/posts\/([A-Za-z0-9]+)$/.exec(p))) {
    const id = m[1];
    if (M === 'DELETE') {
      if (!uid) return need();
      const post = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first();
      if (!post || post.uid !== uid) return J({ error: 'not yours' }, 403);
      await deletePost(env, post); return J({ ok: true });
    }
    if (M === 'PATCH') { // the owner changes who can see the clip
      if (!uid) return need();
      const b = await req.json().catch(() => ({})); if (!VIS.includes(b.vis)) return J({ error: 'vis' }, 400);
      const open = b.vis === 'public' || b.vis === 'unlisted', priv = open && (await isPrivate(env, uid)), vis = priv ? 'followers' : b.vis; // a private account: its followers at most
      const r = await env.DB.prepare(`UPDATE posts SET vis = ?, vis0 = ?${vis === 'followers' || vis === 'private' ? ", mkey = CASE WHEN COALESCE(mkey, '') = '' OR COALESCE(vis, 'public') IN ('public', 'unlisted') THEN lower(hex(randomblob(12))) ELSE mkey END" : ''} WHERE id = ? AND uid = ?`).bind(vis, priv ? b.vis : '', id, uid).run();
      if (!r.meta.changes) return J({ error: 'not yours' }, 403);
      MEDIA_OK.delete(id); return J({ ok: true, vis, private: priv });
    }
    const lk = mineCols(uid);
    const post = await env.DB.prepare(`SELECT ${POST_COLS}${lk} FROM posts p JOIN users u ON u.id = p.uid WHERE p.id = ? AND ${OK_USER} AND ${visOk(uid, true, true)}`).bind(id).first();
    if (!post) return J({ error: 'not found' }, 404);
    if (uid !== OWNER_ID && (await blockedBetween(env, uid, post.uid))) return J({ error: 'not found' }, 404);
    const fol = uid && uid !== post.uid ? !!(await env.DB.prepare('SELECT 1 x FROM follows WHERE a = ? AND b = ?').bind(uid, post.uid).first()) : false;
    const { results } = await env.DB.prepare(`SELECT c.id, c.body, c.created, c.reply_to, u.handle, u.name, u.avatar, u.verified, u.role, u.frame, u.xp, u.id uid FROM comments c JOIN users u ON u.id = c.uid WHERE c.pid = ? AND ${OK_USER}${hideU(uid, 'c.uid')} ORDER BY c.created ASC LIMIT 200`).bind(id).all();
    const modDel = uid ? (await permsOf(env, uid)).has('delete_comments') : false;
    const pin = post.pin_cid && (results || []).some((c) => c.id === post.pin_cid && !c.reply_to) ? post.pin_cid : null;
    const rp = await env.DB.prepare('SELECT COUNT(*) n, MAX(uid = ?) me FROM reposts WHERE pid = ?').bind(uid || '', id).first();
    return J({ post: { ...(await withRx(env, uid, [postOut(post, origin)]))[0], reposts: rp ? rp.n : 0, reposted: !!(rp && rp.me) }, following: fol, mine: !!uid && uid === post.uid, pinned: pin, canPin: !!uid && uid === post.uid, comments: (results || []).map((c) => ({ id: c.id, body: c.body, created: c.created, replyTo: c.reply_to || null, mine: c.uid === uid, pinned: c.id === pin, canDelete: !!uid && (c.uid === uid || post.uid === uid || (modDel && (c.uid !== OWNER_ID || uid === OWNER_ID))), byStaff: modDel && c.uid !== uid && post.uid !== uid, user: { id: c.uid, handle: c.handle, name: c.name, avatar: media(origin, c.avatar), verified: !!c.verified, role: c.role || '', frame: FRAMES[c.frame] ? c.frame : '', lv: levelOf(c.xp).level } })) });
  }
  // one view per person (signed in: the account; otherwise the network address, hashed), never the clip's own owner
  if ((m = /^\/api\/s\/posts\/([A-Za-z0-9]+)\/view$/.exec(p)) && M === 'POST') {
    const post = await seePost(env, m[1], uid); if (!post) return J({ ok: true });
    if (uid && uid === post.uid) return J({ ok: true, own: true });
    let viewer = uid ? 'u:' + uid : '';
    if (!viewer) { const ip = req.headers.get('cf-connecting-ip') || ''; const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + '|' + (req.headers.get('user-agent') || '') + '|rw')); viewer = 'a:' + [...new Uint8Array(d)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join(''); }
    const r = await env.DB.prepare('INSERT OR IGNORE INTO views (pid, viewer, created) VALUES (?, ?, ?)').bind(m[1], viewer, now()).run();
    if (r.meta.changes) {
      await env.DB.prepare('UPDATE posts SET views = views + 1 WHERE id = ?').bind(m[1]).run();
      // a round number of views: tell the owner once (100, 500, 1K, 5K, 10K, 50K, 100K, 1M)
      const v = await env.DB.prepare('SELECT views FROM posts WHERE id = ?').bind(m[1]).first();
      if (v && VIEW_MARKS.includes(v.views)) await env.DB.prepare("INSERT INTO notes (id, uid, actor, kind, post, body, created) VALUES (?, ?, ?, 'views', ?, ?, ?)").bind(rnd(12), post.uid, post.uid, m[1], String(v.views), now()).run().catch(() => {});
    }
    return J({ ok: true, counted: !!r.meta.changes });
  }
  if ((m = /^\/api\/s\/posts\/([A-Za-z0-9]+)\/like$/.exec(p))) {
    if (!uid) return need();
    const sp = M === 'POST' ? await seePost(env, m[1], uid) : null;
    if (M === 'POST' && (!sp || (await blockedBetween(env, uid, sp.uid)))) return J({ error: 'not found' }, 404);
    if (M === 'POST') { const r = await env.DB.prepare('INSERT OR IGNORE INTO likes (pid, uid, created) VALUES (?, ?, ?)').bind(m[1], uid, now()).run(); if (r.meta.changes) { await env.DB.prepare('UPDATE posts SET likes = likes + 1 WHERE id = ?').bind(m[1]).run(); const o = await env.DB.prepare('SELECT uid FROM posts WHERE id = ?').bind(m[1]).first(); if (o) { await notify(env, o.uid, uid, 'like', m[1]); if (o.uid !== uid) await addXp(env, o.uid, XP.like); } } }
    if (M === 'DELETE') { const r = await env.DB.prepare('DELETE FROM likes WHERE pid = ? AND uid = ?').bind(m[1], uid).run(); if (r.meta.changes) { await env.DB.prepare('UPDATE posts SET likes = MAX(0, likes - 1) WHERE id = ?').bind(m[1]).run(); const o = await env.DB.prepare('SELECT uid FROM posts WHERE id = ?').bind(m[1]).first(); if (o && o.uid !== uid) await addXp(env, o.uid, -XP.like); } }
    const x = await env.DB.prepare('SELECT likes FROM posts WHERE id = ?').bind(m[1]).first();
    return J({ likes: x ? x.likes : 0, liked: M === 'POST' });
  }
  if ((m = /^\/api\/s\/posts\/([A-Za-z0-9]+)\/comments$/.exec(p)) && M === 'POST') {
    if (!uid) return need();
    const b = await req.json().catch(() => ({})); let body = clean(b.body, 500); if (!body) return J({ error: 'empty' }, 400);
    const o = await seePost(env, m[1], uid); if (!o || (await blockedBetween(env, uid, o.uid))) return J({ error: 'not found' }, 404);
    const cfg = await sget(env);
    // slow down spam: a few comments a minute, and never the same words twice in a row
    if (uid !== OWNER_ID) {
      const recent = await env.DB.prepare('SELECT COUNT(*) n FROM comments WHERE uid = ? AND created > ?').bind(uid, now() - 60e3).first();
      if (recent.n >= Math.max(1, Number(cfg.perMinute) || 5)) return J({ error: 'slow down' }, 429);
      if (await env.DB.prepare('SELECT 1 x FROM comments WHERE uid = ? AND pid = ? AND body = ? AND created > ?').bind(uid, m[1], body, now() - 10 * 60e3).first()) return J({ error: 'duplicate' }, 429);
    }
    if (cfg.filter) body = filterText(body).text;
    // a reply always hangs under the first comment of its thread
    let replyTo = null, parent = null;
    if (b.replyTo) { parent = await env.DB.prepare('SELECT id, uid, reply_to FROM comments WHERE id = ? AND pid = ?').bind(String(b.replyTo), m[1]).first(); if (parent) replyTo = parent.reply_to || parent.id; }
    if (parent && (await blockedBetween(env, uid, parent.uid))) return J({ error: 'blocked' }, 403);
    const id = rnd(10);
    await env.DB.batch([env.DB.prepare('INSERT INTO comments (id, pid, uid, body, created, reply_to) VALUES (?, ?, ?, ?, ?, ?)').bind(id, m[1], uid, body, now(), replyTo), env.DB.prepare('UPDATE posts SET comments = comments + 1 WHERE id = ?').bind(m[1])]);
    const u = await meOf(env, uid);
    const told = new Set([uid]);
    if (parent && !told.has(parent.uid)) { await notify(env, parent.uid, uid, 'reply', m[1], body); told.add(parent.uid); }
    // @mentions (up to 5 people)
    const tags = [...new Set([...body.matchAll(/@([\p{L}\p{N}_.]{1,30})/gu)].map((x) => x[1]))].slice(0, 5);
    for (const tg of tags) { const mu = await env.DB.prepare('SELECT id FROM users WHERE lower(handle) = lower(?) AND COALESCE(banned, 0) = 0').bind(tg).first(); if (mu && !told.has(mu.id)) { await notify(env, mu.id, uid, 'mention', m[1], body); told.add(mu.id); } }
    if (!told.has(o.uid)) await notify(env, o.uid, uid, 'comment', m[1], body);
    if (o.uid !== uid) await addXp(env, o.uid, XP.comment); await addXp(env, uid, XP.comment_out);
    return J({ comment: { id, body, created: now(), replyTo, mine: true, canDelete: true, user: { id: uid, handle: u.handle, name: u.name, avatar: media(origin, u.avatar), verified: !!u.verified, role: u.role || '', frame: FRAMES[u.frame] ? u.frame : '', lv: levelOf(u.xp).level } } });
  }
  // repost someone's public clip on your profile, with a line of your own (it stays theirs)
  if ((m = /^\/api\/s\/posts\/([A-Za-z0-9]+)\/repost$/.exec(p)) && (M === 'POST' || M === 'DELETE')) {
    if (!uid) return need();
    if (M === 'DELETE') { await env.DB.prepare('DELETE FROM reposts WHERE uid = ? AND pid = ?').bind(uid, m[1]).run(); return J({ ok: true, reposted: false }); }
    const po = await env.DB.prepare(`SELECT p.uid FROM posts p WHERE p.id = ? AND ${visOk(null)}`).bind(m[1]).first();
    if (!po) return J({ error: 'not found' }, 404);
    if (po.uid === uid) return J({ error: 'own clip' }, 400);
    if (await blockedBetween(env, uid, po.uid)) return J({ error: 'not found' }, 404);
    const b = await req.json().catch(() => ({})); let body = clean(String(b.body || ''), 200); if ((await sget(env)).filter) body = filterText(body).text;
    const r = await env.DB.prepare('INSERT OR REPLACE INTO reposts (uid, pid, body, created) VALUES (?, ?, ?, ?)').bind(uid, m[1], body, now()).run();
    if (r.meta.changes) await notify(env, po.uid, uid, 'repost', m[1], body);
    return J({ ok: true, reposted: true });
  }
  if ((m = /^\/api\/s\/u\/([^/]{1,120})\/reposts$/.exec(p)) && M === 'GET') {
    let hd; try { hd = decodeURIComponent(m[1]).normalize('NFC'); } catch { hd = m[1]; }
    const u = await env.DB.prepare('SELECT id, hide_rep, private FROM users WHERE handle = ? AND COALESCE(banned, 0) = 0').bind(hd).first(); if (!u) return J({ error: 'not found' }, 404);
    if (await lockedFor(env, u, uid)) return J({ posts: [], private: true });
    if (u.hide_rep && uid !== u.id) return J({ posts: [], hidden: true });
    const { results } = await env.DB.prepare(`SELECT ${POST_COLS}${mineCols(uid)}, r.body rbody, r.created rat FROM reposts r JOIN posts p ON p.id = r.pid JOIN users u ON u.id = p.uid WHERE r.uid = ? AND ${OK_USER} AND ${visOk(uid)}${hideU(uid, 'p.uid')} ORDER BY r.created DESC LIMIT 60`).bind(u.id).all();
    return J({ posts: await withRx(env, uid, (results || []).map((x) => ({ ...postOut(x, origin), repost: { body: x.rbody || '', at: x.rat } }))) });
  }
  // asking for the blue check (one request at a time; the team answers it in the panel)
  // your Discord channels: only you can read them (a webhook address lets anyone post to that channel)
  if (p === '/api/s/me/hooks') {
    if (!uid) return need();
    if (M === 'GET') { const r = await env.DB.prepare('SELECT data, updated FROM user_hooks WHERE uid = ?').bind(uid).first(); let l = []; try { l = JSON.parse((r && r.data) || '[]'); } catch {} return J({ hooks: l, updated: (r && r.updated) || 0 }); }
    if (M === 'PUT') {
      const b = await req.json().catch(() => ({}));
      const l = (Array.isArray(b.hooks) ? b.hooks : []).slice(0, 25).map((h) => ({ id: clean(h.id, 24) || rnd(8), name: clean(h.name, 80) || 'Discord', server: clean(h.server, 80), url: String(h.url || '').trim() }))
        .filter((h) => /^https:\/\/(canary\.|ptb\.)?(discord|discordapp)\.com\/api\/webhooks\/\d{5,30}\/[\w-]{20,120}$/.test(h.url));
      await env.DB.prepare('INSERT OR REPLACE INTO user_hooks (uid, data, updated) VALUES (?, ?, ?)').bind(uid, JSON.stringify(l), now()).run();
      return J({ ok: true, hooks: l });
    }
    return J({ error: 'method' }, 405);
  }
  if (p === '/api/s/me/verify') {
    if (!uid) return need();
    if (M === 'GET') { const r = await env.DB.prepare('SELECT status, created, done FROM verify_req WHERE uid = ?').bind(uid).first(); return J({ req: r || null }); }
    if (M === 'POST') {
      const me = await env.DB.prepare('SELECT verified FROM users WHERE id = ?').bind(uid).first(); if (me && me.verified) return J({ error: 'already verified' }, 400);
      const old = await env.DB.prepare('SELECT status, done FROM verify_req WHERE uid = ?').bind(uid).first();
      if (old && old.status === 'wait') return J({ error: 'already asked' }, 429);
      if (old && old.status === 'no' && now() - (old.done || 0) < 7 * 864e5) return J({ error: 'wait a week' }, 429);
      const b = await req.json().catch(() => ({}));
      await env.DB.prepare("INSERT OR REPLACE INTO verify_req (uid, note, created, status, done) VALUES (?, ?, ?, 'wait', NULL)").bind(uid, clean(String(b.note || ''), 500), now()).run();
      logIt(env, req, uid, 'verify.ask', uid, '');
      return J({ ok: true });
    }
  }
  // the public explore page: the week's best clips and the hashtags people use most
  if (p === '/api/s/explore' && M === 'GET') {
    const week = now() - 7 * 864e5;
    const [top, tags, games] = await Promise.all([
      env.DB.prepare(`SELECT ${POST_COLS}${mineCols(uid)} FROM posts p JOIN users u ON u.id = p.uid WHERE ${OK_USER} AND ${visOk(null)}${hideU(uid, 'p.uid')} AND p.created > ? ORDER BY (p.likes * 5 + p.views + p.comments * 3) DESC LIMIT 24`).bind(week).all(),
      env.DB.prepare(`SELECT t.tag, COUNT(*) n FROM post_tags t JOIN posts p ON p.id = t.pid WHERE ${visOk(null)} AND t.created > ? GROUP BY t.tag ORDER BY n DESC LIMIT 16`).bind(now() - 30 * 864e5).all(),
      env.DB.prepare(`SELECT p.game, COUNT(*) n FROM posts p WHERE ${visOk(null)} AND p.game != '' AND p.created > ? GROUP BY p.game ORDER BY n DESC LIMIT 10`).bind(now() - 30 * 864e5).all(),
    ]);
    // only clips posted in the last 7 days; an empty week shows an empty state, never older clips
    const list = top.results || [];
    return J({ posts: await withRx(env, uid, list.map((x) => postOut(x, origin))), tags: tags.results || [], games: games.results || [] });
  }
  // the clip's owner pins one comment to the top (PUT {cid}) or unpins it (DELETE)
  if ((m = /^\/api\/s\/posts\/([A-Za-z0-9]+)\/pin$/.exec(p)) && (M === 'PUT' || M === 'DELETE')) {
    if (!uid) return need();
    const po = await env.DB.prepare('SELECT uid FROM posts WHERE id = ?').bind(m[1]).first();
    if (!po || po.uid !== uid) return J({ error: 'not yours' }, 403);
    let cid = '';
    if (M === 'PUT') { const b = await req.json().catch(() => ({})); const c = await env.DB.prepare('SELECT id, reply_to FROM comments WHERE id = ? AND pid = ?').bind(String(b.cid || ''), m[1]).first(); if (!c || c.reply_to) return J({ error: 'not found' }, 404); cid = c.id; }
    await env.DB.prepare('UPDATE posts SET pin_cid = ? WHERE id = ?').bind(cid, m[1]).run();
    return J({ ok: true, pinned: cid || null });
  }
  // every clip with a hashtag
  if ((m = /^\/api\/s\/tags\/([^/]{1,120})$/.exec(p)) && M === 'GET') {
    let tag; try { tag = decodeURIComponent(m[1]).normalize('NFC').replace(/^#/, '').toLowerCase(); } catch { tag = ''; }
    if (!/^[\p{L}\p{N}_]{2,30}$/u.test(tag)) return J({ error: 'not found' }, 404);
    const before = Number(url.searchParams.get('before')) || now() + 1;
    const { results } = await env.DB.prepare(`SELECT ${POST_COLS}${mineCols(uid)} FROM post_tags t JOIN posts p ON p.id = t.pid JOIN users u ON u.id = p.uid WHERE t.tag = ? AND p.created < ? AND ${OK_USER} AND ${visOk(uid)}${hideU(uid, 'p.uid')} ORDER BY p.created DESC LIMIT 30`).bind(tag, before).all();
    const cnt = before > now() ? await env.DB.prepare(`SELECT COUNT(*) n FROM post_tags t JOIN posts p ON p.id = t.pid JOIN users u ON u.id = p.uid WHERE t.tag = ? AND ${OK_USER} AND ${visOk(uid)}`).bind(tag).first() : null;
    return J({ tag, total: cnt ? cnt.n : undefined, posts: await withRx(env, uid, (results || []).map((x) => postOut(x, origin))) });
  }
  if ((m = /^\/api\/s\/comments\/([A-Za-z0-9]+)$/.exec(p)) && M === 'DELETE') {
    if (!uid) return need();
    const c = await env.DB.prepare('SELECT c.uid, c.pid, c.body, p.uid owner FROM comments c JOIN posts p ON p.id = c.pid WHERE c.id = ?').bind(m[1]).first();
    if (!c) return J({ error: 'not found' }, 404);
    const mod = c.uid !== uid && c.owner !== uid; // someone else's comment on someone else's clip: needs the "delete comments" right
    if (mod && (!(await permsOf(env, uid)).has('delete_comments') || (c.uid === OWNER_ID && uid !== OWNER_ID))) return J({ error: 'not yours' }, 403);
    if (mod) logIt(env, req, uid, 'admin.comment.delete', m[1], String(c.body || '').slice(0, 120));
    const kids = await env.DB.prepare('SELECT COUNT(*) n FROM comments WHERE reply_to = ?').bind(m[1]).first();
    await env.DB.batch([env.DB.prepare('DELETE FROM comments WHERE id = ? OR reply_to = ?').bind(m[1], m[1]), env.DB.prepare('UPDATE posts SET comments = MAX(0, comments - ?) WHERE id = ?').bind(1 + kids.n, c.pid)]);
    return J({ ok: true, removed: 1 + kids.n });
  }
  if ((m = /^\/api\/s\/follow\/([A-Za-z0-9]+)$/.exec(p))) {
    if (!uid) return need();
    if (m[1] === uid) return J({ error: 'self' }, 400);
    if (M === 'POST' && (await blockedBetween(env, uid, m[1]))) return J({ error: 'blocked' }, 403);
    // 1.4.7: a private account is asked first; it follows once they say yes
    let requested = false;
    if (M === 'POST' && (await isPrivate(env, m[1])) && !(await env.DB.prepare('SELECT 1 x FROM follows WHERE a = ? AND b = ?').bind(uid, m[1]).first())) {
      requested = true;
      const r = await env.DB.prepare('INSERT OR IGNORE INTO follow_req (a, b, created) VALUES (?, ?, ?)').bind(uid, m[1], now()).run();
      if (r.meta.changes) await notify(env, m[1], uid, 'freq');
    } else if (M === 'POST') { const r = await env.DB.prepare('INSERT OR IGNORE INTO follows (a, b, created) VALUES (?, ?, ?)').bind(uid, m[1], now()).run(); if (r.meta.changes) await notify(env, m[1], uid, 'follow'); }
    if (M === 'DELETE') {
      await env.DB.prepare('DELETE FROM follows WHERE a = ? AND b = ?').bind(uid, m[1]).run();
      const r = await env.DB.prepare('DELETE FROM follow_req WHERE a = ? AND b = ?').bind(uid, m[1]).run();
      if (r.meta.changes) await env.DB.prepare("DELETE FROM notes WHERE uid = ? AND actor = ? AND kind = 'freq'").bind(m[1], uid).run();
    }
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM follows WHERE b = ?').bind(m[1]).first();
    return J({ followed: M === 'POST' && !requested, requested, followers: n.n });
  }
  if (p === '/api/s/search') {
    const q = clean(url.searchParams.get('q'), 30).toLowerCase(); if (q.length < 1) return J({ users: [], games: [] });
    const like = `%${q.replace(/[%_]/g, '')}%`;
    const [us, gs] = await Promise.all([
      env.DB.prepare(`SELECT u.id, u.handle, u.name, u.avatar, u.bio, u.banner, u.accent, u.created, u.verified, u.role, u.xp, u.frame FROM users u WHERE ${OK_USER}${hideU(uid, 'u.id')} AND (u.handle LIKE ? OR lower(u.name) LIKE ?) ORDER BY (u.handle = ?) DESC, (SELECT COUNT(*) FROM follows f WHERE f.b = u.id) DESC LIMIT 12`).bind(like, like, q).all(),
      env.DB.prepare(`SELECT p.game, COUNT(*) n, (SELECT key FROM game_icons gi WHERE gi.name = p.game) icon, (SELECT tkey FROM posts q2 WHERE q2.game = p.game AND COALESCE(q2.vis, 'public') = 'public' AND q2.tkey IS NOT NULL ORDER BY q2.created DESC LIMIT 1) tkey FROM posts p WHERE p.game != '' AND ${PUB} AND lower(p.game) LIKE ? GROUP BY p.game ORDER BY n DESC LIMIT 8`).bind(like).all(),
    ]);
    return J({ users: (us.results || []).map((u) => userOut(u, origin)), games: await (async () => { const mm = await metaMap(env); return (gs.results || []).map((g) => { const m = mm.get(gkey(g.game)); return m ? gameOut(origin, m, g.n, g.tkey) : null; }).filter(Boolean); })() });
  }
  if (p === '/api/s/suggest') {
    const { results } = await env.DB.prepare(`SELECT u.id, u.handle, u.name, u.avatar, u.bio, u.banner, u.accent, u.created, u.verified, u.role, u.xp, u.frame FROM users u WHERE ${OK_USER}${hideU(uid, 'u.id')} ${uid ? `AND u.id != ? AND u.id NOT IN (SELECT b FROM follows WHERE a = ?) AND u.id NOT IN (SELECT b FROM follow_req WHERE a = ?)` : ''} ORDER BY (SELECT COUNT(*) FROM follows f WHERE f.b = u.id) DESC LIMIT 6`).bind(...(uid ? [uid, uid, uid] : [])).all();
    return J({ users: (results || []).map((u) => userOut(u, origin)) });
  }

  // ---------------- help & support: tickets (the person who opened it and Qumrh's team talk in it) ----------------
  if (p === '/api/s/tickets') {
    if (!uid) return need();
    if (M === 'GET') {
      const { results } = await env.DB.prepare(`SELECT t.*, (SELECT body FROM ticket_msgs m WHERE m.tid = t.id AND m.uid != '' ORDER BY m.created DESC LIMIT 1) last, (SELECT staff FROM ticket_msgs m WHERE m.tid = t.id AND m.uid != '' ORDER BY m.created DESC LIMIT 1) laststaff FROM tickets t WHERE t.uid = ? ORDER BY t.updated DESC LIMIT 50`).bind(uid).all();
      return J({ tickets: (results || []).map((t) => ({ id: t.id, kind: t.kind, subject: t.subject, status: t.status, created: t.created, updated: t.updated, last: t.last === '' ? '📷' : t.last || '', answered: !!t.laststaff, logs: !!t.logs })) });
    }
    if (M === 'POST') {
      const b = await req.json().catch(() => ({}));
      const kind = ['bug', 'recording', 'account', 'community', 'idea', 'logs', 'copyright', 'other'].includes(b.kind) ? b.kind : 'other';
      const subject = clean(b.subject, 100), body = String(b.body || '').replace(/\r/g, '').trim().slice(0, 4000);
      if (!subject || (!body && kind !== 'logs')) return J({ error: 'empty' }, 400);
      if (kind !== 'copyright' && TK_LINK.test(subject + ' ' + body)) return J({ error: 'no links' }, 400); // a copyright notice has to point at things
      // one ticket at a time: while one is still open, logs go into it and a new ticket is refused
      const cur = await env.DB.prepare("SELECT id FROM tickets WHERE uid = ? AND status != 'closed' ORDER BY updated DESC LIMIT 1").bind(uid).first();
      if (cur && kind !== 'copyright') {
        if (kind !== 'logs') return J({ error: 'one open', id: cur.id }, 409);
        if (body) await env.DB.prepare('INSERT INTO ticket_msgs (id, tid, uid, staff, body, created) VALUES (?, ?, ?, 0, ?, ?)').bind(rnd(12), cur.id, uid, body, now()).run();
        await env.DB.prepare("UPDATE tickets SET status = 'open', updated = ? WHERE id = ?").bind(now(), cur.id).run();
        return J({ id: cur.id, existing: true });
      }
      const recent = await env.DB.prepare('SELECT COUNT(*) n FROM tickets WHERE uid = ? AND created > ?').bind(uid, now() - 864e5).first();
      if (recent.n >= 8) return J({ error: 'daily limit' }, 429);
      const id = rnd(8), t = now();
      const info = clean(JSON.stringify(b.info || {}), 1500);
      await env.DB.batch([
        env.DB.prepare('INSERT INTO tickets (id, uid, kind, subject, status, info, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, uid, kind, subject, 'open', info, t, t),
        env.DB.prepare('INSERT INTO ticket_msgs (id, tid, uid, staff, body, created) VALUES (?, ?, ?, 0, ?, ?)').bind(rnd(12), id, uid, body || '—', t),
        env.DB.prepare("INSERT INTO ticket_msgs (id, tid, uid, staff, body, created) VALUES (?, ?, '', 1, ?, ?)").bind(rnd(12), id, (b.info && b.info.lang === 'ar' ? TICKET_ACK.ar : b.info && b.info.lang === 'en' ? TICKET_ACK.en : /[\u0600-\u06FF]/.test(subject + body) ? TICKET_ACK.ar : TICKET_ACK.en).replace('{id}', id), t + 1),
      ]);
      return J({ id });
    }
  }
  if ((m = /^\/api\/s\/tickets\/([A-Za-z0-9]+)(\/logs|\/messages|\/image)?$/.exec(p))) {
    if (!uid) return need();
    const t = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(m[1]).first();
    if (!t || t.uid !== uid) return J({ error: 'not found' }, 404);
    if (!m[2] && M === 'GET') return J(await ticketOut(env, t, origin, false));
    // the app's logs (text only, private: only the team reads them)
    if (m[2] === '/logs' && M === 'PUT') {
      const buf = await req.arrayBuffer(); if (buf.byteLength > 2 * 1024 * 1024) return J({ error: 'too big' }, 413);
      if (!env.CLIPS) return J({ error: 'storage off' }, 503);
      const key = `s/logs/${t.id}-${rnd(6)}.txt`;
      await env.CLIPS.put(key, buf, { httpMetadata: { contentType: 'text/plain; charset=utf-8' } });
      if (t.logs) await env.CLIPS.delete(t.logs).catch(() => {});
      await env.DB.prepare('UPDATE tickets SET logs = ?, updated = ? WHERE id = ?').bind(key, now(), t.id).run();
      return J({ ok: true });
    }
    if (m[2] === '/messages' && M === 'POST') {
      const b = await req.json().catch(() => ({})); const body = String(b.body || '').replace(/\r/g, '').trim().slice(0, 4000);
      if (!body) return J({ error: 'empty' }, 400);
      if (t.status === 'closed') return J({ error: 'closed' }, 403);
      if (TK_LINK.test(body)) return J({ error: 'no links' }, 400);
      const fl = await tkFlood(env, t, uid, body); if (fl) return J({ error: fl }, 429);
      await env.DB.batch([
        env.DB.prepare('INSERT INTO ticket_msgs (id, tid, uid, staff, body, created) VALUES (?, ?, ?, 0, ?, ?)').bind(rnd(12), t.id, uid, body, now()),
        env.DB.prepare("UPDATE tickets SET status = 'open', updated = ? WHERE id = ?").bind(now(), t.id),
      ]);
      return J({ ok: true });
    }
    if (m[2] === '/image' && M === 'PUT') {
      if (t.status === 'closed') return J({ error: 'closed' }, 403);
      const fl = await tkFlood(env, t, uid, ''); if (fl) return J({ error: fl }, 429);
      return tkPicSave(env, req, t, uid, false);
    }
    if (!m[2] && M === 'POST') { const b = await req.json().catch(() => ({})); if (b.close) await env.DB.prepare("UPDATE tickets SET status = 'closed', updated = ? WHERE id = ?").bind(now(), t.id).run(); return J({ ok: true }); }
  }
  return J({ error: 'not found' }, 404);
}

// qumrh.com/verify: the button in the activation mail. One press activates (opening the link alone does nothing)
function verifyPage(url) {
  const q = (k, re) => ((url.searchParams.get(k) || '').match(re) || [''])[0], T = { ar: { h: 'فعّل حسابك', p: 'اضغط الزر وحسابك جاهز.', b: 'تفعيل الحساب', ok: 'تم تفعيل حسابك', okp: 'ارجع إلى Qumrh، كل شيء جاهز.', home: 'افتح Qumrh', bad: 'انتهت صلاحية الرابط', badp: 'ارجع إلى Qumrh واطلب رمزًا جديدًا.', used: 'هذا البريد مستخدم', usedp: 'هذا البريد مرتبط بحساب ثاني. اختر بريدًا مختلفًا في صفحة التفعيل.', net: 'لا يوجد اتصال. حاول مرة ثانية.', o: 'English' },
    en: { h: 'Activate your account', p: 'Press the button and your account is ready.', b: 'Activate account', ok: 'Your account is active', okp: 'Go back to Qumrh, everything is ready.', home: 'Open Qumrh', bad: 'This link has expired', badp: 'Go back to Qumrh and ask for a new code.', used: 'This e-mail is already used', usedp: 'It belongs to another account. Pick a different one on the activation page.', net: 'No connection. Try again.', o: 'العربية' } };
  const L = q('lang', /^(ar|en)$/) || 'ar', A = { u: q('u', /^[A-Za-z0-9]{1,40}$/), k: q('k', /^[A-Za-z0-9]{1,80}$/) };
  return new Response(`<!DOCTYPE html><html lang="${L}" dir="${L === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>Qumrh</title><link rel="icon" href="/icon.png">
<style>@font-face{font-family:Rw;src:url(/fonts/alexandria.woff) format('woff');font-weight:100 900;font-display:swap}*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;min-height:100vh;display:grid;place-items:center;background:linear-gradient(180deg,rgba(24,10,6,.25),#170b08 92%),#170b08 url(/m/run-end.webp) center 30%/cover no-repeat fixed;color:#f5f5f7;font:16px/1.75 Rw,system-ui,sans-serif;padding:76px 14px 30px}
.c{width:min(460px,100%);text-align:center;padding:44px 28px 34px;border-radius:40px 40px 12px 40px;background:rgba(12,10,10,.9)}.i{width:92px;height:92px;margin:0 auto;border-radius:50% 50% 14px 50%;display:grid;place-items:center;background:#28282f;color:#ffc93c;transition:background .35s,color .35s}.i svg{width:42px;height:42px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.ok .i{background:#ffc93c;color:#17120a}
h1{font-weight:800;font-size:clamp(25px,6vw,32px);line-height:1.4;margin:22px 0 8px}p{color:#bdbec5;margin:0 0 26px}.b{display:flex;align-items:center;justify-content:center;width:100%;height:58px;border:0;border-radius:20px 20px 7px 20px;background:#ffc93c;color:#17120a;font:700 17px Rw,sans-serif;text-decoration:none;cursor:pointer}.b:hover{background:#ffd765}.b:disabled{opacity:.55}.b:focus-visible{outline:2px solid #fff;outline-offset:3px}.e{color:#ff8086;min-height:28px;margin:12px 0 0;font-size:14.5px}
#lg{position:fixed;top:16px;inset-inline-end:16px;height:44px;padding:0 18px;border:0;border-radius:15px 15px 5px 15px;background:#1b1b20;color:#fff;font:600 14.5px Rw,sans-serif;cursor:pointer}</style></head>
<body><button id="lg" type="button"></button><main class="c" id="c"><div class="i"><svg viewBox="0 0 24 24" id="ic"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg></div><h1 id="h" aria-live="polite"></h1><p id="p"></p><button class="b" id="b" type="button"></button><a class="b" id="a" href="/" hidden></a><div class="e" id="e" role="alert"></div></main>
<script>(function(){var T=${JSON.stringify(T)},L=${JSON.stringify(L)},A=${JSON.stringify(A)},s=A.u&&A.k?'':'bad',$=function(i){return document.getElementById(i)};
function paint(){var t=T[L],k=s==='ok'?['ok','okp']:s==='bad'?['bad','badp']:s==='used'?['used','usedp']:['h','p'];document.documentElement.lang=L;document.documentElement.dir=L==='ar'?'rtl':'ltr';document.title=t[k[0]]+' · Qumrh';$('h').textContent=t[k[0]];$('p').textContent=t[k[1]];$('b').textContent=t.b;$('b').style.display=s?'none':'';$('a').textContent=t.home;$('a').hidden=!s;$('a').style.display=s?'':'none';$('lg').textContent=t.o;$('c').className='c'+(s==='ok'?' ok':'');if(s)$('ic').innerHTML=s==='ok'?'<path d="m5 12.5 4.5 4.5L19 7.5"/>':'<path d="M12 6v7M12 17.5v.1"/>'}
$('lg').onclick=function(){L=L==='ar'?'en':'ar';$('e').textContent='';paint()};
$('b').onclick=function(){var b=this;b.disabled=true;$('e').textContent='';fetch('/api/s/mail/link',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(A)}).then(function(r){return r.json()}).then(function(j){s=j.ok||j.error==='done'?'ok':j.error==='email taken'?'used':'bad';paint()},function(){b.disabled=false;$('e').textContent=T[L].net})};paint()})();</script></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}

// qumrh.com/i/<code>: "<name> invited you" — download Qumrh, make an account, enter the code (both get points and a badge)
async function invitePage(env, url, code) {
  await schema(env);
  const u = await env.DB.prepare('SELECT name, handle, avatar FROM users WHERE invite = ? AND COALESCE(banned, 0) = 0').bind(code).first();
  const name = u ? u.name : 'Qumrh', av = u && u.avatar ? media(url.origin, u.avatar) : `${url.origin}/icon.png`;
  const t = { ar: [`${u ? esc(u.name) : 'صديقك'} يدعوك إلى Qumrh`, 'سجّل أحلى لقطاتك في الألعاب مجانًا. اعمل حسابًا في البرنامج واكتب هذا الكود خلال أسبوع، ولكل واحد منكم أسبوع Qumrh Pro مجاني ونقاط وشارة.', 'حمّل Qumrh مجانًا', 'كود الدعوة', 'انسخ', 'تم النسخ', 'في البرنامج: البروفايل ← الإنجازات ← «ادعُ صديقك» ← اكتب الكود'],
    en: [`${u ? esc(u.name) : 'A friend'} invited you to Qumrh`, 'Clip your best gaming moments for free. Make an account in the app and enter this code within a week — you both get a free week of Qumrh Pro, points and a badge.', 'Get Qumrh — free', 'Invite code', 'Copy', 'Copied', 'In the app: Profile → Achievements → “Invite a friend” → enter the code'] };
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t.en[0]} — Qumrh</title>
<meta property="og:title" content="${esc(t.en[0])}"><meta property="og:description" content="${esc(t.en[1])}"><meta property="og:image" content="${esc(av)}"><meta name="twitter:card" content="summary"><meta name="robots" content="noindex"><link rel="icon" href="/icon.png"><link rel="stylesheet" href="/lang.css?v=3">
<style>@font-face{font-family:Rw;src:url(/fonts/alexandria.woff) format('woff');font-weight:100 900;font-display:swap}*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;min-height:100vh;display:grid;place-items:center;background:linear-gradient(180deg,rgba(24,10,6,.25),#170b08 92%),#170b08 url(/m/run-end.webp) center 30%/cover no-repeat fixed;color:#f5f5f7;font:16px/1.75 Rw,system-ui,sans-serif;padding:76px 14px 30px}
.c{width:min(520px,100%);text-align:center;padding:44px 30px 36px;border-radius:40px 40px 12px 40px;background:rgba(12,10,10,.9)}
.av{width:104px;height:104px;border-radius:50% 50% 14px 50%;object-fit:cover}h1{font-weight:800;font-size:clamp(26px,5vw,34px);line-height:1.4;margin:22px 0 10px;text-wrap:balance}p{color:#bdbec5;margin:0 0 26px}
.k{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:6px 0 14px;padding:9px;border-radius:22px 22px 7px 22px;background:#1b1b20;direction:ltr}.k b{flex:1;font-weight:800;font-size:30px;letter-spacing:.14em;color:#ffc93c}.k button{height:48px;border:0;background:#28282f;color:#fff;border-radius:15px 15px 5px 15px;padding:0 18px;cursor:pointer;font:600 15px Rw,sans-serif}
.d{display:flex;align-items:center;justify-content:center;height:58px;border-radius:20px 20px 7px 20px;background:#ffc93c;color:#17120a;font-weight:700;font-size:17px;text-decoration:none}.d:hover{background:#ffd765}.h{font-size:14px;color:#8f919a;margin-top:20px}.c small{font-size:14px;color:#8f919a!important}.lsw{position:fixed!important;top:16px;inset-inline-end:16px}</style></head>
<body><button class="lsw" id="lg" type="button">English</button><div class="c"><img class="av" src="${esc(av)}" alt=""><h1 id="t0"></h1><p id="t1"></p><small id="t3" style="color:#71717a"></small><div class="k"><b>${esc(code)}</b><button id="cp"></button></div><a class="d" id="t2" href="/#download"></a><div class="h" id="t6"></div></div>
<script>const T=${JSON.stringify(t)};let L=navigator.language&&!/^ar/i.test(navigator.language)?'en':'ar';try{const q=localStorage.getItem('lang');if(q==='ar'||q==='en')L=q}catch(e){}
function paint(){document.documentElement.lang=L;document.documentElement.dir=L==='ar'?'rtl':'ltr';['t0','t1','t2','t3','t6'].forEach(function(k){document.getElementById(k).textContent=T[L][Number(k.slice(1))]});document.getElementById('cp').textContent=T[L][4];document.getElementById('lg').textContent=L==='ar'?'English':'العربية'}
document.getElementById('lg').onclick=function(){L=L==='ar'?'en':'ar';try{localStorage.setItem('lang',L)}catch(e){}paint()};
document.getElementById('cp').onclick=function(){try{navigator.clipboard.writeText(${JSON.stringify(code)});this.textContent=T[L][5]}catch(e){}};
try{localStorage.setItem('qumrh_invite',${JSON.stringify(code)})}catch(e){}paint();</script><script src="/lang.js?v=3"></script></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}

// public pages /u/<handle> and /p/<id>: the community viewer with link previews for Discord / WhatsApp
export async function socialPage(req, env, url) {
  const p = url.pathname; let m;
  // a mail conversation always carries its key; without one it is a hashtag's page (/t/clutch)
  if ((m = /^\/t\/([A-Za-z0-9]{4,16})$/.exec(p)) && url.searchParams.get('k') && req.method === 'GET') return mailPage(env, m[1], url.searchParams.get('k') || '');
  // a link's own little player (X / Twitter cards, sites that embed through oEmbed): just the clip, playing
  if ((m = /^\/e\/([A-Za-z0-9_-]{1,40})$/.exec(p))) {
    await schema(env);
    const x = await env.DB.prepare('SELECT p.title, p.tkey, p.vkey, u.handle FROM posts p JOIN users u ON u.id = p.uid WHERE p.id = ? AND COALESCE(u.banned, 0) = 0 AND ' + LINKED).bind(m[1]).first();
    if (!x) return new Response('not found', { status: 404 });
    const v = media(url.origin, x.vkey), poster = x.tkey ? media(url.origin, x.tkey) : '';
    return new Response(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(x.title)} — Qumrh</title>
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}video{width:100%;height:100%;object-fit:contain;background:#000;display:block}a{position:fixed;top:10px;right:10px;padding:5px 10px;border-radius:8px;background:rgba(0,0,0,.55);color:#fff;font:600 12px system-ui,sans-serif;text-decoration:none}a b{color:#ffc93c}</style></head>
<body><video src="${esc(v)}" ${poster ? `poster="${esc(poster)}"` : ''} controls autoplay muted loop playsinline preload="metadata"></video><a href="${esc(url.origin)}/p/${esc(m[1])}" target="_blank" rel="noopener"><b>▶</b> Qumrh</a></body></html>`,
      { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-robots-tag': 'noindex' } }); // the clip's own page is the one to find
  }
  // oEmbed: sites that ask "how do I show this link" get the player above
  if (p === '/oembed') {
    const q = /\/p\/([A-Za-z0-9_-]{1,40})/.exec(url.searchParams.get('url') || '');
    if (!q) return new Response('not found', { status: 404 });
    await schema(env);
    const x = await env.DB.prepare('SELECT p.title, p.tkey, p.w, p.h, u.handle, u.name FROM posts p JOIN users u ON u.id = p.uid WHERE p.id = ? AND COALESCE(u.banned, 0) = 0 AND ' + LINKED).bind(q[1]).first();
    if (!x) return new Response('not found', { status: 404 });
    const w = Math.min(1280, x.w || 1280), h = Math.round(w * ((x.h || 720) / (x.w || 1280)));
    return new Response(JSON.stringify({ version: '1.0', type: 'video', provider_name: 'Qumrh', provider_url: url.origin, title: x.title, author_name: `${x.name} (@${x.handle})`, author_url: `${url.origin}/u/${encodeURIComponent(x.handle)}`, width: w, height: h,
      thumbnail_url: x.tkey ? media(url.origin, x.tkey) : `${url.origin}/og-9.png`, html: `<iframe src="${url.origin}/e/${q[1]}" width="${w}" height="${h}" frameborder="0" allow="autoplay; fullscreen" allowfullscreen></iframe>` }),
      { headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' } });
  }
  if (p === '/verify' && req.method === 'GET') return verifyPage(url);
  if ((m = /^\/i\/([A-Za-z0-9]{4,12})$/.exec(p)) && req.method === 'GET') return invitePage(env, url, m[1].toUpperCase());
  if (p === '/explore') m = ['', 'x', 'explore'];
  else if ((m = /^\/@([^/]{1,120})$/.exec(p))) m = ['', 'u', m[1]]; // qumrh.com/@handle: a player's page, the short way
  else if (/^\/t\/[A-Za-z0-9]+\.jpg$/.test(p)) return null; // a shared clip's picture (/t/<id>.jpg), not a tag page — Discord showed "image failed to load"
  else if (!(m = /^\/(u|p|t)\/([^/]{1,120})$/.exec(p))) return null;
  try { m[2] = decodeURIComponent(m[2]).normalize('NFC'); } catch {}
  await schema(env);
  let title = 'Qumrh', desc = 'Clips from Qumrh players.', img = `${url.origin}/og-9.png`, video = '', vw = 1280, vh = 720, embed = ''; let hide = false, gone = false;
  const site = String(env.SITE_URL || url.origin).replace(/\/+$/, ''); // the one address of this page, whatever was added to the link
  let own = m[1] === 'x' ? '/explore' : `/${m[1]}/${encodeURIComponent(m[2])}`;
  if (m[1] === 'x') { title = 'Explore game clips — Qumrh'; desc = 'Every game clip on Qumrh: scroll them like reels, or pick a game and browse its clips.'; }
  else if (m[1] === 't') { title = `#${m[2]} — Qumrh`; desc = `Clips tagged #${m[2]} on Qumrh`;
    hide = !(await env.DB.prepare("SELECT 1 x FROM post_tags t JOIN posts p ON p.id = t.pid WHERE t.tag = ? AND COALESCE(p.vis, 'public') = 'public' LIMIT 1").bind(m[2]).first().catch(() => 1)); } // an empty tag page
  else if (m[1] === 'u') {
    const u = await env.DB.prepare('SELECT name, handle, bio, avatar FROM users WHERE handle = ? AND COALESCE(banned, 0) = 0').bind(m[2]).first();
    if (u) { title = `${u.name} (@${u.handle}) — Qumrh`; desc = u.bio || `Clips by @${u.handle} on Qumrh`; if (u.avatar) img = media(url.origin, u.avatar); own = `/u/${encodeURIComponent(u.handle)}`; } else gone = true;
  } else {
    const x = await env.DB.prepare('SELECT p.id, p.vis, p.title, p.game, p.tkey, p.vkey, p.w, p.h, p.dur, p.views, p.likes, u.handle, u.name FROM posts p JOIN users u ON u.id = p.uid WHERE p.id = ? AND COALESCE(u.banned, 0) = 0 AND ' + LINKED).bind(m[2]).first();
    if (x) {
      title = x.title || x.game || 'Qumrh clip';
      desc = [x.game, `@${x.handle}`, x.likes ? `❤ ${x.likes}` : '', x.views ? `▶ ${x.views}` : ''].filter(Boolean).join(' · ');
      hide = x.vis === 'unlisted'; // link-only clips stay out of search engines
      if (x.tkey) img = media(url.origin, x.tkey); video = media(url.origin, x.vkey); embed = `${url.origin}/e/${x.id}`;
      if (x.w && x.h) { vw = x.w; vh = x.h; }
    } else gone = true;
  }
  const page = await env.ASSETS.fetch(new Request(new URL('/community.html', url.origin)));
  let html = await page.text();
  const tags = `<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta property="og:site_name" content="Qumrh"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(img)}"><meta property="og:url" content="${esc(site + own)}"><meta name="theme-color" content="#ffc93c">`
    + (gone || hide ? '' : `<link rel="canonical" href="${esc(site + own)}">`)
    + (video ? `<meta property="og:type" content="video.other"><meta property="og:video" content="${esc(video)}"><meta property="og:video:url" content="${esc(video)}"><meta property="og:video:secure_url" content="${esc(video)}"><meta property="og:video:type" content="video/mp4"><meta property="og:video:width" content="${vw}"><meta property="og:video:height" content="${vh}"><meta property="og:image:width" content="${vw}"><meta property="og:image:height" content="${vh}">`
      + `<meta name="twitter:card" content="player"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:image" content="${esc(img)}"><meta name="twitter:player" content="${esc(embed)}"><meta name="twitter:player:width" content="${vw}"><meta name="twitter:player:height" content="${vh}"><meta name="twitter:player:stream" content="${esc(video)}"><meta name="twitter:player:stream:content_type" content="video/mp4">`
      + `<link rel="alternate" type="application/json+oembed" href="${esc(url.origin)}/oembed?url=${encodeURIComponent(url.href)}" title="${esc(title)}">`
      : '<meta name="twitter:card" content="summary_large_image">');
  html = html.replace('<!--OG-->', tags + (hide || gone ? '<meta name="robots" content="noindex">' : ''));
  return new Response(html, { status: gone ? 404 : 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

// ---------------- owner panel: every account and every clip ----------------
function sameKey(a, b) { const x = new TextEncoder().encode(String(a)), y = new TextEncoder().encode(String(b)); if (x.length !== y.length) return false; let r = 0; for (let i = 0; i < x.length; i++) r |= x[i] ^ y[i]; return r === 0; }
const alive = async (env, uid) => !!(await env.DB.prepare('SELECT 1 x FROM users WHERE id = ? AND COALESCE(banned, 0) = 0').bind(uid).first());
/** Every video of an account on Qumrh: its posts, its cloud and links, and what its PC had sent for the phone. In bunches, so it works
 *  for an account with hundreds; answers whether some are left. Files on the player's own devices are never touched. */
export async function wipeClips(env, uid) {
  const N = 80, drop = async (keys) => { if (env.CLIPS && keys.length) await env.CLIPS.delete(keys).catch(() => {}); };
  const po = (await env.DB.prepare('SELECT id, vkey, tkey FROM posts WHERE uid = ? LIMIT ?').bind(uid, N).all()).results || [];
  if (po.length) {
    await drop(po.flatMap((p) => [p.vkey, p.tkey]).filter((k) => k && !/^https?:/.test(k)));
    const ids = po.map((p) => p.id), q = ids.map(() => '?').join(',');
    await env.DB.batch([`DELETE FROM posts WHERE id IN (${q})`, ...['likes', 'comments', 'saves', 'reactions', 'post_tags', 'reposts'].map((t) => `DELETE FROM ${t} WHERE pid IN (${q})`), `DELETE FROM notes WHERE post IN (${q})`].map((s) => env.DB.prepare(s).bind(...ids)));
  }
  const cl = (await env.DB.prepare('SELECT id, r2key, pend FROM clips WHERE uid = ? LIMIT ?').bind(uid, N).all()).results || [];
  if (cl.length) {
    for (const c of cl) if (c.pend && env.CLIPS) await env.CLIPS.resumeMultipartUpload(c.r2key, c.pend).abort().catch(() => {});
    await drop(cl.flatMap((c) => [c.r2key, `thumbs/${c.id}.jpg`]).filter(Boolean));
    const ids = cl.map((c) => c.id), q = ids.map(() => '?').join(',');
    await env.DB.batch([`DELETE FROM clips WHERE id IN (${q})`, `DELETE FROM up_parts WHERE id IN (${q})`].map((s) => env.DB.prepare(s).bind(...ids)));
  }
  await pcWipe(env, uid).catch(() => {});
  return po.length === N || cl.length === N;
}
/** Every quarter of an hour: Pro that ran out while nobody was looking, and videos still left of banned or deleted accounts. */
export async function acctSweep(env) {
  await schema(env);
  const pr = (await env.DB.prepare('SELECT id FROM users WHERE COALESCE(pro_live, 0) != (CASE WHEN COALESCE(pro_off, 0) = 0 AND COALESCE(pro_until, 0) > ? THEN 1 ELSE 0 END) LIMIT 15').bind(now()).all()).results || [];
  for (const u of pr) await proSync(env, u.id).catch(() => {});
  const lf = (await env.DB.prepare(`SELECT uid FROM (SELECT DISTINCT uid FROM posts UNION SELECT DISTINCT uid FROM clips WHERE COALESCE(uid, '') != '') x LEFT JOIN users u ON u.id = x.uid WHERE u.id IS NULL OR (u.banned = 1 AND COALESCE(u.ban_at, 0) > 0) LIMIT 4`).all()).results || [];
  for (const x of lf) for (let i = 0; i < 3 && (await wipeClips(env, x.uid)); i++);
  await env.DB.prepare('DELETE FROM kicked WHERE at < ?').bind(now() - 90 * 864e5).run();
  await flushNudges(env);
}

// what else belongs to an account and nobody misses: its reactions, trophies, achievements, challenges, days played, used codes
const GONE_TOO = ['reactions', 'trophies', 'ach', 'acts', 'chal', 'dm_hidden', 'pro_redeems'];
/** what accounts deleted before 1.5.2 left behind (four times a day; nothing to do once it is clean) */
export async function orphanSweep(env) {
  await schema(env);
  await env.DB.batch([...GONE_TOO.map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE uid NOT IN (SELECT id FROM users)`)),
    env.DB.prepare('DELETE FROM dms WHERE sender NOT IN (SELECT id FROM users) OR recip NOT IN (SELECT id FROM users)')]);
}
async function deleteUser(env, id) {
  await env.DB.prepare('DELETE FROM sessions WHERE uid = ?').bind(id).run(); await hangUp(env, id, { t: 'out' }); // out of every device first, then everything goes
  await phoneWipe(env, id).catch(() => {});
  await pcWipe(env, id).catch(() => {});
  for (let i = 0; i < 40 && (await wipeClips(env, id)); i++);
  const { results: ms } = await env.DB.prepare('SELECT key FROM media WHERE uid = ?').bind(id).all();
  for (const m of ms || []) if (env.CLIPS) await env.CLIPS.delete(m.key).catch(() => {});
  // the counts under other people's clips go down with it, in two steps however much it liked and wrote
  const st = [env.DB.prepare('UPDATE posts SET comments = MAX(0, comments - (SELECT COUNT(*) FROM comments c WHERE c.pid = posts.id AND c.uid = ?1)) WHERE id IN (SELECT pid FROM comments WHERE uid = ?1)').bind(id),
    env.DB.prepare('UPDATE posts SET likes = MAX(0, likes - 1) WHERE id IN (SELECT pid FROM likes WHERE uid = ?)').bind(id)];
  for (const t of GONE_TOO) st.push(env.DB.prepare(`DELETE FROM ${t} WHERE uid = ?`).bind(id));
  // its messages too: a talk with an account that is gone can't be opened by the other side either
  st.push(env.DB.prepare('DELETE FROM dms WHERE sender = ?1 OR recip = ?1').bind(id), env.DB.prepare('DELETE FROM auth_states WHERE link_uid = ?').bind(id), env.DB.prepare("UPDATE crashes SET uid = '', ip = '' WHERE uid = ?").bind(id));
  st.push(env.DB.prepare('DELETE FROM comments WHERE uid = ?').bind(id), env.DB.prepare('DELETE FROM likes WHERE uid = ?').bind(id),
    env.DB.prepare('DELETE FROM follows WHERE a = ? OR b = ?').bind(id, id), env.DB.prepare('DELETE FROM follow_req WHERE a = ? OR b = ?').bind(id, id), env.DB.prepare('DELETE FROM sessions WHERE uid = ?').bind(id), env.DB.prepare('DELETE FROM game_follows WHERE uid = ?').bind(id),
    env.DB.prepare('DELETE FROM media WHERE uid = ?').bind(id), env.DB.prepare('DELETE FROM notes WHERE uid = ? OR actor = ?').bind(id, id),
    env.DB.prepare('DELETE FROM identities WHERE uid = ?').bind(id), env.DB.prepare('DELETE FROM passwords WHERE uid = ?').bind(id), env.DB.prepare('DELETE FROM email_codes WHERE uid = ?').bind(id), env.DB.prepare('DELETE FROM act_in WHERE uid = ?').bind(id), env.DB.prepare("DELETE FROM views WHERE viewer = ?").bind('u:' + id),
    env.DB.prepare('DELETE FROM blocks WHERE a = ? OR b = ?').bind(id, id), env.DB.prepare('DELETE FROM saves WHERE uid = ?').bind(id),
    env.DB.prepare('DELETE FROM reposts WHERE uid = ?').bind(id), env.DB.prepare('DELETE FROM verify_req WHERE uid = ?').bind(id), env.DB.prepare('DELETE FROM user_hooks WHERE uid = ?').bind(id), env.DB.prepare('DELETE FROM pro_play WHERE uid = ?').bind(id), env.DB.prepare("UPDATE pro_apple SET uid = '' WHERE uid = ?").bind(id), env.DB.prepare('DELETE FROM pro_store WHERE uid = ?').bind(id),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id));
  await env.DB.batch(st);
}

// one ticket with its conversation (staff = Qumrh's team; the logs only for the team)
// tickets: no links from players, pictures only, and no flood of messages
const TK_LINK = /(https?:\/\/|www\.|discord\.gg|\b[a-z0-9-]{2,}\.(com|net|org|io|gg|me|co|xyz|ly|ru|tk|app|dev|link|site|online|store|info|biz|tv|cc|us|uk|de|eg|sa)\b)/i;
async function tkFlood(env, t, uid, body) {
  const { results } = await env.DB.prepare('SELECT uid, staff, body, created FROM ticket_msgs WHERE tid = ? ORDER BY created DESC LIMIT 12').bind(t.id).all();
  const mine = (results || []).filter((x) => x.uid === uid && !x.staff), n = now();
  if (mine[0] && n - mine[0].created < 4000) return 'slow down';
  if (mine.filter((x) => n - x.created < 60e3).length >= 4) return 'slow down';
  let run = 0; for (const x of results || []) { if (x.uid === uid && !x.staff) run++; else if (x.uid) break; }
  if (run >= 6) return 'wait reply';
  if (body && mine[0] && mine[0].body === body) return 'duplicate';
  return '';
}
// a picture: JPEG, PNG or WebP only (checked from the file itself), up to 5 MB
function tkPic(buf) {
  const u = new Uint8Array(buf.slice(0, 12));
  if (u[0] === 0xff && u[1] === 0xd8 && u[2] === 0xff) return ['jpg', 'image/jpeg'];
  if (u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4e && u[3] === 0x47) return ['png', 'image/png'];
  if (u[0] === 0x52 && u[1] === 0x49 && u[2] === 0x46 && u[3] === 0x46 && u[8] === 0x57 && u[9] === 0x45 && u[10] === 0x42 && u[11] === 0x50) return ['webp', 'image/webp'];
  return null;
}
async function tkPicSave(env, req, t, uid, staff) {
  if (!env.CLIPS) return J({ error: 'storage off' }, 503);
  const buf = await req.arrayBuffer();
  if (!buf.byteLength) return J({ error: 'empty' }, 400);
  if (buf.byteLength > 5 * 1024 * 1024) return J({ error: 'too big' }, 413);
  const kind = tkPic(buf); if (!kind) return J({ error: 'pictures only' }, 415);
  const key = `s/tk/${t.id}/${rnd(16)}.${kind[0]}`;
  await env.CLIPS.put(key, buf, { httpMetadata: { contentType: kind[1] } });
  await env.DB.batch([
    env.DB.prepare('INSERT INTO ticket_msgs (id, tid, uid, staff, body, created, img) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(rnd(12), t.id, uid, staff ? 1 : 0, '', now(), key),
    env.DB.prepare('UPDATE tickets SET status = ?, updated = ? WHERE id = ?').bind(staff ? 'answered' : 'open', now(), t.id),
  ]);
  return J({ ok: true });
}
// ---------------- support@qumrh.com: e-mails become tickets in the control panel ----------------
// A mail to support@ opens a ticket (or joins the sender's open one), the team answers it from the panel like any
// ticket, and the sender follows the conversation on a private page (qumrh.com/t/<id>?k=…) that the first automatic
// answer links to. When outgoing mail is switched on (the SUPPORT_MAIL send_email binding — Cloudflare's Workers Paid
// plan), every answer from the team is also e-mailed to them.
const SUPPORT_FROM = 'support@qumrh.com';
const siteOf = (env) => env.SITE_URL || 'https://qumrh.com';
const mailLink = (env, t) => `${siteOf(env)}/t/${t.id}?k=${t.ekey}`;
const tLang = (t) => { try { return JSON.parse(t.info || '{}').lang === 'ar' ? 'ar' : 'en'; } catch { return 'en'; } };
const hEsc = (x) => String(x || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// the words of each support mail, in the sender's language
const MAILS = {
  ack: {
    ar: { subj: 'استلمنا رسالتك — دعم Qumrh', title: 'وصلتنا رسالتك', lead: 'شكرًا لتواصلك مع دعم Qumrh. فتحنا لك تذكرة دعم برقم <b dir="ltr" style="unicode-bidi:isolate">#{id}</b>، وسيراجعها فريق الدعم ويرد عليك في أقرب وقت، عادةً خلال 24 ساعة.', quote: 'رسالتك', btn: 'متابعة التذكرة', after: 'سنرسل لك بريدًا فور رد الفريق. للإضافة على رسالتك، رُد على هذا البريد مباشرة أو اكتب من صفحة التذكرة.' },
    en: { subj: 'We received your message — Qumrh Support', title: 'We got your message', lead: 'Thank you for contacting Qumrh Support. We opened support ticket <b dir="ltr" style="unicode-bidi:isolate">#{id}</b> for you; our support team will review it and get back to you as soon as possible, usually within 24 hours.', quote: 'Your message', btn: 'View your ticket', after: 'We’ll e-mail you as soon as the team replies. To add anything, simply reply to this e-mail or write on your ticket page.' },
  },
  reply: {
    ar: { subj: 'رد جديد من فريق دعم Qumrh', title: 'رد فريق الدعم على تذكرتك', lead: 'أضاف فريق دعم Qumrh ردًا جديدًا على تذكرتك <b dir="ltr" style="unicode-bidi:isolate">#{id}</b>:', quote: 'رد فريق الدعم', btn: 'عرض المحادثة والرد', after: 'للرد، رُد على هذا البريد مباشرة أو اكتب من صفحة التذكرة.' },
    en: { subj: 'New reply from Qumrh Support', title: 'Support replied to your ticket', lead: 'The Qumrh Support team added a new reply to your ticket <b dir="ltr" style="unicode-bidi:isolate">#{id}</b>:', quote: 'Reply from Qumrh Support', btn: 'View conversation & reply', after: 'To answer, simply reply to this e-mail or write on your ticket page.' },
  },
  closed: {
    ar: { subj: 'أُغلقت تذكرة الدعم', title: 'أُغلقت تذكرة الدعم', lead: 'أغلق فريق دعم Qumrh تذكرتك <b dir="ltr" style="unicode-bidi:isolate">#{id}</b>. نتمنى أن تكون مشكلتك قد حُلّت.', quote: 'رد فريق الدعم', btn: 'عرض التذكرة', after: 'لو احتجت أي شيء آخر بخصوص هذا الموضوع، رُد على هذا البريد وستُفتح التذكرة من جديد تلقائيًا.' },
    en: { subj: 'Your support ticket was closed', title: 'Your support ticket is closed', lead: 'The Qumrh Support team closed your ticket <b dir="ltr" style="unicode-bidi:isolate">#{id}</b>. We hope your issue is resolved.', quote: 'Reply from Qumrh Support', btn: 'View ticket', after: 'If you need anything else about this, reply to this e-mail and the ticket will reopen automatically.' },
  },
  reopened: {
    ar: { subj: 'أُعيد فتح تذكرة الدعم', title: 'أعدنا فتح تذكرتك', lead: 'أعاد فريق دعم Qumrh فتح تذكرتك <b dir="ltr" style="unicode-bidi:isolate">#{id}</b> وسيتابعها معك.', quote: '', btn: 'عرض التذكرة', after: 'يمكنك الرد على هذا البريد أو الكتابة من صفحة التذكرة.' },
    en: { subj: 'Your support ticket was reopened', title: 'We reopened your ticket', lead: 'The Qumrh Support team reopened your ticket <b dir="ltr" style="unicode-bidi:isolate">#{id}</b> and will follow up with you.', quote: '', btn: 'View ticket', after: 'You can reply to this e-mail or write on your ticket page.' },
  },
};
// one designed, light e-mail (works in Gmail, Outlook and phones: tables and inline styles only)
function mailDesign(env, t, kind, lang, body) {
  const W = MAILS[kind][lang], rtl = lang === 'ar', dir = rtl ? 'rtl' : 'ltr', al = rtl ? 'right' : 'left', id = hEsc(t.id), link = mailLink(env, t);
  const font = rtl ? "Tahoma,'Segoe UI',Arial,sans-serif" : "'Segoe UI',Helvetica,Arial,sans-serif";
  const name = hEsc(t.ename || '');
  const hi = rtl ? (name ? `مرحبًا ${name}،` : 'مرحبًا،') : (name ? `Hi ${name},` : 'Hi,');
  const quote = body && W.quote ? `<tr><td style="padding:6px 32px 4px"><div style="font:600 12px ${font};color:#8a8d93;margin-bottom:8px">${W.quote}</div>
    <div style="background:#f6f7f9;border-${rtl ? 'right' : 'left'}:3px solid #ffc93c;border-radius:10px;padding:16px 18px;font:15px/1.75 ${font};color:#23252a;white-space:pre-wrap" dir="auto">${hEsc(body)}</div></td></tr>` : '';
  const html = `<!DOCTYPE html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${hEsc(W.subj)}</title></head>
<body style="margin:0;padding:0;background:#eef0f3" dir="${dir}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef0f3"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border-radius:16px;overflow:hidden;text-align:${al}" dir="${dir}">
<tr><td style="background:#1e1f23;padding:22px 32px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-${rtl ? 'left' : 'right'}:12px"><img src="${siteOf(env)}/icon.png" width="36" height="36" alt="Qumrh" style="display:block;border-radius:9px"></td>
<td style="font:700 18px ${font};color:#ffffff">Qumrh <span style="font-weight:400;color:#ffc93c">${rtl ? 'الدعم' : 'Support'}</span></td></tr></table></td></tr>
<tr><td style="height:4px;background:#ffc93c;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:30px 32px 6px;font:700 22px/1.4 ${font};color:#15161a">${W.title}</td></tr>
<tr><td style="padding:6px 32px 0;font:15px/1.75 ${font};color:#3a3d44">${hi}</td></tr>
<tr><td style="padding:6px 32px 18px;font:15px/1.75 ${font};color:#3a3d44">${W.lead.replace('{id}', id)}</td></tr>
${quote}
<tr><td style="padding:22px 32px 8px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#ffc93c;border-radius:10px"><a href="${hEsc(link)}" style="display:inline-block;padding:13px 26px;font:700 15px ${font};color:#1e1f23;text-decoration:none">${W.btn}</a></td></tr></table></td></tr>
<tr><td style="padding:12px 32px 28px;font:13px/1.7 ${font};color:#6b6f77">${W.after}</td></tr>
<tr><td style="padding:18px 32px;background:#f6f7f9;border-top:1px solid #e6e8ec;font:12px/1.7 ${font};color:#8a8d93">${rtl ? `تذكرة رقم <span dir="ltr" style="unicode-bidi:isolate">#${id}</span> · الموضوع: ` : `Ticket #${id} · Subject: `}<span dir="auto">${hEsc(t.subject)}</span><br>
${rtl ? 'فريق دعم Qumrh' : 'Qumrh Support Team'} · <a href="mailto:${SUPPORT_FROM}" style="color:#8a8d93">${SUPPORT_FROM}</a> · <a href="${siteOf(env)}" style="color:#8a8d93">qumrh.com</a></td></tr>
</table></td></tr></table></body></html>`;
  const strip = (x) => String(x).replace(/<[^>]+>/g, '');
  const text = [W.title, '', hi, strip(W.lead.replace('{id}', t.id)), ...(body && W.quote ? ['', `${W.quote}:`, body] : []), '', `${W.btn}: ${link}`, '', W.after, '', rtl ? '— فريق دعم Qumrh' : '— Qumrh Support Team', SUPPORT_FROM].join('\n');
  return { subject: W.subj, html, text };
}
// sends one support mail to the sender: Cloudflare's own sending (SUPPORT_MAIL binding, Workers Paid) or Resend
// (RESEND_KEY secret, free up to 100 a day). Without either, the sender still sees everything on their ticket page.
const mailOutReady = (env) => !!(env.SUPPORT_MAIL || env.RESEND_KEY);
async function mailOut(env, t, kind, body) {
  if (!t.email || !mailOutReady(env)) return false;
  const lang = tLang(t), m = mailDesign(env, t, kind, lang, body);
  const subject = `${m.subject} [#${t.id}]`;
  if (env.SUPPORT_MAIL) {
    const out = buildMail({ from: SUPPORT_FROM, to: t.email, subject, text: m.text, html: m.html, inReplyTo: t.emsg || '' });
    const { EmailMessage } = await import('cloudflare:email');
    await env.SUPPORT_MAIL.send(new EmailMessage(SUPPORT_FROM, t.email, out.raw));
    return true;
  }
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_KEY}`, 'content-type': 'application/json', 'user-agent': 'Qumrh/1.5' },
    body: JSON.stringify({ from: `Qumrh Support <${SUPPORT_FROM}>`, to: [t.email], reply_to: SUPPORT_FROM, subject, html: m.html, text: m.text, ...(t.emsg ? { headers: { 'In-Reply-To': t.emsg, References: t.emsg } } : {}) }) });
  if (!r.ok) { console.log('resend', r.status, (await r.text()).slice(0, 200)); return false; }
  return true;
}
// Is the From address really the sender's? Only the first Authentication-Results field counts: Cloudflare puts its own on top,
// anything below it could be written by the sender. DMARC = the From domain itself vouches for this mail.
const latin1Head = (u8) => { let s = ''; for (let i = 0; i < Math.min(u8.length, 65536); i++) s += String.fromCharCode(u8[i]); return s.split(/\r?\n\r?\n/)[0].replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/); };
export function mailProven(lines) {
  const a = lines.find((l) => /^authentication-results:/i.test(l)); if (!a || lines.filter((l) => /^from:/i.test(l)).length !== 1) return false;
  const v = a.slice(a.indexOf(':') + 1).replace(/\([^)]*\)/g, ' ').split(';').map((x) => x.trim());
  return /^mx\.cloudflare\.net(\s|$)/i.test(v[0]) && v.slice(1).some((x) => /^dmarc=pass(\s|$)/i.test(x));
}
async function mailInAct(message, env, mm, addr, code, head) {
  if (!mailProven(head)) { console.log('activation mail not proven'); return; }
  const c = await env.DB.prepare('SELECT uid FROM act_in WHERE code = ? AND exp > ?').bind(code, now()).first();
  const u = c && await env.DB.prepare('SELECT id, handle, name, banned FROM users WHERE id = ?').bind(c.uid).first();
  let kind = 'old';
  if (u && !u.banned) {
    if (await mailTaken(env, addr, u.id)) kind = 'taken';
    else { await actDone(env, u.id, addr); await env.DB.prepare('DELETE FROM act_in WHERE uid = ?').bind(u.id).run(); logIt(env, new Request('https://qumrh.com/'), u.id, 'activate', u.id, 'mail'); kind = 'done'; }
  }
  const lang = /[؀-ۿ]/.test(mm.subject + mm.text) ? 'ar' : 'en', m = codeDesign(env, { name: (u && u.name) || mm.from.name || '', handle: u ? u.handle : '', lang, kind });
  try {
    const { EmailMessage } = await import('cloudflare:email');
    const out = buildMail({ from: SUPPORT_FROM, to: addr, subject: m.subject, text: m.text, html: m.html, inReplyTo: mm.msgid, refs: mm.refs, auto: true });
    await message.reply(new EmailMessage(SUPPORT_FROM, addr, out.raw));
  } catch (e) { console.log('activation answer', e && e.message); }
}
export async function inboundEmail(message, env) {
  await schema(env);
  const buf = new Uint8Array(await new Response(message.raw).arrayBuffer());
  const mm = parseMail(buf.byteLength > 3e6 ? buf.subarray(0, 3e6) : buf);
  const addr = (mm.from.addr || String(message.from || '')).toLowerCase().trim().slice(0, 200);
  // no loops with robots: bounces, no-reply senders and other automatic answers are dropped
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr) || /^(mailer-daemon|postmaster|no-?reply|do-?not-?reply|bounce)/i.test(addr) || mm.auto || addr === SUPPORT_FROM) return;
  // a ready activation mail: never a ticket
  const am = /\bQM-([A-Z0-9]{10})\b/i.exec(mm.subject) || /\bQM-([A-Z0-9]{10})\b/i.exec((mm.text || '').slice(0, 2000));
  if (am) return mailInAct(message, env, mm, addr, am[1].toUpperCase(), latin1Head(buf));
  const body = (stripQuoted(mm.text) || mm.text || '').trim().slice(0, 4000) || '—';
  const subject = clean(mm.subject.replace(/^((re|fwd?|aw|رد)\s*:\s*)+/i, '').replace(/\s*\[#[A-Za-z0-9]+\]\s*/g, ' ').trim(), 100) || (/[؀-ۿ]/.test(body) ? 'رسالة بالبريد' : 'E-mail message');
  const name = clean(mm.from.name, 60);
  const n = now();
  // which conversation: the number in the subject, else this sender's ticket that is still open
  let t = null; const tag = /\[#([A-Za-z0-9]{4,16})\]/.exec(mm.subject);
  if (tag) t = await env.DB.prepare('SELECT * FROM tickets WHERE id = ? AND email = ?').bind(tag[1], addr).first();
  if (!t) t = await env.DB.prepare("SELECT * FROM tickets WHERE email = ? AND status != 'closed' ORDER BY updated DESC LIMIT 1").bind(addr).first();
  if (t) {
    const flood = await env.DB.prepare("SELECT COUNT(*) n FROM ticket_msgs WHERE tid = ? AND uid = 'mail' AND created > ?").bind(t.id, n - 3600e3).first();
    if (flood.n >= 20) return;
    await env.DB.batch([
      env.DB.prepare("INSERT INTO ticket_msgs (id, tid, uid, staff, body, created) VALUES (?, ?, 'mail', 0, ?, ?)").bind(rnd(12), t.id, body, n),
      env.DB.prepare("UPDATE tickets SET status = 'open', updated = ?, emsg = ? WHERE id = ?").bind(n, mm.msgid.slice(0, 300), t.id),
    ]);
    return;
  }
  const recent = await env.DB.prepare('SELECT COUNT(*) n FROM tickets WHERE email = ? AND created > ?').bind(addr, n - 864e5).first();
  if (recent.n >= 5) return;
  // a Qumrh account with the same e-mail also sees the ticket in the app
  const acc = await env.DB.prepare('SELECT id FROM users WHERE lower(email) = ? LIMIT 1').bind(addr).first().catch(() => null);
  const lang = /[؀-ۿ]/.test(subject + body) ? 'ar' : 'en';
  t = { id: rnd(8), ekey: rnd(24) };
  t.subject = subject; t.ename = name; t.email = addr; t.info = JSON.stringify({ lang });
  const ackMail = mailDesign(env, t, 'ack', lang, body);
  const ack = lang === 'ar' ? `شكرًا لتواصلك مع دعم Qumrh! وصلتنا رسالتك وفُتحت لك تذكرة رقم #${t.id}. سيرد عليك فريق الدعم في أقرب وقت (عادةً خلال 24 ساعة).` : `Thanks for contacting Qumrh Support! We got your message and opened ticket #${t.id}. The support team will answer as soon as possible (usually within 24 hours).`;
  await env.DB.batch([
    env.DB.prepare('INSERT INTO tickets (id, uid, kind, subject, status, info, created, updated, email, ename, ekey, emsg) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(t.id, acc ? acc.id : '', 'email', subject, 'open', JSON.stringify({ lang, via: 'email' }), n, n, addr, name, t.ekey, mm.msgid.slice(0, 300)),
    env.DB.prepare("INSERT INTO ticket_msgs (id, tid, uid, staff, body, created) VALUES (?, ?, 'mail', 0, ?, ?)").bind(rnd(12), t.id, body, n),
    env.DB.prepare("INSERT INTO ticket_msgs (id, tid, uid, staff, body, created) VALUES (?, ?, '', 1, ?, ?)").bind(rnd(12), t.id, ack, n + 1),
  ]);
  // the automatic answer goes back as a reply to their mail (free with e-mail routing)
  try {
    const { EmailMessage } = await import('cloudflare:email');
    const out = buildMail({ from: SUPPORT_FROM, to: addr, subject: `${ackMail.subject} [#${t.id}]`, text: ackMail.text, html: ackMail.html, inReplyTo: mm.msgid, refs: mm.refs, auto: true });
    await message.reply(new EmailMessage(SUPPORT_FROM, addr, out.raw));
  } catch {}
}
// the sender's own page: read the conversation and write back (no account needed; the key in the link is the pass)
async function mailTicket(env, id, k) {
  if (!/^[A-Za-z0-9]{4,16}$/.test(id || '') || !/^[A-Za-z0-9]{16,40}$/.test(k || '')) return null;
  const t = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
  return t && t.ekey && sameKey(k, t.ekey) ? t : null;
}
async function mailApi(req, env, url, id) {
  await schema(env);
  const k = url.searchParams.get('k') || '';
  const t = await mailTicket(env, id, k); if (!t) return J({ error: 'not found' }, 404);
  if (req.method === 'GET') return J(await ticketOut(env, t, url.origin, false));
  if (req.method === 'POST') {
    const b = await req.json().catch(() => ({}));
    const body = String(b.body || '').replace(/\r/g, '').trim().slice(0, 4000);
    if (!body) return J({ error: 'empty' }, 400);
    const f = await tkFlood(env, t, 'mail', body); if (f) return J({ error: f }, 429);
    await env.DB.batch([
      env.DB.prepare("INSERT INTO ticket_msgs (id, tid, uid, staff, body, created) VALUES (?, ?, 'mail', 0, ?, ?)").bind(rnd(12), t.id, body, now()),
      env.DB.prepare("UPDATE tickets SET status = 'open', updated = ? WHERE id = ?").bind(now(), t.id),
    ]);
    return J({ ok: true });
  }
  return J({ error: 'method' }, 405);
}
function mailPage(env, id, k) {
  return new Response(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Qumrh Support</title><link rel="icon" href="/icon.png"><style>
@font-face{font-family:'Rw';src:url('/fonts/alexandria.woff') format('woff');font-weight:100 900;font-display:swap}
*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;min-height:100vh;background:#000;color:#f5f5f7;font:16px/1.75 'Rw','Segoe UI',system-ui,Tahoma,sans-serif}
.w{max-width:820px;margin:0 auto;padding:0 12px 60px}.top{display:flex;align-items:center;gap:11px;height:76px;padding:0 8px}.top img{width:34px;height:34px;border-radius:50% 50% 5px 50%}.top b{font-weight:800;font-size:20px}.top span{margin-inline-start:auto;font-size:15px;color:#bdbec5}
.card{background:#0b0b0d;border-radius:34px 34px 11px 34px;padding:clamp(22px,4vw,40px)}h1{font-weight:800;font-size:clamp(24px,3.6vw,34px);line-height:1.45;margin:0 0 6px}.sub{color:#8f919a;font-size:14.5px;margin:0 0 24px}
.st{display:inline-block;font-size:14px;font-weight:600;line-height:1.5;padding:3px 12px;border-radius:11px 11px 4px 11px;background:rgba(255,201,60,.15);color:#ffc93c;margin-inline-start:10px;vertical-align:middle}.st.closed{background:#1b1b20;color:#bdbec5}
.th{display:flex;flex-direction:column;gap:12px}.m{max-width:88%;padding:14px 18px;border-radius:22px;background:#1b1b20;white-space:pre-wrap;word-wrap:break-word}.m.me{align-self:flex-start}
.m.s{align-self:flex-end;background:#33290f}.m h4{margin:0 0 4px;font-size:13.5px;color:#8f919a;font-weight:600}.m.s h4{color:#ffc93c}.m img{max-width:100%;border-radius:16px;display:block}
form{margin-top:24px;display:flex;flex-direction:column;gap:12px}textarea{width:100%;min-height:120px;resize:vertical;border-radius:20px;border:0;background:#1b1b20;color:inherit;font:inherit;padding:16px 18px}
textarea:focus{outline:2px solid #ffc93c}button{align-self:flex-start;height:54px;border:0;border-radius:19px 19px 6px 19px;background:#ffc93c;color:#17120a;font:700 16px 'Rw',sans-serif;padding:0 30px;cursor:pointer}button:disabled{opacity:.5}
.err{color:#ff8086;font-size:14.5px}.gone{text-align:center;padding:60px 10px;color:#bdbec5}a{color:#ffc93c}
</style></head><body><div class="w"><div class="top"><img src="/icon.png" alt=""><b>Qumrh</b><span id="lbl"></span></div><div class="card" id="c"><p class="sub">…</p></div></div>
<script>(function(){var en=!/^ar/i.test(navigator.language||'');var T=en?{lbl:'Support',sent:'You',team:'Qumrh Support',ph:'Write your reply…',send:'Send',open:'Open',answered:'Answered',closed:'Closed',gone:'This conversation was not found. Check the link in your e-mail.',err:'Could not send. Try again in a moment.',closed_p:'This ticket is closed. Writing here opens it again.'}:{lbl:'الدعم',sent:'أنت',team:'فريق دعم Qumrh',ph:'اكتب ردك…',send:'إرسال',open:'مفتوحة',answered:'تم الرد',closed:'مغلقة',gone:'لم نجد هذه المحادثة. تأكد من الرابط في بريدك.',err:'تعذر الإرسال. حاول بعد قليل.',closed_p:'هذه التذكرة مغلقة. الكتابة هنا تعيد فتحها.'};
if(en){document.documentElement.lang='en';document.documentElement.dir='ltr';}document.getElementById('lbl').textContent=T.lbl;
var id=${JSON.stringify(id)},k=${JSON.stringify(k)},api='/api/t/'+id+'?k='+encodeURIComponent(k),c=document.getElementById('c');
function esc(s){return String(s||'').replace(/[&<>"]/g,function(x){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x]})}
function when(t){try{return new Date(t).toLocaleString(en?'en':'ar',{dateStyle:'medium',timeStyle:'short'})}catch(e){return''}}
function draw(r){var t=r.ticket;c.innerHTML='<h1 dir="auto">'+esc(t.subject)+'<span class="st '+t.status+'">'+T[t.status]+'</span></h1><p class="sub"><bdi>#'+esc(t.id)+'</bdi> · <bdi>'+when(t.created)+'</bdi></p><div class="th">'+r.messages.map(function(m){return'<div class="m '+(m.staff?'s':'me')+'"><h4>'+(m.staff?T.team:T.sent)+' · <bdi>'+when(m.created)+'</bdi></h4>'+(m.img?'<img src="'+esc(m.img)+'" alt="">':'')+'<div dir="auto">'+esc(m.body)+'</div></div>'}).join('')+'</div>'+(t.status==='closed'?'<p class="sub" style="margin-top:16px">'+T.closed_p+'</p>':'')+'<form id="f"><textarea id="b" dir="auto" maxlength="4000" placeholder="'+T.ph+'"></textarea><span class="err" id="e"></span><button id="s">'+T.send+'</button></form>';
document.getElementById('f').onsubmit=function(ev){ev.preventDefault();var b=document.getElementById('b').value.trim();if(!b)return;var s=document.getElementById('s');s.disabled=true;
fetch(api,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({body:b})}).then(function(x){if(!x.ok)throw 0;return load()}).catch(function(){s.disabled=false;document.getElementById('e').textContent=T.err})}}
function load(){return fetch(api).then(function(x){if(!x.ok)throw 0;return x.json()}).then(draw).catch(function(){c.innerHTML='<div class="gone">'+T.gone+'</div>'})}
load();setInterval(function(){if(!document.hidden&&!(document.getElementById('b')||{}).value)load()},30000);})();</script></body></html>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}

async function ticketOut(env, t, origin, forStaff) {
  const { results } = await env.DB.prepare('SELECT m.*, u.handle, u.name, u.avatar, u.verified, u.role FROM ticket_msgs m LEFT JOIN users u ON u.id = m.uid WHERE m.tid = ? ORDER BY m.created ASC LIMIT 300').bind(t.id).all();
  const u = forStaff && t.uid ? await env.DB.prepare('SELECT id, handle, name, avatar, verified, role, email, created FROM users WHERE id = ?').bind(t.uid).first() : null;
  let info = {}; try { info = JSON.parse(t.info || '{}'); } catch {}
  return { ticket: { id: t.id, kind: t.kind, subject: t.subject, status: t.status, created: t.created, updated: t.updated, logs: !!t.logs, info: forStaff ? info : undefined,
    mail: t.email ? { email: forStaff ? t.email : '', name: t.ename || '', sent: mailOutReady(env) } : undefined,
    user: u ? { id: u.id, handle: u.handle, name: u.name, avatar: media(origin, u.avatar), verified: !!u.verified, role: u.role || '', email: u.email || '', created: u.created }
      : forStaff && t.email ? { id: '', handle: '', name: t.ename || t.email, avatar: '', verified: false, role: '', email: t.email, created: 0 } : undefined },
    messages: (results || []).map((x) => ({ id: x.id, body: x.body, img: x.img ? media(origin, x.img) : '', created: x.created, staff: !!x.staff,
      user: x.uid === 'mail' ? { handle: '', name: t.ename || t.email || '', avatar: '', verified: false, role: '' } : { handle: x.handle || '', name: x.staff ? x.name || 'Qumrh' : x.name || '', avatar: media(origin, x.avatar), verified: !!x.verified, role: x.role || '' } })) };
}

async function admin(req, env, url) {
  const keyOk = env.ADMIN_KEY && sameKey(req.headers.get('x-admin-key') || '', env.ADMIN_KEY);
  const me = keyOk ? OWNER_ID : await who(env, req);
  const p = url.pathname.slice('/api/s/admin/'.length), M = req.method, origin = url.origin; let m;
  // what this account may do: the owner everything; others only what the owner gave them (the Team badge keeps its old set)
  const pm = await permsOf(env, me), isOwner = me === OWNER_ID;
  if (!PANEL_PERMS.some((k) => pm.has(k))) return J({ error: 'forbidden' }, 403);
  const no = () => J({ error: 'forbidden' }, 403);
  const can = (k) => pm.has(k);
  const USER_PERMS = ['edit_users', 'change_handles', 'verify_users', 'ban_users', 'delete_users', 'signout_users'];
  // the owner's account (and its clips) can never be touched by anyone else; staff can't act on each other either
  const guard = async (id) => {
    if (isOwner) return null;
    if (id === OWNER_ID) return no();
    const r = await env.DB.prepare('SELECT role, perms FROM users WHERE id = ?').bind(id).first();
    if (r && (r.role === 'team' || r.role === 'dev' || permList(r.perms).some((k) => PERMS[k] === 'panel'))) return no();
    return null;
  };
  const postOwner = async (pid) => { const r = await env.DB.prepare('SELECT uid FROM posts WHERE id = ?').bind(pid).first(); return r ? r.uid : ''; };
  {
    let need = null;
    if (p === 'stats') need = can('view_stats');
    else if (p === 'reports' || p.startsWith('reports/')) need = can('manage_reports');
    else if (p === 'posts' || p.startsWith('posts/') || /^users\/[A-Za-z0-9]+\/posts$/.test(p)) need = can('manage_posts');
    else if (p === 'tickets' || p.startsWith('tickets/') || p === 'canned') need = can('manage_tickets');
    else if (p === 'users' && M === 'GET') need = USER_PERMS.some(can);
    else if (/^users\/[A-Za-z0-9]+\/ban$/.test(p) || p === 'bans' || p.startsWith('bans/')) need = can('ban_users');
    else if (/^users\/[A-Za-z0-9]+\/signout$/.test(p)) need = can('signout_users');
    else if (/^users\/[A-Za-z0-9]+\/perms$/.test(p) || p === 'perms' || p === 'role/team/perms') need = isOwner;
    else if (/^users\/[A-Za-z0-9]+$/.test(p)) need = M === 'DELETE' ? can('delete_users') : USER_PERMS.some(can);
    else if (p === 'settings') need = can('manage_settings');
    else if (p === 'logs') need = can('view_logs');
    else if (p === 'verify' || p.startsWith('verify/')) need = can('verify_users');
    else need = isOwner; // anything else (updates, links...) stays with the owner
    if (!need) return no();
    const tm = /^users\/([A-Za-z0-9]+)(\/(ban|signout|perms))?$/.exec(p);
    if (tm && M !== 'GET') { const g = await guard(tm[1]); if (g) return g; }
    const pmm = /^posts\/([A-Za-z0-9]+)$/.exec(p);
    if (pmm && M !== 'GET' && !isOwner && (await postOwner(pmm[1])) === OWNER_ID) return no();
    if (/^reports\/[A-Za-z0-9]+$/.test(p) && M === 'POST') {
      const b = await req.clone().json().catch(() => ({}));
      if (b.action === 'remove' && !isOwner) {
        const r = await env.DB.prepare('SELECT kind, target FROM reports WHERE id = ?').bind(p.split('/')[1]).first();
        const ow = r && r.kind === 'post' ? await postOwner(r.target) : r && r.kind === 'comment' ? ((await env.DB.prepare('SELECT uid FROM comments WHERE id = ?').bind(r.target).first()) || {}).uid : r && r.kind === 'user' ? r.target : '';
        if (ow === OWNER_ID) return no();
      }
    }
    // every change made from the panel goes in the log
    if (M !== 'GET' && p !== 'logs') { const body = await req.clone().text().catch(() => ''); logIt(env, req, me, 'admin.' + M.toLowerCase(), p, body.replace(/"(password|pass|token)"\s*:\s*"[^"]*"/g, '"$1":"***"').slice(0, 300)); }
  }
  // the permission list (owner): what each one means, in both languages, is in the app
  if (p === 'perms' && M === 'GET') return J({ perms: Object.entries(PERMS).map(([k, kind]) => ({ key: k, kind })) });
  // the Qumrh Team rank: what all its members get (owner)
  if (p === 'role/team/perms') {
    if (M === 'GET') return J({ perms: await teamPerms(env) });
    if (M === 'PUT') {
      const b = await req.json().catch(() => ({})); const list = [...new Set((Array.isArray(b.perms) ? b.perms : []).filter((k) => k in PERMS))];
      await env.DB.prepare("INSERT INTO s_settings (k, v) VALUES ('team_perms', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(list.join(',')).run();
      teamCache = null; return J({ perms: list });
    }
  }
  // the owner gives Pro for any time (days, or until a date), or switches it off for anyone at any time — even a Store subscriber.
  // pro_rev goes up on every change, so the player's app picks it up within seconds
  if ((m = /^users\/([A-Za-z0-9]+)\/pro$/.exec(p))) {
    if (!isOwner) return no();
    const u = await env.DB.prepare('SELECT pro_until, pro_src, pro_plan, pro_off FROM users WHERE id = ?').bind(m[1]).first(); if (!u) return J({ error: 'not found' }, 404);
    if (M === 'GET') return J({ active: !u.pro_off && isPro(u.pro_until), until: Number(u.pro_until || 0), src: u.pro_src || '', plan: u.pro_plan || '', off: !!u.pro_off });
    if (M === 'POST') {
      const b = await req.json().catch(() => ({}));
      if (b.remove) { // 1.4.1: take Pro away (a gift or a code) — the player is a normal free account again: can buy it or use a code
        await env.DB.prepare("UPDATE users SET pro_until = 0, pro_off = 0, pro_src = '', pro_plan = '', pro_rev = COALESCE(pro_rev, 0) + 1 WHERE id = ?").bind(m[1]).run();
        await proSync(env, m[1]).catch(() => {});
        await env.DB.prepare('DELETE FROM pro_play WHERE uid = ?').bind(m[1]).run();
        await env.DB.prepare("DELETE FROM pro_apple WHERE uid = ? AND dead = ''").bind(m[1]).run();
        await env.DB.prepare('DELETE FROM pro_store WHERE uid = ?').bind(m[1]).run(); // its Store subscription may go to another account of theirs
        return J({ active: false, off: false, until: 0, removed: true });
      }
      if (b.off) { // switch Pro off now (and keep it off: Store checks and codes don't bring it back until the owner gives it again)
        await env.DB.prepare("UPDATE users SET pro_until = 0, pro_off = 1, pro_rev = COALESCE(pro_rev, 0) + 1 WHERE id = ?").bind(m[1]).run();
        await proSync(env, m[1]).catch(() => {});
        return J({ active: false, off: true, until: 0 });
      }
      const days = Number(b.days) || 0, at = Math.floor(Number(b.until) || 0), life = !!b.life;
      if (!life && !(days > 0 && days <= 3650) && !(at > now() && at < now() + 3650 * 864e5)) return J({ error: 'bad days' }, 400);
      const until = life ? PRO_LIFE : at || Math.min(PRO_LIFE, Math.max(now(), u.pro_off ? 0 : Number(u.pro_until || 0)) + Math.round(days * 864e5));
      await proGrant(env, m[1], until, 'gift', 'gift', ', pro_off = 0');
      const label = life ? 'life' : days ? String(Math.round(days * 10) / 10) : String(Math.max(1, Math.round((until - now()) / 864e5)));
      await env.DB.prepare('INSERT INTO notes (id, uid, actor, kind, post, body, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(rnd(12), m[1], OWNER_ID, 'pro', '', label, now()).run().catch(() => {});
      return J({ active: true, until, off: false });
    }
  }
  // Pro codes (owner): make some (days each, uses each, an optional end date and note), list them, switch one off
  if (p === 'pro/codes') {
    if (!isOwner) return no();
    if (M === 'GET') {
      const { results } = await env.DB.prepare('SELECT c.*, (SELECT MAX(r.created) FROM pro_redeems r WHERE r.code = c.code) last FROM pro_codes c ORDER BY c.created DESC LIMIT 500').all();
      const pros = await env.DB.prepare("SELECT COUNT(*) n, SUM(CASE WHEN pro_src IN ('store', 'play', 'apple') THEN 1 ELSE 0 END) s, SUM(CASE WHEN pro_src = 'gift' THEN 1 ELSE 0 END) g, SUM(CASE WHEN pro_src = 'code' THEN 1 ELSE 0 END) c FROM users WHERE pro_until > ? AND COALESCE(pro_off, 0) = 0").bind(now()).first();
      return J({ codes: results || [], pro: { all: pros.n || 0, store: pros.s || 0, gift: pros.g || 0, code: pros.c || 0 } });
    }
    if (M === 'POST') {
      const b = await req.json().catch(() => ({}));
      const days = Number(b.days), uses = b.uses === undefined || b.uses === '' ? 1 : Math.max(0, Math.min(100000, Math.floor(Number(b.uses) || 0))) /* 0 = no limit */, count = Math.max(1, Math.min(200, Math.floor(Number(b.count) || 1)));
      const expires = Math.floor(Number(b.expires) || 0), note = clean(b.note, 80);
      if (!(days > 0 && days <= 3650) && days !== -1) return J({ error: 'bad days' }, 400); // -1 = for life
      const custom = codeNorm(b.code);
      if (custom && count > 1) return J({ error: 'bad code' }, 400);
      const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', made = [];
      for (let i = 0; i < count; i++) {
        let code = custom;
        if (!code) { const r = crypto.getRandomValues(new Uint8Array(12)); code = 'Q' + Array.from(r, (x) => ABC[x % ABC.length]).join(''); }
        const ins = await env.DB.prepare('INSERT OR IGNORE INTO pro_codes (code, days, uses, used, expires, note, created, active) VALUES (?, ?, ?, 0, ?, ?, ?, 1)').bind(code, days, uses, expires > now() ? expires : 0, note, now()).run();
        if (!ins.meta || !ins.meta.changes) { if (custom) return J({ error: 'code exists' }, 409); i--; continue; }
        made.push(code);
      }
      return J({ codes: made });
    }
  }
  // 1.3.11: the owner's own badges (level, Pro colour, trophy) and whether new Pro members get the «Early one» frame
  if (p === 'me/badges') {
    if (!isOwner) return no();
    if (M === 'POST') {
      const b = await req.json().catch(() => ({})), v = {};
      const lv = Math.floor(Number(b.lv) || 0); if (lv >= 1 && lv <= 999) v.lv = lv;
      if (PRO_TIERS.includes(b.proTier)) v.proTier = b.proTier;
      if (TROPHIES.includes(Number(b.trophy))) v.trophy = Number(b.trophy);
      await sput(env, { ownerBadges: v }); OWNERB = { at: Date.now(), v };
    }
    const sg = await sget(env), me = await env.DB.prepare('SELECT xp FROM users WHERE id = ?').bind(OWNER_ID).first();
    return J({ badges: sg.ownerBadges || {}, realLv: levelOf(me && me.xp).level, tiers: PRO_TIERS, trophies: TROPHIES });
  }
  // 1.3.11: any account's level, achievements and trophies, set by the owner (and «max everything» in one click).
  // Taken away = kept off: an achievement or trophy the owner removes is not given back by itself later.
  if ((m = /^users\/([A-Za-z0-9]+)\/badges$/.exec(p))) {
    if (!isOwner) return no();
    const uid = m[1], own = uid === OWNER_ID;
    const u = await env.DB.prepare('SELECT id, handle, xp, ach_off, tr_off FROM users WHERE id = ?').bind(uid).first(); if (!u) return J({ error: 'not found' }, 404);
    const se = seasonOf(), offA = new Set(String(u.ach_off || '').split(',').filter(Boolean)), offT = new Set(String(u.tr_off || '').split(',').filter(Boolean).map(Number));
    if (M === 'POST') {
      const b = await req.json().catch(() => ({})), ob = own ? { ...(await sget(env)).ownerBadges || {} } : null;
      const allA = [...ACH.map((a) => a.id), se.id];
      const haveA = new Set(((await env.DB.prepare('SELECT id FROM ach WHERE uid = ?').bind(uid).all()).results || []).map((x) => x.id));
      const haveT = new Set(((await env.DB.prepare('SELECT level FROM trophies WHERE uid = ?').bind(uid).all()).results || []).map((x) => x.level));
      const wantA = new Set(b.max ? allA : (Array.isArray(b.ach) ? b.ach : [...haveA]).filter((k) => typeof k === 'string' && (allA.includes(k) || /^s\d{4}q\d$/.test(k))));
      const wantT = new Set(b.max ? TROPHIES : (Array.isArray(b.tr) ? b.tr.map(Number) : [...haveT]).filter((n) => TROPHIES.includes(n)));
      const lv = b.max ? 999 : Math.floor(Number(b.lv) || 0), put = [], t = now();
      for (const k of wantA) { offA.delete(k); if (!haveA.has(k)) put.push(env.DB.prepare('INSERT OR IGNORE INTO ach (uid, id, at) VALUES (?, ?, ?)').bind(uid, k, t)); }
      for (const k of haveA) if (!wantA.has(k)) { offA.add(k); put.push(env.DB.prepare('DELETE FROM ach WHERE uid = ? AND id = ?').bind(uid, k)); }
      for (const n of wantT) { offT.delete(n); if (!haveT.has(n)) put.push(env.DB.prepare('INSERT OR IGNORE INTO trophies (uid, level, at) VALUES (?, ?, ?)').bind(uid, n, t)); }
      if (Array.isArray(b.tr)) { const cn = await env.DB.prepare('SELECT COUNT(*) n FROM posts WHERE uid = ?').bind(uid).first(); for (const n of TROPHIES) if (!wantT.has(n) && (haveT.has(n) || (cn && cn.n >= n))) { offT.add(n); if (haveT.has(n)) put.push(env.DB.prepare('DELETE FROM trophies WHERE uid = ? AND level = ?').bind(uid, n)); } }
      put.push(env.DB.prepare('UPDATE users SET ach_off = ?, tr_off = ? WHERE id = ?').bind([...offA].join(','), [...offT].join(','), uid));
      if (lv >= 1 && lv <= 999) {
        if (own) { if (lv === levelOf(u.xp).level) delete ob.lv; else ob.lv = lv; }
        else if (lv !== levelOf(u.xp).level) put.push(env.DB.prepare('UPDATE users SET xp = ? WHERE id = ?').bind(lvStart(lv), uid));
      }
      if (own) { delete ob.trophy; if (b.max) ob.proTier = 'timeless'; if (b.proTier !== undefined) { if (PRO_TIERS.includes(b.proTier)) ob.proTier = b.proTier; else delete ob.proTier; } await sput(env, { ownerBadges: ob }); OWNERB = { at: Date.now(), v: ob }; }
      await env.DB.batch(put); rare = null;
      const r2 = await env.DB.prepare('SELECT xp, ach_off, tr_off FROM users WHERE id = ?').bind(uid).first(); u.xp = r2.xp; offA.clear(); offT.clear();
      for (const k of String(r2.ach_off || '').split(',').filter(Boolean)) offA.add(k); for (const k of String(r2.tr_off || '').split(',').filter(Boolean)) offT.add(Number(k));
    }
    const [ga, tr] = await Promise.all([env.DB.prepare('SELECT id, at FROM ach WHERE uid = ?').bind(uid).all(), trophiesOf(env, uid)]);
    const at = new Map((ga.results || []).map((x) => [x.id, x.at]));
    const seasons = [...new Set([...at.keys()].filter((k) => /^s\d{4}q\d$/.test(k)).concat(se.id))].sort();
    const ob = own ? OWNERB.v : {};
    return J({ id: uid, own, level: lvObj(uid, u.xp), realLv: levelOf(u.xp).level, proTier: own ? ob.proTier || '' : '', tiers: PRO_TIERS,
      ach: ACH.map((a) => ({ id: a.id, tier: a.tier, got: at.has(a.id), at: at.get(a.id) || 0 })), seasons: seasons.map((k) => ({ id: k, got: at.has(k), at: at.get(k) || 0 })),
      trophies: tr.list.map((x) => ({ level: x.level, got: x.got, at: x.at })), clips: tr.clips, off: { ach: [...offA], tr: [...offT] } });
  }
  if (p === 'store/move') {
    if (!isOwner) return no();
    if (M === 'POST') { const b = await req.json().catch(() => ({})); await sput(env, { storeMove: !!b.on }); }
    return J({ on: !!(await sget(env)).storeMove, live: await storeLive(env) });
  }
  if (p === 'pro/early') {
    if (!isOwner) return no();
    if (M === 'POST') { const b = await req.json().catch(() => ({})); await sput(env, { earlyPro: !!b.on }); }
    return J({ on: (await sget(env)).earlyPro !== false });
  }
  if ((m = /^pro\/codes\/([^/]{1,120})$/.exec(p))) {
    if (!isOwner) return no();
    let cd = m[1]; try { cd = decodeURIComponent(cd); } catch {} m[1] = codeNorm(cd);
    if (M === 'DELETE') { await env.DB.prepare('UPDATE pro_codes SET active = 0 WHERE code = ?').bind(m[1]).run(); return J({ ok: true }); }
    if (M === 'GET') { const { results } = await env.DB.prepare('SELECT r.uid, r.created, u.handle, u.name, u.avatar, u.verified, u.role, u.pro_until, u.pro_since, u.created ucreated FROM pro_redeems r LEFT JOIN users u ON u.id = r.uid WHERE r.code = ? ORDER BY r.created DESC LIMIT 200').bind(m[1]).all(); return J({ users: (results || []).map((x) => ({ ...x, avatar: media(origin, x.avatar) })) }); }
  }
  if ((m = /^users\/([A-Za-z0-9]+)\/perms$/.exec(p))) {
    if (m[1] === OWNER_ID) return no();
    if (M === 'GET') { const r = await env.DB.prepare('SELECT perms, role FROM users WHERE id = ?').bind(m[1]).first(); const team = !!(r && r.role === 'team'); return J({ perms: permList(r && r.perms), team, rolePerms: team ? await teamPerms(env) : [] }); }
    if (M === 'PUT') {
      const b = await req.json().catch(() => ({})); const list = [...new Set((Array.isArray(b.perms) ? b.perms : []).filter((k) => k in PERMS))];
      await env.DB.prepare('UPDATE users SET perms = ? WHERE id = ?').bind(list.join(','), m[1]).run();
      return J({ perms: list });
    }
  }
  // the log (owner, and accounts allowed to read it)
  // 1.3.7: crash reports players agreed to send — grouped by what went wrong, newest first
  if (p === 'crashes' && M === 'GET') {
    const since = now() - 30 * 864e5;
    const [groups, list] = await Promise.all([
      env.DB.prepare("SELECT sig, kind, MAX(msg) msg, COUNT(*) n, COUNT(DISTINCT ip) people, MAX(created) last, MAX(version) version FROM crashes WHERE created > ? AND status != 'done' GROUP BY sig ORDER BY n DESC LIMIT 60").bind(since).all(),
      env.DB.prepare('SELECT id, created, version, kind, msg, sig, status FROM crashes ORDER BY created DESC LIMIT 80').all()]);
    return J({ groups: groups.results || [], list: list.results || [] });
  }
  if ((m = /^crashes\/([A-Za-z0-9]+)$/.exec(p))) {
    if (M === 'GET') { const r = await env.DB.prepare('SELECT * FROM crashes WHERE id = ?').bind(m[1]).first(); return r ? J({ crash: r }) : J({ error: 'not found' }, 404); }
    if (M === 'POST') { const b = await req.json().catch(() => ({})); const r = await env.DB.prepare('SELECT sig FROM crashes WHERE id = ?').bind(m[1]).first(); if (r) await env.DB.prepare('UPDATE crashes SET status = ? WHERE sig = ?').bind(b.status === 'done' ? 'done' : 'new', r.sig).run(); return J({ ok: true }); }
  }
  if (p === 'logs' && M === 'GET') {
    const q = clean(url.searchParams.get('q'), 60).toLowerCase(), before = Number(url.searchParams.get('before')) || now() + 1, act = clean(url.searchParams.get('action'), 30);
    const where = ['a.at < ?'], args = [before];
    if (act) { where.push('a.action LIKE ?'); args.push(act + '%'); }
    if (q) { where.push('(lower(u.handle) LIKE ? OR lower(t.handle) LIKE ? OR a.target LIKE ? OR lower(a.detail) LIKE ? OR a.ip = ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, q); }
    const { results } = await env.DB.prepare(`SELECT a.*, u.handle ahandle, u.name aname, u.avatar aavatar, t.handle thandle FROM audit a LEFT JOIN users u ON u.id = a.actor LEFT JOIN users t ON t.id = a.target WHERE ${where.join(' AND ')} ORDER BY a.at DESC LIMIT 150`).bind(...args).all();
    return J({ logs: (results || []).map((x) => ({ id: x.id, at: x.at, action: x.action, target: x.target, targetHandle: x.thandle || '', detail: x.detail || '', ip: isOwner ? x.ip || '' : '', actor: x.actor ? { id: x.actor, handle: x.ahandle || '', name: x.aname || '', avatar: media(origin, x.aavatar) } : null })) });
  }
  if (p === 'users' && M === 'GET') {
    const raw = clean(url.searchParams.get('q'), 60), q = raw.toLowerCase();
    const where = q ? `WHERE u.handle LIKE ?1 OR lower(u.name) LIKE ?1 OR lower(u.email) LIKE ?1 OR u.id = ?2` : '';
    const st = env.DB.prepare(`SELECT u.*, (SELECT COUNT(*) FROM posts p WHERE p.uid = u.id) posts, (SELECT COALESCE(SUM(size),0) FROM posts p WHERE p.uid = u.id) bytes, (SELECT COUNT(*) FROM follows f WHERE f.b = u.id) followers FROM users u ${where} ORDER BY u.created DESC LIMIT 300`);
    const { results } = await (q ? st.bind(`%${q}%`, raw) : st).all();
    const tot = await env.DB.prepare('SELECT (SELECT COUNT(*) FROM users) users, (SELECT COUNT(*) FROM posts) posts, (SELECT COALESCE(SUM(size),0) FROM posts) bytes').first();
    return J({ totals: { ...tot, capBytes: CAP }, users: (results || []).map((u) => ({ id: u.id, handle: u.handle, name: u.name, frame: FRAMES[u.frame] ? u.frame : '', frames: String(u.frames || '').split(',').filter((k) => k in FRAMES), lv: levelOf(u.xp).level, email: can('view_emails') ? u.email || '' : '', perms: permList(u.perms), owner: u.id === OWNER_ID, provider: u.provider, verified: !!u.verified, role: u.role || '', banned: !!u.banned, banReason: u.ban_reason || '', links: parseLinks(u.links), avatar: media(origin, u.avatar), created: u.created, posts: u.posts, bytes: u.bytes, followers: u.followers, handleChanged: u.handle_changed || 0 })) });
  }
  if ((m = /^users\/([A-Za-z0-9]+)$/.exec(p))) {
    const id = m[1];
    if (M === 'PATCH') {
      const b = await req.json().catch(() => ({})); const sets = [], args = [];
      if (!can('edit_users')) for (const k of ['name', 'email', 'bio', 'created', 'avatar', 'banner']) delete b[k];
      if (!can('change_handles')) delete b.handle;
      if (!can('verify_users')) delete b.verified;
      if (!isOwner) { delete b.role; delete b.frames; delete b.frame; }
      if (!can('view_emails')) delete b.email;
      if (b.name !== undefined) { sets.push('name = ?'); args.push(clean(b.name, 40) || 'Player'); }
      if (b.email !== undefined) {
        const mail = clean(b.email, 120).toLowerCase(), old = isOwner && emailOk(mail) ? await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(id).first() : null;
        sets.push('email = ?'); args.push(old ? mail : clean(b.email, 120));
        // an address the owner writes in by hand counts as proven: the account is activated without a code
        if (old && String(old.email || '').toLowerCase() !== mail) { if (await mailTaken(env, mail, id)) return J({ error: 'email taken' }, 409); sets.push('email_ok = 1', 'mail_ok = ?'); args.push(now()); }
      }
      if (b.bio !== undefined) { sets.push('bio = ?'); args.push(clean(b.bio, 160)); }
      if (b.verified !== undefined) { sets.push('verified = ?'); args.push(b.verified ? 1 : 0); }
      if (b.created !== undefined) { const c = Number(b.created); if (!Number.isFinite(c) || Math.abs(c) > 8.64e15) return J({ error: 'bad date' }, 400); sets.push('created = ?'); args.push(Math.round(c)); }
      if (b.role !== undefined) { sets.push('role = ?'); args.push(['', 'dev', 'team'].includes(b.role) ? b.role : ''); }
      if (Array.isArray(b.frames)) { sets.push('frames = ?'); args.push([...new Set(b.frames.filter((k) => k in FRAMES))].join(',')); }
      if (b.frame !== undefined) { sets.push('frame = ?'); args.push(FRAMES[b.frame] ? b.frame : ''); }
      if (b.handle !== undefined) {
        const h = ownerHandle(b.handle);
        if (!h) return J({ error: 'handle empty' }, 400);
        const taken = await env.DB.prepare('SELECT id FROM users WHERE lower(handle) = lower(?) AND id != ?').bind(h, id).first();
        if (taken) return J({ error: 'اسم المستخدم مستخدم بالفعل' }, 409);
        sets.push('handle = ?'); args.push(h);
      }
      if (b.avatar === '') { sets.push("avatar = ''"); }
      if (b.banner === '') { sets.push("banner = ''"); }
      if (sets.length) await env.DB.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).bind(...args, id).run();
      return J({ ok: true });
    }
    if (M === 'DELETE') { await deleteUser(env, id); return J({ ok: true }); }
  }
  // ban: the account can no longer sign in or be seen; it stays banned even if deleted (by Google/Discord id and email)
  if ((m = /^users\/([A-Za-z0-9]+)\/ban$/.exec(p))) {
    const u = await env.DB.prepare('SELECT id, provider, pid, email FROM users WHERE id = ?').bind(m[1]).first();
    if (!u) return J({ error: 'not found' }, 404);
    if (M === 'POST') {
      const b = await req.json().catch(() => ({})); const reason = clean(b.reason, 200);
      const tell = await quietFor(env, u.id);
      await env.DB.batch([
        env.DB.prepare('UPDATE users SET banned = 1, ban_reason = ?, ban_at = ? WHERE id = ?').bind(reason, now(), u.id),
        env.DB.prepare('INSERT OR REPLACE INTO kicked (token, reason, at) SELECT token, ?, ? FROM sessions WHERE uid = ?').bind(reason, now(), u.id),
        env.DB.prepare('INSERT OR REPLACE INTO bans (provider, pid, email, reason, created) VALUES (?, ?, ?, ?, ?)').bind(u.provider, u.pid, u.email || '', reason, now()),
        env.DB.prepare('DELETE FROM sessions WHERE uid = ?').bind(u.id),
        env.DB.prepare("INSERT OR REPLACE INTO bans (provider, pid, email, reason, created) SELECT provider, pid, COALESCE(email, ''), ?, ? FROM identities WHERE uid = ?").bind(reason, now(), u.id),
      ]);
      // out of every device at once (its phone is woken, its PC asks within half a minute), and all its videos go; what is left of a
      // very big account goes with the next sweeps
      await Promise.all([hangUp(env, u.id, { t: 'out', error: 'banned', reason }), tell().catch(() => {})]); await env.DB.prepare('DELETE FROM push WHERE uid = ?').bind(u.id).run().catch(() => {});
      let left = true; for (let i = 0; i < 5 && left; i++) left = await wipeClips(env, u.id);
      if (b.purge) await deleteUser(env, u.id);
      return J({ ok: true, left });
    }
    if (M === 'DELETE') {
      await env.DB.batch([env.DB.prepare("UPDATE users SET banned = 0, ban_reason = '', ban_at = 0 WHERE id = ?").bind(u.id), env.DB.prepare('DELETE FROM bans WHERE provider = ? AND pid = ?').bind(u.provider, u.pid), env.DB.prepare('DELETE FROM bans WHERE EXISTS (SELECT 1 FROM identities i WHERE i.uid = ? AND i.provider = bans.provider AND i.pid = bans.pid)').bind(u.id)]);
      return J({ ok: true });
    }
  }
  if (p === 'bans' && M === 'GET') { const { results } = await env.DB.prepare('SELECT b.*, u.id uid, u.handle FROM bans b LEFT JOIN users u ON u.provider = b.provider AND u.pid = b.pid ORDER BY b.created DESC LIMIT 200').all(); return J({ bans: results || [] }); }
  if ((m = /^bans\/(google|discord|local|apple)\/([A-Za-z0-9._-]+)$/.exec(p)) && M === 'DELETE') { await env.DB.batch([env.DB.prepare('DELETE FROM bans WHERE provider = ? AND pid = ?').bind(m[1], m[2]), env.DB.prepare("UPDATE users SET banned = 0, ban_reason = '', ban_at = 0 WHERE provider = ? AND pid = ?").bind(m[1], m[2])]); return J({ ok: true }); }
  // reports from players
  if (p === 'reports' && M === 'GET') {
    const st = url.searchParams.get('status') === 'done' ? 'done' : 'open';
    const { results } = await env.DB.prepare(`SELECT r.*, ru.handle rhandle,
        p.title ptitle, p.tkey, p.vkey, p.vis, p.mkey, pu.id puid, pu.handle phandle,
        c.body cbody, cu.id cuid, cu.handle chandle,
        tu.id tuid, tu.handle thandle, tu.name tname,
        (SELECT COUNT(*) FROM reports r2 WHERE r2.kind = r.kind AND r2.target = r.target AND r2.status = 'open') n
      FROM reports r LEFT JOIN users ru ON ru.id = r.uid
      LEFT JOIN posts p ON p.id = r.post LEFT JOIN users pu ON pu.id = p.uid
      LEFT JOIN comments c ON r.kind = 'comment' AND c.id = r.target LEFT JOIN users cu ON cu.id = c.uid
      LEFT JOIN users tu ON r.kind = 'user' AND tu.id = r.target
      WHERE r.status = ? ORDER BY r.created DESC LIMIT 200`).bind(st).all();
    return J({ reports: (results || []).map((r) => ({ id: r.id, kind: r.kind, target: r.target, post: r.post, reason: r.reason, created: r.created, status: r.status, count: r.n, by: r.rhandle || '',
      postTitle: r.ptitle || '', thumb: pmedia(origin, r, r.tkey), video: pmedia(origin, r, r.vkey), owner: r.kind === 'comment' ? { id: r.cuid, handle: r.chandle } : r.kind === 'user' ? { id: r.tuid, handle: r.thandle, name: r.tname } : { id: r.puid, handle: r.phandle },
      comment: r.cbody || '', gone: r.kind === 'post' ? !r.ptitle && !r.vkey : r.kind === 'comment' ? !r.cbody : !r.tuid })) });
  }
  if ((m = /^reports\/([A-Za-z0-9]+)$/.exec(p)) && M === 'POST') {
    const r = await env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(m[1]).first(); if (!r) return J({ error: 'not found' }, 404);
    const b = await req.json().catch(() => ({}));
    if (b.action === 'remove') {
      if (r.kind === 'post') { const post = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(r.target).first(); if (post) await deletePost(env, post); }
      if (r.kind === 'comment') { const c = await env.DB.prepare('SELECT pid FROM comments WHERE id = ?').bind(r.target).first(); if (c) await env.DB.batch([env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(r.target), env.DB.prepare('UPDATE posts SET comments = MAX(0, comments - 1) WHERE id = ?').bind(c.pid)]); }
    }
    // every open report about the same thing is closed together
    await env.DB.prepare("UPDATE reports SET status = 'done' WHERE kind = ? AND target = ?").bind(r.kind, r.target).run();
    return J({ ok: true });
  }
  if (p === 'settings') {
    if (M === 'GET') return J({ ...(await sget(env)), pushOn: pushOn(env), mailOn: mailOn(env), appleOn: appleOn(env), activation: await actMode(env) });
    if (M === 'POST') {
      const b = await req.json().catch(() => ({})); const patch = {};
      if (b.filter !== undefined) patch.filter = !!b.filter;
      if (b.perMinute !== undefined) patch.perMinute = Math.max(1, Math.min(60, Math.round(Number(b.perMinute) || 5)));
      if (b.announce !== undefined) patch.announce = b.announce && clean(b.announce.text, 400) ? { id: rnd(8), text: clean(b.announce.text, 400), kind: ['info', 'update', 'event', 'warn'].includes(b.announce.kind) ? b.announce.kind : 'info', link: /^https:\/\//.test(b.announce.link || '') ? clean(b.announce.link, 300) : '', created: now() } : null;
      // the phone app: the oldest version that still works, the newest one, and where to get it (the owner only)
      if (b.phone !== undefined && isOwner) {
        const f = b.phone || {}, v = (x) => (/^\d{1,3}(\.\d{1,3}){1,3}$/.test(String(x || '').trim()) ? String(x).trim() : ''), l = (x) => (/^https:\/\/[^\s"<>]{4,300}$/.test(String(x || '').trim()) ? String(x).trim() : '');
        const tx = (x) => String(x || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 400);
        // the update message: everyone below [latest] sees it once, or (must) cannot go on without the update. A new id = said again
        if (f.must !== undefined && !v(f.latest)) return J({ error: 'version' }, 400);
        patch.phone = { min: f.must !== undefined ? (f.must ? v(f.latest) : '') : v(f.min), latest: v(f.latest), android: l(f.android), ios: l(f.ios), ar: tx(f.ar), en: tx(f.en), id: v(f.latest) ? rnd(8) : '' };
      }
      if (['off', 'me', 'all'].includes(b.activation) && isOwner) { patch.activation = b.activation; ACTM = { at: 0, v: 'off' }; ACTIVE.clear(); }
      return J(await sput(env, patch));
    }
  }
  // a player who lost everything: the owner makes a one-time code for them (a day), after making sure who is asking
  if ((m = /^users\/([A-Za-z0-9]+)\/reset$/.exec(p)) && M === 'POST') {
    if (!isOwner) return no();
    const u = await env.DB.prepare('SELECT id, handle FROM users WHERE id = ?').bind(m[1]).first(); if (!u || u.id === OWNER_ID) return J({ error: 'not found' }, 404);
    await logIt(env, req, OWNER_ID, 'reset.code', u.id, '@' + u.handle);
    return J({ code: await backMake(env, u.id, 'team', 864e5) });
  }
  if (p === 'canned' && M === 'GET') return J({ replies: await canned(env) });
  if (p === 'canned' && M === 'PUT') {
    const b = await req.json().catch(() => ({}));
    const txt = (v) => String(v || '').replace(/\r/g, '').slice(0, 2000).trim();
    const list = (Array.isArray(b.replies) ? b.replies : []).slice(0, 40).map((x) => ({ id: String(x.id || rnd(6)).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20) || rnd(6), title: clean(x.title, 40), body: txt(x.body), title_en: clean(x.title_en, 40), body_en: txt(x.body_en) })).filter((x) => (x.title && x.body) || (x.title_en && x.body_en));
    await env.DB.prepare("INSERT INTO s_settings (k, v) VALUES ('canned', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(list)).run();
    return J({ replies: list });
  }
  if (p === 'stats' && M === 'GET') {
    const day = 864e5, since = now() - 14 * day, today = Math.floor(Date.now() / day), dayStart = today * day;
    const [dau, a7, a30, tday, tk, gx] = await Promise.all([
      env.DB.prepare('SELECT day d, COUNT(*) n FROM activity WHERE day > ? GROUP BY day').bind(today - 14).all(),
      env.DB.prepare('SELECT COUNT(DISTINCT uid) n FROM activity WHERE day > ?').bind(today - 7).first(),
      env.DB.prepare('SELECT COUNT(DISTINCT uid) n FROM activity WHERE day > ?').bind(today - 30).first(),
      env.DB.prepare('SELECT (SELECT COUNT(*) FROM posts WHERE created >= ?1) posts, (SELECT COUNT(*) FROM users WHERE created >= ?1) users, (SELECT COUNT(*) FROM activity WHERE day = ?2) active').bind(dayStart, today).first(),
      env.DB.prepare("SELECT COUNT(*) n FROM tickets WHERE status != 'closed'").first().catch(() => ({ n: 0 })),
      env.DB.prepare("SELECT game, COUNT(*) n, COUNT(DISTINCT uid) players, COALESCE(SUM(views),0) v, COALESCE(SUM(created > ?), 0) wk FROM posts WHERE game != '' GROUP BY game ORDER BY n DESC LIMIT 10").bind(now() - 7 * day).all(),
    ]);
    const daily = Array(14).fill(0); for (const r of dau.results || []) { const i = r.d - (today - 13); if (i >= 0 && i < 14) daily[i] = r.n; }
    const mm = await metaMap(env);
    const vw = await env.DB.prepare("SELECT COUNT(*) n FROM verify_req WHERE status = 'wait'").first().catch(() => ({ n: 0 }));
    const extra = { verifyWait: vw ? vw.n : 0, activeToday: tday ? tday.active : 0, active7: a7 ? a7.n : 0, active30: a30 ? a30.n : 0, postsToday: tday ? tday.posts : 0, usersToday: tday ? tday.users : 0, openTickets: tk ? tk.n : 0,
      dailyActive: daily, dailyStart: (today - 13) * day,
      games2: (gx.results || []).map((g) => { const meta = mm.get(gkey(g.game)); return { ...g, art: meta ? gameOut(origin, meta, g.n) : null }; }) };
    const [tot, nu, np, games, top, rep, act] = await Promise.all([
      env.DB.prepare("SELECT (SELECT COUNT(*) FROM users) users, (SELECT COUNT(*) FROM users WHERE banned = 1) banned, (SELECT COUNT(*) FROM posts) posts, (SELECT COALESCE(SUM(size),0) FROM posts) + (SELECT COALESCE(SUM(size),0) FROM media) bytes, (SELECT COALESCE(SUM(views),0) FROM posts) views, (SELECT COUNT(*) FROM likes) likes, (SELECT COUNT(*) FROM comments) comments, (SELECT COUNT(*) FROM follows) follows").first(),
      env.DB.prepare('SELECT CAST((created - ?) / ? AS INTEGER) d, COUNT(*) n FROM users WHERE created > ? GROUP BY d').bind(since, day, since).all(),
      env.DB.prepare('SELECT CAST((created - ?) / ? AS INTEGER) d, COUNT(*) n FROM posts WHERE created > ? GROUP BY d').bind(since, day, since).all(),
      env.DB.prepare("SELECT game, COUNT(*) n, COALESCE(SUM(views),0) v FROM posts WHERE game != '' GROUP BY game ORDER BY n DESC LIMIT 8").all(),
      env.DB.prepare('SELECT u.handle, u.name, COUNT(p.id) posts, COALESCE(SUM(p.size),0) bytes FROM users u JOIN posts p ON p.uid = u.id GROUP BY u.id ORDER BY bytes DESC LIMIT 8').all(),
      env.DB.prepare("SELECT COUNT(DISTINCT kind || target) n FROM reports WHERE status = 'open'").first(),
      env.DB.prepare('SELECT COUNT(DISTINCT uid) n FROM sessions WHERE created > ?').bind(now() - 7 * day).first(),
    ]);
    const series = (rows) => { const a = Array(14).fill(0); for (const r of rows.results || []) if (r.d >= 0 && r.d < 14) a[r.d] = r.n; return a; };
    return J({ totals: { ...tot, capBytes: CAP, openReports: rep.n, signins7: act.n }, start: since, newUsers: series(nu), newPosts: series(np), games: games.results || [], heavy: top.results || [], ...extra });
  }
  if ((m = /^users\/([A-Za-z0-9]+)\/signout$/.exec(p)) && M === 'POST') { await env.DB.prepare('DELETE FROM sessions WHERE uid = ?').bind(m[1]).run(); await hangUp(env, m[1], { t: 'out' }); return J({ ok: true }); }
  if ((m = /^users\/([A-Za-z0-9]+)\/posts$/.exec(p)) && M === 'GET') {
    const { results } = await env.DB.prepare(`SELECT ${POST_COLS} FROM posts p JOIN users u ON u.id = p.uid WHERE p.uid = ? ORDER BY p.created DESC LIMIT 200`).bind(m[1]).all();
    return J({ posts: (results || []).map((x) => ({ ...postOut(x, origin), size: x.size })) });
  }
  if (p === 'posts' && M === 'GET') {
    const { results } = await env.DB.prepare(`SELECT ${POST_COLS} FROM posts p JOIN users u ON u.id = p.uid ORDER BY p.created DESC LIMIT 200`).all();
    return J({ posts: (results || []).map((x) => ({ ...postOut(x, origin), size: x.size })) });
  }
  // verification requests: list the waiting ones, accept (blue check) or refuse
  if (p === 'verify' && M === 'GET') {
    const { results } = await env.DB.prepare("SELECT v.uid, v.note, v.created, u.handle, u.name, u.avatar, u.verified, u.role, u.created ucreated, (SELECT COUNT(*) FROM posts WHERE uid = u.id) posts, (SELECT COUNT(*) FROM follows WHERE b = u.id) followers FROM verify_req v JOIN users u ON u.id = v.uid WHERE v.status = 'wait' ORDER BY v.created ASC LIMIT 100").all();
    return J({ list: (results || []).map((x) => ({ uid: x.uid, note: x.note, created: x.created, posts: x.posts, followers: x.followers, user: { id: x.uid, handle: x.handle, name: x.name, avatar: media(url.origin, x.avatar), verified: !!x.verified, role: x.role || '', created: x.ucreated } })) });
  }
  if ((m = /^verify\/([A-Za-z0-9]+)$/.exec(p)) && M === 'POST') {
    const b = await req.json().catch(() => ({})), ok = !!b.ok;
    const r = await env.DB.prepare("SELECT uid FROM verify_req WHERE uid = ? AND status = 'wait'").bind(m[1]).first(); if (!r) return J({ error: 'not found' }, 404);
    await env.DB.prepare('UPDATE verify_req SET status = ?, done = ? WHERE uid = ?').bind(ok ? 'yes' : 'no', now(), m[1]).run();
    if (ok) await env.DB.prepare('UPDATE users SET verified = 1 WHERE id = ?').bind(m[1]).run();
    await env.DB.prepare('INSERT INTO notes (id, uid, actor, kind, post, body, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(rnd(12), m[1], m[1], ok ? 'verify_ok' : 'verify_no', '', '', now()).run();
    return J({ ok: true });
  }
  if ((m = /^posts\/([A-Za-z0-9]+)$/.exec(p))) {
    if (M === 'DELETE') { const post = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(m[1]).first(); if (post) await deletePost(env, post); return J({ ok: true }); }
    if (M === 'PATCH') { const b = await req.json().catch(() => ({})); if (b.title !== undefined) { await env.DB.prepare('UPDATE posts SET title = ? WHERE id = ?').bind(clean(b.title, 120), m[1]).run(); const pc = await env.DB.prepare('SELECT created FROM posts WHERE id = ?').bind(m[1]).first(); await setTags(env, m[1], clean(b.title, 120), pc && pc.created); } if (b.game !== undefined) await env.DB.prepare('UPDATE posts SET game = ? WHERE id = ?').bind(clean(b.game, 60), m[1]).run(); return J({ ok: true }); }
  }

  // ---------------- tickets (owner and Qumrh Team) ----------------
  if (p === 'tickets' && M === 'GET') {
    const st = ['open', 'answered', 'closed'].includes(url.searchParams.get('status')) ? url.searchParams.get('status') : 'open';
    const { results } = await env.DB.prepare(`SELECT t.*, u.handle, u.name, u.avatar, u.verified, u.role, (SELECT body FROM ticket_msgs m WHERE m.tid = t.id AND m.uid != '' ORDER BY m.created DESC LIMIT 1) last, (SELECT COUNT(*) FROM ticket_msgs m WHERE m.tid = t.id) n FROM tickets t LEFT JOIN users u ON u.id = t.uid WHERE t.status = ? ORDER BY t.updated DESC LIMIT 200`).bind(st).all();
    const cnt = await env.DB.prepare("SELECT SUM(status = 'open') open, SUM(status = 'answered') answered, SUM(status = 'closed') closed FROM tickets").first();
    return J({ counts: { open: cnt.open || 0, answered: cnt.answered || 0, closed: cnt.closed || 0 }, tickets: (results || []).map((t) => ({ id: t.id, kind: t.kind, subject: t.subject, status: t.status, created: t.created, updated: t.updated, last: t.last === '' ? '📷' : t.last || '', messages: t.n, logs: !!t.logs,
      email: t.email || '', user: t.handle ? { handle: t.handle, name: t.name || '', avatar: media(origin, t.avatar), verified: !!t.verified, role: t.role || '' } : { handle: '', name: t.ename || t.email || '', avatar: '', verified: false, role: '' } })) });
  }
  if ((m = /^tickets\/([A-Za-z0-9]+)(\/logs|\/reply|\/image)?$/.exec(p))) {
    const t = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(m[1]).first(); if (!t) return J({ error: 'not found' }, 404);
    if (!m[2] && M === 'GET') { const o = await ticketOut(env, t, origin, true); if (!can('view_emails') && o.ticket.user) o.ticket.user.email = ''; return J(o); }
    if (m[2] === '/logs' && M === 'GET') {
      if (!t.logs || !env.CLIPS) return J({ error: 'no logs' }, 404);
      const o = await env.CLIPS.get(t.logs); if (!o) return J({ error: 'no logs' }, 404);
      return new Response(o.body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': `attachment; filename="qumrh-logs-${t.id}.txt"` } });
    }
    if (m[2] === '/image' && M === 'PUT') {
      const r = await tkPicSave(env, req, t, me, true);
      if (r.status === 200 && t.uid) await notify(env, t.uid, me, 'ticket', t.id, '📷');
      return r;
    }
    if (m[2] === '/reply' && M === 'POST') {
      const b = await req.json().catch(() => ({})); const body = String(b.body || '').replace(/\r/g, '').trim().slice(0, 4000);
      if (!body && !b.status) return J({ error: 'empty' }, 400);
      const status = ['open', 'answered', 'closed'].includes(b.status) ? b.status : 'answered';
      const ops = [env.DB.prepare('UPDATE tickets SET status = ?, updated = ? WHERE id = ?').bind(body ? (b.status === 'closed' ? 'closed' : 'answered') : status, now(), t.id)];
      if (body) ops.push(env.DB.prepare('INSERT INTO ticket_msgs (id, tid, uid, staff, body, created) VALUES (?, ?, ?, 1, ?, ?)').bind(rnd(12), t.id, me, body, now()));
      await env.DB.batch(ops);
      if (body && t.uid) await notify(env, t.uid, me, 'ticket', t.id, body.slice(0, 140));
      if (t.uid) nudge(t.uid, { t: 'tk', id: t.id });
      // the sender hears about it by e-mail: a reply (with the answer), a closed ticket, a reopened one
      let mailed = false;
      if (t.email) {
        const nowSt = body ? (b.status === 'closed' ? 'closed' : 'answered') : status;
        const kind = body ? (nowSt === 'closed' ? 'closed' : 'reply') : nowSt === 'closed' && t.status !== 'closed' ? 'closed' : nowSt === 'open' && t.status === 'closed' ? 'reopened' : '';
        if (kind) mailed = await mailOut(env, t, kind, body).catch((e) => { console.log('mail out', e && e.message); return false; });
      }
      return J({ ok: true, mailed });
    }
  }
  return J({ error: 'not found' }, 404);
}

// ---- GIF search for profile pictures and covers (like the picker in chat apps) ----
// Uses KLIPY (KLIPY_KEY) or GIPHY (GIPHY_KEY), whichever secret is set; results are cached for a few minutes.
const pickUrl = (o) => (o && typeof o === 'object' && typeof o.url === 'string' && /^https:\/\//.test(o.url) ? o : null);
function klipyItem(it) {
  const f = it && (it.file || it.files); if (!f) return null;
  const sz = (k) => f[k] || {};
  const prev = pickUrl(sz('sm').webp) || pickUrl(sz('sm').gif) || pickUrl(sz('md').webp) || pickUrl(sz('md').gif) || pickUrl(sz('xs').gif) || pickUrl(f.webp) || pickUrl(f.gif);
  const full = pickUrl(sz('hd').gif) || pickUrl(sz('md').gif) || pickUrl(sz('sm').gif) || pickUrl(f.gif);
  if (!prev || !full) return null;
  return { id: String(it.slug || it.id || full.url), title: String(it.title || '').slice(0, 80), preview: prev.url, url: full.url, w: Number(prev.width) || 200, h: Number(prev.height) || 150 };
}
function giphyItem(it) {
  const im = it && it.images; if (!im) return null;
  const prev = pickUrl(im.fixed_width_downsampled) || pickUrl(im.fixed_width), full = pickUrl(im.downsized_medium) || pickUrl(im.original);
  if (!prev || !full) return null;
  return { id: String(it.id), title: String(it.title || '').slice(0, 80), preview: prev.url, url: full.url, w: Number(prev.width) || 200, h: Number(prev.height) || 150 };
}
async function gifSearch(env, url, uid) {
  const q = (url.searchParams.get('q') || '').trim().slice(0, 60), page = Math.max(1, Math.min(20, Number(url.searchParams.get('page')) || 1)), per = 30;
  const loc = /^[a-z]{2}$/.test(url.searchParams.get('loc') || '') ? url.searchParams.get('loc') : 'us';
  let api;
  if (env.KLIPY_KEY) {
    api = `https://api.klipy.com/api/v1/${encodeURIComponent(env.KLIPY_KEY)}/gifs/${q ? 'search' : 'trending'}?page=${page}&per_page=${per}&customer_id=${encodeURIComponent(uid)}&locale=${loc}&content_filter=medium&format_filter=gif,webp` + (q ? '&q=' + encodeURIComponent(q) : '');
  } else if (env.GIPHY_KEY) {
    api = `https://api.giphy.com/v1/gifs/${q ? 'search' : 'trending'}?api_key=${encodeURIComponent(env.GIPHY_KEY)}&limit=${per}&offset=${(page - 1) * per}&rating=pg-13&bundle=messaging_non_clips` + (q ? '&q=' + encodeURIComponent(q) : '');
  } else return J({ error: 'gifs off', items: [] }, 503);
  const cache = caches.default, ck = new Request(`https://gif-cache.qumrh/${env.KLIPY_KEY ? 'k' : 'g'}/${loc}/${page}/${encodeURIComponent(q.toLowerCase())}`);
  const hit = await cache.match(ck).catch(() => null);
  if (hit) return J(await hit.json());
  let j;
  try { const r = await fetch(api, { headers: { accept: 'application/json' } }); if (!r.ok) return J({ error: 'gif search failed', items: [] }, 502); j = await r.json(); } catch { return J({ error: 'gif search failed', items: [] }, 502); }
  let items, more;
  if (env.KLIPY_KEY) { const d = (j && j.data) || {}; items = (Array.isArray(d.data) ? d.data : []).filter((x) => !x.type || x.type === 'gif').map(klipyItem).filter(Boolean); more = !!d.has_next; }
  else { items = (Array.isArray(j.data) ? j.data : []).map(giphyItem).filter(Boolean); const pg = j.pagination || {}; more = (pg.offset || 0) + (pg.count || 0) < (pg.total_count || 0); }
  const out = { items, more, page };
  await cache.put(ck, new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json', 'cache-control': 'max-age=600' } })).catch(() => {});
  return J(out);
}
