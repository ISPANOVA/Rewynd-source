// Qumrh site: Arabic / English text, download link, FAQ, and one reveal for the screenshots.
const T = {
  ar: {
    hint: 'اسحب الأسهم أو اضغط Alt+F10', hint_t: 'اسحب الأسهم لترجيع آخر دقيقة', n_com: 'المجتمع', n_share: 'المشاركة', f_priv: 'الخصوصية', f_terms: 'شروط الاستخدام',
    c_t: 'لقطات أصحابك، أول ما تفتح.', c_p: 'الصفحة الرئيسية في Qumrh فيها ألعابك، ولقطات من تتابعهم، وأحدث لقطات الجميع. انشر لقطة بضغطة، وتابع أصحابك، وعلّق ورد عليهم. مجاني بالكامل.',
    c_1: 'ادخل بحساب Google أو Discord', c_2: 'إشعارات بالإعجاب والتعليق', c_3: 'ردود وإشارة بـ @', c_4: 'بحث عن لاعبين وألعاب',
    v_t: 'فيديو طولي لتيك توك بضغطة.', v_p: 'حوّل أي لقطة إلى 1080×1920 جاهزة لتيك توك وريلز وشورتس: وجهك فوق واللعبة تحت، أو اللعبة كاملة بخلفية مموّهة، ومع ترجمة لكلامك تُكتب على جهازك بلا إنترنت.',
    v1_b: 'ثلاثة أشكال', v1_s: 'الكاميرا فوق، أو الصورة كاملة، أو قص من المنتصف.', v2_b: 'ترجمة عربي وإنجليزي', v2_s: 'تُكتب من صوتك تلقائيًا وتظهر كبيرة وواضحة.', v3_b: 'جاهز للرفع', v3_s: 'اختر المنصة، والفيديو منسوخ ليُلصق مباشرة.',
    g1_t: 'قنوات Discord بتاعتك', g1_p: 'اربط قناة سيرفرك مرة، وابعت أي لقطة لها بضغطة.', g2_t: 'مقاطعك القديمة معك', g2_p: 'ننسخ لقطاتك من برامج التسجيل الأخرى إلى مكتبتك، مرتّبة حسب اللعبة.', g3_t: 'رابط يعمل في أي مكان', g3_p: 'رابط للقطة يعمل كفيديو داخل Discord وواتساب، بلا حساب.',
    alt_feed: 'الصفحة الرئيسية: دوائر الألعاب ولقطات الأصدقاء.', alt_vert: 'نافذة الفيديو الطولي: ثلاثة أشكال وترجمة للكلام.',
    skip: 'تخطَّ إلى المحتوى', n_save: 'الحفظ', n_edit: 'المحرّر', n_faq: 'أسئلة', n_dl: 'تحميل',
    h1: 'سجّل لعبك واحفظ لقطاتك، مجانًا.',
    lead: 'Qumrh يحتفظ بآخر دقائق من لعبك. اضغط Alt+F10 أو قل «ريويند»، فتُحفظ آخر دقيقة فورًا. خفيف على الجهاز، وبالعربية بالكامل.',
    dl: 'تحميل للويندوز', meta: 'مجاني · بلا إعلانات · ويندوز 10 و11',
    s1_t: 'احفظ بعد أن يحدث.',
    s1_p: 'التسجيل يعمل في الخلفية طوال الوقت. حدث شيء يستحق؟ احفظ آخر دقيقة أو آخر 5 دقائق، بالطريقة الأسهل لك:',
    w1_b: 'اختصار', w1_s: 'Alt+F10 لآخر دقيقة، وتغيّره كما تريد.',
    w2_b: 'كلمة تقولها', w2_s: 'قل «ريويند» أو Rewind بأي صوت، حتى في وسط الكلام. يعمل على جهازك بلا إنترنت.',
    w3_b: 'من هاتفك', w3_s: 'افتح صفحة Qumrh على هاتفك في شبكة الواي فاي نفسها واضغط حفظ.',
    s2_t: 'كل صوت في مسار باسمه.',
    s2_p: 'يعرف Qumrh كل برنامج يُصدر صوتًا ويضعه في مسار منفصل: اللعبة، ديسكورد، الميكروفون، المتصفح. في المحرّر ترفع صوتًا أو تكتمه دون أن يتأثر الباقي، وتقصّ اللقطة، وتُنشئ نسخة طولية لتيك توك.',
    f1_t: 'خفيف على الجهاز', f1_p: 'التسجيل على بطاقة الرسوميات، والتخزين المؤقت على القرص لا على الذاكرة، فلا تتأثر اللعبة.',
    f2_t: 'بالعربية بالكامل', f2_p: 'البرنامج والمحرّر والأوامر الصوتية بالعربية، وبالإنجليزية لمن يفضّلها.',
    f3_t: 'لقطاتك على جهازك', f3_p: 'التسجيل بلا حساب ولا رفع تلقائي. الحساب فقط إذا أردت النشر في المجتمع.',
    s3_t: 'لقطاتك في مكان واحد.', s3_p: 'مرتّبة حسب اللعبة واليوم، مع صور الشاشة. افتح أي لقطة لتعدّلها أو تنسخها وترسلها.',
    t1_b: 'الرئيسية', t1_s: 'احفظ بضغطة، وشاهد لقطات أصحابك.', t2_b: 'اللقطات', t2_s: 'كل لقطاتك مرتّبة حسب اللعبة واليوم.', t3_b: 'المحرّر', t3_s: 'قصّ اللقطة واضبط كل صوت وحده.',
    faq_t: 'أسئلة شائعة', toast_t: 'حُفظت آخر دقيقة', toast_s: 'Game · 1:00',
    d_t: 'Qumrh للويندوز.', d_p: 'مجاني بالكامل. بلا حساب ولا إعلانات ولا علامة مائية.',
    foot: 'مجاني للويندوز', soon: 'الرابط قريبًا',
    alt_home: 'الصفحة الرئيسية في Qumrh: أزرار حفظ آخر دقيقة وآخر 5 و10 دقائق، وآخر اللقطات.',
    alt_menu: 'القائمة السريعة فوق اللعبة: حفظ آخر دقيقة، لقطة شاشة، وإعدادات سريعة.',
    alt_lanes: 'المحرّر: الفيديو في الأعلى، وتحته مسار صوت لكل برنامج باسمه.',
    alt_library: 'مكتبة اللقطات مرتّبة حسب اليوم واللعبة.', alt_editor: 'محرّر Qumrh: الفيديو في الأعلى ومسار لكل صوت.',
    faq: [
      ['هل هو مجاني فعلًا؟', 'نعم، مجاني بالكامل. لا اشتراك ولا نسخة مدفوعة ولا إعلانات ولا علامة مائية.'],
      ['هل سيُبطئ اللعبة؟', 'لا. التسجيل والترميز على بطاقة الرسوميات، والتخزين المؤقت على القرص لا على الذاكرة.'],
      ['هل الأمر الصوتي يفهم العربية؟', 'نعم. قل «ريويند» أو Rewind بأي صوت، هادئ أو عالٍ، وحتى في وسط الكلام، فتُحفظ اللقطة. يعمل على جهازك بلا إنترنت، ولا يحفظ شيئًا إذا قالها فيديو أو اللعبة.'],
      ['كيف تُفصل الأصوات؟', 'كل برنامج يُصدر صوتًا يأخذ مسارًا باسمه تلقائيًّا، حتى ستة مسارات في اللقطة، والباقي في مسار «أصوات أخرى».'],
      ['هل أحتاج إلى حساب؟', 'لا للتسجيل والتعديل والمشاركة بالروابط. الحساب (بـ Google أو Discord) فقط إذا أردت النشر في مجتمع Qumrh ومتابعة أصحابك.'],
      ['هل النشر في المجتمع مجاني؟', 'نعم، مجاني بالكامل. تُنشر اللقطة بجودة 720p وحتى دقيقة، وعند امتلاء المساحة المجانية تُحذف الأقدم والأقل مشاهدة، فاحتفظ دائمًا بنسختك الأصلية.'],
      ['هل أقدر أنقل لقطاتي من برنامج تسجيل آخر؟', 'نعم. Qumrh يبحث عن مقاطعك القديمة في مجلد الفيديوهات وينسخها إلى مكتبتك مرتّبة حسب اللعبة، والأصلية تبقى مكانها.']
    ]
  },
  en: {
    hint: 'Pull the arrows or press Alt+F10', hint_t: 'Pull the arrows to rewind the last minute', n_com: 'Community', n_share: 'Sharing', f_priv: 'Privacy', f_terms: 'Terms of use',
    c_t: 'Your friends’ clips, the moment you open it.', c_p: 'The Qumrh home shows your games, clips from people you follow, and the latest clips from everyone. Post a clip in one click, follow your friends, comment and reply. Completely free.',
    c_1: 'Sign in with Google or Discord', c_2: 'Notifications for likes and comments', c_3: 'Replies and @mentions', c_4: 'Search players and games',
    v_t: 'Vertical for TikTok in one click.', v_p: 'Turn any clip into a 1080×1920 video ready for TikTok, Reels and Shorts: your face on top and the game below, or the whole game on a blurred background, with captions of what you say written on your PC, offline.',
    v1_b: 'Three layouts', v1_s: 'Camera on top, the whole picture, or a centre crop.', v2_b: 'Arabic and English captions', v2_s: 'Written from your voice automatically, big and clear.', v3_b: 'Ready to upload', v3_s: 'Pick the app; the video is copied, ready to paste.',
    g1_t: 'Your Discord channels', g1_p: 'Link your server’s channel once, then send any clip to it in one click.', g2_t: 'Bring your old clips', g2_p: 'We copy your clips from other recording apps into your library, sorted by game.', g3_t: 'A link that plays anywhere', g3_p: 'A clip link that plays as a video right inside Discord and WhatsApp. No account needed.',
    alt_feed: 'The home page: game circles and clips from friends.', alt_vert: 'The vertical video window: three layouts and captions.',
    skip: 'Skip to content', n_save: 'Saving', n_edit: 'Editor', n_faq: 'FAQ', n_dl: 'Download',
    h1: 'Record your games. Keep your clips. Free.',
    lead: 'Qumrh keeps the last minutes of your game. Press Alt+F10 or say “Rewind” and the last minute is saved. Light on your PC, and fully in Arabic too.',
    dl: 'Download for Windows', meta: 'Free · no ads · Windows 10 and 11',
    s1_t: 'Save it after it happens.',
    s1_p: 'Recording runs in the background all the time. Something worth keeping? Save the last minute or the last 5, whichever way is easiest:',
    w1_b: 'A shortcut', w1_s: 'Alt+F10 for the last minute. Change it to anything.',
    w2_b: 'A word you say', w2_s: 'Say “Rewind” in any voice, even in the middle of talking. Works on your PC, offline.',
    w3_b: 'Your phone', w3_s: 'Open the Qumrh page on your phone on the same Wi-Fi and tap save.',
    s2_t: 'Every sound on its own track.',
    s2_p: 'Qumrh finds every app that plays sound and gives it its own track: the game, Discord, your mic, the browser. In the editor, turn one up or mute it without touching the rest, trim the clip, and make a vertical copy for TikTok.',
    f1_t: 'Light on your PC', f1_p: 'Recording runs on the graphics card and the buffer is on disk, not RAM, so the game is not affected.',
    f2_t: 'Fully in Arabic', f2_p: 'The app, the editor and voice commands in Arabic, and in English if you prefer.',
    f3_t: 'Your clips stay yours', f3_p: 'Recording needs no account and nothing uploads on its own. An account only if you want to post to the community.',
    s3_t: 'All your clips in one place.', s3_p: 'Sorted by game and day, with your screenshots. Open any clip to edit it, or copy it and send it.',
    t1_b: 'Home', t1_s: 'Save in one press, see your friends’ clips.', t2_b: 'Clips', t2_s: 'Every clip, sorted by game and day.', t3_b: 'Editor', t3_s: 'Trim the clip and set each sound on its own.',
    faq_t: 'Questions', toast_t: 'Last minute saved', toast_s: 'Game · 1:00',
    d_t: 'Download Qumrh for Windows.', d_p: 'Completely free. No account, no ads, no watermark.',
    foot: 'Free for Windows', soon: 'Link coming soon',
    alt_home: 'Qumrh home: buttons to save the last 1, 5 and 10 minutes, and the latest clips.',
    alt_menu: 'The quick menu over a game: save the last minute, screenshot, and quick settings.',
    alt_lanes: 'The editor: the video on top, and under it a sound track for each app by name.',
    alt_library: 'The clip library, sorted by day and game.', alt_editor: 'The Qumrh editor: the video on top and a track for each sound.',
    faq: [
      ['Is it really free?', 'Yes, completely. No subscription, no paid tier, no ads, no watermark.'],
      ['Will it slow my game?', 'No. Capture and encoding run on the graphics card, and the buffer is on disk, not RAM.'],
      ['Does the voice command understand Arabic?', 'Yes. Say “Rewind” in English or in Arabic, in any voice, quiet or loud, even mid-sentence. It works offline and ignores the word when a video or the game says it.'],
      ['How are sounds separated?', 'Every app that plays sound gets a track with its name automatically, up to six per clip; the rest go on “Other sounds”.'],
      ['Do I need an account?', 'Not for recording, editing or sharing links. An account (Google or Discord) is only for posting to the Qumrh community and following friends.'],
      ['Is posting to the community free?', 'Yes, completely. Clips are posted in 720p, up to a minute, and when the free storage fills up the oldest, least-watched ones are removed, so always keep your original.'],
      ['Can I bring my clips from another recording app?', 'Yes. Qumrh looks for your old clips in your Videos folder and copies them into your library, sorted by game. The originals stay where they are.']
    ]
  }
};
// Without the graphics card (browser "hardware acceleration" off, or a PC with no proper driver) the browser draws
// everything on the processor, and the big blurs, glass and the moving star field make the page stutter.
// Then the page switches to a light version: same look and the same rewind, without the costly effects.
(function liteMode() {
  const de = document.documentElement, go = () => de.classList.add('lite');
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) return go();
    const d = gl.getExtension('WEBGL_debug_renderer_info'), r = d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(r)) return go();
  } catch (e) { return go(); }
  // a real check too: if the page can't keep up (fewer than ~24 frames a second while it settles), go light
  let n = 0, t0 = 0;
  const tick = (t) => { if (document.hidden) { t0 = 0; n = 0; return setTimeout(() => requestAnimationFrame(tick), 500); } if (!t0) t0 = t; n++;
    if (t - t0 < 2000) requestAnimationFrame(tick); else if (n / ((t - t0) / 1000) < 24) go(); };
  setTimeout(() => requestAnimationFrame(tick), 1500);
})();
const isLite = () => document.documentElement.classList.contains('lite');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = false; // the site always animates (many PCs have Windows animations off without knowing)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
let lang = document.documentElement.lang === 'en' ? 'en' : 'ar', latest = null;

function render() {
  const L = T[lang], root = document.documentElement;
  root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = lang === 'ar' ? 'Qumrh — سجّل لعبك واحفظ لقطاتك' : 'Qumrh — record your games, keep your clips';
  $$('[data-t]').forEach((e) => { if (L[e.dataset.t] != null) e.textContent = L[e.dataset.t]; });
  $$('[data-shot]').forEach((i) => { const k = i.dataset.shot; i.src = `/shots/${k}-${lang}.webp?v=7`; i.alt = L['alt_' + k.replace(/^v\d-/, '').replace('menucrop', 'menu')] || ''; });
  $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية';
  $('#faqs').innerHTML = L.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><div class="ans"><p>${esc(a)}</p></div></details>`).join('');
  $$('[data-page]').forEach((a) => (a.href = `/${a.dataset.page}?lang=${lang}`));
  bindFaq(); showVersion(); revealSetup();
}
$('#lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('lang', lang); } catch (e) {} render(); };

async function download() {
  try { if (!latest) latest = await (await fetch('/api/latest')).json(); } catch (e) { latest = {}; }
  showVersion();
}
function showVersion() {
  const ok = latest && latest.url;
  $$('[data-dl]').forEach((b) => { if (ok) { b.href = latest.url; b.classList.remove('disabled'); b.removeAttribute('aria-disabled'); } else if (latest) { b.removeAttribute('href'); b.classList.add('disabled'); b.setAttribute('aria-disabled', 'true'); } });
  $$('[data-ver]').forEach((v) => (v.textContent = ok ? 'v' + latest.version : latest ? T[lang].soon : ''));
}

function bindFaq() {
  $$('#faqs details').forEach((d) => {
    const s = $('summary', d), a = $('.ans', d);
    s.onclick = (e) => {
      if (reduce) return; e.preventDefault();
      if (d.open) { a.style.height = a.scrollHeight + 'px'; requestAnimationFrame(() => (a.style.height = '0px')); setTimeout(() => { d.open = false; a.style.height = ''; }, 300); }
      else { d.open = true; const h = a.scrollHeight; a.style.height = '0px'; requestAnimationFrame(() => (a.style.height = h + 'px')); setTimeout(() => (a.style.height = ''), 320); }
    };
    a.style.transition = 'height .3s cubic-bezier(.16,1,.3,1)';
  });
}

// screenshots rise into place once, as they come into view (visible by default without JavaScript)
if ('IntersectionObserver' in window && !reduce) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.lib .window, .shot:not(.demo)').forEach((el) => { el.classList.add('reveal'); io.observe(el); });
}

// two moments that follow the scroll (both directions, every screen size): scroll down and the shortcut is pressed and
// the clip is saved; scroll the editor and the playhead runs over the sound lanes
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const span = (p, a, b) => ease((p - a) / (b - a));
function scrollMoments() {
  const vh = innerHeight;
  const tour = $('#tour');
  if (tour) {
    const r = tour.getBoundingClientRect(), total = r.height - vh;
    const p = Math.max(0, Math.min(1, -r.top / Math.max(1, total)));
    const open = span(p, 0, 0.3);                       // the window tilts up and grows, like opening the app
    tour.style.setProperty('--o', open.toFixed(4));
    tour.classList.toggle('open', open >= 0.999);
    const shots = $$('.tz', tour), steps = $$('.tour-steps li', tour);
    const a = span(p, 0.4, 0.5), b = span(p, 0.7, 0.8); // home -> clips -> editor
    const vis = [1 - a, a * (1 - b), b];
    // each page simply fades in over the one before (sharp, no scaling, never three at once)
    shots.forEach((s, i) => { s.style.opacity = i === 0 ? '1' : i === 1 ? a.toFixed(3) : b.toFixed(3); });
    const cur = vis.indexOf(Math.max(...vis)); steps.forEach((li, i) => li.classList.toggle('on', i === cur));
  }
  // the app opens up as you scroll: the window starts tilted back and a little smaller, and settles flat at full size
  const hw = $('.hero .window');
  if (hw) { const r = hw.getBoundingClientRect(); const t = Math.max(0, Math.min(1, (r.top - vh * 0.12) / (vh * 0.55))); hw.style.setProperty('--t', ease(t).toFixed(4)); }
  for (const d of $$('.demo')) {
    const r = d.getBoundingClientRect();
    if (r.bottom < -100 || r.top > vh + 100) continue;
    const p = Math.max(0, Math.min(1, (vh * 0.9 - r.top) / (vh * 0.75 + r.height * 0.4))); // 0 = just entering, 1 = settled
    if (d.id === 'demo-save') {
      d.style.setProperty('--k', (span(p, 0.08, 0.28) * (1 - span(p, 0.55, 0.72))).toFixed(3));
      d.querySelector('.keys').classList.toggle('down', p > 0.36 && p < 0.6);
      d.style.setProperty('--n', span(p, 0.45, 0.68).toFixed(3));
    } else {
      d.style.setProperty('--h', span(p, 0.12, 0.95).toFixed(4));
      d.style.setProperty('--z', span(p, 0, 0.5).toFixed(4));
      d.style.setProperty('--ho', (span(p, 0.05, 0.15) * (1 - span(p, 0.97, 1))).toFixed(3));
    }
  }
}
if (!reduce) {
  let ticking = false;
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; scrollMoments(); }); } };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); scrollMoments();
}

render();
download();

// ---- menu links glide to their section (eased), then the section's parts rise in ----
const glide = (to, ms = 950) => new Promise((res) => {
  const from = scrollY, d = to - from, t0 = performance.now();
  const e = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const step = (t) => { const p = Math.min(1, (t - t0) / ms); scrollTo(0, from + d * e(p)); if (p < 1) requestAnimationFrame(step); else res(); };
  requestAnimationFrame(step);
});
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href').slice(1), el = id ? document.getElementById(id) : null; if (!el) return;
  ev.preventDefault();
  const head = (document.querySelector('.nav') || {}).offsetHeight || 64;
  const y = id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY - head + 1;
  const dist = Math.abs(y - scrollY), ms = Math.max(600, Math.min(1400, dist * 0.45));
  glide(y, ms).then(() => { el.classList.remove('arrive'); void el.offsetWidth; el.classList.add('arrive'); $$('.rv', el).forEach((x) => x.classList.add('in')); });
  history.replaceState(null, '', '#' + id);
});
// the part of the page you are in is marked in the menu
const navLinks = $$('.links a');
const marker = () => { const head = 80; let cur = ''; for (const a of navLinks) { const el = document.getElementById(a.getAttribute('href').slice(1)); if (el && el.getBoundingClientRect().top - head < innerHeight * 0.35) cur = a.getAttribute('href'); } navLinks.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === cur)); };
addEventListener('scroll', marker, { passive: true });
// every section's text, lists and cards rise in once as they come into view
var revIO;
function revealSetup() {
  if (!('IntersectionObserver' in window)) return;
  if (!revIO) revIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); revIO.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
  const groups = [...$$('.row .txt'), ...$$('.tags'), ...$$('.share-grid3'), ...$$('.facts-in'), $('#faqs'), $('.dl-in'), $('.faq h2')].filter(Boolean);
  groups.forEach((g) => [...(g.matches('.txt, .tags, .share-grid3, .facts-in, .dl-in, #faqs') ? g.children : [g])].forEach((x, i) => { if (x.classList.contains('in')) return; x.classList.add('rv'); x.style.setProperty('--d', i); revIO.observe(x); }));
  $$('.feed-shot, .shot:not(.demo)').forEach((x) => { if (!x.classList.contains('in')) { x.classList.add('reveal'); revIO.observe(x); } });
}
marker();


// ================= the 3D stage: the logo over a tape that never stops =================
// Recording: the ring of moments turns forward and REC counts up. Pull the arrows (or press Alt+F10, or the button)
// and the tape rewinds: the ring spins back, the dial winds back, the logo spins, ◀◀ REWIND, then ▶ PLAY and
// "last minute saved". It plays once by itself when the stage is first seen.
(function stage3d() {
  const st = $('#stage'); if (!st) return;
  const scene = $('.scene', st), ring = $('#ring'), dial = $('#dial'), logo = $('#logo3d'), arrows = $('#arrows');
  const osdL = $('#osd-l'), osdT = $('#osd-tc'), frames = $$('.fr', ring);
  let ang = 0, speed = 14, tc = 6432, busy = false, seen = false, last = performance.now(), dAng = 0, vis = true;
  const fmt = (t) => { t = Math.max(0, Math.floor(t)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return [h, m, s].map((x) => String(x).padStart(2, '0')).join(':'); };
  st.classList.remove('done');
  if (matchMedia('(pointer: coarse)').matches) { const h = $('#grab span'); h.dataset.t = 'hint_t'; h.textContent = T[lang].hint_t; }
  osdL.textContent = '● REC'; osdL.classList.add('rec');
  // sound (only after the visitor does something; browsers block it before)
  let AC = null;
  const ctx = () => { try { if (!AC) AC = new AudioContext(); if (AC.state === 'suspended') AC.resume(); } catch (e) { return null; } return AC; };
  const noise = (c, len) => { const n = Math.max(1, Math.floor(c.sampleRate * len)), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; return s; };
  function sndRewind(len, vol) {
    const c = ctx(); if (!c) return; const t0 = c.currentTime + 0.01, t1 = t0 + len, out = c.createGain(); out.gain.value = vol; out.connect(c.destination);
    const bp = c.createBiquadFilter(), wg = c.createGain(); bp.type = 'bandpass'; bp.Q.value = 2.2; bp.frequency.setValueAtTime(700, t0); bp.frequency.exponentialRampToValueAtTime(2600, t1);
    wg.gain.setValueAtTime(0.0001, t0); wg.gain.exponentialRampToValueAtTime(0.3, t0 + 0.08); wg.gain.setValueAtTime(0.3, t1 - 0.12); wg.gain.exponentialRampToValueAtTime(0.0001, t1);
    for (const det of [0, 9]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(180 + det, t0); o.frequency.exponentialRampToValueAtTime(820 + det * 4, t1); o.connect(bp); o.start(t0); o.stop(t1 + 0.02); }
    bp.connect(wg); wg.connect(out);
    const h = noise(c, len), hf = c.createBiquadFilter(), hg = c.createGain(); hf.type = 'highpass'; hf.frequency.value = 2400;
    hg.gain.setValueAtTime(0.0001, t0); hg.gain.exponentialRampToValueAtTime(0.15, t0 + 0.06); hg.gain.setValueAtTime(0.15, t1 - 0.1); hg.gain.exponentialRampToValueAtTime(0.0001, t1);
    h.connect(hf); hf.connect(hg); hg.connect(out); h.start(t0); h.stop(t1);
    const th = c.createOscillator(), tg = c.createGain(); th.frequency.setValueAtTime(140, t1); th.frequency.exponentialRampToValueAtTime(55, t1 + 0.12);
    tg.gain.setValueAtTime(0.0001, t1); tg.gain.exponentialRampToValueAtTime(0.5, t1 + 0.006); tg.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.16); th.connect(tg); tg.connect(out); th.start(t1); th.stop(t1 + 0.2);
  }
  function sndClick() { const c = ctx(); if (!c) return; const t0 = c.currentTime + 0.005, s = noise(c, 0.025), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.value = 2600; g.gain.setValueAtTime(0.2, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.025); s.connect(f); f.connect(g); g.connect(c.destination); s.start(t0); }
  st.sound = false;

  // the always-running loop: the tape turns and the counter ticks (paused when the stage is off screen)
  function loop(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (vis) {
      ang += speed * dt; if (!busy) tc += dt;
      ring.style.setProperty('--a', ang.toFixed(2) + 'deg');
      dial.style.setProperty('--d', (dAng + ang * 0.25).toFixed(2) + 'deg');
      osdT.textContent = fmt(tc);
      // the frames facing you are bright, the ones behind dim (depth cue)
      if (!isLite()) frames.forEach((f, i) => { const a = ((i * 22.5 + ang) % 360 + 360) % 360, c = Math.cos(a * Math.PI / 180); f.style.filter = `brightness(${(0.45 + 0.55 * (c + 1) / 2).toFixed(2)})`; });
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !seen) { seen = true; setTimeout(() => autoplay(), 900); } }).observe(st);
  else setTimeout(() => autoplay(), 900);

  // tilt with the pointer (whole page area of the hero), and gently by itself on touch screens
  const hero = $('.hero');
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || pull.on) return; const r = st.getBoundingClientRect();
    const x = (e.clientX - (r.left + r.width / 2)) / innerWidth, y = (e.clientY - (r.top + r.height / 2)) / innerHeight;
    scene.style.setProperty('--tx', (x * 34).toFixed(2)); scene.style.setProperty('--ty', (-y * 18).toFixed(2)); st.classList.add('tilting');
  });
  hero.addEventListener('pointerleave', () => { scene.style.setProperty('--tx', 0); scene.style.setProperty('--ty', 0); st.classList.remove('tilting'); });
  addEventListener('deviceorientation', (e) => { if (e.gamma == null) return; scene.style.setProperty('--tx', Math.max(-20, Math.min(20, e.gamma * 0.6)).toFixed(1)); }, { passive: true });

  // the rewind itself
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function rewind(user) {
    if (busy) return; busy = true;
    st.classList.remove('done'); st.classList.add('rw'); osdL.classList.remove('rec'); osdL.textContent = '◀◀ REWIND';
    if (user) sndRewind(1.05, 0.42);
    logo.classList.remove('spin'); void logo.offsetWidth; logo.classList.add('spin');
    // the frames of the last minute light up as the tape runs back over them
    const from = tc, s0 = speed, t0 = performance.now(), D = 1100;
    await new Promise((res) => {
      const step = (t) => {
        const p = Math.min(1, (t - t0) / D), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        speed = s0 - Math.sin(p * Math.PI) * 620; tc = from - 60 * e; dAng -= Math.sin(p * Math.PI) * 9;
        const front = Math.round(((-ang % 360) + 360) % 360 / 22.5) % 16;
        frames.forEach((f, i) => f.classList.toggle('hot', p > 0.15 && ((i - front + 16) % 16 < 4 || (front - i + 16) % 16 < 1)));
        if (p < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    speed = 14; st.classList.remove('rw'); osdL.textContent = '▶ PLAY'; st.classList.add('done');
    if (user) sndClick();
    await wait(1600); frames.forEach((f) => f.classList.remove('hot'));
    await wait(1400); if (!st.classList.contains('rw')) { osdL.textContent = '● REC'; osdL.classList.add('rec'); }
    busy = false;
  }
  async function autoplay() {
    // the arrows pull back by themselves once, then let go
    st.classList.add('pulling'); for (let i = 0; i <= 12; i++) { arrows.style.setProperty('--pull', (i / 12) ** 0.7 * 70); await wait(22); }
    await wait(140); st.classList.remove('pulling'); arrows.style.setProperty('--pull', 0); rewind(false);
  }

  // pulling the arrows: drag anywhere on the logo to the right, with a rubber-band feel; let go past the mark to rewind
  const pull = { on: false, x: 0, v: 0 };
  const MAX = 130, NEED = 0.55;
  st.addEventListener('pointerdown', (e) => {
    if (busy || e.button > 0 || e.target.closest('.grab')) return; const r = logo.getBoundingClientRect();
    if (e.clientX < r.left - 30 || e.clientX > r.right + 30 || e.clientY < r.top - 30 || e.clientY > r.bottom + 30) return;
    pull.on = true; pull.x = e.clientX; pull.v = 0; st.classList.add('pulling'); st.setPointerCapture(e.pointerId); sndClick(); e.preventDefault();
  });
  st.addEventListener('pointermove', (e) => {
    if (!pull.on) return; const dx = Math.max(0, e.clientX - pull.x), v = MAX * (1 - Math.exp(-dx / MAX)); pull.v = v / MAX;
    arrows.style.setProperty('--pull', (v * 0.75).toFixed(1)); dial.style.setProperty('--d', (dAng + ang * 0.25 - pull.v * 120).toFixed(1) + 'deg');
    scene.style.setProperty('--tx', (-pull.v * 14).toFixed(1));
  });
  const end = () => { if (!pull.on) return; pull.on = false; st.classList.remove('pulling'); arrows.style.setProperty('--pull', 0); scene.style.setProperty('--tx', 0); if (pull.v >= NEED) rewind(true); };
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
  $('#grab').addEventListener('click', () => rewind(true));
  // the real shortcut works on the page too
  addEventListener('keydown', (e) => { if (e.altKey && e.key === 'F10') { e.preventDefault(); if (st.getBoundingClientRect().bottom < 0) scrollTo({ top: 0, behavior: 'smooth' }); rewind(true); } });
  st.rewind = rewind; window.qmRewind = rewind; window.qmSnd = sndRewind;
})();

// ---- the page's tape counter: scrolling the page runs the tape; scrolling back up rewinds it ----
(function counter() {
  const c = $('#counter'); if (!c) return; const l = $('#cnt-l'), tcEl = $('#cnt-tc'); let lastY = scrollY, idle;
  const fmt = (t) => { t = Math.max(0, Math.floor(t)); return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60].map((x) => String(x).padStart(2, '0')).join(':'); };
  const tick = () => {
    const y = scrollY, max = Math.max(1, document.documentElement.scrollHeight - innerHeight), back = y < lastY - 1;
    tcEl.textContent = fmt((y / max) * 600); // the whole page is a ten-minute tape
    c.classList.toggle('on', y > innerHeight * 0.6); c.classList.toggle('back', back); l.textContent = back ? '◀◀' : '▶';
    lastY = y; clearTimeout(idle); idle = setTimeout(() => { c.classList.remove('back'); l.textContent = '❚❚'; }, 700);
  };
  addEventListener('scroll', tick, { passive: true }); tick();
})();

// ---- 3D moments for the other sections ----
(function depth() {
  // cards and screenshots lean toward the pointer
  $$('.share-grid3 > div, #demo-save, #share .shot').forEach((el) => {
    el.classList.add('tilt');
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return; const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--rx', (x * 10).toFixed(2)); el.style.setProperty('--ry', (-y * 8).toFixed(2));
      el.style.setProperty('--mx', ((x + 0.5) * 100).toFixed(1) + '%'); el.style.setProperty('--my', ((y + 0.5) * 100).toFixed(1) + '%'); el.classList.add('hover');
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', 0); el.style.setProperty('--ry', 0); el.classList.remove('hover'); });
  });
  // the community feed rises from the floor; the vertical window turns to face you; the dial behind the facts turns
  const feed = $('.feed-shot'), vert = $('#share .shot'), facts = $('.facts');
  if (feed) { feed.classList.remove('reveal'); feed.classList.add('floor', 'in'); }
  if (vert) { vert.classList.remove('reveal'); vert.classList.add('flip3d', 'in'); }
  if (facts) {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 300 300'); svg.setAttribute('class', 'facts-dial'); svg.setAttribute('aria-hidden', 'true');
    for (let k = 0; k < 120; k++) { const ln = document.createElementNS(ns, 'line'); ln.setAttribute('x1', 150); ln.setAttribute('y1', k % 10 ? 8 : 2); ln.setAttribute('x2', 150); ln.setAttribute('y2', 16); ln.setAttribute('transform', `rotate(${k * 3} 150 150)`); if (!(k % 10)) ln.setAttribute('class', 'm'); svg.appendChild(ln); }
    facts.prepend(svg);
  }
  const prog = (el, a, b) => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(1, (r.top - innerHeight * b) / (innerHeight * (a - b)))); };
  const run = () => {
    if (feed) feed.style.setProperty('--f', prog(feed, 1, 0.35).toFixed(4));
    if (vert) vert.style.setProperty('--v', prog(vert, 1, 0.3).toFixed(4));
    if (facts) facts.style.setProperty('--fr', (scrollY * 0.06).toFixed(2));
  };
  let tk = false; addEventListener('scroll', () => { if (!tk) { tk = true; requestAnimationFrame(() => { tk = false; run(); }); } }, { passive: true }); run();
  // the big logo at the download: click and it rewinds
  const dl = $('#dl-logo');
  if (dl) dl.addEventListener('click', () => { dl.classList.remove('spin'); void dl.offsetWidth; dl.classList.add('spin'); if (window.qmSnd) window.qmSnd(0.6, 0.3); });
})();

// ================= v5: more depth =================
// the space behind the page: frames and stars fly toward you; the faster you scroll, the faster they fly,
// and scrolling back up sends them flying away (the tape rewinding)
(function space() {
  const cv = $('#space'); if (!cv || !cv.getContext) return; const g = cv.getContext('2d');
  const COLS = ['255,201,60', '255,216,107', '170,90,255', '60,200,255', '255,200,120'];
  let W = 0, H = 0, dpr = 1, items = [], mx = 0, my = 0, cx = 0, cy = 0, vel = 0, lastY = scrollY, last = performance.now(), run = true;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const make = (z) => { const f = Math.random() < 0.28; return { x: rnd(-1.6, 1.6), y: rnd(-1.1, 1.1), z: z == null ? rnd(0.15, 3) : z, f, c: COLS[(Math.random() * COLS.length) | 0], r: rnd(-0.5, 0.5), s: f ? rnd(0.7, 1.3) : rnd(0.4, 1.4) }; };
  function size() { dpr = Math.min(1.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(220, (W * H) / 7000)); while (items.length < n) items.push(make()); items.length = n; }
  size(); addEventListener('resize', size);
  addEventListener('pointermove', (e) => { mx = e.clientX / W - 0.5; my = e.clientY / H - 0.5; }, { passive: true });
  addEventListener('scroll', () => { const y = scrollY; vel += (y - lastY) * 0.0009; lastY = y; }, { passive: true });
  document.addEventListener('visibilitychange', () => { run = !document.hidden; if (run) { last = performance.now(); requestAnimationFrame(draw); } });
  function draw(t) {
    if (!run) return;
    if (isLite()) { g.clearRect(0, 0, W, H); cv.style.display = 'none'; return; } // no star field without the graphics card
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    vel *= 0.92; const v = 0.12 + Math.max(-2.5, Math.min(2.5, vel * 60)) ; // depth units per second
    cx += (mx - cx) * 0.05; cy += (my - cy) * 0.05;
    g.clearRect(0, 0, W, H);
    const F = Math.min(W, H) * 0.9, ox = W / 2 - cx * 120, oy = H / 2 - cy * 80, fast = Math.abs(v) > 0.6;
    for (const p of items) {
      p.z -= v * dt;
      if (p.z < 0.12) Object.assign(p, make(3)); else if (p.z > 3) Object.assign(p, make(0.15));
      const k = F / p.z / 2.2, X = ox + p.x * k, Y = oy + p.y * k; if (X < -80 || X > W + 80 || Y < -80 || Y > H + 80) continue;
      const a = Math.min(1, (3 - p.z) / 1.2) * Math.min(1, p.z / 0.35);
      if (p.f) { // a small clip frame
        const w = 26 * p.s * k / F * 2.2, h = w * 0.62; if (w < 2) continue;
        g.save(); g.translate(X, Y); g.rotate(p.r + cx * 0.5);
        g.globalAlpha = a * 0.42 * Math.min(1, (p.z - 0.12) / 0.6); g.strokeStyle = `rgb(${p.c})`; g.lineWidth = Math.max(0.6, w / 26);
        g.fillStyle = `rgba(${p.c},0.10)`; g.beginPath(); g.roundRect ? g.roundRect(-w / 2, -h / 2, w, h, w * 0.08) : g.rect(-w / 2, -h / 2, w, h); g.fill(); g.stroke();
        if (w > 18) { g.fillStyle = `rgba(${p.c},0.5)`; g.beginPath(); g.moveTo(-w * 0.12, -h * 0.18); g.lineTo(w * 0.14, 0); g.lineTo(-w * 0.12, h * 0.18); g.fill(); }
        g.restore();
      } else { // a star; when fast it draws a streak along its path
        const r = Math.max(0.5, 1.6 * p.s * (1.4 - p.z / 3)); g.globalAlpha = a * 0.7; g.fillStyle = `rgb(${p.c})`;
        if (fast) { const z2 = p.z + v * 0.06, k2 = F / z2 / 2.2; g.strokeStyle = `rgba(${p.c},${(a * 0.6).toFixed(2)})`; g.lineWidth = r; g.beginPath(); g.moveTo(X, Y); g.lineTo(ox + p.x * k2, oy + p.y * k2); g.stroke(); }
        else { g.beginPath(); g.arc(X, Y, r, 0, 6.283); g.fill(); }
      }
    }
    g.globalAlpha = 1; requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();

// the tour: the floating cards follow the mouse, each by its own depth
(function tourChips() {
  const t = $('.tour-3d'); if (!t) return;
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; t.style.setProperty('--mx', ((e.clientX / innerWidth - 0.5) * 2).toFixed(3)); t.style.setProperty('--my', ((e.clientY / innerHeight - 0.5) * 2).toFixed(3)); }, { passive: true });
})();

// the editor: the tracks come apart into layers in the air and fall into place as you scroll down to them
(function lanes3d() {
  const fig = $('#demo-lanes'); if (!fig || innerWidth <= 700) return;
  const img = $('img', fig), lx = document.createElement('div'); lx.className = 'lx';
  const bands = [[0, 80.5], [19.5, 71.2], [28.8, 61.8], [38.2, 51], [49, 42.5], [57.5, 31], [69, 20], [80, 8.5], [91.5, 0]];
  bands.forEach(([t, b], i) => { const c = document.createElement('img'); c.className = 'band3d'; c.dataset.shot = img.dataset.shot; c.src = img.src; c.alt = ''; c.setAttribute('aria-hidden', 'true');
    c.style.setProperty('--t', t + '%'); c.style.setProperty('--b', b + '%'); c.style.setProperty('--i', i - 4); lx.appendChild(c); });
  fig.appendChild(lx); fig.classList.add('x3d');
  const run = () => { const r = fig.getBoundingClientRect(), e = Math.max(0, Math.min(1, (r.top - innerHeight * 0.22) / (innerHeight * 0.6))); fig.style.setProperty('--e', (e * e * (3 - 2 * e)).toFixed(4)); };
  let tk = false; addEventListener('scroll', () => { if (!tk) { tk = true; requestAnimationFrame(() => { tk = false; run(); }); } }, { passive: true }); run();
})();
// the fact cards lean toward the mouse too
$$('.facts-in > div').forEach((el) => {
  el.classList.add('tilt');
  el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = el.getBoundingClientRect(); el.style.setProperty('--rx', (((e.clientX - r.left) / r.width - 0.5) * 12).toFixed(2)); el.style.setProperty('--ry', (-((e.clientY - r.top) / r.height - 0.5) * 10).toFixed(2)); el.classList.add('hover'); });
  el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', 0); el.style.setProperty('--ry', 0); el.classList.remove('hover'); });
});
