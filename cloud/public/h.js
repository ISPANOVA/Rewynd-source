// Qumrh home: the words in both languages, the button that winds a minute back, the pictures of the app, the questions.
'use strict';
window.__h = 1; // the page script runs (index.html shows everything after a while if it did not)
const T = {
  ar: {
    skip: 'انتقل للمحتوى', menu: 'القائمة', n_app: 'البرنامج', n_pro: 'الأسعار', n_ex: 'استكشف', n_ex2: 'استكشف اللقطات', n_faq: 'الأسئلة', n_dl: 'تحميل', shot_alt: 'صورة من برنامج Qumrh',
    h1: 'احفظ آخر دقيقة من لعبك', lead: 'Qumrh يسجل في الخلفية وأنت تلعب. صارت لحظة حلوة؟ اضغط Alt+F10 وتلقاها محفوظة.',
    topc: 'أرسل الرابط لكمبيوترك', topc_d: 'تم نسخ الرابط', dl: 'تحميل للويندوز', dl_ms: 'حمّله من Microsoft Store', ph: 'للآيفون والأندرويد', ph_s: 'قريبًا', ph_i: 'حمّله من App Store', ph_a: 'حمّله من Google Play',
    save: 'احفظ آخر دقيقة', kept: 'انحفظت آخر دقيقة', tabs: 'أجزاء البرنامج',
    a1: 'المكتبة', a1_h: 'كل لقطاتك مرتبة لوحدها', a1_s: 'حسب اليوم واللعبة، وكلها على جهازك.',
    a2: 'الصوت', a2_h: 'كل صوت في مسار لوحده', a2_s: 'اخفض صوت اللعبة أو احذف الميكروفون، والباقي مثل ما هو.',
    a3: 'الترجمة', a3_h: 'كلامك مكتوب على الفيديو', a3_s: 'بالعربي أو الإنجليزي، ويشتغل على جهازك بدون إنترنت.',
    a4: 'الطولي', a4_h: 'فيديو طولي من نفس اللقطة', a4_s: 'حرّك الإطار على المكان المهم، واحفظ.',
    a5: 'المشاركة', a5_h: 'رابط واحد ويشتغل في أي محادثة', a5_s: 'واتساب أو Discord، وأنت تختار مين يشوفها.',
    ph_t: 'هاتفك صار زر الحفظ', ph_p: 'احفظ من بعيد، وشوف لقطات كمبيوترك وشاركها من هاتفك.',
    pr_t: 'مجاني، وبدون إعلانات', pr_f: 'المجاني', r_f0: 'مجاني دائمًا', f_1: 'تسجيل حتى 1080p و60 إطار', f_2: 'يحتفظ بآخر 20 دقيقة', f_3: 'المحرر كامل، مع الترجمة', f_4: 'نشر بجودة 720p',
    r_p0: '1.19$ بالشهر', p_1: 'تسجيل حتى 4K و120 إطار وأكثر', p_2: 'يحتفظ بآخر ساعة', p_3: '100 جيجابايت سحابة، وروابط ما تنتهي', p_4: 'نشر حتى 4K وبدون علامة Qumrh', r_p1: 'أو 13.99$ بالسنة. تدفع بعملة بلدك من Microsoft Store.',
    faq_t: 'أسئلة', f_priv: 'الخصوصية', f_terms: 'الشروط', f_del: 'حذف الحساب',
    faq: [
      ['هل يبطّئ اللعبة؟', 'التسجيل يشتغل على كرت الشاشة، والحفظ المؤقت على القرص وليس على الرام.'],
      ['يشتغل مع أي لعبة؟', 'نعم. يتعرّف على ألعابك لوحده، مثل VALORANT وFortnite وMinecraft وEA SPORTS FC. ولو لعبتك غير موجودة في القائمة، تضيفها بضغطة.'],
      ['أقدر أحفظ بصوتي؟', 'نعم. شغّل الأمر الصوتي من الإعدادات، وقل «ريويند» وأنت تلعب. يشتغل على جهازك بدون إنترنت.'],
      ['هل لازم حساب؟', 'نعم، حساب واحد مجاني: Google أو Discord أو اسم مستخدم وكلمة مرور. لقطاتك تبقى على جهازك، وأنت تقرر ماذا تنشر.'],
      ['لماذا التحميل من Microsoft Store؟', 'البرنامج موقّع من Microsoft، والتحديثات تنزل لوحدها. والدفع في Pro يتم من حسابك في Microsoft، وبيانات بطاقتك لا تصل إلينا.'],
      ['أقدر أنقل لقطاتي القديمة؟', 'نعم. Qumrh يبحث عنها في مجلد الفيديوهات وينسخها إلى مكتبتك مرتبة حسب اللعبة، والأصلية تبقى في مكانها.'],
      ['على أي أجهزة يشتغل؟', 'ويندوز 10 و11، وبالعربي والإنجليزي.'],
    ],
  },
  en: {
    skip: 'Skip to content', menu: 'Menu', n_app: 'The app', n_pro: 'Pricing', n_ex: 'Explore', n_ex2: 'Explore clips', n_faq: 'Questions', n_dl: 'Download', shot_alt: 'A picture of the Qumrh app',
    h1: 'Save the last minute of your game', lead: 'Qumrh records in the background while you play. Something great just happened? Press Alt+F10 and it is saved.',
    topc: 'Send the link to your PC', topc_d: 'Link copied', dl: 'Download for Windows', dl_ms: 'Get it from Microsoft Store', ph: 'iPhone and Android', ph_s: 'Soon', ph_i: 'Get it on the App Store', ph_a: 'Get it on Google Play',
    save: 'Save the last minute', kept: 'Last minute saved', tabs: 'Parts of the app',
    a1: 'Library', a1_h: 'Your clips sort themselves', a1_s: 'By day and by game, all on your own PC.',
    a2: 'Sound', a2_h: 'Every sound on its own track', a2_s: 'Turn the game down or take your mic out. The rest stays as it was.',
    a3: 'Captions', a3_h: 'Your words, written on the video', a3_s: 'In Arabic or English, made on your PC with no internet.',
    a4: 'Vertical', a4_h: 'A vertical video from the same clip', a4_s: 'Move the frame to what matters, and save.',
    a5: 'Sharing', a5_h: 'One link that plays in any chat', a5_s: 'WhatsApp or Discord, and you choose who sees it.',
    ph_t: 'Your phone is now the save button', ph_p: 'Save from across the room, and watch and share your PC’s clips from your phone.',
    pr_t: 'Free, with no ads', pr_f: 'Free', r_f0: 'Free for good', f_1: 'Record up to 1080p at 60 fps', f_2: 'Keeps the last 20 minutes', f_3: 'The whole editor, captions included', f_4: 'Post in 720p',
    r_p0: '$1.19 a month', p_1: 'Record up to 4K, at 120 fps and more', p_2: 'Keeps the last hour', p_3: '100 GB of cloud, and links that never expire', p_4: 'Post up to 4K, without the Qumrh mark', r_p1: 'Or $13.99 a year. You pay in your own currency through the Microsoft Store.',
    faq_t: 'Questions', f_priv: 'Privacy', f_terms: 'Terms', f_del: 'Delete account',
    faq: [
      ['Will it slow my game?', 'Recording runs on the graphics card, and the replay buffer is kept on disk, not in RAM.'],
      ['Does it work with any game?', 'Yes. It finds your games by itself, such as VALORANT, Fortnite, Minecraft and EA SPORTS FC. If yours is not on the list, add it in one click.'],
      ['Can I save with my voice?', 'Yes. Turn on the voice command in Settings and say “Rewind” while you play. It runs on your PC with no internet.'],
      ['Do I need an account?', 'Yes, one free account: Google, Discord, or a username and password. Your clips stay on your PC and you decide what to post.'],
      ['Why the Microsoft Store?', 'The app is signed by Microsoft and updates by itself. Pro is paid through your Microsoft account, and your card details never reach us.'],
      ['Can I bring my old clips?', 'Yes. Qumrh looks for them in your Videos folder and copies them into your library, sorted by game. The originals stay where they are.'],
      ['What does it run on?', 'Windows 10 and 11, in Arabic and English.'],
    ],
  },
};
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], de = document.documentElement;
let lang = de.lang === 'en' ? 'en' : 'ar', latest = null;
const L = (k) => (T[lang][k] != null ? T[lang][k] : T.en[k] != null ? T.en[k] : ''); // no ?? : older browsers could not read the whole file
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ua = navigator.userAgent, hand = /android|iphone|ipod|ipad/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1), still = () => de.classList.contains('lite') || matchMedia('(prefers-reduced-motion:reduce)').matches;

function render() {
  de.lang = lang; de.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = lang === 'ar' ? 'Qumrh — برنامج تصوير الألعاب وتسجيل الشاشة مجانًا للكمبيوتر' : 'Qumrh — Free Game Clipping & Screen Recorder for Windows PC';
  $$('[data-t]').forEach((el) => { const v = L(el.dataset.t); if (v) el.textContent = v; });
  $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية'; $('#burger').setAttribute('aria-label', L('menu')); $('#save').setAttribute('aria-label', L('save')); $('#tabs').setAttribute('aria-label', L('tabs'));
  $$('[data-shot]').forEach((i) => { const u = `/shots/${i.dataset.shot}-${lang}.webp?v=9`; if (i.getAttribute('src') !== u) i.src = u; i.alt = L('shot_alt'); });
  $$('[data-page]').forEach((a) => (a.href = `/${a.dataset.page}#${lang}`));
  $('#faqs').innerHTML = L('faq').map(([q, a]) => `<details class="q"><summary><span>${esc(q)}</span><i class="pl"></i></summary><div class="ans"><div>${esc(a)}</div></div></details>`).join('');
  $$('#faqs details').forEach((d) => { $('summary', d).onclick = (e) => { e.preventDefault(); const on = !d.classList.contains('on'); if (on) d.open = true; requestAnimationFrame(() => d.classList.toggle('on', on)); if (!on) setTimeout(() => (d.open = false), 290); }; });
  showVersion(); ink();
}
// the words change where you are standing: the same part of the page stays under your eyes, and the address follows
$('#lang').onclick = () => {
  lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('lang', lang); } catch (e) {}
  const mark = $$('main > section').find((x) => x.getBoundingClientRect().bottom > innerHeight * 0.35), r = mark && mark.getBoundingClientRect(), part = r ? (innerHeight * 0.35 - r.top) / Math.max(1, r.height) : 0, top = scrollY < 4;
  if (/^\/(ar|en)$/.test(location.pathname)) history.replaceState(null, '', '/' + lang + location.hash);
  render(); if (mark && !top) { const n = mark.getBoundingClientRect(); scrollTo(0, scrollY + n.top + part * n.height - innerHeight * 0.35); }
};
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; const id = a.getAttribute('href').slice(1), el = document.getElementById(id); if (!el) return; e.preventDefault(); if (window.siteMenu) window.siteMenu(false); history.replaceState(null, '', id === 'top' ? location.pathname : '#' + id);
  const pad = el.tagName === 'SECTION' ? (parseFloat(getComputedStyle(el).paddingTop) || 0) - 120 : -110; scrollTo({ top: id === 'top' || id === 'main' || id === 'download' ? 0 : el.getBoundingClientRect().top + scrollY + Math.max(pad, -110), behavior: still() ? 'auto' : 'smooth' }); if (a.classList.contains('skip')) { el.tabIndex = -1; el.focus({ preventScroll: true }); } });

// The phone app: one button. An iPhone is taken to the App Store and an Android phone to Google Play; a computer is asked which one.
// 0 = not in that store yet: the button says «soon» and does nothing. Turn a store to 1 on the day it opens there.
const PHONE = { ios: 0, android: 0, url: { ios: 'https://apps.apple.com/app/id6855007258', android: 'https://play.google.com/store/apps/details?id=com.qumrh.app' } };
function phoneApp() {
  const me = /android/i.test(ua) ? 'android' : /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : '';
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
  const ok = latest && latest.url, ms = latest && latest.store && latest.store.url; // once Qumrh is live on the Microsoft Store, every download button goes there
  $$('a[data-dl]').forEach((b) => {
    const t = b.querySelector('[data-t^="dl"]');
    if (ms) { b.href = ms; b.rel = 'noopener'; b.classList.remove('disabled'); t.dataset.t = 'dl_ms'; t.textContent = L('dl_ms'); }
    else if (ok) { b.href = latest.url; b.classList.remove('disabled'); } else if (latest) { b.removeAttribute('href'); b.classList.add('disabled'); }
  });
  $$('a[data-dl0]').forEach((b) => { if (ms || ok) { b.href = ms || latest.url; b.rel = 'noopener'; } });
}
// someone on a phone cannot install a Windows program: the first button sends the page to their computer instead
if (hand) {
  const b = $('#topc'); b.hidden = false; $('.hero [data-dl]').hidden = true;
  b.onclick = async () => { const url = location.origin + '/'; try { if (navigator.share) { await navigator.share({ title: 'Qumrh', url }); return; } await navigator.clipboard.writeText(url); const s = $('span', b); s.textContent = L('topc_d'); setTimeout(() => (s.textContent = L('topc')), 1900); } catch (e) {} };
}

// ---- the button: sixty marks around it, one for every second. Pressed, they light up going backwards, and the minute is kept.
(function dial() {
  const box = $('#ticks'), b = $('#save'), kept = $('#kept'), NS = 'http://www.w3.org/2000/svg', ticks = []; let raf = 0, off = 0, seen = false;
  for (let i = 0; i < 60; i++) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', `M200 8v${i % 5 ? 13 : 22}`); p.setAttribute('transform', `rotate(${-i * 6} 200 200)`); box.append(p); ticks.push(p); }
  const light = (n) => ticks.forEach((t, i) => t.classList.toggle('on', i < n));
  const clear = () => { kept.classList.remove('on'); const t0 = performance.now(); const f = (t) => { const k = Math.min(1, (t - t0) / 500); light(Math.round(60 * (1 - k))); if (k < 1) raf = requestAnimationFrame(f); }; cancelAnimationFrame(raf); raf = requestAnimationFrame(f); };
  const save = (mine) => {
    cancelAnimationFrame(raf); clearTimeout(off); const done = () => { b.classList.remove('go'); kept.classList.add('on'); if (mine) $('#said').textContent = L('kept'); off = setTimeout(still() ? () => { kept.classList.remove('on'); light(0); } : clear, 3600); };
    if (still()) { light(60); return done(); }
    kept.classList.remove('on'); b.classList.add('go'); const t0 = performance.now(), D = 950; // quick at first, then it settles on the minute
    const f = (t) => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); light(Math.ceil(60 * e)); if (k < 1) raf = requestAnimationFrame(f); else done(); }; raf = requestAnimationFrame(f);
  };
  b.onclick = () => { seen = true; save(true); };
  addEventListener('keydown', (e) => { if (e.altKey && e.key === 'F10') { e.preventDefault(); seen = true; b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 160); save(true); } });
  setTimeout(() => { if (!seen && !document.hidden && scrollY < 200) save(false); }, 1100); // once by itself, so it is clear what it does
})();

// ---- the app's pictures
const TABS = { lib: 'a1', 'ed-audio': 'a2', 'ed-caps': 'a3', 'ed-vertical': 'a4', share: 'a5' };
function ink() { const on = $('#tabs [aria-selected=true]'), i = $('#tabs .mk'); i.style.width = on.offsetWidth + 'px'; i.style.setProperty('--x', on.offsetLeft + 'px'); }
(function tabs() {
  const box = $('#tabs'), bs = $$('button', box), shot = $('#shot'), img = $('img', shot);
  const pick = (b) => {
    bs.forEach((x) => { x.setAttribute('aria-selected', String(x === b)); x.tabIndex = x === b ? 0 : -1; }); ink(); if (box.scrollWidth > box.clientWidth) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
    const k = b.dataset.k, t = TABS[k]; $('#ah').dataset.t = t + '_h'; $('#ap').dataset.t = t + '_s'; $('#ah').textContent = L(t + '_h'); $('#ap').textContent = L(t + '_s');
    img.dataset.shot = k; const u = `/shots/${k}-${lang}.webp?v=9`, n = new Image(); shot.classList.add('sw'); n.onload = n.onerror = () => { if (img.dataset.shot !== k) return; img.src = u; shot.dataset.k = k; requestAnimationFrame(() => shot.classList.remove('sw')); }; n.src = u;
  };
  bs.forEach((b, i) => { b.tabIndex = i ? -1 : 0; b.onclick = () => pick(b); });
  box.onkeydown = (e) => { const i = bs.indexOf(document.activeElement), d = { ArrowLeft: lang === 'ar' ? 1 : -1, ArrowRight: lang === 'ar' ? -1 : 1 }[e.key]; if (i < 0 || !d) return; e.preventDefault(); const b = bs[(i + d + bs.length) % bs.length]; b.focus(); pick(b); };
  addEventListener('resize', ink); if (document.fonts && document.fonts.ready) document.fonts.ready.then(ink);
})();

render(); download(); phoneApp();
