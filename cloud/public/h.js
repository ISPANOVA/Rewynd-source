// Qumrh home: Arabic / English text, the tape that winds the game back, the parts that answer the hand, the download link and the FAQ.
'use strict';
window.__h = 1; // the page script runs (index.html shows everything after a while if it did not)
const T = {
  ar: {
    skip: 'انتقل للمحتوى', n_faq: 'الأسئلة', n_ex: 'استكشف', n_ex2: 'استكشف اللقطات', n_how: 'طريقة الاستخدام', menu: 'القائمة', n_dl: 'تحميل',
    shot_alt: 'لقطات Qumrh مرتبة حسب اللعبة', h1a: 'فاتتك اللقطة؟', h1b: 'محفوظة عندك.',
    lead: 'Qumrh يسجل في الخلفية طول ما أنت تلعب.',
    dl: 'تحميل للويندوز', ph: 'للآيفون والأندرويد', ph_s: 'قريبًا', ph_i: 'حمّله من App Store', ph_a: 'حمّله من Google Play', how: 'شرح سريع', k_save: 'حفظ آخر دقيقة', t_now: 'الآن', t_tape: 'الرجوع للخلف', t_stop: 'إيقاف الحركة', t_play: 'تشغيل الحركة', cp: 'نسخ الرابط', cpd: 'تم نسخ الرابط',
    s_t: 'لقطة حلوة؟ <em>اضغط واحفظها.</em>', toast_t: 'تم حفظ آخر دقيقة', toast_s: 'Canyon Run · 1:00',
    w1_b: 'بزر واحد', w1_s: 'Alt+F10 يحفظ آخر دقيقة، وتقدر تغيّر الزر.', w2_b: 'بصوتك', w2_s: 'قل «ريويند» وأنت تلعب، ويشتغل بدون إنترنت.', w3_b: 'من الهاتف', w3_s: 'افتح Qumrh على هاتفك واضغط حفظ.',
    e_t: 'كل صوت <em>لوحده.</em>', ln1: 'اللعبة', ln3: 'الميكروفون', ln4: 'المتصفح', lv: 'الفيديو', 
    mo2_p: 'صوت اللعبة، وأصحابك في Discord، والميكروفون: كل واحد منفصل. ارفع أو اخفض أي صوت.',
    sh_t: 'شاركها <em>في ثانية.</em>', sh_p: 'أرسل الرابط في واتساب أو Discord ويشتغل كفيديو مباشرة، أو انشرها في مجتمع Qumrh.',
    v_pub: 'الكل', v_link: 'بالرابط فقط', v_fol: 'المتابعين', v_me: 'أنا فقط', c_who: 'من يشوف اللقطة', 
    vt_t: 'فيديو طولي <em>بضغطة.</em>', vt1: '3 أشكال جاهزة', vt2: 'ترجمة بالعربي والإنجليزي', vt3: 'جاهز للنشر مباشرة', pw1: 'يا', pw2: 'سلام', pw3: 'على', pw4: 'اللقطة',
    g_t: 'يشتغل مع <em>كل ألعابك.</em>', mo1_s: '«ريويند»', mo3_b: 'حفظ', 
    lb_t: 'كل لقطاتك <em>مرتبة.</em>', lb_p: 'مرتبة حسب اللعبة واليوم. افتح أي لقطة وعدّلها أو انشرها.',
    u_s: 'ث', sp1: 'بضغطة واحدة', sp2: 'مسارات صوت', sp3: 'نشر مجاني', sp4: 'إعلانات',
    faq_t: 'عندك <em>سؤال؟</em>', d_t: 'جاهز <em>للقطة الجاية؟</em>', d_c: 'مجاني · بدون إعلانات · Qumrh Pro اختياري', dl_ms: 'حمّله من Microsoft Store', f_priv: 'الخصوصية', f_terms: 'شروط الاستخدام',
    faq: [
      ['هل البرنامج مجاني فعلًا؟', 'نعم، وبدون إعلانات. وفيه Qumrh Pro اختياري لو حبيت: فيديو بدون علامة Qumrh، ومساحة سحابية خاصة لك، وحفظ آخر ساعة كاملة، وعلامة PRO.'],
      ['لماذا التحميل من Microsoft Store؟', 'لأنه أكثر أمانًا: البرنامج موقّع من Microsoft، والتحديثات تنزل لوحدها. والدفع في Pro يتم من حسابك في Microsoft، وبيانات بطاقتك لا تصل إلينا.'],
      ['هل يبطّئ اللعبة؟', 'لا. التسجيل يشتغل على كرت الشاشة، والحفظ المؤقت على القرص وليس على الرام.'],
      ['هل يفهم الأمر الصوتي بالعربي؟', 'نعم. قل «ريويند» أو Rewind بأي طريقة، حتى وأنت تتكلم. ويشتغل على جهازك بدون إنترنت.'],
      ['هل كل صوت منفصل؟', 'نعم. كل برنامج له مسار صوت باسمه، حتى 6 مسارات في اللقطة، والباقي في مسار «أصوات أخرى».'],
      ['هل لازم حساب؟', 'نعم، حساب واحد مجاني: Google أو Discord أو اسم مستخدم وكلمة مرور. لقطاتك تبقى على جهازك، وأنت تقرر ماذا تنشر.'],
      ['هل النشر مجاني؟', 'نعم، بجودة 720p وحتى دقيقة للقطة الواحدة. وأنت تختار من يشوفها: الكل، أو من معه الرابط، أو المتابعين، أو أنت فقط.'],
      ['هل أقدر أنقل لقطاتي من برنامج ثاني؟', 'نعم. Qumrh يبحث عن لقطاتك القديمة في مجلد الفيديوهات وينسخها إلى مكتبتك مرتبة حسب اللعبة، والأصلية تبقى في مكانها.'],
    ],
  },
  en: {
    skip: 'Skip to content', n_save: 'Saving', n_edit: 'Editor', n_share: 'Sharing', n_vert: 'Vertical video', n_faq: 'FAQ', n_ex: 'Explore', n_ex2: 'Explore clips', n_how: 'How it works', n_lang: 'Language', menu: 'Menu', n_dl: 'Download',
    pill: 'Free game clipping & screen recorder for Windows', shot_alt: 'The Qumrh clip library, sorted by game', h1a: 'Missed that minute?', h1b: 'You still have it.',
    lead: 'Qumrh records in the background while you play.',
    dl: 'Download for Windows', ph: 'iPhone and Android', ph_s: 'Soon', ph_i: 'Get it on the App Store', ph_a: 'Get it on Google Play', how: 'See how', k_save: 'Save the last minute', t_now: 'Now', t_tape: 'How far back', t_stop: 'Pause the motion', t_play: 'Play the motion', cp: 'Copy link', cpd: 'Link copied', soon: 'Link coming soon',
    s_t: 'Great moment? <em>Press and keep it.</em>', toast_t: 'Last minute saved', toast_s: 'Canyon Run · 1:00',
    w1_b: 'A shortcut', w1_s: 'Alt+F10 for the last minute. Set it to any key.', w2_b: 'A word you say', w2_s: 'Say “Rewind” in any voice, even mid-sentence. Offline.', w3_b: 'Your phone', w3_s: 'Open the Qumrh page on your phone and tap save.',
    e_t: 'Every sound <em>on its own track.</em>', ln1: 'Game', ln3: 'Mic', ln4: 'Browser', lv: 'Video', 
    sh_t: 'Send it <em>in a second.</em>', sh_p: 'A link that plays as a video in Discord, WhatsApp and anywhere. Or post it to the Qumrh community and choose who sees each clip.',
    v_pub: 'Public', v_link: 'Anyone with the link', v_fol: 'Followers', v_me: 'Only me', c_who: 'Who can see the clip', 
    vt_t: 'Vertical video <em>in a click.</em>',
    vt1: 'Three ready layouts', vt2: 'Arabic and English captions', vt3: 'Copied, ready to upload', pw1: 'I', pw2: 'can’t', pw3: 'believe', pw4: 'that',
    g_t: 'Works with <em>all your games.</em>',
    mo1_s: '“Rewind”', 
    mo2_p: 'Your friends on Discord on one track, the game on another, your mic on a third. Turn up or down whatever you want.',
    mo3_b: 'Save', 
    lb_t: 'Your library <em>sorts itself.</em>', lb_p: 'Every clip sorted by game and day, with your screenshots. Open any clip to edit it or post it.',
    u_s: 's', sp1: 'in one press', sp2: 'sound tracks', sp3: 'free posting', sp4: 'ads',
    faq_t: 'Got a <em>question?</em>', d_t: 'Ready for <em>the next one?</em>', d_c: 'Free · no ads · Qumrh Pro optional', dl_ms: 'Get it from Microsoft Store', ms_v: 'on the Microsoft Store',
    foot: 'Free for Windows', f_priv: 'Privacy', f_terms: 'Terms of use',
    faq: [
      ['Is it really free?', 'Yes. Everything on this page is free, with no ads. There is an optional Qumrh Pro too: no Qumrh mark on the videos you send, a private cloud that keeps your clips until you delete them, the last full hour, and a PRO badge.'],
      ['Why the Microsoft Store?', 'So Qumrh is signed by Microsoft and trusted, and updates by itself. Pro is paid through your Microsoft account; Qumrh never sees your card.'],
      ['Will it slow my game?', 'No. Capture and encoding run on the graphics card, and the buffer is on disk, not RAM.'],
      ['Does the voice command understand Arabic?', 'Yes. Say “Rewind” in English or Arabic, in any voice, even mid-sentence, and the clip is saved. It works offline on your PC.'],
      ['How are sounds separated?', 'Every app that plays sound gets a track with its name, up to six per clip; the rest go on “Other sounds”.'],
      ['Do I need an account?', 'Yes, one free account (Google, Discord, or a username and password). Your clips stay on your PC and nothing is published unless you choose to.'],
      ['Is posting to the community free?', 'Yes. Clips are posted in 720p, up to a minute, and you choose who sees each one: everyone, anyone with the link, followers, or only you.'],
      ['Can I bring my clips from another recording app?', 'Yes. Qumrh looks for your old clips in your Videos folder and copies them into your library, sorted by game. The originals stay where they are.'],
    ],
  },
};
const GAMES = ['VALORANT', 'Counter-Strike 2', 'EA SPORTS FC 26', 'Fortnite', 'Minecraft', 'Grand Theft Auto VI', 'Grand Theft Auto V', 'Rocket League', 'Apex Legends', 'League of Legends', 'Call of Duty: Warzone', 'Roblox', 'Rust', 'Dota 2', 'ELDEN RING', 'Marvel Rivals', 'PUBG: BATTLEGROUNDS', 'Overwatch 2', 'Rainbow Six Siege', 'FiveM', 'eFootball'];
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let lang = document.documentElement.lang === 'en' ? 'en' : 'ar', latest = null;
const L = (k) => (T[lang][k] != null ? T[lang][k] : T.en[k] != null ? T.en[k] : ''); // no ?? : older browsers could not read the whole file
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const tcode = (s) => { s = Math.max(0, Math.floor(s)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':'); };
// drawn on the processor (lite.js decided): nothing here moves by itself, it only answers the hand
let lite = document.documentElement.classList.contains('lite'); const onLite = []; addEventListener('lite', () => { lite = true; onLite.forEach((f) => f()); });

function render() {
  const de = document.documentElement; de.lang = lang; de.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = lang === 'ar' ? 'Qumrh — برنامج تصوير الألعاب وتسجيل الشاشة مجانًا للكمبيوتر' : 'Qumrh — Free Game Clipping & Screen Recorder for Windows PC';
  $$('[data-t]').forEach((el) => { const v = L(el.dataset.t); if (v) el.textContent = v; });
  $$('[data-th]').forEach((el) => { el.innerHTML = L(el.dataset.th); });
  $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية'; $('#burger').setAttribute('aria-label', L('menu'));
  $$('[data-shot]').forEach((i) => { i.src = `/shots/${i.dataset.shot}-${lang}.webp?v=8`; i.alt = L('shot_alt'); });
  $$('[data-page]').forEach((a) => (a.href = `/${a.dataset.page}#${lang}`));
  $('#faqs').innerHTML = L('faq').map(([q, a]) => `<details class="q"><summary><span>${esc(q)}</span><i class="pl"></i></summary><div class="ans"><div>${esc(a)}</div></div></details>`).join('');
  $('#tape').setAttribute('aria-label', L('t_tape')); $('#link').setAttribute('aria-label', L('cp')); $('#vis').setAttribute('aria-label', L('c_who') || 'Qumrh'); Tape.label();
  bindFaq(); showVersion(); requestAnimationFrame(() => { inkTo($('#vis'), $('#vis [aria-checked=true]')); onScroll(); });
}
// the words change where you are standing: the same part of the page stays under your eyes, and the address follows
const flip = () => {
  lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('lang', lang); } catch (e) {}
  const mark = $$('main > section').find((x) => x.getBoundingClientRect().bottom > innerHeight * 0.35), r = mark && mark.getBoundingClientRect(), part = r ? (innerHeight * 0.35 - r.top) / Math.max(1, r.height) : 0, top = scrollY < 4;
  if (/^\/(ar|en)$/.test(location.pathname)) history.replaceState(null, '', '/' + lang + location.hash);
  render(); if (mark && !top) { const n = mark.getBoundingClientRect(); scrollTo(0, scrollY + n.top + part * n.height - innerHeight * 0.35); } onScroll();
};
$('#lang').onclick = flip;

const nav = $('#nav'), setNav = (on) => window.siteMenu && window.siteMenu(on);
// going to a part of the page is a ride there, slow at both ends; the wheel, a finger or a key takes over at once
let ride = 0;
function rideTo(el) {
  cancelAnimationFrame(ride); const from = scrollY, goal = () => Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, el.id === 'top' || el.id === 'main' ? 0 : el.getBoundingClientRect().top + scrollY - (innerWidth > 860 ? 40 : 10) + Math.min(parseFloat(getComputedStyle(el).paddingTop) || 0, innerHeight * 0.3) - 76)), far = Math.abs(goal() - from), ms = lite ? 380 : clamp(520 + far * 0.2, 620, 1500); let t0 = 0;
  const stop = () => { cancelAnimationFrame(ride); for (const n of ['wheel', 'touchstart', 'keydown', 'pointerdown']) removeEventListener(n, stop); };
  const step = (t) => { if (!t0) t0 = t; const k = clamp((t - t0) / ms); scrollTo(0, from + (goal() - from) * ease(k)); if (k < 1) ride = requestAnimationFrame(step); else stop(); };
  for (const n of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(n, stop, { passive: true }); ride = requestAnimationFrame(step);
}
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; const el = document.getElementById(a.getAttribute('href').slice(1)); if (!el) return; e.preventDefault(); setNav(false); history.replaceState(null, '', el.id === 'top' ? location.pathname : '#' + el.id); rideTo(el); if (a.classList.contains('skip')) { el.tabIndex = -1; el.focus({ preventScroll: true }); } });
// the mark that slides under the chosen word
function inkTo(box, el) { const i = $('.ink', box); if (!el) { i.classList.remove('on'); return; } i.style.setProperty('--x', el.offsetLeft + 'px'); i.style.width = el.offsetWidth + 'px'; i.classList.add('on'); }

// The phone app: one button. An iPhone is taken to the App Store and an Android phone to Google Play; a computer is asked which one.
// 0 = not in that store yet: the button says «soon» and does nothing. Turn a store to 1 on the day it opens there.
const PHONE = { ios: 0, android: 0, url: { ios: 'https://apps.apple.com/app/id6855007258', android: 'https://play.google.com/store/apps/details?id=com.qumrh.app' } };
function phoneApp() {
  const ua = navigator.userAgent, me = /android/i.test(ua) ? 'android' : /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : '';
  const say = { ios: 'ph_i', android: 'ph_a' }, open = ['ios', 'android'].filter((k) => PHONE[k]), go = me ? (PHONE[me] ? me : '') : open.length === 1 ? open[0] : '';
  const set = (b, k) => { b.href = PHONE.url[k]; b.rel = 'noopener'; b.classList.remove('soon'); ['role', 'tabindex', 'aria-disabled'].forEach((x) => b.removeAttribute(x)); const t = $('span', b); t.dataset.t = say[k]; t.textContent = L(say[k]); };
  $$('[data-ph]').forEach((b) => {
    if (go) { set(b, go); if (me) b.classList.add('main'); return; }
    if (!me && open.length === 2) { const w = document.createElement('div'); w.className = 'ph-two'; b.before(w); const c = b.cloneNode(true); w.append(b, c); set(b, 'ios'); set(c, 'android'); $('svg', b).remove(); $('svg', c).remove(); return; }
    const no = (e) => { e.preventDefault(); b.classList.add('nudge'); setTimeout(() => b.classList.remove('nudge'), 260); };
    b.onclick = no; b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') no(e); };
  });
}

async function download() { try { latest = await (await fetch('/api/latest')).json(); } catch (e) { latest = {}; } showVersion(); }
function showVersion() {
  const ok = latest && latest.url;
  // 1.3.9 once Qumrh is live on the Microsoft Store, every download button goes there (signed by Microsoft, updates by itself)
  const ms = latest && latest.store && latest.store.url;
  $$('[data-dl]').forEach((b) => {
    if (ms) { b.href = ms; b.rel = 'noopener'; b.classList.remove('disabled'); b.classList.add('ms'); const t = b.querySelector('[data-t="dl"]'); if (t) { t.dataset.t = 'dl_ms'; t.textContent = L('dl_ms'); } }
    else if (ok) { b.href = latest.url; b.classList.remove('disabled'); } else if (latest) { b.removeAttribute('href'); b.classList.add('disabled'); }
  });
  $$('[data-ver]').forEach((v) => (v.textContent = ms ? L('ms_v') : latest && !ok ? L('soon') : '')); // no version number: the Store keeps it up to date
}
function bindFaq() {
  $$('#faqs details').forEach((d) => { $('summary', d).onclick = (e) => { e.preventDefault(); const on = !d.classList.contains('on'); if (on) d.open = true; requestAnimationFrame(() => d.classList.toggle('on', on)); if (!on) setTimeout(() => (d.open = false), 340); }; });
}

// Windows with its window animations turned off (many players do it for speed) also says "less motion". So the page moves, and its own
// stop button, always in sight on the film, stills everything that moves by itself; the choice is remembered.
const calm = (() => { try { return localStorage.getItem('still') === '1'; } catch (e) { return false; } })(), thrift = !!(navigator.connection && navigator.connection.saveData);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), mss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
/** Tells when an element comes into view and when it leaves. */
const seen = (el, f, o) => new IntersectionObserver((es) => f(es[es.length - 1].isIntersecting), o || { threshold: 0.2 }).observe(el);

// ---- the tape: the game plays, the keys are pressed, and its last minute winds back and is kept. The hand can wind it too.
const Tape = (() => {
  const el = $('#tape'), v = $('#film'), clock = $('#clock'), keys = $('#keys'), card = $('#saved'), pp = $('#pp'), START = 3.4;
  let back = 0, held = 6 * 60 + 54, mode = 'play', on = false, off = calm || thrift || lite, loaded = false, t0 = 0, from = 0, last = 0, raf = 0, wait = 0, secs = '';
  const dur = () => v.duration || 6.95;
  const size = () => el.style.setProperty('--w', el.clientWidth + 'px'); size(); addEventListener('resize', size);
  const say = (s) => { if (s !== secs) clock.textContent = secs = s; };
  const set = (b) => { back = clamp(b); el.style.setProperty('--v', back.toFixed(4)); el.classList.toggle('has', back > 0.09); el.setAttribute('aria-valuenow', Math.round(back * 60)); el.setAttribute('aria-valuetext', mss(back * 60)); say(back > 0.012 ? '-' + mss(back * 60) : mss(held)); };
  const load = () => { if (loaded || lite) return; loaded = true; // taken whole: then every moment of it can be reached at once, backwards too
    fetch(innerWidth * Math.min(2, devicePixelRatio || 1) > 1100 ? '/m/run-1600.mp4' : '/m/run-960.mp4').then((r) => { if (!r.ok) throw 0; return r.blob(); }).then((b) => { v.src = URL.createObjectURL(b); v.load(); }).catch(() => {}); v.addEventListener('loadeddata', () => { v.currentTime = mode === 'play' ? START : (1 - back) * dur(); }, { once: true }); v.addEventListener('seeked', () => { v.classList.add('go'); if (on && !off && (mode === 'play' || mode === 'clear')) play(); }, { once: true }); };
  const play = () => { v.play().catch(() => {}); };
  const seek = (t) => { if (!v.seeking && v.readyState > 1) v.currentTime = clamp(t, 0, dur() - 0.05); };
  const label = () => { pp.setAttribute('aria-label', L(off ? 't_play' : 't_stop')); pp.setAttribute('aria-pressed', String(off)); };
  const go = () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } }; // from standing still
  function save() { // the keys: down, then the minute winds back
    if (mode === 'wind') return; load(); keys.classList.add('down'); setTimeout(() => keys.classList.remove('down'), 260); mode = 'wind'; t0 = 0; from = v.currentTime || dur(); v.pause(); card.classList.remove('on'); go();
  }
  function loop(t) {
    raf = 0; const dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t; let more = on && !off;
    if (mode === 'wind') {
      if (!t0) t0 = t; const k = clamp((t - t0 - 160) / 1250), e = ease(k); set(back + (1 - back) * (k >= 1 ? 1 : e)); seek(from * (1 - e)); more = true;
      if (k >= 1) { mode = 'kept'; t0 = t; card.classList.add('on'); }
    } else if (mode === 'kept') { more = true; if (t - t0 > 1500) { mode = 'clear'; t0 = t; from = back; if (on && !off) play(); } }
    else if (mode === 'clear') { const k = clamp((t - t0) / 700); set(from * (1 - ease(k))); more = true; if (k >= 1) { mode = 'play'; setTimeout(() => { if (mode !== 'kept') card.classList.remove('on'); }, 1500); if (on && !off && v.paused) play(); } }
    else if (mode === 'play' && more) { held += dt; if (held > 599) held = 60; set(0); if (v.classList.contains('go') && v.currentTime > dur() - 0.12) save(); }
    if (more && !document.hidden && !raf) raf = requestAnimationFrame(loop);
  }
  // the hand
  const at = (e) => { const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; return clamp(lang === 'ar' ? 1 - x : x); };
  const hold = (b) => { load(); mode = 'hand'; clearTimeout(wait); v.pause(); card.classList.remove('on'); set(b); seek((1 - b) * dur()); };
  const let_ = () => { if (mode !== 'hand') return; wait = setTimeout(() => { seek((1 - back) * dur()); mode = 'clear'; t0 = performance.now(); from = back; if (on && !off) play(); go(); }, 1100); };
  let drag = false;
  el.addEventListener('pointerdown', (e) => { drag = true; el.setPointerCapture(e.pointerId); hold(at(e)); });
  el.addEventListener('pointermove', (e) => { if (drag) hold(at(e)); });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { drag = false; let_(); });
  el.addEventListener('keydown', (e) => { const d = { ArrowLeft: lang === 'ar' ? 1 : -1, ArrowRight: lang === 'ar' ? -1 : 1, ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); hold(clamp(back + d / 20)); let_(); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); hold(e.key === 'End' ? 1 : 0); let_(); } });
  keys.onclick = save; addEventListener('keydown', (e) => { if (e.altKey && e.key === 'F10') { e.preventDefault(); if (on) save(); } });
  const still = (x) => document.documentElement.classList.toggle('still', x); still(calm);
  onLite.push(() => { off = true; v.pause(); v.classList.remove('go'); v.removeAttribute('src'); v.load(); label(); set(0); });
  pp.onclick = () => { off = !off; still(off); try { localStorage.setItem('still', off ? '1' : ''); } catch (e) {} label(); if (off) { v.pause(); if (mode === 'play') set(0); } else { load(); if (mode === 'play') play(); go(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) v.pause(); else if (on && !off) { if (mode === 'play') play(); go(); } });
  seen($('.hero'), (x) => { on = x; if (x && !off) { load(); if (mode === 'play' && v.classList.contains('go')) play(); go(); } else v.pause(); }, { threshold: 0.12 });
  set(0); return { label };
})();

// ---- three ways: the words that pass choose what the stage shows, and each time it is pressed once
(function ways() {
  const st = $('#stage'), ws = $$('.way'), vo = $('#voice'); let h = 0, h2 = 0, at = -1;
  vo.innerHTML = '<i></i>'.repeat(27); const bars = $$('i', vo);
  $('#dial').innerHTML = Array.from({ length: 40 }, (_, i) => `<path d="M100 8v14" transform="rotate(${i * 9} 100 100)"/>`).join('');
  const hit = () => { clearTimeout(h); clearInterval(h2); st.classList.remove('hit'); bars.forEach((b) => b.style.setProperty('--h', 0.06));
    h = setTimeout(() => { st.classList.add('hit'); if (at === 1 && !calm && !lite) { let n = 0; h2 = setInterval(() => { n++; bars.forEach((b, i) => b.style.setProperty('--h', n > 9 ? 0.06 : (0.12 + Math.abs(Math.sin(i * 1.7 + n * 2.1) * Math.cos((i - 13) * 0.1)) * 0.88).toFixed(2))); if (n > 9) clearInterval(h2); }, 90); } h = setTimeout(() => { if (lite) return; st.classList.remove('hit'); h = setTimeout(hit, 900); }, 1900); }, 420); };
  const pick = (i) => { if (i === at) return; at = i; st.dataset.w = i; ws.forEach((w, k) => w.classList.toggle('on', k === i)); hit(); };
  let own = 0, turn = 0; ws.forEach((w, i) => (w.onclick = () => { own = 1; pick(i); }));
  if (matchMedia('(hover:hover)').matches) ws.forEach((w, i) => (w.onmouseenter = () => { own = 1; pick(i); }));
  seen(st, (x) => { clearInterval(turn); if (x && !calm) turn = setInterval(() => { if (!own && !lite) pick((at + 1) % 3); }, 4200); }, { threshold: 0.3 });
  seen(st, (x) => { if (!x) { clearTimeout(h); clearInterval(h2); } else { if (at < 0) pick(0); else hit(); } }, { threshold: 0.1 });
})();

// ---- the mixer: every sound has its switch
(function mixer() {
  const desk = $('#desk');
  $$('.lane[data-s]', desk).forEach((l) => {
    const s = Number(l.dataset.s), h = Number(l.dataset.h), n = 240; let d = '', b = $('button', l);
    for (let i = 0; i < n; i++) { const g = Math.max(0, Math.sin(i * 0.05 * (1 + s % 3 * 0.3) + s) * 0.6 + Math.sin(i * 0.013 * (s % 5 + 1) + s * 2) * 0.55), r = Math.abs(Math.sin(i * 12.9898 + s * 78.233) * 43758.5453) % 1, a = Math.max(1.6, (s === 3 ? 0.35 + g * 0.65 : g) * (0.35 + r * 0.65) * h * 46); d += `M${i * 5} ${50 - a}h2.6v${a * 2}h-2.6z`; }
    $('.wave', l).innerHTML = `<svg viewBox="0 0 ${n * 5} 100" preserveAspectRatio="none"><path d="${d}"/></svg>`;
    const show = () => { const on = b.getAttribute('aria-checked') === 'true'; if (on) delete l.dataset.off; else l.dataset.off = 1; }; show();
    b.onclick = () => { b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')); show(); };
  });
  let a = null; const run = (x) => { if (a) { a.cancel(); a = null; } if (!x || calm || lite) return; const hd = $('.head', desk), w = (desk.clientWidth - Math.abs(hd.offsetLeft + (lang === 'ar' ? hd.offsetWidth - desk.clientWidth : 0))) * (lang === 'ar' ? -1 : 1); a = hd.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${w}px)` }], { duration: 13000, iterations: Infinity }); };
  seen(desk, run); onLite.push(() => run(false));
})();

// ---- one link that works, and who it opens for
(function send() {
  const b = $('#link'), box = $('#crowd'), vis = $('#vis'), N = innerWidth > 860 ? 104 : 52, me = innerWidth > 860 ? 38 : 19, cols = innerWidth > 860 ? 26 : 13; let url = location.origin + '/explore';
  $('#lnk').textContent = url.replace(/^https?:\/\//, '');
  fetch('/api/s/explore').then((r) => r.json()).then((r) => { const p = (r.posts || [])[0]; if (p) { url = location.origin + '/p/' + p.id; $('#lnk').textContent = url.replace(/^https?:\/\//, ''); } }).catch(() => {});
  b.onclick = async () => { try { await navigator.clipboard.writeText(url); } catch (e) { return; } b.classList.add('did'); b.setAttribute('aria-label', L('cpd')); clearTimeout(b.tm); b.tm = setTimeout(() => { b.classList.remove('did'); b.setAttribute('aria-label', L('cp')); }, 1700); };
  const C = ['#d9dade', '#8fb3c9', '#d99a6a', '#a9b98f', '#c9a3b0', '#8d95a6'];
  box.innerHTML = Array.from({ length: N }, (_, i) => { const d = Math.hypot(i % cols - me % cols, Math.floor(i / cols) - Math.floor(me / cols)); return `<i class="${i === me ? 'me' : ''}" style="--d:${Math.round(d * 26)};--c:${C[(i * 7 + (i >> 2)) % C.length]}"></i>`; }).join('');
  const dots = $$('i', box), can = (v, i) => v === 0 || (v === 1 && (i * 37) % 11 === 3) || (v === 2 && (i * 29) % 4 === 1);
  const pick = (t) => { $$('button', vis).forEach((x) => { x.setAttribute('aria-checked', String(x === t)); x.tabIndex = x === t ? 0 : -1; }); inkTo(vis, t); const v = Number(t.dataset.v); dots.forEach((x, i) => x.classList.toggle('on', can(v, i))); };
  vis.onclick = (e) => { const t = e.target.closest('button'); if (t) pick(t); };
  vis.onkeydown = (e) => { const l = $$('button', vis), i = l.indexOf(document.activeElement), d = { ArrowLeft: lang === 'ar' ? 1 : -1, ArrowRight: lang === 'ar' ? -1 : 1 }[e.key]; if (i < 0 || !d) return; e.preventDefault(); const t = l[(i + d + l.length) % l.length]; t.focus(); pick(t); };
  let did = false; seen(box, (x) => { if (x && !did) { did = true; pick($('button', vis)); } });
})();

// ---- numbers whose digits turn into place
(function numbers() {
  const box = $('.nums'); if (calm || lite) return;
  $$('dd', box).forEach((d) => { const n = d.dataset.n, sm = $('small', d); d.setAttribute('aria-label', d.textContent); const w = document.createElement('span'); w.setAttribute('aria-hidden', 'true'); w.innerHTML = [...n].map((c, k) => `<span class="dg"><i style="--k:${n.length - 1 - k}">${Array.from({ length: 10 }, (_, i) => `<b>${i}</b>`).join('')}</i></span>`).join(''); d.textContent = ''; d.append(w); if (sm) d.append(sm); });
  let did = false; seen(box, (x) => { if (!x || did) return; did = true; $$('dd', box).forEach((d) => $$('.dg i', d).forEach((i, k) => { i.style.transform = `translateY(${-10 * Number(d.dataset.n[k])}%)`; })); }, { threshold: 0.3 });
})();

// ---- games: big outlined names passing in two rows, our mark between them
{ const mk = '<svg viewBox="0 0 256 256"><use href="#qlogo" fill="currentColor"/></svg>', row = (l) => { const h = l.map((g) => `<span>${esc(g)}</span>${mk}`).join(''); return h + h; };
  $('#tk1').innerHTML = row(GAMES.slice(0, 10)); $('#tk2').innerHTML = row(GAMES.slice(10)); seen($('#games'), (x) => $('#games').classList.toggle('on', x), { threshold: 0 }); }
const tall = $('.tall'), morph = $('.tall-s');
function onScroll() {
  const vh = innerHeight, max = document.documentElement.scrollHeight - vh; nav.style.setProperty('--s', clamp(scrollY / Math.max(1, max)).toFixed(4));
  if (lite) return; const r = tall.getBoundingClientRect(); if (r.top < vh && r.bottom > 0) morph.style.setProperty('--q', ease(clamp((-r.top - vh * 0.12) / Math.max(1, (r.height - vh) * 0.7))).toFixed(4));
}
let tick = false; addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; onScroll(); }); } }, { passive: true });
addEventListener('resize', () => { onScroll(); inkTo($('#vis'), $('#vis [aria-checked=true]')); });

// the words of the tall clip light up as they are said
(function words() { const ws = $$('.cap span'); let i = 0, h = 0; seen(tall, (x) => { clearInterval(h); if (x && !calm && !lite) h = setInterval(() => { ws.forEach((w, k) => w.classList.toggle('on', k === i % 5)); i++; }, 480); }, { threshold: 0 }); })();
seen($('.tape.full'), (x) => { if (x) $('.tape.full').classList.add('in'); }, { threshold: 0.6 });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { inkTo($('#vis'), $('#vis [aria-checked=true]')); });

render(); onScroll(); download(); phoneApp();
