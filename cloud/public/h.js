// Qumrh home: the words in both languages, the night you drive through, the small editor, the planet of screens, and the way back to the start.
'use strict';
window.__h = 1; // the page script runs (index.html shows everything after a while if it did not)
const T = {
  ar: {
    skip: 'انتقل للمحتوى', menu: 'القائمة', n_app: 'البرنامج', n_pro: 'الأسعار', n_ex: 'استكشف', n_ex2: 'استكشف اللقطات', n_faq: 'الأسئلة', n_dl: 'تحميل', shot_alt: 'مكتبة اللقطات في برنامج Qumrh',
    h1a: 'كل لحظة', h1b: 'ترجع لك', lead: 'Qumrh يسجل لعبك في الخلفية وأنت تلعب. حصلت لحظة حلوة؟ ضغطة واحدة ترجّعها لك محفوظة.',
    topc: 'أرسل الرابط لكمبيوترك', topc_d: 'تم نسخ الرابط', dl: 'تحميل للويندوز', dl_ms: 'حمّله من Microsoft Store', ph: 'للآيفون والأندرويد', ph_s: 'قريبًا', ph_i: 'حمّله من App Store', ph_a: 'حمّله من Google Play',
    moon: 'رجّع آخر لحظة', mo_on: 'شغّل الحركة كاملة', mo_off: 'إيقاف الحركة', mo_on2: 'تشغيل الحركة', try: 'اضغط القمر، أو', try_t: 'اضغط القمر',  drive: 'حرّك الماوس، أنت السائق', drive_t: 'اسحب بإصبعك، أنت السائق', hud_rw: 'يرجع الوقت', hud_you: 'هذه لقطتك', kept: 'تم حفظ لقطتك', get: 'نزّلها', toedit: 'عدّلها',
    w_save: 'احفظ', s1_t: 'بضغطة', s1_p: 'Alt+F10 يحفظ آخر دقيقة. وتقدر تحفظ آخر 5 أو 10 دقائق.', s2_w: 'ريويند', s2_t: 'بصوتك', s2_p: 'قل «ريويند» ويدك على اللعبة.', s3_t: 'من هاتفك', s3_p: 'هاتفك يكون زر الحفظ، وعليه كل لقطاتك.',
    w_edit: 'عدّل', e_p: 'هذا محرر البرنامج بشكل مصغّر. اسحب الخط الأصفر، وجرّب الأزرار.', e_tools: 'أدوات التعديل', e_cap: 'ترجمة', e_fx: 'تأثير اللحظة', e_ver: 'فيديو طولي', e_play: 'تشغيل أو إيقاف', e_head: 'مكان التشغيل', l_game: 'اللعبة', l_chat: 'أصحابك', l_mic: 'صوتك', c_1: 'لا لا لا…', c_2: 'فوق القمر', c_3: 'أسطورية', fx_n: 'اهتزاز وتقريب',
    w_share: 'شارك', sh_p: 'رابط واحد يشتغل داخل واتساب وDiscord، بدون حساب وبدون برنامج. وأنت تختار من يشاهد.', a_who: 'من يشاهد اللقطة', a_all: 'للجميع', a_fol: 'المتابعين', a_link: 'اللي معه الرابط', a_me: 'أنا فقط', sh_ex: 'تصفّح لقطات الناس',
    ap_t: 'وكل لقطاتك مرتبة تلقائيًا', fa_1: '<b>خفيف</b>التسجيل على كرت الشاشة، والحفظ المؤقت على القرص وليس على الرام.', fa_2: '<b>مع أي لعبة</b>يتعرّف على ألعابك تلقائيًا، ولو لعبتك جديدة تضيفها بضغطة.', fa_3: '<b>على جهازك</b>لقطاتك تبقى عندك، وتنشر منها اللي تختاره فقط.',
    w_free: 'مجاني', pr_p: 'بدون إعلانات، وبدون وقت محدد.', f_1: 'تسجيل حتى 1080p و60 إطار', f_2: 'يحتفظ بآخر 20 دقيقة', f_3: 'المحرر كامل، مع الترجمة', f_4: 'نشر بجودة 720p',
    r_p0: '1.19$', r_per: 'بالشهر', p_1: 'تسجيل حتى 4K و120 إطار وأكثر', p_2: 'يحتفظ بآخر ساعة', p_3: '100 جيجابايت سحابة، وروابط ما تنتهي', p_4: 'نشر حتى 4K وبدون علامة Qumrh', r_p1: 'أو 13.99$ بالسنة. تدفع بعملة بلدك من Microsoft Store.',
    fin_a: 'فاتك', fin_b: 'شيء؟', fin_p: 'اضغط، وترجع الصفحة كلها من أولها.', fin_l: 'رجّع الصفحة من أولها',
    faq_t: 'أسئلة', f_priv: 'الخصوصية', f_terms: 'الشروط', f_del: 'حذف الحساب',
    faq: [
      ['يبطّئ اللعبة؟', 'التسجيل يشتغل على كرت الشاشة، والحفظ المؤقت على القرص وليس على الرام.'],
      ['يشتغل مع أي لعبة؟', 'نعم. يتعرّف على ألعابك تلقائيًا، مثل VALORANT وFortnite وMinecraft وEA SPORTS FC. ولو ما وجدت لعبتك في القائمة، تضيفها بضغطة.'],
      ['أقدر أحفظ بصوتي؟', 'نعم. شغّل الأمر الصوتي من الإعدادات، وقل «ريويند» وأنت تلعب. يشتغل على جهازك بدون إنترنت.'],
      ['لماذا التحميل من Microsoft Store؟', 'البرنامج موقّع من Microsoft، والتحديثات تنزل تلقائيًا. والدفع في Pro يتم من حسابك في Microsoft، وبيانات بطاقتك لا تصل إلينا.'],
      ['أقدر أنقل لقطاتي القديمة؟', 'نعم. Qumrh يبحث عنها في مجلد الفيديوهات وينسخها إلى مكتبتك مرتبة حسب اللعبة، والأصلية تبقى في مكانها.'],
    ],
  },
  en: {
    skip: 'Skip to content', menu: 'Menu', n_app: 'The app', n_pro: 'Pricing', n_ex: 'Explore', n_ex2: 'Explore clips', n_faq: 'Questions', n_dl: 'Download', shot_alt: 'The clip library in the Qumrh app',
    h1a: 'Run it', h1b: 'back', lead: 'Qumrh records in the background while you play. Something great just happened? One press brings it back, saved.',
    topc: 'Send the link to your PC', topc_d: 'Link copied', dl: 'Download for Windows', dl_ms: 'Get it from Microsoft Store', ph: 'iPhone and Android', ph_s: 'Soon', ph_i: 'Get it on the App Store', ph_a: 'Get it on Google Play',
    moon: 'Run the last moment back', mo_on: 'Turn on full motion', mo_off: 'Stop the motion', mo_on2: 'Turn on the motion', try: 'Press the moon, or', try_t: 'Press the moon', drive: 'Move your mouse, you are driving', drive_t: 'Drag your finger, you are driving', hud_rw: 'Going back', hud_you: 'This is your clip', kept: 'Your clip is saved', get: 'Download it', toedit: 'Edit it',
    w_save: 'Save', s1_t: 'With a key', s1_p: 'Alt+F10 keeps the last minute. Or the last 5 or 10.', s2_w: 'Rewind', s2_t: 'With your voice', s2_p: 'Say “Rewind” and keep your hands on the game.', s3_t: 'From your phone', s3_p: 'It turns into the save button, with all your clips in it.',
    w_edit: 'Edit', e_p: 'This is a small version of the app’s editor. Drag the yellow line and try the switches.', e_tools: 'Editing tools', e_cap: 'Captions', e_fx: 'Moment effect', e_ver: 'Vertical video', e_play: 'Play or pause', e_head: 'Playhead', l_game: 'Game', l_chat: 'Friends', l_mic: 'You', c_1: 'no no no…', c_2: 'over the moon', c_3: 'unreal', fx_n: 'Shake and zoom',
    w_share: 'Share', sh_p: 'One link that plays right inside WhatsApp and Discord, with no account and no app. You choose who sees it.', a_who: 'Who can see the clip', a_all: 'Everyone', a_fol: 'Followers', a_link: 'With the link', a_me: 'Only me', sh_ex: 'See what people posted',
    ap_t: 'And your clips sort themselves', fa_1: '<b>Light</b>Recording runs on the graphics card, and the replay buffer is kept on disk, not in RAM.', fa_2: '<b>Any game</b>It finds your games by itself. If yours is new, add it in one click.', fa_3: '<b>On your PC</b>Your clips stay with you. Only what you choose is ever posted.',
    w_free: 'Free', pr_p: 'No ads and no time limit.', f_1: 'Record up to 1080p at 60 fps', f_2: 'Keeps the last 20 minutes', f_3: 'The whole editor, captions included', f_4: 'Post in 720p',
    r_p0: '$1.19', r_per: 'a month', p_1: 'Record up to 4K, at 120 fps and more', p_2: 'Keeps the last hour', p_3: '100 GB of cloud, and links that never expire', p_4: 'Post up to 4K, without the Qumrh mark', r_p1: 'Or $13.99 a year. You pay in your own currency through the Microsoft Store.',
    fin_a: 'Missed', fin_b: 'it?', fin_p: 'Press, and the whole page runs back to the start.', fin_l: 'Run the page back to the start',
    faq_t: 'Questions', f_priv: 'Privacy', f_terms: 'Terms', f_del: 'Delete account',
    faq: [
      ['Will it slow my game?', 'Recording runs on the graphics card, and the replay buffer is kept on disk, not in RAM.'],
      ['Does it work with any game?', 'Yes. It finds your games by itself, such as VALORANT, Fortnite, Minecraft and EA SPORTS FC. If yours is not on the list, add it in one click.'],
      ['Can I save with my voice?', 'Yes. Turn on the voice command in Settings and say “Rewind” while you play. It runs on your PC with no internet.'],
      ['Why the Microsoft Store?', 'The app is signed by Microsoft and updates by itself. Pro is paid through your Microsoft account, and your card details never reach us.'],
      ['Can I bring my old clips?', 'Yes. Qumrh looks for them in your Videos folder and copies them into your library, sorted by game. The originals stay where they are.'],
    ],
  },
};
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], de = document.documentElement;
let lang = de.lang === 'en' ? 'en' : 'ar', latest = null;
const L = (k) => (T[lang][k] != null ? T[lang][k] : T.en[k] != null ? T.en[k] : ''); // no ?? : older browsers could not read the whole file
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (a, b, x) => Math.min(b, Math.max(a, x));
const ua = navigator.userAgent, hand = /android|iphone|ipod|ipad/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1), lite = () => de.classList.contains('lite'), calm = () => de.classList.contains('calm'), still = () => lite() || calm(); // calm: motion is off in the system, so nothing big moves by itself
const seen = (el, f, o) => { const io = new IntersectionObserver((es) => es.forEach((e) => f(e.isIntersecting, e)), o || {}); io.observe(el); return io; };
const draws = []; // what has to be written again when the language changes

function render() {
  de.lang = lang; de.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = lang === 'ar' ? 'Qumrh — برنامج تصوير الألعاب وتسجيل الشاشة مجانًا للكمبيوتر' : 'Qumrh — Free Game Clipping & Screen Recorder for Windows PC';
  $$('[data-t]').forEach((el) => { const v = L(el.dataset.t); if (v) el.textContent = v; }); $$('[data-th]').forEach((el) => { const v = L(el.dataset.th); if (v) el.innerHTML = v; });
  $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية';
  [['#burger', 'menu'], ['#moon', 'moon'], ['#tog', 'e_tools'], ['#pp', 'e_play'], ['#head', 'e_head'], ['#aud', 'a_who'], ['#rew', 'fin_l']].forEach(([s, k]) => $(s).setAttribute('aria-label', L(k)));
  $$('[data-shot]').forEach((i) => { const u = `/shots/${i.dataset.shot}-${lang}.webp?v=10`; if (i.getAttribute('src') !== u) i.src = u; i.alt = L('shot_alt'); });
  $$('[data-pic]').forEach((i) => { const u = `/m/${i.dataset.pic}-${lang}.webp`; if (i.getAttribute('src') !== u) i.src = u; });
  $$('[data-page]').forEach((a) => (a.href = `/${a.dataset.page}#${lang}`));
  $('#faqs').innerHTML = L('faq').map(([q, a]) => `<details class="q"><summary><span>${esc(q)}</span><i class="pl"></i></summary><div class="ans"><div>${esc(a)}</div></div></details>`).join('');
  $$('#faqs details').forEach((d) => { $('summary', d).onclick = (e) => { e.preventDefault(); const on = !d.classList.contains('on'); if (on) d.open = true; requestAnimationFrame(() => d.classList.toggle('on', on)); if (!on) setTimeout(() => (d.open = false), 290); }; });
  showVersion(); draws.forEach((f) => f());
}
// the words change where you are standing: the same part of the page stays under your eyes, and the address follows
$('#lang').onclick = () => {
  lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('lang', lang); } catch (e) {}
  const mark = $$('main > *').find((x) => x.getBoundingClientRect().bottom > innerHeight * 0.35), r = mark && mark.getBoundingClientRect(), part = r ? (innerHeight * 0.35 - r.top) / Math.max(1, r.height) : 0, top = scrollY < 4;
  if (/^\/(ar|en)$/.test(location.pathname)) history.replaceState(null, '', '/' + lang + location.hash);
  render(); if (mark && !top) { const n = mark.getBoundingClientRect(); scrollTo(0, scrollY + n.top + part * n.height - innerHeight * 0.35); }
};
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; const id = a.getAttribute('href').slice(1), el = document.getElementById(id); if (!el) return; e.preventDefault(); if (window.siteMenu) window.siteMenu(false); history.replaceState(null, '', id === 'top' ? location.pathname : '#' + id);
  const y = id === 'top' || id === 'main' || id === 'download' ? 0 : el.getBoundingClientRect().top + scrollY + (id === 'save' ? 0 : id === 'pro' || id === 'faq' || id === 'app' ? (parseFloat(getComputedStyle(el).paddingTop) || 0) - 120 : id === 'edit' ? (parseFloat(getComputedStyle(el).paddingTop) || 0) - 100 : 0); scrollTo({ top: y, behavior: still() ? 'auto' : 'smooth' }); if (a.classList.contains('skip')) { el.tabIndex = -1; el.focus({ preventScroll: true }); } });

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
  const b = $('#topc'), c = b.cloneNode(true); c.removeAttribute('id'); c.classList.add('ink'); $('.fin-b').append(c); $$('.hero [data-dl],.fin [data-dl]').forEach((x) => (x.hidden = true));
  [b, c].forEach((x) => { x.hidden = false; x.onclick = async () => { const url = location.origin + '/'; try { if (navigator.share) { await navigator.share({ title: 'Qumrh', url }); return; } await navigator.clipboard.writeText(url); const s = $('span', x); s.textContent = L('topc_d'); setTimeout(() => (s.textContent = L('topc')), 1900); } catch (e) {} }; });
}

// ---- the bar: clear over the night, a black plate after it
const nav = $('#nav'), run = $('#top'), hero = $('#hero'); let night = null, prog = 0;
function onScroll() { const h = run.offsetHeight - innerHeight, flat = h < 40; prog = flat ? 0 : clamp(0, 1, scrollY / h); nav.classList.toggle('on', scrollY > (flat ? innerHeight * 0.3 : h * 0.45)); if (night) night.scroll(prog); const out = clamp(0, 1, prog * 2.2); hero.style.setProperty('--go', out); $('#h1').style.opacity = 1 - clamp(0, 1, prog * 1.9 - 0.25); $('.dock', hero).style.opacity = prog ? 1 - clamp(0, 1, prog * 4) : ''; $('.dock', hero).style.visibility = prog > 0.28 ? 'hidden' : ''; }
addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);

// ---- all of the motion, or calm: one button in the first screen for those whose system has it off, one at the foot for everybody
const moved = [];
function paintMotion() { const b = $('#mo2'); b.dataset.t = calm() ? 'mo_on2' : 'mo_off'; b.textContent = L(b.dataset.t); b.hidden = lite(); }
function motion(full) { try { localStorage.setItem('motion', full ? 'full' : 'calm'); } catch (e) {} de.classList.toggle('calm', !full); paintMotion(); onScroll(); moved.forEach((f) => f(full)); }
$('#mo').onclick = () => motion(true); $('#mo2').onclick = () => motion(calm()); draws.push(paintMotion);

// ---- the clip: first a ready one; the moment you save your own, every screen on the page shows yours
const CLIP = '/m/night.mp4', LEN = 6.97; let mine = null, track = null;
const clips = () => $$('video[data-clip]');
function setClip(blob) { if (mine) URL.revokeObjectURL(mine); mine = URL.createObjectURL(blob); const ext = /mp4/.test(blob.type) ? 'mp4' : 'webm'; [...clips(), $('#keepv')].forEach((v) => { const on = !v.paused || v.id === 'keepv'; v.onerror = () => { v.onerror = null; v.src = CLIP; }; v.src = mine; if (on) v.play().catch(() => {}); }); const d = $('#keepd'); d.href = mine; d.download = 'qumrh-clip.' + ext; }

// ---- the first screen
(function first() {
  const moon = $('#moon'), side = $('#side'), keep = $('#keep'), tryB = $('#try'), hud = $('#hud'), word = $('.hud-l b', hud), dot = $('.hud-l i', hud), tc = $('#tc'), sky = $('#sky'), kv = $('#keepv'); let snap = false, busy = false, told = false;
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s % 1) * 10)}`;
  const hint = (k) => { const e = $('#tryt'); e.dataset.t = k; e.textContent = L(k); tryB.classList.toggle('drv', k.indexOf('drive') === 0); };
  const say = (k, red) => { word.dataset.t = k; word.textContent = L(k); dot.hidden = !red; };
  const begin = () => { busy = true; hero.classList.add('busy'); moon.classList.remove('ask'); keep.hidden = true; say('hud_rw', false); tc.hidden = false; told = true; };
  const done = () => { busy = false; hero.classList.remove('busy'); tryB.hidden = true; keep.hidden = false; $('#said').textContent = L('kept'); if (!kv.getAttribute('src')) kv.src = mine || CLIP; if (!lite()) kv.play().catch(() => {}); };
  // the picture of the moment shrinks into the card where it is kept
  const fly = (cv) => {
    const c = document.createElement('canvas'), r = hero.getBoundingClientRect(); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); c.className = 'fly'; c.style.width = r.width + 'px'; c.style.height = r.height + 'px'; hero.append(c);
    const k = kv.getBoundingClientRect(), s = k.width / r.width, sy = k.height / r.height, m = Math.max(s, sy); kv.style.visibility = 'hidden';
    c.animate([{ transform: 'none', borderRadius: '0px' }, { transform: `translate(${k.left - r.left - (r.width * m - k.width) / 2}px,${k.top - r.top - (r.height * m - k.height) / 2}px) scale(${m})`, borderRadius: 40 / m + 'px' }], { duration: 720, easing: 'cubic-bezier(.77,0,.175,1)' }).onfinish = () => { kv.style.visibility = ''; c.remove(); };
  };
  const press = () => {
    tryB.classList.add('hit'); setTimeout(() => tryB.classList.remove('hit'), 180); if (busy) return;
    if (night) { night.press(); return; }
    // no live picture here: the ready clip is played instead
    const v = $('#tapev'); begin(); say('hud_you', true); tc.hidden = true; v.hidden = false; v.src = CLIP; v.onended = () => { v.hidden = true; done(); }; v.play().catch(() => { v.hidden = true; done(); });
  };
  moon.onclick = press; tryB.onclick = press; moon.onpointerenter = () => night && night.hover(1); moon.onpointerleave = () => night && night.hover(0);
  window.runBack = press;
  const on = {
    press: begin, drive: () => setTimeout(() => hint(hand ? 'try_t' : 'try'), 1400), rewind: () => {}, time: (s) => { tc.textContent = '-' + clock(Math.max(0, s)); }, replay: () => { say('hud_you', true); tc.hidden = true; },
    kept: () => { snap = true; done(); }, clip: (b) => setClip(b), track: (a) => { track = a; },
    frame: (cv) => { if (snap) { snap = false; if (!keep.hidden && innerWidth > 700) fly(cv); } },
    weak: () => { if (night) { night.show(false); night = null; } sky.classList.remove('on'); if (window.goLite) window.goLite(); },
  };
  const go = () => {
    if (lite() || !window.WebGL2RenderingContext) return; on.calm = calm(); window.ownMeter = 1;
    import('/w/night.js?v=3').then((m) => m.night(hero, on)).then((n) => {
      if (!n || lite()) return; night = window.__night = n; n.calm(calm()); moved.push((full) => night && night.calm(!full)); n.scroll(prog); n.start(); requestAnimationFrame(() => requestAnimationFrame(() => sky.classList.add('on')));
      seen(hero, (v) => night && night.show(v)); addEventListener('lite', on.weak);
      if (!told) { hint(hand ? 'drive_t' : 'drive'); setTimeout(() => hint(hand ? 'try_t' : 'try'), 5600); } setTimeout(() => { if (!told) moon.classList.add('ask'); }, calm() ? 2500 : 6800);
    }).catch((e) => { console.warn(e); });
  };
  if (document.readyState === 'complete') go(); else addEventListener('load', () => setTimeout(go, 60));
  if (hand) hint('try_t'); draws.push(() => say(word.dataset.t, !dot.hidden));
})();

// ---- احفظ: the two keys. Every press lets a clip jump out of them
(function keys() {
  const sec = $('#save'), pad = $('#pad'), reel = $('#reel'), pile = $('#pile'), N = 6; let f = 0, to = 0, raf = 0, n = 0;
  const step = () => { raf = 0; if (f === to) return; f += Math.sign(to - f); reel.style.backgroundPositionY = (f / (N - 1)) * 100 + '%'; if (f !== to) raf = setTimeout(step, to ? 14 : 24); };
  const set = (v) => { to = v; if (!raf) step(); };
  const pop = () => {
    const s = sec.getBoundingClientRect(), p = pad.getBoundingClientRect(), i = new Image(), k = n++ % 8; i.src = `/m/k${k + 1}.webp`; i.alt = ''; pile.append(i); const w = i.offsetWidth || 170, h = w * 0.5625;
    const x0 = p.left - s.left + p.width * 0.62 - w / 2, y0 = p.top - s.top + p.height * 0.3, left = n % 2, x1 = clamp(8, s.width - w - 8, left ? s.width * (0.02 + Math.random() * 0.27) : s.width * (0.66 + Math.random() * 0.3) - w * 0.3), y1 = p.top - s.top - h * 0.5 + (Math.random() - 0.75) * p.height * 0.75, r = (Math.random() - 0.5) * 34;
    const end = `translate(${x1}px,${y1}px) rotate(${r}deg)`; i.style.transform = end;
    if (!still() && i.animate) i.animate([{ transform: `translate(${x0}px,${y0}px) scale(.25) rotate(0deg)`, opacity: 0, easing: 'cubic-bezier(.16,.84,.44,1)' }, { opacity: 1, offset: 0.12 }, { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 150 - Math.random() * 90}px) scale(1.08) rotate(${r * 1.6}deg)`, offset: 0.48, easing: 'cubic-bezier(.55,.06,.68,.19)' }, { transform: end }], { duration: 880 });
    while (pile.children.length > 12) pile.firstChild.remove();
  };
  const down = () => { sec.classList.add('hit'); set(N - 1); pop(); setTimeout(() => sec.classList.remove('hit'), 90); }, up = () => set(0);
  pad.addEventListener('pointerdown', down); addEventListener('pointerup', up); addEventListener('pointercancel', up); pad.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); down(); setTimeout(up, 130); } });
  let auto = 0; seen(pad, (v) => { sec.classList.toggle('seen', v); if (v && !auto && !still()) { auto = 1; [500, 1150, 1700].forEach((t) => setTimeout(() => { down(); setTimeout(up, 130); }, t)); } }, { threshold: 0.45 });
  window.padHit = () => { down(); setTimeout(up, 130); };
})();

// ---- عدّل: the small editor
(function editor() {
  const v = $('#clip'), fr = $('#frame'), tl = $('#tl'), lanes = $('#lanes'), head = $('#head'), caps = $('#caps'), sec = $('#edit'); let t = 0, drag = false, vis = false, raf = 0, cur = '', playing = true, want = -1, asked = false;
  const CAP = [['c_1', 0.04, 0.26], ['c_2', 0.36, 0.7], ['c_3', 0.76, 0.98]], FX = [0.44, 0.6], TR = [0.524,0.524,0.524,0.524,0.524,0.524,0.524,0.525,0.525,0.397,0.406,0.416,0.426,0.434,0.445,0.455,0.464,0.475,0.487,0.496,0.508,0.52,0.532,0.543,0.483,0.462,0.441,0.425,0.425,0.441,0.458,0.471];
  const rnd = (i, s) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
  const wave = (kind) => { const n = 190; let d = ''; for (let i = 0; i < n; i++) { const k = i / n; let a = kind === 'game' ? 0.26 + 0.3 * rnd(i, 1) + 0.44 * Math.exp(-Math.pow((k - 0.3) * 9, 2)) + 0.4 * Math.exp(-Math.pow((k - 0.84) * 11, 2)) : 0; if (kind === 'chat') a = (Math.exp(-Math.pow((k - 0.16) * 14, 2)) + Math.exp(-Math.pow((k - 0.55) * 8, 2)) + Math.exp(-Math.pow((k - 0.9) * 13, 2))) * (0.3 + 0.7 * rnd(i, 2)); if (kind === 'mic') a = (Math.exp(-Math.pow((k - 0.08) * 20, 2)) + Math.exp(-Math.pow((k - 0.47) * 10, 2)) + Math.exp(-Math.pow((k - 0.74) * 15, 2))) * (0.35 + 0.65 * rnd(i, 5)); a = clamp(0.03, 1, a); const x = (i * 1000) / n, h = a * 50; d += `M${x.toFixed(1)} ${(50 - h).toFixed(1)}h3v${(h * 2).toFixed(1)}h-3z`; } return d; };
  const lane = (k) => { const d = wave(k), s = (c) => `<svg class="wv ${c}" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`; return `<div class="lane ${k}">${s('')}${s('hot')}<button class="mu" type="button" aria-pressed="true" data-l="${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.2L12 19V5L7.2 9.5z"/><path class="v" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.4a8 8 0 0 1 0 11.2"/><path class="x" d="m16 9.5 5 5m0-5-5 5"/></svg><span></span></button></div>`; };
  const film = [...Array(14)].map((_, i) => { const f = Math.round((i / 13) * 47); return `<span style="background-position:${((f % 8) / 7) * 100}% ${(Math.floor(f / 8) / 5) * 100}%"></span>`; }).join('');
  lanes.innerHTML = `<div class="lane film">${film}<b class="fxb" style="left:${FX[0] * 100}%;width:${(FX[1] - FX[0]) * 100}%"></b></div><div class="lane txt">${CAP.map(([k, a, b]) => `<b class="cpb" data-c="${k}" style="left:${a * 100}%;width:${(b - a) * 100}%"></b>`).join('')}</div>${lane('game')}${lane('chat')}${lane('mic')}`;
  draws.push(() => { $$('.cpb', lanes).forEach((b) => (b.textContent = L(b.dataset.c))); $('.fxb', lanes).textContent = L('fx_n'); $$('.mu', lanes).forEach((b) => { const n = L('l_' + b.dataset.l); $('span', b).textContent = n; b.setAttribute('aria-label', n); }); cur = ''; paint(); });
  const on = { cap: true, fx: true, ver: false }, dur = () => (v.duration && isFinite(v.duration) ? v.duration : LEN);
  const track_ = (k) => { const a = track || TR; if (!a.length) return 0.5; const f = clamp(0, a.length - 1, k * (a.length - 1)), i = Math.floor(f), j = Math.min(a.length - 1, i + 1); return a[i] + (a[j] - a[i]) * (f - i); };
  function paint() {
    const w = lanes.offsetWidth; head.style.setProperty('--hx', lanes.offsetLeft + t * w + 'px'); lanes.style.setProperty('--t', t.toFixed(4)); head.setAttribute('aria-valuenow', Math.round(t * 100));
    const c = on.cap && CAP.find(([, a, b]) => t >= a && t <= b), k = c ? c[0] + lang : ''; if (k !== cur) { cur = k; caps.innerHTML = c ? `<b>${esc(L(c[0]))}</b>` : ''; }
    const e = on.fx ? Math.sin(Math.PI * clamp(0, 1, (t - FX[0]) / (FX[1] - FX[0]))) : 0, q = performance.now() / 1000; fr.style.setProperty('--z', (1 + e * 0.34).toFixed(3)); fr.style.setProperty('--r', (e * Math.sin(q * 43) * 1.5).toFixed(2) + 'deg'); fr.style.setProperty('--fl', on.fx ? Math.max(0, 1 - Math.abs(t - FX[0] - 0.008) * 70) * 0.85 : 0);
    const x = track_(t); fr.style.setProperty('--fx', x * 100 + '%'); if (on.ver) { const W = fr.clientWidth, m = clamp(0, W * 0.6836, x * W - W * 0.1582); fr.style.setProperty('--mx', m + 'px'); fr.style.setProperty('--cx', m + 'px'); }
  }
  const loop = () => { raf = 0; if (!vis) return; if (!drag && v.readyState > 1) t = clamp(0, 1, v.currentTime / dur()); paint(); raf = requestAnimationFrame(loop); };
  const seek = (k) => { t = clamp(0, 1, k); want = t * dur(); if (!v.seeking) { try { v.currentTime = want; } catch (e) {} want = -1; } paint(); }; v.addEventListener('seeked', () => { if (want >= 0) { const w = want; want = -1; try { v.currentTime = w; } catch (e) {} } });
  const play = (p) => { playing = p; fr.classList.toggle('off', !p); if (p && vis) v.play().catch(() => {}); else v.pause(); };
  const at = (e) => { const r = lanes.offsetWidth; seek((e.offsetX - lanes.offsetLeft) / r); };
  tl.addEventListener('pointerdown', (e) => { if (e.target.closest('.mu') || (e.target === tl && e.offsetX < lanes.offsetLeft - 8)) return; /* the sound buttons have a column of their own: nothing there moves the video */ drag = true; v.pause(); tl.setPointerCapture(e.pointerId); if (e.target === tl || e.target === lanes) at(e); else { const r = lanes.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); } });
  tl.addEventListener('pointermove', (e) => { if (drag) at(e); }); for (const k of ['pointerup', 'pointercancel']) tl.addEventListener(k, () => { if (!drag) return; drag = false; if (playing) v.play().catch(() => {}); });
  head.addEventListener('keydown', (e) => { const d = { ArrowLeft: -0.02, ArrowRight: 0.02, ArrowDown: -0.02, ArrowUp: 0.02, Home: -1, End: 1 }[e.key]; if (!d) return; e.preventDefault(); play(false); seek(t + d); });
  $('#pp').onclick = () => play(!playing);
  lanes.addEventListener('click', (e) => { const b = e.target.closest('.mu'); if (!b) return; const m = b.parentNode.classList.toggle('mute'); b.setAttribute('aria-pressed', String(!m)); });
  $('#tog').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; on[k] = !on[k]; b.setAttribute('aria-pressed', String(on[k])); fr.classList.toggle('ver', on.ver); tl.classList.toggle('no-cap', !on.cap); tl.classList.toggle('no-fx', !on.fx); cur = '?'; if (k === 'fx' && on.fx) seek(FX[0] - 0.03); if (k === 'cap' && on.cap) seek(CAP[1][1]); paint(); };
  seen(sec, (x) => { if (!x || asked || v.getAttribute('src')) return; v.preload = 'auto'; if (mine) { v.src = mine; return; } asked = true;
    // the server sends this file whole, never a part of it, and a video like that jumps to its start on every seek: take it first, then it moves freely
    fetch(CLIP).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => URL.createObjectURL(b.type ? b : new Blob([b], { type: 'video/mp4' })), () => CLIP).then((u) => { if (v.getAttribute('src')) return; v.src = mine || u; if (vis && playing) v.play().catch(() => {}); }); }, { rootMargin: '900px 0px' });
  seen(sec, (x) => { vis = x; if (x) { $('.cut').classList.add('in'); if (still() && !v.dataset.go) { v.dataset.go = 1; play(false); } else if (playing) v.play().catch(() => {}); if (!raf) raf = requestAnimationFrame(loop); } else v.pause(); }, { threshold: 0.12 });
  addEventListener('resize', paint); moved.push((full) => { if (full) { v.dataset.go = 1; play(true); } else play(false); });
})();

// ---- شارك: the planet
(function share() {
  const cv = $('#globe'), aud = $('#aud'), bs = $$('button', aud), mk = $('.mk', aud); let g = null, k = 1, asked = false;
  const ink = () => { const b = $('[aria-checked=true]', aud); mk.style.width = b.offsetWidth + 'px'; mk.style.setProperty('--x', b.offsetLeft + 'px'); };
  const pick = (b) => { bs.forEach((x) => { const on = x === b; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; }); k = +b.dataset.k; ink(); if (g) g.set(k); };
  bs.forEach((b, i) => { b.tabIndex = i ? -1 : 0; b.onclick = () => pick(b); }); aud.onkeydown = (e) => { const i = bs.indexOf(document.activeElement), d = { ArrowLeft: lang === 'ar' ? 1 : -1, ArrowRight: lang === 'ar' ? -1 : 1, ArrowUp: -1, ArrowDown: 1 }[e.key]; if (i < 0 || !d) return; e.preventDefault(); const b = bs[(i + d + bs.length) % bs.length]; b.focus(); pick(b); };
  draws.push(() => requestAnimationFrame(ink)); addEventListener('resize', ink); if (document.fonts && document.fonts.ready) document.fonts.ready.then(ink);
  seen(cv, (x) => { if (!x || asked) return; asked = true; const plain = () => { const i = new Image(); i.src = '/m/planet-all.webp'; i.alt = ''; i.className = 'globe-i'; cv.replaceWith(i); }; if (!window.WebGL2RenderingContext) return plain(); const im = new Image(); im.src = '/m/night-atlas.webp'; im.decode().then(() => import('/w/globe.js?v=4')).then((m) => m.globe(cv, im, { still: calm() })).then((r) => { if (!r) return plain(); g = window.__globe = r; r.still(9, k); let first = true; moved.push((full) => r.calm(!full)); seen(cv, (v) => { if (lite()) return; r.show(v); if (v && first) { first = false; if (!calm()) r.set(k); } }, { threshold: 0.25 }); }).catch((e) => console.warn(e)); }, { rootMargin: '700px 0px' });
})();

// ---- the app's window stands up as you reach it; the card turns with the hand
(function depth() {
  const win = $('#win'), card = $('#card'), box = card.parentNode; let near = false;
  const f = () => { if (!near) return; const r = win.parentNode.getBoundingClientRect(); win.style.setProperty('--p', still() ? 1 : clamp(0, 1, (innerHeight * 1.02 - r.top) / (innerHeight * 0.72)).toFixed(3)); };
  // it starts as a ring of light around the button and opens until the page is yellow
  const fin = $('#fin'), bg = $('#finbg'), disc = $('.moon2', fin); let fnear = false, k0 = 0; const ff = () => { if (!fnear) return; const r = fin.getBoundingClientRect(), k = still() ? 1 : clamp(0, 1, (innerHeight * 0.92 - r.top) / (innerHeight * 0.84)); if (!k0) k0 = disc.offsetWidth * 1.1 / Math.max(1, bg.offsetWidth); bg.style.setProperty('--k', (k0 + (5.96 - k0) * k * k * k).toFixed(3)); };
  seen(fin, (v) => { fnear = v; ff(); }, { rootMargin: '300px 0px' }); addEventListener('scroll', ff, { passive: true }); addEventListener('resize', () => { k0 = 0; ff(); });
  seen(win.parentNode, (v) => { near = v; f(); }, { rootMargin: '200px 0px' }); addEventListener('scroll', f, { passive: true }); addEventListener('resize', f);
  box.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' || still()) return; const r = card.getBoundingClientRect(), x = clamp(-0.6, 0.6, (e.clientX - r.left) / r.width - 0.5), y = clamp(-0.6, 0.6, (e.clientY - r.top) / r.height - 0.5); card.classList.add('live'); card.style.setProperty('--ry', x * 34 + 'deg'); card.style.setProperty('--rx', -y * 26 + 'deg'); card.style.setProperty('--sh', x * 2.2); card.style.setProperty('--sx', 50 + x * 90 + '%'); card.style.setProperty('--sy', 40 + y * 110 + '%'); });
  box.addEventListener('pointerleave', () => { card.classList.remove('live'); ['--ry', '--rx', '--sh', '--sx', '--sy'].forEach((k) => card.style.removeProperty(k)); });
  seen(card, (v) => { if (v && !still() && !card.dataset.s) { card.dataset.s = 1; $('.sheen', card).animate([{ transform: 'translateX(-70%)' }, { transform: 'translateX(70%)' }], { duration: 1500, easing: 'cubic-bezier(.4,0,.2,1)' }); } }, { threshold: 0.6 });
})();

// ---- the end: the whole page runs back to where it started
(function finale() {
  const b = $('#rew'), box = $('#vhs'), cv = $('canvas', box), tc = $('p span', box), t0 = performance.now(); let busy = false;
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const go = () => {
    if (busy) return; if (still()) { scrollTo(0, 0); return; } busy = true; const y0 = scrollY, D = clamp(1500, 2700, y0 / 4.2), s0 = performance.now(), mine_ = (s0 - t0) / 1000, c = cv.getContext('2d'); cv.width = 160; cv.height = 90; box.classList.add('on'); let n = 0;
    const f = (now) => {
      const k = clamp(0, 1, (now - s0) / D), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; scrollTo(0, y0 * (1 - e)); tc.textContent = '-' + mmss(mine_ * (1 - e));
      if (n++ % 2 === 0) { c.clearRect(0, 0, 160, 90); const p = (now / 900) % 1; for (let i = 0; i < 90; i++) { const y = Math.random() < 0.55 ? Math.floor((p * 110 - 10 + Math.random() * 12)) : Math.floor(Math.random() * 90); c.fillStyle = Math.random() < 0.3 ? 'rgba(255,201,60,.55)' : `rgba(255,255,255,${(Math.random() * 0.5).toFixed(2)})`; c.fillRect(Math.random() * 160, y, 4 + Math.random() * 30, 1); } }
      if (k < 1) requestAnimationFrame(f); else { box.classList.remove('on'); busy = false; history.replaceState(null, '', location.pathname); $('#moon').focus({ preventScroll: true }); $('#moon').blur(); }
    }; requestAnimationFrame(f);
  };
  b.onclick = go;
  // the real shortcut works here too, on whatever part of the page you are looking at
  addEventListener('keydown', (e) => { if (!(e.altKey && e.key === 'F10')) return; e.preventDefault(); const at = (el) => { const r = el.getBoundingClientRect(); return r.top < innerHeight * 0.55 && r.bottom > innerHeight * 0.45; }; if (at($('#fin'))) go(); else if (at($('#save'))) window.padHit(); else if (at(run)) window.runBack(); else { run.scrollIntoView(); setTimeout(window.runBack, 60); } });
})();

render(); onScroll(); download(); phoneApp();
