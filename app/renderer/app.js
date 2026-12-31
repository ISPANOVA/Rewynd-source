// a microphone or headset plugged in / removed: the wake word reopens the chosen mic, and the device lists refresh
try { let dt; navigator.mediaDevices.addEventListener('devicechange', () => { clearTimeout(dt); dt = setTimeout(() => { try { S.dm = null; } catch {} window.smrh.call('sys:devchange').catch(() => {}); }, 1500); }); } catch {}
// weak PCs (little memory or few cores): skip the costly see-through blur and the looping decorations
try { if ((navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 2) document.documentElement.classList.add('lite'); } catch {}
/* Qumrh — renderer */
(() => { const go = () => document.documentElement.classList.add('shown');
  if (!document.hidden) requestAnimationFrame(() => requestAnimationFrame(go));
  else document.addEventListener('visibilitychange', function f() { if (!document.hidden) { document.removeEventListener('visibilitychange', f); requestAnimationFrame(go); } });
  setTimeout(go, 6000); })();
const S = { libView: (() => { try { return localStorage.getItem('libView') || 'grid'; } catch { return 'grid'; } })(), selecting: false, picked: [], settings: null, status: null, clips: [], filter: 'all', search: '', view: 'home', cloud: '', shareCfg: null };
// how much was in memory, and WHEN that was said: pages read it from here, so opening Home again goes on counting instead of starting over
{ let st = S.status; Object.defineProperty(S, 'status', { enumerable: true, get: () => st, set: (v) => { if (v && v !== st && v.running) S._held = { n: Number(v.held) || 0, at: Date.now() }; st = v; } }); }
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const t = (k) => (I18N[S.settings?.language || 'ar'] || I18N.en)[k] ?? I18N.en[k] ?? k;
const icon = (id) => `<svg><use href="#${id}"/></svg>`;
const call = (...a) => window.smrh.call(...a);
// Arabic counts read naturally: دقيقة · دقيقتين · 3 دقائق · 11 دقيقة
const arDur = (s)=>{if(s%60===0){const m=s/60;return m===1?'دقيقة':m===2?'دقيقتين':m<=10?m+' دقائق':m+' دقيقة';}if(s<60)return s===1?'ثانية':s===2?'ثانيتين':s<=10?s+' ثوانٍ':s+' ثانية';return (s/60).toFixed(1).replace('.0','')+' دقيقة';};
const enDur = (s)=>s%60===0?(s/60)+' min':s<60?s+' s':(s/60).toFixed(1)+' min';
const durTxt = (sec) => (S.settings && S.settings.language === 'en' ? enDur : arDur)(Number(sec) || 0);
const fmtTime = (x) => { x = Math.max(0, x || 0); const m = Math.floor(x / 60), s = Math.floor(x % 60); return `${m}:${String(s).padStart(2, '0')}`; };
// sizes stay "46.7 MB" inside Arabic text too (isolated left-to-right, so the unit never jumps in front)
const fmtSize = (b) => '\u2066' + (b > 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : (b / 1048576).toFixed(1) + ' MB') + '\u2069';
const DURATIONS = [15, 30, 60, 120, 180, 300, 600, 900, 1200];

function friendly(msg) {
  msg = String(msg || '');
  if (/(^|: )activate$/.test(msg)) { setTimeout(actShow, 0); return t('ac_need'); } // the account has to be activated first
  if (/UPLOAD_HOSTS_DOWN/.test(msg)) return t('err_hosts');
  if (/FILE_BUSY/.test(msg)) return t('err_busy');
  if (/<html|<!doctype/i.test(msg)) return t('err_hosts');
  return msg.replace(/^Error invoking remote method '[^']+': (Error: )?/, '').slice(0, 160);
}
/** one notice style for the whole app: bottom centre, stacked, kind ok / err / info, optional action button (e.g. undo) */
function flash(msg, ms = 2400, opts = {}) {
  msg = friendly(msg);
  let host = $('#notices'); if (!host) { host = document.createElement('div'); host.id = 'notices'; document.body.appendChild(host); }
  const kind = opts.kind || (/^(✕|error|خطأ|حدث خطأ)/i.test(msg) || msg.startsWith(t('error')) ? 'err' : 'ok');
  const d = document.createElement('div'); d.className = 'note ' + kind;
  d.innerHTML = `<span class="ic">${kind === 'err' ? '!' : icon('i-check')}</span><span class="tx"></span>${opts.action ? `<button class="act">${esc(opts.action.label)}</button>` : ''}`;
  $('.tx', d).textContent = msg;
  const close = () => { d.classList.add('out'); setTimeout(() => d.remove(), 200); };
  if (opts.action) $('.act', d).onclick = () => { close(); opts.action.run(); };
  host.appendChild(d); while (host.children.length > 3) host.firstElementChild.remove();
  setTimeout(close, opts.action ? Math.max(ms, 6000) : ms);
}

const whenLoaded = (fn) => (document.readyState === 'complete' ? fn() : addEventListener('load', () => fn(), { once: true })); // every script of the page is there
async function saveSettings(patch, quiet) {
  const r = await call('settings:set', patch);
  S.settings = r.settings;
  if (!quiet) flash(t('saved'), 1000); // shortcuts work even when another app uses the same keys, so nothing to warn about
  return r;
}

function applyLang() {
  const ar = S.settings.language === 'ar';
  document.documentElement.lang = ar ? 'ar' : 'en';
  document.documentElement.dir = ar ? 'rtl' : 'ltr';
  $$('[data-t]').forEach((el) => (el.textContent = t(el.dataset.t)));
  setTimeout(moveInk, 50);
}

// ---------------- modal ----------------
function modal(html, { paper = true, onClose, locked = false, small = false } = {}) {
  const root = $('#modal-root');
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="card modal ${small ? 'small' : ''} ${paper ? 'paper' : ''}">${locked || small ? '' : '<button class="close-x" data-close>✕</button>'}${html}</div>`;
  let done = false;
  const close = () => { if (done) return; done = true; bg.classList.add('out'); setTimeout(() => bg.remove(), 160); onClose && onClose(); };
  const key = (e) => { if (e.key === 'Escape' && !locked) { close(); removeEventListener('keydown', key); } }; addEventListener('keydown', key);
  if (!locked) bg.addEventListener('mousedown', (e) => { if (e.target === bg) close(); });
  // every Cancel / ✕ in a window closes it, unless the page gives that button its own job
  bg.querySelectorAll('[data-close]').forEach((x) => (x.onclick = close));
  root.appendChild(bg);
  return { el: bg.firstElementChild, close };
}

// ---------------- status ----------------
let recTimer = null;
const SRC = { screen: 'i-mon', game: 'i-pad', window: 'i-win', device: 'i-card' };
function winName(v) { return String(v || '').split(':')[0].replace(/#3A/g, ':').replace(/#22/g, '#'); }
function srcLabel() {
  const s = S.settings, m = s.captureMode || 'screen';
  if (m === 'window' && s.captureWindow) return winName(s.captureWindow).slice(0, 28) || t('what_window');
  if (m === 'device' && s.captureDevice) return String(s.captureDevice).slice(0, 28);
  return t('what_' + m);
}
function renderWhat() {
  const b = $('#tb-what'); if (!b || !S.settings) return;
  b.innerHTML = `${icon(SRC[S.settings.captureMode || 'screen'] || 'i-mon')}<span>${esc(srcLabel())}</span>${icon('i-chev')}`;
  b.title = t('s_what');
  b.onclick = openSource;
}

// ---- source picker: choose what is recorded and SEE it before saving ----
// windows that look like games: known game engines / launchers / exe names
const GAME_CLASS = /UnrealWindow|UnityWndClass|SDL_app|GLFW30|CryENGINE|Valve001|RiotWindowClass|LaunchUnrealUWindowsClient|Respawn001|TslGame|GameWindow|D3D|Direct3D|OgreD3D|LWJGL|MinecraftLauncher/i;
const GAME_EXE = /^(valorant|cs2|csgo|fortnite|fortniteclient|minecraft|javaw|robloxplayerbeta|gta5|gtav|rocketleague|league of legends|overwatch|r5apex|tslgame|eldenring|cod|modernwarfare|bf\d+|destiny2|dota2|hl2|rainbowsix|eafc\d+|fifa\d+|fc\d+|palworld|cyberpunk2077|witcher3|rdr2|genshinimpact|zenlesszonezero|starrail|marvelrivals|deltaforce|thefinals|warzone|r6|pubg|apex|hogwartslegacy)/i;
function isGameWin(w) {
  const parts = String(w.value || '').split(':'), cls = parts[1] || '', exe = String(w.exe || parts[2] || '').replace(/\.exe$/i, '');
  if (/^(explorer|rewynd|chrome|msedge|firefox|discord|telegram|code|notepad|steamwebhelper|nvidia|textinputhost|applicationframehost)/i.test(exe)) return false;
  return GAME_CLASS.test(cls) || GAME_EXE.test(exe);
}

async function openSource() {
  const s = S.settings;
  const P = { mode: s.captureMode || 'screen', win: s.captureWindow || '', dev: s.captureDevice || '', devs: null, mons: [...(s.monitors || [0])], wins: null, big: {}, q: '', sig: '' };
  let poll = null;
  liveStop();
  const m = modal(`<div class="src-pick">
      <h2>${t('src_title')}</h2><div class="sub">${t('src_sub')}</div>
      <div class="src-tabs">${['screen', 'game', 'window', 'device'].map((k) => `<button class="src-tab" data-m="${k}">${icon(SRC[k])}<b>${t('what_' + k)}</b><span>${t('src_' + k + '_d')}</span></button>`).join('')}</div>
      <div class="src-body"></div>
      <div class="src-foot"><button class="btn ghost src-pv" id="src-pv">${icon('i-full')} ${t('lp_btn')}</button><span class="src-hint">${t('src_dbl')}</span><span class="src-err"></span><button class="btn" id="src-no">${t('cancel')}</button><button class="btn brass" id="src-ok">${t('save')}</button></div>
    </div>`, { paper: false, onClose: () => { clearInterval(poll); liveStop(); devStop(); if (S.view === 'home') setTimeout(loadSrcPic, 50); } });
  m.el.classList.add('src-modal');
  const body = $('.src-body', m.el), err = $('.src-err', m.el);
  const DISP = await call('sys:displays').catch(() => []);
  const winKey = (w) => w ? w.title : winName(P.win);

  // ---- whole screen: the screens laid out as they really sit on the desk ----
  function drawScreens() {
    const minX = Math.min(...DISP.map((d) => d.x)), minY = Math.min(...DISP.map((d) => d.y));
    const W = Math.max(...DISP.map((d) => d.x + d.width)) - minX, H = Math.max(...DISP.map((d) => d.y + d.height)) - minY;
    const pc = (v, t2) => (v / t2 * 100).toFixed(3) + '%';
    body.innerHTML = `<div class="src-cap">${DISP.length > 1 ? t('src_screens_cap') : t('src_screen_cap1')}</div>
      <div class="src-desk"><div class="desk" style="aspect-ratio:${W}/${H};--ar:${(W / H).toFixed(4)}">${DISP.map((d) => `<button class="src-mon ${P.mons.includes(d.index) ? 'on' : ''}" data-mon="${d.index}"
          style="left:${pc(d.x - minX, W)};top:${pc(d.y - minY, H)};width:${pc(d.width, W)};height:${pc(d.height, H)}">
          <div class="lv" data-lvmon="${d.index}"><div class="spin"></div></div><span class="tick">${icon('i-check')}</span>
          <span class="tag"><b>${d.index + 1}</b>${d.width}×${d.height}${d.primary ? ' ★' : ''}</span></button>`).join('')}</div></div>`;
    $$('[data-mon]', body).forEach((x) => {
      x.onclick = () => {
        const i = Number(x.dataset.mon), on = P.mons.includes(i);
        if (on && P.mons.length === 1) { err.textContent = t('src_one_screen'); return; }
        P.mons = on ? P.mons.filter((k) => k !== i) : [...P.mons, i].sort(); err.textContent = '';
        $$('[data-mon]', body).forEach((y) => y.classList.toggle('on', P.mons.includes(Number(y.dataset.mon))));
      };
      x.ondblclick = () => { const i = Number(x.dataset.mon); if (!P.mons.includes(i)) P.mons = [...P.mons, i].sort(); save(); };
    });
    liveStop(DISP.map((d) => 'screen|' + d.index));
    $$('[data-lvmon]', body).forEach((x) => liveInto(x, 'screen', x.dataset.lvmon).then(async (ok) => {
      if (ok || !x.isConnected) return;
      const u = await call('sys:screenPreview', Number(x.dataset.lvmon), 1920).catch(() => ''); if (u && x.isConnected) x.innerHTML = `<img src="${u}">`;
    }));
  }

  // ---- game only: the game that is open right now, live; otherwise the drawing ----
  async function drawGame() {
    liveStop();
    body.innerHTML = `<div class="src-game">
        <div class="mock"><div class="scr" id="gm-scr"><div class="noti"></div><div class="side"></div><div class="game">${icon('i-pad')}</div></div><div class="cap" id="gm-cap">${t('src_game_cap')}</div></div>
        <ul>${[1, 2, 3, 4].map((i) => `<li>${icon('i-check')}<span>${t('src_game_' + i)}</span></li>`).join('')}</ul></div>`;
    $('#gm-scr', body).ondblclick = save;
    const list = await call('sys:windows').catch(() => []);
    const g = list.find(isGameWin);
    if (!g || P.mode !== 'game' || !$('#gm-scr', body)) return;
    const scr = $('#gm-scr', body); scr.classList.add('has-live'); scr.innerHTML = '<div class="lv" id="gm-lv"><div class="spin"></div></div>';
    $('#gm-cap', body).innerHTML = `${t('src_game_now')} <b>${esc(g.title)}</b>`;
    liveInto($('#gm-lv', body), 'window', g.title).then(async (ok) => {
      if (ok) return; const lv = $('#gm-lv', body); if (!lv) return;
      const u = await call('sys:winPreview', g.title).catch(() => '');
      if (u && lv.isConnected) lv.innerHTML = `<img src="${u}">`; else if (lv.isConnected) drawGame.fallback();
    });
  }
  drawGame.fallback = () => { const sc = $('#gm-scr', body); if (sc) { sc.classList.remove('has-live'); sc.innerHTML = `<div class="noti"></div><div class="side"></div><div class="game">${icon('i-pad')}</div>`; } };

  // ---- a specific window: searchable list (games first) + a big live preview ----
  function drawWindowShell() {
    body.innerHTML = `<div class="src-win2">
        <div class="src-list">
          <div class="src-lh"><div class="src-q">${icon('i-search')}<input type="text" id="src-q" placeholder="${t('src_search')}" value="${esc(P.q)}"></div><button class="btn sm ghost" id="src-rf" title="${t('src_refresh')}">${icon('i-refresh')}</button></div>
          <div class="src-rows" id="src-rows"></div>
        </div>
        <div class="src-stage" id="src-stage"></div>
      </div>`;
    $('#src-q', body).oninput = (e) => { P.q = e.target.value; drawRows(); };
    $('#src-rf', body).onclick = () => { P.wins = null; P.big = {}; drawRows(); loadWins(); };
    drawRows(); drawStage();
  }
  function sorted() {
    const q = P.q.trim().toLowerCase();
    return (P.wins || []).map((w) => ({ ...w, game: isGameWin(w) }))
      .filter((w) => !q || (w.title + ' ' + (w.exe || '')).toLowerCase().includes(q))
      .sort((a, b) => (b.game - a.game));
  }
  function drawRows() {
    const host = $('#src-rows', body); if (!host) return;
    const list = sorted();
    host.innerHTML = P.wins === null ? '<div class="spin"></div>' : list.length ? list.map((w) => `<button class="src-r ${w.value === P.win ? 'on' : ''}" data-v="${esc(w.value)}">
        <span class="th">${w.thumb ? `<img src="${w.thumb}">` : w.icon ? `<img class="ic" src="${w.icon}">` : icon('i-win')}</span>
        <span class="nm"><b>${w.icon ? `<img class="ic" src="${w.icon}">` : ''}<em>${esc(w.title)}</em>${w.game ? `<span class="gm">${t('src_game_tag')}</span>` : ''}</b><i>${esc(w.exe || '')}</i></span></button>`).join('')
      : `<div class="msg">${P.q ? t('src_no_match') : t('src_win_none')}</div>`;
    $$('[data-v]', host).forEach((x) => {
      const w = P.wins.find((y) => y.value === x.dataset.v);
      x.onclick = () => { if (P.win === w.value) return; P.win = w.value; $$('[data-v]', host).forEach((y) => y.classList.toggle('on', y === x)); drawStage(); };
      x.ondblclick = () => { P.win = w.value; save(); };
    });
  }
  function drawStage() {
    const st = $('#src-stage', body); if (!st) return;
    const cur = (P.wins || []).find((w) => w.value === P.win), gone = P.win && P.wins && !cur;
    st.className = 'src-stage' + (P.win && !gone ? '' : ' empty');
    if (!P.win) { liveStop(); st.innerHTML = `<div class="msg">${icon('i-win')}<span>${t('src_win_pick')}</span></div>`; return; }
    if (gone) { liveStop(); st.innerHTML = `<div class="msg">${icon('i-win')}<span>${t('src_win_gone')}</span></div>`; return; }
    st.innerHTML = `<div class="lv" id="src-lv"><div class="spin"></div></div>
      <div class="lbl-row">${cur && cur.icon ? `<img class="ic" src="${cur.icon}">` : ''}<b>${esc(cur ? cur.title : winName(P.win))}</b>${cur && cur.exe ? `<span>${esc(cur.exe)}</span>` : ''}</div>${cur && /discord|chrome|msedge|brave|opera|firefox|spotify|slack|teams|code\.exe|electron/i.test(cur.exe || '') ? `<div class="src-warn">${t('src_chromium')}</div>` : ''}`;
    st.ondblclick = save;
    liveStop(['window|' + winKey(cur)]);
    liveInto($('#src-lv', body), 'window', winKey(cur)).then(async (ok) => {
      if (ok) return; const lv = $('#src-lv', body); if (!lv) return;
      const u = await call('sys:winPreview', winKey(cur)).catch(() => ''); if (u && lv.isConnected) lv.innerHTML = `<img src="${u}">`; else if (lv.isConnected) lv.innerHTML = `<div class="msg">${t('src_nopic')}</div>`;
    });
  }
  const loadWins = async () => {
    const list = await call('sys:winPreviews').catch(() => []);
    P.wins = list; P.sig = list.map((w) => w.value).sort().join('\n');
    if (P.mode === 'window') { drawRows(); drawStage(); }
  };
  // the list follows the real windows: closed ones disappear, new ones appear (checked every 2 s, light)
  const watch = async () => {
    if (P.mode !== 'window' || P.wins === null || !document.body.contains(body)) return;
    const now = await call('sys:windows').catch(() => null); if (!now) return;
    const sig = now.map((w) => w.value).sort().join('\n'); if (sig === P.sig) return;
    const had = new Set(P.wins.map((w) => w.value)), fresh = now.some((w) => !had.has(w.value));
    const wasCur = !!P.wins.find((w) => w.value === P.win);
    P.wins = P.wins.filter((w) => now.some((n) => n.value === w.value)); P.sig = sig;
    drawRows(); if (wasCur && !P.wins.find((w) => w.value === P.win)) drawStage();
    if (fresh) loadWins(); // new windows: fetch their pictures
  };

  // ---- capture card (or any video input): the devices on this PC, with a live look at the chosen one ----
  let devStream = null;
  let devHeld = false; // the recording let go of the card so it can be shown here
  // only the newest preview may keep the card: any older one that opens late is closed at once,
  // and saving waits until the card is really free — else the recording can't open it and records black
  let devGen = 0, devBusy = Promise.resolve();
  const devTrack = (p) => { devBusy = Promise.all([devBusy, p.catch(() => {})]); return p; };
  // the card's sound, live: played straight to the speakers through the lowest-delay path
  let devAc = null;
  const devSound = async (st, d, gen) => {
    if (!d.audioId) return;
    const a = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: d.audioId }, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2, sampleRate: 48000, latency: 0 }, video: false }).catch(() => null);
    if (!a) return; if (gen !== devGen || devStream !== st) { a.getTracks().forEach((x) => x.stop()); return; }
    a.getAudioTracks().forEach((tr) => st.addTrack(tr));
    try { devAc = new AudioContext({ latencyHint: 0, sampleRate: 48000 }); devAc.createMediaStreamSource(a).connect(devAc.destination); devAc.resume().catch(() => {}); } catch {}
  };
  const devStop = () => { devGen++; if (devAc) { devAc.close().catch(() => {}); devAc = null; } if (devStream) { devStream.getTracks().forEach((x) => x.stop()); devStream = null; } if (devHeld) { devHeld = false; call('rec:devHold', false).catch(() => {}); } };
  // the small preview: 720p at 30 frames (the full-screen preview button raises it to 1080p at 60)
  const DEV_HQ = (id) => ({ video: { deviceId: { exact: id }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: false });
  const cleanName = (l) => String(l || '').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '');
  async function loadDevs() {
    try {
      const st = await devTrack(navigator.mediaDevices.getUserMedia({ video: true })).catch(() => null); if (st) st.getTracks().forEach((x) => x.stop());
      const sa = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null); if (sa) sa.getTracks().forEach((x) => x.stop()); // names of the sound devices too
      const all = await navigator.mediaDevices.enumerateDevices();
      const auds = all.filter((d) => d.kind === 'audioinput' && d.label && d.deviceId !== 'default' && d.deviceId !== 'communications');
      // a card's picture and its sound share one id in Windows (the same physical device): that is its sound
      const soundOf = (d) => auds.find((a) => a.groupId && a.groupId === d.groupId);
      P.devs = all.filter((d) => d.kind === 'videoinput' && d.label).map((d) => ({ id: d.deviceId, name: cleanName(d.label), audioId: soundOf(d)?.deviceId || '', audio: soundOf(d) ? cleanName(soundOf(d).label) : '', card: /capture|cam link|elgato|avermedia|hdmi|usb video|game ?capture|live gamer|razer ripsaw|magewell|hd60|4k60|uvc/i.test(d.label) }));
      P.devs.sort((a, b) => b.card - a.card);
    } catch { P.devs = []; }
    if (!P.dev && P.devs.length) P.dev = P.devs[0].name;
    if (P.mode === 'device') drawDevices();
  }
  function drawDevices() {
    if (P.devs === null) { body.innerHTML = '<div class="src-dev"><div class="spin"></div></div>'; loadDevs(); return; }
    if (!P.devs.length) { devStop(); body.innerHTML = `<div class="src-dev empty"><div class="msg">${icon('i-card')}<b>${t('src_dev_none')}</b><span>${t('src_dev_none_d')}</span><button class="btn sm" id="dev-rf">${icon('i-refresh')} ${t('src_refresh')}</button></div></div>`; $('#dev-rf', body).onclick = () => { P.devs = null; drawDevices(); }; return; }
    body.innerHTML = `<div class="src-win2 src-dev">
        <div class="src-list"><div class="src-lh"><b class="src-dh">${t('src_dev_list')}</b><button class="btn sm ghost" id="dev-rf" title="${t('src_refresh')}">${icon('i-refresh')}</button></div>
          <div class="src-rows">${P.devs.map((d) => `<button class="src-r ${d.name === P.dev ? 'on' : ''}" data-dev="${esc(d.name)}"><span class="th">${icon(d.card ? 'i-card' : 'i-cam')}</span><span class="nm"><b><em>${esc(d.name)}</em>${d.card ? `<span class="gm">${t('src_dev_tag')}</span>` : ''}</b><i>${t(d.card ? 'src_dev_card' : 'src_dev_cam')}</i></span></button>`).join('')}</div></div>
        <div class="src-stage" id="dev-stage"><div class="lv" id="dev-lv"><div class="spin"></div></div><div class="lbl-row"><b>${esc(P.dev)}</b></div><p class="src-dev-tip">${t('src_dev_tip')}</p></div>
      </div>`;
    $('#dev-rf', body).onclick = () => { devStop(); P.devs = null; drawDevices(); };
    $$('[data-dev]', body).forEach((x) => { x.onclick = () => { if (P.dev === x.dataset.dev) return; P.dev = x.dataset.dev; drawDevices(); }; x.ondblclick = () => { P.dev = x.dataset.dev; save(); }; });
    const d = P.devs.find((z) => z.name === P.dev); devStop();
    const gen = devGen;
    const open = async () => {
      // the recording is using this card: it lets go while you look, and takes it back when this window closes
      if (S.settings.captureMode === 'device' && S.settings.captureDevice === d.name && S.status && S.status.running && !devHeld) {
        const held = !!(await call('rec:devHold', true).catch(() => false));
        if (held && gen !== devGen) { call('rec:devHold', false).catch(() => {}); throw new Error('closed'); } // closed meanwhile: give it straight back
        devHeld = held; if (held) await new Promise((r) => setTimeout(r, 700));
      }
      if (gen !== devGen) throw new Error('closed');
      try { return await navigator.mediaDevices.getUserMedia(DEV_HQ(d.id)); } catch (e) {
        await new Promise((r) => setTimeout(r, 900)); if (gen !== devGen) throw e;
        return navigator.mediaDevices.getUserMedia(DEV_HQ(d.id));
      }
    };
    if (d) devTrack(open()).then((st) => {
      const lv = $('#dev-lv', body); if (gen !== devGen || !lv || !lv.isConnected || P.mode !== 'device') { st.getTracks().forEach((x) => x.stop()); return; }
      devStream = st; const v = document.createElement('video'); v.muted = true; v.autoplay = true; v.playsInline = true; v.srcObject = st; lv.innerHTML = ''; lv.appendChild(v);
      const q = st.getVideoTracks()[0]?.getSettings() || {}; const qb = document.createElement('span'); qb.className = 'lv-q num'; qb.textContent = `${q.width || '?'}×${q.height || '?'} · ${Math.round(q.frameRate || 0)} fps`; lv.appendChild(qb);
      v.ondblclick = () => livePreview('device', d.name, d.name, st);
      devSound(st, d, gen);
    }).catch(() => { const lv = $('#dev-lv', body); if (lv && gen === devGen) lv.innerHTML = `<div class="msg">${t('src_dev_busy')}</div>`; });
  }

  // live preview of what is picked (whole screen / one window), big and sharp
  $('#src-pv', m.el).onclick = () => {
    if (P.mode === 'screen') { const d = DISP.find((x) => x.index === P.mons[0]) || DISP[0]; if (d) livePreview('screen', String(d.index), `${t('screen_n')} ${d.index + 1} — ${d.width}×${d.height}`); }
    else if (P.mode === 'window') { const cur = (P.wins || []).find((w) => w.value === P.win); if (!P.win) { err.textContent = t('src_win_need'); return; } livePreview('window', winKey(cur), cur ? cur.title : winName(P.win)); }
    else if (P.mode === 'device') { if (!devStream) { err.textContent = t('src_dev_busy'); return; } livePreview('device', P.dev, P.dev, devStream); }
  };
  const draw = () => {
    err.textContent = '';
    $$('.src-tab', m.el).forEach((x) => x.classList.toggle('on', x.dataset.m === P.mode));
    $('#src-pv', m.el).classList.toggle('hidden', P.mode === 'game');
    clearInterval(poll);
    if (P.mode !== 'device') devStop();
    if (P.mode === 'screen') drawScreens();
    else if (P.mode === 'game') drawGame();
    else if (P.mode === 'device') drawDevices();
    else { drawWindowShell(); if (P.wins === null) loadWins(); poll = setInterval(watch, 2000); }
  };
  async function save() {
    if (P.mode === 'window' && (!P.win || (P.wins && !P.wins.find((w) => w.value === P.win)))) { err.textContent = t('src_win_need'); return; }
    if (P.mode === 'device' && !P.dev) { err.textContent = t('src_dev_need'); return; }
    const hadDev = !!devStream || P.mode === 'device'; devStop();
    await devBusy; // a preview still opening is closed first
    if (hadDev) await new Promise((r) => setTimeout(r, 1000)); // the card is free again before the recording opens it
    const patch = { captureMode: P.mode };
    if (P.mode === 'window') patch.captureWindow = P.win;
    if (P.mode === 'device') { patch.captureDevice = P.dev; const dd = (P.devs || []).find((z) => z.name === P.dev); patch.captureDeviceAudio = dd ? dd.audio : ''; }
    if (P.mode === 'screen') patch.monitors = P.mons;
    m.close(); await saveSettings(patch); renderWhat();
    if (S.view === 'settings') renderSettings().then(oneSection); else if (S.view === 'home') renderHome();
  }
  $$('.src-tab', m.el).forEach((x) => { x.onclick = () => { if (P.mode === x.dataset.m) return; P.mode = x.dataset.m; draw(); }; x.ondblclick = () => { P.mode = x.dataset.m; if (P.mode === 'game') save(); }; });
  $('#src-no', m.el).onclick = () => m.close();
  $('#src-ok', m.el).onclick = save;
  draw();
}

// jump straight to one setting and light it up
function goSetting(sec, sel) {
  S.sec = sec; go('settings');
  let n = 0;
  const find = () => {
    const el = sel && $(sel);
    if (!el && n++ < 30) return setTimeout(find, 50);
    if (!el) return;
    const row = el.closest('.setting') || el;
    row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    row.classList.remove('spot'); void row.offsetWidth; row.classList.add('spot');
    if (el.matches('select, input')) setTimeout(() => el.focus({ preventScroll: true }), 350);
  };
  setTimeout(find, 80);
}
function renderStatus() {
  renderWhat();
  const st = S.status || {};
  const live = $('#live') || document.createElement('div'), txt = $('#status-text') || document.createElement('span');
  live.className = 'live ' + (st.recording ? 'rec' : st.running ? 'on' : '');
  live.title = st.recording ? t('st_rec') : st.running ? t('st_on') : t('st_off');
  const mm = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  clearInterval(recTimer);
  if (st.recording) { const tick = () => (txt.textContent = mm((Date.now() - st.recording.since) / 1000)); tick(); recTimer = setInterval(tick, 1000); }
  else txt.textContent = st.running ? mm(S.settings.bufferSeconds) : 'OFF';
  renderChips();
  if (st.screen != null && S.settings.monitors && S.settings.monitors[0] !== st.screen) S.settings.monitors = [st.screen]; // switched live (hotkey or tray)
  const hk = JSON.stringify([st.running, !!st.recording, st.recording && st.recording.paused, S.settings.bufferSeconds, st.screen, st.screens]);
  if (S.view === 'home' && hk !== S._homeKey) { S._homeKey = hk; renderHome(); }
}
const clock = (sec) => { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, x = sec % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const VIEW_NAME = { admin: 'nav_admin', home: 'nav_home', library: 'nav_library', editor: 'nav_editor', settings: 'nav_settings', hotkeys: 'nav_hotkeys', voice: 'nav_voice', about: 'nav_about', help: 'nav_help' };
let chipTimer = null;
function renderChips() {
  const el = $('#tb-chips'); if (!el || !S.settings) return;
  const st = S.status || {}, s = S.settings, HL = (ar, en) => (s.language === 'en' ? en : ar);
  const cls = st.recording ? 'rec' : st.running ? 'on' : '';
  // 1.4.4: a quiet status like a game launcher's, then the keys to remember (no running clock)
  const keys = (acc) => String(acc || '').split('+').filter(Boolean).map((k) => `<kbd>${esc(k.replace(/^Control$/i, 'Ctrl'))}</kbd>`).join('');
  const hk = (s.hotkeys || []).slice(0, 1).filter((h) => h.accel).map((h) => `<span class="tbk" title="${esc(HL('احفظ آخر ', 'Save the last ') + durTxt(h.seconds))}">${keys(h.accel)}<i>${esc(HL('لقطة ', 'Clip ') + durTxt(h.seconds))}</i></span>`).join('');
  const rk = s.recordHotkey ? `<span class="tbk">${keys(s.recordHotkey)}<i>${esc(HL('تسجيل طويل', 'Long recording'))}</i></span>` : '';
  el.innerHTML = `<button class="tbs ${cls}" data-chip="toggle" title="${esc(st.running ? t('stop_replay') : t('start_replay'))}">${icon(st.recording ? 'i-rec' : 'i-pad')}<span class="lb" id="tb-st"></span><b class="num" id="tb-clock"></b></button>${hk}${rk}`;
  const tick = () => {
    const c = $('#tb-clock'), l = $('#tb-st'); if (!c) return;
    if (st.recording) { l.textContent = t('st_rec'); c.textContent = clock((Date.now() - st.recording.since) / 1000); }
    else if (st.running) { l.textContent = HL('الإعادة الفورية تعمل', 'Instant replay on'); c.textContent = ''; }
    else { l.textContent = (s.captureMode || 'game') === 'game' ? t('st_wait_game') : t('st_off'); c.textContent = ''; }
  };
  clearInterval(chipTimer); tick(); if (st.recording) chipTimer = setInterval(tick, 1000);
  $('[data-chip]', el).onclick = async () => { S.status = await call('rec:toggleBuffer').catch(() => S.status); renderStatus(); };
}

// ---------------- HOME ----------------
// ---- live previews: the real screen/window as a small muted video, stopped when not on screen ----
// 1.5.0: as sharp as what is recorded (the chosen quality), and only while Qumrh is the window in front: it stops the moment you leave it
// (a window's picture is put in the middle of the biggest size asked for, so that is 16:9; a screen keeps its own shape)
const liveMax = (kind) => { const s = S.settings || {}, big = Math.max(1080, ...((typeof DISPLAYS !== 'undefined' && DISPLAYS.length ? DISPLAYS : [{ height: 1440 }]).map((d) => d.height || 0))), h = s.resolution === 'native' ? big : Math.min(2160, Number(s.resolution) || 1080); return { h, w: Math.round(h * (kind === 'window' ? 16 / 9 : 32 / 9)), fps: Math.min(30, Number(s.fps) || 30) }; };
const LIVE = new Map(); // key -> { stream, users }
async function liveOpen(kind, key) {
  const k = kind + '|' + key, have = LIVE.get(k);
  if (have) return have.stream;
  const id = await call('sys:sourceId', kind, key).catch(() => '');
  if (!id) return null;
  const q = liveMax(kind);
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: id, maxWidth: q.w, maxHeight: q.h, maxFrameRate: S.view === 'home' && !document.querySelector('.modal-bg') ? Math.min(15, q.fps) : q.fps } } }).catch(() => null);
  if (!stream) return null;
  if (LIVE.has(k)) { stream.getTracks().forEach((x) => x.stop()); return LIVE.get(k).stream; }
  LIVE.set(k, { stream }); return stream;
}
function liveStop(keep) { for (const [k, v] of LIVE) if (!keep || !keep.includes(k)) { v.stream.getTracks().forEach((x) => x.stop()); LIVE.delete(k); } }
async function liveInto(el, kind, key, still) {
  if (!el) return false;
  const stream = await liveOpen(kind, key);
  if (!el.isConnected) return !!stream;
  if (!stream) { if (still) el.innerHTML = `<img src="${still}">`; return false; }
  let v = el.querySelector('video');
  if (!v) { v = document.createElement('video'); v.muted = true; v.autoplay = true; v.playsInline = true; el.innerHTML = ''; el.appendChild(v); }
  if (v.srcObject !== stream) v.srcObject = stream;
  v.play().catch(() => {});
  el.classList.add('is-live');
  return true;
}
document.addEventListener('visibilitychange', () => { if (document.hidden) liveStop(); else if (S.view === 'home') loadSrcPic(); });
// while you play, Qumrh is behind the game: stop the live picture and every animation so the app costs nothing on screen
window.addEventListener('blur', () => { document.documentElement.classList.add('idle'); if (!document.querySelector('.modal-bg')) liveStop(); });
window.addEventListener('focus', () => { document.documentElement.classList.remove('idle'); if (S.view === 'home' && !document.hidden) loadSrcPic(); });

// 1.4.7: the moving colours (names, gems) step together: one new picture for all of them, 10 times a second
const DECO = /^(nmdev|nfxRb|opal|fr-glow)$/, decoSync = (l) => { for (const x of l) if (DECO.test(x.animationName || '')) { try { x.startTime = 0; } catch {} } };
document.addEventListener('animationstart', (e) => { if (DECO.test(e.animationName)) decoSync(e.target.getAnimations({ subtree: true })); }, true);
window.addEventListener('focus', () => setTimeout(() => { if (document.hasFocus()) decoSync(document.getAnimations()); }, 300));

const srcKey = () => { const s = S.settings; return (s.captureMode || 'screen') + '|' + (s.captureMode === 'window' ? s.captureWindow : (s.monitors || [0])[0]); };
async function loadSrcPic() {
  const s = S.settings, mode = s.captureMode || 'screen';
  const el = $('#h-pic'); if (!el || mode === 'game' || mode === 'device' || document.hidden) return;
  const kind = mode === 'window' ? 'window' : 'screen', key = mode === 'window' ? winName(s.captureWindow) : String((s.monitors || [0])[0]);
  liveStop([kind + '|' + key]);
  const ok = await liveInto(el, kind, key);
  if (!ok && el.isConnected && !el.querySelector('img,video')) {
    const u = kind === 'window' ? await call('sys:winPreview', key).catch(() => '') : (await call('sys:screenPreview', Number(key), 960).catch(() => '') || await call('sys:monitorPreview', Number(key)).catch(() => ''));
    if (u && el.isConnected) el.innerHTML = `<img src="${u}">`;
  }
}
const keysHtml = (accel) => accel ? `<span class="keys">${String(accel).split('+').map((k) => `<kbd>${esc(k)}</kbd>`).join('<i>+</i>')}</span>` : '<span class="keys none">—</span>';
// 1.3.7: can this PC play the format back (the library, the editor)? A format it can't play isn't offered.
function vfmtPlays(k) {
  if (k === 'h264') return true;
  try { const v = document.createElement('video'); return !!v.canPlayType(k === 'hevc' ? 'video/mp4; codecs="hvc1.1.6.L150.90"' : 'video/mp4; codecs="av01.0.12M.08"'); } catch { return false; }
}
function vfmtNote() {
  const s = S.settings, st = S.status || {}, w = s.videoFormat || 'h264';
  if (w !== 'h264' && !vfmtPlays(w)) return t('vf_noplay');
  if (w !== 'h264' && st.running && st.format && st.format !== w) return t('vf_nocard');
  return t('vf_d_' + w);
}
/** what does the encoding on this PC, in words */
function encName(st) { const f = String((st || {}).encoder || ''); return !f ? '—' : (/nvenc/.test(f) ? 'NVIDIA NVENC' : /amf/.test(f) ? 'AMD AMF' : /qsv/.test(f) ? 'Intel QuickSync' : /x264|_cpu_/.test(f) ? 'CPU x264' : f) + (st.format === 'hevc' ? ' · HEVC' : st.format === 'av1' ? ' · AV1' : ''); }
function renderHome(full) {
  const s = S.settings, st = S.status || {};
  const mode = s.captureMode || 'screen';
  const home = $('#view-home');
  let fresh = false;
  // 1.5.2: the recorder is the head of the page: what is held in memory now, drawn as the tape behind you, with a pin at every length you can save
  if (!$('#h-rec', home)) { home.innerHTML = '<div class="hm5"><div id="h-rec"></div><div id="view-community" class="hf-root"></div></div>'; fresh = true; }
  const HL = (ar, en) => (s.language === 'en' ? en : ar);
  const waitGame = !st.running && (S.settings.captureMode || 'game') === 'game';
  const hxK = st.recording ? 'rec' : st.running ? 'run' : waitGame ? 'wait' : 'off';
  const longest = Math.max(60, Number(s.bufferSeconds) || 0, ...s.hotkeys.map((h) => Number(h.seconds) || 0));
  // on or off is said once, in the bar at the top; here is only what it means for you
  const stateTxt = waitGame ? HL('افتح لعبتك', 'Open your game') : HL('لا شيء محفوظ الآن', 'Nothing is being kept');
  const subTxt = st.recording ? HL('يُحفظ كل شيء حتى تضغط إيقاف', 'Everything is kept until you stop') : st.running ? HL('محفوظ الآن من لعبك. اختر المدة من الشريط أو اضغط زرها.', 'of your play is held right now. Pick a length on the tape, or press its keys.') : waitGame ? HL('يبدأ التسجيل وحده عندما تفتح لعبة.', 'Recording starts by itself when a game opens.') : HL('شغّل الإعادة الفورية ليبقى آخر ما لعبته جاهزًا للحفظ.', 'Start instant replay and the last of your play stays ready to save.');
  const at = (sec) => (100 * Math.pow(Math.min(1, sec / longest), .6)).toFixed(2); // the near minutes get more room than the far ones
  const last = (S.clips || []).find((c) => c.thumbUrl);
  $('#h-rec', home).innerHTML = `
    <section class="now now-${hxK}">
      ${last ? `<div class="now-bg" style="background-image:url('${esc(last.thumbUrl)}')"></div>` : ''}
      <div class="now-t">
        <h1 class="${st.running || st.recording ? 'num' : ''}" id="h-clock">${st.running || st.recording ? '' : esc(stateTxt)}</h1>
        <p>${esc(subTxt)}</p>
        <div class="now-acts">
          <button class="btn ${st.running ? '' : 'brass'}" id="btn-buffer">${icon(st.running ? 'i-pause' : 'i-play')}<span>${st.running ? t('stop_replay') : t('start_replay')}</span></button>
          <button class="btn ${st.recording ? 'red' : ''}" id="btn-rec">${icon(st.recording ? 'i-recstop' : 'i-rec')}<span>${st.recording ? t('stop_record') : t('record')}</span></button>
          ${st.recording ? `<button class="btn ic" id="btn-recpause" title="${esc(st.recording.paused ? t('resume') : t('pause'))}">${icon(st.recording.paused ? 'i-play' : 'i-pause')}</button>` : ''}
          <button class="btn ic" id="btn-shot" title="${esc(t('screenshot'))}">${icon('i-cam')}</button>
          ${st.screen != null && st.screens > 1 ? `<div class="seg now-scr" title="${esc(t('hx_screen'))}">${Array.from({ length: st.screens }, (_, i) => `<button class="${st.screen === i ? 'on' : ''}" data-scr="${i}">${i + 1}</button>`).join('')}</div>` : ''}
        </div>
      </div>
      <div class="now-pic" id="h-src" role="button" tabindex="0" title="${esc(t('hm_change'))}">
        <div class="pic" id="h-pic">${mode === 'game' || mode === 'device' ? `<div class="g">${icon(mode === 'device' ? 'i-card' : 'i-pad')}</div>` : '<div class="ph"></div>'}</div>
        <span class="now-src">${icon(SRC[mode])}<b>${esc(srcLabel())}</b><em>${esc(t('hm_change'))}</em></span>
      </div>
      <div class="tape" id="tape">
        <div class="tape-b"><i class="tape-f"></i><i class="tape-s"></i><b class="tape-n">${HL('الآن', 'Now')}</b></div>
        ${s.hotkeys.map((h) => `<button class="tape-p" style="--at:${at(h.seconds)}%" data-save="${h.seconds}" ${st.running ? '' : 'disabled'} title="${esc(HL('احفظ آخر ', 'Save the last ') + durTxt(h.seconds))}"><i></i><span><b>${esc(durTxt(h.seconds))}${h.monitor !== undefined && h.monitor !== 'all' ? ` · ${t('screen_n')} ${Number(h.monitor) + 1}` : ''}</b>${h.accel ? `<kbd>${esc(h.accel)}</kbd>` : ''}</span></button>`).join('')}
      </div>
    </section>`;
  // pins that would sit on each other step down one line; measured whenever the tape gets a new width (also when the page was hidden while it was drawn)
  { const tp = $('#tape', home); let w = 0;
    const lay = () => { const box = tp.getBoundingClientRect(); if (!box.width || box.width === w) return; w = box.width; const P = $$('.tape-p', tp), end = [-1e9, -1e9], rtl = document.dir === 'rtl';
      P.map((p) => ({ p, r: $('span', p).getBoundingClientRect() })).map((o) => ({ ...o, a: rtl ? box.right - o.r.right : o.r.left - box.left })).sort((x, y) => x.a - y.a).forEach((o) => { const l = o.a < end[0] + 8 ? 1 : 0; o.p.classList.toggle('low', !!l); end[l] = o.a + o.r.width; }); tp.classList.toggle('two', P.some((p) => p.classList.contains('low'))); };
    lay(); if (S._tapeRO) S._tapeRO.disconnect(); (S._tapeRO = new ResizeObserver(lay)).observe(tp); }
  $$('.tape-p', home).forEach((p) => { p.onmouseenter = p.onfocus = () => { $('#tape').style.setProperty('--sel', p.style.getPropertyValue('--at')); $('#tape').classList.add('sel'); }; p.onmouseleave = p.onblur = () => $('#tape') && $('#tape').classList.remove('sel'); });
  const heldNow = () => { const c = $('#h-clock'), tp = $('#tape'); if (!c || !tp) return clearInterval(S._heldT); const n2 = S.status || {}; if (!n2.running && !n2.recording) return clearInterval(S._heldT);
    if (document.hidden || document.documentElement.classList.contains('idle')) return; // you are playing: nothing here is redrawn
    const h = Math.min(longest, S._held ? S._held.n + (Date.now() - S._held.at) / 1000 : 0); tp.style.setProperty('--held', at(h) / 100);
    FX.num(c, clock(n2.recording ? (Date.now() - n2.recording.since) / 1000 : h)); };
  clearInterval(S._heldT); if (st.running || st.recording) { heldNow(); S._heldT = setInterval(heldNow, 1000); } else $('#tape', home).style.setProperty('--held', 0);
  $$('[data-save]', home).forEach((b, i) => (b.onclick = () => { b.classList.remove('fired'); void b.offsetWidth; b.classList.add('fired'); call('rec:save', Number(b.dataset.save), s.hotkeys[i] && s.hotkeys[i].monitor); }));
  $('#btn-buffer').onclick = async () => { const b = $('#btn-buffer'); b.disabled = true; S.status = await call('rec:toggleBuffer').catch(() => S.status); renderStatus(); if (S.view === 'home') renderHome(); };
  $('#btn-rec').onclick = () => call('rec:toggleRecord');
  $$('[data-scr]', home).forEach((b) => (b.onclick = () => call('rec:screen', Number(b.dataset.scr))));
  if ($('#btn-recpause')) $('#btn-recpause').onclick = () => call('rec:pause');
  $('#btn-shot').onclick = () => call('rec:screenshot').then(() => flash(t('saved'))).catch((e) => flash(e.message));
  $('#h-src').onclick = openSource;
  loadSrcPic();
  if (full) call('rec:status').then((v) => { S.status = v; }).catch(() => {}); // the exact amount, asked for quietly (after sleep, after a cut)
  // community.js loads after this file, so the first draw can come before it exists
  if (typeof renderCommunity === 'function' && (full || fresh || !$('#view-community').childElementCount)) return renderCommunity();
}

// ---------------- LIBRARY ----------------
// each game's picture for the filters: the community's game icon, else its own .exe icon, else its Steam art
const gk = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[®™©]/g, '').replace(/[^a-z0-9]+/g, '');
S.gameArt = new Map();
async function loadGameArt() {
  if (S._artAt && Date.now() - S._artAt < 10 * 60e3) return; S._artAt = Date.now();
  const [loc, all] = await Promise.all([call('games:art').catch(() => []), call('cm:api', 'GET', '/api/s/games/all').catch(() => null)]);
  const m = new Map();
  for (const g of loc || []) { const k = gk(g.name); if (!k) continue; const o = m.get(k) || {}; m.set(k, { icon: o.icon || g.icon, cover: o.cover || g.cover }); }
  for (const g of (all && all.games) || []) if (g.cover) { const k = gk(g.name); m.set(k, { ...(m.get(k) || {}), cloud: g.cover }); }
  const was = S.gameArt.size; S.gameArt = m;
  if (S.view === 'library' && m.size !== was) renderLibrary();
}
function gameChipArt(name) {
  const a = S.gameArt.get(gk(name)); const u = a && (a.cloud || a.icon || a.cover);
  if (name === 'Desktop' || name === 'سطح المكتب') return `<i class="gc-art ph">${icon('i-mon')}</i>`;
  return u ? `<i class="gc-art ${a.cloud || a.icon ? '' : 'wide'}" style="background-image:url('${esc(u)}')"></i>` : `<i class="gc-art ph">${esc(String(name || '?').trim().slice(0, 1).toUpperCase())}</i>`;
}
// a clip saved by itself is called "Game 2026-12-22 08-11-38 (1m)", "Game recording 2026-…" or "Screenshot 2026-…":
// the card says the game, then what it is and the time under it. A name the person wrote stays as it is.
const CLIP_AUTO = /^(.+?) \d{4}-\d\d-\d\d (\d\d)-(\d\d)-\d\d((?: [^()]{1,12})?)(?: \(([^()]*)\))?$/;
function clipName(c) {
  const base = String(c.name || '').replace(/\.(mp4|png|gif)$/i, ''), m = CLIP_AUTO.exec(base), g = String(c.game || '');
  if (!m) return { title: base, sub: g };
  const head = m[1].toLowerCase(), rec = head === (g + ' recording').toLowerCase(), shot = head === 'screenshot';
  if (g && head !== g.toLowerCase() && !rec && !shot) return { title: base, sub: g };
  const at = new Date(2000, 0, 1, +m[2], +m[3]).toLocaleTimeString(S.settings.language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { hour: 'numeric', minute: '2-digit' });
  const desk = /^(desktop|سطح المكتب)$/i.test(g);
  return { title: (shot ? LL('لقطة شاشة', 'Screenshot') : desk ? LL('سطح المكتب', 'Desktop') : g || m[1]) + m[4] + (/screen/.test(m[5] || '') ? ` · ${m[5].replace('all screens', LL('كل الشاشات', 'all screens')).replace('screen', LL('شاشة', 'screen'))}` : ''), sub: (rec ? LL('تسجيل', 'Recording') + ' · ' : '') + at };
}
function clipCard(c) {
  const nm = clipName(c);
  const isImg = c.type === 'image';
  const d = c.duration ? fmtTime(c.duration) : '';
  const selN = S.selecting ? S.picked.indexOf(c.file) + 1 : 0, del = S.delSel && S.delSel.has(c.file);
  return `<div class="clip ${selN || del ? 'picked' : ''}" data-file="${esc(c.file)}">${S.selecting && c.type === 'video' ? `<span class="pick">${selN || ''}</span>` : ''}${!S.selecting ? `<span class="pick chk ${S.delSel ? 'show' : ''}" data-act="pick" title="${t('sel_many')}">${del ? '✓' : ''}</span>` : ''}
    <div class="thumb">${c.thumbUrl ? `<img src="${esc(c.thumbUrl)}" loading="lazy" decoding="async">` : `<div class="prep"><i></i><span>${t('preparing')}</span></div>`}${isImg ? '' : '<div class="sprockets top"></div><div class="sprockets bot"></div>'}
      ${isImg ? `<span class="dur img">${icon('i-cam')}</span>` : d ? `<span class="dur">${d}</span>` : ''}${c.share && c.share.url ? `<span class="shared">${t('shared')}</span>` : ''}</div>
    ${c.favorite ? `<span class="fav" title="${t('favorites')}">${icon('i-star')}</span>` : ''}${orgCardHtml(c)}
    <div class="acts">
      ${isImg ? '' : `<button class="btn" data-act="post" title="${t('cm_post')}">${icon('i-up')}</button>`}<button class="btn" data-act="share" title="${t('share')}">${icon('i-share')}</button>
      <button class="btn ${c.favorite ? 'on' : ''}" data-act="fav" title="${t('fav')}">${icon('i-star')}</button>
      <button class="btn" data-act="more" title="${LL('المزيد', 'More')}" aria-haspopup="menu"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg></button>
    </div>
    <div class="title" dir="auto" title="${esc(c.name)}">${esc(nm.title)}</div>
    <div class="sub"><span class="cs-g">${esc(nm.sub)}</span><span>·</span><span class="num">${fmtSize(c.size)}</span><span class="lst-only">·</span><span class="lst-only num">${d || ''}</span><span class="lst-only">·</span><span class="lst-only">${dayLabel(c.created)}</span></div>
  </div>`;
}

/** 1.5.2: everything else a clip can do, by name (the card keeps the three you use most) */
function clipMenu(c, el, btn) {
  const vid = c.type === 'video', it = [...(vid ? [['i-pen', t('nav_editor'), () => Editor.open(c)], ['i-vert', t('x_v_h'), () => vertExport(c)]] : []), ['i-discord', LL('إرسال إلى Discord', 'Send to Discord'), () => dcSend(c)], ['i-tag', t('org_btn'), () => orgOpen([c])], ['i-edit', t('rename'), () => renameClip(c)], ['i-folder', t('reveal'), () => call('lib:reveal', c.file)], ['i-trash', t('del'), () => askDelete(c, el), 'red']];
  popMenu(btn, it);
}
/** one menu for the whole app: [icon, name, what it does, class] */
function popMenu(btn, it) {
  const was = $('#q-menu'); if (was) { const same = was._for === btn; was._bye(); if (same) return; }
  const m = document.createElement('div'); m.id = 'q-menu'; m.className = 'pf-um q-menu'; m.setAttribute('role', 'menu'); m._for = btn;
  m.innerHTML = it.map(([ic, n, , cl], i) => `<button role="menuitem" class="${cl || ''}" data-m="${i}">${ic.startsWith('<') ? ic : icon(ic)}<span>${n}</span></button>`).join('');
  document.body.appendChild(m); btn.setAttribute('aria-expanded', 'true');
  const r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, up = r.bottom + h + 14 > innerHeight && r.top > h + 14;
  m.style.top = (up ? r.top - h - 6 : r.bottom + 6) + 'px'; m.style.left = Math.max(8, Math.min(innerWidth - w - 8, document.dir === 'rtl' ? r.left : r.right - w)) + 'px'; m.style.transformOrigin = `${r.left + r.width / 2 - m.offsetLeft}px ${up ? '100%' : '0'}`;
  FX.run(m, [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: FX.T.base, easing: FX.E.spring });
  const bye = () => { m.remove(); btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', k, true); $('#main').removeEventListener('scroll', bye); };
  const out = (e) => { if (!m.contains(e.target) && !btn.contains(e.target)) bye(); };
  const k = (e) => { const L = $$('button', m), i = L.indexOf(document.activeElement); if (e.key === 'Escape') { e.stopPropagation(); bye(); btn.focus(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); L[(i + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length].focus(); } };
  m._bye = bye; document.addEventListener('pointerdown', out, true); document.addEventListener('keydown', k, true); $('#main').addEventListener('scroll', bye, { passive: true });
  $$('[data-m]', m).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); bye(); it[Number(b.dataset.m)][2](); })); $('button', m).focus({ preventScroll: true });
}

function bindClipCards(root) {
  $$('.clip', root).forEach((el) => {
    const c = S.clips.find((x) => x.file === el.dataset.file);
    if (!c) return;
    // hover: plays silently in the card (like YouTube), after a short moment so passing over doesn't start it
    if (c.type === 'video') {
      let hv = null, tm = null; const th = $('.thumb', el);
      el.onmouseenter = () => { tm = setTimeout(() => { if (!th) return; hv = document.createElement('video'); hv.className = 'hov'; hv.muted = true; hv.loop = true; hv.playsInline = true; hv.src = c.url; hv.currentTime = Math.min(2, (c.duration || 4) / 4); th.appendChild(hv); if (!$('.hov-bar', th)) th.insertAdjacentHTML('beforeend', '<span class="hov-bar"><i></i></span>'); hv.ontimeupdate = () => { const b = $('.hov-bar i', th); if (b && hv && hv.duration) b.style.width = (hv.currentTime / hv.duration) * 100 + '%'; }; hv.play().catch(() => {}); requestAnimationFrame(() => { if (hv) { hv.classList.add('on'); th.classList.add('hovp'); } }); }, 350); };
      // 1.3.11: the picture just plays; only dragging on the bar at the bottom moves through the clip
      th.addEventListener('pointerdown', (e) => {
        const bar = e.target.closest('.hov-bar'); if (!bar || !hv || !hv.duration) return;
        e.preventDefault(); e.stopPropagation(); bar.setPointerCapture(e.pointerId); bar.classList.add('drag');
        const seek = (ev) => { if (!hv || !hv.duration) return; const r = bar.getBoundingClientRect(), f = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)); hv.currentTime = f * hv.duration; const b = $('i', bar); if (b) b.style.width = f * 100 + '%'; };
        seek(e); bar.onpointermove = seek; bar.onpointerup = () => { bar.onpointermove = null; bar.classList.remove('drag'); bar.dataset.dragged = '1'; setTimeout(() => { delete bar.dataset.dragged; }, 50); };
      });
      th.addEventListener('click', (e) => { if (e.target.closest('.hov-bar')) { e.stopPropagation(); e.preventDefault(); } }, true);
      el.onmouseleave = () => { clearTimeout(tm); th.classList.remove('hovp'); if (hv) { const x = hv; hv = null; x.classList.remove('on'); setTimeout(() => { x.pause(); x.removeAttribute('src'); x.load(); x.remove(); }, 160); } };
    }
    el.onclick = (e) => {
      if (e.target.closest('[data-act="pick"]') && !S.delSel) { S.delSel = new Set([c.file]); S.selecting = false; return renderLibrary(); }
      if (S.delSel) { // choosing clips to delete together
        if (S.delSel.has(c.file)) S.delSel.delete(c.file); else S.delSel.add(c.file);
        return renderLibrary();
      }
      if (S.selecting) { // montage: tap clips in the order they should play
        if (c.type !== 'video') return;
        const i = S.picked.indexOf(c.file); if (i >= 0) S.picked.splice(i, 1); else S.picked.push(c.file);
        return renderLibrary();
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'share') return openShare(c);
      if (act === 'more') return clipMenu(c, el, e.target.closest('[data-act]'));
      if (act === 'post') return cmPublish(c);
      if (act === 'fav') { const was = c.favorite; return call('lib:favorite', c.name, !was).then(refreshClips).then(() => flash(was ? t('fav_off') : t('fav_on'), 2600, { action: { label: t('undo'), run: () => call('lib:favorite', c.name, was).then(refreshClips) } })); }
      if (e.target.closest('[data-tagf]')) { S.filter = 'tag:' + e.target.closest('[data-tagf]').dataset.tagf; return renderLibrary(); }
      if (c.type === 'image') return viewImage(c);
      viewClip(c);
    };
    el.tabIndex = 0;
    // 1.5.2: a clip dragged onto a collection goes into it
    el.addEventListener('pointerdown', (e) => { if (S.selecting || S.delSel || !(S.cols || []).length || !e.target.closest('.thumb') || e.target.closest('.hov-bar, .acts, .pick')) return;
      FX.carry(e, el, { ghost: () => (c.thumbUrl ? `<img src="${esc(c.thumbUrl)}">` : icon('i-film')), targets: () => $$('#view-library .col-chip'), onDrop: async (x) => { const id = x.dataset.f.slice(4), col = S.cols.find((k) => k.id === id); if (!col) return; if ((c.cols || []).includes(id)) return flash(LL('المقطع موجود فيها', 'It is already there'), 1800, { kind: 'info' }); await call('lib:meta', [c.name], { addCol: id }); await refreshClips(true); flash(LL(`أُضيف إلى «${col.name}»`, `Added to “${col.name}”`), 2200); } }); });
    el.ondragstart = (e) => e.preventDefault();
  });
}

// the library by keyboard: arrows move between clips, Enter opens, F star, F2 rename, Delete deletes, E edits
window.addEventListener('keydown', (e) => {
  if (S.view !== 'library' || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('.modal-bg, #pal, .iv, #gate')) return;
  if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
  const cards = $$('#view-library .clip').filter((x) => x.offsetParent);
  if (!cards.length) return;
  const cur = document.activeElement && document.activeElement.classList.contains('clip') ? document.activeElement : null;
  const at = cur ? cards.indexOf(cur) : -1;
  const focus = (i) => { const el = cards[Math.max(0, Math.min(cards.length - 1, i))]; el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  // how many cards sit on one row (to go up and down)
  const perRow = () => { const y = cards[0].getBoundingClientRect().top; let n = 0; for (const c of cards) { if (Math.abs(c.getBoundingClientRect().top - y) < 4) n++; else break; } return Math.max(1, n); };
  const rtl = document.dir === 'rtl';
  const k = e.key;
  if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); focus(at < 0 ? 0 : at + ((k === 'ArrowRight') !== rtl ? 1 : -1)); return; }
  if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); focus(at < 0 ? 0 : at + (k === 'ArrowDown' ? 1 : -1) * perRow()); return; }
  if (k === 'Home') { e.preventDefault(); return focus(0); }
  if (k === 'End') { e.preventDefault(); return focus(cards.length - 1); }
  if (!cur) return;
  const c = S.clips.find((x) => x.file === cur.dataset.file); if (!c) return;
  if (k === 'Enter' || k === ' ') { e.preventDefault(); cur.click(); }
  else if (k === 'f' || k === 'F' || k === 'ب') { e.preventDefault(); const was = c.favorite; call('lib:favorite', c.name, !was).then(refreshClips).then(() => { flash(was ? t('fav_off') : t('fav_on'), 1800); const again = $$('#view-library .clip').find((x) => x.dataset.file === c.file); if (again) again.focus({ preventScroll: true }); }); }
  else if (k === 'F2') { e.preventDefault(); renameClip(c); }
  else if (k === 'Delete') { e.preventDefault(); askDelete(c, cur); }
  else if ((k === 'e' || k === 'E' || k === 'ث') && c.type === 'video') { e.preventDefault(); Editor.open(c); }
});

// pictures open inside Qumrh (← → go to the next/previous picture)
function viewImage(c) {
  const imgs = S.clips.filter((x) => x.type === 'image'); let i = Math.max(0, imgs.findIndex((x) => x.file === c.file));
  const v = document.createElement('div'); v.className = 'iv';
  const draw = () => { const x = imgs[i];
    v.innerHTML = `<div class="iv-top"><span class="iv-name">${esc(x.name.replace(/\.png$/i, ''))}</span><span class="grow"></span>
      <button class="btn" data-iv="copy">${icon('i-copy')} ${t('copy')}</button><button class="btn" data-iv="reveal">${icon('i-folder')}</button>
      <button class="btn" data-iv="del">${icon('i-trash')}</button><button class="btn" data-iv="x">✕</button></div>
      <img class="iv-img" src="${esc(x.url)}?v=${x.size || 0}" alt="" loading="lazy" decoding="async">${imgs.length > 1 ? '<button class="iv-nav prev" data-iv="prev">‹</button><button class="iv-nav next" data-iv="next">›</button>' : ''}`; };
  const close = () => { v.remove(); removeEventListener('keydown', key); };
  const step = (k) => { i = (i + k + imgs.length) % imgs.length; draw(); };
  const key = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') step(document.dir === 'rtl' ? -1 : 1); if (e.key === 'ArrowLeft') step(document.dir === 'rtl' ? 1 : -1); };
  v.onclick = (e) => { const a = e.target.closest('[data-iv]')?.dataset.iv; const x = imgs[i];
    if (!a) { if (e.target === v) close(); return; }
    if (a === 'x') close(); if (a === 'prev') step(-1); if (a === 'next') step(1);
    if (a === 'reveal') call('lib:reveal', x.file);
    if (a === 'copy') call('share:copyFile', x.file).then(() => flash(t('copied'))).catch(() => {});
    if (a === 'del') { close(); const el = $(`.clip[data-file="${CSS.escape(x.file)}"]`); askDelete(x, el || document.createElement("div")); } };
  addEventListener('keydown', key); draw(); document.body.appendChild(v);
}

// Delete with our own small question (no system dialog). The card disappears at once; if Windows refuses, it comes back with the reason.
function askDelete(c, el) {
  const m = modal(`<h2>${t('confirm_del')}</h2><p class="hint" style="word-break:break-all">${esc(c.name)}</p>
    <div class="row end"><button class="btn sm" id="dl-no">${t('cancel')}</button><button class="btn sm danger" id="dl-yes">${t('del')}</button></div>`, { small: true });
  $('#dl-no', m.el).onclick = m.close;
  $('#dl-yes', m.el).onclick = async () => {
    m.close();
    try { if (typeof Editor !== 'undefined' && Editor.clip && Editor.clip.file === c.file) Editor.unload(); } catch {} // let go of the file first
    if (el) el.style.display = 'none';
    S.clips = S.clips.filter((x) => x.file !== c.file);
    try { await call('lib:remove', c.file); }
    catch (er) { flash(t('error') + ': ' + er.message, 4000); }
    refreshClips();
  };
}

/** after any export: see the result, then share / open the folder / copy it */
// say the wake word out loud so people who don't speak English hear how it sounds
function sayWord() {
  try {
    const ss = window.speechSynthesis; ss.cancel();
    const u = new SpeechSynthesisUtterance('Rewind'); u.lang = 'en-US'; u.rate = 0.85;
    const v = ss.getVoices().find((x) => /^en(-|_)US/i.test(x.lang)) || ss.getVoices().find((x) => /^en/i.test(x.lang)); if (v) u.voice = v;
    ss.speak(u);
  } catch {}
}
const wordHtml = (big) => `<div class="wake ${big ? 'big' : ''}"><div class="wk-words"><b>«ريويند»</b><span>${t('v_or')}</span><b dir="ltr">Rewind</b></div><button class="wk-say" data-say title="${t('v_listen')}">${icon('i-sound')}<span>${t('v_listen')}</span></button></div>`;

function doneScreen(file, title) {
  const name = file.split(/[\\/]/).pop(), url = 'file:///' + file.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/').replace(/^file:\/\/\/([A-Za-z])%3A/, 'file:///$1:') + '?v=' + Date.now();
  const c = S.clips.find((x) => x.file === file), isGif = /\.gif$/i.test(file), isImg = isGif || /\.png$/i.test(file);
  const m = modal(`<div class="done"><div class="dn-media">${isImg ? `<img src="${url}">` : `<video src="${url}" controls autoplay muted playsinline></video>`}</div>
    <div class="dn-info"><span class="dn-ok">${icon('i-check')}</span><div><h2>${title || t('done_h')}</h2><p class="hint" style="word-break:break-all">${esc(name)}${c ? ` · <span class="num">${fmtSize(c.size)}</span>` : ''}</p></div></div>
    <div class="row wrap dn-acts">${c ? `<button class="btn brass" data-dn="share">${icon('i-share')} ${t('share')}</button>` : ''}
      ${c && c.type === 'video' ? `<button class="btn" data-dn="post">${icon('i-star')} ${t('cm_post')}</button><button class="btn" data-dn="vert">${icon('i-vert')} ${t('x_v_short')}</button>` : ''}${c ? `<button class="btn" data-dn="dc">${icon('i-discord')} ${t('x_dc_send')}</button>` : ''}<button class="btn" data-dn="copy">${icon('i-copy')} ${t('copy_file')}</button><button class="btn" data-dn="reveal">${icon('i-folder')} ${t('reveal')}</button>
      ${c && c.type === 'video' ? `<button class="btn" data-dn="edit">${icon('i-edit')} ${t('lt_edit')}</button>` : ''}<span class="grow"></span><button class="btn ghost" data-dn="x">${t('ok')}</button></div></div>`);
  m.el.classList.add('done-modal');
  const dx = m.el.querySelector('[data-close]'); if (dx) dx.onclick = (e) => { e.stopPropagation(); m.close(); };
  $$('[data-dn]', m.el).forEach((b) => (b.onclick = () => { const a = b.dataset.dn;
    if (a === 'share') { m.close(); openShare(c); } else if (a === 'post') { m.close(); cmPublish(c); } else if (a === 'vert') { m.close(); vertExport(c); } else if (a === 'dc') { dcSend(c); } else if (a === 'copy') call('share:copyFile', file).then(() => flash(t('copied'))).catch((e) => flash(t('error') + ': ' + e.message));
    else if (a === 'reveal') call('lib:reveal', file); else if (a === 'edit') { m.close(); Editor.open(c); } else m.close(); }));
}

function latestHtml(c) {
  const img = c.type === 'image';
  return `<div class="latest card" data-latest="${esc(c.file)}">
    <div class="lt-media">${img ? `<img src="${esc(c.url)}">` : `<video id="lt-v" src="${esc(c.url)}" poster="${esc(c.thumbUrl || '')}" preload="metadata" playsinline></video><button class="lt-play" id="lt-play">${icon('i-play')}</button>`}</div>
    <div class="lt-info"><span class="lt-tag">${t('latest')}</span><h3 title="${esc(c.name)}">${esc(c.name.replace(/\.(mp4|png)$/i, ''))}</h3>
      <div class="lt-meta num">${esc(c.game)} · ${c.duration ? fmtTime(c.duration) + ' · ' : ''}${fmtSize(c.size)} · ${dayLabel(c.created)}</div>
      <div class="row wrap lt-acts"><button class="btn sm brass" data-la="edit">${icon('i-edit')} ${t('lt_edit')}</button><button class="btn sm" data-la="share">${icon('i-share')} ${t('share')}</button>${img ? '' : `<button class="btn sm" data-la="post">${icon('i-star')} ${t('cm_post')}</button>`}
        <button class="btn sm" data-la="reveal">${icon('i-folder')}</button></div></div></div>`;
}
function bindLatest() {
  const el = $('[data-latest]'); if (!el) return;
  const c = S.clips.find((x) => x.file === el.dataset.latest); if (!c) return;
  const v = $('#lt-v', el), pb = $('#lt-play', el);
  if (v) { pb.onclick = () => { el.classList.add('playing'); v.controls = true; v.play(); pb.classList.add('hidden'); }; v.onpause = () => { if (v.ended || v.currentTime === 0) { el.classList.remove('playing'); v.controls = false; pb.classList.remove('hidden'); } }; v.onended = () => { el.classList.remove('playing'); v.controls = false; v.currentTime = 0; pb.classList.remove('hidden'); }; }
  $$('[data-la]', el).forEach((b) => (b.onclick = () => { const a = b.dataset.la; if (a === 'edit') return c.type === 'image' ? viewImage(c) : Editor.open(c); if (a === 'share') return openShare(c); if (a === 'post') return cmPublish(c); if (a === 'reveal') call('lib:reveal', c.file); }));
}
/** empty pages: a small drawing + what to do next */
function emptyHtml(kind) {
  const k = (S.settings.hotkeys[0] || {}).accel || '';
  const art = `<svg class="em-art" viewBox="0 0 120 90" aria-hidden="true"><rect x="8" y="14" width="104" height="62" rx="10" fill="none" stroke="currentColor" stroke-width="2" opacity=".35"/><rect x="18" y="24" width="84" height="42" rx="6" fill="currentColor" opacity=".06"/><g transform="translate(46 30) scale(.11)" color="var(--gold)"><path d="M232 128 V232 H128 A104 104 0 1 1 232 128 Z M76 128 L126 95 L126 161 Z M126 128 L176 95 L176 161 Z" fill="currentColor" fill-rule="evenodd"/></g></svg>`;
  const vids = kind === 'editor' ? (S.clips || []).filter((c) => c.type === 'video').slice(0, 8) : [];
  if (vids.length) return `<section class="ed-start"><div class="ed-start-h"><h2>${LL('اختر لقطة لتعديلها', 'Pick a clip to edit')}</h2><button class="btn sm" data-go="library">${icon('i-lib')} ${LL('كل اللقطات', 'All clips')}</button></div>
    <div class="ed-start-g">${vids.map((c) => { const n = clipName(c); return `<button class="ed-pick" data-edopen="${esc(c.file)}"><span class="th">${c.thumbUrl ? `<img src="${esc(c.thumbUrl)}" alt="" loading="lazy" decoding="async">` : ''}<em class="num">${c.duration ? fmtTime(c.duration) : ''}</em><i>${icon('i-edit')}</i></span><b dir="auto">${esc(n.title)}</b><small>${esc([n.sub, dayLabel(c.created)].filter(Boolean).join(' · '))}</small></button>`; }).join('')}</div></section>`;
  if (kind === 'editor') return `<div class="empty2">${art}<h3>${t('em_ed_h')}</h3><p>${t('em_ed_d')}</p><button class="btn brass" data-go="library">${icon('i-lib')} ${t('nav_library')}</button></div>`;
  return `<div class="empty2">${art}<h3>${t('em_lib_h')}</h3><p>${t(S.settings.voice && S.settings.voice.enabled ? 'em_lib_d' : 'em_lib_d0').replace('{k}', k ? `<kbd>${esc(k)}</kbd>` : '')}</p>${kind === 'library' ? `<button class="btn" data-go="home">${icon('i-home')} ${t('nav_home')}</button>` : ''}</div>`;
}

function renameClip(c) {
  const base = c.name.replace(/\.(mp4|png)$/i, '');
  const m = modal(`<h2>${t('rename')}</h2><div class="spacer"></div><input type="text" id="rn" value="${esc(base)}" style="width:100%"><div class="spacer"></div>
    <div class="row end"><button class="btn sm" id="rn-no">${t('cancel')}</button><button class="btn sm brass" id="rn-ok">${t('save')}</button></div>`, { small: true });
  const inp = $('#rn', m.el); inp.focus(); inp.select();
  const ok = async () => { const v = inp.value.trim(); m.close(); if (!v || v === base) return; try { await call('lib:rename', c.file, v); } catch (e) { flash(t('error') + ': ' + e.message); } refreshClips(); };
  $('#rn-ok', m.el).onclick = ok; $('#rn-no', m.el).onclick = m.close; inp.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
}

/** small numbers on top of the library: this week, top game, space used / free */
/** 1.4.8: only when the drive is nearly full: how much is left, and the way to free some */
function diskHtml() {
  const d = S.disk, low = d && S.settings.diskWarnGB && d.free < S.settings.diskWarnGB * 1024 ** 3;
  return `<div class="lib-low" id="lib-low" ${low ? '' : 'hidden'}>${low ? `<span>${LL('المساحة المتبقية على القرص', 'Space left on the drive')} <b class="num" dir="ltr">${fmtSize(d.free)}</b></span><button class="btn sm danger" id="ls-free">${t('free_space')}</button>` : ''}</div>`;
}
function diskDraw() { const e = $('#lib-low'); if (S.view !== 'library' || !e) return; e.outerHTML = diskHtml(); if ($('#ls-free')) $('#ls-free').onclick = freeSpaceDialog; }
/** what the Library can do besides showing clips */
function libMore(btn) {
  const cloud = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11 3.5 3.5 0 0 0 7 18z"/></svg>';
  popMenu(btn, [['i-film', t('montage'), () => { S.selecting = true; S.picked = []; S.delSel = null; renderLibrary(); }], [cloud, LL('سحابتي', 'My cloud'), () => cloudOpen()], ['i-dl', t('x_im_btn'), () => importFlow(false)], ['i-list', t('ss_list'), () => openSessions()], ['i-spark', t('rc_btn'), () => openRecap()], ['i-folder', t('open_folder'), () => call('lib:openFolder')]]);
}
function freeSpaceDialog() {
  const old = S.clips.filter((c) => !c.favorite).sort((a, b) => a.created - b.created);
  const want = Math.max(0, (S.settings.diskWarnGB || 5) * 1024 ** 3 * 2 - (S.disk ? S.disk.free : 0));
  let sum = 0; const pick = []; for (const c of old) { if (sum >= want && pick.length) break; pick.push(c); sum += c.size || 0; }
  if (!pick.length) return flash(t('free_none'));
  const m = modal(`<h2>${t('free_space')}</h2><p class="hint">${t('free_q').replace('{n}', pick.length).replace('{s}', fmtSize(sum))}</p>
    <div class="row end"><button class="btn sm" id="fs-no">${t('cancel')}</button><button class="btn sm danger" id="fs-yes">${t('del')} (${pick.length})</button></div>`, { small: true });
  $('#fs-no', m.el).onclick = m.close;
  $('#fs-yes', m.el).onclick = async () => { m.close(); let n = 0; for (const c of pick) { try { await call('lib:remove', c.file); n++; } catch {} } S.disk = await call('lib:disk').catch(() => S.disk); await refreshClips(); renderLibrary(); flash(`${t('deleted')}: ${n}`); };
}

function dayLabel(ts) {
  const d = new Date(ts), now = new Date();
  const k = (x) => x.toDateString();
  if (k(d) === k(now)) return t('today');
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (k(d) === k(y)) return t('yesterday');
  return d.toLocaleDateString(S.settings.language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** 1.4.8: a small notice in the bottom right corner, on every page, while a clip or a recording is being put together */
const BUSY = {
  el: null, since: 0, p: 0,
  draw() {
    const n = (S.status && S.status.saving) || 0;
    if (!n) return this.done();
    clearTimeout(this.t);
    if (!this.el || this.el.dataset.end) {
      if (this.el) this.el.remove();
      this.p = 0; this.since = Date.now();
      this.el = document.createElement('div'); this.el.id = 'busy'; this.el.setAttribute('role', 'status');
      this.el.innerHTML = `<i class="bz-ring"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15"/><circle class="v" cx="18" cy="18" r="15" pathLength="100"/></svg><span class="bz-ok">${icon('i-check')}</span></i><b></b><em class="num" dir="ltr"></em>`;
      document.body.appendChild(this.el);
    }
    $('b', this.el).textContent = n > 1 ? LL(`جاري تجهيز الفيديوهات (${n})`, `Preparing your videos (${n})`) : LL('جاري تجهيز الفيديو', 'Preparing your video');
    // another small window may already sit in this corner (an upload, the last session): this one goes above it
    const other = $$('#upq, .ss-card').find((x) => x.offsetParent !== null || x.getClientRects().length), r = other && other.getBoundingClientRect();
    this.el.style.bottom = r && r.right > innerWidth - 60 ? Math.round(innerHeight - r.top + 12) + 'px' : '';
  },
  progress(p) { if (!this.el || this.el.dataset.end) return; this.p = Math.max(this.p, p); this.el.classList.add('known'); this.el.style.setProperty('--p', (this.p * 100).toFixed(1)); $('em', this.el).textContent = Math.round(this.p * 100) + '%'; },
  done() {
    const el = this.el; if (!el || el.dataset.end) return; el.dataset.end = '1';
    this.t = setTimeout(() => { // never a flash: it stays long enough to be read, then says it is ready
      el.classList.add('ok', 'known'); el.style.setProperty('--p', 100); $('b', el).textContent = LL('الفيديو جاهز', 'Your video is ready'); $('em', el).textContent = '';
      setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); if (this.el === el) this.el = null; }, 260); }, 1700);
    }, Math.max(0, 700 - (Date.now() - this.since)));
  },
};
/** the day at the side of its clips: the number big, then the month, and what that day holds */
const hrs = (x) => (x >= 3600 ? `\u2066${(x / 3600).toFixed(1).replace('.0', '')} h\u2069` : x >= 60 ? durTxt(Math.round(x / 60) * 60) : durTxt(Math.round(x)));
function dayHead(cs, label) {
  const d = new Date(cs[0].created), loc = S.settings.language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', near = label === t('today') || label === t('yesterday');
  const n = cs.length, len = cs.reduce((a, c) => a + (c.duration || 0), 0);
  return `<header class="day-h"><b class="num">${d.getDate()}</b><div><strong>${esc(near ? label : d.toLocaleDateString(loc, { weekday: 'long' }))}</strong><span>${esc(d.toLocaleDateString(loc, { month: 'long', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }))}</span><em>${esc(S.settings.language === 'ar' ? (n === 1 ? 'لقطة واحدة' : n === 2 ? 'لقطتان' : n <= 10 ? n + ' لقطات' : n + ' لقطة') : n + (n === 1 ? ' clip' : ' clips'))}${len ? ' · ' + durTxt(len < 60 ? Math.max(1, Math.round(len)) : Math.round(len / 60) * 60) : ''}</em></div></header>`;
}
/** what stays glides to its new place, what is new comes in */
function renderLibrary() { const v = $('#view-library'); if (!v.querySelector('.clip') || S._libPlain) { S._libPlain = false; return drawLibrary(); } FX.flip(v, '.clip', (x) => x.dataset.file, drawLibrary); }
function drawLibrary() {
  const games = [...new Set(S.clips.map((c) => c.game))];
  let list = S.clips;
  if (S.filter === 'fav') list = list.filter((c) => c.favorite);
  else if (S.filter === 'videos') list = list.filter((c) => c.type === 'video');
  else if (S.filter === 'shots') list = list.filter((c) => c.type === 'image');
  else if (S.filter.startsWith('col:')) list = list.filter((c) => (c.cols || []).includes(S.filter.slice(4)));
  else if (S.filter.startsWith('tag:')) { const tg = S.filter.slice(4).toLowerCase(); list = list.filter((c) => (c.tags || []).some((x) => x.toLowerCase() === tg)); }
  else if (S.filter !== 'all') list = list.filter((c) => c.game === S.filter);
  if (S.search) { const q = S.search.toLowerCase().replace(/^#/, ''); list = list.filter((c) => c.name.toLowerCase().includes(q) || String(c.game || '').toLowerCase().includes(q) || (c.tags || []).some((x) => x.toLowerCase().includes(q))); }
  if (!S.cols) { S.cols = []; call('lib:cols').then((l) => { S.cols = l || []; if (S.view === 'library' && S.cols.length) renderLibrary(); }).catch(() => {}); }
  const dur = S.libDur || 'all', sort = S.libSort || 'new';
  if (dur === 'short') list = list.filter((c) => c.type === 'video' && c.duration < 60); else if (dur === 'mid') list = list.filter((c) => c.type === 'video' && c.duration >= 60 && c.duration <= 300); else if (dur === 'long') list = list.filter((c) => c.type === 'video' && c.duration > 300);
  list = [...list].sort(sort === 'old' ? (a, b) => a.created - b.created : sort === 'big' ? (a, b) => b.size - a.size : sort === 'long' ? (a, b) => (b.duration || 0) - (a.duration || 0) : (a, b) => b.created - a.created);
  const flat = sort === 'big' || sort === 'long';
  const groups = {};
  for (const c of list) (groups[flat ? t('sort_' + sort) : dayLabel(c.created)] ||= []).push(c);
  $('#view-library').innerHTML = `
    <div class="page-head lib-head"><div><h1>${t('lib_title')}</h1>
        <div class="lib-sum">${[[S.clips.length, LL('لقطة', 'clips')], ...(S.clips.some((c) => c.duration) ? [[hrs(S.clips.reduce((n, c) => n + (c.duration || 0), 0)), LL('من اللعب', 'of play')]] : []), [fmtSize(S.clips.reduce((n, c) => n + (c.size || 0), 0)), LL('على جهازك', 'on this PC')]].map(([v, k]) => `<span><b class="num">${v}</b>${k}</span>`).join('')}</div></div>
      <div class="ph-acts">
        <label class="lib-q">${icon('i-search')}<input type="text" id="lib-search" placeholder="${t('search')}" value="${esc(S.search)}"></label>
        <button class="btn ${S.delSel ? 'brass' : ''}" id="lib-pick">${S.delSel ? t('cancel') : t('sel_many')}</button>
        ${S.selecting ? `<button class="btn brass" id="lib-sel">${t('cancel')}</button>` : ''}
        <button class="btn" id="lib-more" aria-haspopup="menu" aria-expanded="false">${LL('المزيد', 'More')} ${icon('i-chev')}</button>
      </div></div>
    ${S.clips.length ? diskHtml() : ''}
    <div class="lib-tools"><div class="chips lib-chips">
      <span role="button" tabindex="0" class="chip ${S.filter === 'all' ? 'active' : ''}" data-f="all">${t('all_games')}</span>
      <span role="button" tabindex="0" class="chip ${S.filter === 'fav' ? 'active' : ''}" data-f="fav">${icon('i-star')}${t('favorites')}</span>
      <span role="button" tabindex="0" class="chip ${S.filter === 'videos' ? 'active' : ''}" data-f="videos">${t('only_videos')}</span>
      <span role="button" tabindex="0" class="chip ${S.filter === 'shots' ? 'active' : ''}" data-f="shots">${t('only_shots')}</span>
      ${games.length ? '<i class="chip-sep"></i>' : ''}${games.map((g) => `<span role="button" tabindex="0" class="chip gchip ${S.filter === g ? 'active' : ''}" data-f="${esc(g)}">${gameChipArt(g)}${esc(g)}<em class="num">${S.clips.filter((c) => c.game === g).length}</em></span>`).join('')}
    </div>
      <div class="lib-view"><select id="lib-dur" title="${t('f_len')}">${['all', 'short', 'mid', 'long'].map((k) => `<option value="${k}" ${dur === k ? 'selected' : ''}>${t('dur_' + k)}</option>`).join('')}</select>
      <select id="lib-sort" title="${t('f_sort')}">${['new', 'old', 'big', 'long'].map((k) => `<option value="${k}" ${sort === k ? 'selected' : ''}>${t('sort_' + k)}</option>`).join('')}</select>
      <div class="seg" id="lib-vm"><button class="${S.libView !== 'list' ? 'on' : ''}" data-vm="grid" title="${t('vm_grid')}">${icon('i-grid')}</button><button class="${S.libView === 'list' ? 'on' : ''}" data-vm="list" title="${t('vm_list')}">${icon('i-list')}</button></div></div>
    </div>
    ${S.clips.length ? orgChipsHtml() : ''}
    ${S.delSel ? `<div class="selbar"><b>${t('sel_n')}: ${S.delSel.size}</b><span class="grow"></span>
      <button class="btn sm" id="sel-all">${t('sel_all')}</button>
      <button class="btn sm" data-bulk="link" ${S.delSel.size ? '' : 'disabled'}>${icon('i-link')} ${t('uq_links')}</button>
      <button class="btn sm" data-bulk="discord" ${S.delSel.size ? '' : 'disabled'}>${icon('i-discord')} ${t('dc_small')}</button>
      <button class="btn sm" data-bulk="montage" ${[...S.delSel].filter((f) => (S.clips.find((c) => c.file === f) || {}).type === 'video').length > 1 ? '' : 'disabled'}>${icon('i-film')} ${t('montage')}</button>
      <button class="btn sm" data-bulk="org" ${S.delSel.size ? '' : 'disabled'}>${icon('i-tag')} ${t('org_btn')}</button>
      <button class="btn sm" data-bulk="copy" ${S.delSel.size ? '' : 'disabled'}>${icon('i-copy')} ${t('copy_to')}</button>
      <button class="btn sm" data-bulk="move" ${S.delSel.size ? '' : 'disabled'}>${icon('i-folder')} ${t('move_to')}</button>
      <button class="btn sm danger" id="sel-del" ${S.delSel.size ? '' : 'disabled'}>${icon('i-trash')} ${t('del')} (${S.delSel.size})</button></div>` : ''}
    ${S.selecting ? `<div class="card row wrap" style="padding:12px 16px;gap:10px"><b>${t('montage_pick')}</b><span class="badge">${S.picked.length}</span><span class="grow"></span>
      <label class="muted">${t('montage_tr')}</label><select id="mt-tr">${['fade', 'slide', 'zoom', 'black', 'none'].map((x) => `<option value="${x}">${t('tr_' + x)}</option>`).join('')}</select>
      <button class="btn brass" id="mt-go" ${S.picked.length < 2 ? 'disabled' : ''}>${t('montage_make')}</button>
      <div class="progress hidden" id="mt-prog" style="flex-basis:100%"><div></div></div></div>` : ''}
    ${Object.keys(groups).length ? Object.entries(groups).map(([day, cs]) => `<section class="day ${flat ? 'flat' : ''}">${flat ? `<header class="day-h"><b>${esc(day)}</b></header>` : dayHead(cs, day)}<div class="clips ${S.libView === 'list' ? 'as-list' : ''}">${cs.map(clipCard).join('')}</div></section>`).join('')
      : emptyHtml('library')}`;
  $$('.chip[data-f]', $('#view-library')).forEach((c) => (c.onclick = () => { S.filter = c.dataset.f; renderLibrary(); }));
  orgBind($('#view-library'));
  { const oc = $('#view-library .org-chips'); if (oc && (S.cols || []).length > 1) FX.sortable(oc, '.col-chip', { axis: 'x', onEnd: async (a, b) => { const l = [...S.cols]; l.splice(b, 0, l.splice(a, 1)[0]); await orgSaveCols(l); renderLibrary(); } }); }
  loadGameArt();
  const si = $('#lib-search');
  si.oninput = () => { S.search = si.value; clearTimeout(si._t); si._t = setTimeout(() => { renderLibrary(); const n = $('#lib-search'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  $('#lib-more').onclick = (e) => libMore(e.currentTarget);
  $('#lib-dur').onchange = (e) => { S.libDur = e.target.value; renderLibrary(); };
  $('#lib-sort').onchange = (e) => { S.libSort = e.target.value; renderLibrary(); };
  $$('[data-vm]').forEach((b) => (b.onclick = () => { S.libView = b.dataset.vm; try { localStorage.setItem('libView', S.libView); } catch {} renderLibrary(); }));
  if ($('#lib-sel')) $('#lib-sel').onclick = () => { S.selecting = false; S.picked = []; renderLibrary(); };
  $('#lib-pick').onclick = () => { S.delSel = S.delSel ? null : new Set(); S.selecting = false; renderLibrary(); };
  if ($('#sel-all')) $('#sel-all').onclick = () => { $$('#view-library .clip').forEach((el) => S.delSel.add(el.dataset.file)); renderLibrary(); };
  if ($('#ls-free')) $('#ls-free').onclick = freeSpaceDialog;
  if (!S._diskAt || Date.now() - S._diskAt > 60000) { S._diskAt = Date.now(); call('lib:disk').then((d) => { const was = JSON.stringify(S.disk); S.disk = d; if (JSON.stringify(d) !== was) diskDraw(); }).catch(() => {}); }
  $$('[data-bulk]').forEach((b) => (b.onclick = async () => {
    const files = [...S.delSel], kind = b.dataset.bulk;
    if (kind === 'org') return orgOpen(files.map((f) => S.clips.find((c) => c.file === f)).filter(Boolean));
    if (kind === 'montage') { S.selecting = true; S.picked = files.filter((f) => (S.clips.find((c) => c.file === f) || {}).type === 'video').sort((a, b2) => (S.clips.find((c) => c.file === a).created - S.clips.find((c) => c.file === b2).created)); S.delSel = null; return renderLibrary(); }
    if (kind === 'copy' || kind === 'move') {
      const n = await call('lib:copyTo', files, kind === 'move').catch((e) => { flash(t('error') + ': ' + e.message); return -1; });
      if (n < 0) return; S.delSel = null; await refreshClips(); renderLibrary(); return flash(`${kind === 'move' ? t('moved') : t('copied')}: ${n}`);
    }
    if (kind === 'link') { files.forEach((f) => { const c = S.clips.find((x) => x.file === f); if (c && c.type === 'video') upEnqueue(c); }); S.delSel = null; renderLibrary(); return; }
    if (kind === 'discord') {
      const vids = files.filter((f) => (S.clips.find((c) => c.file === f) || {}).type === 'video'); if (!vids.length) return;
      b.disabled = true; let n = 0;
      for (const [i, f] of vids.entries()) { b.textContent = `${t('compressing')} ${i + 1}/${vids.length}`; try { await call('lib:discord', f); n++; } catch {} }
      S.delSel = null; await refreshClips(); renderLibrary(); flash(`${t('dc_done')}: ${n}`, 3500);
    }
  }));
  if ($('#sel-del')) $('#sel-del').onclick = () => {
    const files = [...S.delSel]; if (!files.length) return;
    const m = modal(`<h2>${t('del_many_q').replace('{n}', files.length)}</h2><p class="hint">${t('del_many_d')}</p>
      <div class="row end"><button class="btn sm" id="dm-no">${t('cancel')}</button><button class="btn sm danger" id="dm-yes">${t('del')}</button></div>`, { small: true });
    $('#dm-no', m.el).onclick = m.close;
    $('#dm-yes', m.el).onclick = async () => { m.close(); let bad = 0; for (const f of files) { try { await call('lib:remove', f); } catch { bad++; } }
      S.delSel = null; await refreshClips(); renderLibrary(); flash(bad ? t('error') : `${t('deleted')}: ${files.length - bad}`); };
  };
  if ($('#mt-go')) $('#mt-go').onclick = async (e) => {
    e.target.disabled = true; const pr = $('#mt-prog'); pr.classList.remove('hidden');
    const off = window.smrh.on('progress', ({ kind, p }) => { if (kind === 'montage' && $('#mt-prog div')) $('#mt-prog div').style.width = (p * 100).toFixed(1) + '%'; });
    flash(t('montage_making'), 3000);
    try { const out = await call('lib:montage', [...S.picked], { transition: $('#mt-tr').value }); S.selecting = false; S.picked = []; await refreshClips(); renderLibrary(); doneScreen(out); }
    catch (er) { flash(t('error') + ': ' + er.message.slice(0, 160), 5000); e.target.disabled = false; }
    off();
  };
  bindClipCards($('#view-library'));
}

async function refreshClips(force) {
  const before = new Map((S.clips || []).map((c) => [c.file, c]));
  S.clips = await call('lib:list');
  // redraw only when the list really changed (a clip that is still being finished must not make the page flicker)
  const key = (c) => c.file + '|' + c.duration + '|' + (c.thumbUrl ? 1 : 0) + '|' + c.favorite + '|' + (c.share ? 1 : 0) + '|' + c.name + '|' + (c.tags || []).join(',') + '|' + (c.cols || []).join(',');
  const sig = S.clips.map(key).join('\n'), files = S.clips.map((c) => c.file).join('\n');
  if (!force && sig === S._clipSig) return;
  const sameFiles = files === S._clipFiles; S._clipSig = sig; S._clipFiles = files;
  if (S.view === 'library') {
    // same clips, only a detail changed (a thumbnail arrived, a star, a link): update just those cards in place
    const root = $('#view-library');
    if (!force && sameFiles && root && root.querySelector('.clip')) {
      for (const c of S.clips) {
        const old = before.get(c.file); if (old && key(old) === key(c)) continue;
        const el = $$('.clip', root).find((x) => x.dataset.file === c.file); if (!el) continue;
        const tmp = document.createElement('div'); tmp.innerHTML = clipCard(c).trim(); const nu = tmp.firstElementChild;
        el.replaceWith(nu); bindClipCards(nu.parentElement);
      }
      return;
    }
    renderLibrary();
  }
  if (S.view === 'home' && !sameFiles) renderHome();
}

// ---------------- SHARE ----------------
// ---- public links: a queue, one upload at a time; ask for more while one is uploading ----
const UPQ = { list: [], busy: false };
const upEmit = () => { drawQueue(); document.dispatchEvent(new CustomEvent('upq')); };
function upJob(file) { return UPQ.list.find((x) => x.file === file && (x.state === 'wait' || x.state === 'up')); }
function upEnqueue(c, quality) {
  if (c.share && c.share.url) return Promise.resolve(c.share.url);
  let j = upJob(c.file);
  if (!j) { j = { file: c.file, name: c.name, quality, state: 'wait', p: 0, stage: '' }; j.promise = new Promise((res, rej) => { j.res = res; j.rej = rej; }); j.promise.catch(() => {}); UPQ.list.push(j); upEmit(); upRun(); }
  return j.promise;
}
// 1.4.1: cancel answers at once (the box and the button update right away); the upload is stopped behind it
function upCancel(file) {
  const j = upJob(file); if (!j) return;
  const was = j.state; j.state = 'cancel'; j.rej(new Error('CANCELLED')); upEmit();
  if (was === 'up') call('share:cancel').catch(() => {});
}
async function upRun() {
  if (UPQ.busy) return; const j = UPQ.list.find((x) => x.state === 'wait'); if (!j) return;
  UPQ.busy = true; j.state = 'up'; upEmit();
  try {
    const r = await call('share:upload', j.file, j.name.replace(/\.mp4$/i, ''), j.quality);
    if (j.state === 'cancel') { call('share:unshare', j.file).catch(() => {}); throw new Error('CANCELLED'); } // finished just as it was cancelled
    j.state = 'done'; j.url = r.url; const c = S.clips.find((x) => x.file === j.file); if (c) c.share = r;
    j.res(r.url); flash(`${t('link_ready')} · ${j.name.replace(/\.mp4$/i, '').slice(0, 40)}`, 6000, { action: { label: t('copy'), run: () => { call('share:copyText', r.url); flash(t('copied')); } } });
    refreshClips();
  } catch (e) { if (j.state !== 'cancel') { j.state = /CANCELLED/.test(e.message) ? 'cancel' : 'err'; j.err = friendly(e.message); j.rej(e); if (j.state === 'err') flash(t('error') + ': ' + j.err, 5000); } }
  UPQ.busy = false; upEmit(); upRun();
}
const upTxt = (j) => j.stage === 'compress' ? `${t('lq_making')} ${Math.round(j.p * 100)}%` : j.stage === 'finish' ? t('lq_finish') : Math.round(j.p * 100) + '%';
function drawQueue() {
  let el = $('#upq');
  const show = UPQ.list.filter((x) => x.state !== 'cancel');
  const active = show.some((x) => x.state === 'wait' || x.state === 'up');
  if (!show.length) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'upq'; document.body.appendChild(el); }
  // the list is drawn again only when something in it changes; the bar and the number are updated in place
  // (redrawing it 5 times a second replaced the ✕ under the mouse, so a click often did nothing)
  const sig = show.slice(-6).map((j) => j.file + ':' + j.state).join('|') + '|' + active;
  if (el._sig === sig) {
    show.slice(-6).forEach((j) => { if (j.state !== 'up') return; const row = [...el.querySelectorAll('.uq-i')].find((x) => x.dataset.f === j.file); if (!row) return;
      const bar = row.querySelector('.bar > div'), num = row.querySelector('.num'); if (bar) bar.style.width = (j.stage === 'finish' ? 100 : j.p * 100).toFixed(1) + '%'; if (num) num.textContent = upTxt(j); });
    return;
  }
  el._sig = sig;
  const n = show.filter((x) => x.state === 'wait' || x.state === 'up').length;
  el.innerHTML = `<div class="uq-h"><b>${active ? t('uq_title').replace('{n}', n) : t('uq_done')}</b><button class="uq-x" title="${t('cancel')}">✕</button></div>
    <div class="uq-l">${show.slice(-6).map((j) => `<div class="uq-i ${j.state}" data-f="${esc(j.file)}"><div class="uq-n">${esc(j.name.replace(/\.mp4$/i, ''))}</div>
      <div class="uq-s">${j.state === 'up' ? `<div class="bar"><div style="width:${(j.stage === 'finish' ? 100 : j.p * 100).toFixed(1)}%"></div></div><span class="num">${upTxt(j)}</span>`
        : j.state === 'wait' ? `<span>${t('uq_wait')}</span>` : j.state === 'done' ? `<button class="btn sm" data-uc="${esc(j.url)}">${icon('i-copy')} ${t('copy')}</button>` : `<span class="er">${t('error')}</span>`}
        ${j.state === 'wait' || j.state === 'up' ? `<button class="uq-c" data-ux="${esc(j.file)}" title="${t('cancel_upload')}">✕</button>` : ''}</div></div>`).join('')}</div>`;
  $('.uq-x', el).onclick = () => { UPQ.list.filter((x) => x.state === 'wait' || x.state === 'up').forEach((x) => upCancel(x.file)); UPQ.list = UPQ.list.filter((x) => x.state === 'wait' || x.state === 'up'); drawQueue(); };
  $$('[data-uc]', el).forEach((b) => (b.onclick = () => { call('share:copyText', b.dataset.uc); flash(t('copied')); }));
  $$('[data-ux]', el).forEach((b) => (b.onclick = () => upCancel(b.dataset.ux)));
  clearTimeout(el._t); if (!active) el._t = setTimeout(() => { UPQ.list = UPQ.list.filter((x) => x.state === 'wait' || x.state === 'up'); drawQueue(); }, 12000);
}
let upDrawT = 0;
window.smrh.on('progress', ({ kind, stage, p }) => {
  const j = UPQ.list.find((x) => x.state === 'up'); if (!j || kind !== 'link') return;
  const ch = j.stage !== stage; j.stage = stage; j.p = Math.max(0, Math.min(1, p || 0));
  if (ch || Date.now() - upDrawT > 150) { upDrawT = Date.now(); upEmit(); }
});

async function openShare(c) {
  const cfg = S.shareCfg || (S.shareCfg = await call('share:config').catch(() => ({})));
  const ttl = cfg.storage === 'r2' && cfg.uploads ? `${cfg.ttlDays || 7} ${t('days')}` : `72 ${t('hours')}`;
  const link = c.share && c.share.url;
  const m = modal(`
    <h2>${t('sh_title')}</h2><div class="hint">${esc(c.name)}</div>
    <h3 class="caps" style="color:var(--oxblood);margin:14px 0 8px">${icon('i-link')} ${t('sh_link')}</h3>
    <div id="sh-link-area">
      ${link ? linkBox(link) : `<div id="sh-q"></div><button class="btn" id="sh-get" style="width:100%">${icon('i-link')} ${t('get_link')}</button>`}
      <div class="hint" style="margin-top:8px">${t('link_expires')} ${ttl}. ${t('on_device')}</div>
      <div class="progress hidden" id="sh-prog"><div></div></div><div class="row"><div class="hint grow" id="sh-stage"></div><button class="btn sm hidden" id="sh-cancel">${t('cancel_upload')}</button></div>
    </div>
    <h3 class="caps" style="color:var(--oxblood);margin:16px 0 8px">${icon('i-discord')} ${t('sh_discord')}</h3>
    ${c.type === 'video' ? `<div class="dcz">
      <div class="dcz-h">${t('dz_size')}</div>
      <div class="dcz-sizes">${[['orig', t('dz_orig')], ['10', '10 MB'], ['50', '50 MB'], ['100', '100 MB']].map(([k, l]) => `<button data-dz="${k}">${l}</button>`).join('')}</div>
      <div class="dcz-card" id="dcz-card" draggable="true">
        <div class="dcz-th">${c.thumbUrl ? `<img src="${esc(c.thumbUrl)}" alt="" draggable="false" loading="lazy" decoding="async">` : ''}<span class="num">${fmtTime(c.duration || 0)}</span></div>
        <div class="dcz-tx"><b>${t('dz_drag')}</b><span id="dcz-st">${t('dz_drag_d')}</span><div class="progress hidden" id="dcz-pr"><div></div></div></div>
        <span class="dcz-grip">${icon('i-discord')}</span>
      </div>
      <div class="row dcz-acts"><button class="btn sm" id="dcz-copy">${icon('i-copy')} ${t('dz_copy')}</button><button class="btn sm ghost" id="dcz-open">${icon('i-discord')} ${t('discord_open')}</button><span class="grow"></span><button class="btn sm danger hidden" id="dcz-stop">✕ ${t('dz_stop')}</button></div>
    </div>` : ''}
    <button class="btn brass" id="sh-dopen" style="width:100%;${c.type === 'video' ? 'display:none' : ''}">${icon('i-discord')} ${t('discord_open')}</button>
    <div class="hint" style="margin-top:6px">${t('discord_open_d')}</div>
    <div class="row" style="margin-top:10px;gap:8px"><button class="btn grow" id="sh-mydc">${icon('i-discord')} ${dcList().length ? t('x_dc_send') : t('x_dc_setup')}</button><button class="btn ghost" id="sh-dcm" title="${t('x_dc_manage')}">${icon('i-gear')}</button></div>
    ${dirSectionHtml(c)}
    <h3 class="caps" style="color:var(--oxblood);margin:16px 0 8px">${t('sh_social')}</h3>
    <div class="share-grid">
      ${[['x', 'i-x', 'X'], ['facebook', 'i-fb', 'Facebook'], ['whatsapp', 'i-wa', 'WhatsApp'], ['telegram', 'i-tg', 'Telegram'], ['reddit', 'i-rd', 'Reddit'], ['tiktok', 'i-tt', 'TikTok'], ['youtube', 'i-yt', 'YouTube'], ['instagram', 'i-ig', 'Instagram']]
        .map(([k, i, n]) => `<button class="btn" data-net="${k}">${icon(i)}${n}</button>`).join('')}
    </div>
    <div class="hint" style="margin-top:8px">${t('social_note')}</div>
    <div class="row" style="margin-top:14px"><button class="btn" id="sh-copyfile">${icon('i-copy')} ${t('copy_file')}</button>
      <button class="btn" id="sh-reveal">${icon('i-folder')} ${t('reveal')}</button></div>`);

  const el = m.el;
  const paint = () => {
    const j = UPQ.list.find((x) => x.file === c.file && (x.state === 'wait' || x.state === 'up')), pr = $('#sh-prog', el), stg = $('#sh-stage', el), cb = $('#sh-cancel', el), btn = $('#sh-get', el);
    if (!pr) return;
    if (c.share && c.share.url && !$('#sh-copy', el)) { $('#sh-link-area', el).innerHTML = linkBox(c.share.url) + `<div class="hint" style="margin-top:8px">${t('link_ready')}</div>`; bindLink(); return; }
    if (!j) { pr.classList.add('hidden'); cb.classList.add('hidden'); stg.textContent = ''; if (btn) btn.disabled = false; return; }
    if (btn) btn.disabled = true; cb.classList.remove('hidden'); cb.onclick = () => upCancel(c.file);
    if (j.state === 'wait') { pr.classList.add('hidden'); const pos = UPQ.list.filter((x) => x.state === 'wait' || x.state === 'up').indexOf(j) + 1; stg.textContent = t('uq_pos').replace('{n}', pos); }
    else { pr.classList.remove('hidden'); pr.firstElementChild.style.width = (j.stage === 'finish' ? 100 : j.p * 100).toFixed(1) + '%'; stg.textContent = j.stage === 'compress' || j.stage === 'finish' ? upTxt(j) : t('uploading') + ' ' + Math.round(j.p * 100) + '%'; }
    const qb = $('#sh-q', el); if (qb) qb.classList.toggle('off', !!j);
  };
  // 1.4.1 the link's quality: free 720p · 30 fps; Pro picks the original or 4K / 1440p / 1080p / 720p at 30 or 60 fps
  let lq = { h: 'orig', fps: 60 }; try { const x = JSON.parse(localStorage.getItem('lkQ') || 'null'); if (x && x.h) lq = x; } catch {}
  let srcH = 0, srcF = 60;
  const qName = (h) => (h === 'orig' ? t('lq_orig') : h === 2160 ? '4K' : h + 'p');
  const lockI = '<svg class="lq-lk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const drawQ = () => {
    const box = $('#sh-q', el); if (!box) return;
    if (c.type !== 'video') { box.innerHTML = ''; return; }
    const pro = !!(S.pro && S.pro.active), save = () => { try { localStorage.setItem('lkQ', JSON.stringify(lq)); } catch {} drawQ(); };
    if (!pro) {
      box.innerHTML = `<div class="lq"><div class="lq-h">${t('lq_title')}</div><div class="dcz-sizes lq-s" style="--n:4"><button class="on" type="button">720p · 30</button>${[1080, 1440, 2160].map((h) => `<button type="button" data-lk>${qName(h)}${lockI}</button>`).join('')}</div><div class="hint">${t('lq_free')}</div></div>`;
      $$('[data-lk]', box).forEach((b) => (b.onclick = () => { if (typeof proOpen === 'function') proOpen('post'); }));
      return;
    }
    const top = Math.max(720, srcH || 2160), hs = ['orig', 2160, 1440, 1080, 720];
    if (lq.h !== 'orig' && srcH && lq.h > top) lq.h = [720, 1080, 1440, 2160].filter((x) => x <= top).pop();
    const fpsOk = lq.h !== 'orig' && srcF >= 50;
    box.innerHTML = `<div class="lq"><div class="lq-h">${t('lq_title')}</div>
      <div class="dcz-sizes lq-s" style="--n:5">${hs.map((h) => `<button type="button" data-lh="${h}" class="${String(lq.h) === String(h) ? 'on' : ''}" ${h !== 'orig' && srcH && h > top ? `disabled title="${esc(t('lq_over'))}"` : ''}>${qName(h)}</button>`).join('')}</div>
      <div class="dcz-sizes lq-s lq-f" style="--n:2">${[30, 60].map((f) => `<button type="button" data-lf="${f}" class="${lq.h !== 'orig' && (fpsOk ? lq.fps : 30) === f ? 'on' : ''}" ${lq.h === 'orig' || (f === 60 && !fpsOk) ? 'disabled' : ''}>${f} fps</button>`).join('')}</div>
      <div class="hint">${lq.h === 'orig' ? t('lq_orig_d') : t('lq_pro_d')}</div></div>`;
    $$('[data-lh]', box).forEach((b) => (b.onclick = () => { lq.h = b.dataset.lh === 'orig' ? 'orig' : Number(b.dataset.lh); save(); }));
    $$('[data-lf]', box).forEach((b) => (b.onclick = () => { lq.fps = Number(b.dataset.lf); save(); }));
  };
  drawQ();
  if (c.type === 'video' && !link) call('lib:qinfo', c.file).then((x) => { if (x) { srcH = Number(x.h) || 0; srcF = Number(x.fps) || 60; drawQ(); } }).catch(() => {});
  const off = () => document.removeEventListener('upq', paint); document.addEventListener('upq', paint);
  const obs = new MutationObserver(() => { if (!document.body.contains(el)) { off(); obs.disconnect(); } }); obs.observe($('#modal-root'), { childList: true });
  const ensureLink = () => { const pr = upEnqueue(c, (S.pro && S.pro.active) ? { h: lq.h, fps: lq.fps } : null); paint(); return pr; };
  const bindLink = () => {
    const cp = $('#sh-copy', el); if (cp) cp.onclick = () => { call('share:copyText', c.share.url); flash(t('copied')); };
    const op = $('#sh-open', el); if (op) op.onclick = () => call('sys:open', c.share.url);
    const dl = $('#sh-del', el); if (dl) dl.onclick = async () => { await call('share:unshare', c.file); c.share = null; m.close(); refreshClips(); };
  };
  bindLink(); paint();
  if ($('#sh-get', el)) $('#sh-get', el).onclick = () => ensureLink().catch(() => {});
  $('#sh-dopen', el).onclick = async () => { await call('share:openDiscord', c.file); flash(t('discord_paste'), 5000); };
  // Discord: pick a size, the clip is made to fit, then drag it into any chat (or copy it and paste)
  if ($('#dcz-card', el)) {
    let mb = '', ready = null, job = 0;
    const card = $('#dcz-card', el), st = $('#dcz-st', el), pr = $('#dcz-pr', el), stop = $('#dcz-stop', el);
    const busy = (on) => { card.classList.toggle('busy', on); stop.classList.toggle('hidden', !on); };
    const showP = (p) => { pr.classList.remove('hidden'); pr.firstElementChild.style.width = Math.round(p * 100) + '%'; st.textContent = t('dz_making') + ' ' + Math.round(p * 100) + '%'; };
    const pick = (k) => { mb = k; $$('[data-dz]', el).forEach((x) => x.classList.toggle('on', x.dataset.dz === k)); };
    const offP = window.smrh.on('sized:p', (d) => { if (d.file === c.file && String(d.mb) === mb && !ready && d.p >= 0) showP(d.p); });
    const obs2 = new MutationObserver(() => { if (!document.body.contains(el)) { offP(); obs2.disconnect(); } }); obs2.observe($('#modal-root'), { childList: true });
    // one job at a time (Qumrh stops the previous size by itself); the same size again joins the job already running
    const make = async () => {
      const my = ++job; ready = null; busy(true); card.classList.remove('ok'); pr.classList.add('hidden'); st.textContent = t('dz_making');
      try {
        const r = await call('share:sized', c.file, mb); if (my !== job) return;
        ready = r.file; busy(false); card.classList.add('ok'); pr.classList.add('hidden');
        st.textContent = `${fmtSize(r.size)} · ${t('dz_drag_d')}`;
        $$('[data-dz]', el).forEach((x) => { if (x.dataset.dz === mb) x.classList.add('rd'); });
      } catch (e) { if (my !== job) return; busy(false); pr.classList.add('hidden'); st.textContent = /CANCELLED/.test(e.message) ? t('dz_stopped') : t('error') + ': ' + e.message; }
    };
    $$('[data-dz]', el).forEach((b) => (b.onclick = () => { if (b.dataset.dz === mb && (ready || card.classList.contains('busy'))) return; pick(b.dataset.dz); make(); }));
    stop.onclick = async () => { job++; await call('share:sizedCancel').catch(() => {}); busy(false); pr.classList.add('hidden'); pick(''); st.textContent = t('dz_stopped'); };
    const need = () => { flash(mb ? t('dz_wait') : t('dz_pick')); };
    card.ondragstart = (e) => { e.preventDefault(); if (ready) window.smrh.drag(ready); else need(); };
    $('#dcz-copy', el).onclick = async () => { if (!ready) return need(); await call('share:copyFile', ready); flash(t('dz_copied'), 4000); };
    $('#dcz-open', el).onclick = async () => { if (!ready) return need(); await call('share:openDiscord', ready); flash(t('discord_paste'), 5000); };
    // nothing starts by itself: the menu shows the size still being made for this clip (opened again), or the sizes already ready
    const now = await call('share:sizedState', c.file).catch(() => null);
    (now && now.ready || []).forEach((k) => { const x = $(`[data-dz="${k}"]`, el); if (x) x.classList.add('rd'); });
    if (now && now.running) { pick(now.running.mb); make(); showP(now.running.p); } else st.textContent = t('dz_pick');
  }
  $('#sh-mydc', el).onclick = () => { m.close(); dcSend(c); };
  $('#sh-dcm', el).onclick = () => { m.close(); dcManage(); };
  if ($('#sh-hooksave', el)) $('#sh-hooksave', el).onclick = async () => {
    const v = $('#sh-hook', el).value.trim();
    if (!/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(v)) return flash(t('webhook_bad'), 3500);
    await saveSettings({ discordWebhook: v }); m.close(); openShare(c);
  };
  if ($('#sh-discord', el)) $('#sh-discord', el).onclick = async (e) => {
    const btn = e.currentTarget; if (btn.disabled) return; btn.disabled = true;
    const cb = $('#sh-cancel', el); cb.classList.remove('hidden'); cb.onclick = () => call('share:cancel');
    $('#sh-stage', el).textContent = t('sending');
    try { await call('share:discord', c.file, $('#sh-dmsg', el).value); flash(t('discord_sent')); }
    catch (er) { flash(er.message === 'NO_WEBHOOK' ? t('need_webhook') : /CANCELLED/.test(er.message) ? t('upload_cancelled') : t('error') + ': ' + er.message, 4000); }
    btn.disabled = false; $('#sh-cancel', el).classList.add('hidden'); $('#sh-stage', el).textContent = '';
  };
  $$('[data-net]', el).forEach((b) => (b.onclick = async () => {
    const net = b.dataset.net;
    if (['tiktok', 'youtube', 'instagram'].includes(net)) { if (c.type === 'video') { m.close(); return vertExport(c); } await call('share:copyFile', c.file); flash(t('file_copied')); return call('share:social', net, '', ''); }
    const url = await ensureLink().catch(() => null); if (url) call('share:social', net, url, c.name.replace(/\.mp4$/i, ''));
  }));
  $('#sh-copyfile', el).onclick = async () => { await call('share:copyFile', c.file); flash(t('file_copied')); };
  dirBind(el, c, () => m.close());
  $('#sh-reveal', el).onclick = () => call('lib:reveal', c.file);
}
const linkBox = (url) => `<div class="linkbox"><input type="text" readonly value="${esc(url)}"><button class="btn" id="sh-copy">${icon('i-copy')} ${t('copy')}</button>
  <button class="btn" id="sh-open">↗</button><button class="btn" id="sh-del" title="${t('delete_link')}">${icon('i-trash')}</button></div>`;

// ---------------- VOICE ----------------
async function renderVoice() {
  DISPLAYS = await call('sys:displays').catch(() => []);
  const v = S.settings.voice, st = (await call('voice:state').catch(() => null)) || { model: true };
  const secs = [30, 60, 120, 180, 300, 600];
  $('#view-voice').innerHTML = `
    ${setHead('i-voice', t('v_title'), t('v_word_sub'))}
    <div class="card">
      ${wordHtml(true)}
      <div class="setting"><div class="txt"><b>${t('v_enable')}</b><span>${t('v_word_any')}</span></div>
        <label class="switch"><input type="checkbox" id="v-en" ${v.enabled ? 'checked' : ''}><span></span></label></div>
      <div class="setting"><div class="txt"><b>${t('v_dur')}</b><span>${t('v_dur_d')}</span></div>
        <select id="v-secs">${secs.map((x) => `<option value="${x}" ${(v.seconds || 60) === x ? 'selected' : ''}>${durTxt(x)}</option>`).join('')}</select></div>
      <div class="setting"><div class="txt"><b>${t('v_ignore')}</b><span>${t('v_ignore_d')}</span></div>
        <label class="switch"><input type="checkbox" id="v-pc" ${v.ignorePc !== false ? 'checked' : ''}><span></span></label></div>
      <div class="setting"><div class="txt"><b>${t('v_undo')}</b><span>${t('v_undo_d')}</span></div><kbd>Alt+Backspace</kbd></div>
      ${st.model ? '' : `<div class="setting"><div class="txt"><b>${t('v_model')}</b><span id="v-model-msg">${t('v_model_d')}</span></div><div class="progress" style="width:160px"><div id="v-model" style="width:0%"></div></div></div>`}
    </div>
    <div class="card"><h2>${t('v_test')}</h2>
      <div class="grid2"><div class="field"><label>${t('v_level')}</label><div class="meter"><div id="v-level"></div></div></div>
      <div class="field"><label>${t('v_heard')}</label><div id="v-last">—</div></div></div></div>`;
  $('#v-en').onchange = (e) => saveSettings({ voice: { ...S.settings.voice, enabled: e.target.checked, byUser: true } });
  $('#v-secs').onchange = (e) => saveSettings({ voice: { ...S.settings.voice, seconds: Number(e.target.value) } });
  $('#v-pc').onchange = (e) => saveSettings({ voice: { ...S.settings.voice, ignorePc: e.target.checked } });
  call('voice:debug', true);
}

let DISPLAYS = [];
const monOptions = (cur) => `<option value="all" ${cur === undefined || cur === 'all' ? 'selected' : ''}>${t('all_screens')}</option>` +
  DISPLAYS.map((d) => `<option value="${d.index}" ${String(cur) === String(d.index) ? 'selected' : ''}>${t('screen_n')} ${d.index + 1}</option>`).join('');
const monVal = (v) => (v === 'all' ? 'all' : Number(v));
const durOptions = (cur) => DURATIONS.map((d) => `<option value="${d}" ${d === cur ? 'selected' : ''}>${durTxt(d)}</option>`).join('');

function phraseEditor(p) {
  const n = (p.samples || []).length;
  return `<div class="v-phrase" data-id="${p.id}" style="padding:14px 0;border-bottom:1px dashed #c6b088">
    <div class="grid2">
      <div class="field"><label>${t('v_label')}</label><input type="text" data-k="label" value="${esc(p.label)}" placeholder="${t('v_example')}"></div>
      <div class="field"><label>${t('v_action')}</label><select data-k="action">${['clip', 'shot', 'record'].map((a) => `<option value="${a}" ${(p.action || 'clip') === a ? 'selected' : ''}>${t('act_' + a)}</option>`).join('')}</select></div>
      ${(p.action || 'clip') === 'clip' ? `<div class="field"><label>${t('v_dur')}</label><select data-k="seconds">${durOptions(p.seconds || 60)}</select></div>` : ''}
      ${DISPLAYS.length > 1 ? `<div class="field"><label>${t('screen_lbl')}</label><select data-k="monitor">${monOptions(p.monitor)}</select></div>` : ''}
    </div>
    <div class="row wrap" style="margin-top:10px">
      <span class="lbl" style="color:var(--ink-soft)">${t('v_samples')}</span>
      <span class="dots">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>
      <button class="btn sm" data-rec>${icon('i-voice')} ${n ? t('v_rerecord') : t('v_record3')}</button>
      <span class="hint" data-msg style="margin:0"></span>
      <span class="grow"></span>
      <span class="badge" style="color:var(--oxblood);border-color:var(--oxblood)">${n >= 1 ? t('v_ready') : t('v_need')}</span>
      <button class="btn sm" data-del>${icon('i-trash')}</button>
    </div>
  </div>`;
}

function bindPhrase(el) {
  const id = el.dataset.id;
  const get = () => S.settings.voice.phrases.find((p) => p.id === id);
  const put = (patch, rerender) => {
    const phrases = S.settings.voice.phrases.map((p) => (p.id === id ? { ...p, ...patch } : p));
    return saveSettings({ voice: { ...S.settings.voice, phrases } }, true).then(() => rerender && renderVoice());
  };
  $$('[data-k]', el).forEach((inp) => (inp.onchange = () => put({ [inp.dataset.k]: inp.dataset.k === 'seconds' ? Number(inp.value) : inp.dataset.k === 'monitor' ? monVal(inp.value) : inp.value.trim() }, inp.dataset.k === 'action')));
  $('[data-del]', el).onclick = () => saveSettings({ voice: { ...S.settings.voice, phrases: S.settings.voice.phrases.filter((p) => p.id !== id) } }, true).then(renderVoice);
  // one press: say it 3 times; the engine checks each take (length, likeness) and asks again when needed
  $('[data-rec]', el).onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true;
    const msg = $('[data-msg]', el), dots = $$('.dots i', el);
    dots.forEach((d) => d.classList.remove('on'));
    msg.classList.add('rec-live'); msg.textContent = `${t('v_speak')} (1/3)`;
    const off = window.smrh.on('voice-enroll', (m) => {
      dots.forEach((d, i) => d.classList.toggle('on', i < (m.n || 0)));
      if (m.state === 'got' && m.n < 3) msg.textContent = `${t('v_good')} ${t('v_speak')} (${m.n + 1}/3)`;
      else if (m.state === 'got') msg.textContent = t('v_saving');
      else if (m.state === 'retry') msg.textContent = `${t('v_err_' + (m.problem || 'different'))} (${(m.n || 0) + 1}/3)`;
    });
    const r = await call('voice:enroll', id).catch((er) => ({ ok: false, reason: er.message }));
    off(); msg.classList.remove('rec-live');
    if (!r.ok) { msg.textContent = r.reason === 'timeout' ? t('v_nospeech') : t('error') + ': ' + r.reason; b.disabled = false; return; }
    const p = get();
    await put({ samples: r.files, spread: r.spread, label: p.label || $('[data-k=label]', el).value || `#${S.settings.voice.phrases.indexOf(p) + 1}` }, true);
    if (r.loose) flash(t('v_loose'), 5000);
  };
}

// ---------------- HOTKEYS ----------------
function accelFromEvent(e) {
  const mods = []; if (e.ctrlKey) mods.push('Ctrl'); if (e.altKey) mods.push('Alt'); if (e.shiftKey) mods.push('Shift'); if (e.metaKey) mods.push('Super');
  let k = e.code;
  if (/^Key[A-Z]$/.test(k)) k = k.slice(3); else if (/^Digit\d$/.test(k)) k = k.slice(5); else if (/^F\d{1,2}$/.test(k)) k = k;
  else if (/^Numpad\d$/.test(k)) k = 'num' + k.slice(6);
  else k = ({ Space: 'Space', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Delete: 'Delete', Backquote: '`', Minus: '-', Equal: '=', Pause: 'Pause', ScrollLock: 'Scrolllock', PrintScreen: 'PrintScreen', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right' })[k] || null;
  if (!k || ['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return null;
  if (!mods.length && !/^F\d/.test(k) && !['Insert', 'Pause', 'Scrolllock', 'PrintScreen', 'Home', 'End', 'PageUp', 'PageDown'].includes(k) && !/^num/.test(k)) return null;
  return [...mods, k].join('+');
}

// a shortcut box: the keys show as keycaps; click it, then press the new keys
function hkInput(val, attrs) { return `<span class="hkf"><input type="text" readonly class="hk-input" value="${esc(val || '')}" ${attrs}><span class="hk-keys" aria-hidden="true">${hkCaps(val)}</span></span>`; }
const HK_NICE = { Mouse3: 'Mouse ⊙', Mouse4: 'Mouse 4', Mouse5: 'Mouse 5', Pad: '🎮', Plus: '+', Space: 'Space', Return: 'Enter', Escape: 'Esc', PrintScreen: 'PrtSc' };
function hkCaps(v) {
  if (!v) return `<em class="hk-empty">${t('hk_set')}</em>`;
  return String(v).split('+').map((k) => `<kbd>${esc(HK_NICE[k] || k)}</kbd>`).join('<i>+</i>');
}
function hkPaint(inp) { const k = inp.parentElement && inp.parentElement.querySelector('.hk-keys'); if (k) k.innerHTML = inp.classList.contains('listening') ? `<em class="hk-wait">${esc(t('hk_press2'))}</em>` : hkCaps(inp.value); }
// controller buttons in the browser's standard order -> the names the key helper understands (XInput)
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'LS', 'RS', 'Up', 'Down', 'Left', 'Right'];
function bindHk(inp, onSet) {
  inp.onclick = () => {
    if (inp.classList.contains('listening')) return;
    inp.classList.add('listening'); const old = inp.value; inp.value = t('hk_press2'); hkPaint(inp);
    call('hk:suspend', true).catch(() => {}); // typing a key here must not fire it
    let padHeld = new Set(), padTimer = null, armed = false;
    const finish = (a) => { inp.value = a; done(); onSet(a); };
    const kd = (e) => {
      e.preventDefault();
      if (e.key === 'Escape') { inp.value = old; done(); return; }
      const a = accelFromEvent(e); if (!a) return;
      finish(a);
    };
    const md = (e) => {
      if (e.button < 1 || e.target === inp && e.button === 0) return;
      const name = { 1: 'Mouse3', 3: 'Mouse4', 4: 'Mouse5' }[e.button]; if (!name) return;
      if (name === 'Mouse3' && !(e.ctrlKey || e.altKey || e.shiftKey)) return; // a bare middle click is too easy to press by mistake
      e.preventDefault(); e.stopPropagation();
      const mods = []; if (e.ctrlKey) mods.push('Ctrl'); if (e.altKey) mods.push('Alt'); if (e.shiftKey) mods.push('Shift');
      finish([...mods, name].join('+'));
    };
    const up = (e) => { if (e.button === 3 || e.button === 4) e.preventDefault(); }; // no "back" navigation
    // controller: hold the buttons together, the combo is taken when they are let go
    const poll = () => {
      const now = new Set();
      for (const g of navigator.getGamepads ? navigator.getGamepads() : []) if (g) g.buttons.forEach((b, i) => { if ((b.pressed || b.value > 0.5) && PAD_NAMES[i]) now.add(PAD_NAMES[i]); });
      if (!armed) { if (!now.size) armed = true; return; } // buttons held when listening began don't count
      if (now.size) { for (const b of now) padHeld.add(b); return; }
      if (padHeld.size) { const order = PAD_NAMES.filter((b) => padHeld.has(b)); finish('Pad+' + order.join('+')); }
    };
    padTimer = setInterval(poll, 30);
    const done = () => {
      inp.classList.remove('listening'); clearInterval(padTimer); hkPaint(inp);
      window.removeEventListener('keydown', kd, true); window.removeEventListener('mousedown', md, true); window.removeEventListener('mouseup', up, true);
      inp.blur(); setTimeout(() => call('hk:suspend', false).catch(() => {}), 300);
    };
    window.addEventListener('keydown', kd, true); window.addEventListener('mousedown', md, true); window.addEventListener('mouseup', up, true);
    inp.onblur = () => setTimeout(() => { if (inp.classList.contains('listening') && document.activeElement !== inp) { inp.value = old; done(); } }, 150);
  };
  const f = inp.closest('.hkf'); if (f) f.onclick = (e) => { if (e.target !== inp) inp.click(); };
}

async function renderHotkeys() {
  DISPLAYS = await call('sys:displays').catch(() => []);
  const s = S.settings; const multi = DISPLAYS.length > 1;
  const other = [['rec', 'hk_record', '', s.recordHotkey], ['screen', 'hk_screen', 'hk_screen_d', s.screenHotkey], ['shot', 'hk_shot', 'hk_shot_d', s.screenshotHotkey], ['region', 'hk_region', 'hk_region_d', s.regionHotkey],
    ['menu', 'hk_menu', 'hk_menu_d', s.overlayHotkey], ['mark', 'hk_mark', 'hk_mark_d', s.markHotkey], ['replay', 'hk_replay', 'hk_replay_d', s.replayHotkey]];
  $('#view-hotkeys').innerHTML = `
    ${setHead('i-key', t('hk_title'), t('hk_sub'))}
    <div class="card hk2-card"><div class="hk2-h"><div><h2>${t('hk_save')}</h2><p>${t('hk_save_d')}</p></div><button class="btn sm" id="hk-add">${icon('i-plus')} ${t('hk_add')}</button></div>
      <div class="hk2-list">${s.hotkeys.map((h, i) => `<div class="hk2-row ${multi ? 'multi' : ''}"><button class="hk2-n num" title="${LL('اسحب للترتيب', 'Drag to reorder')}"><b>${i + 1}</b><i></i></button>
        ${hkInput(h.accel, `data-i="${i}"`)}
        <span class="hk2-lab">${t('hx_save')}</span><select class="sel" data-sec="${i}">${durOptions(h.seconds)}</select>${multi ? `<select class="sel" data-mon="${i}">${monOptions(h.monitor)}</select>` : ''}
        <button class="btn ic ghost hk2-rm" data-rm="${i}" title="${esc(t('hk_rm'))}">${icon('i-trash')}</button></div>`).join('')}</div>
      <div class="hk2-tip">${icon('i-pad')}<span>${t('hk_more')}</span></div></div>
    <div class="card hk2-card"><div class="hk2-h"><div><h2>${t('hk_other')}</h2></div></div>
      <div class="hk2-grid">${other.map(([id, k, d, v]) => `<div class="hk2-tile"><div class="hk2-tt"><b>${t(k)}</b>${d ? `<span>${t(d)}</span>` : ''}</div>${hkInput(v, `id="hk-${id}"`)}</div>`).join('')}</div></div>
    <div class="card hk2-card"><div class="hk2-h"><div><h2>${t('deck_title')}</h2><p>${t('deck_d')}</p></div></div>
      <div class="hk2-code" dir="ltr">${['--save=60', '--shot', '--region', '--record', '--menu'].map((x) => `<code>Qumrh.exe ${x}</code>`).join('')}</div></div>`;
  const hks = () => S.settings.hotkeys.map((x) => ({ ...x }));
  $$('[data-i]').forEach((inp) => bindHk(inp, (a) => { const h = hks(); h[inp.dataset.i].accel = a; saveSettings({ hotkeys: h }); }));
  $$('[data-sec]').forEach((sel) => (sel.onchange = () => { const h = hks(); h[sel.dataset.sec].seconds = Number(sel.value); saveSettings({ hotkeys: h }); }));
  $$('[data-mon]').forEach((sel) => (sel.onchange = () => { const h = hks(); h[sel.dataset.mon].monitor = monVal(sel.value); saveSettings({ hotkeys: h }); }));
  $$('[data-rm]').forEach((b) => (b.onclick = () => { const h = hks(); h.splice(Number(b.dataset.rm), 1); saveSettings({ hotkeys: h }, true).then(renderHotkeys); }));
  FX.sortable($('.hk2-list'), '.hk2-row', { handle: '.hk2-n', onEnd: (a, b) => { const h = hks(); h.splice(b, 0, h.splice(a, 1)[0]); S.settings.hotkeys = h; saveSettings({ hotkeys: h }, true); renderHotkeys().then(() => { const x = $$('.hk2-n')[b]; if (x) x.focus({ preventScroll: true }); }); } });
  $('#hk-add').onclick = () => { const h = hks(); h.push({ accel: '', seconds: 120 }); S.settings.hotkeys = h; renderHotkeys(); };
  bindHk($('#hk-rec'), (a) => saveSettings({ recordHotkey: a }));
  bindHk($('#hk-screen'), (a) => saveSettings({ screenHotkey: a }));
  bindHk($('#hk-shot'), (a) => saveSettings({ screenshotHotkey: a }));
  bindHk($('#hk-region'), (a) => saveSettings({ regionHotkey: a }));
  bindHk($('#hk-menu'), (a) => saveSettings({ overlayHotkey: a }));
  bindHk($('#hk-mark'), (a) => saveSettings({ markHotkey: a }));
  bindHk($('#hk-replay'), (a) => saveSettings({ replayHotkey: a }));
}

// ---------------- SETTINGS ----------------
const sw = (id, on) => `<label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span></span></label>`;
const opt = (v, cur, label) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${label}</option>`;
const QPRE = [
  { id: 'light', label: '720p · 30 · 6 Mbps', v: { resolution: '720', fps: 30, bitrate: 6 } },
  { id: 'bal', label: '1080p · 30 · 12 Mbps', v: { resolution: '1080', fps: 30, bitrate: 12 } },
  { id: 'high', label: 'Native · 60 · 40 Mbps', v: { resolution: 'native', fps: 60, bitrate: 40 } },
].map((q) => ({ ...q, match: (s) => s.resolution === q.v.resolution && Number(s.fps) === q.v.fps && Number(s.bitrate) === q.v.bitrate }));
/** the heading every settings page shares */
const setHead = (ic, title, desc) => `<div class="set-head"><svg class="big-ic" aria-hidden="true"><use href="#${ic}"/></svg><h1>${title}</h1><p>${desc || ''}</p></div>`;
const setting = (title, desc, ctrl) => `<div class="setting"><div class="txt"><b>${title}</b>${desc ? `<span>${desc}</span>` : ''}</div>${ctrl}</div>`;

// a new theme arrives like a rewind: Qumrh's logo turns back in the middle while the new colours spread out
// from where you clicked, cover the app, and fade to reveal it in its new look
function themeSwap(k, e) {
  const t = THEMES[k] || THEMES.rewynd;
  if (document.documentElement.classList.contains('rm')) return applyTheme(k);
  document.querySelector('.th-swap')?.remove();
  const x = e && e.clientX != null ? e.clientX : innerWidth / 2, y = e && e.clientY != null ? e.clientY : innerHeight / 2;
  const o = document.createElement('div'); o.className = 'th-swap';
  o.style.cssText = `--x:${x}px;--y:${y}px;--nb:${t.c[0]};--na:${t.c[8]};--nt:${t.c[5]}`;
  o.innerHTML = `<div class="th-logo"><svg><use href="#reel"/></svg><b>${esc(S.settings && S.settings.language === 'en' ? t.name : (t.ar || t.name))}</b></div>`;
  document.body.appendChild(o);
  requestAnimationFrame(() => o.classList.add('go'));
  setTimeout(() => { applyTheme(k); o.classList.add('out'); }, 620);
  setTimeout(() => o.remove(), 1250);
}
// 1.3.9 Qumrh Pro in Settings: locked choices say so, and the Pro panel sits on top
const proOn = () => !!(S.pro && S.pro.active);
const proTxt = (x) => (proOn() ? x : x + ' · Pro');
async function renderSettings() {
  const s = S.settings, a = s.audio;
  const fetchDM = () => Promise.all([call('sys:displays').catch(() => []), call('sys:mics').catch(() => [])]).then((r) => (S.dm = r));
  const had = !!S.dm;
  const [displays, mics] = S.dm || await fetchDM();
  if (had) fetchDM(); // refreshed quietly for next time
  $('#view-settings').innerHTML = `
    <div class="page-head"><div><h1>${t('s_title')}</h1></div></div><div class="rule"></div>
    <div class="card"><h2>${t('s_capture')}</h2>
      <div class="setting" style="display:block"><div class="txt"><b>${t('q_title')}</b><span>${t('q_d')}</span></div>
        <div class="qpre">${QPRE.map((q) => `<button class="qp ${q.match(s) ? 'on' : ''}" data-qp="${q.id}"><b>${t('q_' + q.id)}</b><span>${t('q_' + q.id + '_d')}</span><i class="num">${q.label}</i></button>`).join('')}</div></div>
      <div class="setting" style="display:block"><div class="txt"><b>${t('s_screens')}</b><span>${t('s_screens_d')}</span></div><div class="spacer"></div>
        <div class="monitors">${displays.map((d) => `<div class="mon ${s.monitors.includes(d.index) ? 'on' : ''}" data-mon="${d.index}"><div class="ph" data-prev="${d.index}"></div>
          ${d.index + 1} — ${d.width}×${d.height}${d.primary ? ' ★' : ''}</div>`).join('')}</div></div>
      ${setting(t('s_what'), t('s_what_d'), `<button class="h-src" id="s-what">${icon(SRC[s.captureMode || 'screen'])}<span><b>${esc(srcLabel())}</b></span><em>${t('hm_change')}</em></button>`)}
      ${setting(t('s_mode'), '', `<select id="s-mode">${opt('separate', s.monitorMode, t('s_mode_sep'))}${opt('combined', s.monitorMode, t('s_mode_comb'))}</select>`)}
      ${setting(t('s_buffer'), t('s_buffer_d'), `<select id="s-buf">${[30, 60, 120, 300, 600, 900, 1200].map((x) => opt(x, s.bufferSeconds, durTxt(x))).join('')}${[1800, 2700, 3600].map((x) => opt(x, s.bufferSeconds, proTxt(durTxt(x)))).join('')}</select>`)}
      ${setting(t('s_fps'), `<span id="fps-warn" class="${Number(s.fps) >= 60 ? 'warn' : ''}">${Number(s.fps) >= 60 ? t('fps_warn') : t('fps_d')}</span>`, `<select id="s-fps">${[30, 60].map((x) => opt(x, s.fps, x)).join('')}${[120, 144, 240].map((x) => opt(x, s.fps, proTxt(String(x)))).join('')}</select>`)}
      ${setting(t('s_res'), proOn() ? '' : `<span class="pro-note">${S.settings.language === 'en' ? 'Free: up to 1080p (a taller screen is recorded at 1080p). 1440p and 4K come with Pro.' : 'المجاني حتى 1080p (الشاشة الأعلى تُسجَّل بدقة 1080p). دقة 1440p و4K مع Pro.'}</span>`, `<select id="s-res">${opt('native', s.resolution, t('native'))}${opt('1440', s.resolution, proTxt('1440p'))}${['1080', '720'].map((x) => opt(x, s.resolution, x + 'p')).join('')}</select>`)}
      ${setting(t('s_vfmt'), `<span id="vfmt-note">${vfmtNote()}</span>`, `<select id="s-vfmt">${['h264', 'hevc', 'av1'].map((k) => `<option value="${k}" ${(s.videoFormat || 'h264') === k ? 'selected' : ''} ${vfmtPlays(k) ? '' : 'disabled'}>${t('vf_' + k)}</option>`).join('')}</select>`)}
      ${setting(t('s_bitrate'), '', `<select id="s-br">${[6, 10, 16, 25, 40, 60].map((x) => opt(x, s.bitrate, x + ' Mbps')).join('')}${[80, 100].map((x) => opt(x, s.bitrate, proTxt(x + ' Mbps'))).join('')}</select>`)}
      ${setting(t('s_cursor'), '', sw('s-cursor', s.showCursor))}
      ${setting(t('encoder'), LL('يختاره Qumrh وحده حسب جهازك', 'Qumrh picks it by itself for your PC'), `<b class="num" id="s-enc" dir="ltr">${esc(encName(S.status))}</b>`)}
      ${setting(LL('احفظ أزرار اللعب مع المقاطع', 'Keep the game keys with clips'), LL('لتظهر على الفيديو في الإيديتور (لوحة المفاتيح والماوس ويد التحكم). ', 'To show them on the video in the editor (keyboard, mouse and controller). ') + EdKeys.privacy(), sw('s-keys', !!s.inputKeys))}
    </div>
    <div class="card"><h2>${t('s_audio')}</h2>
      ${setting(t('s_game'), t('s_game_d'), sw('a-game', a.game))}
      ${setting(t('s_voiceapp'), t('s_voiceapp_d'), sw('a-voice', a.voiceApp))}
      ${setting(t('s_mic'), '', sw('a-mic', a.mic))}
      ${setting(t('s_micdev'), '', `<select id="a-micdev" style="max-width:320px">${opt('default', a.micId, t('default_dev'))}${mics.map((m) => opt(m.id, a.micId, esc(m.name))).join('')}</select>`)}
      ${setting(t('s_ns'), t('s_ns_d'), sw('a-ns', a.noiseSuppression))}
      ${setting(t('s_vol_game'), '', `<input type="range" id="a-vg" min="0" max="2" step="0.05" value="${a.gameVolume}">`)}
      ${setting(t('s_vol_voice'), '', `<input type="range" id="a-vv" min="0" max="2" step="0.05" value="${a.voiceVolume}">`)}
      ${setting(t('s_vol_mic'), '', `<input type="range" id="a-vm" min="0" max="3" step="0.05" value="${a.micVolume}">`)}
    </div>
    <div class="card"><h2>${t('s_storage')}</h2>
      ${setting(t('s_clipsdir'), esc(s.clipsDir), `<button class="btn sm" id="s-clipsdir">${t('change')}</button>`)}
      ${setting(t('s_limit'), t('s_limit_d'), `<input type="number" id="s-limit" min="0" value="${s.folderLimitGB}" style="width:100px">`)}
      ${setting(t('s_organize'), t('s_organize_d'), sw('s-org', s.organizeByGame))}
      ${setting(t('s_cleanup'), t('s_cleanup_d'), `<div class="row"><select id="s-clean">${[0, 7, 14, 30, 60, 90].map((d) => opt(d, s.cleanupDays || 0, d ? `${d} ${t('days')}` : t('never'))).join('')}</select><button class="btn sm" id="s-cleannow">${t('clean_now')}</button></div>`)}
    </div>
    <div class="card" hidden></div>
    <div class="card"><h2>${t('s_facecam')}</h2>
      ${setting(t('s_facecam_on'), t('s_facecam_d'), sw('fc-on', s.facecam && s.facecam.enabled))}
      <div id="fc-more" class="${s.facecam && s.facecam.enabled ? '' : 'hidden'}">
        ${setting(t('s_cam_dev'), '', `<select id="fc-dev" style="max-width:320px"><option value="">${t('loading')}</option></select>`)}
        ${setting(t('s_cam_corner'), '', `<select id="fc-corner">${['br', 'bl', 'tr', 'tl'].map((c) => opt(c, (s.facecam || {}).corner || 'br', t('c_' + c))).join('')}</select>`)}
        ${setting(t('s_cam_size'), '', `<select id="fc-size">${[16, 20, 24, 30, 36].map((x) => opt(x, (s.facecam || {}).size || 24, x + '%')).join('')}</select>`)}
      </div>
    </div>
    <div class="card ph2-card"><h2>${t('s_phone')}</h2>
      <h3 style="margin:4px 0 6px">${LL('تطبيق Qumrh للهاتف', 'The Qumrh phone app')}</h3>
      ${setting(LL('اعرض مكتبة هذا الكمبيوتر في التطبيق', 'Show this PC’s library in the app'), LL('بعد أن تربط الكمبيوتر من التطبيق، تظهر قائمة لقطاتك وصورها على هاتفك. لا يُرسل الفيديو نفسه إلا عندما تفتحه من الهاتف.', 'Once you connect the PC from the app, your clips and their pictures show on your phone. A video itself is sent only when you open it there.'), sw('ph-app', s.phoneApp !== false))}
      ${setting(LL('التحكم من التطبيق', 'Control from the app'), LL('احفظ لقطة أو ابدأ التسجيل وأوقفه من هاتفك، وغيّر أسماء مقاطعك أو انقلها إلى سلة المحذوفات.', 'From your phone: save a clip, start and stop recording, rename your clips or move them to the Recycle Bin.'), sw('ph-app-ctl', s.phoneCtl !== false))}
      <div class="ph2-st" id="ph-app-st" style="margin:2px 0 8px"></div>
      <h3 style="margin:18px 0 6px">${LL('من متصفح الهاتف، على نفس الواي فاي', 'From the phone’s browser, on the same Wi-Fi')}</h3>
      <div class="ph2-hero ${s.phone && s.phone.enabled ? 'on' : ''}">${setting(t('s_phone_on'), t('ph_sub'), sw('ph-on', s.phone && s.phone.enabled))}</div>
      <div id="ph-link"></div>
      <div class="ph2-opts ${s.phone && s.phone.enabled ? '' : 'hidden'}">
        ${setting(t('ph_ctl'), t('ph_ctl_d'), sw('ph-ctl', !s.phone || s.phone.control !== false))}
        ${setting(t('ph_lib'), t('ph_lib_d'), sw('ph-lib', !s.phone || s.phone.library !== false))}
      </div>
    </div>
    <div class="card"><h2>${t('s_general')}</h2>
      <div class="setting" style="display:block"><div class="txt"><b>${t('s_theme')}</b><span>${t('s_theme_d')}</span></div>
        <div class="themes3">${Object.entries(THEMES).map(([k, v]) => { const c = v.c; const nm = esc(S.settings.language === 'en' ? v.name : (v.ar || v.name));
          return `<button class="tc ${(s.theme || 'rewynd') === k ? 'on' : ''}" data-theme="${k}" title="${nm}" data-pc="${[c[0], c[2], c[4], c[5], c[7], c[8]].join(',')}">
            <svg class="pvs" viewBox="0 0 160 96" preserveAspectRatio="none"><rect width="160" height="96" fill="${c[0]}"/><rect width="160" height="10" fill="${c[2]}"/><circle cx="6" cy="5" r="2.5" fill="${c[8]}"/><rect y="10" width="24" height="86" fill="${c[2]}"/><rect x="7" y="17" width="10" height="5" rx="2" fill="${c[8]}"/><rect x="7" y="27" width="10" height="5" rx="2" fill="${c[4]}"/><rect x="7" y="37" width="10" height="5" rx="2" fill="${c[4]}"/><rect x="7" y="47" width="10" height="5" rx="2" fill="${c[4]}"/><rect x="32" y="17" width="54" height="5" rx="2" fill="${c[5]}"/><rect x="32" y="26" width="34" height="3" rx="1.5" fill="${c[7]}"/><rect x="122" y="15" width="30" height="10" rx="5" fill="${c[8]}"/><rect x="32" y="36" width="58" height="26" rx="4" fill="${c[8]}" opacity=".55"/><circle cx="61" cy="49" r="4" fill="${c[5]}"/><rect x="95" y="36" width="57" height="26" rx="4" fill="${c[4]}"/><rect x="32" y="66" width="58" height="24" rx="4" fill="${c[4]}"/><rect x="95" y="66" width="57" height="24" rx="4" fill="${c[4]}"/></svg><span class="nm"><i class="dt"></i>${nm}<svg class="ok"><use href="#i-check"/></svg></span></button>`; }).join('')}</div></div>
      ${setting(t('s_motion'), t('s_motion_d'), sw('g-motion', (s.motion || 'on') !== 'off'))}
      ${setting(t('s_dnotes'), t('s_dnotes_d'), sw('g-dnotes', s.desktopNotes !== false))}
      ${setting(t('x_dc_h'), t('x_dc_set_d'), `<button class="btn sm" id="g-dc">${icon('i-discord')} ${t('x_dc_manage')}</button>`)}
      ${setting(t('x_im_title'), t('x_im_set_d'), `<button class="btn sm" id="g-imp">${icon('i-dl')} ${t('x_im_btn')}</button>`)}
      ${setting(t('s_gamehint'), t('s_gamehint_d'), sw('g-hint', s.gameHint !== false))}
      ${setting(t('s_lang'), '', `<select id="g-lang">${opt('ar', s.language, 'العربية')}${opt('en', s.language, 'English')}</select>`)}
      ${setting(t('s_startup'), '', sw('g-start', s.startWithWindows))}
      ${setting(t('s_minimized'), '', sw('g-min', s.startMinimized))}
      ${setting(t('s_autobuf'), '', sw('g-auto', s.autoStartBuffer))}
      ${setting(t('s_sound'), '', sw('g-sound', s.soundCue))}
      ${setting(t('s_crash'), t('s_crash_d'), sw('g-crash', s.crashReports === 'always'))}
      ${setting(t('s_closesave'), t('s_closesave_d'), `<select id="g-closesave">${[0, 60, 120, 300, 600].map((v) => `<option value="${v}" ${Number(s.closeSave ?? 300) === v ? 'selected' : ''}>${v ? durTxt(v) : t('off')}</option>`).join('')}</select>`)}
      ${setting(t('s_kills'), t('s_kills_d'), sw('g-kills', s.autoKills !== false))}
      ${setting(t('s_dcs'), t('s_dcs_d'), sw('g-dcstatus', s.discordStatus !== false))}
      ${setting(t('s_battery'), t('s_battery_d'), sw('g-battery', !!s.pauseOnBattery))}
    </div>
    <div class="card"><h2>${t('s_account')}</h2><div id="acct"></div></div>`;
  if (typeof renderAccount === 'function') renderAccount();
  groupSettings();

  // monitors
  $$('[data-prev]').forEach(async (ph) => { const u = await call('sys:screenPreview', Number(ph.dataset.prev), 640).catch(() => '') || await call('sys:monitorPreview', Number(ph.dataset.prev)).catch(() => ''); if (u) ph.outerHTML = `<img src="${u}">`; });
  $$('[data-mon]').forEach((m) => (m.onclick = () => {
    const i = Number(m.dataset.mon); let mons = [...S.settings.monitors];
    mons = mons.includes(i) ? mons.filter((x) => x !== i) : [...mons, i].sort();
    if (!mons.length) return;
    m.classList.toggle('on'); saveSettings({ monitors: mons });
  }));
  const PRO_OVER = { bufferSeconds: 1200, bitrate: 60, fps: 60 }; // 1.3.8: above these, Qumrh Pro (1.3.11: and 120 fps and up)
  const bindSel = (id, key, num) => { const el = $('#' + id); if (el) el.onchange = (e) => {
    const v = num ? Number(e.target.value) : e.target.value;
    if (!proOn() && ((PRO_OVER[key] && v > PRO_OVER[key]) || (key === 'resolution' && v === '1440'))) { e.target.value = String(S.settings[key]); proOpen(key); return; }
    saveSettings({ [key]: v });
  }; };
  $('#s-what').onclick = openSource;
  $$('[data-qp]').forEach((b) => (b.onclick = async () => { const q = QPRE.find((x) => x.id === b.dataset.qp); await saveSettings(q.v); await renderSettings(); oneSection(); }));
  if ($('#s-win')) {
    const fill = async () => {
      const wins = await call('sys:windows').catch(() => []);
      const cur = s.captureWindow || '';
      const list = cur && !wins.some((w) => w.value === cur) ? [{ title: cur.split(':')[0].replace(/#3A/g, ':').replace(/#22/g, '#'), exe: '', value: cur }, ...wins] : wins;
      $('#s-win').innerHTML = `<option value="">${t('pick_window')}</option>` + list.map((w) => `<option value="${esc(w.value)}" ${w.value === cur ? 'selected' : ''}>${esc(w.title.slice(0, 60))}${w.exe ? ' — ' + esc(w.exe) : ''}</option>`).join('');
    };
    fill(); $('#s-winr').onclick = fill;
    $('#s-win').onchange = (e) => saveSettings({ captureWindow: e.target.value });
  }
  bindSel('s-mode', 'monitorMode'); bindSel('s-buf', 'bufferSeconds', 1); bindSel('s-fps', 'fps', 1); bindSel('s-vfmt', 'videoFormat'); $('#s-vfmt').addEventListener('change', () => setTimeout(() => { const vn = $('#vfmt-note'); if (vn) vn.textContent = vfmtNote(); }, 300)); $('#s-fps').addEventListener('change', (e) => { const hi = Number(e.target.value) >= 60, w = $('#fps-warn'); if (w) { w.className = hi ? 'warn' : ''; w.textContent = hi ? t('fps_warn') : t('fps_d'); } if (hi) flash(t('fps_warn'), 6000, { kind: 'err' }); }); bindSel('s-res', 'resolution'); bindSel('s-br', 'bitrate', 1); bindSel('s-enc', 'encoder');
  if ($('#s-redetect')) $('#s-redetect').onclick = async () => { S.status = await call('rec:redetect'); renderStatus(); renderSettings(); };
  $('#s-keys').onchange = (e) => saveSettings({ inputKeys: e.target.checked });
  $('#s-cursor').onchange = (e) => saveSettings({ showCursor: e.target.checked });
  $('#s-clipsdir').onclick = async () => { const p = await call('sys:pickFolder', s.clipsDir); if (p) { await saveSettings({ clipsDir: p }); await refreshClips(); renderSettings(); } };
  const aud = (patch) => saveSettings({ audio: { ...S.settings.audio, ...patch } });
  $('#a-game').onchange = (e) => aud({ game: e.target.checked });
  $('#a-voice').onchange = (e) => aud({ voiceApp: e.target.checked });
  $('#a-mic').onchange = (e) => aud({ mic: e.target.checked });
  $('#a-micdev').onchange = (e) => aud({ micId: e.target.value });
  $('#a-ns').onchange = (e) => aud({ noiseSuppression: e.target.checked });
  $('#a-vg').onchange = (e) => aud({ gameVolume: Number(e.target.value) });
  $('#a-vv').onchange = (e) => aud({ voiceVolume: Number(e.target.value) });
  $('#a-vm').onchange = (e) => aud({ micVolume: Number(e.target.value) });
  $('#s-limit').onchange = (e) => saveSettings({ folderLimitGB: Math.max(0, Number(e.target.value) || 0) });
  $('#s-org').onchange = (e) => saveSettings({ organizeByGame: e.target.checked });
  $('#s-clean').onchange = (e) => saveSettings({ cleanupDays: Number(e.target.value) || 0 });
  $('#s-cleannow').onclick = async () => { const n = await call('lib:cleanupNow').catch(() => 0); flash(`${t('cleaned')}: ${n || 0}`); refreshClips(); };
  // facecam
  const fc = (patch) => saveSettings({ facecam: { ...S.settings.facecam, ...patch } });
  $('#fc-on').onchange = async (e) => { $('#fc-more').classList.toggle('hidden', !e.target.checked); await fc({ enabled: e.target.checked }); if (e.target.checked) fillCams(); };
  $('#fc-corner').onchange = (e) => fc({ corner: e.target.value });
  $('#fc-size').onchange = (e) => fc({ size: Number(e.target.value) });
  $('#fc-dev').onchange = (e) => fc({ device: e.target.value });
  const fillCams = async () => {
    let cams = [];
    try { // labels only show after the camera was allowed once (Qumrh asks Windows silently, then lets go of it at once)
      const st = await navigator.mediaDevices.getUserMedia({ video: true }).catch(() => null); if (st) st.getTracks().forEach((x) => x.stop());
      cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && d.label).map((d) => d.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, ''));
    } catch {}
    const cur = (S.settings.facecam || {}).device || '';
    $('#fc-dev').innerHTML = cams.length ? cams.map((c) => opt(esc(c), cur, esc(c))).join('') : `<option value="">${t('no_cams')}</option>`;
    if (cams.length && !cams.includes(cur)) fc({ device: cams[0] });
  };
  if (s.facecam && s.facecam.enabled) fillCams();
  // phone
  const showPhone = async () => {
    const box = $('#ph-link'); if (!box) return;
    const i = await call('phone:info').catch(() => null);
    const on = !!(i && i.enabled);
    $('.ph2-hero')?.classList.toggle('on', on); $('.ph2-opts')?.classList.toggle('hidden', !on);
    if (!on) {
      box.innerHTML = `<div class="ph2-feat">${[['i-rec', 'ph_f1', 'ph_f1d'], ['i-play', 'ph_f2', 'ph_f2d'], ['i-dl', 'ph_f3', 'ph_f3d']].map(([ic, a, b]) => `<div><i>${icon(ic)}</i><b>${t(a)}</b><span>${t(b)}</span></div>`).join('')}</div>`;
      return;
    }
    if (!i.url) { box.innerHTML = `<div class="ph2-err">${icon('i-info')}<span>${t('ph_err')}</span></div>`; return; }
    const ago = i.seen ? Math.max(0, Math.round((Date.now() - i.seen) / 60000)) : -1;
    let qr = ''; try { qr = window.qrSvg(i.url); } catch {}
    box.innerHTML = `<div class="ph2-link">
      <div class="ph2-qr">${qr}<span>${t('ph_scan')}</span></div>
      <div class="ph2-side">
        <div class="ph2-st ${ago >= 0 && ago < 2 ? 'live' : ''}"><i></i>${ago < 0 ? t('ph_never') : ago < 2 ? t('ph_now') : t('ph_seen').replace('{n}', durTxt(ago * 60))}</div>
        <ol class="ph2-steps"><li><b>${t('ph_s1')}</b><span>${t('ph_s1d')}</span></li><li><b>${t('ph_s2')}</b><span>${t('ph_s2d')}</span></li><li><b>${t('ph_s3')}</b><span>${t('ph_s3d')}</span></li></ol>
        <div class="linkbox"><input type="text" readonly dir="ltr" value="${esc(i.url)}"><button class="btn" id="ph-copy">${icon('i-copy')} ${t('copy')}</button></div>
        <div class="ph2-acts"><button class="btn sm" id="ph-new">${icon('i-refresh')} ${t('ph_new')}</button><span>${t('ph_new_d')}</span></div>
      </div></div>
      <p class="ph2-tip">${icon('i-info')}<span>${t('ph_fw')}</span></p>`;
    $('#ph-copy').onclick = () => { call('share:copyText', i.url); flash(t('copied')); };
    $('#ph-new').onclick = async () => { await call('phone:newLink').catch(() => {}); S.settings = await call('settings:get'); flash(t('ph_new_ok')); showPhone(); };
  };
  const showApp = async () => {
    const el = $('#ph-app-st'); if (!el) return; const r = await call('remote:state').catch(() => null);
    el.classList.toggle('live', !!(r && r.on));
    el.innerHTML = `<i></i>${!r || !r.enabled ? LL('متوقف على هذا الكمبيوتر', 'Off on this PC') : r.on ? LL('مربوط بهاتفك', 'Connected to your phone') : LL('لم يُربط بعد: افتح «مكتبتي» في تطبيق الهاتف واضغط «ربط الكمبيوتر»', 'Not connected yet: open Library in the phone app and tap “Connect my PC”')}`;
  };
  $('#ph-app').onchange = async (e) => { await saveSettings({ phoneApp: e.target.checked }); setTimeout(showApp, 1500); };
  $('#ph-app-ctl').onchange = (e) => saveSettings({ phoneCtl: e.target.checked });
  S.showApp = showApp; showApp(); if (!S.remoteOn) { S.remoteOn = true; window.smrh.on('remote', () => S.showApp && S.showApp()); }
  $('#ph-on').onchange = async (e) => { await saveSettings({ phone: { ...S.settings.phone, enabled: e.target.checked } }); setTimeout(showPhone, 400); };
  $('#ph-ctl').onchange = (e) => saveSettings({ phone: { ...S.settings.phone, control: e.target.checked } });
  $('#ph-lib').onchange = (e) => saveSettings({ phone: { ...S.settings.phone, library: e.target.checked } });
  showPhone();
  if ($('#s-hook')) $('#s-hook').onchange = (e) => saveSettings({ discordWebhook: e.target.value.trim() });
  $('#g-lang').onchange = async (e) => { await saveSettings({ language: e.target.value }, true); applyLang(); renderStatus(); go(S.view); };
  $$('.themes3 .tc[data-pc]').forEach((b) => { const v = b.dataset.pc.split(','); ['--pbg', '--psf', '--ps3', '--ptx', '--pmu', '--a'].forEach((n, i) => b.style.setProperty(n, v[i])); const st = b.closest('.setting'); if (st) st.classList.add('setting-col'); });
  $$('[data-theme]').forEach((b) => (b.onclick = (e) => { const k = b.dataset.theme; if (document.documentElement.dataset.theme === k) return; themeSwap(k, e); $$('[data-theme]').forEach((x) => x.classList.toggle('on', x === b)); saveSettings({ theme: k }, true); }));
  $('#g-hint').onchange = (e) => saveSettings({ gameHint: e.target.checked });
  $('#g-start').onchange = (e) => saveSettings({ startWithWindows: e.target.checked });
  $('#g-min').onchange = (e) => saveSettings({ startMinimized: e.target.checked });
  $('#g-auto').onchange = (e) => saveSettings({ autoStartBuffer: e.target.checked });
  $('#g-dnotes').onchange = (e) => saveSettings({ desktopNotes: e.target.checked });
  $('#g-dc').onclick = () => dcManage();
  $('#g-imp').onclick = () => importFlow(false);
  $('#g-motion').onchange = (e) => { const m = e.target.checked ? 'on' : 'off'; applyMotion(m); saveSettings({ motion: m }); };
  $('#g-sound').onchange = (e) => saveSettings({ soundCue: e.target.checked });
  $('#g-crash').onchange = (e) => saveSettings({ crashReports: e.target.checked ? 'always' : 'ask' });
  $('#g-battery').onchange = (e) => saveSettings({ pauseOnBattery: e.target.checked });
  $('#g-kills').onchange = (e) => saveSettings({ autoKills: e.target.checked });
  $('#g-dcstatus').onchange = (e) => saveSettings({ discordStatus: e.target.checked });
  $('#g-closesave').onchange = (e) => saveSettings({ closeSave: Number(e.target.value) });
}

// ---------------- ABOUT / UPDATES ----------------
async function renderAbout() {
  const ver = await call('sys:version'), store = await call('sys:store').catch(() => false);
  const LK = (ic, id, h, d) => `<button class="ab-l" id="${id}"><i>${icon(ic)}</i><span><b>${h}</b><em>${d}</em></span>${icon('i-arrow')}</button>`;
  $('#view-about').innerHTML = `
    ${setHead('i-info', t('ab_title'), t('ab_sub'))}
    <div class="ab-top"><svg class="ab-logo" aria-hidden="true"><use href="#reel"/></svg>
      <div class="ab-n"><h2>Qumrh</h2><p>${t('tagline')}</p></div>
      <div class="ab-v"><span>${t('version')} <b class="num">${ver}</b></span><button class="btn" id="ab-check">${icon('i-refresh')} ${t('check_upd')}</button><small id="ab-msg" role="status">${store ? t('upd_store') : ''}</small></div></div>
    <div class="ab-links">
      ${LK('i-play', 'ab-tour', LL('جولة في البرنامج', 'Tour of the app'), LL('أهم الأماكن في دقيقة', 'The main places, in a minute'))}
      ${LK('r-help', 'ab-help', LL('المساعدة والدعم', 'Help & support'), LL('إجابات سريعة وتذاكر الدعم', 'Quick answers and support tickets'))}
      ${S.cloud ? LK('i-link', 'ab-site', t('website'), 'qumrh.com') + LK('r-admin', 'ab-priv', LL('الخصوصية', 'Privacy'), LL('ما نحفظه وما لا نحفظه', 'What we keep and what we don’t')) + LK('i-list', 'ab-terms', LL('شروط الاستخدام', 'Terms of use'), LL('قواعد استخدام Qumrh', 'The rules for using Qumrh')) : ''}
    </div>`;
  $('#ab-tour').onclick = () => showTour(true); $('#ab-help').onclick = () => go('help');
  for (const [id, p] of [['ab-priv', '/privacy'], ['ab-terms', '/terms']]) if ($('#' + id)) $('#' + id).onclick = () => call('sys:open', String(S.cloud).replace(/\/+$/, '') + p);
  if ($('#ab-check')) $('#ab-check').onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true; $('#ab-msg').textContent = t('upd_checking');
    try { const u = await call('upd:check'); if (u) { $('#ab-msg').textContent = ''; showUpdate(u); } else $('#ab-msg').textContent = t('no_upd'); }
    catch { $('#ab-msg').textContent = t('upd_offline'); }
    b.disabled = false;
  };
  if ($('#ab-site')) $('#ab-site').onclick = () => call('sys:open', S.cloud);
}

function showUpdate(u) {
  const ab = $('#rail [data-view="about"]'); if (ab) ab.classList.add('has-dot');
  if (!u || document.querySelector('.upd-modal')) return;
  // 1.3.9 the version from the website: updates now come from the Microsoft Store
  if (u.store && u.version && typeof moveOpen === 'function') { moveOpen('update'); return; }
  const notes = (u.notes && (u.notes[S.settings.language] || u.notes.en || u.notes.ar)) || '';
  const m = modal(`<div class="upd-modal"><h2>${t('upd_title')}</h2>${u.version ? `<div class="hint">${t('version')} <b class="mono">${esc(u.version)}</b></div>` : `<div class="hint">${t('upd_store')}</div>`}
    ${u.mandatory ? `<div class="badge" style="color:var(--oxblood);border-color:var(--oxblood)">${t('upd_mand')}</div><div class="spacer"></div>` : ''}
    ${notes ? `<div class="notes">${esc(notes)}</div>` : ''}<div class="spacer"></div>
    <div class="progress hidden" id="up-prog"><div></div></div><div class="hint" id="up-msg"></div>
    <div class="row end">${u.mandatory ? '' : `<button class="btn sm ghost" id="up-skip">${t('upd_skip')}</button><button class="btn sm" id="up-later">${t('upd_later')}</button>`}<button class="btn sm brass" id="up-now">${t('upd_now')}</button></div></div>`, { locked: !!u.mandatory, small: true });
  const el = m.el;
  const off = window.smrh.on('progress', ({ kind, p }) => { if (kind !== 'update') return; $('#up-prog', el).classList.remove('hidden'); $('#up-prog div', el).style.width = (p * 100).toFixed(0) + '%'; $('#up-msg', el).textContent = t('upd_dl') + ' ' + Math.round(p * 100) + '%'; });
  $('#up-now', el).onclick = async (e) => { e.target.disabled = true; try { const r = await call('upd:install'); if (u.store) { off(); m.close(); if (r && r.status && !/Completed|None/.test(r.status)) flash(t('error') + ': ' + r.status, 4000); } } catch (er) { flash(t('error') + ': ' + er.message, 5000); e.target.disabled = false; } };
  if (!u.mandatory) { $('#up-later', el).onclick = () => { off(); m.close(); }; $('#up-skip', el).onclick = () => { call('upd:skip', u.version); off(); m.close(); }; }
}

// the first setup and the tour of the app: tour.js (1.4.6)

// ---------------- navigation ----------------
function moveInk() {}
function stagger(root) {
  let i = 0;
  $$('.page-head, .card, .clip, .setting, .phrase, .save-btn, .chip, .mon', root).forEach((el) => { if (i < 40) el.style.setProperty('--i', i++); });
  root.classList.remove('enter'); void root.offsetWidth; root.classList.add('enter');
  clearTimeout(root._st); root._st = setTimeout(() => root.classList.remove('enter'), 2600);
}
const SUB = () => [
  ['grp', t('grp_rec')], ['hotkeys', t('nav_hotkeys'), 'i-key'], ['voice', t('nav_voice'), 'i-voice'],
  ['set:0', t('s_capture'), 'i-cam'], ['set:1', t('s_audio'), 'i-voice'], ['set:2', t('s_storage'), 'i-folder'],
  ['grp', t('grp_app')], ['set:7', t('s_account'), 'i-user'], ['set:6', t('s_general'), 'i-gear'], ['about', t('nav_about'), 'i-info'],
  ['fold', LL('متقدم', 'Advanced')], ['set:8', t('s_pergame'), 'i-pad'], ['set:4', t('s_facecam'), 'i-cam'], ['set:5', t('s_phone'), 'i-phone']];
const SET_ICON = ['i-cam', 'i-voice', 'i-folder', 'i-full', 'i-cam', 'i-phone', 'i-gear', 'i-user', 'i-pad'];
function renderSub(view) {
  const on = ['settings', 'hotkeys', 'voice', 'about'].includes(view);
  document.body.classList.toggle('has-sub', on);
  if (!on) return;
  const cur = view === 'settings' ? 'set:' + (S.sec || 0) : view;
  $('#sub').innerHTML = `<div class="sub-q">${icon('i-search')}<input type="text" id="set-q" placeholder="${t('set_search')}" value="${esc(S.setQ || '')}"></div>` + (() => {
    const item = ([k, l, ic]) => `<div class="it ${k === cur ? 'on' : ''}" role="button" tabindex="0" ${k === cur ? 'aria-current="page"' : ''} data-sub="${k}"><svg aria-hidden="true"><use href="#${ic}"/></svg><span>${l}</span></div>`;
    // 1.4.8: what is set once (or never) waits under "Advanced"; it stays open while one of its pages is
    const all = SUB(), f = all.findIndex(([k]) => k === 'fold'), more = all.slice(f + 1);
    return all.slice(0, f).map((x) => (x[0] === 'grp' ? `<div class="grp">${x[1]}</div>` : item(x))).join('')
      + `<details class="sub-more" ${S.subMore || more.some(([k]) => k === cur) ? 'open' : ''}><summary>${all[f][1]}<i></i></summary>${more.map(item).join('')}</details>`;
  })()
    + `<div class="ver">Qumrh ${esc(S.version || '')}</div>`;
  $('#sub .sub-more').ontoggle = (e) => { S.subMore = e.target.open; };
  const q = $('#set-q');
  q.oninput = async () => { S.setQ = q.value; if (S.view !== 'settings') { go('settings'); setTimeout(() => { const n = $('#set-q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); setSearch(); }, 120); } else setSearch(); };
  $$('#sub [data-sub]').forEach((i) => (i.onclick = () => { S.setQ = ''; if ($('#set-q')) $('#set-q').value = ''; const k = i.dataset.sub; if (k.startsWith('set:')) { S.sec = Number(k.slice(4)); if (S.view === 'settings' && $('#view-settings .card')) { oneSection(); renderSub('settings'); $('#main').scrollTop = 0; pop($('#view-settings')); } else go('settings'); } else go(k); }));
}
function pop(root) {
  root = root || $('.view.active'); if (!root) return;
  let r = 0; $$('.setting', root).forEach((el) => { if (el.offsetParent) el.style.setProperty('--r', Math.min(r++, 10)); });
  root.classList.remove('pop'); void root.offsetWidth; root.classList.add('pop');
  clearTimeout(root._pt); root._pt = setTimeout(() => root.classList.remove('pop'), 700);
}
/** settings search: every matching row from every section, the rest hidden */
// settings are shown in small labelled groups (what belongs together sits together); rarely touched ones fold away
const SET_GROUPS = [
  [['sg_quality', ['.qpre']], ['sg_what', ['.monitors', '#s-what', '#s-mode', '#s-buf']], ['sg_adv', ['#s-fps', '#s-res', '#s-vfmt', '#s-br', '#s-cursor', '#s-enc'], true]],
  [['sg_sources', ['#a-game', '#a-voice', '#a-mic', '#a-micdev', '#a-ns']], ['sg_levels', ['#a-vg', '#a-vv', '#a-vm']]],
  [['sg_where', ['#s-clipsdir', '#s-org']], ['sg_clean', ['#s-limit', '#s-clean']]],
  null, null, [['ph_can', ['#ph-ctl', '#ph-lib']]],
  [['sg_look', ['.themes3', '#g-motion', '#g-lang']], ['sg_start', ['#g-start', '#g-min', '#g-auto', '#g-battery']], ['sg_notes', ['#g-dnotes', '#g-hint', '#g-sound', '#g-crash']], ['sg_clips', ['#g-closesave', '#g-kills', '#g-dcstatus', '#g-dc', '#g-imp']]],
];
function groupSettings() {
  const v = $('#view-settings'); if (!v) return;
  const cards = $$(':scope > .card', v);
  SET_GROUPS.forEach((groups, i) => {
    const card = cards[i]; if (!card || !groups) return;
    const rowOf = (sel) => { const el = $(sel, card); return el && el.closest('.setting'); };
    const used = new Set();
    for (const [k, sels, fold] of groups) {
      const rows = sels.map(rowOf).filter((r) => r && !used.has(r)); if (!rows.length) continue;
      rows.forEach((r) => used.add(r));
      const g = document.createElement(fold ? 'details' : 'div'); g.className = 'sg' + (fold ? ' fold' : '');
      g.innerHTML = fold ? `<summary class="sg-h"><span>${t(k)}</span><i></i></summary>` : `<div class="sg-h"><span>${t(k)}</span></div>`;
      rows[0].before(g); const box = document.createElement('div'); box.className = 'sg-b'; g.appendChild(box); rows.forEach((r) => box.appendChild(r));
    }
  });
  // sliders show their level
  $$('input[type=range]', v).forEach((r) => {
    if (r.nextElementSibling && r.nextElementSibling.classList.contains('rv')) return;
    const o = document.createElement('output'); o.className = 'rv num'; const up = () => { o.textContent = Math.round(Number(r.value) * 100) + '%'; r.style.backgroundSize = (100 * (r.value - r.min) / (r.max - r.min)) + '% 100%'; };
    r.after(o); up(); r.addEventListener('input', up);
    const wrap = document.createElement('span'); wrap.className = 'rng'; r.before(wrap); wrap.append(r, o);
  });
}
function setSearch() {
  const v = $('#view-settings'), q = (S.setQ || '').trim().toLowerCase(); if (!v) return;
  const cards = $$(':scope > .card', v);
  if (!q) { $$('.setting', v).forEach((r) => (r.style.display = '')); v.classList.remove('searching'); return oneSection(); }
  v.classList.remove('one'); v.classList.add('searching'); $('.set-head', v)?.remove();
  let n = 0;
  cards.forEach((c) => { let any = false; $$('.setting', c).forEach((r) => { const hit = r.textContent.toLowerCase().includes(q) || ($('h2', c)?.textContent || '').toLowerCase().includes(q); r.style.display = hit ? '' : 'none'; if (hit) { any = true; n++; } }); c.style.display = any ? '' : 'none';
    $$('.sg', c).forEach((g) => { const vis = $$('.setting', g).some((r) => r.style.display !== 'none'); g.style.display = vis ? '' : 'none'; if (vis && g.tagName === 'DETAILS') g.open = true; }); });
  let e = $('.set-none', v); if (!n) { if (!e) { e = document.createElement('div'); e.className = 'set-none'; v.appendChild(e); } e.textContent = t('set_none'); } else if (e) e.remove();
}
function oneSection() {
  if ((S.setQ || '').trim()) return setSearch();
  const vv = $('#view-settings'); if (vv) { vv.classList.remove('searching'); $$(':scope > .card', vv).forEach((c) => (c.style.display = '')); $$('.setting, .sg', vv).forEach((r) => (r.style.display = '')); $('.set-none', vv)?.remove(); }
  const v = $('#view-settings'); const cards = $$(':scope > .card', v); if (!cards.length) return;
  v.classList.add('one'); if (S.sec === 3) S.sec = 0; const i = Math.min(S.sec || 0, cards.length - 1);
  cards.forEach((c, k) => c.classList.toggle('sel', k === i));
  const h2 = $('h2', cards[i]); $('.set-head', v)?.remove();
  const head = document.createElement('div'); head.className = 'set-head';
  head.innerHTML = `<svg class="big-ic"><use href="#${SET_ICON[i] || 'i-gear'}"/></svg><h1>${h2 ? h2.textContent : ''}</h1><p>${t('sd_' + i)}</p>`;
  v.prepend(head);
}
// pages that are drawn again every time they are opened: their old content is let go when you leave them (less memory)
const GO_FREE = ['library', 'admin', 'help'];
function goFree(prev, next) {
  if (!prev || prev === next || !GO_FREE.includes(prev)) return;
  const el = $('#view-' + prev); if (!el) return;
  setTimeout(() => { if (S.view === prev) return; el.querySelectorAll('video').forEach((v) => { try { v.pause(); v.removeAttribute('src'); v.srcObject = null; v.load(); } catch {} }); el.replaceChildren(); }, 450);
}
// while the window is minimized or covered: every video stops (and the ones outside the editor let go of their picture)
let goSleepT = 0;
document.addEventListener('visibilitychange', () => {
  clearTimeout(goSleepT);
  if (document.hidden) goSleepT = setTimeout(() => { document.querySelectorAll('video').forEach((v) => { try { if (v.srcObject) return; v.pause(); if (!v.closest('#view-editor, .cv, .modal') && v.getAttribute('src')) { v.dataset.sleepSrc = v.getAttribute('src'); v.removeAttribute('src'); v.load(); } } catch {} }); }, 20000);
  else document.querySelectorAll('video[data-sleep-src]').forEach((v) => { try { v.src = v.dataset.sleepSrc; delete v.dataset.sleepSrc; } catch {} });
});
function go(view) {
  goFree(S.view, view);
  if (view !== S.view) S.prevView = S.view;
  try { if (S.view === 'voice' && view !== 'voice') call('voice:debug', false).catch(() => {}); } catch {}
  try { if (S.view === 'editor' && view !== 'editor') Editor.pause(); } catch {}
  if (view !== 'home') liveStop();
  if (view === 'help' && !S._keepHelp) S.helpPage = null; // the Help button always opens Help itself
  S.view = view;
  setTimeout(renderChips, 0);
  const grp = ['settings', 'hotkeys', 'voice', 'about'].includes(view) ? 'settings' : view;
  $$('.nav-item').forEach((n) => { const on = n.dataset.view === grp; n.classList.toggle('active', on); if (on) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current'); });
  renderSub(view);
  moveInk();
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + view));
  const root = $('#view-' + view);
  let r; try { r = ({ home: () => renderHome(true), library: renderLibrary, editor: () => Editor.render(), admin: () => renderAdmin(), help: () => renderHelp(), messages: () => renderMessages(), voice: renderVoice, hotkeys: renderHotkeys, settings: renderSettings, about: renderAbout })[view](); } catch (e) { console.error(e); }
  Promise.resolve(r).then(() => { if (view === 'settings') oneSection(); if (!['settings', 'hotkeys', 'voice', 'about'].includes(view)) stagger(root); else pop(root); }, (e) => console.error(e));
  $('#main').scrollTop = 0;
  Promise.resolve(r).then(() => FX.title($('.page-head h1, .set-head h1', root))).catch(() => {});
}
addEventListener('resize', moveInk);

// pointer spotlight on cards/buttons + ripple on press
document.addEventListener('pointermove', (e) => {
  const el = e.target.closest && e.target.closest('.card, .btn');
  if (!el) return;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px');
}, { passive: true });
document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest && e.target.closest('.btn');
  if (!b) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height), sp = document.createElement('span');
  sp.className = 'ripple'; sp.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.appendChild(sp); setTimeout(() => sp.remove(), 650);
});

// anything drawn as a button but not a real <button> (side menu, chips) works from the keyboard too
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.nav-item, #sub .it, .chip[data-f], .hr4-prev')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go);
  const eo = e.target.closest('[data-edopen]'); if (eo) { const c = S.clips.find((x) => x.file === eo.dataset.edopen); if (c) Editor.open(c); }
  const n = e.target.closest('.nav-item'); if (n) { if (n.dataset.view === 'home' && typeof CM !== 'undefined') CM.view = 'feed'; go(n.dataset.view); }
  const w = e.target.closest('[data-win]'); if (w) window.smrh.win(w.dataset.win);
});

// page errors go to the engine log, so a broken screen can be explained later
addEventListener('error', (e) => { try { call('sys:log', 'error: ' + (e.error && e.error.stack || e.message)).catch(() => {}); } catch {} });
addEventListener('unhandledrejection', (e) => { try { call('sys:log', 'rejection: ' + (e.reason && e.reason.stack || e.reason)).catch(() => {}); } catch {} });
(async function init() {
  // listen first: a status sent while the page was still loading (engine just started) is never missed
  window.smrh.on('saving', (p) => BUSY.progress(p));
  window.smrh.on('status', (st) => { S.status = st; BUSY.draw(); if (S.settings) renderStatus(); const vn = document.getElementById('vfmt-note'); if (vn && S.settings) vn.textContent = vfmtNote(); });
  S.settings = await call('settings:get');
  if (S.settings.encoder && S.settings.encoder !== 'auto') { const r0 = await call('settings:set', { encoder: 'auto' }).catch(() => null); if (r0 && r0.settings) S.settings = r0.settings; }
  applyTheme(S.settings.theme); applyMotion(S.settings.motion || 'on');
  S.status = await call('rec:status');
  S.cloud = await call('sys:cloud');
  S.version = await call('sys:version');
  applyLang();
  try { renderStatus(); } catch (e) { call('sys:log', 'renderStatus: ' + e.stack).catch(() => {}); }
  try { await refreshClips(); } catch (e) { call('sys:log', 'refreshClips: ' + (e.stack || e)).catch(() => {}); }
  go('home');
  requestAnimationFrame(moveInk); setTimeout(moveInk, 400);
  // the first setup comes right after signing in (the sign-in screen shows first when there is no account yet)
  if (S.settings.firstRun) { if (S.settings.signedIn) whenLoaded(() => showWelcome()); } else if (!S.settings.tourDone) setTimeout(() => whenLoaded(() => showTour()), 2900); // after the opening animation
  S.status = await call('rec:status'); renderStatus(); // latest, after everything loaded
  window.smrh.on('clip', async () => { await refreshClips(); const c = $('.view.active .clip'); if (c) { c.classList.add('new'); setTimeout(() => c.classList.remove('new'), 1200); } });
  window.smrh.on('whats-new', (w) => {
    if (!w || !w.notes) return;
    const m = modal(`<div class="upd-modal"><h2>${t('wn_title')}</h2><div class="hint">${t('version')} <b class="mono">${esc(w.version)}</b></div><div class="spacer"></div>
      <div class="notes">${esc(w.notes)}</div><div class="spacer"></div><div class="row"><button class="btn brass" id="wn-ok">${t('wn_ok')}</button></div></div>`);
    $('#wn-ok', m.el).onclick = () => m.close();
  });
  window.smrh.on('thumbs', () => refreshClips());
  window.smrh.on('voice-level', (l) => { const m = $('#v-level'); if (m) m.style.width = l + '%'; });
  window.smrh.on('voice-heard', (s) => { const m = $('#v-last'); if (m) { m.textContent = (s.hit ? '✓ ' : '') + s.text + (s.fromPc ? ' — ' + t('v_frompc') : ''); m.style.color = s.hit && !s.fromPc ? 'var(--ok)' : ''; } });
  window.smrh.on('voice-model', (s) => { const b = $('#v-model'); if (b && s.p != null) b.style.width = Math.round(s.p * 100) + '%'; if (s.done && S.view === 'voice') renderVoice(); });
  window.smrh.on('clips-changed', () => refreshClips());
  window.smrh.on('settings-changed', async () => { S.settings = await call('settings:get'); renderStatus(); if (S.view === 'home' || (S.view === 'settings' && !document.activeElement?.matches('input,select'))) go(S.view); });
  // the recap after a game: its clips in the library
  window.smrh.on('open-library', async (d) => { if (d && d.view === 'settings') { S.sec = 0; go('settings'); return; } await refreshClips().catch(() => {}); if (d && d.edit) { const c = (S.clips || []).find((x) => x.file === d.edit); if (c) return Editor.open(c); } S.filter = (d && d.game && (S.clips || []).some((c) => c.game === d.game)) ? d.game : 'all'; go('library'); });
  window.smrh.on('disk-low', (d) => { S.disk = d; flash(t('disk_low'), 5000); diskDraw(); });
  window.smrh.on('update', (u) => { if (u && (u.mandatory || u.version !== S.settings.skipVersion)) showUpdate(u); });
  window.smrh.on('log', (m) => console.log('[engine]', m));
  const u = await call('upd:get'); if (u && (u.mandatory || u.version !== S.settings.skipVersion)) showUpdate(u);
})();
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-say]')) { e.stopPropagation(); sayWord(); } }, true);
