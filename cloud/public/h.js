// Qumrh home: Arabic / English text, the scroll scenes, the download link and the FAQ.
'use strict';
const T = {
  ar: {
    skip: 'تخطَّ إلى المحتوى', n_save: 'الحفظ', n_edit: 'المحرّر', n_share: 'المشاركة', n_games: 'الألعاب', n_faq: 'أسئلة', n_dl: 'تحميل',
    k_rec: 'يسجّل الآن', h1a: 'كل لحظة', h1b: 'ترجع لك',
    lead: 'احفظ آخر دقيقة من لعبك بضغطة أو بكلمة. مجاني، خفيف، وبالعربية بالكامل.',
    dl: 'تحميل للويندوز', p1: 'ويندوز 10 و11', p2: 'مجاني', p3: 'بلا إعلانات', soon: 'الرابط قريبًا',
    s_t: 'احفظ', s_c: 'اضغط ALT+F10 لتحفظ اللي حصل حالًا', toast_t: 'حُفظت آخر دقيقة',
    w1_b: 'اختصار', w1_s: 'Alt+F10 لآخر دقيقة، وتقدر تغيّره.', w2_b: 'كلمة تقولها', w2_s: 'قل «ريويند» بأي صوت، حتى في وسط الكلام. من غير إنترنت.', w3_b: 'من موبايلك', w3_s: 'افتح صفحة Qumrh على موبايلك واضغط حفظ.',
    e_t: 'عدّل', e_c: 'محرر جوه البرنامج: قص، افصل الأصوات، اكتب ترجمة، واعمل نسخة طولية',
    l1: 'القص', l2: 'الأصوات', l3: 'نسخة طولية', l4: 'الترجمة', ln1: 'اللعبة', ln3: 'المايك', cap1: 'لا لا لا', cap2: 'ريويند!!',
    sh_t: 'شارك', sh_c: 'رابط فوري يشتغل في Discord وواتساب وأي مكان', stk: 'استنّى…', post_g: 'VALORANT · الآن', copy: 'نسخ', copied: 'اتنسخ',
    v_pub: 'للجميع', v_link: 'من معه الرابط', v_fol: 'المتابعون', v_me: 'أنا فقط',
    sh_p: 'انشر في مجتمع Qumrh أو ابعت الرابط على طول، واختار مين يشوف كل لقطة.',
    g_t: 'سجّل أي لعبة<br>بتلعبها', g_c: 'من الرانكد للعب مع أصحابك للسولو، احتفظ باللحظات اللي عايز تشوفها تاني',
    u1_l: 'رانكد', u1_t: 'الإيس اللي رقّاك', u1_p: 'اللحظة اللي غيّرت الماتش محفوظة قبل ما تفكر فيها.',
    u2_l: 'مع أصحابك', u2_t: 'ضحك مع الشلة', u2_p: 'الوقعات الغريبة والمكسب في آخر ثانية، محفوظين عشان تتفرجوا عليهم تاني.', b1: 'هههههه رجّعها', b2: 'ريويند!!', b3: 'ابعتها في الجروب',
    u3_l: 'سولو', u3_t: 'الرن اللي من غير غلطة', u3_p: 'كل محاولة محفوظة ومتظبطة حسب اللعبة واليوم.', r1: 'أسرع رن', r2: 'البوس من غير ضرر', r3: 'قفزة مستحيلة',
    vt_l: 'تيك توك · ريلز · شورتس', vt_t: 'فيديو طولي<br>بضغطة', vt_p: 'حوّل أي لقطة لفيديو 1080×1920: وشّك فوق واللعبة تحت، أو اللعبة كاملة بخلفية مموّهة، ومعاها ترجمة لكلامك بتتكتب على جهازك.',
    vt1: 'ثلاث أشكال جاهزة', vt2: 'ترجمة عربي وإنجليزي', vt3: 'منسوخ وجاهز للرفع', pw1: 'مش', pw2: 'مصدق', pw3: 'اللي', pw4: 'حصل',
    lb_t: 'كل لقطاتك<br>في مكان واحد', lb_p: 'مترتبة حسب اللعبة واليوم، ومعاها صور الشاشة. افتح أي لقطة تعدّلها أو تنشرها.', lt1: 'كل اللقطات', lt2: 'الألعاب', lt3: 'صور الشاشة', lt4: 'المفضلة',
    f1_t: 'خفيف على الجهاز', f1_p: 'التسجيل على كارت الشاشة والتخزين المؤقت على الهارد، فاللعبة ما بتتأثرش.',
    f2_t: 'بالعربي بالكامل', f2_p: 'البرنامج والمحرر والأوامر الصوتية بالعربي، وبالإنجليزي لو تحب.',
    f3_t: 'كل صوت لوحده', f3_p: 'اللعبة وDiscord والمايك والمتصفح، كل واحد في مسار باسمه.',
    f4_t: 'لقطاتك عندك', f4_p: 'مفيش رفع لوحده. بتشارك اللي انت عايزه بس، وقت ما تحب.',
    st1: 'ثانية بضغطة واحدة', st2: 'مسارات صوت منفصلة', st3: 'إعلانات أو علامة مائية', st4: 'مجاني',
    faq_t: 'أسئلة شائعة', d_t: 'جاهز ترجّع اللحظة؟', d_c: 'مجاني. بلا إعلانات. بلا علامة مائية.',
    foot: 'مجاني للويندوز', fc1: 'البرنامج', fc2: 'المساعدة', f_priv: 'الخصوصية', f_terms: 'شروط الاستخدام',
    faq: [
      ['هل هو مجاني فعلًا؟', 'أيوه، مجاني بالكامل. مفيش اشتراك ولا نسخة مدفوعة ولا إعلانات ولا علامة مائية.'],
      ['هل هيبطّأ اللعبة؟', 'لا. التسجيل والترميز على كارت الشاشة، والتخزين المؤقت على الهارد مش على الرامات.'],
      ['الأمر الصوتي بيفهم عربي؟', 'أيوه. قول «ريويند» أو Rewind بأي صوت، حتى في وسط الكلام، واللقطة تتحفظ. بيشتغل على جهازك من غير إنترنت.'],
      ['الأصوات بتتفصل إزاي؟', 'كل برنامج بيطلع صوت بياخد مسار باسمه لوحده، لحد ستة مسارات في اللقطة، والباقي في مسار «أصوات أخرى».'],
      ['محتاج حساب؟', 'لا للتسجيل والتعديل والمشاركة بالروابط. الحساب (بـ Discord أو Google) بس لو عايز تنشر في مجتمع Qumrh وتتابع أصحابك وتعلّق.'],
      ['النشر في المجتمع مجاني؟', 'أيوه. اللقطة بتتنشر بجودة 720p ولحد دقيقة، وتقدر تختار مين يشوفها: الكل، أو اللي معاه الرابط، أو المتابعين، أو انت بس.'],
      ['أقدر أنقل لقطاتي من برنامج تسجيل تاني؟', 'أيوه. Qumrh بيدوّر على لقطاتك القديمة في فولدر الفيديوهات وينسخها لمكتبتك مترتبة حسب اللعبة، والأصلية بتفضل مكانها.'],
    ],
  },
  en: {
    skip: 'Skip to content', n_save: 'Save', n_edit: 'Editor', n_share: 'Share', n_games: 'Games', n_faq: 'FAQ', n_dl: 'Download',
    k_rec: 'Recording now', h1a: 'Every moment', h1b: 'Rewound',
    lead: 'Save the last minute of your game with a key or a word. Free, light, and fully in Arabic too.',
    dl: 'Download for Windows', p1: 'Windows 10 & 11', p2: 'Free', p3: 'No ads', soon: 'Link coming soon',
    s_t: 'Save', s_c: 'Press ALT+F10 to keep what just happened', toast_t: 'Last minute saved',
    w1_b: 'A shortcut', w1_s: 'Alt+F10 for the last minute. Change it to anything.', w2_b: 'A word you say', w2_s: 'Say “Rewind” in any voice, even mid-sentence. Offline.', w3_b: 'Your phone', w3_s: 'Open the Qumrh page on your phone and tap save.',
    e_t: 'Edit', e_c: 'A built-in editor: trim, split every sound, add captions, make a vertical copy',
    l1: 'Trim', l2: 'Sound', l3: 'Vertical', l4: 'Captions', ln1: 'Game', ln3: 'Mic', cap1: 'no no no', cap2: 'Rewind!!',
    sh_t: 'Share', sh_c: 'An instant link that plays in Discord, WhatsApp and anywhere', stk: 'wait for it…', post_g: 'VALORANT · just now', copy: 'Copy', copied: 'Copied',
    v_pub: 'Public', v_link: 'Anyone with the link', v_fol: 'Followers', v_me: 'Only me',
    sh_p: 'Post to the Qumrh community or just send the link, and choose who can see each clip.',
    g_t: 'Clip any game<br>you play', g_c: 'From ranked to squad nights to solo runs, keep the moments you want to watch again',
    u1_l: 'Ranked', u1_t: 'The ace that ranked you up', u1_p: 'The play that turned the match, saved before you even think about it.',
    u2_l: 'Squad', u2_t: 'Laughs with your friends', u2_p: 'Weird fails and last-second wins, saved so you can watch them together again.', b1: 'LMAO rewind it', b2: 'Rewind!!', b3: 'send it to the group',
    u3_l: 'Solo', u3_t: 'The no-mistake run', u3_p: 'Every attempt kept and sorted by game and day.', r1: 'Fastest run', r2: 'No-damage boss', r3: 'Impossible jump',
    vt_l: 'TikTok · Reels · Shorts', vt_t: 'Vertical video<br>in one click', vt_p: 'Turn any clip into 1080×1920: your face on top and the game below, or the whole game on a blurred background, with captions of what you say written on your PC.',
    vt1: 'Three ready layouts', vt2: 'Arabic and English captions', vt3: 'Copied, ready to upload', pw1: 'I', pw2: 'can’t', pw3: 'believe', pw4: 'that',
    lb_t: 'All your clips<br>one place', lb_p: 'Sorted by game and day, with your screenshots. Open any clip to edit it or post it.', lt1: 'All clips', lt2: 'Games', lt3: 'Screenshots', lt4: 'Favorites',
    f1_t: 'Light on your PC', f1_p: 'Recording runs on the graphics card and the buffer lives on disk, so your game is not affected.',
    f2_t: 'Fully in Arabic', f2_p: 'The app, the editor and voice commands in Arabic, and in English if you prefer.',
    f3_t: 'Every sound apart', f3_p: 'Game, Discord, mic and browser, each on its own named track.',
    f4_t: 'Your clips stay yours', f4_p: 'Nothing uploads on its own. You share only what you want, when you want.',
    st1: 'seconds in one press', st2: 'separate sound tracks', st3: 'ads or watermarks', st4: 'free',
    faq_t: 'Questions', d_t: 'Ready to rewind?', d_c: 'Free. No ads. No watermark.',
    foot: 'Free for Windows', fc1: 'Product', fc2: 'Help', f_priv: 'Privacy', f_terms: 'Terms of use',
    faq: [
      ['Is it really free?', 'Yes, completely. No subscription, no paid tier, no ads, no watermark.'],
      ['Will it slow my game?', 'No. Capture and encoding run on the graphics card, and the buffer is on disk, not RAM.'],
      ['Does the voice command understand Arabic?', 'Yes. Say “Rewind” in English or Arabic, in any voice, even mid-sentence, and the clip is saved. It works offline on your PC.'],
      ['How are sounds separated?', 'Every app that plays sound gets a track with its name, up to six per clip; the rest go on “Other sounds”.'],
      ['Do I need an account?', 'Not for recording, editing or sharing links. An account (Discord or Google) is only for posting to the Qumrh community, following friends and commenting.'],
      ['Is posting to the community free?', 'Yes. Clips are posted in 720p, up to a minute, and you choose who sees each one: everyone, anyone with the link, followers, or only you.'],
      ['Can I bring my clips from another recording app?', 'Yes. Qumrh looks for your old clips in your Videos folder and copies them into your library, sorted by game. The originals stay where they are.'],
    ],
  },
};
const GAMES = ['VALORANT', 'Counter-Strike 2', 'EA SPORTS FC 26', 'Fortnite', 'Minecraft', 'Grand Theft Auto V', 'Rocket League', 'Apex Legends', 'League of Legends', 'Call of Duty: Warzone', 'Roblox', 'Rust', 'Dota 2', 'ELDEN RING', 'Marvel Rivals', 'PUBG: BATTLEGROUNDS', 'Overwatch 2', 'Rainbow Six Siege', 'FiveM', 'eFootball', 'Dead by Daylight', 'War Thunder', 'Palworld', 'Helldivers 2'];
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let lang = document.documentElement.lang === 'en' ? 'en' : 'ar', latest = null;
const L = (k) => T[lang][k] ?? T.en[k] ?? '';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// without the graphics card the page drops the costly effects (twinkling dots, blur)
const lite = (() => { try { const c = document.createElement('canvas'), gl = c.getContext('webgl'); if (!gl) return true; const d = gl.getExtension('WEBGL_debug_renderer_info'), r = d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''; return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(r); } catch (e) { return true; } })();

function render() {
  const de = document.documentElement; de.lang = lang; de.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = lang === 'ar' ? 'Qumrh — سجّل لعبك واحفظ لقطاتك' : 'Qumrh — record your games, keep your clips';
  $$('[data-t]').forEach((el) => { const v = L(el.dataset.t); if (v) el.textContent = v; });
  $$('[data-th]').forEach((el) => { el.innerHTML = L(el.dataset.th); });
  $$('#lang, #lang2').forEach((b) => (b.textContent = lang === 'ar' ? 'English' : 'العربية'));
  $$('[data-shot]').forEach((i) => (i.src = `/shots/${i.dataset.shot}-${lang}.webp?v=7`));
  $$('[data-page]').forEach((a) => (a.href = `/${a.dataset.page}?lang=${lang}`));
  $('#faqs').innerHTML = L('faq').map(([q, a], i) => `<details class="q"><summary><span class="mono n">${String(i + 1).padStart(2, '0')}</span><span>${esc(q)}</span><i class="pl"></i></summary><div class="ans"><div>${esc(a)}</div></div></details>`).join('');
  bindFaq(); showVersion();
}
const flip = () => { lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('lang', lang); } catch (e) {} render(); setNav(false); };
$('#lang').onclick = flip; $('#lang2').onclick = flip;

// header: solid after the top; the phone menu
const nav = $('#nav'), setNav = (on) => { nav.classList.toggle('open', on); $('#burger').setAttribute('aria-expanded', String(on)); document.body.style.overflow = on ? 'hidden' : ''; };
$('#burger').onclick = () => setNav(!nav.classList.contains('open'));
$$('#sheet a').forEach((a) => (a.onclick = () => setNav(false)));

// download link (latest version from the server)
async function download() { try { latest = await (await fetch('/api/latest')).json(); } catch (e) { latest = {}; } showVersion(); }
function showVersion() {
  const ok = latest && latest.url;
  $$('[data-dl]').forEach((b) => { if (ok) { b.href = latest.url; b.classList.remove('disabled'); } else if (latest) { b.removeAttribute('href'); b.classList.add('disabled'); } });
  $$('[data-ver]').forEach((v) => (v.textContent = ok ? 'v' + latest.version : latest ? L('soon') : ''));
}

function bindFaq() {
  $$('#faqs details').forEach((d) => { $('summary', d).onclick = (e) => { e.preventDefault(); const on = !d.classList.contains('on'); if (on) d.open = true; requestAnimationFrame(() => d.classList.toggle('on', on)); if (!on) setTimeout(() => (d.open = false), 340); }; });
}

// game names, in two moving rows
(function marquee() {
  const half = Math.ceil(GAMES.length / 2), a = GAMES.slice(0, half), b = GAMES.slice(half);
  const row = (list) => { const h = list.map((g) => `<span class="tile">${esc(g)}</span>`).join(''); return h + h; };
  $('#mq1').innerHTML = row(a); $('#mq2').innerHTML = row(b);
})();

// hero: a recording counter and a soft light that follows the pointer
(function hero() {
  const tc = $('#hero-tc'); let s = 59 * 60 + 47;
  setInterval(() => { s++; const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; tc.textContent = [h, m, x].map((n) => String(n).padStart(2, '0')).join(':'); }, 1000);
  const h = $('.hero'); h.addEventListener('pointermove', (e) => { const r = h.getBoundingClientRect(); h.style.setProperty('--mx', e.clientX - r.left + 'px'); h.style.setProperty('--my', e.clientY - r.top + 'px'); });
})();

// a few dots of the grid light up and fade, like pixels on a screen
(function twinkle() {
  const cv = $('#twinkle'); if (!cv || lite) return;
  const g = cv.getContext('2d'), STEP = 11; let W = 0, H = 0, dpr = 1, pts = [], run = true, last = 0;
  const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
  const spawn = () => ({ x: Math.floor(Math.random() * W / STEP) * STEP + STEP / 2, y: Math.floor(Math.random() * H / STEP) * STEP + STEP / 2, t: 0, d: 1.2 + Math.random() * 2.4, y2: Math.random() < 0.18 });
  size(); addEventListener('resize', size);
  pts = Array.from({ length: Math.round(W * H / 9000) }, () => { const p = spawn(); p.t = Math.random() * p.d; return p; });
  new IntersectionObserver(([e]) => { run = e.isIntersecting; if (run) requestAnimationFrame(draw); }).observe(cv);
  function draw(t) {
    if (!run) return; const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    g.clearRect(0, 0, W, H);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]; p.t += dt; if (p.t > p.d) { pts[i] = spawn(); continue; }
      const a = Math.sin(Math.PI * p.t / p.d); g.fillStyle = p.y2 ? `rgba(255,201,60,${a * 0.85})` : `rgba(235,236,240,${a * 0.6})`; g.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();

// pinned scenes: each knows how far through it the page is (--p from 0 to 1)
const scenes = $$('.scene');
const film = $('#film'), keys = $$('#save .key:not(.mini)'), saveSec = $('#save');
let saved = false, filmX = 0;
function onScroll() {
  const vh = innerHeight;
  nav.classList.toggle('solid', scrollY > 30);
  for (const s of scenes) {
    const r = s.getBoundingClientRect(), len = r.height - vh; const p = Math.max(0, Math.min(1, -r.top / Math.max(1, len)));
    s.style.setProperty('--p', p.toFixed(4));
    if (s === saveSec) {
      // the keys go down at a third of the way, the tape runs back and the clip is saved
      const press = p > 0.3 && p < 0.42 ? 1 : 0; keys.forEach((k) => k.style.setProperty('--k', press));
      const back = Math.max(0, Math.min(1, (p - 0.3) / 0.25));
      filmX = (lang === 'ar' ? -1 : 1) * (back * 700 - p * 120); film.style.setProperty('--film', filmX.toFixed(1)); film.classList.toggle('rw', p > 0.3 && p < 0.55);
      const toast = Math.max(0, Math.min(1, (p - 0.4) * 8)); s.style.setProperty('--toast', toast.toFixed(3));
      if (p > 0.4 && !saved) { saved = true; } else if (p < 0.3) saved = false;
    }
  }
  const sh = $('#share'); if (sh) { const r = sh.getBoundingClientRect(); sh.style.setProperty('--sy', ((vh - r.top) * 0.25).toFixed(1)); }
}
let tick = false; addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; onScroll(); }); } }, { passive: true });
addEventListener('resize', onScroll);

// things fade in when they come into view; numbers count up
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
$$('.reveal').forEach((el) => io.observe(el));
const cio = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return; cio.unobserve(e.target);
  const el = e.target, to = Number(el.dataset.count), suf = el.dataset.suf || '', t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / 1400), v = Math.round(to * (1 - Math.pow(1 - k, 3))); el.textContent = v + suf; if (k < 1) requestAnimationFrame(step); };
  if (to === 0) el.textContent = '0'; else requestAnimationFrame(step);
}), { threshold: 0.5 });
$$('[data-count]').forEach((el) => cio.observe(el));

// share: the link is copied, the hearts go up, and the "who can see it" choice moves along
(function shareLoop() {
  const host = location.host || 'qumrh'; const url = $('.linkbar .url'); if (url) url.firstChild.textContent = host + '/p/';
  const cp = $('#copy'), likes = $('#likes'), vis = $$('.vis span'); let i = 0, n = 128;
  setInterval(() => {
    cp.classList.add('done'); cp.textContent = L('copied'); setTimeout(() => { cp.classList.remove('done'); cp.textContent = L('copy'); }, 1300);
    n += 1 + Math.floor(Math.random() * 4); likes.textContent = n;
    vis.forEach((v) => v.classList.remove('on')); i = (i + 1) % vis.length; vis[i].classList.add('on');
  }, 2600);
})();

// phone captions: the spoken word lights up
(function captions() {
  const ws = $$('.cap-line .w'); let i = 0;
  setInterval(() => { ws.forEach((w) => w.classList.remove('on')); ws[i % ws.length].classList.add('on'); i++; }, 520);
})();

render(); onScroll(); download();
