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
const BY_PATTERN = [[/^fivem/i, 'FiveM'], [/^redm/i, 'RedM'], [/^altv/i, 'alt:V'], [/^ragemp|^gta5_rage/i, 'RAGE Multiplayer'], [/^gta6|^gtavi$|^playgtavi$/i, 'Grand Theft Auto VI'], [/^gta5(_enhanced)?$|^playgtav$/i, 'Grand Theft Auto V'], [/^rdr2$/i, 'Red Dead Redemption 2'], [/^rdr$/i, 'Red Dead Redemption'], [/^gtaiv$/i, 'Grand Theft Auto IV'],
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
const NOT_GAME_EXE = /crash|report|unins|setup|redist|dxsetup|easyanticheat|^eac|battleye|^be(service|launcher)|anticheat|updater|webhelper|cefprocess|cefsubprocess|browsersubprocess|subprocess|bootstrap|prereq|launcher$|launchhelper|splash|overlay|^igo\d*$|^eagep|installer|patcher|^vc_?redist|^ue4prereq|^dotnet|^unitycrashhandler/i;
// the launchers' own folders (Steam, EA app, Epic, Battle.net, Riot Client, Ubisoft Connect, GOG, Rockstar): their windows,
// web views, splash and overlay helpers are never the game, even when they fill the screen while a game is starting
const LAUNCHER_PATH = /\\(ea desktop|origin|epic games\\launcher|epic online services|battle\.net|riot client|ubisoft connect|rockstar games\\launcher|rockstar games\\social club|overwolf|nvidia corporation|amd\\cnext|xbox game bar)\\|\\ubisoft game launcher\\(?!games\\)|\\gog galaxy\\(?!games\\)|\\steam\\(?!steamapps\\)/i;
const inGameFolder = (exePath) => !!exePath && GAME_DIR.test(exePath) && !LAUNCHER_PATH.test(exePath);
/** Seen as a game before (full screen once): it counts in a window too. */
// ---- what is a game, and what is just an app ----
// Apps that are never games, even full screen (browsers, chat, video players, launchers, editors, Windows itself…)
const APP_EXE = new RegExp('^(' + [
  'explorer', 'rewynd', 'qumrh', 'qumrh-update', 'electron', 'dwm', 'taskmgr', 'mstsc', 'notepad', 'notepad\\+\\+', 'mspaint', 'calc', 'calculatorapp', 'snippingtool', 'screenclippinghost',
  'applicationframehost', 'searchhost', 'searchapp', 'shellexperiencehost', 'startmenuexperiencehost', 'lockapp', 'textinputhost', 'systemsettings', 'control', 'mmc', 'regedit', 'cmd', 'powershell', 'pwsh', 'windowsterminal', 'wt', 'conhost',
  'chrome', 'msedge', 'msedgewebview2', 'firefox', 'brave', 'opera', 'opera_gx', 'launcher', 'vivaldi', 'arc', 'yandex', 'browser', 'iexplore', 'chromium', 'thorium', 'floorp', 'librewolf', 'waterfox', 'duckduckgo',
  'vlc', 'mpc-hc', 'mpc-hc64', 'mpc-be', 'mpc-be64', 'mpv', 'potplayer', 'potplayermini', 'potplayermini64', 'kmplayer', 'kmplayer64x', 'wmplayer', 'video\\.ui', 'microsoft\\.media\\.player', 'photos', 'microsoft\\.photos', 'itunes', 'winamp', 'aimp', 'foobar2000', 'musicbee', 'spotify', 'deezer', 'tidal', 'applemusic', 'appletv', 'netflix', 'plex', 'kodi', 'stremio', 'jellyfin', 'mediamonkey', 'smplayer', 'qq(player|music)',
  'discord', 'discordptb', 'discordcanary', 'telegram', 'whatsapp', 'signal', 'slack', 'teams', 'ms-teams', 'zoom', 'skype', 'viber', 'messenger', 'guilded', 'teamspeak', 'ts3client_win64', 'mumble', 
  'steam', 'steamwebhelper', 'steamservice', 'epicgameslauncher', 'epicwebhelper', 'battle\\.net', 'agent', 'riotclientservices', 'riotclientux', 'riotclientuxrender', 'origin', 'eadesktop', 'ealauncher', 'eabackgroundservice', 'upc', 'uplay', 'ubisoftconnect', 'galaxyclient', 'goggalaxy', 'gamebar', 'xboxpcapp', 'xboxapp', 'gamingservices', 'playnite\\.desktopapp', 'playnite\\.fullscreenapp', 'heroicgameslauncher', 'itch', 'amazongames', 'rockstarlauncher', 'launcherpatcher', 'socialclubhelper', 'minecraftlauncher', 'curseforge', 'overwolf', 'medal', 'outplayed', 'nvidia (app|share)', 'nvcontainer', 'radeonsoftware', 'amdrsserv',
  'code', 'cursor', 'devenv', 'rider64', 'idea64', 'pycharm64', 'webstorm64', 'clion64', 'studio64', 'sublime_text', 'notion', 'obsidian', 'figma', 'postman', 'githubdesktop', 'gitkraken', 'claude', 'chatgpt', 'copilot',
  'winword', 'excel', 'powerpnt', 'outlook', 'onenote', 'msaccess', 'acrord32', 'acrobat', 'sumatrapdf', 'foxitpdfreader', 'wps',
  'obs64', 'obs32', 'streamlabs obs', 'streamlabs desktop', 'xsplit', 'bandicam', 'sharex', 'lightshot', 'photoshop', 'illustrator', 'afterfx', 'adobe premiere pro', 'premiere pro', 'lightroom', 'resolve', 'vegas\\d*', 'capcut', 'filmora', 'kdenlive', 'shotcut', 'audacity', 'flstudio', 'fl64', 'ableton live.*', 'blender', 'gimp.*', 'krita', 'paint\\.net', 'canva',
  'anydesk', 'teamviewer', 'parsecd', 'rustdesk', 'moonlight', 'sunshine', 'vmware', 'vmplayer', 'virtualbox', 'virtualboxvm', 'msiafterburner', 'rtss', 'hwinfo64', 'cpuz', 'gpu-z', 'winrar', '7zfm', 'qbittorrent', 'utorrent', 'idman', 'fdm',
].join('|') + ')$', 'i');
// window kinds that belong to apps (web views, Electron, Firefox, Qt players, Windows frames, WPF, Java apps…)
const APP_CLASS = /^(Chrome_WidgetWin_\d+|Chrome_RenderWidgetHostHWND|MozillaWindowClass|MozillaDialogClass|ApplicationFrameWindow|Windows\.UI\.Core\.CoreWindow|CabinetWClass|ExploreWClass|Qt\d*(QWindow|Window)\w*|MediaPlayerClassicW|mpv|VLC.*|PotPlayer\w*|KMPlayer\w*|wxWindow\w*|HwndWrapper\[.*|SunAwtFrame|SunAwtDialog|ConsoleWindowClass|CASCADIA_HOSTING_WINDOW_CLASS|PseudoConsoleWindow|OpusApp|XLMAIN|PPTFrameClass|rctrl_renwnd32|Notepad|Notepad\+\+|TaskManagerWindow|Shell_TrayWnd|Shell_SecondaryTrayWnd|WorkerW|Progman|#32770|TeamViewer\w*|AnyDesk\w*|VirtualBox\w*|VMPlayerFrame|VMUIFrame|SDL_app_mpv|GlassWndClass-GlassWindowClass-\d+|Photoshop|OWL\.DocumentWindow|Afx:.*)$/i;
// what the program calls itself, for apps whose .exe name is unusual
const APP_PRODUCT = /(google chrome|microsoft edge|firefox|opera( gx)?( internet)? browser|^opera$|brave( browser)?|vivaldi|yandex|chromium|discord|^steam$|steam client|valve steam|vlc media player|videolan|media player|mpc-hc|potplayer|kmplayer|spotify|telegram|whatsapp|microsoft teams|zoom( workplace)?$|slack|skype|^microsoft office|microsoft® office|visual studio|^code$|obs studio|streamlabs|adobe|davinci resolve|epic games launcher|battle\.net|^ea app$|ea desktop|ubisoft connect|gog galaxy|riot client|xbox app|operating system|^windows|explorer|notepad|calculator|^photos$|netflix|youtube|twitch|anydesk|teamviewer|electron)/i;
// engines that only games use: a big window of these is a game even when it is not full screen
const GAME_CLASS = /^(UnityWndClass|UnrealWindow|SDL_app|GLFW30|LWJGL|Valve001|CryENGINE|RiotWindowClass|Godot_Engine|Engine|OgreD3D11Wnd|OgreGLWindow|Rockstar\w*|grcWindow|LaunchUnrealUEditor|TankWindowClass|SWFDEC|Respawn\w*|AnvilWindowClass|Frostbite\w*|Warframe|MapleStoryClass|League of Legends.*|PUBG.*|Diablo\w*|Blizzard\w*|Overwatch|Hearthstone|D3D Window|DirectX Window|DX\d+Window)$/i;
const SYSTEM_PATH = /\\windows\\(system32|syswow64|systemapps|immersivecontrolpanel)\\|\\windowsapps\\microsoft\.(windows|zunevideo|zunemusic|photos|gaming|xbox(app|gamingoverlay|identityprovider)|getstarted|bingnews|bingweather|todos|people|yourphone|outlookforwindows|windowscalculator)/i;
const GAME_HINT = /\\(steam|steamlibrary|epic games|riot games|rockstar games|ubisoft|ea games|xboxgames|gog games|bethesda|blizzard|battle\.net|games?)\\|\bgame\b/i;
// the player said "this is not a game" (or "this is a game") for this .exe
const userSaid = (exe) => { const g = exe && load()[exe.toLowerCase()]; return g && typeof g.user === 'boolean' ? g.user : null; };
/** Is this window a game? Apps (browsers, chat, players, launchers…) never are, even full screen. */
function isGameWindow({ exe, full, big, title, cls, path: exePath, product }) {
  if (!exe || !title) return false;
  const said = userSaid(exe); if (said !== null) return said && (full || big);
  if (APP_EXE.test(exe) || NOT_GAME_EXE.test(exe)) return false;
  if (cls && APP_CLASS.test(cls)) return false;
  if (product && APP_PRODUCT.test(product)) return false;
  if (exePath && (SYSTEM_PATH.test(exePath) || LAUNCHER_PATH.test(exePath))) return false;
  // strict: a real sign of a game is needed — a launcher library / game folder, a game engine window, a known game,
  // or a full-screen window whose folder or product says "game". Full screen on its own is not enough (videos, browsers).
  const strong = !!inLibrary(exePath) || inGameFolder(exePath) || (cls && GAME_CLASS.test(cls)) || !!(SPECIAL[exe.toLowerCase()] || byPattern(exe.toLowerCase()));
  if (strong) return full || big;
  if (big && knownGame(exe)) return true;
  return full && GAME_HINT.test(`${exePath || ''} ${product || ''}`);
}
/** 1.3.8: while "game only" is already recording, a full-screen program that is not a known app (browser, player, chat,
 *  launcher, Windows…) can be captured even if Qumrh can't tell it is a game — better than a black video. It doesn't name clips. */
function capturable({ exe, full, title, cls, path: exePath, product }) {
  if (!exe || !title || !full) return false;
  if (userSaid(exe) === false || APP_EXE.test(exe) || NOT_GAME_EXE.test(exe)) return false;
  if ((cls && APP_CLASS.test(cls)) || (product && APP_PRODUCT.test(product))) return false;
  return !(exePath && (SYSTEM_PATH.test(exePath) || LAUNCHER_PATH.test(exePath)));
}
// a game seen before counts only when it came from a game folder / a launcher library / an engine window (or the player said so)
const knownGame = (exe) => {
  const g = exe && load()[exe.toLowerCase()]; if (!g || !g.game || g.user === false) return false;
  if (g.user === true) return true;
  // apps that an older Qumrh took for a game (Windows parts, launchers, browsers…) never count again
  if (APP_EXE.test(exe) || NOT_GAME_EXE.test(exe) || (g.path && (LAUNCHER_PATH.test(g.path) || SYSTEM_PATH.test(g.path))) || (g.name && (APP_PRODUCT.test(g.name) || GENERIC.test(g.name)))) return false;
  return !!(g.strong || inLibrary(g.path) || inGameFolder(g.path));
};
const strongGame = ({ exe, cls, path: exePath }) => !(exePath && LAUNCHER_PATH.test(exePath)) && (!!inLibrary(exePath) || inGameFolder(exePath) || !!(cls && GAME_CLASS.test(cls)) || !!(exe && (SPECIAL[exe.toLowerCase()] || byPattern(exe.toLowerCase()))));
/** The player's own word: this .exe is a game (true), is not a game (false), or let Qumrh decide (null). */
function setUserGame(exe, v) {
  if (!exe) return; const k = exe.toLowerCase(), d = load(); d[k] = d[k] || { name: '', tried: 0 };
  if (v === null) delete d[k].user; else { d[k].user = !!v; if (v === false) d[k].game = false; else d[k].game = true; }
  save();
}
/** Programs Qumrh has seen as games (or the player marked), for the "detected games" list in settings. */
function detected() {
  return Object.entries(load()).filter(([, g]) => g.game || typeof g.user === 'boolean').map(([exe, g]) => ({ exe, name: byExe(exe)?.name || g.name || exe, icon: g.icon || '', user: typeof g.user === 'boolean' ? g.user : null,
    game: g.user === false ? false : !!g.game, app: !!(APP_EXE.test(exe) || NOT_GAME_EXE.test(exe) || (g.path && SYSTEM_PATH.test(g.path))) })).sort((a, b) => a.name.localeCompare(b.name));
}


// 1.5.0 programs that many different games are started with (the anti-cheat's starter, plain "Game.exe"…): their own name says nothing
// ("start_protected_game" showed as the game after a session), so the game is named by where it lives
const SHARED = /^(start_protected_game|start_protected|protected_game|startgame|start|game|gameclient|client|launcher|play|win64-shipping|win32-shipping|shipping|main|app|application|engine|default|dx11|dx12|vulkan|x64|win64)$/i;
const shared = (exe) => SHARED.test(String(exe || '').replace(/\.exe$/i, ''));
const PLAIN_DIR = /^(game|games|bin|bin32|bin64|binaries|win64|win32|wingdk|x64|x86|x86_64|release|retail|_retail_|build|builds|client|content|contents|windows|windowsnoeditor|system|live|default|dx11|dx12|exe|app|application|data|engine|shipping|common|steamapps|steamlibrary|steam|epic games|gog games|xboxgames|program files( \(x86\))?|riot games|ea games|ubisoft|users|desktop|downloads|[a-z]:)$/i;
/** The name of the game a program belongs to, from its place on the disk: the launcher's own list, the game's .exe beside it, or its folder. */
function placeName(exePath) {
  if (!exePath) return ''; const lib = inLibrary(exePath); if (lib && lib.name) return lib.name;
  const dir = path.win32.dirname(exePath); let near = '';
  try {
    for (const f of fs.readdirSync(dir)) {
      const m = /^(.+)\.exe$/i.exec(f), k = m && m[1].toLowerCase(); if (!k || SHARED.test(k) || NOT_GAME_EXE.test(k) || APP_EXE.test(k)) continue;
      const n = SPECIAL[k] || byPattern(k); if (n) return n; const g = load()[k]; if (g && g.name && g.game && !GENERIC.test(g.name)) near = g.name;
    }
  } catch {}
  if (near) return near;
  const clean = (p) => tidy(p.replace(/[_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2'));
  // the folder a launcher made for it ("…\\Epic Games\\THE FINALS\\…"), else the nearest folder with a real name
  const r = /\\(?:steamapps\\common|epic games|gog games|gog galaxy\\games|xboxgames|ea games|origin games|riot games|rockstar games|ubisoft game launcher\\games|games)\\([^\\]+)\\/i.exec(exePath); if (r && !PLAIN_DIR.test(r[1])) { const n = clean(r[1]); if (n.length > 1) return n; }
  for (const p of dir.split(/[\\/]/).filter(Boolean).reverse()) { if (PLAIN_DIR.test(p)) continue; const n = clean(p); if (n && n.length > 1) return n; }
  return '';
}
/** What to call a program on the screen: the game's name, never the name of an anti-cheat's starter. */
function label(exe, exePath) {
  const k = String(exe || '').replace(/\.exe$/i, ''), g = byExe(k), n = shared(k) ? placeName(exePath || (g && g.path)) : '';
  return n || (g && g.name && !shared(g.name) && !GENERIC.test(g.name) && g.name) || placeName(exePath || (g && g.path)) || (shared(k) ? '' : k);
}

async function learn(exe, info = {}) {
  if (!exe) return null;
  const key = exe.toLowerCase(), d = load();
  // named by its place when its own name says nothing (and named again when another game uses the same starter)
  if (d[key] && info.path && (shared(key) ? d[key].path !== info.path || shared(d[key].name) || !d[key].name : !d[key].name)) { const n = placeName(info.path); if (n && n !== d[key].name) { d[key].name = n; d[key].path = info.path; save(); } }
  const lib = info.path ? inLibrary(info.path) : null;
  const known = d[key];
  if (known && (known.icon || known.tried > Date.now() - 864e5)) {
    // the launcher's own name wins over what the .exe says (Steam: "ROB RUN", not "Shipping")
    if ((lib && lib.name && known.name !== lib.name && !SPECIAL[key] && !byPattern(key)) || (info.game && !known.game) || (info.strong && !known.strong)) { known.name = (lib && lib.name && !SPECIAL[key] && !byPattern(key)) ? lib.name : known.name; if (info.game && known.user !== false) known.game = true; if (info.strong) known.strong = true; if (lib && lib.appid) known.appid = lib.appid; save(); }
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
  if (!name || shared(key)) name = placeName(exePath) || name;
  const g = { name: name || '', path: exePath, icon: '', tried: Date.now(), ...(info.game ? { game: true } : {}), ...(info.strong ? { strong: true } : {}), ...(lib2 && lib2.appid ? { appid: lib2.appid } : {}) };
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
  for (const [k, g] of Object.entries(load())) if (g.name && g.game && g.user !== false && !APP_EXE.test(k) && !GENERIC.test(g.name)) push(g.name, g.appid);
  for (const g of LIB) push(g.name, g.appid);
  return out;
}

/** Names of the games played on this PC (for the games row: yours first). */
const names = () => [...new Set(Object.entries(load()).filter(([k, g]) => g.name && g.game && g.user !== false && !APP_EXE.test(k) && !GENERIC.test(g.name)).map(([, g]) => g.name))].slice(0, 30);
/** A picture for each game this PC knows (its own .exe icon, or its Steam art) — for the library's game filters. */
async function art() {
  await libraryReady().catch(() => {});
  const out = [], { pathToFileURL } = require('url');
  for (const g of Object.values(load())) if (g.name && (g.icon || g.appid)) out.push({ name: g.name, icon: g.icon && fs.existsSync(g.icon) ? pathToFileURL(g.icon).href : '', cover: g.appid ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${g.appid}/header.jpg` : '' });
  for (const g of LIB) if (g.appid) out.push({ name: g.name, icon: '', cover: `https://cdn.cloudflare.steamstatic.com/steam/apps/${g.appid}/header.jpg` });
  return out;
}
// 1.4.4: the game running on this PC right now (like Task Manager): every program with a window is checked, and the
// best one that is really a game wins (seen as a game before, in a launcher's library or a game folder; the biggest).
let runAt = 0, runVal = null;
async function runningGame() {
  if (Date.now() - runAt < 15000) return runVal;
  const out = await ps("Get-Process | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object { $_.ProcessName + '|' + $_.Path + '|' + $_.WorkingSet64 }");
  let best = null;
  for (const line of String(out || '').split(/\r?\n/)) {
    const [n, p, ws] = line.split('|'); if (!n) continue;
    const exe = n + '.exe';
    if (userSaid(exe) === false || APP_EXE.test(exe) || NOT_GAME_EXE.test(exe)) continue;
    if (p && (SYSTEM_PATH.test(p) || LAUNCHER_PATH.test(p))) continue;
    const lib = p ? inLibrary(p) : null, known = knownGame(exe), folder = inGameFolder(p), pat = byPattern(exe.toLowerCase());
    const score = (known ? 4 : 0) + (lib ? 3 : 0) + (pat ? 3 : 0) + (folder ? 1 : 0); if (!score) continue;
    const g = byExe(exe), name = tidy((g && g.name && !GENERIC.test(g.name) && g.name) || pat || (lib && lib.name) || '');
    if (!name) continue;
    const mem = Number(ws) || 0;
    if (!best || score > best.score || (score === best.score && mem > best.mem)) best = { exe, name, score, mem };
  }
  runAt = Date.now(); runVal = best ? { exe: best.exe, name: best.name } : null;
  return runVal;
}
module.exports = { shared, label, placeName, runningGame, capturable, art, libraryReady, LAUNCHER_PATH, learn, byExe, byName, names, library, inLibrary, inGameFolder, knownGame, NOT_GAME_EXE, local, isGameWindow, strongGame, setUserGame, detected };
