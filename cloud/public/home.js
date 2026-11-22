// Rewynd site: Arabic / English text, download link, FAQ, and one reveal for the screenshots.
const T = {
  ar: {
    skip: 'تخطَّ إلى المحتوى', n_save: 'الحفظ', n_edit: 'المحرّر', n_faq: 'أسئلة', n_dl: 'تحميل',
    h1: 'سجّل لعبك واحفظ لقطاتك، مجانًا.',
    lead: 'Rewynd يحتفظ بآخر دقائق من لعبك. اضغط Alt+F10 أو قل «ريويند»، فتُحفظ آخر دقيقة فورًا. خفيف على الجهاز، وبالعربية بالكامل.',
    dl: 'تحميل للويندوز', meta: 'مجاني · بلا حساب · ويندوز 10 و11',
    s1_t: 'احفظ بعد أن يحدث.',
    s1_p: 'التسجيل يعمل في الخلفية طوال الوقت. حدث شيء يستحق؟ احفظ آخر دقيقة أو آخر 5 دقائق، بالطريقة الأسهل لك:',
    w1_b: 'اختصار', w1_s: 'Alt+F10 لآخر دقيقة، وتغيّره كما تريد.',
    w2_b: 'كلمة تقولها', w2_s: 'قل «ريويند» أو Rewind بأي صوت، حتى في وسط الكلام. يعمل على جهازك بلا إنترنت.',
    w3_b: 'من هاتفك', w3_s: 'افتح صفحة Rewynd على هاتفك في شبكة الواي فاي نفسها واضغط حفظ.',
    s2_t: 'كل صوت في مسار باسمه.',
    s2_p: 'يعرف Rewynd كل برنامج يُصدر صوتًا ويضعه في مسار منفصل: اللعبة، ديسكورد، الميكروفون، المتصفح. في المحرّر ترفع صوتًا أو تكتمه دون أن يتأثر الباقي، وتقصّ اللقطة، وتُنشئ نسخة طولية لتيك توك.',
    f1_t: 'خفيف على الجهاز', f1_p: 'التسجيل على بطاقة الرسوميات، والتخزين المؤقت على القرص لا على الذاكرة، فلا تتأثر اللعبة.',
    f2_t: 'بالعربية بالكامل', f2_p: 'البرنامج والمحرّر والأوامر الصوتية بالعربية، وبالإنجليزية لمن يفضّلها.',
    f3_t: 'لقطاتك على جهازك', f3_p: 'لا حساب ولا رفع تلقائي. تشارك ما تريد فقط، حين تريد.',
    s3_t: 'لقطاتك في مكان واحد.', s3_p: 'مرتّبة حسب اللعبة واليوم، مع صور الشاشة. افتح أي لقطة لتعدّلها أو تنسخها وترسلها.',
    t1_b: 'الرئيسية', t1_s: 'احفظ آخر دقيقة بضغطة واحدة.', t2_b: 'اللقطات', t2_s: 'كل لقطاتك مرتّبة حسب اللعبة واليوم.', t3_b: 'المحرّر', t3_s: 'قصّ اللقطة واضبط كل صوت وحده.',
    faq_t: 'أسئلة شائعة', toast_t: 'حُفظت آخر دقيقة', toast_s: 'Game · 1:00',
    d_t: 'Rewynd للويندوز.', d_p: 'مجاني بالكامل. بلا حساب ولا إعلانات ولا علامة مائية.',
    foot: 'مجاني للويندوز', soon: 'الرابط قريبًا',
    alt_home: 'الصفحة الرئيسية في Rewynd: أزرار حفظ آخر دقيقة وآخر 5 و10 دقائق، وآخر اللقطات.',
    alt_menu: 'القائمة السريعة فوق اللعبة: حفظ آخر دقيقة، لقطة شاشة، وإعدادات سريعة.',
    alt_lanes: 'المحرّر: الفيديو في الأعلى، وتحته مسار صوت لكل برنامج باسمه.',
    alt_library: 'مكتبة اللقطات مرتّبة حسب اليوم واللعبة.', alt_editor: 'محرّر Rewynd: الفيديو في الأعلى ومسار لكل صوت.',
    faq: [
      ['هل هو مجاني فعلًا؟', 'نعم، مجاني بالكامل. لا اشتراك ولا نسخة مدفوعة ولا إعلانات ولا علامة مائية.'],
      ['هل سيُبطئ اللعبة؟', 'لا. التسجيل والترميز على بطاقة الرسوميات، والتخزين المؤقت على القرص لا على الذاكرة.'],
      ['هل الأمر الصوتي يفهم العربية؟', 'نعم. قل «ريويند» أو Rewind بأي صوت، هادئ أو عالٍ، وحتى في وسط الكلام، فتُحفظ اللقطة. يعمل على جهازك بلا إنترنت، ولا يحفظ شيئًا إذا قالها فيديو أو اللعبة.'],
      ['كيف تُفصل الأصوات؟', 'كل برنامج يُصدر صوتًا يأخذ مسارًا باسمه تلقائيًّا، حتى ستة مسارات في اللقطة، والباقي في مسار «أصوات أخرى».'],
      ['هل أحتاج إلى حساب؟', 'لا. لا يوجد أي تسجيل دخول في Rewynd.']
    ]
  },
  en: {
    skip: 'Skip to content', n_save: 'Saving', n_edit: 'Editor', n_faq: 'FAQ', n_dl: 'Download',
    h1: 'Record your games. Keep your clips. Free.',
    lead: 'Rewynd keeps the last minutes of your game. Press Alt+F10 or say “Rewind” and the last minute is saved. Light on your PC, and fully in Arabic too.',
    dl: 'Download for Windows', meta: 'Free · no account · Windows 10 and 11',
    s1_t: 'Save it after it happens.',
    s1_p: 'Recording runs in the background all the time. Something worth keeping? Save the last minute or the last 5, whichever way is easiest:',
    w1_b: 'A shortcut', w1_s: 'Alt+F10 for the last minute. Change it to anything.',
    w2_b: 'A word you say', w2_s: 'Say “Rewind” in any voice, even in the middle of talking. Works on your PC, offline.',
    w3_b: 'Your phone', w3_s: 'Open the Rewynd page on your phone on the same Wi-Fi and tap save.',
    s2_t: 'Every sound on its own track.',
    s2_p: 'Rewynd finds every app that plays sound and gives it its own track: the game, Discord, your mic, the browser. In the editor, turn one up or mute it without touching the rest, trim the clip, and make a vertical copy for TikTok.',
    f1_t: 'Light on your PC', f1_p: 'Recording runs on the graphics card and the buffer is on disk, not RAM, so the game is not affected.',
    f2_t: 'Fully in Arabic', f2_p: 'The app, the editor and voice commands in Arabic, and in English if you prefer.',
    f3_t: 'Your clips stay yours', f3_p: 'No account, no automatic upload. You share only what you choose.',
    s3_t: 'All your clips in one place.', s3_p: 'Sorted by game and day, with your screenshots. Open any clip to edit it, or copy it and send it.',
    t1_b: 'Home', t1_s: 'Save the last minute in one press.', t2_b: 'Clips', t2_s: 'Every clip, sorted by game and day.', t3_b: 'Editor', t3_s: 'Trim the clip and set each sound on its own.',
    faq_t: 'Questions', toast_t: 'Last minute saved', toast_s: 'Game · 1:00',
    d_t: 'Download Rewynd for Windows.', d_p: 'Completely free. No account, no ads, no watermark.',
    foot: 'Free for Windows', soon: 'Link coming soon',
    alt_home: 'Rewynd home: buttons to save the last 1, 5 and 10 minutes, and the latest clips.',
    alt_menu: 'The quick menu over a game: save the last minute, screenshot, and quick settings.',
    alt_lanes: 'The editor: the video on top, and under it a sound track for each app by name.',
    alt_library: 'The clip library, sorted by day and game.', alt_editor: 'The Rewynd editor: the video on top and a track for each sound.',
    faq: [
      ['Is it really free?', 'Yes, completely. No subscription, no paid tier, no ads, no watermark.'],
      ['Will it slow my game?', 'No. Capture and encoding run on the graphics card, and the buffer is on disk, not RAM.'],
      ['Does the voice command understand Arabic?', 'Yes. Say “Rewind” or «ريويند» in any voice, quiet or loud, even mid-sentence. It works offline and ignores the word when a video or the game says it.'],
      ['How are sounds separated?', 'Every app that plays sound gets a track with its name automatically, up to six per clip; the rest go on “Other sounds”.'],
      ['Do I need an account?', 'No. There is no sign-in anywhere in Rewynd.']
    ]
  }
};
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
let lang = document.documentElement.lang === 'en' ? 'en' : 'ar', latest = null;

function render() {
  const L = T[lang], root = document.documentElement;
  root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = lang === 'ar' ? 'Rewynd — سجّل لعبك واحفظ لقطاتك' : 'Rewynd — record your games, keep your clips';
  $$('[data-t]').forEach((e) => { if (L[e.dataset.t] != null) e.textContent = L[e.dataset.t]; });
  $$('[data-shot]').forEach((i) => { const k = i.dataset.shot; i.src = `/shots/${k}-${lang}.webp`; i.alt = L['alt_' + k.replace('v2-', '').replace('menucrop', 'menu')] || ''; });
  $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية';
  $('#faqs').innerHTML = L.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><div class="ans"><p>${esc(a)}</p></div></details>`).join('');
  bindFaq(); showVersion();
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
    const shots = $$('.tz', tour), steps = $$('.tour-steps li', tour);
    const a = span(p, 0.42, 0.52), b = span(p, 0.72, 0.82); // home -> clips -> editor
    const vis = [1 - a, a * (1 - b), b];
    shots.forEach((s, i) => { s.style.opacity = i === 0 ? 1 : vis[i].toFixed(3); s.style.transform = `scale(${(1.04 - 0.04 * vis[i]).toFixed(4)})`; });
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
