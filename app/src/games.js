// Real game names and icons, read from the game's own .exe (its product name and its icon), kept in games.json.
// Used to name clips ("VALORANT" instead of the window title) and to show the game's icon in the community.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const { execFile } = require('child_process');

const file = () => path.join(app.getPath('userData'), 'games.json');
const iconDir = () => path.join(app.getPath('userData'), 'game-icons');
let db = null;
const load = () => { if (!db) { try { db = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { db = {}; } } return db; };
const save = () => { try { fs.writeFileSync(file(), JSON.stringify(db, null, 1)); } catch {} };

// names that say nothing about the game itself
const GENERIC = /^(unreal|unity|java|javaw|electron|chromium|launcher|game|client|application|win64|shipping|cryengine|godot|\s*)$|engine|platform se|bootstrap|operating system|^microsoft\s*r? windows/i;
const SPECIAL = { javaw: 'Minecraft', 'minecraft.windows': 'Minecraft', 'r5apex': 'Apex Legends', 'cs2': 'Counter-Strike 2', 'gta5': 'Grand Theft Auto V', 'gta5_enhanced': 'Grand Theft Auto V', 'fortniteclient-win64-shipping': 'Fortnite', 'valorant-win64-shipping': 'VALORANT', 'rocketleague': 'Rocket League', 'eldenring': 'ELDEN RING', 'robloxplayerbeta': 'Roblox', 'leagueoflegends': 'League of Legends', 'league of legends': 'League of Legends', 'overwatch': 'Overwatch 2', 'cod': 'Call of Duty', 'fc25': 'EA SPORTS FC 25', 'fc26': 'EA SPORTS FC 26' };
// multiplayer mods and games whose .exe names say little (FiveM_b3095_GTAProcess, RedM_b1491_GameProcess…)
const BY_PATTERN = [[/^fivem/i, 'FiveM'], [/^redm/i, 'RedM'], [/^altv/i, 'alt:V'], [/^ragemp|^gta5_rage/i, 'RAGE Multiplayer'], [/^gta5(_enhanced)?$|^playgtav$/i, 'Grand Theft Auto V'], [/^rdr2$/i, 'Red Dead Redemption 2'], [/^rdr$/i, 'Red Dead Redemption'], [/^gtaiv$/i, 'Grand Theft Auto IV'],
  [/^fc2[4-9]$/i, (e) => 'EA SPORTS FC ' + e.slice(2)], [/^bf6$|^bf2042$/i, (e) => (/6/.test(e) ? 'Battlefield 6' : 'Battlefield 2042')], [/^rainbowsix(_be|_vulkan)?$/i, "Tom Clancy's Rainbow Six Siege"], [/^acshadows$/i, "Assassin's Creed Shadows"], [/^acmirage$/i, "Assassin's Creed Mirage"], [/^acvalhalla$/i, "Assassin's Creed Valhalla"], [/^thecrewmotorfest$/i, 'The Crew Motorfest'], [/^thedivision2$/i, 'The Division 2'], [/^forhonor$/i, 'For Honor'], [/^ts4_x64$/i, 'The Sims 4'], [/^nfs\w*unbound$|^needforspeedunbound$/i, 'Need for Speed Unbound']];
const byPattern = (exe) => { for (const [re, n] of BY_PATTERN) if (re.test(exe)) return typeof n === 'function' ? n(exe) : n; return ''; };
const tidy = (s) => String(s || '').replace(/[®™]/g, '').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 50);

function ps(cmd) {
  return new Promise((res) => execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, timeout: 8000 }, (e, out) => res(e ? '' : String(out || '').trim())));
}

// ---- the games installed on this PC through Steam and Epic: their real names and folders ----
// (a game is known by where it lives, so it is caught even when it plays in a window, and it shows in the game picker)
let LIB = [], libAt = 0, libBusy = null;
const SKIP_LIB = /redistributable|steamworks|proton|steam linux runtime|steamvr|soundtrack|dedicated server|\bsdk\b|benchmark|wallpaper engine|demo$|playtest$/i;
function regValue(key, name) {
  return new Promise((res) => execFile('reg', ['query', key, '/v', name], { windowsHide: true, timeout: 4000 }, (e, out) => {
    const m = !e && new RegExp(name + '\\s+REG_\\w+\\s+(.+)', 'i').exec(String(out || ''));
    res(m ? m[1].trim() : '');
  }));
}
const readText = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
async function scanLibrary() {
  const out = [], seen = new Set();
  const add = (g) => { const k = g.dir.toLowerCase(); if (!g.name || SKIP_LIB.test(g.name) || seen.has(k)) return; seen.add(k); out.push(g); };
  // Steam: every library folder (libraryfolders.vdf), every installed game (appmanifest_*.acf)
  const steam = (await regValue('HKCU\\Software\\Valve\\Steam', 'SteamPath')).replace(/\//g, '\\') || 'C:\\Program Files (x86)\\Steam';
  const libs = new Set([path.join(steam, 'steamapps')]);
  for (const m of readText(path.join(steam, 'steamapps', 'libraryfolders.vdf')).matchAll(/"path"\s+"([^"]+)"/g)) libs.add(path.join(m[1].replace(/\\\\/g, '\\'), 'steamapps'));
  for (const lib of libs) {
    let files = []; try { files = fs.readdirSync(lib).filter((f) => /^appmanifest_\d+\.acf$/i.test(f)); } catch { continue; }
    for (const f of files) {
      const t = readText(path.join(lib, f)), v = (k) => ((new RegExp('"' + k + '"\\s+"([^"]*)"', 'i').exec(t) || [])[1] || '');
      if (v('installdir')) add({ name: tidy(v('name')), appid: v('appid'), dir: path.join(lib, 'common', v('installdir')), from: 'steam' });
    }
  }
  // Epic Games: its install manifests
  const epic = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests');
  let items = []; try { items = fs.readdirSync(epic).filter((f) => /\.item$/i.test(f)); } catch {}
  for (const f of items) { try { const j = JSON.parse(readText(path.join(epic, f))); if (j.InstallLocation && j.bIsApplication !== false) add({ name: tidy(j.DisplayName), dir: j.InstallLocation, from: 'epic' }); } catch {} }
  return out;
}
/** Installed games (cached; refreshed in the background every 10 minutes). */
function library() {
  if (Date.now() - libAt > 10 * 60e3 && !libBusy) { libAt = Date.now(); libBusy = scanLibrary().then((l) => { LIB = l; }).catch(() => {}).finally(() => { libBusy = null; }); }
  return LIB;
}
const libraryReady = async () => { library(); if (libBusy) await libBusy; return LIB; };
/** The installed game a program belongs to (by its folder), or null. */
function inLibrary(exePath) {
  if (!exePath) return null; const p = exePath.toLowerCase();
  let best = null; for (const g of library()) { const d = g.dir.toLowerCase().replace(/\\+$/, '') + '\\'; if (p.startsWith(d) && (!best || d.length > best.dir.length)) best = g; }
  return best;
}
// folders where launchers put their games (a program there, filling most of the screen, is a game)
const GAME_DIR = /\\(steamapps\\common|epic games|gog games|gog galaxy\\games|riot games|rockstar games|ubisoft game launcher\\games|ubisoft\\ubisoft game launcher\\games|ea games|origin games|electronic arts|xboxgames|battle\.net|blizzard|games)\\/i;
// helpers that live next to games but are not the game
const NOT_GAME_EXE = /crash|report|unins|setup|redist|dxsetup|easyanticheat|^eac|battleye|^be(service|launcher)|anticheat|updater|webhelper|cefprocess|subprocess|bootstrap|prereq|launcher$/i;
const inGameFolder = (exePath) => !!exePath && GAME_DIR.test(exePath);
/** Seen as a game before (full screen once): it counts in a window too. */
const knownGame = (exe) => { const g = exe && load()[exe.toLowerCase()]; return !!(g && g.game); };

async function learn(exe, info = {}) {
  if (!exe) return null;
  const key = exe.toLowerCase(), d = load();
  const lib = info.path ? inLibrary(info.path) : null;
  const known = d[key];
  if (known && (known.icon || known.tried > Date.now() - 864e5)) {
    // the launcher's own name wins over what the .exe says (Steam: "ROB RUN", not "Shipping")
    if ((lib && lib.name && known.name !== lib.name && !SPECIAL[key] && !byPattern(key)) || (info.game && !known.game)) { known.name = (lib && lib.name && !SPECIAL[key] && !byPattern(key)) ? lib.name : known.name; if (info.game) known.game = true; if (lib && lib.appid) known.appid = lib.appid; save(); }
    return known;
  }
  // the helper already told us where the program is and what it calls itself; PowerShell only for older helpers
  let exePath = info.path || '', product = info.product || '', desc = '';
  if (!exePath) {
    const safe = exe.replace(/'/g, "''");
    const out = await ps(`$p=(Get-Process -Name '${safe}' -ErrorAction SilentlyContinue | Where-Object { $_.Path } | Select-Object -First 1).Path; if ($p) { $v=(Get-Item -LiteralPath $p).VersionInfo; Write-Output ($p + '|' + $v.ProductName + '|' + $v.FileDescription) }`);
    [exePath = '', product = '', desc = ''] = out.split('|');
  }
  const lib2 = lib || inLibrary(exePath);
  let name = SPECIAL[key] || byPattern(key) || (lib2 && lib2.name) || '';
  if (!name) for (const c of [product, desc]) { const t = tidy(c); if (t && !GENERIC.test(t) && t.length > 1) { name = t; break; } }
  const g = { name: name || '', path: exePath, icon: '', tried: Date.now(), ...(info.game ? { game: true } : {}), ...(lib2 && lib2.appid ? { appid: lib2.appid } : {}) };
  if (exePath) {
    try {
      const img = await app.getFileIcon(exePath, { size: 'large' });
      if (img && !img.isEmpty()) { fs.mkdirSync(iconDir(), { recursive: true }); const f = path.join(iconDir(), key.replace(/[^a-z0-9._-]/g, '_') + '.png'); fs.writeFileSync(f, img.toPNG()); g.icon = f; }
    } catch {}
  }
  d[key] = { ...(d[key] || {}), ...g, name: g.name || (d[key] && d[key].name) || '' }; save();
  return d[key];
}
const byExe = (exe) => { if (!exe) return null; const k = exe.toLowerCase(), g = load()[k], pn = byPattern(k); return g ? (pn ? { ...g, name: pn } : g) : pn ? { name: pn } : null; };
function byName(name) { const n = String(name || '').toLowerCase(); return Object.values(load()).find((g) => g.name && g.name.toLowerCase() === n) || null; }

/** Every game this PC knows for the game picker: played here first, then installed (Steam/Epic), with Steam art. */
async function local() {
  await libraryReady();
  const out = [], seen = new Set(), push = (name, appid) => { const k = String(name).toLowerCase(); if (!name || seen.has(k)) return; seen.add(k); out.push({ name, cover: appid ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/library_600x900.jpg` : '', local: true }); };
  for (const g of Object.values(load())) if (g.name && g.game !== false && !GENERIC.test(g.name)) push(g.name, g.appid);
  for (const g of LIB) push(g.name, g.appid);
  return out;
}

/** Names of the games played on this PC (for the games row: yours first). */
const names = () => [...new Set(Object.values(load()).filter((g) => g.name && g.game !== false && !GENERIC.test(g.name)).map((g) => g.name))].slice(0, 30);
module.exports = { learn, byExe, byName, names, library, inLibrary, inGameFolder, knownGame, NOT_GAME_EXE, local };
