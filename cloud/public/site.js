// Rewynd site — one continuous scroll-driven film. Arabic is light, pan-Arab everyday language (understood everywhere).
const T = {
  ar: {
    n_story: 'كيف يعمل', n_try: 'جرّبه', n_feat: 'المميزات', n_faq: 'أسئلة', n_dl: 'حمّله مجانًا',
    eyebrow: 'مجاني دائمًا · بدون حساب · بدون إعلانات',
    h1: 'احفظ اللقطة <em>بعد</em> ما تحصل.',
    lead: 'Rewynd يعمل في الخلفية ويحتفظ لك بآخر دقائق من شاشتك. قل جملتك أو اضغط زرًا، وتُحفظ اللقطة فورًا، وكل صوت في مسار منفصل.',
    cta: 'حمّله لويندوز', cta2: 'شاهد كيف يعمل', scroll: 'مرّر للأسفل',
    manifesto: 'كل لحظة *حلوة* في اللعب تستاهل أن تُحفظ — حتى لو *ما كنت* مستعد لها.',
    phrase: 'سجّل اللقطة', saved: 'تم حفظ اللقطة', t_game: 'اللعبة', t_mic: 'الميكروفون',
    chapters: [
      ['01', 'يعمل <em>في الخلفية.</em>', 'أنت تلعب كالعادة، وRewynd يحتفظ بآخر دقائق من الشاشة على القرص وليس على الرام، فلن تشعر به أبدًا.'],
      ['02', 'قل <em>جملتك.</em>', 'صارت لقطة رهيبة؟ قل الجملة التي سجّلتها بصوتك، بالعربي أو بأي لغة، ويداك ما زالتا على اللعبة.'],
      ['03', 'يرجع <em>بالزمن.</em>', 'Rewynd يرجع للخلف ويمسك آخر 30 ثانية — أو 5 دقائق، أو المدة التي تختارها — ويحفظها في نفس اللحظة.'],
      ['04', 'كل صوت <em>منفصل.</em>', 'اللعبة وديسكورد والميكروفون، كل واحد في مسار خاص. تريد كتم أصحابك وإبقاء صوت اللعبة؟ لك ذلك.'],
      ['05', 'شاركها <em>في ثانية.</em>', 'خذ رابطًا يفتحه أي شخص ويشاهد، أو أرسلها مباشرة إلى ديسكورد وواتساب وتيك توك.']
    ],
    k_kick: 'بالأرقام', k1: 'حسابات تحتاجها', k2: 'إعلانات، أبدًا', k3: 'مبلغ تدفعه', k4: 'مسارات صوت منفصلة',
    p_kick: 'جرّبه بيدك', p_title: 'كل شيء هنا <em>تقدر تلمسه.</em>',
    pg1_tag: 'زر الحفظ', pg1_t: 'اضغط Alt + F10 على لوحة المفاتيح', pg1_hint: 'أو اضغط على الزرّين في الأعلى ↑',
    pg2_tag: 'الصوت', pg2_t: 'اكتم أي مسار وحده',
    pg3_tag: 'الضغط', pg3_t: 'اسحب لتصغير الحجم', pg3_ok: 'مناسب لديسكورد ✓',
    pg4_tag: 'التعديل', pg4_t: 'قص إطارًا بإطار',
    pg5_tag: 'الشاشات', pg5_t: 'سجّل عدة شاشات معًا',
    f_kick: 'وأيضًا', f_title: 'برنامج واحد. <em>فيه كل شيء.</em>',
    feats: [
      ['ram', 'خفيف جدًا', 'التخزين المؤقت على القرص لا على الذاكرة، والتسجيل على بطاقة الرسوميات. جهازك لن يشعر بشيء.'],
      ['ns', 'صوت مايك نقي', 'عزل ضوضاء بالذكاء الاصطناعي يزيل صوت المروحة ولوحة المفاتيح ويجعل صوتك واضحًا.'],
      ['keys', 'زر لكل مدة', 'Alt+F10 لدقيقة، Alt+F9 لخمس دقائق — أزرار ومدد كما تحب، ومعها لقطة شاشة وتسجيل طويل.'],
      ['link', 'روابط بدون حساب', 'ارفع واحصل على رابط. الرابط يُحذف تلقائيًا بعد مدة، والفيديو يبقى عندك على جهازك.'],
      ['ds', 'ديسكورد بضغطة', 'أرسل إلى قناة الديسكورد مباشرة، أو شارك على X وواتساب وتيليجرام وريديت.'],
      ['update', 'يحدّث نفسه', 'أي تحديث جديد يصلك داخل البرنامج بدون أن تبحث عن شيء.']
    ],
    d_title: 'لقطتك القادمة *مسجّلة* من الآن.', d_sub: 'مجاني اليوم ومجاني دائمًا. بدون حساب، بدون علامة مائية، بدون فترة تجربة.',
    d_btn: 'حمّل Rewynd', d_req: 'ويندوز 10 (2004+) أو 11 · 64-بت', soon: 'قريبًا جدًا',
    q_kick: 'أسئلة', q_title: 'أشياء <em>قد تسأل عنها.</em>',
    faq: [
      ['هل هو مجاني فعلًا؟', 'نعم، مجاني بالكامل. لا اشتراك ولا نسخة مدفوعة ولا إعلانات ولا علامة مائية.'],
      ['هل سيُبطئ اللعبة؟', 'لا. التسجيل والترميز على بطاقة الرسوميات، والتخزين المؤقت على القرص لا على الذاكرة، فجهازك يبقى سريعًا.'],
      ['هل الأمر الصوتي يفهم العربي؟', 'نعم. تسجّل جملتك بصوتك 3 مرات بأي لغة، ويتعرّف عليها بدون إنترنت.'],
      ['كم يبقى الرابط؟', 'الروابط مؤقتة وتُحذف تلقائيًا. الفيديو الأصلي يبقى على جهازك دائمًا.'],
      ['هل أحتاج إلى حساب؟', 'لا أبدًا. لا يوجد أي تسجيل دخول في Rewynd.']
    ],
    scenes: { hero: 'البداية', manifesto: 'الفكرة', story: 'كيف يعمل', numbers: 'بالأرقام', try: 'جرّبه', features: 'المميزات', download: 'التحميل', faq: 'أسئلة' },
    foot: '© Rewynd — صُنع ليبقى مجانيًا.', clip: 'لقطة'
  },
  en: {
    n_story: 'How it works', n_try: 'Try it', n_feat: 'Features', n_faq: 'FAQ', n_dl: 'Get it free',
    eyebrow: 'Free forever · No account · No ads',
    h1: 'Save the moment <em>after</em> it happens.',
    lead: 'Rewynd quietly keeps the last minutes of your screen. Say your phrase or hit a key — the clip is saved instantly, every sound on its own track.',
    cta: 'Download for Windows', cta2: 'See how it works', scroll: 'Scroll',
    manifesto: 'Every *great* moment in a game deserves to be kept — even when you *weren’t* ready for it.',
    phrase: 'Rewynd that', saved: 'Clip saved', t_game: 'Game', t_mic: 'Mic',
    chapters: [
      ['01', 'Always <em>rolling.</em>', 'You play as usual. Rewynd keeps the last minutes of your screen on disk — not in RAM — so you never feel it.'],
      ['02', 'Just <em>say it.</em>', 'Something epic happened? Say the phrase you recorded in your own voice, in any language. Hands stay on the game.'],
      ['03', 'It <em>rewinds.</em>', 'Rewynd jumps back and grabs the last 30 seconds — or 5 minutes, or whatever you chose — instantly.'],
      ['04', 'Every sound, <em>separate.</em>', 'Game, Discord and mic each get their own track. Mute your friends and keep the game? Your call.'],
      ['05', 'Share it <em>in a second.</em>', 'Get a link anyone can watch, or send it straight to Discord, WhatsApp and TikTok.']
    ],
    k_kick: 'By the numbers', k1: 'accounts needed', k2: 'ads, ever', k3: 'dollars to pay', k4: 'separate audio tracks',
    p_kick: 'Hands on', p_title: 'Everything here <em>is touchable.</em>',
    pg1_tag: 'Save key', pg1_t: 'Press Alt + F10 on your keyboard', pg1_hint: 'or tap the keys above ↑',
    pg2_tag: 'Audio', pg2_t: 'Mute any track on its own',
    pg3_tag: 'Compress', pg3_t: 'Drag to shrink the size', pg3_ok: 'Fits Discord ✓',
    pg4_tag: 'Editor', pg4_t: 'Trim frame by frame',
    pg5_tag: 'Screens', pg5_t: 'Record several screens at once',
    f_kick: 'And also', f_title: 'One app. <em>Everything in it.</em>',
    feats: [
      ['ram', 'Light as air', 'The buffer lives on disk, not RAM, and capture runs on your graphics card. Your PC won’t notice.'],
      ['ns', 'Clean mic', 'AI noise isolation removes fans and keyboard clicks so your voice comes through clean.'],
      ['keys', 'A key per length', 'Alt+F10 for a minute, Alt+F9 for five — your keys, your lengths. Screenshots and long recordings too.'],
      ['link', 'Links, no account', 'Upload and get a link. It deletes itself later; the clip stays on your PC.'],
      ['ds', 'One-click Discord', 'Post to a Discord channel instantly, or share to X, WhatsApp, Telegram and Reddit.'],
      ['update', 'Updates itself', 'New versions arrive inside the app — nothing to hunt for.']
    ],
    d_title: 'Your next highlight is *already* recorded.', d_sub: 'Free today, free forever. No account, no watermark, no trial.',
    d_btn: 'Download Rewynd', d_req: 'Windows 10 (2004+) or 11 · 64-bit', soon: 'Coming soon',
    q_kick: 'Questions', q_title: 'Good <em>to know.</em>',
    faq: [
      ['Is it really free?', 'Yes, completely. No subscription, no paid tier, no ads, no watermark.'],
      ['Will it slow my game?', 'No. Capture and encoding run on the graphics card, and the buffer is on disk, not RAM.'],
      ['Does the voice trigger understand my language?', 'Yes. You record your phrase three times in your own voice, any language, and it works offline.'],
      ['How long do links last?', 'Links are temporary and delete themselves. The original clip always stays on your PC.'],
      ['Do I need an account?', 'No. There is no sign-in anywhere in Rewynd.']
    ],
    scenes: { hero: 'Intro', manifesto: 'The idea', story: 'How it works', numbers: 'Numbers', try: 'Try it', features: 'Features', download: 'Download', faq: 'FAQ' },
    foot: '© Rewynd — made to stay free.', clip: 'Clip'
  }
};

const ICONS = {
  ram: '<path d="M4 7h16v10H4zM8 7v10M12 7v10M16 7v10M2 10h2M2 14h2M20 10h2M20 14h2" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  ns: '<rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M3 3l18 18" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  keys: '<rect x="2" y="6" width="20" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6 10h1M10 10h1M14 10h1M18 10h1M7 14h10" stroke="currentColor" stroke-width="1.6"/>',
  link: '<path fill="none" stroke="currentColor" stroke-width="1.7" d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  ds: '<path fill="currentColor" d="M19.6 5.3A16 16 0 0 0 15.6 4l-.5 1a15 15 0 0 0-6.2 0L8.4 4a16 16 0 0 0-4 1.3C1.9 9.1 1.2 12.8 1.5 16.4a16 16 0 0 0 4.9 2.5l1-1.6a10 10 0 0 1-1.6-.8l.4-.3a11.4 11.4 0 0 0 9.6 0l.4.3-1.6.8 1 1.6a16 16 0 0 0 4.9-2.5c.4-4.2-.7-7.8-2.9-11.1zM8.5 14.2c-1 0-1.7-.9-1.7-2s.8-2 1.7-2 1.8.9 1.7 2-.8 2-1.7 2zm7 0c-1 0-1.7-.9-1.7-2s.8-2 1.7-2 1.8.9 1.7 2-.7 2-1.7 2z"/>',
  update: '<path fill="none" stroke="currentColor" stroke-width="1.7" d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>'
};

let lang = document.documentElement.lang === 'ar' ? 'ar' : 'en';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isRTL = () => document.documentElement.dir === 'rtl';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

function splitWords(el) {
  const tmp = document.createElement('div'); tmp.innerHTML = el.innerHTML; let i = 0; const out = [];
  tmp.childNodes.forEach((n) => {
    if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach((w) => out.push(/^\s+$/.test(w) || !w ? w : `<span class="w"><span style="--i:${i++}">${w}</span></span>`));
    else out.push(`<span class="w"><span style="--i:${i++}">${n.outerHTML}</span></span>`);
  });
  el.innerHTML = out.join('');
}
// "*word*" = gold word. Returns spans for scroll-lit text.
const litWords = (txt, cls = '') => txt.split(/\s+/).map((w) => { const g = /^\*.*\*[.,—]*$/.test(w) || /^\*/.test(w); const clean = w.replace(/\*/g, ''); return `<span class="${cls}${g ? ' gold' : ''}">${clean}</span>`; }).join(' ');

function render() {
  const L = T[lang];
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $$('[data-t]').forEach((e) => (e.textContent = L[e.dataset.t]));
  $$('[data-h]').forEach((e) => (e.innerHTML = L[e.dataset.h]));
  $$('.split').forEach(splitWords);
  $('#lang').textContent = lang === 'ar' ? 'English' : 'عربي';
  $('#manifesto').innerHTML = litWords(L.manifesto);
  $('#dltitle').innerHTML = litWords(L.d_title, 'w');
  $('#chapters').innerHTML = L.chapters.map(([n, h, p]) => `<div class="chapter"><span class="n">${n} / 05</span><h3>${h}</h3><p>${p}</p></div>`).join('');
  $('#hstrack').innerHTML = L.feats.map(([ic, h, p], i) => `<article class="fcard spot"><span class="big">0${i + 1}</span><span class="ic"><svg viewBox="0 0 24 24">${ICONS[ic]}</svg></span><h3>${h}</h3><p>${p}</p></article>`).join('');
  $('#faq-list').innerHTML = L.faq.map(([q, a], i) => `<details ${i === 0 ? 'open' : ''}><summary>${q}</summary><p>${a}</p></details>`).join('');
  $('#minilib').innerHTML = `<p class="hint">${L.pg1_hint}</p>`;
  scenes = $$('.scene'); frame(); loadLatest(); bindSpots(); updateTrim(); updateMB();
}
$('#lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; localStorage.setItem('lang', lang); render(); };

/* ================= the film: every scene gets --p ================= */
let scenes = [];
const nav = $('#nav'), stage = $('#stage'), track = $('#hstrack');
function progressOf(sec) { const r = sec.getBoundingClientRect(); const len = r.height - innerHeight; return len <= 0 ? clamp(1 - r.top / innerHeight) : clamp(-r.top / len); }
function frame() {
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const sp = scrollY / max;
  const root = document.documentElement.style;
  root.setProperty('--sp', sp.toFixed(4));
  nav.classList.toggle('scrolled', scrollY > 30);
  // HUD: the page as a 3-minute video
  const secs = Math.round(sp * 180);
  $('#tc').textContent = `00:${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  let current = 'hero';
  for (const s of scenes) {
    const p = progressOf(s);
    s.style.setProperty('--p', p.toFixed(4));
    const r = s.getBoundingClientRect();
    if (r.top <= innerHeight * .5 && r.bottom > innerHeight * .5) current = s.dataset.scene;
    const fn = SCENES[s.dataset.scene]; if (fn) fn(s, p, r);
  }
  $('#scene-name').textContent = T[lang].scenes[current] || '';
  $$('.links a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + ($('[data-scene="' + current + '"]').id || '_')));
}
const SCENES = {
  manifesto(s, p) { const ws = $$('#manifesto span'); const n = Math.floor(clamp((p - .08) / .7) * (ws.length + .999)); ws.forEach((w, i) => w.classList.toggle('lit', i < n)); },
  story(s, p) {
    const ch = Math.min(4, Math.floor(p * 5)), local = p * 5 - ch;
    stage.style.setProperty('--sp2', p.toFixed(3));
    $('#rail').style.setProperty('--p', p.toFixed(3));
    stage.className = 'story-stage c' + (ch + 1);
    $$('.chapter').forEach((c, i) => { c.classList.toggle('on', i === ch); c.classList.toggle('past', i < ch); });
    const fill = ch === 0 ? .25 + local * .75 : 1;
    const head = ch < 2 ? 1 : ch === 2 ? 1 - clamp(local * 1.6) * .25 : .75;
    const br = ch < 2 ? 0 : ch === 2 ? clamp(local * 1.6) * .25 : .25;
    stage.style.setProperty('--fill', fill.toFixed(3)); stage.style.setProperty('--head', head.toFixed(3)); stage.style.setProperty('--br', br.toFixed(3));
    const secs = Math.round(598 - (ch === 2 ? local * 30 : ch > 2 ? 30 : 0));
    $('#clock').textContent = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  },
  features(s, p) {
    const max = track.scrollWidth - innerWidth;
    track.style.transform = `translate3d(${(isRTL() ? 1 : -1) * clamp((p - .05) / .9) * Math.max(0, max)}px,0,0)`;
    $$('.fcard', track).forEach((c) => {
      const r = c.getBoundingClientRect(); const f = clamp(((r.left + r.width / 2) - innerWidth / 2) / (innerWidth / 1.4), -1, 1);
      c.style.setProperty('--f', (-f).toFixed(3)); c.style.setProperty('--f-abs', Math.abs(f).toFixed(3));
    });
  },
  download(s, p) { const ws = $$('#dltitle .w'); const n = Math.floor(clamp((p - .2) / .35) * (ws.length + .999)); ws.forEach((w, i) => w.classList.toggle('lit', i < n)); },
  faq() { $$('.faq details').forEach((d) => { const r = d.getBoundingClientRect(); d.classList.toggle('lit', r.top < innerHeight * .85); }); }
};
let ticking = false;
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { frame(); ticking = false; }); } }, { passive: true });
addEventListener('resize', frame);

/* ================= smooth, cinematic scrolling (wheel only; touch & keyboard stay native) ================= */
let target = scrollY, cur = scrollY, gliding = false;
const glide = () => {
  cur += (target - cur) * .085;
  if (Math.abs(target - cur) < .5) { cur = target; gliding = false; }
  scrollTo(0, cur);
  if (gliding) requestAnimationFrame(glide);
};
if (!reduce && matchMedia('(pointer: fine)').matches) {
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.target.closest('input[type=range]')) return;
    e.preventDefault();
    if (!gliding) { target = cur = scrollY; }
    target = clamp(target + e.deltaY * (e.deltaMode === 1 ? 32 : 1), 0, document.documentElement.scrollHeight - innerHeight);
    if (!gliding) { gliding = true; requestAnimationFrame(glide); }
  }, { passive: false });
  addEventListener('scroll', () => { if (!gliding) target = cur = scrollY; }, { passive: true });
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const el = a.getAttribute('href') === '#top' ? document.body : $(a.getAttribute('href')); if (!el) return;
  e.preventDefault();
  let y = el === document.body ? 0 : el.getBoundingClientRect().top + scrollY;
  if (el.id === 'download') y += el.offsetHeight - innerHeight; // land on the finished state
  cur = scrollY; target = clamp(y, 0, document.documentElement.scrollHeight - innerHeight);
  if (!gliding) { gliding = true; requestAnimationFrame(glide); }
});

/* ================= cursor glow, spotlight, magnetic buttons ================= */
const cursor = $('#cursor');
addEventListener('pointermove', (e) => { cursor.style.setProperty('--cx', e.clientX + 'px'); cursor.style.setProperty('--cy', e.clientY + 'px'); }, { passive: true });
function bindSpots() {
  $$('.spot').forEach((el) => { el.onpointermove = (e) => { const r = el.getBoundingClientRect(); el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px'); }; });
}
$$('.magnet').forEach((b) => {
  b.addEventListener('pointermove', (e) => {
    const r = b.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    b.style.setProperty('--bx', x + 'px'); b.style.setProperty('--by', y + 'px');
    if (!reduce) b.style.transform = `translate(${(x - r.width / 2) * .18}px, ${(y - r.height / 2) * .25}px)`;
  });
  b.addEventListener('pointerleave', () => { b.style.transform = ''; });
});

/* ================= playground ================= */
let clipN = 0;
function saveDemo() {
  const lib = $('#minilib');
  if (lib.querySelector('.hint')) lib.innerHTML = '';
  if (lib.children.length >= 4) lib.lastElementChild.remove();
  const d = document.createElement('div'); d.className = 'mclip';
  d.innerHTML = `<div></div><span>${T[lang].clip} #${++clipN}</span>`;
  lib.prepend(d);
  $$('.kc').forEach((k) => { k.classList.add('down'); setTimeout(() => k.classList.remove('down'), 180); });
}
$$('.kc').forEach((k) => (k.onclick = saveDemo));
addEventListener('keydown', (e) => { if (e.key === 'F10') { e.preventDefault(); if (e.altKey) saveDemo(); } });
$$('#mixer .ch').forEach((ch) => ($('button', ch).onclick = () => ch.classList.toggle('muted')));
const mb = $('#mb');
function updateMB() {
  const v = Number(mb.value); $('#mbv').textContent = v;
  mb.style.setProperty('--v', ((v - 5) / 115 * 100) + '%');
  const kbps = Math.round(v * 8192 / 60);
  $('#mbq').textContent = `1080p · ${kbps > 1000 ? (kbps / 1000).toFixed(1) + ' Mbps' : kbps + ' kbps'}`;
  $('#mbok').classList.toggle('on', v <= 10); $('#mbv').style.color = v <= 10 ? 'var(--gold-hi)' : '';
}
mb.oninput = updateMB;
const trim = $('#trim'), sel = $('#sel'); let tl = .15, tr = .70; const DUR = 30;
const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
function updateTrim() {
  sel.style.left = (tl * 100) + '%'; sel.style.right = ((1 - tr) * 100) + '%';
  $('#tin').textContent = fmt(tl * DUR); $('#tout').textContent = fmt(tr * DUR); $('#tlen').textContent = fmt((tr - tl) * DUR);
}
$$('.h', trim).forEach((h) => {
  h.addEventListener('pointerdown', (e) => {
    e.preventDefault(); h.setPointerCapture(e.pointerId);
    const move = (ev) => { const r = trim.getBoundingClientRect(); const x = clamp((ev.clientX - r.left) / r.width); if (h.classList.contains('l')) tl = Math.min(x, tr - .05); else tr = Math.max(x, tl + .05); updateTrim(); };
    const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', up);
  });
});
$$('#scrpick button').forEach((b, i) => (b.onclick = () => {
  $$('#scrpick button').forEach((x) => x.classList.remove('on')); b.classList.add('on');
  const v = $('#scrview'); v.dataset.n = i + 1; v.innerHTML = '<i></i><i></i><i></i><i></i>';
}));

/* ================= download ================= */
let latest = null;
async function loadLatest() {
  const b = $('#dl-btn'), v = $('#dl-ver');
  try { if (!latest) latest = await (await fetch('/api/latest')).json(); } catch { latest = {}; }
  if (latest.url) { b.href = latest.url; b.classList.remove('disabled'); v.textContent = 'v' + latest.version + (latest.date ? ' · ' + latest.date.slice(0, 10) : ''); }
  else { b.removeAttribute('href'); b.classList.add('disabled'); v.textContent = T[lang].soon; }
}

render();
requestAnimationFrame(() => document.body.classList.add('ready'));
