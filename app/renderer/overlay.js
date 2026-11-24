// Quick menu shown over any game or the desktop (opened with its own shortcut). Esc, the shortcut again or a click outside closes it.
const call = (ch, ...a) => window.smrh.call(ch, ...a);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let S = null, ST = null, timer = null;
const T = {
  ar: { on: 'يسجّل في الخلفية', off: 'متوقف', rec: 'تسجيل طويل جارٍ', save: 'احفظ آخر', min: 'دقيقة', sec: 'ثانية', shot: 'لقطة شاشة', region: 'تحديد جزء من الشاشة', record: 'ابدأ التسجيل', stop: 'أوقف التسجيل',
    quick: 'إعدادات سريعة', what: 'ما الذي يُسجَّل', what_screen: 'الشاشة كاملة', what_game: 'اللعبة فقط', what_window: 'نافذة واحدة', what_device: 'كارت التصوير', mic: 'تسجيل الميكروفون', voice: 'الأوامر الصوتية', sound: 'أصوات التنبيه', hint: 'تذكير الاختصارات عند فتح لعبة',
    keys: 'الاختصارات', k_clip: 'حفظ لقطة', k_shot: 'لقطة شاشة', k_region: 'تحديد جزء', k_rec: 'تسجيل طويل', k_menu: 'هذه القائمة', latest: 'آخر اللقطات', open: 'افتح Qumrh', close: 'إغلاق', replay_on: 'شغّل التسجيل في الخلفية', replay_off: 'أوقف التسجيل في الخلفية' },
  en: { on: 'Instant replay on', off: 'Paused', rec: 'Recording', save: 'Save last', min: 'min', sec: 's', shot: 'Screenshot', region: 'Pick an area', record: 'Start recording', stop: 'Stop recording',
    quick: 'Quick settings', what: 'What is captured', what_screen: 'Whole screen', what_game: 'Game only', what_window: 'One window', what_device: 'Capture card', mic: 'Record microphone', voice: 'Voice commands', sound: 'Notice sounds', hint: 'Remind shortcuts when a game opens',
    keys: 'Shortcuts', k_clip: 'Save clip', k_shot: 'Screenshot', k_region: 'Pick an area', k_rec: 'Recording', k_menu: 'This menu', latest: 'Latest clips', open: 'Open Qumrh', close: 'Close', replay_on: 'Start instant replay', replay_off: 'Pause instant replay' }
};
const t = (k) => (T[S && S.language === 'en' ? 'en' : 'ar'][k] || k);
const arDur = (s)=>{if(s%60===0){const m=s/60;return m===1?'دقيقة':m===2?'دقيقتين':m<=10?m+' دقائق':m+' دقيقة';}if(s<60)return s===1?'ثانية':s===2?'ثانيتين':s<=10?s+' ثوانٍ':s+' ثانية';return (s/60).toFixed(1).replace('.0','')+' دقيقة';};
const enDur = (s)=>s%60===0?(s/60)+' min':s<60?s+' s':(s/60).toFixed(1)+' min';
const dur = (s) => (S && S.language === 'en' ? enDur : arDur)(Number(s) || 0);
const sw = (id, on) => `<label class="sw"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span></span></label>`;
let closing = null;
const close = () => { if (closing) return; document.body.classList.remove('open'); clearInterval(timer); closing = setTimeout(() => { closing = null; call('overlay:close').catch(() => {}); }, 200); };
const act = (fn) => async () => { close(); await new Promise((r) => setTimeout(r, 260)); fn(); }; // the menu is gone before the picture is taken

async function render() {
  [S, ST] = await Promise.all([call('settings:get'), call('rec:status').catch(() => ({}))]);
  applyTheme(S.theme);
  document.documentElement.dir = S.language === 'en' ? 'ltr' : 'rtl';
  const hk = S.hotkeys.filter((h) => h.accel);
  const first = hk[0] || { seconds: 60, accel: '' };
  const recOn = !!ST.recording;
  const I = {
    logo: '<svg viewBox="0 0 256 256"><g transform="translate(7 8)"><path d="M158.2 56.9 A72 72 0 1 1 81.8 56.9" fill="none" stroke="currentColor" stroke-width="32"/><path d="M127.6 37.9 L175.1 29.8 L141.2 84.1Z" fill="currentColor" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/><path d="M152 150 194 192" fill="none" stroke="currentColor" stroke-width="32" stroke-linecap="round"/></g></svg>',
    save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    clip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    shot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    region: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/></svg>',
    rec: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="7"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>'
  };
  document.getElementById('panel').innerHTML = `
    <div class="head"><div class="logo">${I.logo}</div><h1>Qumrh</h1><span class="grow"></span>
      <div class="st ${recOn ? 'rec' : ST.running ? 'on' : ''}"><span class="dot"></span>${recOn ? t('rec') : ST.running ? t('on') : t('off')}</div>
      <button class="x" id="o-close" title="${t('close')}">✕</button></div>
    <div class="cols">
      <div>
        <div class="grid">
          <button class="main" data-save="${first.seconds}">${I.save}<span>${t('save')} ${dur(first.seconds)}</span><kbd>${esc(first.accel)}</kbd></button>
          ${hk.slice(1, 3).map((h) => `<button class="tile" data-save="${h.seconds}">${I.clip}<span>${t('save')} ${dur(h.seconds)}</span><kbd>${esc(h.accel)}</kbd></button>`).join('')}
          <button class="tile" id="o-shot">${I.shot}<span>${t('shot')}</span><kbd>${esc(S.screenshotHotkey || '')}</kbd></button>
          <button class="tile" id="o-region">${I.region}<span>${t('region')}</span><kbd>${esc(S.regionHotkey || '')}</kbd></button>
          <button id="o-rec" class="tile wide ${recOn ? 'live' : ''}">${recOn ? I.stop : I.rec}<span>${recOn ? t('stop') : t('record')}</span><kbd>${esc(S.recordHotkey || '')}</kbd></button>
        </div>
      </div>
      <div>
        <h2>${t('quick')}</h2>
        <div class="opt"><span>${t('what')}</span><select id="o-what">${['screen', 'game', 'window', ...(S.captureDevice ? ['device'] : [])].map((k) => `<option value="${k}" ${(S.captureMode || 'screen') === k ? 'selected' : ''}>${t('what_' + k)}</option>`).join('')}</select></div>
        <div class="opt"><span>${t('mic')}</span>${sw('o-mic', S.audio.mic)}</div>
        <div class="opt"><span>${t('voice')}</span>${sw('o-voice', S.voice.enabled)}</div>
        <div class="opt"><span>${t('sound')}</span>${sw('o-sound', S.soundCue)}</div>
        <div class="opt"><span>${t('hint')}</span>${sw('o-hint', S.gameHint !== false)}</div>
      </div>
    </div>
    <div class="keys">
      ${S.overlayHotkey ? `<div><span>${t('k_menu')}</span><kbd>${esc(S.overlayHotkey)}</kbd></div>` : ''}
      <div><span>${t('close')}</span><kbd>Esc</kbd></div>
    </div>
    <div class="foot"><button id="o-toggle">${ST.running ? t('replay_off') : t('replay_on')}</button><button id="o-open">${t('open')}</button></div>`;
  const $ = (id) => document.getElementById(id);
  document.querySelectorAll('[data-save]').forEach((b) => (b.onclick = () => { call('rec:save', Number(b.dataset.save)); close(); }));
  $('o-shot').onclick = act(() => call('rec:shot'));
  $('o-region').onclick = () => { call('rec:region'); close(); };
  $('o-rec').onclick = async () => { await call('rec:toggleRecord'); close(); };
  $('o-what').onchange = (e) => call('settings:set', { captureMode: e.target.value });
  $('o-mic').onchange = (e) => call('settings:set', { audio: { ...S.audio, mic: e.target.checked } });
  $('o-voice').onchange = (e) => call('settings:set', { voice: { ...S.voice, enabled: e.target.checked } });
  $('o-sound').onchange = (e) => call('settings:set', { soundCue: e.target.checked });
  $('o-hint').onchange = (e) => call('settings:set', { gameHint: e.target.checked });
  $('o-toggle').onclick = async () => { await call('rec:toggleBuffer'); render(); };
  $('o-open').onclick = () => call('overlay:app');
  $('o-close').onclick = close;
}
let drawn = false;
window.rwOpen = async () => { // open at once with what is already drawn, then refresh the details
  if (closing) { clearTimeout(closing); closing = null; }
  document.body.classList.remove('open'); void document.body.offsetWidth;
  if (!drawn) { await render().catch(() => {}); drawn = true; }
  requestAnimationFrame(() => document.body.classList.add('open'));
  render().catch(() => {});
};
window.rwClose = () => close();
render().then(() => { drawn = true; }).catch(() => {}); // draw early so the first open is instant
document.getElementById('bg').onclick = close;
addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
