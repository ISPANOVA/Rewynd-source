// Games: every game name a clip carries is checked once — Steam first (its official cover), then Wikipedia — and only real PC games count.
// Games that live outside Steam (Fortnite, VALORANT, FiveM, RedM…) are known here by name and brand colour: their logo is drawn in white
// on that colour, like a launcher icon. A game shows in the games row only when someone has posted a clip of it.
// Results are kept in D1 (game_meta2); pictures are served from our own address (/g/cover/<key>) and cached at the edge.

export const gkey = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[®™©]/g, '').replace(/[^a-z0-9]+/g, '');
const T = 'game_meta2';
const NOT_GAME = /^(desktop|screenshots?|imported|clip|discord|chrome|explorer|windows|qumrh|rewynd|youtube|twitch|spotify|obs|obs64|steam|steamwebhelper|epicgameslauncher|battlenet|eadesktop|eaapp|ubisoftconnect|upc|rockstargameslauncher|launcher|medal)$/;
// not on PC (a clip from a PC can't be from these)
const NOT_PC = new Set([]); // 1.3.11: GTA VI is in (its clips come from capture cards and streams until the PC release)
const UA = { 'user-agent': 'Qumrh/1.2 (https://qumrh.com; game covers)' };
const TTL_BAD = 3 * 864e5;
const ART_FIX = Date.UTC(2026, 10, 28, 17, 50); // games looked up before Steam's coded picture folders were handled: one more look // a failed look-up (network) is tried again after a few days

// other names people / .exe files use for the same game
const ALIAS = {
  gta5: 'grandtheftautov', gtav: 'grandtheftautov', grandtheftautovenhanced: 'grandtheftautov', grandtheftautovlegacy: 'grandtheftautov', gta5enhanced: 'grandtheftautov',
  gta6: 'grandtheftautovi', gtavi: 'grandtheftautovi', grandtheftauto6: 'grandtheftautovi', gta6enhanced: 'grandtheftautovi', rdr2: 'reddeadredemption2', rdr: 'reddeadredemption', gta4: 'grandtheftautoiv', gtaiv: 'grandtheftautoiv', gtasa: 'grandtheftautosanandreas',
  cs2: 'counterstrike2', csgo: 'counterstrike2', counterstrikeglobaloffensive: 'counterstrike2', lol: 'leagueoflegends', r6: 'tomclancysrainbowsixsiege', rainbowsixsiege: 'tomclancysrainbowsixsiege',
  r5apex: 'apexlegends', pubg: 'pubgbattlegrounds', fc26: 'easportsfc26', fc25: 'easportsfc25', valorantwin64shipping: 'valorant', fortniteclientwin64shipping: 'fortnite', fortniteclient: 'fortnite',
  overwatch: 'overwatch2', cod: 'callofduty', fivemgtaprocess: 'fivem', redmgameprocess: 'redm', robloxplayerbeta: 'roblox', javaw: 'minecraft', minecraftwindows: 'minecraft',
};
// games outside Steam (or better known here): proper name, brand colours (logo drawn white on them), Wikipedia page for the logo
const KNOWN = {
  fortnite: { name: 'Fortnite', c: ['#3b2bb0', '#1fa0f0'], wiki: 'Fortnite' },
  valorant: { name: 'VALORANT', c: ['#ff4655', '#bd2f3d'], wiki: 'Valorant' },
  leagueoflegends: { name: 'League of Legends', c: ['#0a1428', '#1c3a52'], wiki: 'League of Legends' },
  minecraft: { name: 'Minecraft', c: ['#3c8527', '#5fa83b'], wiki: 'Minecraft' },
  roblox: { name: 'Roblox', c: ['#232527', '#3a3d41'], wiki: 'Roblox' },
  rocketleague: { name: 'Rocket League', c: ['#0a4fd1', '#f26a1b'], wiki: 'Rocket League' },
  fallguys: { name: 'Fall Guys', c: ['#ff4fa3', '#7a3cff'], wiki: 'Fall Guys' },
  genshinimpact: { name: 'Genshin Impact', c: ['#3b5b92', '#a07bd6'], wiki: 'Genshin Impact' },
  honkaistarrail: { name: 'Honkai: Star Rail', c: ['#1d1f3d', '#4b3f8f'], wiki: 'Honkai: Star Rail' },
  zenlesszonezero: { name: 'Zenless Zone Zero', c: ['#151515', '#f2c200'], wiki: 'Zenless Zone Zero' },
  hearthstone: { name: 'Hearthstone', c: ['#6b3fa0', '#c08a2b'], wiki: 'Hearthstone' },
  worldofwarcraft: { name: 'World of Warcraft', c: ['#0b1a33', '#1f5fa8'], wiki: 'World of Warcraft' },
  fivem: { name: 'FiveM', c: ['#f37021', '#c2410c'], wiki: 'FiveM' },
  redm: { name: 'RedM', c: ['#b3121b', '#5b0a0e'], wiki: 'Red Dead Redemption 2' , text: 'RedM' },
  altv: { name: 'alt:V', c: ['#15803d', '#0f5132'], text: 'alt:V' },
  ragemp: { name: 'RAGE Multiplayer', c: ['#1d4ed8', '#111827'], text: 'RAGE MP' },
  grandtheftautov: { name: 'Grand Theft Auto V', steam: 3240220 },
  grandtheftautovi: { name: 'Grand Theft Auto VI', c: ['#ff4f8b', '#ff9a3c'], text: 'GTA VI' },
  reddeadredemption2: { name: 'Red Dead Redemption 2', steam: 1174180 },
};
// names made shorter for people: "Grand Theft Auto V Enhanced" -> "Grand Theft Auto V", "… - GOTY Edition" -> "…"
const pretty = (n) => String(n || '').replace(/[®™©]/g, '').replace(/\s*[-—–:]\s*(GOTY|Game of the Year)( Edition)?\s*$/i, '').replace(/\s+(GOTY|Game of the Year) Edition\s*$/i, '')
  .replace(/\s+(Enhanced|Legacy)\s*$/i, '').replace(/\s*[-—–]\s*Remastered\s*$/i, '').replace(/\s+(Complete|Definitive|Deluxe|Standard|Ultimate) Edition\s*$/i, '').replace(/\s+/g, ' ').trim();
// a Steam game's tall cover; new games keep their pictures in a coded folder (seen in the search result's small picture)
const steamArt = async (id, small) => {
  const bases = [];
  const m = /^(https:\/\/[^?]+\/apps\/\d+\/(?:[0-9a-f]{20,}\/)?)/i.exec(String(small || ''));
  if (m) bases.push(m[1]);
  bases.push(`https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${id}/`);
  for (const b of bases) for (const f of ['library_600x900.jpg', 'library_600x900_2x.jpg', 'header.jpg']) {
    const h = await fetch(b + f, { method: 'HEAD', signal: AbortSignal.timeout(3000) }).catch(() => null);
    if (h && h.ok && Number(h.headers.get('content-length') || 99999) > 8000) return b + f; // a missing picture comes back as a tiny grey stand-in
  }
  // last: the store's own record of the game (its header picture, wherever it lives)
  const d = await getJSON(`https://store.steampowered.com/api/appdetails?appids=${id}&filters=basic`).catch(() => null);
  return (d && d[id] && d[id].data && d[id].data.header_image) || small || '';
};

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
  return (Array.isArray(a) ? a : []).map((x) => ({ id: x.appid, name: x.name, type: 'app', tiny_image: x.logo || x.icon || '' }));
}

async function fromSteam(raw, key) {
  const items = await steamItems(raw);
  for (const it of items.slice(0, 6)) {
    if (it.type && it.type !== 'app') continue;
    if (!similar(gkey(pretty(it.name)), key) && !similar(gkey(it.name), key)) continue;
    return { name: pretty(it.name), cover: await steamArt(it.id, it.tiny_image) };
  }
  return null;
}

async function fromWikipedia(raw, key, pcOnly) {
  const j = await getJSON(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(raw + (pcOnly ? '' : ' video game'))}&srlimit=4&format=json&origin=*`);
  for (const r of (j.query && j.query.search) || []) {
    const title = r.title, plain = title.replace(/\s*\((\d{4} )?video game\)\s*$/i, '');
    if (!similar(gkey(plain), key) && !pcOnly) continue;
    if (pcOnly && gkey(plain) !== gkey(raw)) continue;
    const s = await getJSON(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`).catch(() => null);
    if (!s || (!pcOnly && !/video game|game developed|online game|battle royale/i.test(`${s.description || ''} ${String(s.extract || '').slice(0, 200)}`))) continue;
    if (!pcOnly && !/windows|\bpc\b|personal computer|microsoft/i.test(String(s.extract || ''))) continue; // not on PC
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
    return { name: plain, cover: img, logo: /logo|wordmark|\.svg/i.test(img) };
  }
  return null;
}

/** Look a name up (cached). Returns { key, name, ok, cover, logo, c1, c2, text }. fresh = ignore the cache. */
export async function gameMeta(env, raw, fresh) {
  const name0 = String(raw || '').replace(/[®™]/g, '').replace(/\s+/g, ' ').trim();
  let key = gkey(name0); key = ALIAS[key] || key;
  if (/^fivem/.test(key)) key = 'fivem'; else if (/^redm/.test(key)) key = 'redm';
  const no = { key, name: name0, ok: 0, cover: '', logo: 0, c1: '', c2: '', text: '' };
  if (!key || key.length < 2 || NOT_GAME.test(key) || NOT_PC.has(key) || /discord|voice|chatting|\bchannel\b/i.test(name0)) return no;
  const have = await env.DB.prepare(`SELECT * FROM ${T} WHERE key = ?`).bind(key).first();
  if (!fresh && have && !(KNOWN[key] && have.ok !== 1) && (have.ok !== -1 || have.checked > Date.now() - TTL_BAD) && !(have.ok === 1 && have.checked < ART_FIX && ((!have.cover && !have.text) || /steamstatic/.test(have.cover)))) return have;
  let row = null, failed = false;
  const k = KNOWN[key];
  if (k) {
    let cover = '', logo = 0;
    if (k.steam) cover = await steamArt(k.steam).catch(() => '');
    else if (k.wiki && !k.text) { const w = await fromWikipedia(k.wiki, key, true).catch(() => null); if (w && w.cover) { cover = w.cover; logo = w.logo ? 1 : 0; } }
    // a logo is drawn white on the brand colours; a real cover is shown as it is; no picture at all = the name on the colours
    row = { key, name: k.name, ok: 1, cover, logo: k.steam ? 0 : (cover ? logo : 1), c1: (k.c || [])[0] || '', c2: (k.c || [])[1] || '', text: cover ? '' : (k.text || k.name) };
  } else {
    let found = null;
    try { found = await fromSteam(name0, key); } catch { failed = true; }
    if (!found) { try { found = await fromWikipedia(name0, key); failed = false; } catch { /* keep failed */ } }
    row = found ? { key, name: found.name, ok: 1, cover: found.cover || '', logo: found.logo ? 1 : 0, c1: found.logo ? '#1b1f2a' : '', c2: found.logo ? '#2c3344' : '', text: '' } : { ...no, ok: failed ? -1 : 0 };
  }
  const put = (r) => env.DB.prepare(`INSERT OR REPLACE INTO ${T} (key, name, ok, cover, logo, c1, c2, text, checked) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(r.key, r.name, r.ok, r.cover, r.logo, r.c1, r.c2, r.text, Date.now()).run();
  await put(row);
  // its proper name finds it too (pictures are served by the proper name)
  if (row.ok === 1 && gkey(row.name) !== key) await put({ ...row, key: gkey(row.name) });
  return row;
}

/** Make the posts tidy: a real game gets its proper name, anything else loses the game. */
export async function tidyGames(env, max = 4) {
  const { results } = await env.DB.prepare(`SELECT DISTINCT game FROM posts WHERE game != '' AND game NOT IN (SELECT name FROM ${T} WHERE ok = 1)`).all();
  let n = 0;
  for (const r of results || []) {
    if (n >= max) break;
    let key = gkey(r.game); key = ALIAS[key] || key;
    if (!(await env.DB.prepare(`SELECT 1 x FROM ${T} WHERE key = ?`).bind(key).first())) n++;
    const m = await gameMeta(env, r.game).catch(() => null);
    if (!m || m.ok === -1) continue;
    await env.DB.prepare('UPDATE posts SET game = ? WHERE game = ?').bind(m.ok === 1 ? m.name : '', r.game).run();
  }
  return n;
}

/** /g/cover/<key>: the game's picture, from our own address, cached for a month at the edge. */
export async function serveCover(env, key) {
  const m = await env.DB.prepare(`SELECT cover FROM ${T} WHERE key = ? AND ok = 1`).bind(gkey(key)).first();
  if (!m || !m.cover) return new Response('not found', { status: 404 });
  const r = await fetch(m.cover, { headers: UA, cf: { cacheEverything: true, cacheTtl: 2592000 } });
  if (!r.ok) return new Response('not found', { status: 404 });
  return new Response(r.body, { headers: { 'content-type': r.headers.get('content-type') || 'image/jpeg', 'cache-control': 'public, max-age=2592000', 'access-control-allow-origin': '*' } });
}
export const coverUrl = (origin, name) => `${origin}/g/cover/${gkey(name)}`;

// Games known ahead (checked by the scheduled job, so a first clip of any of them gets its name and picture at once).
// This list is for recognising games only — the games row shows a game once someone posts a clip of it.
export const CATALOG = [
  // Rockstar
  'Grand Theft Auto VI', 'Grand Theft Auto V', 'Red Dead Redemption 2', 'Red Dead Redemption', 'Grand Theft Auto IV', 'Grand Theft Auto: San Andreas – The Definitive Edition', 'Grand Theft Auto: Vice City – The Definitive Edition', 'Grand Theft Auto III – The Definitive Edition', 'Max Payne 3', 'L.A. Noire', 'Bully: Scholarship Edition', 'Midnight Club II', 'FiveM', 'RedM', 'alt:V', 'RAGE Multiplayer',
  // EA
  'EA SPORTS FC 26', 'EA SPORTS FC 25', 'Battlefield 6', 'Battlefield 2042', 'Battlefield V', 'Battlefield 1', 'Apex Legends', 'The Sims 4', 'Need for Speed Unbound', 'Need for Speed Heat', 'Need for Speed Most Wanted', 'F1 25', 'F1 24', 'EA SPORTS WRC', 'EA SPORTS UFC 5', 'Madden NFL 26', 'NHL 26', 'EA SPORTS College Football 26', 'Star Wars Jedi: Survivor', 'Star Wars Battlefront II', 'Dead Space', 'Mass Effect Legendary Edition', 'It Takes Two', 'Split Fiction', 'Titanfall 2', 'Skate.', 'Dragon Age: The Veilguard', 'EA SPORTS FC 24',
  // Ubisoft
  'Tom Clancy\'s Rainbow Six Siege', 'Assassin\'s Creed Shadows', 'Assassin\'s Creed Mirage', 'Assassin\'s Creed Valhalla', 'Assassin\'s Creed Odyssey', 'Assassin\'s Creed Origins', 'Far Cry 6', 'Far Cry 5', 'Far Cry Primal', 'Watch Dogs: Legion', 'Watch Dogs 2', 'The Division 2', 'Tom Clancy\'s Ghost Recon Breakpoint', 'Tom Clancy\'s Ghost Recon Wildlands', 'The Crew Motorfest', 'For Honor', 'Brawlhalla', 'Trackmania', 'Riders Republic', 'Star Wars Outlaws', 'Avatar: Frontiers of Pandora', 'Prince of Persia: The Lost Crown', 'Skull and Bones', 'XDefiant', 'Anno 1800', 'Anno 117: Pax Romana', 'Rayman Legends', 'Just Dance',
  // Epic / Riot / others outside Steam
  'Fortnite', 'Rocket League', 'Fall Guys', 'VALORANT', 'League of Legends', 'Minecraft', 'Roblox', 'Genshin Impact', 'Honkai: Star Rail', 'Zenless Zone Zero', 'Wuthering Waves', 'Hearthstone', 'World of Warcraft', 'Overwatch 2', 'Diablo IV', 'Call of Duty', 'Call of Duty: Warzone', 'Call of Duty: Black Ops 7', 'Escape from Tarkov', 'osu!', 'League of Legends',
  // the biggest on Steam
  'Counter-Strike 2', 'Dota 2', 'PUBG: BATTLEGROUNDS', 'Rust', 'Marvel Rivals', 'Delta Force', 'ARC Raiders', 'THE FINALS', 'Deadlock', 'Team Fortress 2', 'Garry\'s Mod', 'Left 4 Dead 2', 'DayZ', 'ARK: Survival Ascended', 'Sons Of The Forest', '7 Days to Die', 'Hunt: Showdown 1896', 'Arma Reforger', 'Arma 3', 'Squad', 'Hell Let Loose', 'War Thunder', 'World of Tanks', 'Warframe', 'Destiny 2', 'Path of Exile 2', 'Lost Ark', 'Sea of Thieves', 'Palworld', 'Lethal Company', 'Phasmophobia', 'R.E.P.O.', 'PEAK', 'Schedule I', 'Among Us', 'Terraria', 'Stardew Valley', 'Valheim', 'Rematch', 'Helldivers 2', 'Monster Hunter Wilds', 'ELDEN RING', 'ELDEN RING NIGHTREIGN', 'Dark Souls III', 'Sekiro: Shadows Die Twice', 'Cyberpunk 2077', 'The Witcher 3: Wild Hunt', 'Baldur\'s Gate 3', 'Black Myth: Wukong', 'Hogwarts Legacy', 'Dead by Daylight', 'Euro Truck Simulator 2', 'American Truck Simulator', 'Forza Horizon 5', 'Forza Horizon 6', 'Assetto Corsa', 'Assetto Corsa Competizione', 'BeamNG.drive', 'Street Fighter 6', 'TEKKEN 8', 'Mortal Kombat 1', 'NBA 2K26', 'WWE 2K25', 'Football Manager 26', 'eFootball', 'Hollow Knight: Silksong', 'Ghost of Tsushima', 'God of War Ragnarök', 'Marvel\'s Spider-Man 2', 'Resident Evil 4', 'Resident Evil Requiem', 'Satisfactory', 'Deep Rock Galactic', 'Cities: Skylines II', 'Paladins', 'SMITE 2', 'Fall Guys', 'Battlefield 6', 'Rocket League',
];

/** Check a few more names that have not been checked yet (the given names first, then the catalog). */
export async function warmGames(env, max = 6, extra = []) {
  const names = [...new Set([...extra, ...CATALOG])]; let n = 0;
  for (const raw of names) {
    if (n >= max) break;
    let key = gkey(raw); key = ALIAS[key] || key; if (!key) continue;
    const have = await env.DB.prepare(`SELECT ok, cover, text, checked FROM ${T} WHERE key = ?`).bind(key).first();
    const again = have && have.ok === 1 && have.checked < ART_FIX && ((!have.cover && !have.text) || /steamstatic/.test(have.cover));
    if (have && !again && (have.ok !== -1 || have.checked > Date.now() - TTL_BAD)) continue;
    n++; await gameMeta(env, raw).catch(() => {});
  }
  return n;
}

/** The games row: only games someone has posted a clip of (most clips first), each with its picture.
 *  see: which clips this visitor may see. 1.4.8: it was "public clips only", so a private account's games were missing even for itself and its followers */
export async function gameRow(env, origin, see) {
  const meta = new Map(((await env.DB.prepare(`SELECT key, name, cover, logo, c1, c2, text FROM ${T} WHERE ok = 1`).all()).results || []).map((r) => [r.key, r]));
  const posted = ((await env.DB.prepare(`SELECT p.game, COUNT(*) n, (SELECT tkey FROM posts q WHERE q.game = p.game AND COALESCE(q.vis, 'public') = 'public' AND q.tkey IS NOT NULL ORDER BY q.created DESC LIMIT 1) tkey, MAX(CASE WHEN COALESCE(p.vis, 'public') IN ('followers', 'private') AND p.tkey IS NOT NULL AND p.mkey != '' THEN p.tkey || '?k=' || p.mkey END) tkey2 FROM posts p JOIN users u ON u.id = p.uid WHERE p.game != '' AND ${see || "COALESCE(p.vis, 'public') = 'public'"} AND COALESCE(u.banned, 0) = 0 GROUP BY p.game ORDER BY n DESC`).all()).results || []);
  const out = [], seen = new Set();
  for (const p of posted) {
    const m = meta.get(gkey(p.game)); if (!m) continue;
    const k = gkey(m.name); if (seen.has(k)) continue; seen.add(k);
    out.push(gameOut(origin, m, p.n, p.tkey || p.tkey2));
  }
  return out;
}
export function gameOut(origin, m, posts, tkey) {
  const k = gkey(m.name);
  return { name: m.name, posts: posts || 0, cover: m.cover ? `${origin}/g/cover/${k}` : '', icon: m.cover ? `${origin}/g/cover/${k}` : '', logo: !!m.logo, c1: m.c1 || '', c2: m.c2 || '', text: m.text || '', thumb: tkey ? `${origin}/m/${tkey}` : '' };
}
export async function metaMap(env) { return new Map(((await env.DB.prepare(`SELECT key, name, cover, logo, c1, c2, text FROM ${T} WHERE ok = 1`).all()).results || []).map((r) => [r.key, r])); }
