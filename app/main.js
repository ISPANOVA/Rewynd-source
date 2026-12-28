// Qumrh — main process
const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, dialog, shell, clipboard, screen, nativeImage, desktopCapturer, Notification, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

// ---- keep it light ----
app.commandLine.appendSwitch('disable-features', 'SpareRendererForSitePerProcess,HardwareMediaKeyHandling,MediaSessionService,Translate,MediaRouter,DialMediaRouteProvider,OptimizationHints,AutofillServerCommunication,CertificateTransparencyComponentUpdater,BackForwardCache');
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=128');
// (hardware acceleration stays ON: without it Windows drew the see-through notice with a dark box behind it)
app.commandLine.appendSwitch('renderer-process-limit', '2');
// Some GPU/driver combos show clips as a black screen with hardware decoding; software decoding is reliable.
app.commandLine.appendSwitch('disable-accelerated-video-decode');
app.setAppUserModelId('com.rewynd.app');
// the app was renamed (Rewynd -> Qumrh): its data stays in the same folder, so settings, the sign-in and the library carry over
try { app.setPath('userData', path.join(app.getPath('appData'), 'Rewynd')); } catch {}

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

// ---- security: Qumrh's windows only ever show Qumrh's own files ----
const ownFrame = (e) => { try { const u = e && e.senderFrame && e.senderFrame.url; return typeof u === 'string' && u.startsWith('file:'); } catch { return false; } };
const openSafe = (url) => { const u = String(url || ''); if (/^(https?:|mailto:|discord:)/i.test(u)) return shell.openExternal(u); };
app.on('web-contents-created', (_e, wc) => {
  wc.on('will-navigate', (ev, url) => { if (!String(url).startsWith('file:')) { ev.preventDefault(); openSafe(url); } });
  wc.on('will-attach-webview', (ev) => ev.preventDefault());
  wc.setWindowOpenHandler(({ url }) => { openSafe(url); return { action: 'deny' }; });
});

const bin = require('./src/bin');
const settings = require('./src/settings');
const recorder = require('./src/recorder');
const games = require('./src/games');
const kills = require('./src/kills');
const presence = require('./src/presence');
const direct = require('./src/direct');
const pro = require('./src/pro');
const library = require('./src/library');
const share = require('./src/share');
const community = require('./src/community');
const voice = require('./src/voice');
const updater = require('./src/updater');
const phone = require('./src/phone');
const remote = require('./src/remote');
const move = require('./src/move'); // 1.3.9 the move to the Microsoft Store version
// Microsoft Store build: the Store signs, installs and updates the app, so Qumrh's own updater stays off there
const STORE = !!process.windowsStore;

let win = null, tray = null, pendingUpdate = null;
const send = (ch, data) => { if (ch === 'status') require('./src/remote').tell(); if (win && !win.isDestroyed()) win.webContents.send(ch, data); };
const icon = () => path.join(__dirname, 'assets', 'icon.png');

// while the start screen is up, the main window loads hidden behind it and appears the moment the start screen goes
let showHeld = null;
function createWindow() {
  if (win && !win.isDestroyed()) { if (!showHeld) { win.show(); win.focus(); } return; }
  const wa = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(1600, wa.width), height: Math.min(960, wa.height), minWidth: 1100, minHeight: 680,
    frame: false, backgroundColor: '#2b2d31', show: false, icon: icon(), title: 'Qumrh',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: true }
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  const reveal = () => { if (win && !win.isDestroyed()) { win.maximize(); win.show(); } }; // opens big
  win.once('ready-to-show', () => { if (showHeld) showHeld.then(reveal); else reveal(); });
  win.on('closed', () => { require('./src/usage').stop(); win = null; trimSoon(); }); // window is destroyed when closed -> its RAM is released; app stays in tray
  win.on('minimize', trimSoon); // (the pictures kept on the drive stay there: emptying them meant downloading and writing them all again)
  win.webContents.setWindowOpenHandler(({ url }) => { openSafe(url); return { action: 'deny' }; });
  win.on('enter-full-screen', () => send('fullscreen', true));
  win.on('leave-full-screen', () => send('fullscreen', false));
}

// ---- memory ----
// 1.4.7: once each time Qumrh goes to the background (minimised, closed to the tray, or another window in front for a
// minute), what its processes are not using goes back to Windows, and once more for the recording engine shortly after it
// starts (what it needed only to start). It used to be done again every 3 minutes, for hours: each time Windows had to put
// the same pages away and bring them back a moment later.
let trimmed = false, trimT = null;
const inBack = () => !win || win.isDestroyed() || win.isMinimized() || !win.isVisible();
function trimPids(pids) {
  if (process.platform !== 'win32' || !pids.length || !bin.has(bin.audioHelper())) return;
  try { const p = bin.start(bin.audioHelper(), ['trim', ...pids.map(String)], { priority: 10 }); p.on('error', () => {}); setTimeout(() => { try { p.kill(); } catch {} }, 10000); } catch {}
}
function trimMem() {
  if (trimmed || (!inBack() && win.isFocused())) return;
  trimmed = true;
  const pids = new Set(), shown = !inBack(); let page = 0; // a page still on the screen keeps its memory (moving the mouse over it must stay smooth)
  try { if (shown) page = win.webContents.getOSProcessId(); } catch {}
  try { for (const x of app.getAppMetrics()) if (x.pid && x.pid !== page && !(shown && x.type === 'GPU')) pids.add(x.pid); } catch {}
  try { if (fgWatch && fgWatch.pid) pids.add(fgWatch.pid); if (keyHelper && keyHelper.pid) pids.add(keyHelper.pid); } catch {}
  try { const e = recorder.engineProc; if (e && e.pid && recorder.ready && !recorder.saving) pids.add(e.pid); } catch {}
  trimPids([...pids]);
}
const trimSoon = () => { clearTimeout(trimT); trimT = setTimeout(trimMem, inBack() ? 5000 : 60e3); };
app.on('browser-window-blur', trimSoon);
app.on('browser-window-focus', (e, w) => { if (w !== win) return; clearTimeout(trimT); trimmed = false; });
let trimEng = null;
recorder.on('status', (st) => { const e = recorder.engineProc; if (!recorder.ready || !e || !e.pid || trimEng === e) return; trimEng = e; setTimeout(() => { if (recorder.engineProc === e && recorder.ready) trimPids([e.pid]); }, 45e3); });

// ---- toast (small overlay that appears over games) ----
// One window is created once and reused, so the notice appears instantly.
let toastWin = null, toastTimer = null, toastReady = null, toastUsed = Date.now();
// 1.4.3: when no game is open and no notice came for 5 minutes, the notice window is closed (its memory goes back to
// the PC); it opens again by itself, and as soon as a game starts, so the notices in a game stay instant
setInterval(() => { if (toastWin && !toastWin.isDestroyed() && !toastWin.isVisible() && !play && Date.now() - toastUsed > 5 * 60e3) { try { toastWin.destroy(); } catch {} toastWin = null; } }, 60e3);
const TW = 400, TH = 260; // room for the shortcuts list (the window lets every click through)
let toastTop = null;
// a short buzz on the game controller (felt even when a game hides everything on screen)
const BUZZ = { clip: [40000, '110,90,110'], shot: [30000, '70'], rec: [45000, '260'], err: [50000, '300,120,300'] };
function buzz(type) {
  const b = BUZZ[type] || BUZZ.clip;
  if (!bin.has(bin.audioHelper())) return;
  try { const p = bin.start(bin.audioHelper(), ['rumble', String(b[0]), b[1]], { priority: 5 }); p.on('error', () => {}); setTimeout(() => { try { p.kill(); } catch {} }, 4000); } catch {}
}
// The notice goes on the screen the game is on (the one with the mouse), in the corner the user picked.
function placeToast(t) {
  try {
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds, c = settings.load().overlayCorner || 'tr';
    const x = c.endsWith('l') ? d.x + 8 : d.x + d.width - TW - 8, y = c.startsWith('b') ? d.y + d.height - TH - 48 : d.y + 8;
    t.setBounds({ x, y, width: TW, height: TH });
  } catch {}
}
// Qumrh's own small windows over a game are left out of the game's recording (the engine records what the screen shows; needs Windows 10 2004+)
function keepOut(w) { try { if (w && !w.isDestroyed() && Number(require('os').release().split('.')[2]) >= 19041) w.setContentProtection(recorder.running && recorder.liveScreen == null); } catch {} }
recorder.on('status', () => { try { for (const w of [toastWin, ovWin, replayWin]) keepOut(w); } catch {} });
function toastWindow() {
  if (toastWin && !toastWin.isDestroyed()) return toastWin;
  toastWin = new BrowserWindow({ width: TW, height: TH, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false,
    alwaysOnTop: true, skipTaskbar: true, focusable: false, show: false, hasShadow: false, thickFrame: false, roundedCorners: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
  toastWin.setAlwaysOnTop(true, 'screen-saver');
  toastWin.setIgnoreMouseEvents(true); keepOut(toastWin);
  toastReady = toastWin.loadFile(path.join(__dirname, 'renderer', 'toast.html')).catch(() => {}); // loaded ONCE, reused
  return toastWin;
}
// sound: false = silent, true = the kind's own sound, or a save type: 'clip' | 'shot' | 'rec'
function toast(title, sub = '', kind = 'ok', sound = true) {
  const s = settings.load(); toastUsed = Date.now();
  const t = toastWindow();
  const type = typeof sound === 'string' ? sound : kind === 'err' ? 'err' : kind === 'rec' ? 'rec' : 'clip';
  const snd = s.soundCue && sound ? (kind === 'err' ? 'err' : (s.sounds || {})[type] || 'chime') : 'off';
  const p = JSON.stringify({ title, sub, kind, lang: s.language, snd, corner: s.overlayCorner || 'tr', theme: s.theme || 'gold' });
  if (s.vibrate !== false && sound) buzz(kind === 'err' ? 'err' : type);
  const go = () => {
    if (t.isDestroyed()) return;
    t.webContents.executeJavaScript(`window.rwShow(${p})`).catch(() => {});
    if (!t.isVisible()) { placeToast(t); t.showInactive(); }
    // stay above full-screen games (borderless / windowed full screen): ask again every time
    t.setAlwaysOnTop(true, 'screen-saver', 1); t.moveTop();
    // some games push themselves back on top while running: keep the notice above them for as long as it shows
    clearInterval(toastTop); toastTop = setInterval(() => { if (t.isDestroyed() || !t.isVisible()) return clearInterval(toastTop); t.setAlwaysOnTop(true, 'screen-saver', 1); t.moveTop(); }, 400);
  };
  if (t.webContents.isLoading()) toastReady.then(go); else go();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { if (!t.isDestroyed()) t.hide(); }, kind === 'busy' ? 60000 : kind === 'hint' ? 7300 : 3300);
}

// how gently a clip is written: only while Qumrh itself is in front (someone is waiting for it) may it go faster
recorder.quiet = () => !(win && !win.isDestroyed() && win.isFocused());

const L = (ar, en) => (settings.load().language === 'ar' ? ar : en);
const arDur = (s)=>{if(s%60===0){const m=s/60;return m===1?'دقيقة':m===2?'دقيقتين':m<=10?m+' دقائق':m+' دقيقة';}if(s<60)return s===1?'ثانية':s===2?'ثانيتين':s<=10?s+' ثوانٍ':s+' ثانية';return (s/60).toFixed(1).replace('.0','')+' دقيقة';};
const enDur = (s)=>s%60===0?(s/60)+' min':s<60?s+' s':(s/60).toFixed(1)+' min';
const fmtDur = (sec) => L(arDur(Number(sec) || 0), enDur(Number(sec) || 0));

// 1.4.7: a key pressed in the first seconds after Qumrh opens (or while the replay starts again with new settings) said
// "Instant replay is off" although it was on its way. Now it says what is really happening, and the clip is saved as soon
// as there is something to save.
let offByHand = false, soonBusy = null;
const untilBuffered = async () => { for (let i = 0; i < 40 && recorder.running && recorder.bufferedSeconds() < 4; i++) await new Promise((r) => setTimeout(r, 200)); };
function replaySoon() {
  if (soonBusy) return soonBusy.then(() => false); // pressed again while waiting: the first press is already being looked after
  soonBusy = (async () => {
    if (!signedIn()) { toast(L('سجّل الدخول أولًا', 'Sign in first'), L('افتح Qumrh لتبدأ', 'Open Qumrh to get started'), 'err'); return false; }
    const waiting = gamesOnly() && !manualOn && !play && !recorder.coming;
    if (offByHand && !recorder.coming) { toast(L('التسجيل في الخلفية متوقف', 'Instant replay is off'), L('شغّله من Qumrh', 'Turn it on in Qumrh'), 'err'); return false; }
    if (!waiting) toast(L('التسجيل يبدأ الآن…', 'Recording is starting…'), L('ستُحفظ اللقطة بعد لحظة', 'Your clip is saved in a moment'), 'busy', false);
    if (!recorder.coming && !recorder.running && !gamesOnly()) recorder.start().catch(() => {});
    for (let i = 0; i < (waiting ? 25 : 100) && !(recorder.running && recorder.ready); i++) await new Promise((r) => setTimeout(r, 200)); // a game just opened is seen within two seconds
    if (!(recorder.running && recorder.ready)) {
      if (waiting) toast(L('بانتظار لعبة', 'Waiting for a game'), L('يبدأ التسجيل وحده عندما تفتح لعبة', 'Recording starts by itself when a game opens'), 'ok', false);
      else toast(L('التسجيل في الخلفية متوقف', 'Instant replay is off'), '', 'err');
      return false;
    }
    await untilBuffered(); return recorder.running;
  })().finally(() => { soonBusy = null; });
  return soonBusy;
}

// The same trigger fired again quickly (phrase said twice, key held) = one clip only.
let lastTrigger = { key: '', at: 0 }, voiceBusyUntil = 0;
async function saveClip(seconds, source, phrase, monitor = 'all', opts = {}) {
  const key = source + ':' + (phrase || seconds) + ':' + monitor;
  const cool = Math.max(6, settings.load().cooldownSeconds || 6) * 1000;
  const now = Date.now();
  if (source === 'voice' && now < voiceBusyUntil) return;            // phrase said again: one clip only
  if (now - lastTrigger.at < cool && lastTrigger.key === key) return; // (another clip still being written is no reason to lose this one: it waits for its turn)
  lastTrigger = { key, at: now }; // before any waiting: pressed twice while it is starting is still one clip
  if (recorder.coming || !recorder.running) { if (!(await replaySoon())) { lastTrigger = { key: '', at: 0 }; return; } }
  else if (Date.now() - (recorder.startedAt || 0) < 10000 && recorder.bufferedSeconds() < 2) await untilBuffered();
  if (source === 'voice') voiceBusyUntil = now + 600000;             // blocked until this save is done (+ cooldown below)
  // The moment is already safe on disk, so say so at once; the file is put together quietly in the background.
  // the length the clip will really have: never more than the replay holds (a replay that started 40 s ago gives 40 s, not "5 minutes")
  const shown = Math.max(1, Math.min(seconds, recorder.bufferedSeconds(opts.endAt ? (Date.now() - opts.endAt) / 1000 : opts.skipEnd || 0, !!opts.whole) || seconds));
  toast(L('تم التقاط اللقطة', 'Clip captured'), `${fmtDur(shown)}${phrase ? ` · «${phrase}»` : ''}`, 'ok', 'clip');
  try {
    const files = await recorder.saveClip(seconds, source, monitor, opts);
    if (files.length && play) session.clips += files.length; // counted for the recap when the game closes
    if (files.length && win && !win.isDestroyed() && !win.isFocused()) { win.flashFrame(true); setTimeout(() => { try { win.flashFrame(false); } catch {} }, 1800); } // the taskbar icon lights up for a moment
    if (!files.length) toast(L('لا جديد منذ آخر لقطة', 'Nothing new since the last clip'), '', 'ok', false);
    return files;
  } catch (e) { toast(L('تعذّر الحفظ', 'Could not save'), String(e.message || e).slice(0, 60), 'err'); crashNote('save', (e && e.message) || e); }
  finally { if (source === 'voice') voiceBusyUntil = Date.now() + Math.max(cool, 10000); }
}

// ---- hotkeys ----
// Heard two ways that cover each other : Windows' own hotkeys, AND a tiny helper that looks at the
// keys every 25 ms, so a key another app also uses (NVIDIA overlay uses Alt+F10 / Alt+F9) still works. One press = one action.
const VK = { Backspace: 8, Space: 32, PageUp: 33, PageDown: 34, End: 35, Home: 36, Left: 37, Up: 38, Right: 39, Down: 40, PrintScreen: 44, Insert: 45, Delete: 46,
  Pause: 19, Scrolllock: 145, '`': 192, '-': 189, '=': 187 };
const PAD = { Up: 0x1, Down: 0x2, Left: 0x4, Right: 0x8, Start: 0x10, Back: 0x20, LS: 0x40, RS: 0x80, LB: 0x100, RB: 0x200, LT: 0x400, RT: 0x800, A: 0x1000, B: 0x2000, X: 0x4000, Y: 0x8000 };
const isSpecial = (a) => /^Pad\+|(^|\+)Mouse[345]$/.test(String(a || '')); // heard only by the helper (Windows hotkeys can't take these)
function accelToVk(accel) {
  if (/^Pad\+/.test(accel || '')) { const m = accel.split('+').slice(1).reduce((x, b) => x | (PAD[b] || 0), 0); return m ? `${0x10000 + m},0` : null; }
  const parts = String(accel || '').split('+'); const key = parts.pop(); let mods = 0;
  for (const m of parts) mods |= { Ctrl: 1, CommandOrControl: 1, Control: 1, Alt: 2, Shift: 4, Super: 8, Meta: 8 }[m] || 0;
  let vk = VK[key];
  if (!vk && /^[A-Z]$/i.test(key)) vk = key.toUpperCase().charCodeAt(0);
  else if (!vk && /^\d$/.test(key)) vk = 48 + Number(key);
  else if (!vk && /^F(\d{1,2})$/.test(key)) vk = 111 + Number(key.slice(1));
  else if (!vk && /^num(\d)$/.test(key)) vk = 96 + Number(key.slice(3));
  else if (!vk && /^Mouse[345]$/.test(key)) vk = { Mouse3: 4, Mouse4: 5, Mouse5: 6 }[key];
  return vk ? `${vk},${mods}` : null;
}
let keyHelper = null, hotkeyActions = {}, lastKeyAt = {};
// 1.4.7 "keys on the video": the same helper notes the game keys, only while it is turned on, the recorder runs and a game is in front
const inputs = require('./src/inputs');
inputs.need(() => Math.min(recorder.rec ? recorder.rec.since : Infinity, Date.now() - ((settings.load().bufferSeconds || 600) + 60) * 1000));
let inputsOn = false, gameFront = false;
function inputsSync() {
  const s = settings.load(), want = !!(s.inputKeys && gameFront && recorder.running);
  if (!s.inputKeys && inputs.size()) inputs.clear();
  if (want === inputsOn || !keyHelper) return; inputsOn = want;
  try { keyHelper.stdin.write(want ? 'rec 1\n' : 'rec 0\n'); } catch {}
}
function fireHotkey(id) {
  const now = Date.now();
  if (now - (lastKeyAt[id] || 0) < 400) return; // both ways heard the same press
  lastKeyAt[id] = now;
  const fn = hotkeyActions[id]; if (fn) fn();
}
function startKeyHelper(list) {
  if (keyHelper) { const k = keyHelper; keyHelper = null; try { k.kill(); } catch {} }
  const args = list.map(([id, accel]) => { const v = accelToVk(accel); return v ? `${id}=${v}` : null; }).filter(Boolean);
  if ((!args.length && !settings.load().inputKeys) || !bin.has(bin.audioHelper())) return;
  const p = bin.start(bin.audioHelper(), ['keys', ...args], { priority: 5 });
  keyHelper = p;
  let buf = '';
  p.stdout.on('data', (d) => { buf += d.toString(); let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line.startsWith('KEY ')) fireHotkey(line.slice(4)); else if (line.startsWith('IN ')) inputs.line(line); } });
  p.stdin.on('error', () => {}); inputsOn = false; inputsSync();
  p.on('close', () => { if (keyHelper === p) { keyHelper = null; setTimeout(registerHotkeys, 3000); } });
}
let moveLocked = false; // 1.3.12: the website version is locked until it moves to the Microsoft Store
function registerHotkeys() {
  if (moveLocked) { globalShortcut.unregisterAll(); return; }
  globalShortcut.unregisterAll();
  const s = settings.load(); const shared = [];
  hotkeyActions = {}; const list = [];
  const add = (id, accel, fn) => {
    if (!accel) return;
    hotkeyActions[id] = fn; list.push([id, accel]);
    if (isSpecial(accel)) return;
    try { if (!globalShortcut.register(accel, () => fireHotkey(id))) shared.push(accel); } catch { shared.push(accel); }
  };
  s.hotkeys.forEach((h, i) => add('h' + i, h.accel, () => saveClip(h.seconds, 'hotkey', null, h.monitor ?? 'all')));
  add('rec', s.recordHotkey, toggleRecording);
  add('screen', s.screenHotkey, () => { const n = recorder.displays().length; if (recorder.liveScreen != null && n > 1) switchScreen((recorder.liveScreen + 1) % n); });
  add('shot', s.screenshotHotkey, takeShot);
  add('region', s.regionHotkey, regionShot);
  add('overlay', s.overlayHotkey, toggleOverlay);
  add('mark', s.markHotkey, addMarker);
  add('replay', s.replayHotkey, toggleReplay);
  add('undo', UNDO_KEY, () => { if (undoVoice) undoLastVoice(); });
  startKeyHelper(list);
  return shared; // these still work (heard by the key helper); another app reacts to them too
}

async function takeShot() {
  try {
    const out = await recorder.screenshot();
    // copied at once, ready for Ctrl+V anywhere (Discord, WhatsApp, Paint…)
    let copied = false; try { const im = nativeImage.createFromPath(out); if (!im.isEmpty()) { clipboard.writeImage(im); copied = true; } } catch {}
    toast(L('تم حفظ لقطة الشاشة', 'Screenshot saved'), copied ? L('نُسخت — الصقها في أي مكان', 'Copied — paste it anywhere') : '', 'ok', 'shot');
  }
  catch { toast(L('تعذّرت لقطة الشاشة', 'Screenshot failed'), '', 'err'); }
}
// ---- pick a part of the screen (like ShareX): saved in the library AND copied, ready for Ctrl+V ----
let snipWin = null, snipImg = null;
async function regionShot() {
  if (snipWin) return; fgSay('mark');
  try {
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) } });
    const src = sources.find((x) => String(x.display_id) === String(d.id)) || sources[0];
    if (!src || src.thumbnail.isEmpty()) throw new Error('no picture');
    snipImg = src.thumbnail;
    const tmp = path.join(app.getPath('temp'), 'rewynd-snip.png');
    fs.writeFileSync(tmp, snipImg.toPNG());
    snipWin = new BrowserWindow({ x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height, frame: false, resizable: false, movable: false, skipTaskbar: true,
      alwaysOnTop: true, show: false, backgroundColor: '#000000', hasShadow: false, thickFrame: false, roundedCorners: false,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false } });
    snipWin.setAlwaysOnTop(true, 'screen-saver', 1);
    snipWin.on('closed', () => { snipWin = null; });
    snipWin.on('blur', () => { if (snipWin) snipWin.close(); });
    await snipWin.loadFile(path.join(__dirname, 'renderer', 'snip.html'), { query: { img: pathToFileURL(tmp).href + '?t=' + Date.now(), lang: settings.load().language } });
    snipWin.setBounds(d.bounds); snipWin.show(); snipWin.focus();
  } catch (e) { if (snipWin) try { snipWin.close(); } catch {} toast(L('تعذّرت لقطة الشاشة', 'Screenshot failed'), '', 'err'); }
}
const snipBye = () => { const w = snipWin; if (w) giveBack(w, () => { try { w.close(); } catch {} }); };
async function snipDone(r) {
  const img = snipImg; snipImg = null; snipBye();
  if (!img || !r || r.w < 0.004 || r.h < 0.004) return;
  const sz = img.getSize();
  const cut = img.crop({ x: Math.round(r.x * sz.width), y: Math.round(r.y * sz.height), width: Math.max(1, Math.round(r.w * sz.width)), height: Math.max(1, Math.round(r.h * sz.height)) });
  clipboard.writeImage(cut);
  const s = settings.load(); fs.mkdirSync(s.clipsDir, { recursive: true });
  const out = path.join(s.clipsDir, `Screenshot ${recorder.stamp()}.png`);
  fs.writeFileSync(out, cut.toPNG());
  const e = await library.register({ file: out, game: 'Screenshots', source: 'screenshot' });
  send('clip', withUrl({ ...e, file: e.file || out })); phone.changed();
  toast(L('تم حفظ لقطة الشاشة', 'Screenshot saved'), L('نُسخت — الصقها في أي مكان', 'Copied — paste it anywhere'), 'ok', 'shot');
}

// ---- quick menu over the game (one key opens it anywhere) ----
let ovWin = null;
let ovOpen = false;
let ovAt = 0; // when it was opened: a clip saved from it ends there
function makeOverlay(d) {
  ovWin = new BrowserWindow({ x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height, frame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, movable: false, skipTaskbar: true, alwaysOnTop: true, show: false, hasShadow: false, thickFrame: false, roundedCorners: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } }); keepOut(ovWin);
  ovWin.on('blur', () => { if (ovOpen) hideOverlay(); });
  return ovWin.loadFile(path.join(__dirname, 'renderer', 'overlay.html')).catch(() => {});
}
// 1.4.7: the menu over the game is made when it is opened, and closed again two quiet minutes later. (A hidden window as
// big as the screen used to wait behind every game: about 60 MB of memory and more on the graphics card.)
let ovUsed = 0;
setInterval(() => { if (ovWin && !ovWin.isDestroyed() && !ovOpen && Date.now() - ovUsed > 2 * 60e3) { try { ovWin.destroy(); } catch {} ovWin = null; } }, 60e3);
function hideOverlay() { // animate out first, then hide
  if (!ovWin || ovWin.isDestroyed()) return; ovOpen = false; ovUsed = Date.now(); recorder.holdTill = 0;
  ovWin.webContents.executeJavaScript('window.rwClose && window.rwClose()').catch(() => { try { ovWin.hide(); } catch {} });
}
// ---- markers: one key during play drops a point on the timeline of the clip that will contain it ----
let MARKS = [];
function addMarker() {
  if (!recorder.running && !recorder.coming) { toast(L('التسجيل في الخلفية متوقف', 'Instant replay is off'), '', 'err'); return; }
  const now = Date.now(); MARKS = MARKS.filter((m) => now - m < 3 * 3600e3); MARKS.push(now);
  toast(L('وُضعت علامة', 'Marker added'), L('ستجدها على شريط المحرّر', "You'll find it on the editor timeline"), 'ok', false);
}
function markersFor(c, e) {
  const end = c.endAt || Date.now(), dur = e.duration || c.seconds || 0, start = c.startAt || end - dur * 1000;
  return MARKS.filter((m) => m >= start - 500 && m <= end + 1500).map((m) => +Math.max(0, Math.min(dur, (m - start) / 1000)).toFixed(2));
}

// ---- kills → clips by themselves (Counter-Strike 2 and League of Legends tell this PC when the player gets a kill) ----
// Kills close together are ONE clip (a double kill, a clutch, an ace): it is saved a few seconds after the last one,
// with some seconds before the first, and every kill is a marker on the editor timeline.
let killBurst = null;
function startKills() {
  if (settings.load().autoKills === false) return;
  let token = settings.load().killsToken; if (!token) { token = require('crypto').randomBytes(12).toString('hex'); settings.save({ killsToken: token }); }
  games.libraryReady().then((lib) => kills.start({ lib, token })).catch(() => kills.start({ lib: [], token }));
}
kills.on('log', (m) => recorder.emit('log', m));
kills.on('kill', (k) => {
  if (settings.load().autoKills === false || !recorder.running) return;
  const now = Date.now(); MARKS = MARKS.filter((m) => now - m < 3 * 3600e3); MARKS.push(now);
  if (play) session.kills = (session.kills || 0) + k.n;
  recorder.emit('log', `kills: ${k.game} +${k.n}${k.big ? ' ' + k.big : ''}`);
  if (!killBurst) killBurst = { first: now, n: 0, big: '', quiet: true, tries: 0 };
  const b = killBurst; b.n += k.n; b.quiet = b.quiet && !!k.quiet; if (k.big === 'ace' || (k.big && !b.big)) b.big = k.big;
  clearTimeout(b.t); b.t = setTimeout(fireKills, now - b.first > 20e3 ? 0 : 4500);
});
async function fireKills() {
  const b = killBurst; if (!b) return;
  killBurst = null;
  if (b.quiet && b.n < 2) return; // warm-up and deathmatch: only several kills together
  const secs = Math.min(60, Math.ceil((Date.now() - b.first) / 1000) + Math.max(5, Number(settings.load().killsBefore) || 10));
  const n = b.n, label = b.big === 'ace' ? L('إيس!', 'Ace!') : n === 1 ? L('قتلة', 'Kill') : n === 2 ? L('قتلتين', 'Double kill') : L(`${n} قتلات`, `${n} kills`);
  lastTrigger = { key: '', at: 0 }; // each burst is its own moment: never swallowed by the cooldown of the one before
  await saveClip(secs, 'kill', label, 'all');
}

// ---- replay the last clip over the game, without leaving it ----
let replayWin = null;
async function toggleReplay() {
  if (replayWin && !replayWin.isDestroyed()) { replayWin.close(); return; }
  const last = (await library.list().catch(() => [])).find((c) => c.type === 'video');
  if (!last) { toast(L('لا توجد لقطات بعد', 'No clips yet'), '', 'err'); return; }
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()), wa = d.workArea;
  const w = Math.round(Math.min(640, wa.width * 0.34)), h = Math.round(w * 9 / 16) + 34, m = 24;
  const corner = settings.load().overlayCorner || 'tr';
  const x = corner.includes('l') ? wa.x + m : wa.x + wa.width - w - m, y = corner.includes('b') ? wa.y + wa.height - h - m : wa.y + m;
  replayWin = new BrowserWindow({ x, y, width: w, height: h, frame: false, resizable: false, movable: true, skipTaskbar: true, focusable: false, alwaysOnTop: true, show: false,
    backgroundColor: '#000000', hasShadow: true, roundedCorners: true, webPreferences: { contextIsolation: true, nodeIntegration: false, autoplayPolicy: 'no-user-gesture-required' } });
  replayWin.setAlwaysOnTop(true, 'screen-saver', 2); keepOut(replayWin);
  replayWin.on('closed', () => { replayWin = null; });
  const s = settings.load();
  await replayWin.loadFile(path.join(__dirname, 'renderer', 'replay.html'), { query: { src: pathToFileURL(last.file).href, name: last.name.replace(/\.mp4$/i, ''), key: s.replayHotkey || '', lang: s.language, theme: s.theme || 'rewynd' } });
  replayWin.showInactive();
}

// ---- low disk space: say so once (per hour) with a way to free space ----
let diskWarnedAt = 0;
function checkDisk() {
  const s = settings.load(), dk = library.disk(); if (!dk || !s.diskWarnGB) return;
  if (dk.free > s.diskWarnGB * 1024 ** 3 || Date.now() - diskWarnedAt < 3600e3) return;
  diskWarnedAt = Date.now();
  toast(L('المساحة على وشك النفاد', 'Running out of space'), L(`باقٍ ${(dk.free / 1024 ** 3).toFixed(1)} GB — افتح Qumrh لتفريغ مساحة`, `${(dk.free / 1024 ** 3).toFixed(1)} GB left — open Qumrh to free space`), 'err', false);
  send('disk-low', dk);
}

// the keyboard goes back to the game when one of Qumrh's windows over it closes: Windows leaves it nowhere, and the game needed a click
const fgSay = (x) => { try { if (fgWatch && fgWatch.stdin.writable) fgWatch.stdin.write(x + '\n'); } catch {} };
function giveBack(w, then) { if (w && !w.isDestroyed() && w.isFocused() && fgWatch) { fgSay('back'); setTimeout(then, 90); } else then(); }
function toggleOverlay() {
  if (ovWin && !ovWin.isDestroyed() && ovWin.isVisible() && ovOpen) { hideOverlay(); return; }
  fgSay('mark');
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  if (!ovWin || ovWin.isDestroyed()) makeOverlay(d).then(() => showOverlay(d));
  else if (ovWin.webContents.isLoading()) ovWin.webContents.once('did-finish-load', () => showOverlay(d));
  else showOverlay(d);
}
function showOverlay(d) {
  if (!ovWin || ovWin.isDestroyed()) return;
  ovOpen = true; ovUsed = ovAt = Date.now(); recorder.holdTill = ovAt + 3 * 60e3; // what the menu shows can still be saved while it is open
  ovWin.setBounds(d.bounds); ovWin.setAlwaysOnTop(true, 'screen-saver', 1);
  ovWin.show(); ovWin.focus(); ovWin.moveTop();
  recorder.emit('log', 'quick menu opened');
  ovWin.webContents.executeJavaScript('window.rwOpen && window.rwOpen()').catch(() => {});
}

// ---- record only while a game runs (default): no game = nothing captured, nothing encoded, ~0% GPU ----
let gameRun = null;      // exe of the game we started recording for
let manualOn = false;    // the person started the replay by hand: never stop it on our own
// the source picker decides it: "Game only" waits for a game, "Whole screen" / a window keep the replay rolling all the time
const gamesOnly = () => (settings.load().captureMode || 'game') === 'game';
// Qumrh needs an account: nothing records until the person signs in
const signedIn = () => !!settings.load().socialToken;
function exeAlive(exe) {
  return new Promise((res) => require('child_process').execFile('tasklist', ['/FI', `IMAGENAME eq ${exe}.exe`, '/NH', '/FO', 'CSV'], { windowsHide: true, timeout: 10000 }, (e, out) => res(!e && new RegExp('"' + exe.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.exe"', 'i').test(out || ''))));
}
// every program running now (lower-case names, no ".exe"), or null when Windows could not say: never read as "the game closed"
function runningExes() {
  return new Promise((res) => require('child_process').execFile('tasklist', ['/NH', '/FO', 'CSV'], { windowsHide: true, timeout: 10000, maxBuffer: 16 << 20 }, (e, out) => {
    if (e || !out) return res(null);
    const set = new Set(); for (const m of String(out).matchAll(/^"([^"]+?)(?:\.exe)?",/gim)) set.add(m[1].toLowerCase());
    res(set.size > 10 ? set : null); // a list with almost nothing in it is a failed answer, not "everything closed"
  }));
}
let pausedForBattery = false; // instant replay rests because the laptop is unplugged (setting "pause on battery")
const onBattery = () => { try { return !!settings.load().pauseOnBattery && powerMonitor.isOnBatteryPower(); } catch { return false; } };
// one play session: from the game opening to it closing (for the recap)
const session = { exe: '', clips: 0, since: 0 };
// every session that was really played is kept (the last 200): the session page and the monthly recap are built from them
const SESS_FILE = () => path.join(app.getPath('userData'), 'sessions.json');
// (a session kept under the name of an anti-cheat's starter gets its game's name)
function sessionsLoad() { try { const a = JSON.parse(fs.readFileSync(SESS_FILE(), 'utf8')); return Array.isArray(a) ? a.map((x) => (x && games.shared(x.game) ? { ...x, game: games.label(x.exe) || L('لعبة', 'A game') } : x)) : []; } catch { return []; } }
function sessionKeep(rec) { const a = sessionsLoad().filter((x) => x.id !== rec.id); a.unshift(rec); try { fs.writeFileSync(SESS_FILE(), JSON.stringify(a.slice(0, 200))); } catch {} }
// the game closed: "3 clips from ROB RUN" — a click opens that session's page (its clips, how long it was played)
function sessionRecap(played, ses) {
  const n = ses.clips, exe = ses.exe, since = ses.since, mins = Math.round((Date.now() - since) / 60000);
  if (!exe || played < MIN_PLAY) return;
  const rec = { id: since.toString(36), game: games.label(exe, ses.path) || L('لعبة', 'A game'), exe, start: since, end: Date.now(), played: Math.round(played / 1000), clips: n, kills: ses.kills || 0 };
  sessionKeep(rec); send('session-end', rec); remote.changed();
  if (!n || !Notification.isSupported() || settings.load().desktopNotes === false) return;
  const name = rec.game;
  const nt = new Notification({ title: L(`${n} ${n === 1 ? 'لقطة' : n === 2 ? 'لقطتان' : n <= 10 ? 'لقطات' : 'لقطة'} من ${name}`, `${n} clip${n === 1 ? '' : 's'} from ${name}`), body: L(`في جلسة مدتها ${mins} دقيقة — اضغط لمشاهدتها`, `From a ${mins}-minute session — click to watch them`), icon: icon(), silent: true });
  nt.on('click', () => { createWindow(); const go = () => send('open-session', rec.id); if (win && win.webContents.isLoading()) win.webContents.once('did-finish-load', () => setTimeout(go, 600)); else go(); });
  nt.show();
}

// ---- the game being played: which .exe, since when, and did it really close ----
// A game often starts with a launcher or a loading window of its own (a splash, an anti-cheat screen, the game restarting itself),
// then the real game window takes over. All of that is ONE play session: the session follows the newest game window in front,
// and "the game closed" means: nothing of it has run for 20 seconds. Only a session that was really played (90 s or more)
// leaves a clip when it closes, and that clip never reaches back past the moment the game opened (no desktop, no launcher).
const MIN_PLAY = 90e3, GONE_CHECKS = 4, CHECK_EVERY = 5000;
let play = null, playTimer = null, lastFgGame = null; // lastFgGame: the last game window seen in front (exe), for a quick restart
// the other programs that live in the game's own folder (the game next to its loading screen / launcher)
function folderExes(dirs) {
  const out = new Map();
  for (const d of dirs) { try { for (const f of fs.readdirSync(d)) { const m = /^(.+)\.exe$/i.exec(f); if (m && !games.NOT_GAME_EXE.test(m[1])) out.set(m[1].toLowerCase(), m[1]); } } catch {} }
  return out;
}
// achievements: tell the account what happened today (a game played, a montage, a vertical video, an edit) — once a day each
const actSent = new Map();
function reportAct(kind) {
  const day = new Date().toISOString().slice(0, 10); if (actSent.get(kind) === day || !signedIn()) return;
  actSent.set(kind, day);
  community.api('POST', '/api/s/me/act', { kind }).then((r) => { if (r && r.fresh && r.fresh.length) send('ach-fresh', r.fresh); }).catch(() => actSent.delete(kind));
}
// ---- 1.3.7: crash reports — nothing leaves the PC unless the player agrees (or chose "always send") ----
// What is sent: the version, Windows / CPU / RAM / graphics card, what went wrong and the last lines of the engine log
// (with the Windows user name and any token, key or link hidden). No clips, no settings with personal data.
const crashFile = () => path.join(app.getPath('userData'), 'crash-pending.json');
const crashRead = () => { try { const x = JSON.parse(fs.readFileSync(crashFile(), 'utf8')); return Array.isArray(x) ? x : []; } catch { return []; } };
const crashWrite = (l) => { try { fs.writeFileSync(crashFile(), JSON.stringify(l.slice(-8))); } catch {} };
function scrub(t) {
  const os = require('os'); let u = ''; try { u = os.userInfo().username; } catch {}
  let x = String(t || '');
  if (u && u.length > 1) x = x.split(u).join('<user>');
  return x.replace(/(token|key|secret|password|webhook)([^\n]{0,4}[:=]\s*")[^"\n]*/gi, '$1$2[hidden]').replace(/(token|key|secret|password|webhook)([^\n]{0,4}[:=]\s*)(?!["{[])[^\s"}\]]+/gi, '$1$2[hidden]').replace(/https:\/\/(discord(app)?\.com)\/api\/webhooks\/\S+/gi, 'https://$1/api/webhooks/[hidden]')
    .replace(/[A-Za-z0-9_-]{32,}/g, '[hidden]');
}
function crashLogTail() {
  try { const lf = path.join(app.getPath('userData'), 'engine.log'), st = fs.statSync(lf), n = Math.min(st.size, 40000), fd = fs.openSync(lf, 'r'), b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, st.size - n); fs.closeSync(fd); return scrub(b.toString('utf8').split(/\r?\n/).slice(-150).join('\n')); } catch { return ''; }
}
let crashAsk = 0;
function crashNote(kind, msg, extra) {
  try {
    const s = settings.load(); if (s.crashReports === 'never') return;
    const os = require('os');
    const r = { kind, msg: scrub(String(msg || '').slice(0, 400)), version: app.getVersion(), at: Date.now(), log: crashLogTail(),
      info: { windows: `${os.release()} ${os.arch()}`, cpu: (os.cpus()[0] || {}).model || '', cores: os.cpus().length, ram: Math.round(os.totalmem() / 1073741824), encoder: recorder.encoder || '', ...(extra || {}) } };
    const l = crashRead();
    if (l.some((x) => x.kind === r.kind && x.msg === r.msg)) return; // the same problem is waiting already
    l.push(r); crashWrite(l);
    recorder.emit('log', `problem noted (${kind}): ${r.msg.slice(0, 120)}`);
    if (s.crashReports === 'always') { crashSend(); return; }
    clearTimeout(crashAsk); crashAsk = setTimeout(() => send('crash-pending', crashRead().length), 2500);
  } catch {}
}
async function crashSend() {
  const l = crashRead(); if (!l.length) return 0; let n = 0;
  for (const r of l) { try { await community.api('POST', '/api/s/crash', r); n++; } catch { break; } }
  crashWrite(l.slice(n)); return n;
}
process.on('uncaughtException', (e) => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'engine.log'), `[${new Date().toISOString()}] uncaught ${e && e.stack}\n`); } catch {} crashNote('crash', (e && e.stack) || e); });
process.on('unhandledRejection', (e) => { const m = String((e && e.stack) || e); if (/net::|ENOTFOUND|ECONNRESET|ETIMEDOUT|fetch failed|aborted/i.test(m)) return; try { fs.appendFileSync(path.join(app.getPath('userData'), 'engine.log'), `[${new Date().toISOString()}] unhandled ${m}\n`); } catch {} });
// a window that stops is reported only if Qumrh itself is still running a few seconds later: an update or a forced close
// ends every Qumrh process at once (the windows first), and that is not a crash
let crashQuitting = false; app.on('before-quit', () => { crashQuitting = true; });
const crashLater = (fn) => setTimeout(() => { if (!crashQuitting) fn(); }, 5000);
app.on('render-process-gone', (ev, wc, d) => { if (d && !['clean-exit', 'killed'].includes(d.reason)) crashLater(() => crashNote('renderer', `window stopped: ${d.reason} (${d.exitCode})`)); });
app.on('child-process-gone', (ev, d) => { if (d && d.type === 'GPU' && !['clean-exit', 'killed'].includes(d.reason)) crashLater(() => crashNote('renderer', `graphics process stopped: ${d.reason} (${d.exitCode})`)); });
recorder.on('problem', (p) => crashNote(p.kind || 'engine', p.msg, p.info));

// ---- Qumrh on the player's Discord profile while a game is played ("Playing FC 27 · Clipping with Qumrh") ----
let cloudCfg = { discordApp: '' }, cfgAt = 0, meHandle = '', meAt = 0;
async function loadCloudCfg(fresh) {
  if (Date.now() - cfgAt < (fresh ? 120e3 : 6 * 3600e3) && cfgAt) return cloudCfg;
  try { cloudCfg = { ...cloudCfg, ...(await community.api('GET', '/api/s/config')) }; cfgAt = Date.now(); } catch {}
  if (Date.now() - meAt > 3600e3) { meAt = Date.now(); try { const m = await community.api('GET', '/api/s/me'); meHandle = (m && (m.handle || (m.me && m.me.handle))) || ''; } catch { meHandle = ''; } }
  return cloudCfg;
}
presence.on('log', (m) => recorder.emit('log', m));
async function updatePresence() {
  const s = settings.load();
  if (s.discordStatus === false) { presence.stop(); return; }
  const cfg = await loadCloudCfg(); if (!cfg.discordApp) return;
  presence.start(cfg.discordApp);
  const g = play ? games.label(play.exe, play.path) : '';
  if (!g && !recorder.rec) { presence.set(null); return; } // only while playing (or recording): never a stale status
  const buttons = [{ label: L('حمّل Qumrh مجانًا', 'Get Qumrh — free'), url: 'https://qumrh.com' }];
  if (meHandle) buttons.push({ label: L('لقطاتي', 'My clips'), url: `https://qumrh.com/@${encodeURIComponent(meHandle)}` });
  presence.set({ details: g ? L(`يلعب ${g}`, `Playing ${g}`) : L('يسجّل فيديو', 'Recording a video'), state: recorder.running ? L('يسجّل لقطاته بـ Qumrh', 'Clipping with Qumrh') : '', start: play ? play.since : (recorder.rec && recorder.rec.since) || Date.now(), buttons });
}
function startPlay(exe, byGame, exePath, pid) {
  setTimeout(() => reportAct('play'), 60e3); // a minute in: a real game, not a flash
  setTimeout(toastWindow, 1500); // a game is on: the notice window gets ready again (if it was closed while idle)
  play = { exe, path: exePath || '', names: new Map([[exe.toLowerCase(), exe]]), dirs: new Set(exePath ? [path.dirname(exePath)] : []), since: Date.now(), curSince: Date.now(), byGame, missing: 0, goneAt: 0, pid: pid || 0, fullAt: Date.now() };
  session.exe = exe; session.path = exePath || ''; session.clips = 0; session.since = play.since; remote.tell();
  setTimeout(() => updatePresence().catch(() => {}), 50);
  clearInterval(playTimer); playTimer = setInterval(checkPlay, CHECK_EVERY);
  recorder.emit('log', `game ${exe} -> session (${byGame ? 'records for it' : 'replay already on'})`);
}
function endPlay() { play = null; clearInterval(playTimer); playTimer = null; remote.tell(); setTimeout(() => updatePresence().catch(() => {}), 50); }
// another game window in front while a session runs: the session moves to it (launcher -> game, or a game restarting itself)
function followPlay(exe, exePath, pid) {
  const k = exe.toLowerCase();
  if (exePath) play.dirs.add(path.dirname(exePath));
  if (games.shared(exe) && !games.shared(play.exe)) { play.names.set(k, exe); return; } // the anti-cheat's starter showing again: the session stays with the game itself
  if (play.exe.toLowerCase() !== k) { recorder.emit('log', `game ${play.exe} -> ${exe} (same session)`); play.curSince = Date.now(); }
  play.names.set(k, exe); play.exe = exe; play.pid = pid || 0; play.missing = 0; play.goneAt = 0;
  if (gameRun) gameRun = exe;
  session.exe = exe; if (exePath || !games.shared(exe)) { session.path = play.path = exePath || ''; } remote.tell();
}
const pidAlive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return !!e && e.code === 'EPERM'; } };
async function checkPlay() {
  if (!play || play.checking) return;
  if (!recorder.running && !pausedForBattery) { endPlay(); return; } // the replay was turned off by hand: nothing to watch
  // 1.4.7: the game's own process is asked first (costs nothing). The list of every running program (a helper program that
  // had to be started every 5 seconds, all through the game) is only read when that process is gone.
  if (play.pid && pidAlive(play.pid) && Date.now() - (play.fullAt || 0) < 5 * 60e3) { play.missing = 0; play.goneAt = 0; return; }
  play.checking = true;
  try {
    const run = await runningExes(); if (play) play.fullAt = Date.now();
    if (!play || !run) return; // Windows could not answer this time: try again, never treat it as a close
    if (run.has(play.exe.toLowerCase())) { play.missing = 0; play.goneAt = 0; return; }
    // the game in front is gone, but another program of this session still runs (the game after its own launcher): follow it
    // (only right after a hand-over: a helper that stays open later must never keep a finished game "running")
    if (Date.now() - play.curSince < 120e3) {
      const other = [...play.names.keys()].find((k) => run.has(k));
      if (other) { followPlay(play.names.get(other)); return; }
      // the game was started by its loading screen and is not in front yet: a program from the same folder took over
      const sib = folderExes(play.dirs); for (const k of play.names.keys()) sib.delete(k);
      const next = [...sib.keys()].find((k) => run.has(k));
      if (next) { play.names.set(next, sib.get(next)); followPlay(sib.get(next)); return; }
    }
    if (!play.goneAt) play.goneAt = Date.now();
    if (++play.missing < GONE_CHECKS || recorder.rec || recorder.saving) return; // a moment of grace; never cut a long recording or a save
    await closePlay();
  } finally { if (play) play.checking = false; }
}
async function closePlay() {
  const p = play; endPlay();
  const closed = p.exe, played = (p.goneAt || Date.now()) - p.since, tail = Math.max(0, Math.round((Date.now() - (p.goneAt || Date.now())) / 1000));
  const keep = Number(settings.load().closeSave ?? 300);
  const ses = { exe: session.exe, path: session.path || '', clips: session.clips, since: session.since, kills: session.kills || 0 }; session.exe = ''; session.clips = 0; session.kills = 0;
  recorder.emit('log', `game ${closed} closed after ${Math.round(played / 1000)}s`);
  // the game closed — by you, by itself or in a crash: its last minutes are kept (only when it was really played)
  if (keep > 0 && played >= MIN_PLAY && recorder.running) {
    const secs = Math.max(10, Math.min(keep, Math.floor(played / 1000)));
    try { const f = await saveClip(secs, 'gameclose', L('أُغلقت اللعبة', 'Game closed'), 'all', { skipEnd: tail }); if (f && f.length) ses.clips += f.length; } catch {}
  } else if (keep > 0) recorder.emit('log', `game ${closed}: open only ${Math.round(played / 1000)}s (a launcher or a loading screen) -> no clip`);
  sessionRecap(played, ses);
  if (play) { if (p.byGame) { play.byGame = true; gameRun = play.exe; } return; } // another game (or the same one again) opened while the clip was being saved: the replay is its own now
  if (recorder.lastGame === closed) recorder.lastGame = null; // after the save, so the clip carries the game's name
  recorder.aimGame(''); // capture nothing until the next game
  recorder.setProfile(null); // its own settings end with it (used again at the next start)
  if (p.byGame) {
    gameRun = null;
    if (!manualOn && gamesOnly() && recorder.running && !recorder.rec) { await recorder.stop(); buildTray(); send('status', recorder.status()); }
  }
  // a game window already in front (it opened while the other was closing): start for it now, no need to click it again
  const next = lastFgGame && lastFgGame.exe;
  if (next && !p.names.has(next.toLowerCase())) { const run = await runningExes(); if (run && run.has(next.toLowerCase())) gameInFront(lastFgGame); }
}
// 1.4.4: a game's own settings (quality, buffer, sound levels), set in Settings → Per-game settings
function profileFor(exe) {
  const k = String(exe || '').toLowerCase().replace(/\.exe$/, ''); if (!k) return null;
  const p = (settings.load().gameProfiles || []).find((x) => x && String(x.exe || '').toLowerCase().replace(/\.exe$/, '') === k);
  if (!p || p.on === false) return null;
  const { exe: _e, name: _n, on: _o, ...rest } = p; return rest;
}
async function applyProfile(exe) {
  const changed = recorder.setProfile(profileFor(exe));
  if (changed && recorder.running && !recorder.rec) {
    recorder.emit('log', 'per-game settings for ' + exe + ' -> replay restarts');
    try { await recorder.restart(); buildTray(); send('status', recorder.status()); } catch (e) { recorder.emit('log', 'restart failed ' + e.message); }
  }
}
// a game window came to the front
function gameInFront(w) {
  lastFgGame = w;
  if (recorder.running) applyProfile(w.exe); else recorder.setProfile(profileFor(w.exe));
  const enc = (x) => x.replace(/#/g, '#22').replace(/:/g, '#3A');
  recorder.aimGame(`${enc(w.title)}:${enc(w.cls)}:${enc(w.exe)}.exe`); // game only: aim the capture at this window
  recorder.lastGame = w.exe; recorder.lastGameAt = Date.now();
  if (play) { followPlay(w.exe, w.path, w.pid); return; }
  if (gamesOnly() && !recorder.running) { onGameSeen(w.exe, w.path, w.pid); return; }
  if (recorder.running) startPlay(w.exe, false, w.path, w.pid); // the replay already rolls (whole screen, or on by hand): only watch for the close
}
async function onGameSeen(exe, exePath, pid) {
  if (!gamesOnly() || recorder.running || settings.load().firstRun || !signedIn()) return;
  offByHand = false; gameRun = exe; recorder.emit('log', 'game ' + exe + ' -> start'); recorder.setProfile(profileFor(exe));
  if (!play) startPlay(exe, true, exePath, pid); else { play.byGame = true; followPlay(exe, exePath, pid); }
  if (onBattery()) { pausedForBattery = true; recorder.emit('log', 'on battery -> replay waits for the charger'); return; }
  try { await recorder.start(); buildTray(); send('status', recorder.status()); } catch (e) { recorder.emit('log', 'start failed ' + e.message); }
}

// ---- when a game opens: a short reminder of the shortcuts (once per game, per run) ----
let fgWatch = null; const hinted = new Set();
const NOT_GAMES = /^(explorer|rewynd|qumrh|electron|chrome|msedge|firefox|brave|opera|vlc|mpc-hc64|mpv|powerpnt|winword|excel|code|devenv|discord|telegram|whatsapp|obs64|photos|video\.ui|applicationframehost|searchhost|shellexperiencehost|startmenuexperiencehost|lockapp|claude|steamwebhelper|dwm|taskmgr|mstsc|zoom|teams|ms-teams|notepad)$/i;
function startFgWatch() {
  if (fgWatch || !bin.has(bin.audioHelper())) return;
  const p = bin.start(bin.audioHelper(), ['fgwatch'], { priority: 10 }); fgWatch = p; let buf = '';
  p.on('error', () => {});
  p.stdout.on('data', (d) => {
    buf += d.toString(); let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith('FG ')) continue;
      const [exe, full, title = '', cls = '', exePath = '', pct = '', product = '', pid = ''] = line.slice(3).split('|');
      const s = settings.load();
      // a game: full screen, or a big window from a game folder (Steam, Epic…) or a game seen before. Launchers and helpers never count.
      const big = Number(pct) >= 55;
      const win = { exe, full: full === '1', big, title, cls, path: exePath, product, pid: Number(pid) || 0 };
      const isGame = !NOT_GAMES.test(exe) && games.isGameWindow(win);
      gameFront = isGame || (gamesOnly() && recorder.running && games.capturable(win)); inputsSync();
      // game only: aim the capture at the game's own window (like hooking a game by name), works when Qumrh starts after the game too
      if (isGame) {
        games.learn(exe, { path: exePath, product, game: true, strong: games.strongGame(win) }).catch(() => {});
        gameInFront(win);
      }
      else if (gamesOnly() && recorder.running && games.capturable(win)) { // game only, already recording: a full-screen program we can't name is still captured
        const enc = (x) => x.replace(/#/g, '#22').replace(/:/g, '#3A');
        recorder.aimGame(`${enc(title)}:${enc(cls)}:${enc(exe)}.exe`);
      }
      if (!isGame || !s.gameHint || !recorder.running || (gamesOnly() && !gameRun && !manualOn) || NOT_GAMES.test(exe) || hinted.has(exe.toLowerCase())) continue;
      hinted.add(exe.toLowerCase());
      const first = s.hotkeys[0];
      // one row per shortcut: the keys, then what they do
      const rows = [[first && first.accel, L('حفظ لقطة', 'Save a clip')], [s.screenshotHotkey, L('لقطة شاشة', 'Screenshot')], [s.recordHotkey, L('تسجيل طويل', 'Long recording')], [s.overlayHotkey, L('القائمة السريعة', 'Quick menu')]]
        .filter(([k]) => k).map(([k, label]) => k + '|' + label);
      setTimeout(() => toast(L('Qumrh يسجّل الآن', 'Qumrh is recording'), rows.join('\n'), 'hint', false), 2500);
    }
  });
  p.on('close', () => { if (fgWatch === p) { fgWatch = null; if (!app.isQuitting) setTimeout(startFgWatch, 5000); } });
}

// ---- commands from outside (Stream Deck "Open" action, a shortcut, a script):  Qumrh.exe --save=60 | --shot | --region | --record | --menu ----
function runCommand(argv) {
  let did = false;
  for (const a of argv || []) {
    const m = /^--save(?:=(\d+))?$/.exec(a);
    if (m) { saveClip(Math.max(5, Math.min(3600, Number(m[1]) || 60)), 'command'); did = true; }
    else if (a === '--shot') { takeShot(); did = true; }
    else if (a === '--region') { regionShot(); did = true; }
    else if (a === '--record') { toggleRecording(); did = true; }
    else if (a === '--menu') { toggleOverlay(); did = true; }
  }
  return did;
}

// 1.4.1: a long recording does not need instant replay: with replay off, the engine starts just for the recording
// (the whole screen when no game is open) and stops again when the recording is saved
async function toggleRecording(want) {
  if (want === 'start' && recorder.rec) return; if (want === 'stop' && !recorder.rec) return;
  if (recorder.rec) {
    toast(L('جاري إنهاء التسجيل…', 'Finishing recording…'), '', 'busy', false);
    await recorder.recordStop(); toast(L('تم حفظ التسجيل', 'Recording saved'), '', 'ok');
    if (recorder.recOnly && recorder.running) {
      recorder.recOnly = false;
      if (!manualOn && !gameRun) { await recorder.stop(); if (gamesOnly() && recorder.lastGame && await exeAlive(recorder.lastGame)) await onGameSeen(recorder.lastGame); } // a game opened meanwhile: its replay starts
    }
  } else {
    if (!recorder.running) {
      if (!signedIn()) { createWindow(); send('need-signin', true); return; }
      recorder.recOnly = true; recorder.forceMode = gamesOnly() && !play ? 'screen' : '';
      try { await recorder.start(); } catch (e) { recorder.recOnly = false; recorder.forceMode = ''; recorder.emit('log', 'record start failed ' + e.message); }
      if (!recorder.running) { recorder.recOnly = false; recorder.forceMode = ''; toast(L('تعذّر بدء التسجيل', 'Could not start recording'), '', 'err'); send('status', recorder.status()); return; }
    }
    recorder.recordStart(); toast(L('بدأ التسجيل', 'Recording started'), '', 'rec', 'rec');
  }
  buildTray(); send('status', recorder.status()); updatePresence().catch(() => {});
}

// ---- tray ----
// screen recording: follow another screen live; it is also remembered for the next start
function switchScreen(i) {
  if (!recorder.switchScreen(i)) return false;
  settings.save({ monitors: [Number(i)] }); // saved directly: no restart, the picture already moved
  buildTray(); send('status', recorder.status());
  toast(L(`يسجّل الآن الشاشة ${Number(i) + 1}`, `Now recording screen ${Number(i) + 1}`), '', 'ok', false);
  return true;
}
function buildTray() {
  if (!tray) {
    tray = new Tray(nativeImage.createFromPath(icon()).resize({ width: 16, height: 16 }));
    tray.on('click', createWindow);
  }
  const s = settings.load();
  tray.setToolTip(`Qumrh — ${recorder.running ? L('يعمل', 'Instant replay on') : L('متوقف', 'Paused')}`);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: L('افتح Qumrh', 'Open Qumrh'), click: createWindow },
    { type: 'separator' },
    ...s.hotkeys.map((h) => ({ label: `${L('احفظ آخر', 'Save last')} ${fmtDur(h.seconds)}  (${h.accel})`, click: () => saveClip(h.seconds, 'tray') })),
    { label: recorder.rec ? L('أوقف التسجيل', 'Stop recording') : L('ابدأ تسجيلًا', 'Start recording'), click: toggleRecording },
    ...(recorder.liveScreen != null && recorder.displays().length > 1 ? [{ label: L('الشاشة المسجّلة', 'Recorded screen'), submenu: recorder.displays().map((d) => ({ label: `${L('شاشة', 'Screen')} ${d.index + 1}${d.primary ? L(' (الرئيسية)', ' (main)') : ''}`, type: 'radio', checked: recorder.liveScreen === d.index, click: () => switchScreen(d.index) })) }] : []),
    { label: recorder.running && !recorder.recOnly ? L('أوقف التسجيل في الخلفية', 'Pause instant replay') : L('شغّل التسجيل في الخلفية', 'Start instant replay'),
      click: async () => { if (recorder.running && recorder.recOnly) { await toggleBuffer(); } else if (recorder.running || recorder.coming) { manualOn = false; gameRun = null; offByHand = true; endPlay(); await recorder.stop(); } else if (!signedIn()) { createWindow(); send('need-signin', true); } else { manualOn = true; offByHand = false; await recorder.start(); } buildTray(); } },
    { type: 'separator' },
    { label: L('إغلاق البرنامج', 'Quit'), click: () => { app.isQuitting = true; app.quit(); } }
  ]));
}

// ---- IPC ----
const withUrl = (c) => ({ ...c, url: pathToFileURL(c.file).href + '?v=' + c.size, thumbUrl: c.thumb ? pathToFileURL(c.thumb).href + '?v=' + c.size : '' });
const CAPTURE_KEYS = ['facecam', 'captureMode', 'captureWindow', 'captureDevice', 'captureDeviceAudio', 'bufferDir', 'bufferSeconds', 'fps', 'resolution', 'bitrate', 'encoder', 'videoFormat', 'monitors', 'monitorMode', 'showCursor', 'audio'];
// the sound levels are not among them: they change while it records
const captureSet = (s) => JSON.stringify(CAPTURE_KEYS.map((k) => (k === 'audio' ? { ...s.audio, gameVolume: 0, micVolume: 0, voiceVolume: 0 } : s[k])));

try { const lf = path.join(app.getPath('userData'), 'engine.log'), st = fs.statSync(lf); if (st.size > 6e6) { const n = 2e6, fd = fs.openSync(lf, 'r'), b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, st.size - n); fs.closeSync(fd); fs.writeFileSync(lf, b); } } catch {}
async function applySettings(patch) {
  patch = { ...(patch || {}) }; delete patch.socialToken; // the sign-in is only changed by signing in or out
  const before = captureSet(settings.load()), beforeMode = settings.load().captureMode;
  let s = settings.save(patch);
  const wanted = [...s.hotkeys, ...s.voice.phrases].map((x) => x.monitor).filter((m) => m !== undefined && m !== null && m !== 'all').map(Number);
  if (wanted.length) {
    const mons = [...new Set([...s.monitors, ...wanted])].sort();
    if (mons.length !== s.monitors.length || s.monitorMode !== 'separate') s = settings.save({ monitors: mons, monitorMode: 'separate' });
  }
  const hkChanged = ['hotkeys', 'recordHotkey', 'screenHotkey', 'screenshotHotkey', 'regionHotkey', 'overlayHotkey', 'markHotkey', 'replayHotkey'].some((k) => k in patch) || ('inputKeys' in patch && !keyHelper);
  if ('inputKeys' in patch) inputsSync();
  const failed = hkChanged ? registerHotkeys() : [];
  if ('clipsDir' in patch) watchClips();
  if ('phone' in patch) phone.start();
  if ('phoneApp' in patch) { if (s.phoneApp === false) { remote.heard(null); community.signedIn() && community.api('DELETE', '/api/s/pc/' + remote.pcId()).catch(() => {}); } else { remote.fresh(); pro.ping().catch(() => {}); } }
  if ('cleanupDays' in patch || 'cleanupMinFreeGB' in patch) library.cleanup().then((n) => n && send('thumbs', true)).catch(() => {});
  if ('startWithWindows' in patch) { if (STORE) shell.openExternal('ms-settings:startupapps'); else app.setLoginItemSettings({ openAtLogin: !!s.startWithWindows, args: ['--hidden'] }); }
  if ('voice' in patch || 'audio' in patch) voice.start();
  if ('discordStatus' in patch) updatePresence().catch(() => {});
  if ('autoKills' in patch) { if (s.autoKills === false) kills.stop(); else startKills(); }
  const modeCh = 'captureMode' in patch && patch.captureMode !== beforeMode;
  if (modeCh) manualOn = false;
  if (modeCh && gamesOnly() && recorder.running && !gameRun && !recorder.rec) await recorder.stop(); // game only, and no game open: wait for one
  else if (captureSet(s) !== before && recorder.running) { recorder.fails = 0; if ('encoder' in patch) { recorder.encoder = null; recorder.lighter = 0; } recorder.restart(); }
  else if (modeCh && !gamesOnly() && !recorder.running && !s.firstRun && signedIn()) await recorder.start().catch((e) => recorder.emit('log', 'start failed ' + e.message));
  if (modeCh && gamesOnly() && !recorder.running && recorder.lastGame && await exeAlive(recorder.lastGame)) await onGameSeen(recorder.lastGame);
  if ('audio' in patch) recorder.soundNow();
  if (modeCh) send('status', recorder.status());
  buildTray();
  const { socialToken: _tk, ...shown } = s;
  return { settings: { ...shown, signedIn: !!_tk }, failedHotkeys: failed };
}
async function toggleBuffer() {
  if (!recorder.running && !signedIn()) { createWindow(); send('need-signin', true); return recorder.status(); }
  if (recorder.running && recorder.recOnly) { recorder.recOnly = false; manualOn = true; if (recorder.forceMode) { recorder.forceMode = ''; if (gamesOnly()) manualOn = false; } }
  else if (recorder.running || recorder.coming) { manualOn = false; gameRun = null; offByHand = true; endPlay(); await recorder.stop(); } else { manualOn = true; offByHand = false; await recorder.start(); }
  buildTray(); send('status', recorder.status()); return recorder.status();
}
function ipc() {
  // only Qumrh's own pages (loaded from the app files) may talk to the main process
  const h = (ch, fn) => ipcMain.handle(ch, async (_e, ...a) => { if (!ownFrame(_e)) return { ok: false, error: 'denied' }; try { return { ok: true, data: await fn(...a) }; } catch (e) { return { ok: false, error: String(e && e.message || e) }; } });

  h('settings:get', () => { const { socialToken, ...rest } = settings.load(); return { ...rest, signedIn: !!socialToken }; }); // the sign-in never goes to the page
  h('settings:set', (patch) => applySettings(patch));

  h('rec:status', () => recorder.status());
  h('rec:save', (sec, mon) => saveClip(sec, 'button', null, mon ?? 'all'));
  h('rec:toggleRecord', () => toggleRecording());
  h('rec:screen', (i) => switchScreen(Number(i)));
  h('rec:pause', () => recorder.recordPause());
  h('rec:screenshot', async () => { const out = await recorder.screenshot(); try { const im = nativeImage.createFromPath(out); if (!im.isEmpty()) clipboard.writeImage(im); } catch {} return out; });
  h('rec:toggleBuffer', () => toggleBuffer());
  h('rec:redetect', async () => { recorder.encoder = null; recorder.lighter = 0; recorder.fails = 0; await recorder.restart(); return recorder.status(); });

  h('lib:list', async () => (await library.list()).map(withUrl));
  h('lib:remove', (file) => library.remove(file));
  h('lib:rename', (file, name) => library.rename(file, name));
  h('lib:gif', async (file, opts) => { const out = await library.gif(file, opts, (p) => send('progress', { kind: 'gif', p })); return out; });
  h('lib:highlights', (file) => library.highlights(file));
  h('lib:markers', (name, list) => library.update(name, { markers: list }).markers);
  h('lib:copyTo', async (files, move) => { const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] }); if (r.canceled) return -1; return library.copyTo(files, r.filePaths[0], move); });
  h('lib:probe', (file) => { if (!library.isOwnFile(file)) throw new Error('NOT_ALLOWED'); return library.probe(file); });
  h('lib:keys', (name) => library.keysLoad(String(name)));
  h('lib:disk', () => library.disk());
  h('lib:discord', async (file) => { const p = await library.probe(file); const d = p.duration || 60; const height = d <= 40 ? 1080 : d <= 120 ? 720 : 480;
    const out = await library.compress(file, { targetMB: 9.5, height, encoder: recorder.ffEncoder(), out: file.replace(/\.mp4$/i, ' (Discord).mp4') }, (x) => send('progress', { kind: 'compress', p: x }));
    await library.register({ file: out, game: (library.list && (await library.list()).find((c) => c.file === file) || {}).game, source: 'compress' }); return out; });
  h('lib:favorite', (name, v) => { const r = library.update(name, { favorite: !!v }); remote.changed(); return r; });
  h('lib:cols', () => library.cols());
  h('lib:colsSave', (l) => library.colsSave(l));
  h('lib:meta', (names, patch) => { library.meta(names, patch); phone.changed(); return true; });
  h('lib:reveal', (file) => shell.showItemInFolder(file));
  h('lib:openFolder', () => shell.openPath(settings.load().clipsDir));
  h('lib:proxy', async (file) => { const f = await library.proxy(file); return f ? pathToFileURL(f).href : ''; });
  h('lib:extract', async (file) => { const r = await library.extractTracks(file); return { ...r, trackFiles: r.trackFiles.map((t) => ({ ...t, url: pathToFileURL(t.file).href, waveUrl: t.wave ? pathToFileURL(t.wave).href : '' })) }; });
  h('rec:devHold', (on) => recorder.devHold(!!on));
  h('lib:strip', async (file, dur) => { const f = await library.filmstrip(file, dur); return f ? { url: pathToFileURL(f.file).href, n: f.n, cols: f.cols, rows: f.rows, every: f.every } : null; });
  h('ed:track', (file, a, b) => library.trackAction(file, Number(a) || 0, Number(b) || 0)); // 1.4.4: vertical frame that follows the action
  h('lib:export', async (file, opts) => {
    // 1.4.4: GIF stickers are fetched first (only from the GIF service's own hosts) and laid on the video like the other stickers
    const gifs = [];
    try {
      for (const o of (opts && opts.overlays) || []) if (o && o.gif) { const buf = await community.fetchGif(String(o.gif)); if (buf.slice(0, 4).toString('latin1') !== 'GIF8') throw new Error('GIF'); const f = path.join(require('os').tmpdir(), `qumrh-gif-${Date.now()}-${gifs.length}.gif`); fs.writeFileSync(f, buf); gifs.push(f); o.gifFile = f; delete o.gif; }
      return await exportOne(file, opts);
    } finally { for (const f of gifs) { try { fs.unlinkSync(f); } catch {} } }
  });
  const exportOne = async (file, opts) => { const out = await library.exportEdit(file, { ...opts, encoder: recorder.ffEncoder() }, (p) => send('progress', { kind: 'export', p })); await library.register({ file: out, game: opts.game, source: 'edit' }); reportAct(opts && opts.vertical ? 'vertical' : 'edit'); return out; };
  h('lib:replace', (orig, edited) => library.replaceClip(orig, edited));
  h('lib:exportAudio', (file, track, a, b) => library.exportAudio(file, track, a, b));
  // 1.4.4 editor: a picture (element) or a sound (music) from the PC, picked by the person
  const imgData = (f) => { const ext = path.extname(f).slice(1).toLowerCase().replace('jpg', 'jpeg'); const st = fs.statSync(f); if (st.size > 25 * 1024 * 1024) throw new Error('TOO_BIG'); return { src: `data:image/${ext};base64,${fs.readFileSync(f).toString('base64')}`, name: path.basename(f) }; };
  h('ed:pickImage', async () => { const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }] }); if (r.canceled || !r.filePaths[0]) return null; return imgData(r.filePaths[0]); });
  h('ed:readImage', async (f) => { if (!/\.(png|jpe?g|webp)$/i.test(String(f || '')) || !library.isOwnFile(f)) throw new Error('NOT_ALLOWED'); return imgData(f); });
  h('ed:pickAudio', async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Audio', extensions: ['mp3', 'm4a', 'wav', 'ogg', 'aac', 'flac', 'opus', 'mp4'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const f = r.filePaths[0]; let len = 0; try { len = (await library.probeFile(f)).duration || 0; } catch {}
    return { file: f, url: pathToFileURL(f).href, name: path.basename(f), len };
  });
  h('lib:montage', async (files, opts) => { const out = await library.montage(files, { ...opts, encoder: recorder.ffEncoder() }, (p) => send('progress', { kind: 'montage', p })); await library.register({ file: out, game: 'Montage', source: 'edit' }); reportAct('montage'); return out; });
  h('lib:whisper', () => library.whisperState());
  h('lib:captions', (file, opts) => library.captions(file, opts, (p) => send('progress', { kind: 'captions', p })));
  h('lib:cleanupNow', () => library.cleanup());
  h('phone:info', () => phone.info());
  h('remote:state', () => remote.state());
  h('phone:newLink', () => phone.newLink());
  h('lib:compress', async (file, opts) => { const out = await library.compress(file, { ...opts, encoder: recorder.ffEncoder() }, (p) => send('progress', { kind: 'compress', p })); await library.register({ file: out, game: opts.game, source: 'compress' }); return out; });

  h('share:config', () => share.config());
  h('share:upload', (file, title, quality) => { let st = 'upload'; return share.upload(file, { title, quality, onProgress: (p) => send('progress', { kind: 'link', stage: st, p }), onStage: (x) => { st = x; send('progress', { kind: 'link', stage: x, p: 0 }); } }); });
  h('share:unshare', (file) => share.unshare(file));
  h('lib:qinfo', async (file) => { const p = await library.probe(file); return { h: p.height || 0, fps: Math.round(p.fps || 60) }; }); // a link's quality steps: never above the clip
  h('share:cancel', () => share.cancel());
  h('share:openDiscord', (file) => share.openDiscord(file));
  // Discord without Nitro takes files up to 10 MB: the clip is made to fit the size picked (or sent as it is), then
  // dragged straight into any chat. Each size is made once and kept until Qumrh closes.
  // Discord sizes: ONE job at a time. The same clip + size asked again (the menu reopened) = the job already running;
  // another size or clip stops the running one first; the person can stop it. Nothing starts until a size is picked.
  let dcz = null; // { file, mb, p, procs, cancelled, done, promise }
  const dczStop = () => { if (!dcz || dcz.done) return false; dcz.cancelled = true; for (const p of dcz.procs) { try { p.kill(); } catch {} } send('sized:p', { file: dcz.file, mb: dcz.mb, p: -1 }); return true; };
  const dczDir = () => { const d = path.join(app.getPath('temp'), 'qumrh-discord'); fs.mkdirSync(d, { recursive: true }); return d; };
  const dczOut = (file, mb) => path.join(dczDir(), path.basename(file).replace(/\.mp4$/i, '') + (mb === 'orig' ? ' (Qumrh).mp4' : ` (${mb}MB).mp4`));
  // a size made before for this clip (newer than the clip, and fitting): ready at once
  const dczCached = (file, mb) => {
    try {
      const size = fs.statSync(file).size, mt = fs.statSync(file).mtimeMs;
      const same = mb === 'orig' || size <= Number(mb) * 1048576 * 0.97; // fits already: only the mark is added
      if (same && library.isMarked(file)) return { file, size, same: true };
      const out = dczOut(file, same ? 'orig' : mb), st = fs.statSync(out);
      if (st.mtimeMs > mt && st.size > 0 && (same || st.size <= Number(mb) * 1048576)) return { file: out, size: st.size, same };
    } catch {}
    return null;
  };
  h('share:sizedState', (file) => ({
    running: dcz && !dcz.done && dcz.file === file ? { mb: dcz.mb, p: dcz.p } : null,
    ready: ['orig', '10', '50', '100'].filter((mb) => dczCached(file, mb)),
  }));
  h('share:sizedCancel', () => dczStop());
  h('share:sized', async (file, mb) => {
    if (!library.isOwnFile(file) || !fs.existsSync(file)) throw new Error('NOT_FOUND');
    mb = String(mb || 'orig');
    if (dcz && !dcz.done && dcz.file === file && dcz.mb === mb) return dcz.promise; // already being made: the same job, never a second one
    const hit = dczCached(file, mb); if (hit) return hit;
    dczStop(); // another size or clip was being made: it stops now
    const job = dcz = { file, mb, p: 0, procs: new Set(), cancelled: false, done: false };
    const prog = (x) => { job.p = x; if (!job.cancelled) send('sized:p', { file, mb, p: x }); };
    prog.onSpawn = (p) => { job.procs.add(p); if (job.cancelled) { try { p.kill(); } catch {} } };
    const stopped = () => { if (job.cancelled) throw new Error('CANCELLED'); };
    job.promise = (async () => {
      const size = fs.statSync(file).size;
      if (mb === 'orig' || size <= Number(mb) * 1048576 * 0.97) { // same size: only Qumrh's mark is added (once, kept for next time)
        const keep = dczOut(file, 'orig');
        const made = await library.withMark(file, recorder.ffEncoder(), prog); stopped();
        if (made !== file) { try { fs.renameSync(made, keep); } catch { fs.copyFileSync(made, keep); try { fs.unlinkSync(made); } catch {} } }
        return { file: made === file ? file : keep, size: fs.statSync(made === file ? file : keep).size, same: true };
      }
      const out = dczOut(file, mb);
      const p = await library.probe(file), dur = Math.max(1, p.duration || 1), kbps = (Number(mb) * 8192 * 0.92) / dur;
      const height = kbps < 400 ? 360 : kbps < 900 ? 480 : kbps < 2600 ? 720 : (p.height || 1080) > 1080 ? 1080 : undefined;
      // the encoder can overshoot (long clips, many sound tracks): if the file is still too big, encode again aimed lower
      const limit = Number(mb) * 1048576; let target = Number(mb) * 0.92;
      for (let pass = 0; pass < 3; pass++) {
        const pp = (x) => prog(pass ? Math.min(0.99, 0.6 + x * 0.4) : x); pp.onSpawn = prog.onSpawn;
        try { await library.compress(file, { targetMB: target, height, out }, pp); } catch (e) { stopped(); throw e; }
        stopped();
        const got = fs.statSync(out).size; if (got <= limit) break;
        target = Math.max(0.5, target * (limit / got) * 0.9);
      }
      return { file: out, size: fs.statSync(out).size };
    })().catch((e) => { if (job.cancelled) throw new Error('CANCELLED'); throw e; }).finally(() => { job.done = true; });
    return job.promise;
  });
  h('share:discord', (file, msg, hook) => share.discord(file, { message: msg, webhook: hook }));
  h('share:hookInfo', (url) => share.hookInfo(url));
  h('lib:importScan', (dir) => library.importScan(dir));
  h('lib:importPick', async () => { const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'] }); if (r.canceled || !r.filePaths[0]) return null; return library.importScan(r.filePaths[0]); });
  h('lib:import', async (items) => { const n = await library.importClips(items, {}, (p) => send('progress', { kind: 'import', p })); send('clips-changed', true); return n; });
  h('share:social', (net, link, text) => share.social(net, link, text));
  // a video copied to share carries Qumrh's mark (made once, kept in the temp folder)
  h('share:copyFile', async (file) => {
    let f = file;
    if (/\.mp4$/i.test(f) && library.isOwnFile(f) && !library.isMarked(f)) {
      const dir = path.join(app.getPath('temp'), 'qumrh-discord'); fs.mkdirSync(dir, { recursive: true });
      const keep = path.join(dir, path.basename(f).replace(/\.mp4$/i, '') + ' (Qumrh).mp4');
      let ok = false; try { const st = fs.statSync(keep); ok = st.mtimeMs > fs.statSync(f).mtimeMs && st.size > 0; } catch {}
      if (!ok) { const made = await library.withMark(f, recorder.ffEncoder()); if (made !== f) { try { fs.renameSync(made, keep); } catch { fs.copyFileSync(made, keep); try { fs.unlinkSync(made); } catch {} } } else return share.copyFile(f); }
      f = keep;
    }
    return share.copyFile(f);
  });
  ipcMain.on('drag:file', (e, file) => {
    if (!ownFrame(e)) return;
    try {
      if (typeof file !== 'string' || !/\.(mp4|png|jpe?g)$/i.test(file) || !fs.existsSync(file)) return;
      const tmp = path.join(app.getPath('temp'), 'qumrh-discord');
      if (!library.isOwnFile(file) && !path.resolve(file).toLowerCase().startsWith(tmp.toLowerCase())) return; // only clips of the library and their Discord copies
      let ic = nativeImage.createFromPath(icon()); try { ic = ic.resize({ width: 64, height: 64 }); } catch {}
      e.sender.startDrag({ file, icon: ic });
    } catch {}
  });
  h('share:copyText', (t) => clipboard.writeText(t));
  // ---- community ----
  h('cm:cloud', () => share.cloud());
  h('cm:signedIn', () => community.signedIn());
  h('cm:kept', (p) => community.keptGet(String(p || '')));
  // after signing in through the browser, bring Qumrh back to the front so the way in plays where the person can see it
  h('cm:signIn', async (prov) => { const r = await community.signIn(prov); require('./src/live').check(); setTimeout(() => pro.refresh(true).catch(() => {}), 1500); try { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } } catch {} return r; });
  h('cm:cancelSignIn', () => community.cancelSignIn());
  h('cm:signOut', async () => { await community.signOut(); require('./src/live').check(); setTimeout(() => pro.refresh(true).catch(() => {}), 500); manualOn = false; gameRun = null; endPlay(); if (recorder.running) { await recorder.stop(); buildTray(); send('status', recorder.status()); } return true; });
  h('cm:local', async (kind, body) => { const r = await community.local(kind, body); require('./src/live').check(); return r; });
  // just signed in: start recording the way the chosen source asks
  h('cm:ready', async () => {
    const s = settings.load(); if (!signedIn() || recorder.running || s.firstRun) return recorder.status();
    if (!gamesOnly()) { if (s.autoStartBuffer) await recorder.start().catch((e) => recorder.emit('log', 'start failed ' + e.message)); }
    else if (recorder.lastGame && await exeAlive(recorder.lastGame)) await onGameSeen(recorder.lastGame);
    buildTray(); send('status', recorder.status()); return recorder.status();
  });
  h('cm:api', (method, p, body) => community.api(method, p, body));
  h('games:mine', () => require('./src/games').names());
  h('games:running', () => games.runningGame().catch(() => null)); // 1.4.4: the game running now, for clips saved as "Desktop"
  h('games:local', () => games.local().catch(() => [])); // installed + played games for the game picker
  h('games:detected', () => games.detected());
  h('games:art', () => games.art().catch(() => []));
  h('sessions:list', () => sessionsLoad());
  h('app:capture', async (r) => { // a part of the window as a picture (the monthly recap card), saved in Pictures\\Qumrh
    const img = await win.webContents.capturePage({ x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.w), height: Math.round(r.h) });
    const dir = path.join(app.getPath('pictures'), 'Qumrh'); // in Pictures, never among the clips fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, `${String(r.name || 'Recap').replace(/[\\/:*?"<>|]/g, '').slice(0, 60)}.png`); fs.writeFileSync(f, img.toPNG());
    try { require('electron').clipboard.writeImage(img); } catch {}
    return f;
  });
  h('games:mark', async (exe, v) => {
    exe = String(exe || ''); games.setUserGame(exe, v === null ? null : !!v);
    // "not a game": forget it right away (no clip when it closes, and game-only recording stops if it started for it)
    if (v === false) {
      const same = (x) => x && x.toLowerCase() === exe.toLowerCase();
      if (same(recorder.lastGame)) recorder.lastGame = null;
      if (same(lastFgGame && lastFgGame.exe)) lastFgGame = null;
      if (play && play.names.has(exe.toLowerCase())) {
        const byGame = play.byGame; endPlay(); session.exe = ''; session.clips = 0;
        if (byGame) { gameRun = null; if (!manualOn && gamesOnly() && recorder.running && !recorder.rec) { recorder.aimGame(''); await recorder.stop(); buildTray(); send('status', recorder.status()); } }
      }
    }
    return games.detected();
  });
  h('cm:apiText', (method, p, text) => community.apiText(method, p, text));
  h('cm:putBytes', (p, type, bytes) => { if (!/^\/api\/s\/(admin\/)?tickets\/[A-Za-z0-9]+\/image$/.test(p) || !/^image\/(jpeg|png|webp)$/.test(type)) throw new Error('pictures only'); return community.putBytes(p, type, bytes); });
  h('cm:publish', (file, opts) => community.publish(file, opts || {}, (p) => send('progress', { kind: 'publish', p }), (st) => send('progress', { kind: 'publish-' + st, p: 0 })));
  h('cm:link', (prov) => community.link(prov));
  h('cm:cover', (id, at) => community.cover(id, at));
  h('cm:image', async (kind) => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    return community.image(kind, r.filePaths[0]);
  });

  h('cm:gifs', (q, page) => community.api('GET', `/api/s/gifs?q=${encodeURIComponent(String(q || '').slice(0, 60))}&page=${Math.max(1, Number(page) || 1)}&loc=${(app.getLocaleCountryCode() || 'us').toLowerCase()}`));
  h('cm:imageUrl', (kind, url) => community.imageUrl(kind, String(url || '')));

  h('voice:state', () => voice.state());
  h('voice:download', () => voice.download());
  h('snip:done', (r) => snipDone(r));
  h('snip:cancel', () => { snipImg = null; snipBye(); return true; });
  const ovHide = () => { ovOpen = false; recorder.holdTill = 0; if (ovWin && !ovWin.isDestroyed()) ovWin.hide(); };
  h('overlay:close', () => { ovOpen = false; recorder.holdTill = 0; giveBack(ovWin, () => { if (!ovOpen) ovHide(); }); return true; });
  // 'home' | 'library' | 'edit' + a clip's file: the window opens there
  h('overlay:app', (page, file) => { ovHide(); createWindow(); const go = () => (page === 'home' ? null : send('open-library', page === 'edit' ? { edit: String(file) } : { view: 'library' })); if (win && win.webContents.isLoading()) win.webContents.once('did-finish-load', () => setTimeout(go, 600)); else go(); return true; });
  // everything the quick menu shows, asked for once each time it opens
  h('overlay:data', async () => {
    const s = settings.load(), st = recorder.status(), g = play && games.byExe(play.exe), mode = s.captureMode || 'game';
    const list = (await library.list().catch(() => [])).filter((c) => c.type === 'video').slice(0, 4).map(withUrl);
    return { language: s.language, hotkeys: s.hotkeys, recordHotkey: s.recordHotkey, screenshotHotkey: s.screenshotHotkey,
      running: st.running, recOnly: st.recOnly, recording: st.recording, saving: st.saving, muted: st.muted, sounds: st.sounds, voiceApp: st.voiceApp, voiceName: st.voiceName, micOn: !!(s.audio && s.audio.mic),
      waiting: gamesOnly() && !manualOn && !play && !recorder.running && !recorder.coming && !offByHand, have: recorder.bufferedSeconds(Math.max(0, Date.now() - ovAt) / 1000, true), keep: pro.cap('bufferSeconds', s.bufferSeconds),
      title: (g && g.name) || (play && play.exe) || (!st.running ? '' : mode === 'screen' ? L('الشاشة كاملة', 'Whole screen') : mode === 'device' ? L('كارت التصوير', 'Capture card') : mode === 'window' ? L('نافذة واحدة', 'One window') : ''),
      clips: list.map((c) => ({ file: c.file, name: c.name, url: c.url, thumbUrl: c.thumbUrl, duration: c.duration, created: c.created, favorite: !!c.favorite, game: c.game })) };
  });
  h('overlay:frames', (list) => recorder.frames((Array.isArray(list) ? list : []).map(Number).filter((x) => x > 0).slice(0, 6), ovAt || Date.now()));
  h('overlay:save', (sec) => saveClip(Math.max(5, Math.min(7200, Number(sec) || 60)), 'overlay', null, 'all', { endAt: ovAt, whole: true }));
  h('overlay:mute', (k, on) => (['mic', 'voice'].includes(k) ? recorder.mute(k, !!on) : false));
  h('rec:region', () => { setTimeout(regionShot, 250); return true; });
  h('rec:shot', () => takeShot());
  h('hk:suspend', (on) => { if (on) { globalShortcut.unregisterAll(); if (keyHelper) { const k = keyHelper; keyHelper = null; try { k.kill(); } catch {} } } else registerHotkeys(); return true; });
  h('voice:debug', (on) => voice.setDebug(!!on));

  h('sys:mics', () => recorder.listMics());
  h('sys:devchange', () => { voice.remic(); return true; });
  h('sys:displays', () => recorder.displays());
  const winList = async () => { const r = await bin.run(bin.audioHelper(), ['windows'], { timeout: 8000 }); try { return JSON.parse(r.stdout.trim() || '[]'); } catch { return []; } };
  const jpg = (img, q) => (img && !img.isEmpty() ? 'data:image/jpeg;base64,' + img.toJPEG(q).toString('base64') : '');
  h('sys:windows', winList);
  // window picker: every open window with a small live picture of it
  h('sys:winPreviews', async () => {
    const [list, src] = await Promise.all([winList().catch(() => []), desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 400, height: 225 }, fetchWindowIcons: true }).catch(() => [])]);
    const used = new Set();
    return list.map((w) => {
      const m = src.find((x) => !used.has(x.id) && x.name === w.title) || src.find((x) => !used.has(x.id) && w.title && (x.name.includes(w.title) || w.title.includes(x.name)) && x.name.length > 2);
      if (m) used.add(m.id);
      return { ...w, thumb: m ? jpg(m.thumbnail, 72) : '', icon: m && m.appIcon && !m.appIcon.isEmpty() ? m.appIcon.toDataURL() : '' };
    });
  });
  // id of a screen / window for a LIVE preview (the renderer opens it as a muted video stream)
  h('sys:sourceId', async (kind, key) => {
    if (kind === 'screen') {
      const all = screen.getAllDisplays(), d = all[Number(key) || 0] || all[0];
      const src = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } }).catch(() => []);
      const m = src.find((x) => String(x.display_id) === String(d.id)) || src[Number(key) || 0] || src[0];
      return m ? m.id : '';
    }
    const src = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } }).catch(() => []);
    const m = src.find((x) => x.name === key) || src.find((x) => key && (x.name.includes(key) || key.includes(x.name)) && x.name.length > 2);
    return m ? m.id : '';
  });
  // a sharp picture of one screen (index as in sys:displays)
  h('sys:screenPreview', async (i, w) => {
    const all = screen.getAllDisplays(), d = all[Number(i) || 0] || all[0];
    const W = Math.min(Number(w) || 1280, Math.round(d.size.width * d.scaleFactor));
    const src = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: W, height: Math.round(W * d.size.height / d.size.width) } }).catch(() => []);
    const m = src.find((x) => String(x.display_id) === String(d.id)) || src[Number(i) || 0] || src[0];
    return m ? jpg(m.thumbnail, 85) : '';
  });
  // one window, big, to show exactly how it will look before saving
  h('sys:winPreview', async (title) => {
    const src = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 1280, height: 720 } }).catch(() => []);
    const m = src.find((x) => x.name === title) || src.find((x) => title && (x.name.includes(title) || title.includes(x.name)) && x.name.length > 2);
    return m ? jpg(m.thumbnail, 85) : '';
  });
  h('sys:monitorPreview', async (i) => { const out = path.join(app.getPath('temp'), `smrh_mon_${i}.jpg`); return (await recorder.monitorPreview(i, out)) ? pathToFileURL(out).href + '?t=' + Date.now() : ''; });
  h('sys:pickFolder', async (cur) => { const r = await dialog.showOpenDialog(win, { defaultPath: cur, properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? null : r.filePaths[0]; });
  h('sys:version', () => app.getVersion());
  // help & support: the app's logs with this PC's basics (no sign-in, keys, passwords or links)
  // how much of the PC Qumrh is using (Help → PC usage): measured only from the moment that page asks (src/usage.js)
  const usage = require('./src/usage');
  h('usage:on', () => {
    const s = settings.load();
    const st = usage.start({ dirs: [s.clipsDir, s.bufferDir], back: inBack, saving: () => recorder.saving > 0, send: (d) => send('usage', d),
      kinds: () => { const k = new Map(app.getAppMetrics().map((m) => [m.pid, m.type === 'GPU' ? 'gpu' : 'core'])); try { if (win && !win.isDestroyed()) k.set(win.webContents.getOSProcessId(), 'window'); } catch {} return k; } });
    return { st, pc: usage.pc(), version: app.getVersion(), encoder: recorder.encoder || s.lastEncoder || '', running: recorder.running, mode: s.captureMode, fps: s.fps, resolution: s.resolution, minutes: Math.round((s.bufferSeconds || 0) / 60) };
  });
  h('usage:off', () => { usage.stop(); return true; });
  h('usage:copy', (png) => { const im = nativeImage.createFromDataURL(String(png)); if (im.isEmpty()) throw new Error('no picture'); clipboard.writeImage(im); return true; });
  // The log, made to be understood without a word from the player: this PC, how it is set, what went wrong lately, then everything.
  async function logText(most) {
    const os = require('os'), s = settings.load(), lf = path.join(app.getPath('userData'), 'engine.log');
    let tail = ''; try { const st = fs.statSync(lf), n = Math.min(st.size, most), fd = fs.openSync(lf, 'r'), b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, st.size - n); fs.closeSync(fd); tail = b.toString('utf8'); if (n < st.size) tail = tail.slice(tail.indexOf('\n') + 1); } catch {}
    const gpu = await app.getGPUInfo('basic').catch(() => ({}));
    const hide = /token|webhook|password|secret|key$/i;
    const safe = JSON.parse(JSON.stringify(s, (k, v) => (hide.test(k) ? (v ? '[hidden]' : v) : v)));
    const bad = tail.split(/\r?\n/).filter((l) => /\] (engine )?! |engine stopped|engine ERROR|did not start|failed|refused|NO ENCODER|uncaught|unhandled|problem noted|not possible here|set up again|next encoder|can't show|stands still|black by the|the PC slept|driver stopped/i.test(l)).slice(-120);
    const mem = app.getAppMetrics().reduce((a, m) => a + (m.memory ? m.memory.workingSetSize : 0), 0) / 1024;
    const head = [
      `Qumrh ${app.getVersion()}${STORE ? ' (Microsoft Store)' : ''} — ${new Date().toISOString()} (PC time ${new Date().toString().slice(0, 33)})`,
      `Windows ${os.release()} ${os.arch()} · CPU ${os.cpus()[0] && os.cpus()[0].model} ×${os.cpus().length} · RAM ${Math.round(os.totalmem() / 1073741824)} GB, free ${(os.freemem() / 1073741824).toFixed(1)} · on for ${Math.round(os.uptime() / 3600)} h · Qumrh takes ${Math.round(mem)} MB`,
      `GPU ${((gpu.gpuDevice || []).map((g) => `${g.vendorId}:${g.deviceId}${g.active ? ' (active)' : ''} ${g.driverVersion || ''}`).join(' | ')) || '?'}`,
      `Screens ${screen.getAllDisplays().map((d) => `${Math.round(d.size.width * d.scaleFactor)}x${Math.round(d.size.height * d.scaleFactor)} @${d.displayFrequency} ×${d.scaleFactor} at ${d.bounds.x},${d.bounds.y}${d.internal ? ' (laptop)' : ''}${d.id === screen.getPrimaryDisplay().id ? ' (main)' : ''} ${d.colorDepth} bit`).join(' | ')}`,
      `Recorder ${JSON.stringify(recorder.status())}`,
      `Settings ${JSON.stringify(safe)}`,
      `----- what went wrong (${bad.length}) -----`, ...bad.map((l) => l.slice(0, 400)),
      '----- log -----',
    ].join('\n');
    return scrub(head + '\n' + tail);
  }
  h('sys:logs', () => logText(1_200_000));
  // the same as a file on the desktop, to hand to whoever helps
  h('sys:logsSave', async () => {
    const d = new Date(), p = (n) => String(n).padStart(2, '0'), name = `Qumrh-log-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.txt`;
    const txt = '\ufeff' + await logText(1_500_000); let file = path.join(app.getPath('desktop'), name);
    try { fs.writeFileSync(file, txt, 'utf8'); } catch { file = path.join(app.getPath('documents'), name); fs.writeFileSync(file, txt, 'utf8'); } // a desktop that can't be written to
    shell.showItemInFolder(file); return name;
  });
  // repair: the recorder starts clean (its own temp files, the picked encoder, the failure memory) — clips and settings stay
  h('sys:repair', async () => {
    const os = require('os');
    for (const f of fs.readdirSync(os.tmpdir()).filter((x) => /^(rewynd-job-|qumrh-mark-|qumrh-cut-|rewynd-share-|smrh_)/.test(x))) { try { fs.rmSync(path.join(os.tmpdir(), f), { recursive: true, force: true }); } catch {} }
    try { fs.rmSync(path.join(os.tmpdir(), 'smrh-editor'), { recursive: true, force: true }); } catch {}
    recorder.fails = 0; recorder.lighter = 0; recorder.encoder = null;
    recorder.emit('log', 'repair: fresh start');
    if (recorder.running) await recorder.restart(); else if (signedIn() && !gamesOnly()) await recorder.start().catch(() => {});
    return recorder.status();
  });
  // 1.3.7: straight to YouTube / TikTok (the clip gets Qumrh's mark first, like every video that leaves the app)
  h('up:state', async () => { const cfg = await loadCloudCfg(true); return { on: { yt: !!cfg.youtube, tiktok: !!cfg.tiktok }, links: direct.state() }; });
  h('up:connect', (kind) => direct.connect(kind));
  h('up:cancelConnect', () => direct.cancelConnect());
  h('up:disconnect', (kind) => direct.disconnect(kind));
  h('up:cancel', () => { direct.cancel(); share.cancel(); return true; });
  h('up:send', async (kind, file, opts) => {
    share.begin();
    send('progress', { kind: 'direct', stage: 'prepare', p: 0 });
    const marked = await library.withMark(file, recorder.ffEncoder(), (p) => send('progress', { kind: 'direct', stage: 'prepare', p }));
    if (share.isCancelled()) { if (marked !== file) try { fs.unlinkSync(marked); } catch {} throw new Error('CANCELLED'); }
    try {
      const prog = (p) => send('progress', { kind: 'direct', stage: 'upload', p });
      return kind === 'yt' ? await direct.youtube(marked, opts || {}, prog) : await direct.tiktok(marked, prog);
    } finally { if (marked !== file) try { fs.unlinkSync(marked); } catch {} }
  });
  // 1.3.8 Qumrh Pro
  h('pro:state', async (force) => { await loadCloudCfg(force); await pro.refresh(!!force).catch(() => {}); return { ...pro.state(), free: pro.FREE, storeId: (STORE || cloudCfg.storeLive || cloudCfg.storeMove) ? (cloudCfg.storeId || '') : '', plans: { month: cloudCfg.proMonth || '', year: cloudCfg.proYear || '' } }; });
  h('pro:products', async () => { await loadCloudCfg(); return pro.products(); });
  h('pro:buy', async (plan) => { await loadCloudCfg(true); const id = plan === 'year' ? cloudCfg.proYear : cloudCfg.proMonth; if (!id) return { status: 'NotReady' }; return pro.buy(id, win); });
  h('pro:storePage', async () => { await loadCloudCfg(); if (!cloudCfg.storeId || !(STORE || cloudCfg.storeLive || cloudCfg.storeMove)) return false; return move.openPage(); });
  h('pro:manage', () => shell.openExternal('https://account.microsoft.com/services'));
  h('pro:redeem', async (code) => { const r = await pro.redeem(code); return { ...r, state: pro.state() }; }); // 1.3.9 a Pro code from the owner
  h('cloud:list', () => community.api('GET', '/api/s/cloud'));
  h('cloud:delete', (id) => community.api('DELETE', '/api/s/cloud/' + encodeURIComponent(id)));
  h('crash:pending', () => crashRead().map((r) => ({ kind: r.kind, msg: r.msg, version: r.version, at: r.at, info: r.info, log: r.log })));
  h('crash:send', async (always) => { if (always) settings.save({ crashReports: 'always' }); return crashSend(); });
  h('crash:drop', (never) => { crashWrite([]); if (never) settings.save({ crashReports: 'never' }); return true; });
  h('crash:ui', (msg) => crashNote('renderer', msg));
  h('sys:log', (m) => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'engine.log'), `[${new Date().toISOString()}] ui ${String(m).slice(0, 2000)}\n`); } catch {} });
  h('sys:testSound', async (name) => { const t = toastWindow(); await toastReady; if (!t.isDestroyed()) t.webContents.executeJavaScript(`window.rwPlay(${JSON.stringify(String(name))})`).catch(() => {}); return true; });
  h('sys:open', (url) => openSafe(url));
  h('sys:cloud', () => share.cloud());

  h('upd:check', async () => {
    if (STORE) { const n = await pro.storeUpdates().catch(() => 0); return (pendingUpdate = n ? { store: true, version: '', notes: null } : null); }
    const u = await updater.check(); if (u) { await loadCloudCfg(true).catch(() => {}); if (cloudCfg.storeLive) u.store = true; }
    return (pendingUpdate = u);
  });
  // 1.3.9 moving to the Microsoft Store version
  h('move:state', async () => { await loadCloudCfg(true).catch(() => {}); return move.state(); });
  h('move:open', () => move.openPage());
  h('move:installed', () => move.installed());
  h('move:lock', async () => {
    if (STORE) return false;
    moveLocked = true;
    try { globalShortcut.unregisterAll(); } catch {}
    if (keyHelper) { const k = keyHelper; keyHelper = null; try { k.kill(); } catch {} }
    try { if (recorder.running) { manualOn = false; await recorder.stop(); } } catch {}
    if (!recorder._lockWrap) { const st = recorder.start.bind(recorder); recorder.start = async (...a) => (moveLocked ? undefined : st(...a)); recorder._lockWrap = true; }
    buildTray(); send('status', recorder.status());
    return true;
  });
  h('move:finish', () => move.finish(() => { try { recorder.stop(); } catch {} }));
  h('move:old', () => move.oldCopy());
  h('move:apps', () => move.openInstalledApps());
  h('sys:store', () => STORE);
  h('upd:get', () => pendingUpdate);
  h('upd:install', async () => {
    const u = pendingUpdate;
    if (STORE) return pro.storeUpdate(win); // the Store downloads it and shows its progress
    if (u && u.store) return { store: true, opened: move.openPage() }; // from 1.3.9 updates come from the Microsoft Store
    const L0 = settings.load().language === 'en' ? 'en' : 'ar'; const n = (u && u.notes && (u.notes[L0] || u.notes.ar || u.notes.en)) || '';
    if (u) settings.save({ whatsNew: { version: u.version, notes: String(n).trim() } });
    // the update shows in its own window (the setup's look); Qumrh's window steps aside until it is done
    const uw = updateWindow(L0, u);
    if (win && !win.isDestroyed()) win.hide();
    try { return await updater.install(pendingUpdate, (p, g, t, kind) => { send('progress', { kind: 'update', p }); uw.progress(p, g, t, kind); }, () => uw.say('go'), { lang: L0 }); }
    catch (e) { uw.close(); if (win && !win.isDestroyed()) win.show(); throw e; }
  });
  h('upd:skip', (v) => settings.save({ skipVersion: v }));

  ipcMain.on('win', (_e, act) => {
    if (!win || !ownFrame(_e)) return;
    if (act === 'min') win.minimize();
    else if (act === 'max') win.isMaximized() ? win.unmaximize() : win.maximize();
    else if (act === 'close') win.close();
    else if (act === 'fullscreen') win.setFullScreen(!win.isFullScreen());
  });
}

// ---- events from engine ----
recorder.on('status', (s) => { send('status', s); buildTray(); inputsSync(); });
// what the person can put right themselves is said once, in plain words
let toldOnce = '';
recorder.on('problem-shown', (k) => {
  if (toldOnce === k) return; toldOnce = k;
  if (k === 'media') toast(L('Windows ينقصه جزء الصوت والفيديو', 'Windows is missing its media parts'), L('ثبّت Media Feature Pack من ميزات Windows الاختيارية', 'Install the Media Feature Pack from Windows optional features'), 'err', false);
  else toast(L('ملف التسجيل غير موجود', 'The recording program is missing'), L('ربما حذفه برنامج الحماية، أعد تثبيت Qumrh', 'Your antivirus may have removed it: install Qumrh again'), 'err', false);
});
recorder.on('saving', (p) => { if (win && !win.isDestroyed() && win.isVisible() && !win.isMinimized()) send('saving', p); }); // how far the clip being put together is
library.setOnThumbs(() => send('thumbs', true));
recorder.on('clip', async (c) => {
  recorder.adding++; send('status', recorder.status()); // the window says "saving" until the clip is really in the library
  try { await addClip(c); } finally { recorder.adding--; send('status', recorder.status()); }
});
async function addClip(c) {
  const fc = settings.load().facecam;
  const e = await library.register({ ...c, facecam: fc && fc.enabled && fc.device && c.source !== 'screenshot' ? { corner: fc.corner || 'br', size: fc.size || 24 } : null });
  if (c.source !== 'screenshot') { const mk = markersFor(c, e); if (mk.length) Object.assign(e, library.update(e.name, { markers: mk })); }
  if (c.began && settings.load().inputKeys && e.duration) { const k = inputs.clip(c.began, e.duration); if (k) { library.keysSave(e.name, k); e.keys = true; } } // the keys pressed in this clip
  checkDisk();
  send('clip', withUrl({ ...e, file: e.file || c.file })); phone.changed(); remote.changed(true);
  if (ovOpen && ovWin && !ovWin.isDestroyed()) ovWin.webContents.send('clip', true);
}
recorder.on('log', (m) => { send('log', m); try { fs.appendFileSync(path.join(app.getPath('userData'), 'engine.log'), `[${new Date().toISOString()}] ${m}\n`); } catch {} });
// each phrase does one thing: save a clip (its own length), take a screenshot, or start / stop a recording
// "Rewind" / «ريويند» heard: save a clip. For 8 seconds Alt+Backspace takes it back (deleted at once).
const UNDO_KEY = 'Alt+Backspace';
let undoVoice = null;
voice.on('hit', async () => {
  const s = settings.load();
  const files = await saveClip(s.voice.seconds || 60, 'voice', L('ريويند', 'Rewind'));
  if (!files || !files.length) return;
  if (undoVoice) clearTimeout(undoVoice.timer);
  undoVoice = { files, timer: setTimeout(() => { undoVoice = null; }, 8000) };
  toast(L('حُفظت بالصوت', 'Saved by voice'), L(`${UNDO_KEY} للتراجع`, `${UNDO_KEY} to undo`), 'ok', false);
});
async function undoLastVoice() {
  const u = undoVoice; if (!u) return; clearTimeout(u.timer); undoVoice = null;
  let n = 0;
  // the clip may have been moved into its game's folder: find it by name
  const stems = u.files.map((f) => path.basename(f).replace(/\.mp4$/i, ''));
  const found = (await library.list().catch(() => [])).filter((c) => stems.some((x) => c.name.startsWith(x))).map((c) => c.file);
  for (const f of found.length ? found : u.files) { for (let i = 0; i < 6; i++) { try { await library.remove(f); n++; break; } catch { await new Promise((r) => setTimeout(r, 400)); } } }
  toast(n ? L('حُذفت اللقطة', 'Clip deleted') : L('تعذّر الحذف', 'Could not delete'), '', n ? 'ok' : 'err', false);
  send('clips-changed'); remote.changed();
}
voice.on('heard', (s) => send('voice-heard', s));
voice.on('model', (s) => send('voice-model', s));
voice.on('level', (l) => send('voice-level', l));
voice.on('log', (m) => { send('log', m); try { fs.appendFileSync(path.join(app.getPath('userData'), 'engine.log'), `[${new Date().toISOString()}] ${m}\n`); } catch {} });

// the clips folder is watched: files deleted / added in Explorer show up in Qumrh at once
let folderWatch = null, folderTimer = null;
function watchClips() {
  try { if (folderWatch) folderWatch.close(); } catch {}
  try {
    const dir = settings.load().clipsDir; fs.mkdirSync(dir, { recursive: true });
    folderWatch = fs.watch(dir, { recursive: true }, (ev, name) => {
      if (name && (/(^|[\\/])\.[^\\/]+([\\/]|$)/.test(name) || /\.part$/i.test(name))) return; // our own notes, the replay buffer (a new piece every 2 s when it sits in this folder), unfinished files
      if (name && /\.[a-z0-9]{2,4}$/i.test(name) && !/\.(mp4|png)$/i.test(name)) return;   // other files; folders still count
      clearTimeout(folderTimer); folderTimer = setTimeout(() => { send('thumbs', true); phone.changed(); }, 350);
    });
    folderWatch.on('error', () => setTimeout(watchClips, 3000));
  } catch {}
}

phone.init({
  changed: () => remote.changed(),
  list: () => library.list(), status: () => recorder.status(),
  save: (sec) => saveClip(sec, 'phone'), shot: () => takeShot(), rec: () => toggleRecording(),
  replay: () => toggleBuffer(), screen: (i) => switchScreen(i),
  // the phone's window picker: every open window with a small picture (smaller than the PC's, it goes over Wi-Fi)
  windows: async () => {
    const [list, src] = await Promise.all([
      bin.run(bin.audioHelper(), ['windows'], { timeout: 8000 }).then((r) => JSON.parse(r.stdout.trim() || '[]')).catch(() => []),
      desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 320, height: 180 }, fetchWindowIcons: true }).catch(() => []),
    ]);
    const used = new Set();
    return list.slice(0, 30).map((w) => {
      const m = src.find((x) => !used.has(x.id) && x.name === w.title) || src.find((x) => !used.has(x.id) && w.title && (x.name.includes(w.title) || w.title.includes(x.name)) && x.name.length > 2);
      if (m) used.add(m.id);
      return { title: w.title, exe: w.exe, value: w.value, thumb: m && !m.thumbnail.isEmpty() ? 'data:image/jpeg;base64,' + m.thumbnail.toJPEG(60).toString('base64') : '', icon: m && m.appIcon && !m.appIcon.isEmpty() ? m.appIcon.resize({ width: 32 }).toDataURL() : '' };
    });
  },
  set: (patch) => applySettings(patch).then(() => send('settings-changed', true)), // only the few keys phone.js lets through
  log: (m) => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'engine.log'), `[${new Date().toISOString()}] ${m}\n`); } catch {} },
});

app.on('second-instance', (_e, argv) => {
  // 1.3.9 the Store version was opened while this (website) version runs: finish the move to it
  if (!STORE && move.isStoreExe(argv)) { createWindow(); const go = () => send('store-move', { arrived: true }); if (win && win.webContents.isLoading()) win.webContents.once('did-finish-load', () => setTimeout(go, 600)); else go(); return; }
  if (!runCommand(argv)) createWindow();
});
app.on('window-all-closed', () => { /* stay in tray */ });
app.on('will-quit', () => { require('./src/usage').stop(); phone.stop(); remote.stop(); require('./src/live').stop(); if (fgWatch) try { fgWatch.kill(); } catch {} globalShortcut.unregisterAll(); if (keyHelper) try { keyHelper.kill(); } catch {} voice.stop(); recorder.stop(); });

// ---- the update window: the same look as Qumrh's setup; the setup window opens in its place to finish ----
function updateWindow(lang, u) {
  const w = new BrowserWindow({ width: 860, height: 540, frame: false, transparent: true, resizable: false, maximizable: false, fullscreenable: false, show: false, center: true, icon: icon(), title: 'Qumrh', backgroundColor: '#00000000', webPreferences: { contextIsolation: true, nodeIntegration: false } });
  w.loadFile(path.join(__dirname, 'renderer', 'updating.html'), { query: { lang, from: app.getVersion(), to: (u && u.version) || '' } });
  w.once('ready-to-show', () => w.show());
  const js = (code) => { if (!w.isDestroyed()) w.webContents.executeJavaScript(code).catch(() => {}); };
  return {
    progress: (p, g, t, kind) => js(`setP(${(Number(p) || 0) * (updater.SHARE[kind] || 0.7)}, ${g || 0}, ${t || 0})`),
    say: (k) => js(`setMsg(${JSON.stringify(k)})`),
    close: () => { if (!w.isDestroyed()) w.destroy(); },
  };
}

// ---- start: a small loading screen checks for an update; if there is one it downloads and installs by itself ----
let startCheckFailed = false;
async function startupUpdate(hidden) {
  const lang = settings.load().language === 'en' ? 'en' : 'ar';
  const M = { check: lang === 'en' ? 'Checking for updates…' : 'جاري البحث عن تحديث…', dl: lang === 'en' ? 'Downloading update' : 'جاري تنزيل التحديث', go: lang === 'en' ? 'Installing…' : 'جاري التثبيت…' };
  let sp = null;
  if (!hidden) {
    sp = new BrowserWindow({ width: 380, height: 150, frame: false, transparent: true, resizable: false, skipTaskbar: false, show: false, center: true, alwaysOnTop: false, icon: icon(), title: 'Qumrh', backgroundColor: '#00000000', webPreferences: { contextIsolation: true, nodeIntegration: false } });
    sp.loadFile(path.join(__dirname, 'renderer', 'splash.html'), { query: { lang, m: M.check } }); sp.once('ready-to-show', () => sp.show());
  }
  const t0 = Date.now();
  const say = (js) => { if (sp && !sp.isDestroyed()) sp.webContents.executeJavaScript(js).catch(() => {}); };
  const u = STORE ? null : await Promise.race([updater.check().catch(() => { startCheckFailed = true; return null; }), new Promise((r) => setTimeout(() => { startCheckFailed = true; r(null); }, 6000))]);
  if (u) { await loadCloudCfg(true).catch(() => {}); if (cloudCfg.storeLive) { u.store = true; pendingUpdate = u; } }
  if (u && !u.store) {
    // the update gets the setup's look: the small loading screen gives way to the update window
    if (sp && !sp.isDestroyed()) sp.destroy();
    sp = null;
    const uw = updateWindow(lang, u);
    try {
      const notes = (u.notes && (u.notes[lang] || u.notes.ar || u.notes.en)) || '';
      settings.save({ whatsNew: { version: u.version, notes: String(notes).trim() } });
      await updater.install(u, (p, g, t, kind) => uw.progress(p, g, t, kind), () => uw.say('go'), { lang });
      return true; // the setup window closes Qumrh and opens it again
    } catch (e) { settings.save({ whatsNew: null }); uw.close(); }
  }
  if (sp && !sp.isDestroyed()) {
    // keep the logo on screen long enough to see its rewind animation, then fade out
    const left = 1500 - (Date.now() - t0); if (left > 0) await new Promise((r) => setTimeout(r, left));
    say(`document.body.classList.add('out')`); await new Promise((r) => setTimeout(r, 260));
    if (!sp.isDestroyed()) sp.destroy();
  }
  return false;
}

// ---- Windows notifications: likes, comments, replies, mentions and new followers while Qumrh is not in front ----
let noteTimer = null;
async function noteWatch() {
  clearTimeout(noteTimer); noteTimer = setTimeout(noteWatch, 90e3);
  try {
    const s = settings.load();
    if (s.desktopNotes === false || !community.signedIn() || !Notification.isSupported()) return;
    if (win && !win.isDestroyed() && win.isVisible() && win.isFocused()) return; // the bell in the app shows them
    const r = await community.api('GET', '/api/s/notes');
    const last = s.lastNoteToast || 0;
    const fresh = (r.notes || []).filter((n) => !n.seen && n.created > last).sort((a, b) => a.created - b.created);
    if (!fresh.length) return;
    settings.save({ lastNoteToast: fresh[fresh.length - 1].created });
    if (!last) return; // first run: don't flood with old ones
    const ar = s.language !== 'en';
    const what = (n) => ({ like: L('أعجبه مقطعك', 'liked your clip'), comment: L('علّق على مقطعك', 'commented on your clip'), reply: L('ردّ على تعليقك', 'replied to your comment'), mention: L('أشار إليك في تعليق', 'mentioned you in a comment'), follow: L('بدأ متابعتك', 'started following you') }[n.kind] || '');
    const show = (title, body, n) => {
      const nt = new Notification({ title, body, icon: icon(), silent: false });
      nt.on('click', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } if (n) send('open-note', { post: n.post, handle: n.user.handle }); });
      nt.show();
    };
    if (fresh.length > 3) show('Qumrh', ar ? `لديك ${fresh.length} إشعارات جديدة` : `You have ${fresh.length} new notifications`, null);
    else for (const n of fresh) show(n.user.name, `${what(n)}${n.body ? ': ' + n.body : ''}`.slice(0, 180), n);
    void ar;
  } catch {}
}

// a new logo: the shortcuts (desktop, Start menu, pinned to the taskbar) point at a copy of the current icon,
// so the small update (which doesn't replace the .exe) still shows the new logo everywhere
function refreshShortcutIcons() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  try {
    const ico = path.join(app.getPath('userData'), `qumrh-icon-${app.getVersion()}.ico`);
    if (!fs.existsSync(ico)) {
      fs.writeFileSync(ico, fs.readFileSync(path.join(__dirname, 'assets', 'icon.ico')));
      for (const f of fs.readdirSync(app.getPath('userData'))) if (/^qumrh-icon-.*\.ico$/.test(f) && path.join(app.getPath('userData'), f) !== ico) { try { fs.unlinkSync(path.join(app.getPath('userData'), f)); } catch {} }
    }
    const ad = app.getPath('appData');
    const dirs = [app.getPath('desktop'), path.join(ad, 'Microsoft', 'Windows', 'Start Menu', 'Programs'), path.join(ad, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar')];
    const exe = process.execPath.toLowerCase();
    for (const d of dirs) {
      let list = []; try { list = fs.readdirSync(d).filter((f) => f.toLowerCase().endsWith('.lnk')); } catch { continue; }
      for (const f of list) {
        const lnk = path.join(d, f);
        try {
          const l = shell.readShortcutLink(lnk);
          if (String(l.target || '').toLowerCase() !== exe || String(l.icon || '').toLowerCase() === ico.toLowerCase()) continue;
          shell.writeShortcutLink(lnk, 'update', { icon: ico, iconIndex: 0 });
        } catch {}
      }
    }
  } catch {}
}

const aboveFree = (s) => s.bufferSeconds > pro.FREE.bufferSeconds || s.bitrate > pro.FREE.bitrate || Number(s.fps) > pro.FREE.fps || (s.resolution === 'native' ? Math.max(0, ...screen.getAllDisplays().map((d) => Math.round(d.size.height * d.scaleFactor))) : Number(s.resolution) || 0) > pro.FREE.height;
app.whenReady().then(async () => {
  setTimeout(refreshShortcutIcons, 4000);
  ipc();
  const s0 = settings.load();
  const hidden0 = (process.argv.includes('--hidden') || (STORE && require('os').uptime() < 240)) && s0.startMinimized && !s0.firstRun;
  let release = null;
  if (!hidden0) { showHeld = new Promise((r) => { release = r; }); createWindow(); }
  if (await startupUpdate(hidden0)) { if (win && !win.isDestroyed()) win.destroy(); return; }
  showHeld = null; if (release) release();
  // 1.2.4: Qumrh's helper programs are called qumrh-*; copies with the old rewynd-* names (left by a small update) go
  if (app.isPackaged) for (const o of ['bin/rewynd-audio.exe', 'bin/rewynd-voice.exe', 'obs']) { try { fs.rmSync(path.join(process.resourcesPath, o), { recursive: true, force: true }); } catch {} } // what older versions left behind
  // 1.2.2: everyone signs in once more, so every player sees the new way in (pull the logo's arrows)
  if (!settings.load().signout122) { settings.save({ signout122: true }); if (community.signedIn()) await community.signOut().catch(() => {}); }
  const s = settings.load();
  // "A specific window" is not kept between runs (that window is rarely open next time): back to "Game only"
  if (s.captureMode === 'window') settings.save({ captureMode: 'game' });
  if (!STORE) app.setLoginItemSettings({ openAtLogin: !!s.startWithWindows, args: ['--hidden'] });
  // the Store starts Qumrh at sign-in without arguments: a start in the first minutes after boot counts as "at sign-in"
  const atLogin = process.argv.includes('--hidden') || (STORE && require('os').uptime() < 240);
  const hidden = atLogin && s.startMinimized && !s.firstRun;
  if (!hidden || !signedIn()) createWindow(); // no account yet: always open the window so the sign-in shows
  // the menu over the game is no longer loaded at start: it is made ready when a game starts (or the first time it is opened)
  buildTray();
  registerHotkeys();
  startFgWatch(); // 1.4.7: first of all: a game that was open before Qumrh is seen (and recorded) seconds earlier
  watchClips();
  phone.start();
  games.library(); // read the Steam/Epic games once in the background (game detection and the game picker use it)
  startKills();
  setTimeout(() => updatePresence().catch(() => {}), 8000);
  // 1.3.8 Qumrh Pro: what this player has (Store licence on this PC + the account), again every 6 hours
  let proWas = pro.active();
  // 1.5.0: the server ended the sign-in while Qumrh was open (a ban, or signed out everywhere): what is being recorded is finished and
  // kept, nothing more is recorded, and the window shows the way in with the reason
  community.watchOut(async (why) => {
    if (recorder.rec) await toggleRecording('stop').catch(() => {});
    manualOn = false; gameRun = null; endPlay(); if (recorder.running || recorder.coming) await recorder.stop().catch(() => {});
    buildTray(); send('status', recorder.status()); send('signed-out', why || {}); pro.refresh(true).catch(() => {});
    if (why && why.banned) toast(L('حُظر هذا الحساب', 'This account was banned'), why.reason || L('توقف Qumrh على هذا الجهاز', 'Qumrh stopped on this PC'), 'err');
    else toast(L('انتهت جلستك', 'You were signed out'), L('سجّل الدخول من جديد ليعود التسجيل', 'Sign in again to record'), 'err');
  });
  pro.init({ community, cfg: () => cloudCfg, onAccount: () => send('account'), onChange: (st) => {
    send('pro', st);
    if (!!st.active === proWas) return; proWas = !!st.active;
    const s = settings.load(); // the recorder uses more than the free limit only with Pro: restart it when that changes what it records
    const tall = s.resolution === 'native' ? Math.max(0, ...screen.getAllDisplays().map((d) => Math.round(d.size.height * d.scaleFactor))) : Number(s.resolution) || 0;
    if (recorder.running && !recorder.rec && (s.bufferSeconds > pro.FREE.bufferSeconds || s.bitrate > pro.FREE.bitrate || tall > pro.FREE.height || Number(s.fps) > pro.FREE.fps)) recorder.restart(500);
  } });
  // 1.4.11 the phone app as a remote: what this PC is doing, and the few things it may ask for
  remote.init({ ctl: {
    encoder: () => recorder.ffEncoder(),
    sessions: () => sessionsLoad().map((x) => ({ g: x.game, a: x.start, b: x.end, s: x.played })),
    pic: () => (play && recorder.running ? recorder.still() : ''), // only a game, never the desktop
    state: () => { const s = settings.load(), r = recorder.status(); return { held: r.running ? Math.round(recorder.bufferedSeconds()) : 0, on: r.running ? 1 : 0, rec: r.recording ? r.recording.since : 0, save: r.saving ? 1 : 0, buf: s.bufferSeconds || 600, len: [...new Set((s.hotkeys || []).map((h) => h.seconds).filter(Boolean))].sort((a, b) => a - b), game: play ? games.label(play.exe, play.path) : '', v: app.getVersion() }; },
    run: async (act, sec, ago, o = {}) => {
      if (act === 'save') { if (!recorder.running && !recorder.coming) return false; const f = await saveClip(Math.max(5, Math.min(3600, sec || 60)), 'phone', null, 'all', { endAt: Date.now() - ago }); return !!(f && f.length); } // the clip ends when the phone was pressed, not when the order got here
      if (act === 'shot') { await takeShot(); return true; }
      // 1.4.12 the library from the phone: clips go to the Recycle Bin (never deleted for good from there), or get another name
      if (act === 'del' || act === 'ren') {
        const all = await library.list(), l = (o.clips || []).map((k) => all.find((c) => remote.keyOf(c.name) === k)).filter((c) => c && library.isOwnFile(c.file)); if (!l.length) throw new Error('gone');
        let bad = 0;
        if (act === 'del') { for (const c of l) try { await library.remove(c.file, true); } catch { bad++; } }
        else {
          const c = l[0], name = String(o.name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/[. ]+$/, '').trim().slice(0, 100); if (!name || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name)) throw new Error('name');
          const to = path.join(path.dirname(c.file), name + path.extname(c.file));
          if (path.basename(to) !== c.name) {
            if (fs.existsSync(to) && to.toLowerCase() !== c.file.toLowerCase()) throw new Error('exists');
            try { library.rename(c.file, name); } catch { throw new Error('busy'); }
            if (!fs.existsSync(to)) throw new Error('busy');
          }
        }
        send('clips-changed'); await remote.now(); if (bad) throw new Error('busy'); return true;
      }
      if (act === 'rec') { await toggleRecording('start'); return !!recorder.rec; }
      if (act === 'stop') { await toggleRecording('stop'); return !recorder.rec; }
      if (act === 'on' || act === 'off') { const r = recorder.status().running; if (r !== (act === 'on')) await toggleBuffer(); return recorder.status().running === (act === 'on'); }
      return false;
    },
  }, community, pro, onState: (x) => send('remote', x), log: (m) => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'engine.log'), `[${new Date().toISOString()}] ${m}\n`); } catch {} } });
  move.init(() => cloudCfg);
  // 1.4.7: someone recording above the free limits had the replay start with the free ones, then start all over ten seconds
  // later when their Pro was confirmed (and lose what it held). Their Pro is asked about first; the replay waits up to 4 s for it.
  { const ask = () => loadCloudCfg().then(() => pro.refresh(true)).catch(() => {});
    if (signedIn() && aboveFree(s)) { const first = ask(); recorder.waitFor = Promise.race([first, new Promise((r) => setTimeout(r, 4000))]); } else setTimeout(ask, 6000); }
  setInterval(() => pro.refresh(true).catch(() => {}), 6 * 3600e3);
  setInterval(() => pro.tick().catch(() => {}), 30e3);
  // 1.5.0 the open line to qumrh.com: orders from the phone, messages, Pro and bans arrive the moment they happen
  const live = require('./src/live');
  live.init({ where: () => { const t = community.token(); return t ? { token: t, url: `${require('./src/share').cloud()}/api/s/live?v=${app.getVersion()}${settings.load().phoneApp === false ? '' : '&pc=' + remote.pcId()}` } : null; },
    onUp: (on) => remote.line(on), log: (m) => recorder.emit('log', m),
    onMsg: (m) => { if (remote.said(m)) return; if (m.t === 'n' || m.t === 'dm' || m.t === 'tk') send('live', m); else if (m.t === 'me' || m.t === 'look' || m.t === 'out') pro.ping().catch(() => {}); } });
  powerMonitor.on('resume', () => setTimeout(() => live.now(), 1500)); // 1.3.9 the owner's gifts, codes and removals show within seconds
  let pingAt = 0; app.on('browser-window-focus', () => { if (Date.now() - pingAt > 5000) { pingAt = Date.now(); pro.ping().catch(() => {}); } }); // 1.4.1: and the moment Qumrh is opened again
  // laptops: instant replay rests while unplugged (only when the person turned it on), never in the middle of a recording
  powerMonitor.on('on-battery', async () => {
    if (!settings.load().pauseOnBattery || !recorder.running || recorder.rec || recorder.saving) return;
    pausedForBattery = true; await recorder.stop().catch(() => {}); buildTray(); send('status', recorder.status());
    toast(L('توقف التسجيل في الخلفية', 'Instant replay paused'), L('الجهاز يعمل على البطارية', 'Running on battery'), 'ok', false);
  });
  powerMonitor.on('on-ac', async () => {
    if (!pausedForBattery) return; pausedForBattery = false;
    if (recorder.running || !signedIn()) return;
    // "Game only": the game still open starts it again (with its close watch); otherwise the next game will
    if (gamesOnly()) { if (play && play.byGame) { await recorder.start().catch(() => {}); buildTray(); send('status', recorder.status()); } return; }
    await recorder.start().catch(() => {}); buildTray(); send('status', recorder.status());
  });
  setTimeout(noteWatch, 20000);
  // which small updates fit this install (written to the log once, to check against the published one)
  if (app.isPackaged && !STORE) setTimeout(() => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'engine.log'), `[${new Date().toISOString()}] install fingerprint ${updater.fingerprint()}\n`); } catch {} }, 30000);
  setTimeout(checkDisk, 20000); setInterval(checkDisk, 10 * 60e3);
  runCommand(process.argv);
  setTimeout(() => library.cleanup().catch(() => {}), 60000); setInterval(() => library.cleanup().catch(() => {}), 3600 * 1000);
  setTimeout(toastWindow, 400); // warm up the overlay so the first notice is instant

  if (s.autoStartBuffer && !s.firstRun && !gamesOnly() && signedIn()) recorder.start().catch((e) => recorder.emit('log', 'start failed ' + e.message));
  voice.start();
  // shown once after an update, only when the owner wrote "what's new"
  const wn = s.whatsNew;
  if (wn && wn.version === app.getVersion()) { settings.save({ whatsNew: null }); if (wn.notes) setTimeout(() => { createWindow(); const go = () => send('whats-new', wn); if (win.webContents.isLoading()) win.webContents.once('did-finish-load', () => setTimeout(go, 600)); else go(); }, 800); }
  else if (wn) settings.save({ whatsNew: null });
  // every 6 hours; if the site could not be reached, try again every 30 minutes until it answers
  if (!STORE) { let nextAt = Date.now() + (startCheckFailed ? 30 * 60e3 : 6 * 3600e3);
    setInterval(async () => { if (Date.now() < nextAt) return;
      try { const u = await updater.check(); if (u) { await loadCloudCfg(true).catch(() => {}); if (cloudCfg.storeLive) u.store = true; pendingUpdate = u; send('update', u); } nextAt = Date.now() + 6 * 3600e3; }
      catch { nextAt = Date.now() + 30 * 60e3; } }, 60e3); } // installed on the next start
  // 1.3.9 the Store version: Windows updates it by itself; Qumrh also says so when the Store has a newer one
  if (STORE) { const ask = async () => { const n = await pro.storeUpdates().catch(() => 0); if (n) { pendingUpdate = { store: true, version: '', notes: null }; send('update', pendingUpdate); } };
    setTimeout(ask, 45e3); setInterval(ask, 6 * 3600e3); }
});
