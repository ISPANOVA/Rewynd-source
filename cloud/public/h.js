// Qumrh home: Arabic / English text, the jog wheel, the pinned chapters, the download link and the FAQ.
'use strict';
window.__h = 1; // the page script runs (index.html shows everything after a while if it did not)
const T = {
  ar: {
    skip: 'تخطَّ إلى المحتوى', n_save: 'الحفظ', n_edit: 'المحرّر', n_share: 'المشاركة', n_vert: 'الفيديو الطولي', n_faq: 'أسئلة', n_ex: 'استكشف', n_dl: 'تحميل',
    pill: 'برنامج تصوير الألعاب وتسجيل الشاشة · مجاني لويندوز 10 و11', shot_alt: 'مكتبة لقطات Qumrh مرتبة حسب اللعبة', h1a: 'الدقيقة الماضية؟', h1b: 'ما زالت معك.',
    lead: 'يسجّل Qumrh في الخلفية طوال لعبك. حدث شيء يستحق؟ اضغط Alt+F10 أو قل «ريويند»، وتُحفظ آخر دقيقة فورًا.',
    dl: 'تحميل للويندوز', how: 'شاهد كيف', hf1: 'بلا إعلانات', hf2: 'بالعربية بالكامل', hf3: 'خفيف على الجهاز', jog: 'أدر العجلة إلى الوراء', soon: 'الرابط قريبًا',
    c1: 'الحفظ', s_t: 'حدث شيء؟<br><em>اضغط، وحُفظ.</em>', toast_t: 'حُفظت آخر دقيقة', toast_s: 'VALORANT · 1:00',
    w1_b: 'اختصار', w1_s: 'Alt+F10 لآخر دقيقة، ويمكنك تغييره إلى أي زر.', w2_b: 'كلمة تقولها', w2_s: 'قل «ريويند» بأي نبرة، حتى أثناء الكلام. بدون إنترنت.', w3_b: 'من هاتفك', w3_s: 'افتح صفحة Qumrh على هاتفك واضغط حفظ.',
    c2: 'المحرّر', e_t: 'كل صوت<br><em>في مساره.</em>', ed_name: 'لقطة VALORANT', ed_save: 'حفظ الفيديو', ed_cap: 'ريويند!!', ed_s1: 'الأصوات', ln1: 'اللعبة', ln3: 'الميكروفون', ln4: 'المتصفح', lv: 'الفيديو', muted: 'مكتوم',
    c3: 'المشاركة', sh_t: 'أرسلها<br><em>في ثانية.</em>', sh_p: 'رابط يعمل كفيديو في Discord وواتساب وأي مكان. أو انشرها في مجتمع Qumrh، واختر من يشاهد كل لقطة.',
    v_pub: 'للجميع', v_link: 'من معه الرابط', v_fol: 'المتابعون', v_me: 'أنا فقط', m1: 'هل صوّر أحد ما حدث الآن؟؟', m3: 'مستحيل 😂 أعدها مرة أخرى', uf_t: 'آخر ثانية في الراوند',
    vt_l: 'تيك توك · ريلز · شورتس', vt_t: 'طولي<br><em>بضغطة واحدة.</em>', vt_p: 'حوّل أي لقطة إلى فيديو 1080×1920: وجهك في الأعلى واللعبة في الأسفل، أو اللعبة كاملة بخلفية ضبابية، مع ترجمة لكلامك تُكتب على جهازك.',
    vt1: 'ثلاثة أشكال جاهزة', vt2: 'ترجمة عربية وإنجليزية', vt3: 'منسوخ وجاهز للرفع', pw1: 'لا', pw2: 'أصدق', pw3: 'ما', pw4: 'حدث',
    g_t: 'أي لعبة<br><em>تلعبها.</em>',
    mo1_s: '«ريويند»', mo1_t: 'قلها بصوتك', mo1_p: 'يدك على الفأرة؟ قل «ريويند» وتُحفظ اللقطة. يفهم العربية والإنجليزية وبدون إنترنت.',
    mo2_t: 'صوت كل مصدر وحده', mo2_p: 'صوت أصدقائك في Discord في مسار، واللعبة في مسار، والميكروفون في مسار. ارفع واخفض ما تريد.',
    mo3_t: 'هاتفك جهاز تحكم', mo3_b: 'حفظ', mo3_p: 'افتح صفحة Qumrh على هاتفك في شبكة الواي فاي نفسها، واحفظ دون أن تترك اللعبة.',
    c5: 'المكتبة', lb_t: 'مكتبتك<br><em>مرتبة تلقائيًا.</em>', lb_p: 'كل لقطة مرتبة حسب اللعبة واليوم، ومعها لقطات الشاشة. افتح أي لقطة لتعدّلها أو تنشرها.',
    u_s: 'ث', sp1: 'بضغطة واحدة', sp2: 'مسارات صوت', sp3: 'نشر مجاني', sp4: 'إعلانات',
    c6: 'أسئلة', faq_t: 'لديك<br><em>سؤال؟</em>', d_t: 'آخر دقيقة من لعبك<br><em>بانتظارك.</em>', d_c: 'مجاني · بلا إعلانات · Qumrh Pro اختياري', dl_ms: 'حمّله من Microsoft Store', ms_v: 'على Microsoft Store',
    foot: 'مجاني للويندوز', f_priv: 'الخصوصية', f_terms: 'شروط الاستخدام',
    faq: [
      ['هل هو مجاني فعلًا؟', 'نعم. كل ما في هذه الصفحة مجاني وبلا إعلانات. وهناك Qumrh Pro اختياري إن أردت: بدون علامة Qumrh على الفيديوهات التي ترسلها، وسحابة خاصة تبقى فيها لقطاتك حتى تحذفها، وآخر ساعة كاملة، وعلامة PRO.'],
      ['لماذا من Microsoft Store؟', 'ليكون Qumrh موقّعًا من مايكروسوفت وموثوقًا، ويتحدّث تلقائيًا دون أن تحمّل شيئًا. ويتم دفع Pro عبر حسابك في مايكروسوفت، ولا يرى Qumrh بطاقتك.'],
      ['هل سيبطئ اللعبة؟', 'لا. التسجيل والترميز على كرت الشاشة، والتخزين المؤقت على القرص وليس على الذاكرة العشوائية.'],
      ['هل يفهم الأمر الصوتي العربية؟', 'نعم. قل «ريويند» أو Rewind بأي نبرة، حتى في وسط الكلام، وتُحفظ اللقطة. يعمل على جهازك بدون إنترنت.'],
      ['كيف تُفصل الأصوات؟', 'كل برنامج يصدر صوتًا يأخذ مسارًا باسمه وحده، حتى ستة مسارات في اللقطة، والباقي في مسار «أصوات أخرى».'],
      ['هل أحتاج إلى حساب؟', 'نعم، حساب واحد مجاني (Google أو Discord أو اسم مستخدم وكلمة مرور). تبقى لقطاتك على جهازك ولا يُنشر شيء إلا إذا اخترت ذلك.'],
      ['هل النشر في المجتمع مجاني؟', 'نعم. تُنشر اللقطة بجودة 720p وحتى دقيقة، ويمكنك اختيار من يشاهدها: الجميع، أو من معه الرابط، أو المتابعون، أو أنت فقط.'],
      ['هل يمكنني نقل لقطاتي من برنامج تسجيل آخر؟', 'نعم. يبحث Qumrh عن لقطاتك القديمة في مجلد الفيديوهات وينسخها إلى مكتبتك مرتبة حسب اللعبة، وتبقى الأصلية في مكانها.'],
    ],
  },
  en: {
    skip: 'Skip to content', n_save: 'Saving', n_edit: 'Editor', n_share: 'Sharing', n_vert: 'Vertical video', n_faq: 'FAQ', n_ex: 'Explore', n_dl: 'Download',
    pill: 'Game clipping & screen recorder · free for Windows 10 & 11', shot_alt: 'The Qumrh clip library, sorted by game', h1a: 'Missed that minute?', h1b: 'You still have it.',
    lead: 'Qumrh records in the background while you play. Something worth keeping? Press Alt+F10 or say “Rewind”, and the last minute is saved.',
    dl: 'Download for Windows', how: 'See how', hf1: 'No ads', hf2: 'Fully in Arabic too', hf3: 'Light on your PC', jog: 'Turn the wheel back', soon: 'Link coming soon',
    c1: 'Saving', s_t: 'Something happened?<br><em>Press. It’s saved.</em>', toast_t: 'Last minute saved', toast_s: 'VALORANT · 1:00',
    w1_b: 'A shortcut', w1_s: 'Alt+F10 for the last minute. Set it to any key.', w2_b: 'A word you say', w2_s: 'Say “Rewind” in any voice, even mid-sentence. Offline.', w3_b: 'Your phone', w3_s: 'Open the Qumrh page on your phone and tap save.',
    c2: 'Editor', e_t: 'Every sound<br><em>on its own track.</em>', ed_name: 'VALORANT clip', ed_save: 'Save video', ed_cap: 'Rewind!!', ed_s1: 'Sound', ln1: 'Game', ln3: 'Mic', ln4: 'Browser', lv: 'Video', muted: 'Muted',
    c3: 'Sharing', sh_t: 'Send it<br><em>in a second.</em>', sh_p: 'A link that plays as a video in Discord, WhatsApp and anywhere. Or post it to the Qumrh community and choose who sees each clip.',
    v_pub: 'Public', v_link: 'Anyone with the link', v_fol: 'Followers', v_me: 'Only me', m1: 'did anyone get that??', m3: 'no way 😂 play it again', uf_t: 'Last second of the round',
    vt_l: 'TikTok · Reels · Shorts', vt_t: 'Vertical<br><em>in one click.</em>', vt_p: 'Turn any clip into 1080×1920: your face on top and the game below, or the whole game on a blurred background, with captions of what you say written on your PC.',
    vt1: 'Three ready layouts', vt2: 'Arabic and English captions', vt3: 'Copied, ready to upload', pw1: 'I', pw2: 'can’t', pw3: 'believe', pw4: 'that',
    g_t: 'Any game<br><em>you play.</em>',
    mo1_s: '“Rewind”', mo1_t: 'Say it out loud', mo1_p: 'Hands busy? Say “Rewind” and the clip is saved. Works in Arabic and English, offline.',
    mo2_t: 'Everyone on their own track', mo2_p: 'Your friends on Discord on one track, the game on another, your mic on a third. Turn up or down whatever you want.',
    mo3_t: 'Your phone is a remote', mo3_b: 'Save', mo3_p: 'Open the Qumrh page on your phone on the same Wi-Fi and save without leaving the game.',
    c5: 'Library', lb_t: 'Your library<br><em>sorts itself.</em>', lb_p: 'Every clip sorted by game and day, with your screenshots. Open any clip to edit it or post it.',
    u_s: 's', sp1: 'in one press', sp2: 'sound tracks', sp3: 'free posting', sp4: 'ads',
    c6: 'FAQ', faq_t: 'Got a<br><em>question?</em>', d_t: 'The last minute of your game<br><em>is waiting.</em>', d_c: 'Free · no ads · Qumrh Pro optional', dl_ms: 'Get it from Microsoft Store', ms_v: 'on the Microsoft Store',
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
// without the graphics card the page drops the moving streaks
const lite = (() => { try { const c = document.createElement('canvas'), gl = c.getContext('webgl'); if (!gl) return true; const d = gl.getExtension('WEBGL_debug_renderer_info'), r = d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''; return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(r); } catch (e) { return true; } })();
// …and the page itself goes light (no grain, no glass): drawn on the processor these are what makes it stutter and smear
if (lite) document.documentElement.classList.add('lite');
(function fps() { // a real check too: fewer than ~24 frames a second while the page settles → light
  let n = 0, t0 = 0;
  const tick = (t) => { if (document.hidden) { t0 = 0; n = 0; return setTimeout(() => requestAnimationFrame(tick), 500); } if (!t0) t0 = t; n++;
    if (t - t0 < 2000) requestAnimationFrame(tick); else if (n / ((t - t0) / 1000) < 24) document.documentElement.classList.add('lite'); };
  setTimeout(() => requestAnimationFrame(tick), 1500);
})();

function render() {
  const de = document.documentElement; de.lang = lang; de.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = lang === 'ar' ? 'Qumrh — برنامج تصوير الألعاب وتسجيل الشاشة مجانًا للكمبيوتر' : 'Qumrh — Free Game Clipping & Screen Recorder for Windows PC';
  $$('[data-t]').forEach((el) => { const v = L(el.dataset.t); if (v) el.textContent = v; });
  $$('[data-th]').forEach((el) => { el.innerHTML = L(el.dataset.th); });
  $$('#lang, #lang2').forEach((b) => (b.textContent = lang === 'ar' ? 'English' : 'العربية'));
  $$('[data-shot]').forEach((i) => { i.src = `/shots/${i.dataset.shot}-${lang}.webp?v=7`; i.alt = L('shot_alt'); });
  $$('[data-page]').forEach((a) => (a.href = `/${a.dataset.page}?lang=${lang}`));
  $('#faqs').innerHTML = L('faq').map(([q, a]) => `<details class="q"><summary><span>${esc(q)}</span><i class="pl"></i></summary><div class="ans"><div>${esc(a)}</div></div></details>`).join('');
  bindFaq(); showVersion();
}
const flip = () => { lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('lang', lang); } catch (e) {} if (/^\/(ar|en)$/.test(location.pathname)) { location.href = '/' + lang + location.hash; return; } render(); setNav(false); }; // on /ar or /en the other address
$('#lang').onclick = flip; $('#lang2').onclick = flip;

const nav = $('#nav'), setNav = (on) => { nav.classList.toggle('open', on); $('#burger').setAttribute('aria-expanded', String(on)); document.body.style.overflow = on ? 'hidden' : ''; };
$('#burger').onclick = () => setNav(!nav.classList.contains('open'));
$$('#sheet a').forEach((a) => (a.onclick = () => setNav(false)));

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

// the jog wheel: it plays forward by itself; turn it back (drag, or the wheel) and the tape rewinds
(function jog() {
  const el = $('#jog'), g = $('#ticks'), osdL = $('#osd-l'), osdT = $('#osd-tc');
  let html = ''; for (let i = 0; i < 72; i++) html += `<line x1="200" y1="${i % 6 ? 14 : 6}" x2="200" y2="30" transform="rotate(${i * 5} 200 200)"${i % 6 ? '' : ' class="m"'}/>`;
  g.innerHTML = html;
  let a = 0, v = 0.25, tc = 1 * 3600 + 47 * 60 + 12, drag = null, last = performance.now(), idle = 0;
  const set = () => { el.style.setProperty('--a', a.toFixed(2)); osdT.textContent = tcode(tc); };
  const angle = (e) => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; };
  el.addEventListener('pointerdown', (e) => { drag = angle(e); el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (drag == null) return; let d = angle(e) - drag; if (d > 180) d -= 360; if (d < -180) d += 360; drag = angle(e); a += d; tc += d * 0.6; v = d; idle = 0; });
  const end = () => { drag = null; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', (e) => { e.preventDefault(); a -= e.deltaY * 0.15; tc -= e.deltaY * 0.1; v = -e.deltaY * 0.15; idle = 0; }, { passive: false });
  function loop(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t; idle += dt;
    if (drag == null) {
      // after a while on its own it rewinds a little, then plays again
      const phase = idle % 7;
      const target = phase > 5 && phase < 6.2 ? -9 : 0.25;
      v += (target - v) * Math.min(1, dt * 4); a += v; tc += v * 0.6 + (v > 0 ? dt : 0);
    }
    const back = v < -0.5; osdL.textContent = back ? '◀◀ REWIND' : '▶ PLAY'; osdL.classList.toggle('rw', back);
    set(); requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();

// light streaks running backwards across the hero (a tape being rewound)
// a soft light follows the pointer over the hero; the rest of the page stays dark
(function spot() { const h = $('.hero'); h.addEventListener('pointermove', (e) => { const r = h.getBoundingClientRect(); h.style.setProperty('--mx', e.clientX - r.left + 'px'); h.style.setProperty('--my', e.clientY - r.top + 'px'); }); })();
(function streaks() {
  const cv = $('#streaks'); if (!cv || lite) return;
  const g = cv.getContext('2d'); let W = 0, H = 0, run = true, last = 0, list = [];
  const size = () => { const dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
  const make = (any) => ({ x: any ? Math.random() * W : (lang === 'ar' ? -300 : W + 300), y: Math.random() * H, l: 80 + Math.random() * 260, s: 200 + Math.random() * 700, o: 0.03 + Math.random() * 0.1, y2: Math.random() < 0.2 });
  size(); addEventListener('resize', size); list = Array.from({ length: 34 }, () => make(true));
  new IntersectionObserver(([e]) => { run = e.isIntersecting; if (run) requestAnimationFrame(draw); }).observe(cv);
  function draw(t) {
    if (!run) return; if (document.documentElement.classList.contains('lite')) { g.clearRect(0, 0, W, H); return; } const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t; g.clearRect(0, 0, W, H);
    const dir = lang === 'ar' ? 1 : -1;
    for (let i = 0; i < list.length; i++) {
      const s = list[i]; s.x += dir * s.s * dt;
      if ((dir < 0 && s.x + s.l < 0) || (dir > 0 && s.x - s.l > W)) { list[i] = make(false); continue; }
      const gr = g.createLinearGradient(s.x, 0, s.x - dir * s.l, 0); const c = s.y2 ? '255,201,60' : '235,236,240';
      gr.addColorStop(0, `rgba(${c},${s.o})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(Math.min(s.x, s.x - dir * s.l), s.y, s.l, 1.5);
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();

// pinned chapters: each knows how far through it the page is (--p, 0 to 1)
const scenes = $$('.scene'), screen = $('#screen'), vtc = $('#vhs-tc'), kA = $('#kAlt'), kF = $('#kF10');
function onScroll() {
  const vh = innerHeight; nav.classList.toggle('solid', scrollY > 30);
  for (const s of scenes) {
    const r = s.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, r.height - vh));
    s.style.setProperty('--p', p.toFixed(4));
    if (s.id === 'save') {
      const down = p > 0.22 && p < 0.34; kA.classList.toggle('down', down); kF.classList.toggle('down', down);
      const rw = p > 0.26 && p < 0.5; screen.classList.toggle('rw', rw); screen.style.setProperty('--rw', rw ? 1 : 0);
      vtc.textContent = tcode(59 - clamp((p - 0.26) / 0.24) * 59);
      screen.style.setProperty('--shift', ((p < 0.26 ? p : 0.26 - (p - 0.26) * 2) * 120).toFixed(1));
      screen.style.setProperty('--toast', clamp((p - 0.48) * 8).toFixed(3));
    } else if (s.id === 'edit') {
      s.style.setProperty('--ph', clamp(p * 1.1).toFixed(4));
      const k = clamp((p - 0.05) / 0.3); s.style.setProperty('--tl0', (k * 16).toFixed(2) + '%'); s.style.setProperty('--tr0', (k * 20).toFixed(2) + '%');
    }
  }
}
let tick = false; addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; onScroll(); }); } }, { passive: true });
addEventListener('resize', onScroll);

const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
$$('.reveal').forEach((el) => io.observe(el));

// games: big outlined names, our logo between them
(function ticker() {
  const logo = '<svg viewBox="0 0 256 256"><use href="#qlogo" fill="#ffc93c"/></svg>';
  const row = (list) => { const h = list.map((g) => `<span>${esc(g)}</span>${logo}`).join(''); return h + h; };
  $('#tk1').innerHTML = row(GAMES.slice(0, 10)); $('#tk2').innerHTML = row(GAMES.slice(10));
})();

// share: who-can-see moves along, the reactions go up
(function share() {
  $('#lnk').textContent = (location.host || 'qumrh') + '/p/7ULEEK7wG8';
  const vis = $$('#vis span'), r1 = $('#r1'); let i = 0, n = 7;
  setInterval(() => { vis.forEach((v) => v.classList.remove('on')); i = (i + 1) % vis.length; vis[i].classList.add('on'); n += 1 + Math.floor(Math.random() * 3); r1.textContent = n; }, 2400);
})();

// phone captions: the spoken word lights up
(function captions() {
  const ws = $$('.cap-line .w'); let i = 0;
  setInterval(() => { ws.forEach((w) => w.classList.remove('on')); ws[i % ws.length].classList.add('on'); i++; }, 520);
})();

render(); onScroll(); download();
