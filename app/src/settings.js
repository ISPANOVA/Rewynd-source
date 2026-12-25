// Settings stored locally in %APPDATA%\Rewynd\settings.json — nothing leaves the PC.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const file = () => path.join(app.getPath('userData'), 'settings.json');

function defaults() {
  const videos = path.join(app.getPath('videos'), 'Qumrh');
  return {
    firstRun: true,
    language: 'ar',
    clipsDir: videos,
    bufferDir: app.getPath('temp'),
    bufferSeconds: 600,          // keep the last 10 minutes on DISK (not RAM)
    gameProfiles: [],            // 1.4.4: a game's own settings [{ exe, name, on, bufferSeconds, fps, resolution, bitrate, gameVolume, micVolume, voiceVolume }]
    fps: 30,                     // 30 is light on the graphics card while playing; 60+ is a choice (with a warning)
    resolution: 'native',        // native | 1440 | 1080 | 720
    bitrate: 16,                 // Mbps
    encoder: 'auto',             // auto | h264_nvenc | h264_qsv | h264_amf | libx264
    monitors: [0],               // ddagrab output indexes
    monitorMode: 'separate',     // separate | combined
    showCursor: true,
    inputKeys: false,            // 1.4.7: keep the game keys pressed with each clip, to show them on the video in the editor (off until it is turned on)
    captureMode: 'game',         // screen | window | game (game = record only while a game runs)
    captureWindow: '',           // "title:class:exe" of the chosen window
    audio: {
      game: true,                // everything except the voice-chat app
      voiceApp: true,            // Discord (separate track)
      voiceAppExe: 'Discord',
      mic: true,
      micId: 'default',
      micVolume: 1.0,
      noiseSuppression: true,
      gameVolume: 1.0,
      voiceVolume: 1.0,
      perApp: true,              // a separate track per app (named apps) + "Other sounds"
      apps: 'chrome, spotify'    // apps that get a track of their own (exe names)
    },
    hotkeys: [
      { accel: 'Alt+F10', seconds: 60 },
      { accel: 'Alt+F9', seconds: 300 },
      { accel: 'Alt+F8', seconds: 600 }
    ],
    recordHotkey: 'Alt+F11',
    screenHotkey: 'Alt+F5',      // screen recording: move to the next screen
    markHotkey: 'Alt+F7',        // drop a marker on the timeline while playing (shown in the editor)
    replayHotkey: 'Alt+F6',      // play the last clip in a small window over the game
    tourDone: false,             // the short first-run tour was seen
    diskWarnGB: 5,               // warn when the clips drive has less free space than this
    screenshotHotkey: 'Alt+F12',
    voice: {
      enabled: false,            // say "Rewind" / «ريويند» to save a clip — 1.4.3: off until the user turns it on (it costs memory while on)
      seconds: 60,               // how much the word saves
      ignorePc: true,            // ignore the word when the PC itself plays it (videos, the game, a voice call)
      phrases: []                // old recorded phrases (no longer used)
    },
    discordWebhook: '',
    folderLimitGB: 0,            // 0 = unlimited; otherwise oldest clips go to Recycle Bin
    organizeByGame: true,        // each game gets its own folder inside the clips folder
    cleanupDays: 0,              // 0 = off; otherwise unstarred clips older than this go to the Recycle Bin
    cleanupMinFreeGB: 0,         // 0 = off; otherwise oldest unstarred clips go when the drive has less free space than this
    sounds: { clip: 'qumrh', shot: 'qumrh_shot', rec: 'qumrh_rec' }, // sound per save type ('off' = silent); Qumrh's own sounds by default
    overlayCorner: 'tr',
    overlayHotkey: 'Ctrl+Shift+Z', // opens the quick menu over any game / the desktop
    regionHotkey: 'Ctrl+Shift+X',  // pick a part of the screen -> saved + copied (paste anywhere)
    gameHint: true,              // remind the shortcuts when a game opens
    theme: 'rewynd',              // colour theme of the app
    vibrate: true,               // controller buzz when something is saved         // where the in-game notice appears: tr | tl | br | bl
    facecam: { enabled: false, device: '', corner: 'br', size: 24 }, // camera in a corner of the clip (size = % of width)
    phone: { enabled: false, port: 7878, token: '', control: true, library: true }, // control from a phone on the same Wi-Fi
    phoneCtl: true, // 1.4.11: the phone app may also save clips and start or stop recording here
    phoneApp: true, // 1.4.10: the phone app may show this PC's library (only after the player connects it from the phone)
    startWithWindows: true,
    startMinimized: true,
    soundCue: true,
    uiSounds: true,            // interface sounds (the tape rewind of the sign-in, the logo turn)
    closeSave: 300,              // when a game closes (or crashes): keep its last N seconds (0 = off)
    discordStatus: true,
  videoFormat: 'h264', // 'h264' | 'hevc' | 'av1' (1.3.7)
  crashReports: 'ask', // 'ask' | 'always' | 'never'         // "Playing FC 27 · Clipping with Qumrh" on the player's Discord profile while a game is played
    autoKills: true,             // a clip by itself for kills in Counter-Strike 2 and League of Legends
    pauseOnBattery: false,       // laptops: instant replay stops while unplugged and comes back when plugged in
    noOverlap: true,             // a new clip never repeats footage already in the previous one
    cooldownSeconds: 6,          // same trigger fired again within this time = one clip
    autoStartBuffer: true,
    desktopNotes: true, // Windows notifications for likes, comments and follows
    motion: 'on', // interface animations even if Windows animations are off
    recordWhen: 'games', // 'games' = only while a game runs (lightest), 'always' = the whole time
    skipVersion: '',
    whatsNew: null
  };
}

let cache = null;

// the sign-in is kept encrypted by Windows for this Windows account only (a copied settings file is useless elsewhere)
let ss = null;
const sstore = () => { if (ss === null) { try { const { safeStorage } = require('electron'); ss = safeStorage && safeStorage.isEncryptionAvailable() ? safeStorage : false; } catch { ss = false; } } return ss; };
const SECRET = ['socialToken'];
function toDisk(o) {
  const out = { ...o }, st = sstore();
  if (st) for (const k of SECRET) { if (o[k]) { try { out[k + 'Enc'] = st.encryptString(String(o[k])).toString('base64'); out[k] = ''; } catch {} } else { delete out[k + 'Enc']; } }
  return JSON.stringify(out, null, 2);
}
function fromDisk(raw) {
  const st = sstore();
  for (const k of SECRET) { if (raw[k + 'Enc'] && st) { try { raw[k] = st.decryptString(Buffer.from(raw[k + 'Enc'], 'base64')); } catch { raw[k] = ''; } } delete raw[k + 'Enc']; }
  return raw;
}
function writeOut() { try { fs.mkdirSync(path.dirname(file()), { recursive: true }); const tmp = file() + '.tmp'; fs.writeFileSync(tmp, toDisk(cache)); fs.renameSync(tmp, file()); } catch { try { fs.writeFileSync(file(), toDisk(cache)); } catch {} } }

function merge(def, val) {
  if (Array.isArray(def)) return Array.isArray(val) ? val : def;
  if (def && typeof def === 'object') {
    const out = { ...def };
    if (val && typeof val === 'object') for (const k of Object.keys(val)) out[k] = k in def ? merge(def[k], val[k]) : val[k];
    return out;
  }
  return val === undefined ? def : val;
}

function load() {
  if (cache) return cache;
  let raw = {};
  try { raw = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch {}
  const plain = !!raw.socialToken; // written before 1.2.9 in the clear: encrypted from now on
  cache = merge(defaults(), fromDisk(raw));
  if (plain && sstore()) writeOut();
  // 1.2.9: Qumrh's own sounds for everyone who kept the old default ones
  if (!cache.snd129) { const o = cache.sounds || {}; if (o.clip === 'chime' && o.shot === 'shutter' && o.rec === 'beep') cache.sounds = { clip: 'qumrh', shot: 'qumrh_shot', rec: 'qumrh_rec' }; cache.snd129 = true; writeOut(); }
  // 1.0.9: "a track per app" becomes the normal way once for everyone
  // 1.1.9: 30 frames per second becomes the normal setting for everyone once (60 cost too much on many laptops)
  if (!cache.fps30On119) { if (Number(cache.fps) === 60) cache.fps = 30; cache.fps30On119 = true; writeOut(); }
  // 1.4.4: the black look is now simply "Dark" (the old gray one is gone)
  if (cache.theme === 'oled') { cache.theme = 'rewynd'; writeOut(); }
  // 1.4.3: voice commands are off for everyone who did not turn them on themselves (they were on by default before)
  if (!cache.voiceOff143) { if (!(cache.voice && cache.voice.byUser)) cache.voice.enabled = false; cache.voiceOff143 = true; writeOut(); }
  // 1.4.8: one capture engine, Qumrh's own: the choice between two is gone
  if ('engine' in cache || 'ownEngine' in cache) { delete cache.engine; delete cache.ownEngine; writeOut(); }
  if (!cache.perAppOn109) { cache.audio.perApp = true; cache.perAppOn109 = true; writeOut(); }
  return cache;
}

function save(patch) {
  cache = merge(load(), patch);
  writeOut();
  return cache;
}

function replace(all) { cache = merge(defaults(), all); return save({}); }

module.exports = { load, save, replace, defaults };
