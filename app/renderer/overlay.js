// The quick menu over a game (Ctrl+Shift+Z). What it is for: keep a moment that just happened, without leaving the game.
//  * the last minutes as a strip of pictures: point at where the moment began, press, and from there to now is a clip
//  * a long recording, a screenshot, the microphone and the voice chat: one press each
//  * the last clips, played right here (send, keep, edit or delete them)
// Left and right move along the strip, Enter saves, Esc closes. The clip ends when the menu was opened, not when it was pressed.
const call = (ch, ...a) => window.smrh.call(ch, ...a);
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let D = null, at = 0, timer = null, closing = null, openNo = 0, clip = null, shots = '';
const en = () => !!(D && D.language === 'en'), L = (ar, e) => (en() ? e : ar);
const arDur = (s) => { if (s % 60 === 0) { const m = s / 60; return m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : m <= 10 ? m + ' دقائق' : m + ' دقيقة'; } if (s < 60) return s === 1 ? 'ثانية' : s === 2 ? 'ثانيتين' : s <= 10 ? s + ' ثوانٍ' : s + ' ثانية'; return clock(s); };
const enDur = (s) => (s % 60 === 0 ? s / 60 + ' min' : s < 60 ? s + ' sec' : clock(s));
const clock = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const dur = (s) => (en() ? enDur(s) : arDur(s));
const keys = (a) => (a ? `<span class="k">${String(a).split('+').map((k) => `<kbd>${esc(k.replace(/^Control$/i, 'Ctrl'))}</kbd>`).join('')}</span>` : '');
const P = (d, fill) => `<svg viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="${fill ? 'none' : 'currentColor'}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  logo: '<svg class="logo" viewBox="0 0 256 256"><path d="M232 128 V232 H128 A104 104 0 1 1 232 128 Z M76 128 L126 95 L126 161 Z M126 128 L176 95 L176 161 Z" fill="currentColor" fill-rule="evenodd"/></svg>',
  save: P('<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14"/>'), stop: P('<rect x="6" y="6" width="12" height="12" rx="2.5"/>', true),
  shot: P('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>'), app: P('<path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
  mic: P('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'), micoff: P('<path d="M9 9V6a3 3 0 0 1 5.6-1.5M15 11a3 3 0 0 1-4.5 2.6M5 11a7 7 0 0 0 11.3 5.5M19 11a7 7 0 0 1-.6 2.9M12 18v3M3 3l18 18"/>'),
  voice: P('<path d="M4 13a8 8 0 0 1 16 0"/><rect x="3" y="13" width="4.5" height="7" rx="2"/><rect x="16.5" y="13" width="4.5" height="7" rx="2"/>'),
  x: P('<path d="M6 6l12 12M18 6 6 18"/>'), back: P('<path d="M15 5l-7 7 7 7"/>'), play: P('<path d="M8 5.5v13l11-6.5z"/>', true),
  copy: P('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4V5a1 1 0 0 1 1-1h10v1"/>'), star: P('<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.700l5.600-.7z"/>'),
  cut: P('<circle cx="6" cy="7" r="2.6"/><circle cx="6" cy="17" r="2.6"/><path d="M8.300 8.300 20 17M8.300 15.700 20 7"/>'), bin: P('<path d="M4 7h16M9 7V4.500h6V7M6 7l1 13h10l1-13"/>'), ok: P('<path d="M5 12.500l4.500 4.500L19 7.500"/>'),
};
const close = () => { if (closing) return; openNo++; document.body.classList.remove('open'); clearInterval(timer); const v = $('video'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); } closing = setTimeout(() => { closing = null; call('overlay:close').catch(() => {}); }, 190); };
const after = (fn) => { close(); setTimeout(fn, 270); }; // the menu is gone before the picture is taken

/** where the strip can begin: the lengths the person's own keys save, and the usual ones between them, up to what the replay holds */
function steps() {
  const have = Math.floor(D.have), own = D.hotkeys.map((h) => Number(h.seconds)).filter((x) => x > 0);
  let l = [...new Set([15, 30, ...own])].filter((x) => x <= have);
  for (const x of [60, 120, 300, 600, 900, 1200, 45, 10, 20, 5]) if (l.length < 6 && x <= have && !l.includes(x)) l.push(x);
  l.sort((a, b) => b - a);
  const top = l[0] || 0; if (have >= 4 && have > top * 1.25 && have - top > 8) l.unshift(have); // everything there is
  while (l.length > 6) { const k = l.findIndex((x, i) => i && !own.includes(x)); l.splice(k > 0 ? k : 1, 1); }
  return l.length ? l : have >= 4 ? [have] : [];
}
function film() {
  if (!D.running || D.recOnly) {
    if (D.recording) return `<div class="idle"><p><b>${L('التسجيل الطويل يعمل', 'A long recording is running')}</b><span>${L('أوقفه من الزر أدناه، ثم تجده في لقطاتك.', 'Stop it with the button below, then find it in your clips.')}</span></p></div>`;
    if (D.waiting) return `<div class="idle"><p><b>${L('بانتظار لعبة', 'Waiting for a game')}</b><span>${L('يبدأ التسجيل وحده عندما تفتح لعبة.', 'Recording starts by itself when a game opens.')}</span></p></div>`;
    return `<div class="idle"><p><b>${L('الإعادة الفورية متوقفة', 'Instant replay is off')}</b><span>${L('شغّلها لتحتفظ بآخر الدقائق دائمًا.', 'Turn it on to always keep the last minutes.')}</span></p><button class="pri" id="o-on">${L('شغّلها', 'Turn it on')}</button></div>`;
  }
  const l = steps(); if (!l.length) return `<div class="idle"><p><b>${L('بدأ التسجيل الآن', 'Recording just started')}</b><span>${L('بعد ثوانٍ قليلة تستطيع حفظ ما حدث.', 'In a few seconds you can save what happened.')}</span></p></div>`;
  if (!at) at = Number((D.hotkeys.find((h) => h.seconds) || {}).seconds) || 60;
  if (!l.includes(at)) at = l.reduce((b, x) => (Math.abs(x - at) < Math.abs(b - at) ? x : b), l[0]);
  return `<h2>${L('احفظ آخر', 'Save the last')}<small>${L('اضغط على الصورة التي بدأت منها اللحظة', 'press the picture where the moment began')}</small></h2><div id="film" class="${shots ? '' : 'busy'}">${'<span class="fr no"><span class="pic"></span></span>'.repeat(Math.max(0, 6 - l.length))}${l.map((x) => { const h = D.hotkeys.find((q) => Number(q.seconds) === x); return `<button class="fr" data-s="${x}"><span class="pic"><span class="go"><i>${I.save}</i></span></span><span class="ln"></span><b dir="auto">${dur(x)}</b>${keys(h && h.accel) || '<span class="k"></span>'}</button>`; }).join('')}<i id="head"></i></div>`;
}
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); if (m < 1) return L('الآن', 'just now'); if (m < 60) return L(`قبل ${arDur(m * 60)}`, `${m} min ago`); const h = Math.round(m / 60); if (h < 24) return L(`قبل ${h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h <= 10 ? h + ' ساعات' : h + ' ساعة'}`, `${h} h ago`); const d = Math.round(h / 24); return L(`قبل ${d === 1 ? 'يوم' : d === 2 ? 'يومين' : d <= 10 ? d + ' أيام' : d + ' يومًا'}`, `${d} d ago`); };
const titleOf = (c) => { const base = String(c.name || '').replace(/\.mp4$/i, ''), g = String(c.game || ''); if (!/ \d{4}-\d\d-\d\d \d\d-\d\d-\d\d/.test(base)) return base; return /^desktop$/i.test(g) || !g ? L('سطح المكتب', 'Desktop') : g; }; // a clip the person named keeps that name
function clips() {
  const wait = D.saving ? `<div class="cl wait"><span class="pic"><i class="ring"></i></span><b>${L('جارٍ تجهيز الفيديو', 'Preparing your video')}</b></div>` : '';
  const l = D.clips.slice(0, wait ? 3 : 4); if (!l.length && !wait) return `<div class="none">${L('لقطاتك تظهر هنا بعد حفظ أول واحدة.', 'Your clips show up here after you save the first one.')}</div>`;
  return `<div class="clips">${wait}${l.map((c, i) => `<button class="cl" data-c="${i}"><span class="pic"${c.thumbUrl ? ` style="background-image:url('${esc(c.thumbUrl).replace(/\\/g, '/')}')"` : ''}><em class="num">${clock(c.duration || 0)}</em></span><b><bdi>${esc(titleOf(c))}</bdi></b><span class="s">${ago(c.created)}</span></button>`).join('')}</div>`;
}
function acts() {
  const rec = D.recording, mic = D.sounds.includes('mic') || (!D.running && D.micOn), micOn = mic && !D.muted.mic, vo = D.voiceApp && D.sounds.includes('voice'), voOn = vo && !D.muted.voice;
  return `<div class="acts">
    <button class="act${rec ? ' live' : ''}" id="o-rec">${rec ? I.stop : '<i class="dot"></i>'}<p><b>${rec ? L('أوقف التسجيل', 'Stop recording') : L('تسجيل طويل', 'Long recording')}</b>${rec ? `<span class="num" id="o-t">${clock((Date.now() - rec.since) / 1000)}</span>` : ''}</p>${keys(D.recordHotkey)}</button>
    <button class="act" id="o-shot">${I.shot}<p><b>${L('لقطة شاشة', 'Screenshot')}</b></p>${keys(D.screenshotHotkey)}</button>
    <button class="act${micOn ? ' on' : ''}" id="o-mic">${micOn ? I.mic : I.micoff}<p><b>${L('الميكروفون', 'Microphone')}</b><span>${micOn ? L('صوتك يُسجَّل', 'Your voice is recorded') : mic ? L('مكتوم في التسجيل', 'Muted in the recording') : L('لا يُسجَّل', 'Not recorded')}</span></p><i class="tg"></i></button>
    ${vo ? `<button class="act${voOn ? ' on' : ''}" id="o-voice">${I.voice}<p><b><bdi>${esc(D.voiceName)}</bdi></b><span>${voOn ? L('المكالمة تُسجَّل', 'The call is recorded') : L('مكتوم في التسجيل', 'Muted in the recording')}</span></p><i class="tg"></i></button>` : ''}
  </div>`;
}
function draw() {
  document.documentElement.dir = en() ? 'ltr' : 'rtl'; document.documentElement.lang = en() ? 'en' : 'ar';
  const run = D.running && !D.recOnly;
  $('#card').innerHTML = `<div class="top">${I.logo}<div class="now"><b><bdi>${esc(D.title || 'Qumrh')}</bdi></b>${run ? `<span>${L(`آخر ${dur(D.keep)} محفوظة دائمًا`, `The last ${dur(D.keep)} are always kept`)}</span>` : ''}</div><span class="grow"></span>
      ${run ? `<button class="sw on" id="o-off" title="${L('إيقاف الإعادة الفورية', 'Turn instant replay off')}">${L('الإعادة الفورية', 'Instant replay')}<i class="tg"></i></button>` : ''}
      <button class="ib flip" id="o-app" title="${L('افتح Qumrh', 'Open Qumrh')}">${I.app}</button><button class="ib" id="o-x" title="${L('إغلاق', 'Close')}">${I.x}</button></div>
    ${film()}${acts()}<h2>${L('آخر اللقطات', 'Latest clips')}<button id="o-lib">${L('كل اللقطات', 'All clips')}</button></h2>${clips()}<div id="play"></div>`;
  mark(); paint();
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('o-x', close); on('o-app', () => call('overlay:app', 'home')); on('o-lib', () => call('overlay:app', 'library'));
  on('o-on', async () => { await call('rec:toggleBuffer'); load(); }); on('o-off', async () => { await call('rec:toggleBuffer'); load(); });
  on('o-rec', () => { call('rec:toggleRecord'); close(); }); on('o-shot', () => after(() => call('rec:shot')));
  on('o-mic', async () => { if (D.sounds.includes('mic')) { const m = !D.muted.mic; await call('overlay:mute', 'mic', m); D.muted.mic = m; } else { await call('settings:set', { audio: { mic: !D.micOn } }); return load(); } draw(); });
  on('o-voice', async () => { const m = !D.muted.voice; await call('overlay:mute', 'voice', m); D.muted.voice = m; draw(); });
  $$('.fr[data-s]').forEach((b) => { b.onmouseenter = () => { at = Number(b.dataset.s); mark(); }; b.onfocus = b.onmouseenter; b.onclick = () => { at = Number(b.dataset.s); save(); }; });
  $$('[data-c]').forEach((b) => (b.onclick = () => open(D.clips[Number(b.dataset.c)])));
  clearInterval(timer); if (D.recording) timer = setInterval(() => { const t = $('#o-t'); if (t && D.recording) t.textContent = clock((Date.now() - D.recording.since) / 1000); }, 1000);
}
function mark() { $$('.fr[data-s]').forEach((b) => { const s = Number(b.dataset.s); b.classList.toggle('in', s <= at); b.classList.toggle('at', s === at); }); }
/** the pictures: one small image holding all of them side by side */
function paint() {
  const f = $('#film'), fr = $$('.fr[data-s]'); if (!f || !shots) return; f.classList.remove('busy');
  fr.forEach((b, i) => { const p = $('.pic', b).style; p.backgroundImage = `url(${shots})`; p.backgroundSize = `${fr.length * 100}% 100%`; p.backgroundPosition = fr.length > 1 ? `${(i / (fr.length - 1)) * 100}% 0` : '0 0'; });
}
let saving = false;
async function save() {
  const f = $('#film'); if (!f || saving) return; saving = true; mark();
  const b = $(`.fr[data-s="${at}"]`), r = f.getBoundingClientRect(); f.style.setProperty('--to', Math.round(r.right - b.getBoundingClientRect().left) + 'px'); f.classList.add('saved');
  call('overlay:save', at).catch(() => {});
  setTimeout(() => { saving = false; close(); }, 420);
}
async function load() {
  const no = openNo, d = await call('overlay:data').catch(() => null); if (!d || no !== openNo) return; D = d; const l = D.running && !D.recOnly ? steps() : [], key = l.join();
  if (load.key !== key) shots = '';
  draw(); if (l.length && !shots && load.key !== key) { load.key = key; pictures(l, no); }
}
async function pictures(l, no) { // they come a moment after the menu is there
  const s = await call('overlay:frames', l).catch(() => ''); if (no === openNo) { shots = s; if (s) paint(); else { const f = $('#film'); if (f) f.classList.remove('busy'); } }
}

// ---- one clip, played here ----
function open(c) {
  clip = c; const p = $('#play'); $('#card').classList.add('playing');
  p.innerHTML = `<div class="scr"><video playsinline></video><div class="big"><i>${I.play}</i></div></div><div class="bar num"><span id="v-a">0:00</span><input type="range" min="0" max="1000" value="0" aria-label="${L('موضع التشغيل', 'Position')}"><span>${clock(c.duration || 0)}</span></div>
    <div class="pb"><button class="ib flip" id="v-back" title="${L('رجوع', 'Back')}">${I.back}</button><div class="tx"><b><bdi>${esc(titleOf(c))}</bdi></b><span>${ago(c.created)}</span></div>
      <button class="bt" id="v-copy">${I.copy}<span>${L('انسخ الفيديو', 'Copy video')}</span></button><button class="bt fav${c.favorite ? ' on' : ''}" id="v-fav">${I.star}<span>${L('المفضلة', 'Favorite')}</span></button><button class="bt" id="v-edit">${I.cut}<span>${L('عدّل', 'Edit')}</span></button><button class="bt" id="v-del">${I.bin}<span>${L('احذف', 'Delete')}</span></button></div>`;
  const v = $('video', p), sc = $('.scr', p), r = $('.bar input', p); let px = false, hold = false; v.volume = .85;
  v.onplay = () => sc.classList.remove('paused'); v.onpause = () => sc.classList.add('paused'); sc.onclick = () => (v.paused ? v.play() : v.pause());
  v.ontimeupdate = () => { if (clip !== c) return; const k = v.duration ? v.currentTime / v.duration : 0; $('#v-a').textContent = clock(v.currentTime); if (!hold) r.value = k * 1000; r.style.setProperty('--v', (k * 100).toFixed(2) + '%'); };
  r.onpointerdown = () => (hold = true); r.onpointerup = () => (hold = false); r.oninput = () => { if (v.duration) v.currentTime = (r.value / 1000) * v.duration; };
  v.onerror = async () => { if (px || clip !== c) return; px = true; const u = await call('lib:proxy', c.file).catch(() => ''); if (u && clip === c) { v.src = u; v.play().catch(() => {}); } }; // a format this window can't play is made playable first
  v.src = c.url; v.play().catch(() => {});
  $('#v-back').onclick = back; $('#v-edit').onclick = () => call('overlay:app', 'edit', c.file);
  $('#v-fav').onclick = async (e) => { const b = e.currentTarget; c.favorite = !c.favorite; b.classList.toggle('on', c.favorite); await call('lib:favorite', c.name, c.favorite).catch(() => {}); };
  $('#v-copy').onclick = async (e) => { const b = e.currentTarget, s = $('span', b); b.disabled = true; s.textContent = L('جارٍ التجهيز…', 'Preparing…'); try { await call('share:copyFile', c.file); s.textContent = L('نُسخ، الصقه في أي محادثة', 'Copied: paste it in any chat'); } catch { s.textContent = L('تعذّر النسخ', 'Could not copy'); } b.disabled = false; };
  $('#v-del').onclick = async (e) => { const b = e.currentTarget; if (!b.classList.contains('sure')) { b.classList.add('sure'); $('span', b).textContent = L('تأكيد الحذف', 'Delete it?'); setTimeout(() => { if (b.isConnected && !b.disabled) { b.classList.remove('sure'); $('span', b).textContent = L('احذف', 'Delete'); } }, 3000); return; } b.disabled = true; v.pause(); v.removeAttribute('src'); v.load(); await call('lib:remove', c.file).catch(() => {}); back(); };
}
function back() { clip = null; const v = $('video'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); } $('#card').classList.remove('playing'); $('#play').innerHTML = ''; load(); }

window.rwOpen = async () => {
  if (closing) { clearTimeout(closing); closing = null; }
  openNo++; shots = ''; load.key = ''; clip = null; saving = false; document.body.classList.remove('open');
  D = null; at = 0; await load(); if (!D) { D = { language: 'en', hotkeys: [], clips: [], sounds: [], muted: {} }; draw(); }
  requestAnimationFrame(() => document.body.classList.add('open'));
};
window.rwClose = () => close();
window.smrh.on('clip', () => { if (document.body.classList.contains('open') && !clip) load(); }); // the clip saved a moment ago is ready
document.getElementById('bg').onclick = close;
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); return clip ? back() : close(); }
  if (clip) { const v = $('video'); if (e.code === 'Space') { e.preventDefault(); v.paused ? v.play() : v.pause(); } else if (e.key === 'ArrowLeft') v.currentTime -= 5; else if (e.key === 'ArrowRight') v.currentTime += 5; return; }
  const l = $$('.fr[data-s]').map((b) => Number(b.dataset.s)); if (!l.length) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const i = l.indexOf(at) + (e.key === 'ArrowLeft' ? -1 : 1); at = l[Math.max(0, Math.min(l.length - 1, i))]; if (document.activeElement) document.activeElement.blur(); mark(); }
  else if (e.key === 'Enter' && !(document.activeElement && document.activeElement.closest('button:not(.fr)'))) { e.preventDefault(); save(); }
});
