// Real games only: every game name a clip carries is checked once against Steam (then Wikipedia's "video game" pages).
// A real game gets its proper name and its cover art; anything else ("Desktop", a Discord voice room, a window title) is not a game.
// Results are kept in D1 (game_meta); covers are served from our own address (/g/cover/<key>) and cached at the edge.

export const gkey = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[®™©]/g, '').replace(/[^a-z0-9]+/g, '');
const NOT_GAME = /^(desktop|screenshots?|imported|clip|discord|chrome|explorer|windows|qumrh|rewynd|youtube|twitch|spotify|obs|steam|epicgameslauncher|battlenet)$/;
const UA = { 'user-agent': 'Qumrh/1.2 (https://rewynd.z7fxgamer.workers.dev; game covers)' };
const TTL_BAD = 3 * 864e5; // a failed look-up (network) is tried again after a few days

function similar(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  if (l.startsWith(s) && s.length / l.length >= 0.6 && s.length >= 4) return true; // "eldenring" / "eldenringnightreign" no, "valorant" / "valorant" yes
  // letter pairs in common (Dice)
  const pairs = (x) => { const m = new Map(); for (let i = 0; i < x.length - 1; i++) { const p = x.slice(i, i + 2); m.set(p, (m.get(p) || 0) + 1); } return m; };
  const A = pairs(a), B = pairs(b); let n = 0;
  for (const [p, c] of A) n += Math.min(c, B.get(p) || 0);
  return (2 * n) / (a.length + b.length - 2) >= 0.86;
}

async function getJSON(u, ms = 4000) {
  const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error('http ' + r.status);
  return r.json();
}

async function steamItems(raw) {
  // the store's search first; Steam's app search second (the store one sometimes answers nothing to servers)
  try { const j = await getJSON(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(raw)}&l=english&cc=US`); if (j.items && j.items.length) return j.items; } catch {}
  const a = await getJSON(`https://steamcommunity.com/actions/SearchApps/${encodeURIComponent(raw)}`);
  return (Array.isArray(a) ? a : []).map((x) => ({ id: x.appid, name: x.name, type: 'app' }));
}

async function fromSteam(raw, key) {
  const items = await steamItems(raw);
  for (const it of items.slice(0, 6)) {
    if (it.type && it.type !== 'app') continue;
    if (!similar(gkey(it.name), key)) continue;
    const base = `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${it.id}`;
    let cover = `${base}/library_600x900.jpg`;
    const h = await fetch(cover, { method: 'HEAD', signal: AbortSignal.timeout(3000) }).catch(() => null);
    if (!h || !h.ok) cover = `${base}/header.jpg`;
    return { name: it.name.replace(/[®™]/g, '').trim(), cover };
  }
  return null;
}

async function fromWikipedia(raw, key) {
  const j = await getJSON(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(raw + ' video game')}&srlimit=4&format=json&origin=*`);
  for (const r of (j.query && j.query.search) || []) {
    const title = r.title, plain = title.replace(/\s*\((\d{4} )?video game\)\s*$/i, '');
    if (!similar(gkey(plain), key)) continue;
    const s = await getJSON(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`).catch(() => null);
    if (!s || !/video game|game developed|online game|battle royale/i.test(`${s.description || ''} ${String(s.extract || '').slice(0, 200)}`)) continue;
    const img = (s.originalimage && s.originalimage.source) || (s.thumbnail && s.thumbnail.source) || '';
    return { name: plain, cover: img };
  }
  return null;
}

/** Look a name up (cached). Returns { key, name, ok, cover }. fresh = ignore the cache (for checking). */
export async function gameMeta(env, raw, fresh) {
  const name0 = String(raw || '').replace(/[®™]/g, '').replace(/\s+/g, ' ').trim(), key = gkey(name0);
  if (!key || key.length < 2 || NOT_GAME.test(key) || /discord|voice|chatting|\bchannel\b/i.test(name0)) return { key, name: name0, ok: 0, cover: '' };
  const have = await env.DB.prepare('SELECT * FROM game_meta WHERE key = ?').bind(key).first();
  if (!fresh && have && (have.ok !== -1 || have.checked > Date.now() - TTL_BAD)) return have;
  let found = null, failed = false;
  try { found = await fromSteam(name0, key); } catch { failed = true; }
  if (!found) { try { found = await fromWikipedia(name0, key); failed = false; } catch { /* keep failed */ } }
  const row = found ? { key, name: found.name, ok: 1, cover: found.cover || '' } : { key, name: name0, ok: failed ? -1 : 0, cover: '' };
  await env.DB.prepare('INSERT OR REPLACE INTO game_meta (key, name, ok, cover, checked) VALUES (?, ?, ?, ?, ?)').bind(row.key, row.name, row.ok, row.cover, Date.now()).run();
  return row;
}

/** Make the posts tidy: a real game gets its proper name, anything else loses the game. Returns how many names were looked up. */
export async function tidyGames(env, max = 4) {
  const { results } = await env.DB.prepare("SELECT DISTINCT game FROM posts WHERE game != '' AND game NOT IN (SELECT name FROM game_meta WHERE ok = 1)").all();
  let n = 0;
  for (const r of results || []) {
    if (n >= max) break;
    const key = gkey(r.game), cached = await env.DB.prepare('SELECT 1 x FROM game_meta WHERE key = ?').bind(key).first();
    if (!cached) n++;
    const m = await gameMeta(env, r.game).catch(() => null);
    if (!m || m.ok === -1) continue;
    await env.DB.prepare('UPDATE posts SET game = ? WHERE game = ?').bind(m.ok === 1 ? m.name : '', r.game).run();
  }
  return n;
}

/** /g/cover/<key>: the game's cover, from our own address, cached for a month at the edge. */
export async function serveCover(env, key) {
  const m = await env.DB.prepare('SELECT cover FROM game_meta WHERE key = ? AND ok = 1').bind(gkey(key)).first();
  if (!m || !m.cover) return new Response('not found', { status: 404 });
  const r = await fetch(m.cover, { headers: UA, cf: { cacheEverything: true, cacheTtl: 30 * 864e2 * 10 } });
  if (!r.ok) return new Response('not found', { status: 404 });
  return new Response(r.body, { headers: { 'content-type': r.headers.get('content-type') || 'image/jpeg', 'cache-control': 'public, max-age=2592000', 'access-control-allow-origin': '*' } });
}
export const coverUrl = (origin, name) => `${origin}/g/cover/${gkey(name)}`;
