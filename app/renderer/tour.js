// 1.4.6 — the first setup after signing up, and the short tour of the app as it looks today.
// The tour goes to each page itself and points at the real thing on it; it can be played again from Help or About.
/* global S, $, $$, t, esc, icon, call, saveSettings, applyLang, hkInput, bindHk, durTxt, flash, go, refreshClips, renderStatus, QPRE, LL */

// ---------------- the first setup ----------------
const WZ = { step: 0 };
const WZ_STEPS = ['lang', 'source', 'quality', 'sound', 'keys', 'ready'];
const wzWeak = () => (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
const wzUsed = () => [((S.settings.hotkeys || [])[0] || {}).accel, S.settings.screenshotHotkey, S.settings.recordHotkey].filter(Boolean);
function showWelcome() {
  if ($('#welcome')) return;
  const w = document.createElement('div'); w.id = 'welcome'; w.className = 'wz wz2'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
  document.body.appendChild(w); WZ.step = 0; wzDraw(w);
}
function wzText(k) {
  return {
    lang: [LL('أهلًا بك في Qumrh', 'Welcome to Qumrh'), LL('خطوات قليلة ثم تبدأ اللعب. يمكنك تغيير كل شيء لاحقًا من الإعدادات.', 'A few quick steps and you can play. Everything can be changed later in Settings.')],
    source: [LL('ماذا يصوّر Qumrh؟', 'What should Qumrh record?'), LL('اختر ما يظهر في لقطاتك. يمكنك أيضًا اختيار نافذة أو كارت التقاط لاحقًا من الأعلى.', 'Choose what shows in your clips. You can also pick a window or a capture card later, from the top bar.')],
    quality: [LL('جودة التصوير', 'Recording quality'), LL('الجودة الأعلى تحتاج كارت شاشة أقوى ومساحة أكبر.', 'Higher quality needs a stronger graphics card and more space.')],
    sound: [LL('الأصوات في لقطاتك', 'The sound in your clips'), LL('كل صوت في مسار منفصل، فتستطيع كتم أي واحد منها عند التعديل.', 'Each sound has its own track, so you can mute any of them when you edit.')],
    keys: [LL('أزرارك أثناء اللعب', 'Your keys while you play'), LL('اضغط على أي خانة ثم اضغط الأزرار التي تريدها: لوحة المفاتيح أو الفأرة أو يد التحكم.', 'Click a box, then press the keys you want: keyboard, mouse or controller.')],
    ready: [LL('كل شيء جاهز', 'You’re all set'), LL('يعمل Qumrh في الخلفية. العب كالمعتاد، واضغط زر الحفظ عندما تحدث لحظة تستحق.', 'Qumrh runs in the background. Play as usual, and press your key when something great happens.')],
  }[k];
}
function wzBody(k) {
  const s = S.settings, a = s.audio || {}, v = s.voice || {}, h0 = (s.hotkeys || [])[0] || {};
  if (k === 'lang') return `<div class="wz2-two" role="radiogroup">${[['ar', 'ع', 'العربية', 'Arabic'], ['en', 'En', 'English', 'الإنجليزية']].map(([id, g, n, o]) => `<button class="wz2-card lang ${s.language === id ? 'on' : ''}" role="radio" aria-checked="${s.language === id}" data-l="${id}"><i class="wz2-gl">${g}</i><b>${n}</b><span>${o}</span></button>`).join('')}</div>`;
  if (k === 'source') return `<div class="wz2-two" role="radiogroup">${[['game', LL('اللعبة فقط', 'Game only'), LL('لا إشعارات ولا برامج أخرى. يبدأ وحده عندما تفتح لعبة.', 'No notifications, no other apps. Starts by itself when a game opens.')], ['screen', LL('الشاشة كاملة', 'Whole screen'), LL('كل ما يظهر على شاشتك، في اللعب وخارجه.', 'Everything on your screen, in games and out of them.')]]
    .map(([id, n, d]) => { const on = (s.captureMode === 'screen' ? 'screen' : 'game') === id; return `<button class="wz2-card src ${on ? 'on' : ''}" role="radio" aria-checked="${on}" data-src="${id}"><i class="wz2-art ${id}" aria-hidden="true"><u></u><u></u><s>${icon('i-pad')}</s></i>${id === 'game' ? `<em>${LL('مقترح', 'Suggested')}</em>` : ''}<b>${n}</b><span>${d}</span></button>`; }).join('')}</div>`;
  if (k === 'quality') { const rec = wzWeak() ? 'light' : 'bal'; const cur = QPRE.find((q) => q.match(s)); return `<div class="wz2-list" role="radiogroup">${QPRE.map((q) => { const on = (cur ? cur.id : rec) === q.id; return `<button class="wz2-row pick ${on ? 'on' : ''}" role="radio" aria-checked="${on}" data-qp="${q.id}"><i class="wz2-dot"></i><div><b>${t('q_' + q.id)}${q.id === rec ? `<em>${t('wz_rec')}</em>` : ''}</b><span>${t('q_' + q.id + '_d')}</span></div><span class="wz2-spec num">${q.label}</span></button>`; }).join('')}</div>`; }
  if (k === 'sound') {
    const row = (id, ic, n, d, on) => `<label class="wz2-row"><i class="wz2-ic">${icon(ic)}</i><div><b>${n}</b><span>${d}</span></div><span class="switch"><input type="checkbox" data-snd="${id}" ${on ? 'checked' : ''}><span></span></span></label>`;
    return `<div class="wz2-list">${row('game', 'i-pad', LL('صوت اللعبة', 'Game sound'), LL('كل أصوات الجهاز ما عدا المكالمة', 'All PC sound except the voice call'), a.game)}
      ${row('mic', 'i-voice', LL('الميكروفون', 'Microphone'), LL('صوتك أنت، مع عزل الضوضاء', 'Your own voice, with noise removed'), a.mic)}
      ${row('voiceApp', 'i-discord', LL('مكالمة ديسكورد', 'Discord call'), LL('أصدقاؤك في مسار منفصل', 'Your friends, on their own track'), a.voiceApp)}
      ${row('word', 'i-sound', LL('الحفظ بالصوت', 'Save by voice'), LL('قل «ريويند» أو Rewind أثناء اللعب فتُحفظ اللقطة. يستهلك ذاكرة أكثر قليلًا.', 'Say “Rewind” or «ريويند» while you play and the clip is saved. Uses a little more memory.'), v.enabled)}</div>`;
  }
  if (k === 'keys') {
    const row = (id, ic, n, d, val) => `<div class="wz2-row"><i class="wz2-ic">${icon(ic)}</i><div><b>${n}</b><span>${d}</span></div>${hkInput(val, `data-wk="${id}" aria-label="${esc(n)}"`)}</div>`;
    return `<div class="wz2-list">${row('clip', 'i-refresh', t('wz_k_clip'), LL('آخر ', 'The last ') + durTxt(h0.seconds || 60), h0.accel)}${row('shot', 'i-cam', t('wz_k_shot'), t('wz_k_shot_d'), s.screenshotHotkey)}${row('rec', 'i-rec', t('wz_k_rec'), t('wz_k_rec_d'), s.recordHotkey)}</div>
      <p class="wz2-note" id="wz-kwarn" role="status">${t('wz_k_note')}</p>`;
  }
  const q = QPRE.find((x) => x.match(s)), kb = (x) => (x ? `<kbd>${esc(x)}</kbd>` : '—');
  return `<div class="wz2-list sum">
    <div class="wz2-row"><i class="wz2-ic">${icon('i-refresh')}</i><div><b>${LL('احفظ آخر ', 'Save the last ')}${durTxt(h0.seconds || 60)}</b></div>${kb(h0.accel)}</div>
    <div class="wz2-row"><i class="wz2-ic">${icon(s.captureMode === 'screen' ? 'i-mon' : 'i-pad')}</i><div><b>${s.captureMode === 'screen' ? LL('الشاشة كاملة', 'Whole screen') : LL('اللعبة فقط', 'Game only')}</b></div><span class="wz2-spec num">${q ? q.label : `${esc(s.resolution)} · ${esc(s.fps)}`}</span></div>
    <div class="wz2-row"><i class="wz2-ic">${icon('i-folder')}</i><div><b>${LL('مكان اللقطات', 'Where clips are saved')}</b><span class="mono wz2-path" id="w-path" dir="ltr">${esc(s.clipsDir)}</span></div><button class="btn sm" id="w-change">${t('change')}</button></div></div>`;
}
function wzDraw(w) {
  const k = WZ_STEPS[WZ.step], n = WZ.step, last = n === WZ_STEPS.length - 1;
  const names = [LL('اللغة', 'Language'), LL('ماذا يصوّر', 'What it records'), LL('الجودة', 'Quality'), LL('الصوت', 'Sound'), LL('الأزرار', 'Keys'), LL('جاهز', 'Ready')];
  const [h, d] = wzText(k);
  w.innerHTML = `<div class="wz2-win"><button type="button" data-wz="min" aria-label="${LL('تصغير', 'Minimise')}"><svg viewBox="0 0 12 12"><path d="M2 6h8" stroke="currentColor" stroke-width="1.2"/></svg></button><button type="button" data-wz="close" aria-label="${LL('إغلاق', 'Close')}"><svg viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.2"/></svg></button></div>
    <aside class="wz2-side"><div class="wz2-brand"><svg><use href="#reel"/></svg><b>Qumrh</b></div>
      <div class="wz2-t"><h1>${h}</h1><p>${d}</p></div>
      <ol class="wz2-steps">${names.map((x, i) => `<li class="${i < n ? 'done' : i === n ? 'on' : ''}" ${i === n ? 'aria-current="step"' : ''}><i>${i < n ? icon('i-check') : i + 1}</i><span>${x}</span></li>`).join('')}</ol></aside>
    <div class="wz2-main"><div class="wz2-body"><div class="wz2-in">${wzBody(k)}</div></div>
      <div class="wz2-nav">${n ? `<button class="btn ghost" id="wz-back">${t('wz_back')}</button>` : '<span></span>'}<button class="btn brass" id="wz-next">${last ? t('w_go') : t('w_next')}</button></div></div>`;
  $$('[data-wz]', w).forEach((b) => (b.onclick = () => window.smrh.win(b.dataset.wz)));
  const next = $('#wz-next', w), back = $('#wz-back', w), step = (x) => { WZ.step = x; wzDraw(w); };
  if (back) back.onclick = () => step(n - 1);
  next.onclick = () => step(n + 1);
  const mark = (sel, b) => $$(sel, w).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
  if (k === 'lang') $$('[data-l]', w).forEach((c) => (c.onclick = async () => { await saveSettings({ language: c.dataset.l }, true); applyLang(); wzDraw(w); $('#wz-next', w).focus(); }));
  if (k === 'source') $$('[data-src]', w).forEach((b) => (b.onclick = () => { mark('[data-src]', b); saveSettings({ captureMode: b.dataset.src }, true); }));
  if (k === 'quality') {
    $$('[data-qp]', w).forEach((b) => (b.onclick = () => { mark('[data-qp]', b); saveSettings(QPRE.find((x) => x.id === b.dataset.qp).v, true); }));
    next.onclick = async () => { const on = $('[data-qp].on', w), q = on && QPRE.find((x) => x.id === on.dataset.qp); if (q && !q.match(S.settings)) await saveSettings(q.v, true); step(n + 1); };
  }
  if (k === 'sound') $$('[data-snd]', w).forEach((c) => (c.onchange = () => { const id = c.dataset.snd; if (id === 'word') saveSettings({ voice: { ...S.settings.voice, enabled: c.checked, byUser: true } }, true); else saveSettings({ audio: { ...S.settings.audio, [id]: c.checked } }, true); }));
  if (k === 'keys') {
    const warn = $('#wz-kwarn', w), dup = () => new Set(wzUsed()).size < wzUsed().length;
    $$('[data-wk]', w).forEach((inp) => bindHk(inp, async (a) => {
      const id = inp.dataset.wk; let r;
      if (id === 'clip') { const hk = JSON.parse(JSON.stringify(S.settings.hotkeys || [])); if (!hk.length) hk.push({ accel: a, seconds: 60 }); else hk[0].accel = a; r = await saveSettings({ hotkeys: hk }, true); }
      if (id === 'shot') r = await saveSettings({ screenshotHotkey: a }, true);
      if (id === 'rec') r = await saveSettings({ recordHotkey: a }, true);
      warn.textContent = dup() ? t('wz_k_dup') : (r && r.failedHotkeys && r.failedHotkeys.length ? t('wz_k_shared') : t('wz_k_note')); warn.classList.toggle('bad', dup());
    }));
    next.onclick = () => (dup() ? flash(t('wz_k_dup'), 3000) : step(n + 1));
  }
  if (last) {
    $('#w-change', w).onclick = async () => { const p = await call('sys:pickFolder', S.settings.clipsDir); if (p) { await saveSettings({ clipsDir: p }, true); $('#w-path', w).textContent = p; } };
    next.onclick = async () => {
      next.disabled = true; await saveSettings({ firstRun: false }, true); w.classList.add('out'); setTimeout(() => w.remove(), 400);
      if (!(S.status && S.status.running)) { S.status = await call('rec:toggleBuffer').catch(() => S.status); renderStatus(); }
      await refreshClips(); go('home'); setTimeout(showTour, 700);
    };
  }
}

// ---------------- the tour ----------------
// each step: the page it opens, the places it may point at (the first one on the screen wins), the words
function tourSteps() {
  const s = S.settings, k = (a) => (a ? `<kbd>${esc(a)}</kbd>` : ''), h0 = (s.hotkeys || [])[0] || {};
  const game = (s.captureMode || 'game') === 'game', src = { screen: LL('الشاشة كاملة', 'the whole screen'), game: LL('اللعبة فقط', 'the game only'), window: LL('نافذة واحدة', 'one window'), device: LL('كارت الالتقاط', 'your capture card') }[s.captureMode || 'game'];
  return [
    { v: 'home', el: ['#tape', '#h-rec'], h: LL('احفظ اللحظة بعد ما تحصل', 'Save the moment after it happens'), d: LL(`اضغط ${k(h0.accel)} أثناء اللعب ويحفظ Qumrh آخر ${durTxt(h0.seconds || 60)}. أو اختر المدة من الشريط هنا.${game ? ' التسجيل يبدأ وحده لما تفتح لعبة.' : ''}`, `Press ${k(h0.accel)} while you play and the last ${durTxt(h0.seconds || 60)} is saved. Or pick a length on this tape.${game ? ' Recording starts by itself when a game opens.' : ''}`) },
    { v: 'home', el: ['#h-src'], h: LL('ماذا يصوّر', 'What it records'), d: LL(`الآن: ${src}. اضغط على الصورة لاختيار الشاشة أو اللعبة أو نافذة أو كارت التقاط.`, `Right now: ${src}. Click this picture to choose the screen, the game, a window or a capture card.`) },
    { v: 'home', el: ['.now-acts'], h: LL('تسجيل طويل ولقطات شاشة', 'Long recordings and screenshots'), d: LL(`زر «تسجيل» يبدأ تسجيلًا طويلًا ويوقفه ${k(s.recordHotkey)}، وزر الكاميرا يأخذ صورة ${k(s.screenshotHotkey)}.`, `“Record” starts and stops a long recording ${k(s.recordHotkey)}, and the camera takes a screenshot ${k(s.screenshotHotkey)}.`) },
    { v: 'home', wait: 35, el: ['#cm-new', '#view-community'], h: LL('شارك أفضل لقطاتك', 'Share your best clips'), d: LL('انشر لقطاتك من هنا، وتابع أصدقاءك وألعابك المفضلة وتظهر لقطاتهم في هذه الصفحة.', 'Post a clip to the community from here, and follow friends and games to see their clips on this page.') },
    { v: 'home', el: ['#nav-dm'], h: LL('الرسائل', 'Messages'), d: LL('كلّم أصدقاءك وأرسل لهم لقطاتك من هنا. الرقم على الزر هو عدد الرسائل الجديدة.', 'Talk to your friends and send them clips here. The number on the button is how many new messages you have.') },
    { v: 'library', el: ['#view-library .clip', '#view-library .empty2'], h: LL('كل لقطاتك هنا', 'All your clips are here'), d: LL('اللقطات تصل وحدها مرتبة حسب اليوم، ومن الأعلى تختار لعبة معينة. اضغط على اللقطة لمشاهدتها، ومرّر الفأرة عليها للنشر والمشاركة.', 'Clips arrive by themselves, day by day, and you can pick one game above. Click a clip to watch it, and move the mouse over it to post or share it.') },
    { v: 'editor', el: ['#view-editor .ed-pick', '#view-editor .empty2', '#view-editor'], h: LL('عدّل اللقطة', 'Edit a clip'), d: LL('اختر لقطة لقصّها وإضافة نص وترجمة ومؤثرات وموسيقى، أو حوّلها إلى فيديو طولي للهاتف.', 'Pick a clip to trim it, add text, captions, effects and music, or turn it into a vertical video for phones.') },
    { v: 'voice', pad: 0, el: ['#view-voice .setting', '#view-voice'], h: LL('احفظ بصوتك', 'Save with your voice'), d: LL('شغّل هذا الخيار وقل «ريويند» أو Rewind أثناء اللعب. وباقي الإعدادات في القائمة الجانبية.', 'Turn this on, then say “Rewind” or «ريويند» while you play. The rest of the settings are in the side list.') },
    { v: 'home', el: ['#rail [data-view="help"]'], h: LL('تحتاج مساعدة؟', 'Need a hand?'), d: LL('هنا الإجابات السريعة وفريق الدعم، وتقدر تعيد هذه الجولة في أي وقت.', 'Quick answers and the support team are here, and you can play this tour again any time.') },
  ];
}
const TOUR_VIS = (sels) => { for (const q of sels) { const e = $(q); if (e) { const r = e.getBoundingClientRect(); if (r.width > 4 && r.height > 4) return e; } } return null; };
/** the tour runs by itself once, after the first setup; `again` plays it whenever it is asked for */
function showTour(again) {
  if ((S.settings.tourDone && again !== true) || $('#tour')) return;
  const steps = tourSteps(), came = document.activeElement; let i = 0, el = null, seen = '', live = true, ticket = 0;
  const w = document.createElement('div'); w.id = 'tour'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'tr-h');
  w.innerHTML = '<div class="tour-hole" hidden></div><div class="tour-card" hidden></div>';
  document.body.appendChild(w);
  const hole = $('.tour-hole', w), card = $('.tour-card', w);
  const end = () => {
    if (!live) return; live = false; clearInterval(follow); removeEventListener('keydown', keys, true); removeEventListener('resize', place);
    w.classList.add('out'); setTimeout(() => w.remove(), 200); saveSettings({ tourDone: true }, true); if (S.view !== 'home') go('home');
    if (came && came.isConnected && came.focus) came.focus({ preventScroll: true });
  };
  // the light goes around the place, the card goes wherever there is room beside it
  function place() {
    if (!live || !el || !el.isConnected) return;
    const r = el.getBoundingClientRect(), m = $('#main').getBoundingClientRect(), inMain = $('#main').contains(el), pad = steps[i].pad ?? 8;
    const top = Math.max(inMain ? m.top + 4 : 4, r.top - pad), bot = Math.min(innerHeight - 6, r.bottom + pad), left = Math.max(6, r.left - pad), right = Math.min(innerWidth - 6, r.right + pad);
    Object.assign(hole.style, { left: left + 'px', top: top + 'px', width: Math.max(20, right - left) + 'px', height: Math.max(20, bot - top) + 'px' });
    const cw = card.offsetWidth, ch = card.offsetHeight, g = 14, fx = (x) => Math.min(innerWidth - cw - 16, Math.max(16, x)), fy = (y) => Math.min(innerHeight - ch - 16, Math.max(16, y));
    const midX = fx((left + right) / 2 - cw / 2), midY = fy((top + bot) / 2 - ch / 2);
    let p;
    if (innerHeight - bot > ch + g + 16) p = [midX, bot + g];
    else if (left > cw + g + 16) p = [left - g - cw, midY];
    else if (innerWidth - right > cw + g + 16) p = [right + g, midY];
    else if (top > ch + g + 16) p = [midX, top - g - ch];
    else p = [fx((innerWidth - cw) / 2), innerHeight - ch - 24];
    card.style.left = p[0] + 'px'; card.style.top = p[1] + 'px';
  }
  async function show(n) {
    const my = ++ticket; i = n; const st = steps[i]; el = null; w.classList.add('wait');
    if (S.view !== st.v) go(st.v); else if (st.v === 'home' && $('#view-home').classList.contains('prof')) { CM.view = 'feed'; go('home'); }
    let e = null;
    for (let x = 0; x < 45 && !(e = TOUR_VIS(st.el.slice(0, x < (st.wait || 5) ? 1 : 9))); x++) { await new Promise((r) => setTimeout(r, 100)); if (!live || my !== ticket) return; }
    if (!live || my !== ticket) return;
    if (!e) { if (i < steps.length - 1) return show(i + 1); return end(); } // the place isn't on this screen: on to the next one
    el = e; if ($('#main').contains(e)) { const r = e.getBoundingClientRect(); if (r.top < 80 || r.bottom > innerHeight - 40) e.scrollIntoView({ block: 'center' }); }
    card.innerHTML = `<div class="tour-n"><span class="tour-dots" aria-hidden="true">${steps.map((_, x) => `<i class="${x === i ? 'on' : x < i ? 'was' : ''}"></i>`).join('')}</span><span class="num" dir="ltr">${i + 1} / ${steps.length}</span></div>
      <h3 id="tr-h">${st.h}</h3><p>${st.d}</p>
      <div class="row">${i < steps.length - 1 ? `<button class="btn sm ghost" id="tr-skip">${t('tr_skip')}</button>` : ''}<span class="grow"></span>${i ? `<button class="btn sm" id="tr-back">${t('tr_back')}</button>` : ''}<button class="btn sm brass" id="tr-next">${i === steps.length - 1 ? t('tr_done') : t('tr_next')}</button></div>`;
    hole.hidden = card.hidden = false; seen = ''; place(); w.classList.remove('wait');
    if ($('#tr-skip', w)) $('#tr-skip', w).onclick = end;
    $('#tr-next', w).onclick = () => (i === steps.length - 1 ? end() : show(i + 1));
    if ($('#tr-back', w)) $('#tr-back', w).onclick = () => show(i - 1);
    $('#tr-next', w).focus({ preventScroll: true });
  }
  // the page may still be filling in: stay on the place when it moves
  const follow = setInterval(() => {
    if (!el) return; if (!el.isConnected) { const e = TOUR_VIS(steps[i].el); if (e) el = e; else return; }
    const r = el.getBoundingClientRect(), k = [r.left, r.top, r.width, r.height].map(Math.round).join(); if (k !== seen) { seen = k; place(); }
  }, 120);
  const keys = (e) => {
    const rtl = document.dir === 'rtl', fwd = rtl ? 'ArrowLeft' : 'ArrowRight', bk = rtl ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === 'Escape') end(); else if (e.key === fwd) $('#tr-next', w)?.click(); else if (e.key === bk) $('#tr-back', w)?.click();
    else if (e.key === 'Tab') { const f = $$('button', card), at = f.indexOf(document.activeElement); if (f.length) f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    else if (e.key === 'Enter' || e.key === ' ') return; // the button in focus
    e.preventDefault(); e.stopPropagation();
  };
  addEventListener('keydown', keys, true); addEventListener('resize', place);
  show(0);
}
