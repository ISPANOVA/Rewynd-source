// Quick menu shown over any game or the desktop (opened with its own shortcut), laid out like a console overlay:
// one row of big widgets, each doing one thing or opening a short menu. Esc, the shortcut again or a click outside closes it.
const call = (ch, ...a) => window.smrh.call(ch, ...a);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let S = null, ST = null, timer = null, openPop = '';
const T = {
  ar: { on: 'يسجّل في الخلفية', off: 'متوقف', rec: 'تسجيل طويل جاري', replay: 'الإعادة الفورية', save: 'احفظ آخر', r_on: 'مُفعّلة', r_off: 'متوقفة', turn_on: 'شغّل الإعادة الفورية', turn_off: 'أوقف الإعادة الفورية',
    record: 'التسجيل', start: 'ابدأ', shot: 'لقطة شاشة', full: 'الشاشة كاملة', region: 'تحديد جزء من الشاشة', capture: 'ما يُسجَّل',
    what_screen: 'الشاشة كاملة', what_game: 'اللعبة فقط', what_window: 'نافذة واحدة', what_device: 'كارت التصوير', mic: 'الميكروفون', mic_on: 'يعمل', mic_off: 'مكتوم',
    gallery: 'المكتبة', settings: 'الإعدادات', close: 'إغلاق', to_close: 'للإغلاق', or: 'أو', save_now: 'احفظ الآن' },
  en: { on: 'Instant replay on', off: 'Paused', rec: 'Recording', replay: 'Instant replay', save: 'Save last', r_on: 'On', r_off: 'Off', turn_on: 'Turn on instant replay', turn_off: 'Turn off instant replay',
    record: 'Record', start: 'Start', shot: 'Screenshot', full: 'Whole screen', region: 'Pick an area', capture: 'Capturing',
    what_screen: 'Whole screen', what_game: 'Game only', what_window: 'One window', what_device: 'Capture card', mic: 'Microphone', mic_on: 'On', mic_off: 'Muted',
    gallery: 'Library', settings: 'Settings', close: 'Close', to_close: 'to close', or: 'or', save_now: 'Save now' },
};
const t = (k) => (T[S && S.language === 'en' ? 'en' : 'ar'][k] || k);
const arDur = (s) => { if (s % 60 === 0) { const m = s / 60; return m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : m <= 10 ? m + ' دقائق' : m + ' دقيقة'; } if (s < 60) return s === 1 ? 'ثانية' : s === 2 ? 'ثانيتين' : s <= 10 ? s + ' ثوانٍ' : s + ' ثانية'; return (s / 60).toFixed(1).replace('.0', '') + ' دقيقة'; };
const enDur = (s) => s % 60 === 0 ? (s / 60) + ' min' : s < 60 ? s + ' s' : (s / 60).toFixed(1) + ' min';
const dur = (s) => (S && S.language === 'en' ? enDur : arDur)(Number(s) || 0);
const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const P = (d, fill) => `<svg viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="${fill ? 'none' : 'currentColor'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  logo: '<svg viewBox="0 0 256 256"><path d="M232 128 V232 H128 A104 104 0 1 1 232 128 Z M76 128 L126 95 L126 161 Z M126 128 L176 95 L176 161 Z" fill="currentColor" fill-rule="evenodd"/></svg>',
  replay: P('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/><path d="M12 8v4l3 2"/>'),
  save: P('<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>'),
  power: P('<path d="M12 3v8"/><path d="M6.3 7a8 8 0 1 0 11.4 0"/>'),
  rec: P('<circle cx="12" cy="12" r="7"/>', true), stop: P('<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>', true),
  shot: P('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  region: P('<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>'),
  screen: P('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
  game: P('<path d="M6 8h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5.4 1.8L15 13H9l-1.6 1.8A3 3 0 0 1 2 13v-1a4 4 0 0 1 4-4z"/><path d="M7 11v2M6 12h2"/>'),
  window: P('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/>'),
  device: P('<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 12h.01M17 12h.01"/>'),
  mic: P('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  micoff: P('<path d="M9 9V6a3 3 0 0 1 5.6-1.5M15 11v0a3 3 0 0 1-4.5 2.6M5 11a7 7 0 0 0 11.3 5.5M19 11a7 7 0 0 1-.6 2.9M12 18v3M3 3l18 18"/>'),
  lib: P('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m10 9 5 3-5 3z"/>'),
  gear: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0-1.1-2.7H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 2.7-1.1V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>'),
  x: P('<path d="M6 6l12 12M18 6 6 18"/>'),
};
let closing = null;
const close = () => { if (closing) return; document.body.classList.remove('open'); clearInterval(timer); openPop = ''; closing = setTimeout(() => { closing = null; call('overlay:close').catch(() => {}); }, 200); };
const act = (fn) => async () => { close(); await new Promise((r) => setTimeout(r, 260)); fn(); }; // the menu is gone before the picture is taken

function tick() {
  const el = document.getElementById('w-rec-t');
  if (el && ST && ST.recording) el.textContent = clock(Date.now() - ST.recording.since);
}
async function render() {
  [S, ST] = await Promise.all([call('settings:get'), call('rec:status').catch(() => ({}))]);
  applyTheme(S.theme);
  document.documentElement.dir = S.language === 'en' ? 'ltr' : 'rtl';
  const hk = S.hotkeys.filter((h) => h.seconds);
  const recOn = !!ST.recording, run = !!ST.running, micOn = !!(S.audio && S.audio.mic);
  const mode = S.captureMode || 'game';
  const modes = ['screen', 'game', 'window', ...(S.captureDevice ? ['device'] : [])];
  const w = (id, cls, ic, label, sub, pop) => `<div class="wg${openPop === id ? ' open' : ''}" data-wg="${id}"><button class="w ${cls}${openPop === id ? ' sel' : ''}" id="w-${id}"><div class="ic">${ic}</div><b>${label}</b><span${id === 'rec' ? ' id="w-rec-t"' : ''}>${sub}</span></button>${pop ? `<div class="pop">${pop}</div>` : ''}</div>`;
  document.getElementById('panel').innerHTML = `
    <div class="bar"><div class="brand">${I.logo}Qumrh</div>
      <div class="st ${recOn ? 'rec' : run ? 'on' : ''}"><span class="dot"></span>${recOn ? t('rec') : run ? t('on') : t('off')}</div>
      <span class="grow"></span>
      <button class="ib" id="o-lib">${I.lib}<span>${t('gallery')}</span></button>
      <button class="ib" id="o-set">${I.gear}<span>${t('settings')}</span></button>
      <button class="ib x" id="o-close" title="${t('close')}">${I.x}</button></div>
    <div class="row">
      ${w('replay', run ? 'on' : 'off', I.replay, t('replay'), run ? `${t('r_on')} · ${dur(S.bufferSeconds || 600)}` : t('r_off'),
        (run ? hk.map((h, i) => `<button class="${i === 0 ? 'pri' : ''}" data-save="${h.seconds}">${I.save}<span>${t('save')} ${dur(h.seconds)}</span><em>${esc(h.accel || '')}</em></button>`).join('') + '<hr>' : '') +
        `<button id="o-buf">${I.power}<span>${run ? t('turn_off') : t('turn_on')}</span></button>`)}
      ${w('rec', recOn ? 'live' : '', recOn ? I.stop : I.rec, t('record'), recOn ? clock(Date.now() - ST.recording.since) : esc(S.recordHotkey || t('start')))}
      ${w('shot', '', I.shot, t('shot'), esc(S.screenshotHotkey || ''),
        `<button class="pri" id="o-shot">${I.shot}<span>${t('full')}</span><em>${esc(S.screenshotHotkey || '')}</em></button><button id="o-region">${I.region}<span>${t('region')}</span><em>${esc(S.regionHotkey || '')}</em></button>`)}
      ${w('what', '', I[mode] || I.screen, t('capture'), t('what_' + mode),
        `<h6>${t('capture')}</h6>` + modes.map((k) => `<button class="${k === mode ? 'cur' : ''}" data-what="${k}">${I[k]}<span>${t('what_' + k)}</span></button>`).join(''))}
      ${w('mic', micOn ? 'on' : 'off', micOn ? I.mic : I.micoff, t('mic'), micOn ? t('mic_on') : t('mic_off'))}
    </div>
    <div class="hint">${S.overlayHotkey ? `<kbd>${esc(S.overlayHotkey)}</kbd><span>${t('or')}</span>` : ''}<kbd>Esc</kbd><span>${t('to_close')}</span></div>`;
  const $ = (id) => document.getElementById(id);
  document.querySelectorAll('[data-wg]').forEach((g) => {
    const id = g.dataset.wg, b = $('w-' + id);
    if (g.querySelector('.pop')) b.onclick = (e) => { e.stopPropagation(); openPop = openPop === id ? '' : id; document.querySelectorAll('[data-wg]').forEach((x) => { const on = x.dataset.wg === openPop; x.classList.toggle('open', on); x.querySelector('.w').classList.toggle('sel', on); }); };
  });
  $('w-rec').onclick = async () => { await call('rec:toggleRecord'); close(); };
  $('w-mic').onclick = async () => { await call('settings:set', { audio: { ...S.audio, mic: !micOn } }); render(); };
  document.querySelectorAll('[data-save]').forEach((b) => (b.onclick = () => { call('rec:save', Number(b.dataset.save)); close(); }));
  document.querySelectorAll('[data-what]').forEach((b) => (b.onclick = async () => { openPop = ''; await call('settings:set', { captureMode: b.dataset.what }); render(); }));
  $('o-buf').onclick = async () => { openPop = ''; await call('rec:toggleBuffer'); render(); };
  $('o-shot').onclick = act(() => call('rec:shot'));
  $('o-region').onclick = () => { call('rec:region'); close(); };
  $('o-lib').onclick = () => call('overlay:app');
  $('o-set').onclick = () => call('overlay:app', 'settings');
  $('o-close').onclick = close;
  clearInterval(timer); if (recOn) timer = setInterval(tick, 1000);
}
let drawn = false;
window.rwOpen = async () => { // open at once with what is already drawn, then refresh the details
  if (closing) { clearTimeout(closing); closing = null; }
  openPop = '';
  document.body.classList.remove('open'); void document.body.offsetWidth;
  if (!drawn) { await render().catch(() => {}); drawn = true; }
  requestAnimationFrame(() => document.body.classList.add('open'));
  render().catch(() => {});
};
window.rwClose = () => close();
render().then(() => { drawn = true; }).catch(() => {}); // draw early so the first open is instant
document.getElementById('bg').onclick = close;
document.addEventListener('click', (e) => { if (openPop && !e.target.closest('.wg')) { openPop = ''; document.querySelectorAll('.wg.open').forEach((x) => { x.classList.remove('open'); x.querySelector('.w').classList.remove('sel'); }); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (openPop) { openPop = ''; render(); } else close(); } });
