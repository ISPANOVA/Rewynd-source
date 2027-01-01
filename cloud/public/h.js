// Qumrh home: the words in both languages, the app that works on the page, the library, the editor's pictures, the clips people posted.
'use strict';
window.__h = 1; // the page script runs (index.html shows everything after a while if it did not)
const T = {
  ar: {
    skip: 'انتقل للمحتوى', menu: 'القائمة', n_how: 'كيف يشتغل', n_edit: 'التعديل', n_ph: 'تطبيق الهاتف', n_pro: 'مجاني وPro', n_ex: 'استكشف', n_ex2: 'استكشف اللقطات', n_faq: 'الأسئلة', n_dl: 'تحميل', shot_alt: 'صورة من تطبيق Qumrh',
    h1: 'اضغط زر، واحفظ آخر دقيقة من لعبك', lead: 'Qumrh يسجل لعبك في الخلفية على ويندوز. تصير لقطة حلوة؟ اضغط Alt+F10 وتلقاها في مكتبتك. مجاني وبدون إعلانات.',
    topc: 'أرسل الرابط لكمبيوترك', topc_d: 'تم نسخ الرابط', dl: 'تحميل للويندوز', dl_ms: 'حمّله من Microsoft Store', ph: 'للآيفون والأندرويد', ph_s: 'قريبًا', ph_i: 'حمّله من App Store', ph_a: 'حمّله من Google Play',
    st: 'الإعادة الفورية تعمل', held: 'محفوظ الآن من لعبك', slot: 'اللقطة الجاية تنزل هنا', t_now: 'الآن', p1: 'دقيقة', p1s: 'احفظ آخر دقيقة', p5: '5 دقائق', p10: '10 دقائق', pick: 'جرّبها الآن: اختر لعبة واضغط Alt+F10', pick_m: 'جرّبها الآن: اختر لعبة واحفظ آخر دقيقة', t_stop: 'إيقاف الحركة', t_play: 'تشغيل الحركة', said: 'تم حفظ اللقطة', game: 'اللعبة',
    s_t: 'احفظها بدون ما تخرج من اللعبة', w1_b: 'زر لكل مدة', w1_s: 'دقيقة، أو 5، أو 10. وتقدر تغيّر أي زر وأي مدة من الإعدادات.', w2_b: 'بصوتك', w2_s: 'قل «ريويند» وأنت تلعب. يشتغل على جهازك بدون إنترنت، وتشغّله من الإعدادات.', w3_b: 'من هاتفك', w3_s: 'هاتفك ريموت: اختر المدة واضغط، واللقطة تنحفظ على الكمبيوتر.',
    lb_t: 'مكتبتك ترتّب نفسها', lb_p: 'كل لقطة تروح ليومها ولعبتها. مرّر على أي لقطة وتشتغل.', lb_pm: 'كل لقطة تروح ليومها ولعبتها. اضغط على أي لقطة وتشتغل.', all: 'الكل', today: 'اليوم', yest: 'أمس',
    k1: 'قفزة فوق الوادي', k2: 'مطر وآخر لفة', k3: 'هدف في الدقيقة 90', k4: 'بيتي الجديد', k5: 'ليلة هادئة', k6: 'بداية السباق', k7: 'أول يوم في الجزيرة', k8: 'الكوخ بعد العاصفة',
    e_t: 'عدّلها في نفس البرنامج', e1: 'كل صوت لوحده', e2: 'ترجمة تلقائية', e3: 'مؤثرات', e4: 'فيديو طولي',
    e1_s: 'صوت اللعبة وأصحابك والميكروفون في مسارات منفصلة. اخفض أو احذف أي صوت بدون ما تلمس الباقي.', e2_s: 'يكتب كلامك على الفيديو بالعربي أو الإنجليزي، ويلوّن كل كلمة وقت ما تنقال. يشتغل على جهازك.', e3_s: 'اهتزاز ووميض وتشويش في اللحظة اللي تختارها، وفلاتر وانتقالات جاهزة.', e4_s: 'حرّك الإطار على مكان اللقطة، أو خلّه يتبع الحركة لوحده، واحفظها جاهزة للنشر الطولي.',
    sh_t: 'أرسلها برابط يشتغل في المحادثة', sh_p: 'الرابط يفتح كفيديو في واتساب وDiscord وأي مكان، بدون تحميل وبدون حساب.', c_who: 'من يشوف اللقطة', v_pub: 'الكل', v_pub_s: 'تظهر في استكشف وعلى ملفك', v_link: 'بالرابط فقط', v_link_s: 'لمن ترسل له الرابط', v_fol: 'المتابعين', v_fol_s: 'لمن يتابعك فقط', v_me: 'أنا فقط', v_me_s: 'محفوظة لك وحدك', c1: 'كيف كان اللعب اليوم؟', c_t: 'قفزة فوق الوادي', c2: 'مستحيل! أرسل الثانية', c_l: 'لقطة خاصة',
    ph_t: 'ومعك على الهاتف', ph_p: 'شوف لقطات كمبيوترك، تابع أصحابك وراسلهم، واحفظ آخر دقيقة وأنت بعيد عن الكيبورد.',
    cm_t: 'رائج الآن في Qumrh', cm_b: 'استكشف كل اللقطات',
    pr_t: 'مجاني، وPro لو احتجت أكثر', pr_p: 'كل الميزات في هذه الصفحة مجانية. Pro يرفع الجودة والمدة والمساحة.', pr_f: 'مجاني',
    r1: 'جودة التسجيل', r1f: 'حتى 1080p و60 إطار', r1p: '1440p و4K، و120 إطار وأكثر', r2: 'الحفظ الفوري', r2f: 'حتى آخر 20 دقيقة', r2p: 'حتى آخر ساعة كاملة', r3: 'النشر', r3f: '720p و30 إطار', r3p: 'حتى 4K و60 إطار', r4: 'السحابة', r4f: 'روابط مؤقتة', r4p: '100 جيجابايت، والروابط تبقى', r5: 'علامة Qumrh على الفيديو', r5f: 'موجودة', r5p: 'بدون علامة', r6: 'ملفك', r6f: 'صورة وغلاف وإطارات بالمستوى', r6p: 'GIF للصورة والغلاف، وكل الإطارات، وعلامة Pro تتطور مع اشتراكك', r7: 'السعر', r7f: 'مجاني', r7p: '1.19$ بالشهر', r7s: 'أو 13.99$ بالسنة، وتدفع بعملة بلدك من Microsoft Store',
    g_t: 'يشتغل مع كل ألعابك', g_p: 'يتعرّف على اللعبة أول ما تفتحها. ولو لعبتك غير موجودة في القائمة، تضيفها بضغطة.', g_add: 'وأي لعبة ثانية',
    faq_t: 'أسئلة قبل ما تحمّل', q1: 'النظام', q1a: 'ويندوز 10 أو 11', q2: 'التسجيل', q2a: 'على كرت الشاشة', q3: 'الحفظ المؤقت', q3a: 'على القرص، وليس على الرام', q4: 'الأصوات', q4a: 'حتى 6 مسارات في اللقطة', q5: 'اللغة', q5a: 'عربي وإنجليزي',
    d_t: 'شغّله مرة، واللقطة الجاية محفوظة', f_s: 'برنامج مجاني لحفظ لقطات الألعاب على ويندوز.', f1: 'البرنامج', f2: 'المجتمع', f3: 'حسابك', f_priv: 'الخصوصية', f_terms: 'شروط الاستخدام', f_del: 'حذف الحساب',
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
    skip: 'Skip to content', menu: 'Menu', n_how: 'How it works', n_edit: 'Editing', n_ph: 'Phone app', n_pro: 'Free and Pro', n_ex: 'Explore', n_ex2: 'Explore clips', n_faq: 'Questions', n_dl: 'Download', shot_alt: 'A picture of the Qumrh app',
    h1: 'Press a key, keep the last minute', lead: 'Qumrh records your game in the background on Windows. Something great happens? Press Alt+F10 and the clip is in your library. Free, with no ads.',
    topc: 'Send the link to your PC', topc_d: 'Link copied', dl: 'Download for Windows', dl_ms: 'Get it from Microsoft Store', ph: 'iPhone and Android', ph_s: 'Soon', ph_i: 'Get it on the App Store', ph_a: 'Get it on Google Play',
    st: 'Instant replay is on', held: 'of your game kept right now', slot: 'Your next clip lands here', t_now: 'Now', p1: '1 minute', p1s: 'Save the last minute', p5: '5 minutes', p10: '10 minutes', pick: 'Try it here: pick a game and press Alt+F10', pick_m: 'Try it here: pick a game and keep its last minute', t_stop: 'Pause the motion', t_play: 'Play the motion', said: 'Clip saved', game: 'Game',
    s_t: 'Save it without leaving the game', w1_b: 'A key for every length', w1_s: 'One minute, five or ten. Change any key and any length in Settings.', w2_b: 'Your voice', w2_s: 'Say “Rewind” while you play. It listens on your PC, with no internet, once you turn it on in Settings.', w3_b: 'Your phone', w3_s: 'Your phone is a remote: pick a length, tap, and the clip is saved on the PC.',
    lb_t: 'A library that sorts itself', lb_p: 'Every clip goes to its day and its game. Point at one and it plays.', lb_pm: 'Every clip goes to its day and its game. Tap one and it plays.', all: 'All', today: 'Today', yest: 'Yesterday',
    k1: 'Over the canyon', k2: 'Rain on the last lap', k3: 'Goal in the 90th minute', k4: 'My new house', k5: 'A quiet night', k6: 'Race start', k7: 'First day on the island', k8: 'The cabin after the storm',
    e_t: 'Edit it in the same app', e1: 'Every sound apart', e2: 'Automatic captions', e3: 'Effects', e4: 'Vertical video',
    e1_s: 'The game, your friends and your mic sit on separate tracks. Turn one down or take it out without touching the rest.', e2_s: 'Your words are written on the video in Arabic or English, each one lit as it is said. It runs on your PC.', e3_s: 'Shake, flash and glitch at the moment you pick, with ready filters and transitions.', e4_s: 'Move the frame to where it happened, or let it follow the action, and save it ready for a vertical feed.',
    sh_t: 'Send a link that plays in the chat', sh_p: 'It opens as a video in WhatsApp, Discord and anywhere else. Nothing to download, no account to make.', c_who: 'Who can see the clip', v_pub: 'Everyone', v_pub_s: 'Shown in Explore and on your profile', v_link: 'Only with the link', v_link_s: 'For the people you send it to', v_fol: 'Followers', v_fol_s: 'Only people who follow you', v_me: 'Only me', v_me_s: 'Kept for you alone', c1: 'How was the game today?', c_t: 'Over the canyon', c2: 'No way! Send the other one', c_l: 'This clip is private',
    ph_t: 'And on your phone', ph_p: 'Watch the clips on your PC, follow and message your friends, and save the last minute when you are away from the keyboard.',
    cm_t: 'Popular on Qumrh now', cm_b: 'Explore all clips',
    pr_t: 'Free, with Pro when you need more', pr_p: 'Every feature on this page is free. Pro raises the quality, the length and the space.', pr_f: 'Free',
    r1: 'Recording quality', r1f: 'Up to 1080p at 60 fps', r1p: '1440p and 4K, 120 fps and more', r2: 'Instant replay', r2f: 'Up to the last 20 minutes', r2p: 'Up to the last full hour', r3: 'Posting', r3f: '720p at 30 fps', r3p: 'Up to 4K at 60 fps', r4: 'Cloud', r4f: 'Links that expire', r4p: '100 GB, and links that stay', r5: 'Qumrh mark on videos', r5f: 'Shown', r5p: 'No mark', r6: 'Your profile', r6f: 'Picture, banner and frames by level', r6p: 'GIF picture and banner, every frame, and a Pro mark that grows with you', r7: 'Price', r7f: 'Free', r7p: '$1.19 a month', r7s: 'or $13.99 a year, paid in your own currency through the Microsoft Store',
    g_t: 'Works with all your games', g_p: 'It knows the game as soon as you open it. If yours is not on the list, add it in one click.', g_add: 'And any other game',
    faq_t: 'Before you download', q1: 'System', q1a: 'Windows 10 or 11', q2: 'Recording', q2a: 'On the graphics card', q3: 'Replay buffer', q3a: 'On disk, not in RAM', q4: 'Sound', q4a: 'Up to 6 tracks in a clip', q5: 'Language', q5a: 'Arabic and English',
    d_t: 'Turn it on once, and the next one is kept', f_s: 'A free app that keeps your best game moments, for Windows.', f1: 'The app', f2: 'Community', f3: 'Your account', f_priv: 'Privacy', f_terms: 'Terms of use', f_del: 'Delete account',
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
const NAMES = ['VALORANT', 'Counter-Strike 2', 'EA SPORTS FC 26', 'Fortnite', 'Minecraft', 'Grand Theft Auto VI', 'Grand Theft Auto V', 'Rocket League', 'Apex Legends', 'League of Legends', 'Call of Duty: Warzone', 'Roblox', 'Rust', 'Dota 2', 'ELDEN RING', 'Marvel Rivals', 'PUBG', 'Overwatch 2', 'Rainbow Six Siege', 'FiveM', 'eFootball'];
const TINT = ['#8d2436 #e0525d', '#24324d #d99a2b', '#133a6b #2f9a6b', '#2b2a77 #8f5be8', '#2c5a2a #7fb04b', '#5c1f57 #e0708f', '#1d3a2a #5d9b62', '#0f3f86 #3aa0ea', '#571d1d #d0573b', '#12324b #3f8fb0', '#26391f #93a14a', '#5a1414 #c74646', '#4a2413 #b8673a', '#4a1414 #a03a2a', '#3a2c12 #c0963e', '#4a1040 #d84e9c', '#44330f #cf9430', '#2b2f5e #f08a3a', '#1f2f45 #6c8fb8', '#46220f #e07a2e'];
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], de = document.documentElement;
let lang = de.lang === 'en' ? 'en' : 'ar', latest = null;
const L = (k) => (T[lang][k] != null ? T[lang][k] : T.en[k] != null ? T.en[k] : ''); // no ?? : older browsers could not read the whole file
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
// drawn on the processor (lite.js decided): nothing here moves by itself, it only answers the hand
let lite = de.classList.contains('lite'); const onLite = []; addEventListener('lite', () => { lite = true; onLite.forEach((f) => f()); });
const thrift = !!(navigator.connection && navigator.connection.saveData), ua = navigator.userAgent, hand = /android|iphone|ipod|ipad/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
/** Tells when an element comes into view and when it leaves. */
const seen = (el, f, o) => new IntersectionObserver((es) => f(es[es.length - 1].isIntersecting), o || { threshold: 0.2 }).observe(el);
// our own scenes (made for Qumrh): the same five are played everywhere on the page
const PLAY = { run: 'Canyon Run', city: 'Rainline', pitch: 'Final Whistle', isle: 'Blockshore', snow: 'Frostline' }, pic = (g) => `/m/${g}.webp?v=2`, vid = (g) => `/m/${g}.mp4?v=2`;

function render() {
  de.lang = lang; de.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = lang === 'ar' ? 'Qumrh — برنامج تصوير الألعاب وتسجيل الشاشة مجانًا للكمبيوتر' : 'Qumrh — Free Game Clipping & Screen Recorder for Windows PC';
  $$('[data-t]').forEach((el) => { const v = L(el.dataset.t); if (v) el.textContent = v; });
  $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية'; $('#burger').setAttribute('aria-label', L('menu'));
  $$('[data-shot]').forEach((i) => { const u = `/shots/${i.dataset.shot}-${lang}.webp?v=8`; if (i.getAttribute('src') !== u) i.src = u; i.alt = L('shot_alt'); });
  $$('[data-page]').forEach((a) => (a.href = `/${a.dataset.page}#${lang}`));
  $('#faqs').innerHTML = L('faq').map(([q, a]) => `<details class="q"><summary><span>${esc(q)}</span><i class="pl"></i></summary><div class="ans"><div>${esc(a)}</div></div></details>`).join('');
  $$('.tbl tbody tr').forEach((r) => { const c = $$('td', r); c[0].dataset.h = L('pr_f'); c[1].dataset.h = 'Pro'; });
  if (hand) { $('[data-t=pick]').textContent = L('pick_m'); $('[data-t=lb_p]').textContent = L('lb_pm'); } $('#covers').setAttribute('aria-label', L('game')); $('#chips').setAttribute('aria-label', L('game')); $('#vis').setAttribute('aria-label', L('c_who'));
  $$('#faqs details').forEach((d) => { $('summary', d).onclick = (e) => { e.preventDefault(); const on = !d.classList.contains('on'); if (on) d.open = true; requestAnimationFrame(() => d.classList.toggle('on', on)); if (!on) setTimeout(() => (d.open = false), 340); }; });
  App.label(); library(); gamesWall(); showVersion();
}
// the words change where you are standing: the same part of the page stays under your eyes, and the address follows
$('#lang').onclick = () => {
  lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('lang', lang); } catch (e) {}
  const mark = $$('main > section').find((x) => x.getBoundingClientRect().bottom > innerHeight * 0.35), r = mark && mark.getBoundingClientRect(), part = r ? (innerHeight * 0.35 - r.top) / Math.max(1, r.height) : 0, top = scrollY < 4;
  if (/^\/(ar|en)$/.test(location.pathname)) history.replaceState(null, '', '/' + lang + location.hash);
  render(); if (mark && !top) { const n = mark.getBoundingClientRect(); scrollTo(0, scrollY + n.top + part * n.height - innerHeight * 0.35); }
};

const nav = $('#nav'), bar = () => nav.classList.toggle('on', scrollY > 12); addEventListener('scroll', bar, { passive: true }); bar();
// going to a part of the page is a ride there, slow at both ends; the wheel, a finger or a key takes over at once
let ride = 0;
function rideTo(el) {
  cancelAnimationFrame(ride); const from = scrollY, goal = () => clamp(el.id === 'top' || el.id === 'main' ? 0 : el.getBoundingClientRect().top + scrollY + (parseFloat(getComputedStyle(el).paddingTop) || 0) - (innerWidth > 860 ? 130 : 96), 0, de.scrollHeight - innerHeight), ms = lite ? 1 : clamp(420 + Math.abs(goal() - from) * 0.12, 480, 1100); let t0 = 0;
  const evs = ['wheel', 'touchstart', 'keydown', 'pointerdown'], stop = () => { cancelAnimationFrame(ride); evs.forEach((n) => removeEventListener(n, stop)); };
  const step = (t) => { if (!t0) t0 = t; const k = clamp((t - t0) / ms); scrollTo(0, from + (goal() - from) * ease(k)); if (k < 1) ride = requestAnimationFrame(step); else stop(); };
  evs.forEach((n) => addEventListener(n, stop, { passive: true })); ride = requestAnimationFrame(step);
}
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; const el = document.getElementById(a.getAttribute('href').slice(1)); if (!el) return; e.preventDefault(); if (window.siteMenu) window.siteMenu(false); history.replaceState(null, '', el.id === 'top' ? location.pathname : '#' + el.id); rideTo(el); if (a.classList.contains('skip')) { el.tabIndex = -1; el.focus({ preventScroll: true }); } });
/** One of several: a click, or the arrow keys, picks. */
function choose(box, attr, f) {
  const bs = () => $$('button', box), pick = (b) => { bs().forEach((x) => { x.setAttribute(attr, String(x === b)); x.tabIndex = x === b ? 0 : -1; }); f(b); };
  box.onclick = (e) => { const b = e.target.closest('button'); if (b) pick(b); };
  box.onkeydown = (e) => { const l = bs().filter((x) => x.offsetParent), i = l.indexOf(document.activeElement), d = { ArrowLeft: lang === 'ar' ? 1 : -1, ArrowRight: lang === 'ar' ? -1 : 1, ArrowDown: 1, ArrowUp: -1 }[e.key]; if (i < 0 || !d) return; e.preventDefault(); const b = l[(i + d + l.length) % l.length]; b.focus(); pick(b); };
  bs().forEach((x) => (x.tabIndex = x.getAttribute(attr) === 'true' ? 0 : -1)); return pick;
}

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
}
// someone on a phone cannot install a Windows program: the first button sends the page to their computer instead
if (hand) {
  const b = $('#topc'); b.hidden = false; $('.hero [data-dl]').hidden = true;
  b.onclick = async () => { const url = location.origin + '/'; try { if (navigator.share) { await navigator.share({ title: 'Qumrh', url }); return; } await navigator.clipboard.writeText(url); const s = $('span', b); s.textContent = L('topc_d'); setTimeout(() => (s.textContent = L('topc')), 1900); } catch (e) {} };
}

// ---- the app on the page: a game runs, its last minutes are held, a key keeps them and the clip lands in the shelf
const App = (() => {
  const v = $('#film'), still = $('#still'), screen = $('#screen'), clock = $('#clock'), pp = $('#pp'), shelf = $('#shelf'), cut = $('#cut'), flash = $('.flash', screen);
  let g = 'run', held = 540, on = false, off = lite || thrift || (() => { try { return localStorage.getItem('still') === '1'; } catch (e) { return false; } })(), src = '', busy = false, tick = 0;
  const mss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const say = () => { clock.textContent = mss(held); $('#tape').style.setProperty('--h', held / 6 + '%'); };
  const play = () => { if (off || !on || document.hidden) return; if (src !== g) { src = g; v.classList.remove('go'); v.src = vid(g); } v.play().catch(() => {}); };
  v.addEventListener('playing', () => { if (src === g) v.classList.add('go'); });
  const label = () => { pp.setAttribute('aria-label', L(off ? 't_play' : 't_stop')); pp.setAttribute('aria-pressed', String(off)); de.classList.toggle('still', off); };
  const game = (k) => { if (k === g) return; g = k; document.body.dataset.g = k; $('#gname').textContent = PLAY[k]; v.classList.remove('go'); still.src = pic(k); play(); };
  const card = (k, t, img) => { const li = document.createElement('li'); li.innerHTML = `<img src="${img}" alt="" width="320" height="180"><em>${t}</em><b dir="ltr">${PLAY[k]}</b>`; return li; };
  // the picture that is on the screen at this moment
  const frame = () => { try { const c = document.createElement('canvas'), s = v.classList.contains('go') ? v : still; c.width = 480; c.height = 270; c.getContext('2d').drawImage(s, 0, 0, 480, 270); return c.toDataURL('image/webp', 0.8); } catch (e) { return pic(g); } };
  function save(m) {
    if (busy) return; busy = true; const pin = $(`.pin[data-m="${m}"]`), img = frame(), slot = $('#slot'), to = (slot || shelf.firstElementChild).getBoundingClientRect(), from = screen.getBoundingClientRect(), li = card(g, `${m}:00`, img);
    const land = () => { if (slot && slot.isConnected) slot.replaceWith(li); else { shelf.prepend(li); while (shelf.children.length > 4) shelf.lastElementChild.remove(); } $$('.new', shelf).forEach((x) => x.classList.remove('new')); li.classList.add('new'); $('#said').textContent = `${L('said')}: ${PLAY[g]} ${m}:00`; busy = false; };
    pin.classList.add('down'); setTimeout(() => pin.classList.remove('down'), 320); cut.style.setProperty('--c', { 1: '24%', 5: '60%', 10: held / 6 + '%' }[m]); cut.classList.add('on'); setTimeout(() => cut.classList.remove('on'), 1500);
    if (lite || !screen.animate) return land();
    flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
    const f = document.createElement('div'); f.className = 'fly'; f.innerHTML = `<img src="${img}" alt="">`; f.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`; document.body.append(f);
    f.animate([{ transform: 'none' }, { transform: 'scale(.94)', offset: 0.22, easing: 'cubic-bezier(.65,0,.2,1)' }, { transform: `translate(${to.left - from.left}px,${to.top - from.top}px) scale(${to.width / from.width},${to.height / from.height})` }], { duration: 820, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }).onfinish = () => { f.remove(); land(); };
  }
  for (const [k, t] of [['pitch', '0:30'], ['isle', '5:00'], ['snow', '1:00']]) shelf.append(card(k, t, pic(k)));
  $('#covers').innerHTML = Object.keys(PLAY).map((k) => `<button type="button" role="radio" class="cov" aria-checked="${k === g}" data-k="${k}"><img src="${pic(k)}" alt="" width="148" height="84"><span dir="ltr">${PLAY[k]}</span></button>`).join('');
  choose($('#covers'), 'aria-checked', (b) => game(b.dataset.k));
  $$('.pin').forEach((b) => (b.onclick = () => save(Number(b.dataset.m))));
  addEventListener('keydown', (e) => { const m = e.altKey && { F10: 1, F9: 5, F8: 10 }[e.key]; if (m && on) { e.preventDefault(); save(m); } });
  pp.onclick = () => { off = !off; try { localStorage.setItem('still', off ? '1' : ''); } catch (e) {} label(); if (off) v.pause(); else play(); };
  onLite.push(() => { off = true; v.pause(); v.classList.remove('go'); v.removeAttribute('src'); v.load(); src = ''; label(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) v.pause(); else play(); });
  seen(screen, (x) => { on = x; clearInterval(tick); if (x) { play(); tick = setInterval(() => { if (!off && held < 600) { held++; say(); } }, 1000); } else v.pause(); }, { threshold: 0.15 });
  say(); return { label, off: () => off };
})();

// ---- the library: two days of clips, a game picks its own, and a clip plays under the pointer
const CLIPS = [ // today, then yesterday: game, title, length, picture and video (when they are not the game's own)
  [['run', 'k1', '1:00', 'run-air'], ['city', 'k2', '5:00'], ['pitch', 'k3', '1:00'], ['isle', 'k4', '0:30'], ['snow', 'k5', '1:00']],
  [['run', 'k6', '0:45', 'run-end'], ['isle', 'k7', '0:30', 'isle2', 'isle2'], ['snow', 'k8', '1:00', 'snow2', 'snow2']]];
let libGame = '';
function library() {
  const day = (ago) => { const d = new Date(Date.now() - ago * 864e5); return `<div class="day" data-d="${ago}"><b>${d.getDate()}</b><span>${L(ago ? 'yest' : 'today')}</span><small>${d.toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'long' })}</small></div>`; };
  const tile = ([g, k, t, im, mv], i, l) => `<button type="button" class="tile ${l.length > 4 && i < 2 ? '' : 's'}" data-g="${g}" data-v="${mv || g}" aria-label="${esc(L(k))}"><img src="${im ? `/m/${im}.webp` : pic(g)}" alt="" width="640" height="360" loading="lazy"><em class="num">${t}</em><span class="tt"><b>${esc(L(k))}</b><i dir="ltr">${PLAY[g]}</i></span></button>`;
  $('#wall').innerHTML = CLIPS.map((l, d) => `<div class="grp">${day(d)}<div class="gs">${l.map(tile).join('')}</div></div>`).join('');
  $('#chips').innerHTML = ['', ...Object.keys(PLAY)].map((k) => `<button type="button" role="radio" aria-checked="${k === libGame}" data-k="${k}">${k ? PLAY[k] : L('all')}</button>`).join('');
  choose($('#chips'), 'aria-checked', (x) => { libGame = x.dataset.k; filter(true); }); filter(false);
  $$('.tile').forEach((t) => {
    let v = null; const go = () => { if (lite || v) return; v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.src = vid(t.dataset.v); v.style.opacity = 0; v.onplaying = () => { if (v) v.style.opacity = 1; }; $('img', t).after(v); v.play().catch(() => {}); }, end = () => { if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); v = null; } };
    t.onpointerenter = (e) => { if (e.pointerType === 'mouse') go(); }; t.onpointerleave = (e) => { if (e.pointerType === 'mouse') end(); }; t.onfocus = () => { if (t.matches(':focus-visible')) go(); }; t.onblur = end; t.onclick = () => { if (!matchMedia('(hover:hover)').matches) { const was = !!v; $$('.tile').forEach((x) => x.onblur()); if (!was) go(); } };
  });
}
function filter(move) {
  const all = $$('.tile'), was = new Map(all.filter((x) => x.offsetParent).map((x) => [x, x.getBoundingClientRect()]));
  $$('.tile').forEach((t) => t.classList.toggle('off', !!libGame && t.dataset.g !== libGame)); $('#wall').classList.toggle('few', !!libGame);
  $$('.grp').forEach((g) => (g.hidden = !$('.tile:not(.off)', g)));
  if (!move || lite) return;
  all.forEach((x) => { if (!x.offsetParent) return; const a = was.get(x), b = x.getBoundingClientRect(); x.animate(a ? [{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }] : [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.22,1,.36,1)' }); });
}

// ---- the editor: four pictures of the real one
{ const shot = $('#shot'), img = $('img', shot), set = (b) => { const k = b.dataset.k, p = $('#tabp'), key = { audio: 'e1_s', caps: 'e2_s', fx: 'e3_s', vertical: 'e4_s' }[k]; p.dataset.t = key; p.textContent = L(key); img.dataset.shot = 'ed-' + k; const u = `/shots/ed-${k}-${lang}.webp?v=8`, n = new Image(); shot.classList.add('sw'); n.onload = n.onerror = () => { if (img.dataset.shot !== 'ed-' + k) return; img.src = u; shot.dataset.k = k; requestAnimationFrame(() => shot.classList.remove('sw')); }; n.src = u; };
  choose($('#tabs'), 'aria-selected', set); }

choose($('#vis'), 'aria-checked', (b) => { $('#chat').dataset.v = b.dataset.v; });
{ const vo = $('#voice'), N = 44; vo.innerHTML = Array.from({ length: N }, (_, i) => { const y = i > 14 && i < 30, h = y ? 0.28 + Math.abs(Math.sin(i * 1.7)) * 0.72 * Math.sin((i - 14) / 16 * Math.PI) : 0.05 + Math.abs(Math.sin(i * 2.3)) * 0.07; return `<i class="${y ? 'y' : ''}" style="--h:${h.toFixed(2)};--n:${i % 9}"></i>`; }).join(''); }

function gamesWall() { $('#gt').innerHTML = NAMES.slice(0, 20).map((n, i) => { const [a, b] = TINT[i].split(' '); return `<li style="--a:${a};--b:${b}">${esc(n)}</li>`; }).join('') + `<li class="add">${L('g_add')}</li>`; }

// ---- what people posted, newest hits first; the part stays hidden when there is nothing to show
function community() {
  fetch('/api/s/explore').then((r) => r.json()).then((r) => {
    const l = (r.posts || []).filter((p) => p.thumb && p.user).slice(0, 10); if (l.length < 4) return;
    $('#rail').innerHTML = l.map((p) => `<a class="cc" href="/p/${encodeURIComponent(p.id)}"><div class="c9"><img class="t" src="${esc(p.thumb)}" alt="" loading="lazy"><b dir="auto">${esc(p.title || p.game || '')}</b></div><p>${p.user.avatar ? `<img src="${esc(p.user.avatar)}" alt="" loading="lazy">` : '<i></i>'}<span dir="auto">${esc(p.user.name || p.user.handle)}</span></p></a>`).join(''); $('#community').hidden = false;
  }).catch(() => {});
}
seen($('#phone'), (() => { let did = false; return (x) => { if (x && !did) { did = true; community(); } }; })(), { rootMargin: '900px' });

render(); download(); phoneApp();
