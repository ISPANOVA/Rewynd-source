// The phone app's own part of the server: notices that arrive at once (Firebase Cloud Messaging), a lost password,
// "Continue with Apple", which version of the app still works, and the files that let qumrh.com links open inside the app.
const J = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' } });
const now = () => Date.now();
const enc = new TextEncoder();
const b64u = (x) => btoa(typeof x === 'string' ? unescape(encodeURIComponent(x)) : String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const pem = (s) => Uint8Array.from(atob(String(s).replace(/-----[^-]+-----|\s|\\n/g, '')), (c) => c.charCodeAt(0));
const cut = (s, n) => { const a = [...String(s ?? '')]; return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); };

export async function phoneSchema(env) {
  for (const q of [
    "CREATE TABLE IF NOT EXISTS push (token TEXT PRIMARY KEY, uid TEXT, sess TEXT, plat TEXT, lang TEXT DEFAULT 'ar', off TEXT DEFAULT '', at INTEGER)",
    'CREATE INDEX IF NOT EXISTS push_uid ON push (uid)',
    // how to get back in without the password: the player's own recovery code, or a one-time code from Qumrh's owner
    "CREATE TABLE IF NOT EXISTS recovery (uid TEXT, kind TEXT, hash TEXT, exp INTEGER DEFAULT 0, created INTEGER, PRIMARY KEY (uid, kind))",
    "CREATE TABLE IF NOT EXISTS covers (id TEXT PRIMARY KEY, uid TEXT, at INTEGER)",
    "CREATE TABLE IF NOT EXISTS up_parts (id TEXT, n INTEGER, etag TEXT, PRIMARY KEY (id, n))",
    "CREATE TABLE IF NOT EXISTS once (uid TEXT, k TEXT, post TEXT DEFAULT '', err TEXT DEFAULT '', at INTEGER, PRIMARY KEY (uid, k))",
    "CREATE TABLE IF NOT EXISTS apple (uid TEXT PRIMARY KEY, rt TEXT)",
  ]) await env.DB.prepare(q).run().catch(() => {});
  for (const c of ["sessions ADD COLUMN via TEXT DEFAULT ''", "clips ADD COLUMN autopost TEXT DEFAULT ''"]) await env.DB.prepare('ALTER TABLE ' + c).run().catch(() => {});
  // every notice made before this counts as already told
  const fresh = await env.DB.prepare('ALTER TABLE notes ADD COLUMN pushed INTEGER DEFAULT 0').run().then(() => true, () => false);
  if (fresh) await env.DB.prepare('UPDATE notes SET pushed = 1').run().catch(() => {});
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS notes_push ON notes (created) WHERE pushed = 0').run().catch(() => {});
}

// ---------------- Firebase Cloud Messaging ----------------
let KEY = null; const TOKS = {};
function key(env) {
  if (!env.FCM_KEY) return null;
  if (KEY && KEY.raw === env.FCM_KEY) return KEY;
  try { const k = JSON.parse(env.FCM_KEY); if (!k.private_key || !k.client_email || !k.project_id) return null; return (KEY = { raw: env.FCM_KEY, ...k }); } catch { return null; }
}
export const pushOn = (env) => !!key(env);
export const keyMail = (env) => (key(env) || {}).client_email || '';
const FCM = 'https://www.googleapis.com/auth/firebase.messaging';
/** A Google pass for one of its services (notices, or Google Play's subscriptions), kept until it runs out. */
export async function access(env, scope = FCM) {
  const had = TOKS[scope]; if (had && had.exp > now() + 60e3) return had.v;
  const k = key(env), t = Math.floor(now() / 1000);
  const head = `${b64u('{"alg":"RS256","typ":"JWT"}')}.${b64u(JSON.stringify({ iss: k.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3600 }))}`;
  const pk = await crypto.subtle.importKey('pkcs8', pem(k.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pk, enc.encode(head));
  const r = await fetch(env.FCM_TOKEN_URL || 'https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${b64u(sig)}` }) });
  const j = await r.json().catch(() => ({})); if (!j.access_token) throw new Error('fcm key refused');
  TOKS[scope] = { v: j.access_token, exp: now() + (Number(j.expires_in) || 3600) * 1000 }; return j.access_token;
}
/** One notice to every phone of an account. [group]: dm, act (likes, comments…), fol, pc, team — each can be switched off on the phone. */
export async function push(env, uid, group, m) {
  if (!pushOn(env) || !uid) return 0;
  // only phones still signed in: signing out anywhere silences that phone
  const { results } = await env.DB.prepare('SELECT p.token, p.plat, p.lang, p.off FROM push p JOIN sessions s ON s.token = p.sess AND s.uid = p.uid WHERE p.uid = ? ORDER BY p.at DESC LIMIT 6').bind(uid).all();
  const to = (results || []).filter((x) => !String(x.off || '').split(',').includes(group)); if (!to.length) return 0;
  const t = await access(env), id = key(env).project_id; let sent = 0;
  await Promise.all(to.map(async (d) => {
    const w = m[d.lang === 'en' ? 'en' : 'ar'];
    const tag = cut(m.tag || group, 60), data = Object.fromEntries(Object.entries({ group, ...(m.data || {}) }).map(([k, v]) => [k, String(v)]));
    const r = await fetch(`${env.FCM_URL || 'https://fcm.googleapis.com'}/v1/projects/${id}/messages:send`, { method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify({ message: {
      token: d.token, notification: { title: cut(w[0], 80), body: cut(w[1], 180) }, data,
      android: { priority: 'HIGH', collapse_key: tag, notification: { channel_id: group, tag, icon: 'ic_note', color: '#FFC93C' } },
      apns: { headers: { 'apns-collapse-id': tag }, payload: { aps: { sound: 'default', 'thread-id': group, ...(m.badge ? { badge: m.badge } : {}) } } },
    } }) }).catch(() => null);
    if (r && r.ok) { sent++; return; }
    if (r && (r.status === 404 || (r.status === 400 && /registration token/i.test(await r.text().catch(() => ''))))) await env.DB.prepare('DELETE FROM push WHERE token = ?').bind(d.token).run(); // the app was removed from that phone
    if (r && r.status === 401) delete TOKS[FCM];
  }));
  return sent;
}

/** Something about the account changed (Pro, a ban, its role): the app looks at once instead of at its next check. No notice is shown.
 *  The phones are read now and told when the answer is called: a ban ends the sign-ins in between. */
export async function quietFor(env, uid) {
  if (!pushOn(env) || !uid) return async () => 0;
  const { results } = await env.DB.prepare('SELECT p.token FROM push p JOIN sessions s ON s.token = p.sess AND s.uid = p.uid WHERE p.uid = ? ORDER BY p.at DESC LIMIT 6').bind(uid).all();
  return async () => {
    if (!(results || []).length) return 0; const t = await access(env), id = key(env).project_id;
    await Promise.all(results.map((d) => fetch(`${env.FCM_URL || 'https://fcm.googleapis.com'}/v1/projects/${id}/messages:send`, { method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' },
      body: JSON.stringify({ message: { token: d.token, data: { kind: 'me' }, android: { priority: 'HIGH', collapse_key: 'me' }, apns: { headers: { 'apns-push-type': 'background', 'apns-priority': '5' }, payload: { aps: { 'content-available': 1 } } } } }) }).catch(() => null)));
    return results.length;
  };
}

const RX = { fire: '🔥', lol: '😂', wow: '😮', skull: '💀' };
function words(n, title) {
  const k = Number(n.body) || 0, c = title ? `«${cut(title, 40)}»` : '', e = title ? `“${cut(title, 40)}”` : '';
  switch (n.kind) {
    case 'like': return ['act', `أعجبه مقطعك ${c}`, `liked your clip ${e}`];
    case 'react': return ['act', `تفاعل مع مقطعك ${RX[n.body] || ''} ${c}`, `reacted ${RX[n.body] || ''} to your clip ${e}`];
    case 'comment': return ['act', `علّق: ${n.body}`, `commented: ${n.body}`];
    case 'reply': return ['act', `ردّ على تعليقك: ${n.body}`, `replied: ${n.body}`];
    case 'mention': return ['act', `أشار إليك: ${n.body}`, `mentioned you: ${n.body}`];
    case 'repost': return ['act', `أعاد نشر مقطعك ${c}`, `reposted your clip ${e}`];
    case 'replyclip': return ['act', 'ردّ على مقطعك بمقطع', 'answered your clip with a clip'];
    case 'follow': return ['fol', 'بدأ متابعتك', 'started following you'];
    case 'freq': return ['fol', 'يريد متابعتك', 'wants to follow you'];
    case 'faccept': return ['fol', 'قبل طلب متابعتك', 'accepted your follow request'];
    case 'invite': return ['team', 'انضم بكود دعوتك', 'joined with your invite code'];
    case 'ticket': return ['team', 'ردّ فريق Qumrh على تذكرتك', 'The Qumrh team replied to your ticket', 1];
    case 'trophy': return ['team', `حصلت على تروفي جديد 🏆`, 'You earned a new trophy 🏆', 1];
    case 'ach': return ['team', 'حصلت على إنجاز جديد 🏅', 'You earned a new achievement 🏅', 1];
    case 'views': return ['act', `مقطعك ${c} وصل إلى ${k} مشاهدة 🎉`, `Your clip ${e} passed ${k} views 🎉`, 1];
    case 'verify_ok': return ['team', 'تم توثيق حسابك', 'Your account is now verified', 1];
    case 'verify_no': return ['team', 'لم يُقبل طلب التوثيق هذه المرة', 'Your verification request was not accepted this time', 1];
    case 'pro': return ['team', 'وصلتك هدية: Qumrh Pro 🎁', 'You got a gift: Qumrh Pro 🎁', 1];
    case 'posted': return ['act', `نُشر مقطعك ${c}`, `Your clip ${e} is up`, 1];
    case 'postfail': return ['act', 'لم يُنشر المقطع، وستجده في سحابتك', 'Your clip was not posted. You’ll find it in your cloud', 1];
  }
  return null;
}
/** Every new line in the notifications page goes to the player's phones too, once. Run after anything that may have made one. */
export async function pushNotes(env) {
  if (!pushOn(env)) return;
  const { results } = await env.DB.prepare('UPDATE notes SET pushed = 1 WHERE pushed = 0 AND id IN (SELECT id FROM notes WHERE pushed = 0 AND created <= ? ORDER BY created LIMIT 12) RETURNING id, uid, actor, kind, post, body, created').bind(now()).all();
  for (const n of results || []) {
    if (now() - Number(n.created) > 3600e3) continue; // too old to be news
    if (!(await env.DB.prepare('SELECT 1 x FROM push WHERE uid = ? LIMIT 1').bind(n.uid).first())) continue;
    const [u, p] = await Promise.all([n.actor && n.actor !== n.uid ? env.DB.prepare('SELECT name, handle FROM users WHERE id = ?').bind(n.actor).first() : null, n.post ? env.DB.prepare('SELECT title FROM posts WHERE id = ?').bind(n.post).first() : null]);
    const w = words(n, p && p.title); if (!w) continue;
    const name = w[3] || !u ? 'Qumrh' : u.name || '@' + u.handle;
    await push(env, n.uid, w[0], { ar: [name, w[1].trim()], en: [name, w[2].trim()], tag: ['like', 'react', 'views', 'repost'].includes(n.kind) ? `${n.kind}:${n.post}` : `n:${n.id}`, data: { kind: n.kind, post: n.post || '', user: u ? u.handle : '' } }).catch(() => {});
  }
}
export async function pushDm(env, to, from, body, react = '') {
  const u = await env.DB.prepare('SELECT name, handle FROM users WHERE id = ?').bind(from).first(); if (!u) return;
  const link = /^https?:\/\/\S+\/p\/\w+$/.test(body);
  if (react) return void await push(env, to, 'dm', { ar: [u.name || u.handle, `${react} تفاعل مع ${link ? 'المقطع الذي أرسلته' : `رسالتك: ${String(body).slice(0, 80)}`}`], en: [u.name || u.handle, `${react} reacted to ${link ? 'the clip you sent' : `“${String(body).slice(0, 80)}”`}`], tag: 'dm:' + from, data: { user: u.handle } });
  await push(env, to, 'dm', { ar: [u.name || u.handle, link ? '🎬 أرسل مقطعًا' : body], en: [u.name || u.handle, link ? '🎬 Sent a clip' : body], tag: 'dm:' + from, data: { user: u.handle } });
}

// ---------------- Sign in with Apple ----------------
export const appleOn = (env) => env.APPLE_ON === '1';
const APPLE_APP = 'com.qumrh.app';
let AK = { at: 0, keys: [] };
/** The note Apple gives the iPhone, checked with Apple's own public keys. */
export async function appleNote(env, token, nonce) {
  try {
    const [h, b, s] = String(token || '').split('.'), dec = (x) => JSON.parse(new TextDecoder().decode(unb64u(x)));
    const head = dec(h), c = dec(b);
    if (head.alg !== 'RS256' || c.iss !== 'https://appleid.apple.com' || c.aud !== APPLE_APP || !c.sub || c.exp * 1000 < now()) return null;
    if (!nonce || c.nonce !== [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(nonce)))].map((x) => x.toString(16).padStart(2, '0')).join('')) return null;
    let k = AK.keys.find((x) => x.kid === head.kid);
    if (!k || now() - AK.at > 6 * 3600e3) { const r = await fetch(env.APPLE_KEYS_URL || 'https://appleid.apple.com/auth/keys'); AK = { at: now(), keys: (await r.json()).keys || [] }; k = AK.keys.find((x) => x.kid === head.kid); }
    if (!k) return null;
    const pk = await crypto.subtle.importKey('jwk', { kty: k.kty, n: k.n, e: k.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pk, unb64u(s), enc.encode(`${h}.${b}`)))) return null;
    return { pid: String(c.sub), email: c.email && String(c.email_verified) === 'true' ? String(c.email) : '', name: '' };
  } catch { return null; }
}
/** Apple wants the link with it cut when the account is deleted: that needs a token kept from the sign-in (and a key from the developer account). */
async function appleSecret(env) {
  const t = Math.floor(now() / 1000), head = `${b64u(JSON.stringify({ alg: 'ES256', kid: env.APPLE_KEY_ID }))}.${b64u(JSON.stringify({ iss: env.APPLE_TEAM_ID, iat: t, exp: t + 600, aud: 'https://appleid.apple.com', sub: APPLE_APP }))}`;
  const pk = await crypto.subtle.importKey('pkcs8', pem(env.APPLE_KEY), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `${head}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pk, enc.encode(head)))}`;
}
const appleKeyed = (env) => !!(env.APPLE_KEY && env.APPLE_KEY_ID && env.APPLE_TEAM_ID);
export async function appleKeep(env, uid, code) {
  if (!appleKeyed(env) || !code) return;
  const r = await fetch('https://appleid.apple.com/auth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: APPLE_APP, client_secret: await appleSecret(env), code: String(code).slice(0, 2000), grant_type: 'authorization_code' }) });
  const j = await r.json().catch(() => ({})); if (j.refresh_token) await env.DB.prepare('INSERT OR REPLACE INTO apple (uid, rt) VALUES (?, ?)').bind(uid, j.refresh_token).run();
}
export async function phoneWipe(env, uid) {
  const a = await env.DB.prepare('SELECT rt FROM apple WHERE uid = ?').bind(uid).first().catch(() => null);
  if (a && a.rt && appleKeyed(env)) await fetch('https://appleid.apple.com/auth/revoke', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: APPLE_APP, client_secret: await appleSecret(env), token: a.rt, token_type_hint: 'refresh_token' }) }).catch(() => {});
  const { results: cv } = await env.DB.prepare('SELECT id FROM covers WHERE uid = ?').bind(uid).all().catch(() => ({ results: [] }));
  for (const c of cv || []) if (env.CLIPS) await env.CLIPS.delete(`tmpc/${c.id}.jpg`).catch(() => {});
  await env.DB.batch(['push', 'recovery', 'covers', 'once', 'apple'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE uid = ?`).bind(uid))).catch(() => {});
}
export async function phoneCleanup(env) {
  const { results } = await env.DB.prepare('SELECT id FROM covers WHERE at < ? LIMIT 200').bind(now() - 3 * 864e5).all().catch(() => ({ results: [] }));
  for (const c of results || []) { if (env.CLIPS) await env.CLIPS.delete(`tmpc/${c.id}.jpg`).catch(() => {}); await env.DB.prepare('DELETE FROM covers WHERE id = ?').bind(c.id).run(); }
  await env.DB.batch([env.DB.prepare('DELETE FROM once WHERE at < ?').bind(now() - 7 * 864e5), env.DB.prepare('DELETE FROM dms WHERE gone = 1 AND chg < ?').bind(now() - 7 * 864e5), env.DB.prepare('DELETE FROM push WHERE at < ?').bind(now() - 120 * 864e5), env.DB.prepare('DELETE FROM recovery WHERE exp > 0 AND exp < ?').bind(now())]).catch(() => {});
  await pushNotes(env).catch(() => {});
}

// ---------------- qumrh.com links open inside the app ----------------
// the keys that sign the Android app (their fingerprints are public): the trial one, and the ones for Google Play
export function wellKnown(env, p) {
  if (p === '/.well-known/assetlinks.json') return J([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'com.qumrh.app', sha256_cert_fingerprints: String(env.ANDROID_CERTS || '').split(',').map((x) => x.trim()).filter(Boolean) } }]);
  if (p === '/.well-known/apple-app-site-association' || p === '/apple-app-site-association') {
    const id = env.APPLE_TEAM_ID ? `${env.APPLE_TEAM_ID}.${APPLE_APP}` : '';
    return J({ applinks: { details: id ? [{ appIDs: [id], components: ['/p/*', '/u/*', '/@*', '/i/*', '/t/*'].map((x) => ({ '/': x })) }] : [] }, webcredentials: { apps: id ? [id] : [] } });
  }
  return null;
}
