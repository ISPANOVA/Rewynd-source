// Qumrh Pro bought on the iPhone (App Store). The app hands over the signed note the App Store gave it, and Apple itself tells us about renewals,
// cancellations and money given back (App Store Server Notifications, signed the same way). Nothing is believed unless Apple signed it: the
// signature's certificates have to lead to Apple's own root, whose fingerprint is written here. So no key of ours is needed.
const now = () => Date.now();
const APP = 'com.qumrh.app';
const ROOT = '63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179'; // Apple Root CA - G3
const PLANS = { qumrh_pro_monthly: 'month', qumrh_pro_yearly: 'year' };

export async function appleSchema(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS pro_apple (otid TEXT PRIMARY KEY, uid TEXT, tid TEXT DEFAULT '', base INTEGER DEFAULT 0, until INTEGER DEFAULT 0, renew INTEGER DEFAULT 1, plan TEXT DEFAULT '', sandbox INTEGER DEFAULT 0, dead TEXT DEFAULT '', said INTEGER DEFAULT 0, created INTEGER)").run().catch(() => {});
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS pro_apple_uid ON pro_apple (uid)').run().catch(() => {});
}

// ---------------- is it really from Apple? ----------------
const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const b64u = (s) => bytes(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='));
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
/** One DER element: { tag, body, all } and where the next one starts. */
function el(b, at = 0) {
  const tag = b[at]; let n = b[at + 1], p = at + 2;
  if (n & 128) { const k = n & 127; if (!k || k > 4) throw new Error('der'); n = 0; for (let i = 0; i < k; i++) n = n * 256 + b[p++]; }
  if (tag === undefined || p + n > b.length) throw new Error('der');
  return { tag, body: b.subarray(p, p + n), all: b.subarray(at, p + n), end: p + n };
}
function kids(b) { const o = []; for (let p = 0; p < b.length;) { const e = el(b, p); o.push(e); p = e.end; } return o; }
const oid = (e) => hex(e.body);
function when(e) { // UTCTime or GeneralizedTime
  const s = String.fromCharCode(...e.body), y = e.tag === 0x17 ? (Number(s.slice(0, 2)) < 50 ? '20' : '19') + s.slice(0, 2) : s.slice(0, 4), r = s.slice(e.tag === 0x17 ? 2 : 4);
  return Date.UTC(+y, +r.slice(0, 2) - 1, +r.slice(2, 4), +r.slice(4, 6), +r.slice(6, 8), +r.slice(8, 10));
}
const CURVE = { '2a8648ce3d030107': ['P-256', 32], '2b81040022': ['P-384', 48] };
const HASH = { '2a8648ce3d040302': 'SHA-256', '2a8648ce3d040303': 'SHA-384' };
function cert(der) {
  const [tbs, alg, sig] = kids(el(der).body), t = kids(tbs.body), i = t[0].tag === 0xa0 ? 1 : 0;
  const [nb, na] = kids(t[i + 3].body), spki = t[i + 5], c = CURVE[oid(kids(kids(spki.body)[0].body)[1])];
  const ext = t.find((x) => x.tag === 0xa3), marks = [];
  let ca = false;
  if (ext) for (const x of kids(el(ext.body).body)) { const k = kids(x.body); marks.push(oid(k[0])); if (oid(k[0]) === '551d13') { const bc = el(k[k.length - 1].body); ca = bc.body.length > 0 && bc.body[0] === 1 && bc.body[2] !== 0; } }
  return { tbs: tbs.all, hash: HASH[oid(kids(alg.body)[0])], sig: sig.body.subarray(1), from: when(nb), to: when(na), issuer: hex(t[i + 2].all), subject: hex(t[i + 4].all), spki: spki.all, curve: c, marks, ca };
}
/** The signature inside a certificate is two DER numbers; the browser's crypto wants them side by side. */
function flat(sig, n) {
  const o = new Uint8Array(n * 2);
  kids(el(sig).body).forEach((e, i) => { let b = e.body; while (b.length > n && b[0] === 0) b = b.subarray(1); if (b.length > n || i > 1) throw new Error('sig'); o.set(b, n * (i + 1) - b.length); });
  return o;
}
const keyOf = (c) => crypto.subtle.importKey('spki', c.spki, { name: 'ECDSA', namedCurve: c.curve[0] }, false, ['verify']);
const signedBy = async (c, by) => c.issuer === by.subject && by.ca && !!c.hash && crypto.subtle.verify({ name: 'ECDSA', hash: c.hash }, await keyOf(by), flat(c.sig, by.curve[1]), c.tbs);
/** What is written in a note signed by the App Store, or null. */
export async function appleRead(env, jws) {
  try {
    const p = String(jws || '').split('.'); if (p.length !== 3 || jws.length > 60000) return null;
    const head = JSON.parse(new TextDecoder().decode(b64u(p[0]))); if (head.alg !== 'ES256' || !Array.isArray(head.x5c) || head.x5c.length !== 3) return null;
    const ders = head.x5c.map(bytes), [leaf, mid, root] = ders.map(cert);
    if (hex(await crypto.subtle.digest('SHA-256', ders[2])) !== (env.APPLE_ROOT || ROOT)) return null;
    const body = JSON.parse(new TextDecoder().decode(b64u(p[1]))), at = Number(body.signedDate) || now();
    if (at > now() + 864e5 || [leaf, mid, root].some((c) => at < c.from || at > c.to)) return null;
    // the two marks Apple puts only on the App Store's own certificates
    if (!leaf.marks.includes('2a864886f76364060b01') || !mid.marks.includes('2a864886f763640602' + '01')) return null;
    if (!await signedBy(leaf, mid) || !await signedBy(mid, root)) return null;
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await keyOf(leaf), b64u(p[2]), new TextEncoder().encode(p[0] + '.' + p[1]));
    return ok ? body : null;
  } catch { return null; }
}

// ---------------- whose it is ----------------
/** The App Store only carries a UUID along with a purchase: the account's id is written inside one (its length, then its letters). */
export function idUuid(uid) {
  const b = new TextEncoder().encode(uid); if (!b.length || b.length > 15) return '';
  const a = new Uint8Array(16); a[0] = b.length; a.set(b, 1); const h = hex(a);
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-');
}
export function uuidId(u) {
  const h = String(u || '').replace(/-/g, '').toLowerCase(); if (!/^[0-9a-f]{32}$/.test(h)) return '';
  const a = Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16)), n = a[0]; if (!n || n > 15 || a.subarray(n + 1).some(Boolean)) return '';
  const s = new TextDecoder().decode(a.subarray(1, n + 1)); return /^[\w-]+$/.test(s) ? s : '';
}
const alive = async (env, uid) => !!(uid && await env.DB.prepare('SELECT 1 x FROM users WHERE id = ?').bind(uid).first());
// two days of grace while Apple renews: none once auto-renew is off, none for trial purchases (TestFlight)
const till = (r) => Number(r.until || 0) + (r.renew && !r.sandbox ? 2 * 864e5 : 0);

/** A signed purchase, for one account. [d]: { isPro, grant, end } of the Pro part. */
async function take(env, x, uid, d, renew) {
  const plan = PLANS[x.productId];
  if (x.bundleId !== APP || !plan || !x.originalTransactionId) return { error: 'no such purchase', status: 404 };
  const otid = String(x.originalTransactionId), tid = String(x.transactionId || ''), said = Number(x.signedDate) || 0;
  let row = await env.DB.prepare('SELECT * FROM pro_apple WHERE otid = ?').bind(otid).first();
  const named = uuidId(x.appAccountToken);
  if (named && named !== uid && await alive(env, named)) return { error: 'other account', status: 409 };
  if (row && row.uid !== uid && await alive(env, row.uid)) return { error: 'other account', status: 409 };
  const u = await env.DB.prepare('SELECT pro_until, pro_src, pro_off FROM users WHERE id = ?').bind(uid).first(); if (!u) return { error: 'sign in', status: 401 };
  // money given back: this payment is over for good, also when an older note about it is shown again
  if (x.revocationDate) { await dead(env, row, otid, uid, tid, said, d); return { pro: false }; }
  if (row && row.dead && row.dead === tid) return { pro: false };
  const until = Number(x.expiresDate) || 0;
  if (until <= now()) { if (row && row.uid === uid && until >= Number(row.until || 0) && till({ ...row, until }) <= now()) await over(env, row, d); return { pro: false }; }
  if (u.pro_off) return { pro: false, off: true };
  const mine = row && row.uid === uid ? row : null;
  // a gift, a code or a computer subscription that was running before this one keeps its own end
  const base = mine ? Number(mine.base || 0) : d.isPro(u.pro_until) && u.pro_src !== 'apple' ? Number(u.pro_until) : 0;
  const next = { until: Math.max(until, mine ? Number(mine.until || 0) : 0), renew: renew === undefined ? (mine ? Number(mine.renew) : 1) : renew ? 1 : 0, sandbox: x.environment === 'Production' ? 0 : 1 };
  await env.DB.prepare('INSERT OR REPLACE INTO pro_apple (otid, uid, tid, base, until, renew, plan, sandbox, dead, said, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(otid, uid, tid, base, next.until, next.renew, plan, next.sandbox, mine ? mine.dead || '' : '', Math.max(said, mine ? Number(mine.said || 0) : 0), mine ? mine.created : now()).run();
  const end = Math.max(till(next), base);
  if (u.pro_src !== 'apple' || Number(u.pro_until || 0) !== end) await d.grant(uid, end, 'apple', plan);
  return { pro: true, until: end, plan, autoRenew: !!next.renew };
}
async function over(env, row, d) {
  await env.DB.prepare('UPDATE pro_apple SET until = 0 WHERE otid = ?').bind(row.otid).run();
  const more = await env.DB.prepare('SELECT 1 x FROM pro_apple WHERE uid = ? AND until > ?').bind(row.uid, now()).first();
  if (!more) await d.end(row.uid, row.base);
}
async function dead(env, row, otid, uid, tid, said, d) {
  if (!row) { await env.DB.prepare('INSERT OR IGNORE INTO pro_apple (otid, uid, tid, dead, said, created) VALUES (?, ?, ?, ?, ?, ?)').bind(otid, uid, tid, tid, said, now()).run(); return; }
  await env.DB.prepare('UPDATE pro_apple SET dead = ? WHERE otid = ?').bind(tid, otid).run();
  if (!row.tid || row.tid === tid) await over(env, row, d); // a later payment of the same subscription goes on
}

/** The app says: this account bought (or already has) this. */
export async function appleVerify(env, uid, note, d) {
  const x = await appleRead(env, note); if (!x) return { error: 'bad token', status: 400 };
  return take(env, x, uid, d);
}
/** Apple says something happened (also while the phone is off). Answers what was done, for the log; anything unsigned is refused. */
export async function appleNotice(env, body, d) {
  const n = await appleRead(env, body && body.signedPayload); if (!n || !n.data) return { ok: !!n, status: n ? 200 : 400 };
  if (n.data.bundleId !== APP) return { ok: false, status: 400 };
  const x = await appleRead(env, n.data.signedTransactionInfo), r = await appleRead(env, n.data.signedRenewalInfo);
  if (!x || !x.originalTransactionId) return { ok: true, status: 200 };
  const row = await env.DB.prepare('SELECT * FROM pro_apple WHERE otid = ?').bind(String(x.originalTransactionId)).first();
  const uid = (row && row.uid) || uuidId(x.appAccountToken); if (!uid || !await alive(env, uid)) return { ok: true, status: 200 };
  const type = String(n.notificationType || '');
  if (['REFUND', 'REVOKE'].includes(type)) { await dead(env, row, String(x.originalTransactionId), uid, String(x.transactionId || ''), Number(n.signedDate) || 0, d); return { ok: true, status: 200, did: type }; }
  if (type === 'REFUND_REVERSED') { if (row) await env.DB.prepare("UPDATE pro_apple SET dead = '' WHERE otid = ?").bind(row.otid).run(); await take(env, { ...x, revocationDate: undefined }, uid, d); return { ok: true, status: 200, did: type }; }
  if (row && Number(row.said || 0) > (Number(n.signedDate) || 0)) return { ok: true, status: 200, did: 'old' }; // they can arrive in another order
  if (['EXPIRED', 'GRACE_PERIOD_EXPIRED'].includes(type)) { if (row && (Number(x.expiresDate) || 0) >= Number(row.until || 0)) await over(env, row, d); return { ok: true, status: 200, did: type }; }
  const q = await take(env, { ...x, signedDate: n.signedDate }, uid, d, r ? r.autoRenewStatus === 1 : undefined);
  return { ok: true, status: 200, did: type, ...(q.error ? { why: q.error } : {}) };
}
/** Every 6 hours: one that ran out and nobody told us about goes back to what the account had before. */
export async function appleSweep(env, d) {
  const rows = (await env.DB.prepare('SELECT * FROM pro_apple WHERE until > 0 AND until < ? LIMIT 20').bind(now()).all().catch(() => ({ results: [] }))).results || []; let n = 0;
  for (const r of rows) if (till(r) < now()) { await over(env, r, d); n++; }
  return n;
}
