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
const GENERIC = /^(unreal|unity|java|javaw|electron|chromium|launcher|game|client|application|win64|shipping|cryengine|godot|\s*)$|engine|platform se|bootstrap/i;
const SPECIAL = { javaw: 'Minecraft', 'minecraft.windows': 'Minecraft', 'r5apex': 'Apex Legends', 'cs2': 'Counter-Strike 2', 'gta5': 'Grand Theft Auto V', 'gta5_enhanced': 'Grand Theft Auto V', 'fortniteclient-win64-shipping': 'Fortnite', 'valorant-win64-shipping': 'VALORANT', 'rocketleague': 'Rocket League', 'eldenring': 'ELDEN RING', 'robloxplayerbeta': 'Roblox', 'leagueoflegends': 'League of Legends', 'league of legends': 'League of Legends', 'overwatch': 'Overwatch 2', 'cod': 'Call of Duty', 'fc25': 'EA SPORTS FC 25', 'fc26': 'EA SPORTS FC 26' };
// multiplayer mods and games whose .exe names say little (FiveM_b3095_GTAProcess, RedM_b1491_GameProcess…)
const BY_PATTERN = [[/^fivem/i, 'FiveM'], [/^redm/i, 'RedM'], [/^altv/i, 'alt:V'], [/^ragemp|^gta5_rage/i, 'RAGE Multiplayer'], [/^gta5(_enhanced)?$|^playgtav$/i, 'Grand Theft Auto V'], [/^rdr2$/i, 'Red Dead Redemption 2'], [/^rdr$/i, 'Red Dead Redemption'], [/^gtaiv$/i, 'Grand Theft Auto IV'],
  [/^fc2[4-9]$/i, (e) => 'EA SPORTS FC ' + e.slice(2)], [/^bf6$|^bf2042$/i, (e) => (/6/.test(e) ? 'Battlefield 6' : 'Battlefield 2042')], [/^rainbowsix(_be|_vulkan)?$/i, "Tom Clancy's Rainbow Six Siege"], [/^acshadows$/i, "Assassin's Creed Shadows"], [/^acmirage$/i, "Assassin's Creed Mirage"], [/^acvalhalla$/i, "Assassin's Creed Valhalla"], [/^thecrewmotorfest$/i, 'The Crew Motorfest'], [/^thedivision2$/i, 'The Division 2'], [/^forhonor$/i, 'For Honor'], [/^ts4_x64$/i, 'The Sims 4'], [/^nfs\w*unbound$|^needforspeedunbound$/i, 'Need for Speed Unbound']];
const byPattern = (exe) => { for (const [re, n] of BY_PATTERN) if (re.test(exe)) return typeof n === 'function' ? n(exe) : n; return ''; };
const tidy = (s) => String(s || '').replace(/[®™]/g, '').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 50);

function ps(cmd) {
  return new Promise((res) => execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, timeout: 8000 }, (e, out) => res(e ? '' : String(out || '').trim())));
}

async function learn(exe) {
  if (!exe) return null;
  const key = exe.toLowerCase(), d = load();
  if (d[key] && (d[key].icon || d[key].tried > Date.now() - 864e5)) return d[key];
  const safe = exe.replace(/'/g, "''");
  const out = await ps(`$p=(Get-Process -Name '${safe}' -ErrorAction SilentlyContinue | Where-Object { $_.Path } | Select-Object -First 1).Path; if ($p) { $v=(Get-Item -LiteralPath $p).VersionInfo; Write-Output ($p + '|' + $v.ProductName + '|' + $v.FileDescription) }`);
  const [exePath = '', product = '', desc = ''] = out.split('|');
  let name = SPECIAL[key] || byPattern(key);
  if (!name) for (const c of [product, desc]) { const t = tidy(c); if (t && !GENERIC.test(t) && t.length > 1) { name = t; break; } }
  const g = { name: name || '', path: exePath, icon: '', tried: Date.now() };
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

/** Names of the games played on this PC (for the games row: yours first). */
const names = () => [...new Set(Object.values(load()).filter((g) => g.name && g.game !== false).map((g) => g.name))].slice(0, 30);
module.exports = { learn, byExe, byName, names };
