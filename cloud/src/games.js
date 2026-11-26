// Real games only: every game name a clip carries is checked once against Steam (then Wikipedia's "video game" pages).
// A real game gets its proper name and its cover art; anything else ("Desktop", a Discord voice room, a window title) is not a game.
// Results are kept in D1 (game_meta); covers are served from our own address (/g/cover/<key>) and cached at the edge.

export const gkey = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[®™©]/g, '').replace(/[^a-z0-9]+/g, '');
const NOT_GAME = /^(desktop|screenshots?|imported|clip|discord|chrome|explorer|windows|qumrh|rewynd|youtube|twitch|spotify|obs|steam|epicgameslauncher|battlenet)$/;
const UA = { 'user-agent': 'Qumrh/1.2 (https://rewynd.z7fxgamer.workers.dev; game covers)' };
const TTL_BAD = 3 * 864e5;
const PIC_FIX = Date.UTC(2026, 10, 26, 3, 40); // games checked before covers came from the page-image query get one more look // a failed look-up (network) is tried again after a few days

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
    let img = (s.originalimage && s.originalimage.source) || (s.thumbnail && s.thumbnail.source) || '';
    // the cover in the article's box is usually not a free picture: the summary leaves it out, the page-image query (any licence) has it
    if (!img) {
      const pi = await getJSON(`https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=original|thumbnail&pithumbsize=600&pilicense=any&titles=${encodeURIComponent(title)}&format=json&origin=*`).catch(() => null);
      const pg = pi && pi.query && Object.values(pi.query.pages || {})[0];
      img = (pg && ((pg.thumbnail && pg.thumbnail.source) || (pg.original && pg.original.source))) || '';
    }
    // still nothing: the picture named in the article's info box (often the game's logo), as a 600 px image
    if (!img) {
      const rv = await getJSON(`https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=revisions&rvprop=content&rvslots=main&rvsection=0&format=json&formatversion=2&origin=*`).catch(() => null);
      const txt = rv && rv.query && rv.query.pages && rv.query.pages[0] && rv.query.pages[0].revisions ? rv.query.pages[0].revisions[0].slots.main.content : '';
      const fm = /\|\s*(?:image|cover|logo)\s*=\s*(?:\[\[(?:File|Image):)?([^|\]\n]+?\.(?:png|jpe?g|svg|webp|gif))/i.exec(txt || '');
      if (fm) {
        const ii = await getJSON(`https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent('File:' + fm[1].trim())}&prop=imageinfo&iiprop=url&iiurlwidth=600&format=json&formatversion=2&origin=*`).catch(() => null);
        const f = ii && ii.query && ii.query.pages && ii.query.pages[0];
        img = (f && f.imageinfo && (f.imageinfo[0].thumburl || f.imageinfo[0].url)) || '';
      }
    }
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
  // its proper name finds it too (covers are served by the proper name)
  if (row.ok === 1 && gkey(row.name) !== key) await env.DB.prepare('INSERT OR REPLACE INTO game_meta (key, name, ok, cover, checked) VALUES (?, ?, ?, ?, ?)').bind(gkey(row.name), row.name, 1, row.cover, Date.now()).run();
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

// The games row: the popular games on Steam and the Epic Games Store (and other big PC games), so the row is full from day one.
// Each name is checked once (proper name + cover) — a little at a time, by the scheduled job and on visits.
export const CATALOG = [
  'Counter-Strike 2', 'VALORANT', 'Fortnite', 'Grand Theft Auto V', 'Grand Theft Auto VI', 'Minecraft', 'Roblox', 'League of Legends', 'Apex Legends', 'Rocket League',
  'Call of Duty', 'Marvel Rivals', 'PUBG: BATTLEGROUNDS', 'Dota 2', 'Rust', 'EA SPORTS FC 26', 'Overwatch 2', 'Tom Clancy\'s Rainbow Six Siege', 'Battlefield 6', 'Fall Guys',
  'Genshin Impact', 'Honkai: Star Rail', 'Zenless Zone Zero', 'Wuthering Waves', 'ELDEN RING', 'Cyberpunk 2077', 'Red Dead Redemption 2', 'Baldur\'s Gate 3', 'Helldivers 2', 'Monster Hunter Wilds',
  'Black Myth: Wukong', 'Hogwarts Legacy', 'The Witcher 3: Wild Hunt', 'Dead by Daylight', 'Euro Truck Simulator 2', 'Forza Horizon 5', 'Forza Horizon 6', 'The Finals', 'Delta Force', 'Arc Raiders',
  'Path of Exile 2', 'Warframe', 'Destiny 2', 'War Thunder', 'Sea of Thieves', 'Palworld', 'Lethal Company', 'Phasmophobia', 'R.E.P.O.', 'PEAK',
  'Schedule I', 'Among Us', 'Terraria', 'Stardew Valley', 'Valheim', 'Garry\'s Mod', 'Team Fortress 2', 'Left 4 Dead 2', 'DayZ', 'ARK: Survival Ascended',
  'Sons Of The Forest', '7 Days to Die', 'Hunt: Showdown 1896', 'Escape from Tarkov', 'Arma Reforger', 'Squad', 'Street Fighter 6', 'TEKKEN 8', 'Mortal Kombat 1', 'NBA 2K26',
  'F1 25', 'Assetto Corsa Competizione', 'Need for Speed Unbound', 'Hollow Knight: Silksong', 'Ghost of Tsushima', 'God of War Ragnarök', 'Marvel\'s Spider-Man 2', 'Resident Evil 4', 'Diablo IV', 'World of Warcraft',
  'Hearthstone', 'Brawlhalla', 'Paladins', 'SMITE 2', 'Deep Rock Galactic', 'Satisfactory', 'Cities: Skylines II', 'Football Manager 2026', 'Sekiro: Shadows Die Twice', 'Dark Souls III',
];

/** Check a few more names that have not been checked yet (catalog first, then the given extra names). */
export async function warmGames(env, max = 6, extra = []) {
  const names = [...extra, ...CATALOG]; let n = 0;
  for (const raw of names) {
    if (n >= max) break;
    const key = gkey(raw); if (!key) continue;
    const have = await env.DB.prepare('SELECT ok, cover, checked FROM game_meta WHERE key = ?').bind(key).first();
    const noCover = have && have.ok === 1 && !have.cover && (have.checked < Date.now() - 864e5 || have.checked < PIC_FIX); // a real game still without its picture: look again (daily)
    if (have && !noCover && (have.ok !== -1 || have.checked > Date.now() - TTL_BAD)) continue;
    n++; await gameMeta(env, raw, noCover).catch(() => {});
  }
  return n;
}

/** Real games for the row: the person's own games, then games with clips (most first), then the popular ones. */
export async function gameRow(env, origin, mine = []) {
  const meta = new Map(((await env.DB.prepare('SELECT key, name, cover FROM game_meta WHERE ok = 1').all()).results || []).map((r) => [r.key, r]));
  const posted = ((await env.DB.prepare(`SELECT p.game, COUNT(*) n, (SELECT tkey FROM posts q WHERE q.game = p.game AND q.tkey IS NOT NULL ORDER BY q.created DESC LIMIT 1) tkey FROM posts p JOIN users u ON u.id = p.uid WHERE p.game != '' AND COALESCE(u.banned, 0) = 0 GROUP BY p.game ORDER BY n DESC`).all()).results || []);
  const out = [], seen = new Set();
  const add = (raw, posts, tkey, own) => {
    const m = meta.get(gkey(raw)); if (!m) return;
    const k = gkey(m.name); if (seen.has(k)) { if (own) { const g = out.find((x) => gkey(x.name) === k); if (g) g.mine = true; } return; }
    seen.add(k); out.push({ name: m.name, posts: posts || 0, logo: /logo|wordmark|\.svg/i.test(m.cover || ''), cover: m.cover ? `${origin}/g/cover/${k}` : '', icon: `${origin}/g/cover/${k}`, thumb: tkey ? `${origin}/m/${tkey}` : '', mine: !!own });
  };
  const postsOf = new Map(posted.map((p) => [gkey(p.game), p]));
  for (const raw of mine) { const p = postsOf.get(gkey(raw)); add(raw, p && p.n, p && p.tkey, true); }
  for (const p of posted) add(p.game, p.n, p.tkey);
  for (const raw of CATALOG) add(raw, 0, null);
  return out;
}
