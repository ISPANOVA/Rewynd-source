// Qumrh Pro bought in the phone app (Google Play). The app only hands over the purchase's token; what was bought, by whom and until when
// is asked from Google here, so a changed app gets nothing. One subscription = one account, asked about again by itself.
import { access, keyMail } from './phone.js';
const now = () => Date.now();
const SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
const pkg = (env) => env.PLAY_PACKAGE || 'com.qumrh.app';
export const playOn = (env) => !!keyMail(env);

export async function playSchema(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS pro_play (token TEXT PRIMARY KEY, uid TEXT, base INTEGER DEFAULT 0, checked INTEGER DEFAULT 0, created INTEGER, plan TEXT DEFAULT '', until INTEGER DEFAULT 0)").run().catch(() => {});
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS pro_play_uid ON pro_play (uid)').run().catch(() => {});
}

/** Google's answer about one purchase: { live, over, until, plan, acct, auto, ack, old } — null when Google gave no answer, false when it knows no such purchase. */
async function ask(env, token) {
  const t = await access(env, SCOPE).catch(() => ''); if (!t) return null;
  const r = await fetch(`${env.PLAY_URL || 'https://androidpublisher.googleapis.com'}/androidpublisher/v3/applications/${pkg(env)}/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`, { headers: { authorization: 'Bearer ' + t } }).catch(() => null);
  if (!r) return null;
  if ([400, 404, 410].includes(r.status)) return false;
  if (!r.ok) return null;
  const j = await r.json().catch(() => null); if (!j) return null;
  const items = (j.lineItems || []).filter((x) => x.productId === (env.PLAY_PRO || 'qumrh_pro')); if (!items.length) return false;
  const best = items.sort((a, b) => Date.parse(b.expiryTime || 0) - Date.parse(a.expiryTime || 0))[0];
  const until = Date.parse(best.expiryTime || 0) || 0, st = String(j.subscriptionState || '').replace('SUBSCRIPTION_STATE_', '');
  // CANCELED = auto-renew is off, but what was paid for runs to its end
  const live = ['ACTIVE', 'IN_GRACE_PERIOD', 'CANCELED'].includes(st) && until > now();
  return { live, over: !live && st !== 'PENDING', until, plan: (best.offerDetails && best.offerDetails.basePlanId) === 'yearly' ? 'year' : 'month', renew: st !== 'CANCELED', acct: String((j.externalAccountIdentifiers && j.externalAccountIdentifiers.obfuscatedExternalAccountId) || ''), ack: j.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED', old: String(j.linkedPurchaseToken || ''), sku: best.productId };
}
/** A purchase nobody confirms within three days is given back by Google: said here, so it does not depend on the phone. */
async function ack(env, token, sku) {
  const t = await access(env, SCOPE).catch(() => ''); if (!t) return;
  await fetch(`${env.PLAY_URL || 'https://androidpublisher.googleapis.com'}/androidpublisher/v3/applications/${pkg(env)}/purchases/subscriptions/${sku}/tokens/${encodeURIComponent(token)}:acknowledge`, { method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: '{}' }).catch(() => {});
}
// two days of grace while Google renews (none once auto-renew is off)
const till = (x) => x.until + (x.renew ? 2 * 864e5 : 0);
const alive = async (env, uid) => !!(uid && await env.DB.prepare('SELECT 1 x FROM users WHERE id = ?').bind(uid).first());

/** The phone app says: this account bought (or already has) this subscription. [d]: { isPro, grant, end } of the Pro part. */
export async function playVerify(env, uid, token, d) {
  token = String(token || '').slice(0, 1200); if (!/^[\w.\-]{10,}$/.test(token)) return { error: 'bad token', status: 400 };
  const u = await env.DB.prepare('SELECT pro_until, pro_src, pro_off FROM users WHERE id = ?').bind(uid).first(); if (!u) return { error: 'sign in', status: 401 };
  const x = await ask(env, token);
  if (x === null) return { error: 'google unavailable', status: 502 };
  if (!x) return { error: 'no such purchase', status: 404 };
  let row = await env.DB.prepare('SELECT * FROM pro_play WHERE token = ?').bind(token).first();
  // bought while signed in to another account (that still exists), or already used by one
  if (x.acct && x.acct !== uid && await alive(env, x.acct)) return { error: 'other account', status: 409 };
  if (row && row.uid !== uid && await alive(env, row.uid)) return { error: 'other account', status: 409 };
  if (!x.live) {
    if (x.over && row && row.uid === uid) await finish(env, row, d);
    return { pro: false, pending: !x.over };
  }
  if (!x.ack) await ack(env, token, x.sku);
  if (u.pro_off) return { pro: false, off: true };
  if (row && row.uid !== uid) row = null;
  // a gift, a code or a computer subscription that was running before this one keeps its own end
  let base = row ? Number(row.base || 0) : d.isPro(u.pro_until) && u.pro_src !== 'play' ? Number(u.pro_until) : 0;
  if (!row && x.old) { const o = await env.DB.prepare('SELECT base FROM pro_play WHERE token = ? AND uid = ?').bind(x.old, uid).first(); if (o) { base = Math.max(base, Number(o.base || 0)); await env.DB.prepare('DELETE FROM pro_play WHERE token = ?').bind(x.old).run(); } }
  const until = Math.max(till(x), base), t = now();
  await env.DB.prepare('INSERT OR REPLACE INTO pro_play (token, uid, base, checked, created, plan, until) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(token, uid, base, t, row ? row.created : t, x.plan, x.until).run();
  // the app asks at every start: nothing is written again when nothing changed
  if (u.pro_src !== 'play' || Number(u.pro_until || 0) !== until) await d.grant(uid, until, 'play', x.plan);
  return { pro: true, until, plan: x.plan, autoRenew: x.renew };
}
async function finish(env, row, d) {
  await env.DB.prepare('DELETE FROM pro_play WHERE token = ?').bind(row.token).run();
  const more = await env.DB.prepare('SELECT 1 x FROM pro_play WHERE uid = ?').bind(row.uid).first();
  if (!more) await d.end(row.uid, row.base);
}
/** Ask Google again: about one account's (when its app says hello) or the oldest few (every 6 hours) — renewals, cancellations, money given back. */
export async function playRecheck(env, uid, d) {
  if (!playOn(env)) return 0;
  const old = now() - 20 * 3600e3, soon = now() + 3600e3; // one that is about to run out is asked about sooner
  const q = uid ? env.DB.prepare('SELECT * FROM pro_play WHERE uid = ? AND (checked < ? OR (until < ? AND checked < ?)) LIMIT 3').bind(uid, old, soon, now() - 600e3)
    : env.DB.prepare('SELECT * FROM pro_play WHERE checked < ? ORDER BY checked LIMIT 12').bind(old);
  let ended = 0;
  for (const row of (await q.all().catch(() => ({ results: [] }))).results || []) {
    const mine = await env.DB.prepare('UPDATE pro_play SET checked = ? WHERE token = ? AND checked = ?').bind(now(), row.token, row.checked).run();
    if (!mine.meta || !mine.meta.changes) continue;
    const x = await ask(env, row.token); if (x === null) continue; // no answer: the date it has still counts
    if (!x || x.over) { await finish(env, row, d); ended++; continue; }
    if (!x.live) continue;
    await env.DB.prepare('UPDATE pro_play SET until = ?, plan = ? WHERE token = ?').bind(x.until, x.plan, row.token).run();
    const until = Math.max(till(x), Number(row.base || 0));
    const r = await env.DB.prepare("UPDATE users SET pro_until = ?, pro_src = 'play', pro_plan = ?, pro_rev = COALESCE(pro_rev, 0) + 1 WHERE id = ? AND COALESCE(pro_off, 0) = 0 AND (pro_until < ? OR (pro_src = 'play' AND pro_until != ?))").bind(until, x.plan, row.uid, until, until).run();
    if (r.meta && r.meta.changes) await d.sync(row.uid);
  }
  return ended;
}
/** For the health answer: does Google take our key for this app? (yes / no only) */
let OK = { at: 0, ok: false, why: '' };
export async function playHealth(env) {
  if (!playOn(env)) return { on: false, ok: false };
  if (now() - OK.at > 120e3) {
    const t = await access(env, SCOPE).catch(() => '');
    const r = t && await fetch(`${env.PLAY_URL || 'https://androidpublisher.googleapis.com'}/androidpublisher/v3/applications/${pkg(env)}/subscriptions/${env.PLAY_PRO || 'qumrh_pro'}`, { headers: { authorization: 'Bearer ' + t } }).catch(() => null);
    OK = { at: now(), ok: !!(r && r.ok), why: r ? String(r.status) : 'key' };
  }
  return { on: true, ok: OK.ok, ...(OK.ok ? {} : { why: OK.why }) };
}
