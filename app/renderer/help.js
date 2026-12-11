// Help & support: what's new, common questions, a ticket to Qumrh's team (with the app's logs if wanted),
// sending the logs on their own, a repair that starts the recorder clean, and the person's own tickets with the team's replies.
/* global S, $, $$, call, modal, flash, esc, t, go, friendly, avatarHtml, CM, cmSignInModal */
const HL = (ar, en) => (S.settings.language === 'en' ? en : ar);
const HELP_IC = {
  news: '<svg viewBox="0 0 24 24"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/><circle cx="12" cy="12" r="3.2"/></svg>',
  faq: '<svg viewBox="0 0 24 24"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/><path d="M7 8h1.5M15.5 8H17"/></svg>',
  ticket: '<svg viewBox="0 0 24 24"><path d="M3 8a2 2 0 0 0 0 4 2 2 0 0 1 0 4v1a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-1a2 2 0 0 1 0-4 2 2 0 0 1 0-4V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2z"/><path d="M14 5v14" stroke-dasharray="2 2.5"/></svg>',
  mine: '<svg viewBox="0 0 24 24"><path d="M21 12c0 4.1-4 7.5-9 7.5-1 0-2-.13-2.9-.38L4.5 21l1.2-3.7C4 15.9 3 14 3 12c0-4.1 4-7.5 9-7.5s9 3.4 9 7.5z"/><path d="M8.5 11h7M8.5 14h4.5"/></svg>',
  repair: '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a4.5 4.5 0 0 0-6.1 5.6L3.5 17a1.8 1.8 0 0 0 2.5 2.5l5.1-5.1a4.5 4.5 0 0 0 5.6-6.1l-2.7 2.7-2.4-.6-.6-2.4z"/></svg>',
  logs: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/><path d="M12 9.5v0"/></svg>',
};
// what changed, newest first
const HELP_NEWS = () => [
  ['1.3.6', HL('وضع «اللعبة فقط» لا يلتقط أبدًا برنامجًا مفتوحًا بملء الشاشة (متصفح أو فيديو أو ديسكورد): يلتقط اللعبة التي تعرّف عليها Qumrh فقط، ولا شيء قبل فتحها', 'Game only never captures a full-screen app (browser, video or Discord): it captures only the game Qumrh recognised, and nothing before one opens')],
  ['1.3.5', HL('تعرّف أدق على الألعاب: المتصفحات والديسكورد وستيم ومشغلات الفيديو وباقي البرامج العادية لا تُعد ألعابًا أبدًا، فلا يبدأ التسجيل بسببها ولا يُحفظ مقطع عند إغلاقها · من الإعدادات العامة ← «البرامج التي تُعامل كألعاب» تقدر تصحح أي برنامج بنفسك', 'Smarter game detection: browsers, Discord, Steam, video players and other normal apps never count as games, so they never start recording or save a clip when closed · In General settings → “Programs treated as games” you can correct any program yourself')],
  ['1.3.4', HL('رسائل بريد الدعم support@qumrh.com تصل الآن كتذاكر في لوحة التحكم، ويرد عليها فريق الدعم من البرنامج', 'Mail to support@qumrh.com now arrives as tickets in the control panel, and the support team answers from the app')],
  ['1.3.3', HL('تسجيل شاشة مثل برامج البث: اختر الشاشة وانقل التسجيل لشاشة أخرى أثناء التصوير بدون إيقاف (من الرئيسية أو Alt+F5 أو أيقونة البرنامج بجانب الساعة) · تصميم أهدأ وأكثر ترتيبًا للرئيسية والمكتبة ولوحة التحكم · بريد الدعم الجديد support@qumrh.com', 'Screen recording like streaming apps: pick a screen and move the recording to another screen mid-recording without stopping (from Home, Alt+F5 or the tray icon) · A calmer, tidier Home, Library and control panel · New support e-mail support@qumrh.com')],
  ['1.3.2', HL('الموقع الآن على qumrh.com · لو أُغلقت اللعبة أو انهارت تُحفظ آخر 5 دقائق تلقائيًا (من الإعدادات العامة تغيّر المدة أو توقفها) · الثيم المختار عليه علامة واضحة، وتغيير الثيم بحركة الشعار · قنوات Discord تُحفظ في حسابك وتظهر على كل أجهزتك · زر Discord ينشر المقطع بنفسه في القناة عبر Webhook · واجهة رئيسية جديدة', 'The website now lives at qumrh.com · If your game closes or crashes, the last 5 minutes are saved by themselves (change the length or turn it off in General settings) · Your chosen theme is clearly marked, and switching themes plays a logo animation · Discord channels are kept in your account and show on all your PCs · The Discord button posts the clip to the channel by itself through a webhook · A new home screen')],
  ['1.3.1', HL('ألعاب Steam وEpic تُكتشف تلقائيًا حتى لو كانت في نافذة، بأسمائها الحقيقية · ألعاب جهازك تظهر أولًا عند اختيار لعبة للنشر، والبحث بأي جزء من الاسم · Ctrl+K: ابحث عن أي صفحة أو أمر أو لقطة أو إعداد من مكان واحد · ملخّص بعد كل جلسة لعب: كم لقطة حفظت، واضغط لمشاهدتها · تحكّم بالمكتبة من لوحة المفاتيح: الأسهم للتنقّل، Enter للفتح، F للمفضلة، F2 لإعادة التسمية، Delete للحذف · البرنامج يفتح أسرع · شاشة التحديث بنفس شكل برنامج التثبيت · الإشعارات تفتح تحت الجرس، ودوائر الألعاب في صف واحد', 'Steam and Epic games are detected automatically, even in a window, by their real names · your PC’s games come first when picking a game to post, and any part of the name finds them · Ctrl+K: reach any page, action, clip or setting from one box · a recap after each play session: how many clips you saved, click to watch them · the library by keyboard: arrows to move, Enter to open, F to star, F2 to rename, Delete to delete · Qumrh opens faster · the update window has the setup’s look · notifications open under the bell, game circles sit on one line')],
  ['1.3.0', HL('ثيم أسود OLED · اكتب 0:12 في تعليق ليصبح رابطًا ينتقل إلى تلك اللحظة · حسابات الألعاب في ملفك (Riot وSteam وEpic وPlayStation وXbox) بزر نسخ · مسودات ونشر مجدول في وقت تختاره · إعادة نشر مقاطع غيرك في ملفك · طلب التوثيق من إعدادات الحساب · إشعارات مجمّعة بصوت هادئ · صفحة استكشاف على الموقع · المايك المختار يرجع يشتغل لوحده لو اتوصّل متأخر', 'OLED black theme · Write 0:12 in a comment and it jumps the clip there · Game accounts on your profile (Riot, Steam, Epic, PlayStation, Xbox) with a copy button · Drafts and scheduled posts · Repost other people’s clips on your profile · Ask for verification from account settings · Grouped notifications with a calm sound · An Explore page on the website · Your chosen microphone comes back on its own if it was plugged in late')],
  ['1.2.9', HL('أخف وأسرع: ذاكرة أقل وكرت شاشة أقل خصوصًا على الأجهزة الضعيفة · إعداد سريع بعد أول دخول: الجودة ومكان الحفظ والأزرار · شارك على ديسكورد بحجم 10 أو 50 أو 100 ميجا واسحب المقطع للمحادثة مباشرة · صوت تسجيل جديد هادئ خاص بـ Qumrh · تروفي بجانب اسمك كلما نشرت مقاطع أكثر، اضغطه لترى كل التروفيهات وكم باقي لك · لقطة الشاشة تُنسخ فورًا لتلصقها في أي مكان · حظر وكتم للحسابات · احفظ المقاطع التي تعجبك في «المحفوظات» · تفاعلات سريعة 🔥 😂 😮 💀 · مستويات ونقاط تظهر بجانب اسمك · إطارات للصورة الشخصية تفتحها بالمستوى والتروفيهات · اختر غلاف المقطع قبل النشر أو بعده · عرض مضغوط للمكتبة · هاشتاجات في العنوان تفتح صفحة لكل هاشتاج · صاحب المقطع يثبّت تعليقًا · حماية أقوى لحسابك وبياناتك', 'Lighter and faster: less memory and less graphics-card use, especially on weak PCs · Quick setup after your first sign-in: quality, save folder and keys · Share to Discord at 10, 50 or 100 MB and drag the clip straight into the chat · A new, calm Qumrh capture sound · A trophy next to your name as you post more clips; click it to see them all and how far the next one is · Screenshots are copied right away so you can paste them anywhere · Block and mute accounts · Save clips you like to “Saved” · Quick reactions 🔥 😂 😮 💀 · Levels and points next to your name · Picture frames you open with levels and trophies · Pick a clip’s cover before or after posting · A compact library view · Hashtags in titles open a page for each tag · Clip owners can pin a comment · Stronger protection for your account and data')],
  ['1.2.8', HL('محرر بشكل جديد: الأدوات على اليسار، إعدادات اللقطة على اليمين، وشريط التحكم والمسارات بعرض الشاشة · شاشة تجهيز الفيديو بالشعار ثم «الفيديو جاهز!» · نافذة نشر جديدة فيها كل الألعاب لتختار منها · اختر من يرى لقطتك: الجميع أو من معه الرابط أو المتابعون أو أنت فقط · سجّل الدخول في الموقع بحسابك نفسه لتعجب وتعلّق على اللقطات', 'A new editor layout: tools on the left, clip settings on the right, the controls and tracks across the bottom · A render screen with our logo, then “Video ready!” · A new post window with every game to pick from · Choose who sees your clip: everyone, anyone with the link, followers or only you · Sign in on the website with the same account to like and comment')],
  ['1.2.7', HL('يفتح البرنامج وحسابك والألعاب والفيديوهات ظاهرة فورًا، ثم تتحدّث من الإنترنت في الخلفية — حتى بعد تشغيل الجهاز مباشرة', 'Qumrh opens with your account, games and clips already there, then updates them from the internet in the background — even right after Windows starts')],
  ['1.2.6', HL('ألوان جديدة: رمادي وفضي وأصفر في الوضع الداكن والفاتح، وشعار أصفر جديد · صفحة «تذاكري» جديدة بمحادثة واضحة مع الفريق · إرسال صور في التذاكر · تذكرة مفتوحة واحدة في كل مرة', 'New colours: gray, silver and yellow in dark and light mode, and a new yellow logo · A new My tickets page with a clear conversation with the team · Send pictures in tickets · One open ticket at a time')],
  ['1.2.5', HL('إصلاح خروج الحساب وحده بعد تسجيل الدخول (لوحة التحكم وتذاكري والإعدادات) · صفحة المساعدة أبسط', 'Fixed being signed out on its own right after signing in (control panel, my tickets, settings) · A simpler Help page')],
  ['1.2.4', HL('تفعيل الحساب الجديد بكود على البريد · الدخول ينتقل بك للتطبيق بحركة ترجيع · إيموجي في التعليقات · تكمل الفيديو الطويل من حيث توقفت · إشعار عند وصول لقطتك لعدد كبير من المشاهدات · رد تلقائي على التذاكر بالعربية والإنجليزية', 'Confirm new accounts with a code by e-mail · Signing in rewinds you into the app · Emoji in comments · Long clips carry on where you stopped · A notification when your clip reaches a big view count · Tickets get an instant answer in Arabic or English')],
  ['1.2.3', HL('دخول جديد: اسحب سهمي الشعار واتركهما فيُعاد الزمن إلى شاشة الدخول · صوت شريط يُعاد للخلف · الشعار يلف عند حفظ تعديل أو نشر لقطة · نصوص وستيكرات وتبطيء وتسريع في المحرر · صفحة لكل لعبة ومتابعتها', 'New way in: pull the logo’s arrows and let go to rewind into sign-in · A tape-rewind sound · The logo turns when you save an edit or post a clip · Text, stickers, slow and fast parts in the editor · A page for every game, and following games')],
  ['1.2.2', HL('ألعاب حقيقية فقط في قائمة الألعاب بصورتها واسمها · علامة Qumrh على كل فيديو تشاركه · صفحة المساعدة والتذاكر · إصلاح التسجيل بضغطة', 'Real games only in the games row, with their art and name · Qumrh mark on every clip you share · Help page and tickets · One-click repair')],
  ['1.2.1', HL('صوت كارت الكابتشر في التسجيل وفي المعاينة مباشرةً · رسالة المعاينة تختفي وحدها', 'Capture card sound in recordings and live in the preview · The preview notice fades by itself')],
  ['1.2.0', HL('محرر جديد: قص أجزاء متعددة، قص الصورة، معاينة النتيجة · مشغّل واحد في كل مكان · شعار جديد · معاينة كاملة للشاشة', 'New editor: cut several parts, crop, preview the result · One player everywhere · New logo · Full-screen preview')],
];
const HELP_FAQ = () => [
  [HL('أين تُحفظ لقطاتي؟', 'Where are my clips saved?'), HL('في مجلد اللقطات الذي تختاره من الإعدادات ← التخزين. ومن المكتبة اضغط «فتح المجلد».', 'In the clips folder you pick in Settings → Storage. From the library, press “Open folder”.')],
  [HL('ضغطت الاختصار ولم تُحفظ لقطة', 'I pressed the shortcut and no clip was saved'), HL('تأكد أن التسجيل يعمل (نقطة خضراء أعلى الشاشة)، وأن الاختصار لا تستخدمه لعبة أو برنامج آخر. يمكنك تغييره من الإعدادات ← الأزرار.', 'Check that recording is on (green dot at the top) and that no game or app uses the same shortcut. You can change it in Settings → Hotkeys.')],
  [HL('كارت الكابتشر يظهر أسود', 'My capture card shows black'), HL('أغلق أي برنامج آخر يستخدم الكارت، وفي البلايستيشن أوقف HDCP من الإعدادات ← النظام ← HDMI. ثم اختر الكارت من جديد من «مصدر التسجيل».', 'Close any other app using the card, and on PlayStation turn off HDCP in Settings → System → HDMI. Then pick the card again in the recording source.')],
  [HL('لا يوجد صوت من كارت الكابتشر', 'No sound from my capture card'), HL('اختر الكارت من جديد من «مصدر التسجيل» واضغط حفظ، فيتعرّف البرنامج على جهاز الصوت الخاص به.', 'Pick the card again in the recording source and press Save, so Qumrh finds its own sound device.')],
  [HL('اللعبة لا تظهر باسمها', 'My game doesn’t show by its name'), HL('يتعرّف Qumrh على اللعبة وهي في وضع ملء الشاشة. اللقطات من سطح المكتب أو البرامج الأخرى لا تُحسب لعبة.', 'Qumrh learns a game while it runs full screen. Clips from the desktop or other apps don’t count as a game.')],
  [HL('اللعبة تتقطع أثناء التسجيل', 'My game stutters while recording'), HL('قلّل الفريمات إلى 30 والدقة إلى 720p من الإعدادات ← التسجيل، وتأكد أن الترميز على كارت الشاشة (NVENC أو AMF أو QSV).', 'Lower to 30 fps and 720p in Settings → Recording, and make sure encoding uses the graphics card (NVENC, AMF or QSV).')],
];
const HELP_KINDS = () => [['bug', HL('مشكلة في البرنامج', 'A problem in the app')], ['recording', HL('التسجيل أو الصوت', 'Recording or sound')], ['account', HL('حسابي', 'My account')], ['community', HL('المجتمع والنشر', 'Community & posting')], ['idea', HL('اقتراح', 'An idea')], ['other', HL('أخرى', 'Other')]];
const HELP_ST = () => ({ open: HL('بانتظار الرد', 'Waiting for a reply'), answered: HL('تم الرد', 'Answered'), closed: HL('مغلقة', 'Closed') });
const helpDate = (ms) => new Date(ms).toLocaleString(S.settings.language === 'en' ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

async function renderHelp() {
  const root = $('#view-help'); if (!root) return;
  const ver = await call('sys:version').catch(() => '');
  if (S.helpPage === 'tickets') return helpMinePage();
  root.classList.remove('wide');
  root.innerHTML = `<div class="hp">
    <h1 class="hp-h1">${HL('المساعدة والدعم', 'Help & support')}</h1>
    <section class="hp-sec"><h2>${HL('ما الجديد؟', 'What’s new?')}</h2>
      <div class="hp-row2">
        <div class="hp-card wide"><i>${HELP_IC.news}</i><div><b>Qumrh ${esc(ver)}</b><span>${HL('تعرّف على ما أُضيف مؤخرًا', 'See what launched recently')}</span></div><button class="btn sm ghost" id="hp-news">${HL('ما الجديد', 'Read changelog')}</button></div>
        <div class="hp-card wide"><i>${HELP_IC.mine}</i><div><b>${HL('تذاكري', 'My tickets')}</b><span id="hp-mine-s">${HL('طلباتك وردود فريق Qumrh', 'Your requests and the Qumrh Team’s replies')}</span></div><button class="btn sm ghost" id="hp-mine">${HL('عرض', 'View')}</button></div>
      </div></section>
    <section class="hp-sec"><h2>${HL('المساعدة', 'Help')}</h2>
      <div class="hp-row3">
        <div class="hp-card big"><i>${HELP_IC.faq}</i><div><b>${HL('ابحث عن حل', 'Find a solution')}</b><span>${HL('إجابات أكثر الأسئلة شيوعًا', 'Answers to the most common questions')}</span></div><button class="btn ghost" id="hp-faq">${HL('الأسئلة الشائعة', 'Check FAQ')}</button></div>
        <div class="hp-card big hl"><i>${HELP_IC.ticket}</i><div><b>${HL('افتح تذكرة دعم', 'Open a support ticket')}</b><span>${HL('فريق Qumrh يقرأ كل تذكرة ويرد عليك هنا', 'The Qumrh Team reads every ticket and replies here')} · ${HL('أو راسلنا على', 'or e-mail')} <a href="#" id="hp-mail" dir="ltr">support@qumrh.com</a></span></div><button class="btn brass" id="hp-new">${HL('افتح تذكرة', 'Open a ticket')}</button></div>
      </div></section>
    <section class="hp-sec"><h2>${HL('أصلحها بنفسك', 'Self help')}</h2>
      <div class="hp-row2">
        <div class="hp-card wide"><i>${HELP_IC.repair}</i><div><b>${HL('وضع الإصلاح', 'Repair mode')}</b><span>${HL('يعيد تشغيل التسجيل من البداية ويحذف الملفات المؤقتة. لقطاتك وإعداداتك لن تتأثر.', 'Restarts recording from scratch and clears temporary files. Your clips and settings stay safe.')}</span></div><button class="btn sm ghost" id="hp-fix">${HL('ابدأ الإصلاح', 'Start repair')}</button></div>
        <div class="hp-card wide"><i>${HELP_IC.logs}</i><div><b>${HL('أرسل السجلات', 'Send logs')}</b><span>${HL('إذا طلب منك الفريق ذلك، أرسل سجلات البرنامج ليعرف سبب المشكلة.', 'When the team asks, send the app’s logs so they can find the cause.')}</span></div><button class="btn sm ghost" id="hp-logs">${HL('أرسل السجلات', 'Send logs')}</button></div>
      </div></section>
    <section class="hp-sec" id="hp-faq-sec"><h2>${HL('الأسئلة الشائعة', 'Frequently asked questions')}</h2>
      <div class="hp-faq">${HELP_FAQ().map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></section>
  </div>`;
  $('#hp-news').onclick = helpNews;
  $('#hp-faq').onclick = () => { const f = $('#hp-faq-sec'); f.scrollIntoView({ behavior: 'smooth', block: 'start' }); const d = $('details', f); if (d) d.open = true; };
  $('#hp-new').onclick = () => helpNewTicket();
  $('#hp-logs').onclick = helpSendLogs;
  $('#hp-fix').onclick = helpRepair;
  $('#hp-mine').onclick = () => helpMine();
  { const m = $('#hp-mail'); if (m) m.onclick = (e) => { e.preventDefault(); call('sys:open', 'mailto:support@qumrh.com'); }; }
  if (CM.me) call('cm:api', 'GET', '/api/s/tickets').then((r) => { const n = r.tickets.filter((x) => x.status === 'answered').length, el = $('#hp-mine-s'); if (el && r.tickets.length) el.textContent = n ? HL(`${n} تذكرة بها رد جديد`, `${n} ticket(s) with a reply`) : HL(`${r.tickets.length} تذكرة`, `${r.tickets.length} ticket(s)`); }).catch(() => {});
}

function helpNews() {
  const m = modal(`<h3>${HL('ما الجديد في Qumrh', 'What’s new in Qumrh')}</h3><div class="hp-news">${HELP_NEWS().map(([v, d]) => `<div><b class="num">${v}</b><p>${esc(d).replace(/ · /g, '<br>')}</p></div>`).join('')}</div>
    <div class="row" style="margin-top:14px"><span class="grow"></span><button class="btn" data-close>${HL('تم', 'Done')}</button></div>`, { small: true });
  $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
}

// the basics of this PC that help the team (no names, no keys)
function helpInfo() {
  const st = S.status || {};
  return { version: '', os: (navigator.userAgent.match(/Windows NT [\d.]+/) || [''])[0], gpu: st.encoder || '', mode: S.settings.captureMode || '', encoder: S.settings.encoder || 'auto', fps: S.settings.fps, resolution: S.settings.resolution, lang: S.settings.language === 'en' ? 'en' : 'ar' };
}
async function helpUploadLogs(id) {
  const txt = await call('sys:logs');
  await call('cm:apiText', 'PUT', `/api/s/tickets/${id}/logs`, txt);
}

async function helpNewTicket(kind) {
  if (!CM.me) return cmSignInModal();
  // one ticket at a time: if one is still open, it opens instead
  try { const cur = (await call('cm:api', 'GET', '/api/s/tickets')).tickets.find((x) => x.status !== 'closed'); if (cur) { flash(ttErr('one open'), 5000); return helpMine(cur.id); } } catch {}
  const m = modal(`<h3>${HL('تذكرة دعم جديدة', 'New support ticket')}</h3><p class="hint">${HL('اكتب ما حدث بالتفصيل، وسيرد عليك فريق Qumrh هنا وفي الإشعارات.', 'Describe what happened; the Qumrh Team replies here and in your notifications.')}</p>
    <label class="cm-fl"><span>${HL('الموضوع', 'Topic')}</span><select id="tk-k">${HELP_KINDS().map(([k, l]) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
    <label class="cm-fl"><span>${HL('العنوان', 'Title')}</span><input id="tk-s" maxlength="100" dir="auto" placeholder="${HL('مثال: الصوت لا يظهر في اللقطات', 'e.g. No sound in my clips')}"></label>
    <label class="cm-fl"><span>${HL('التفاصيل', 'Details')}</span><textarea id="tk-b" rows="5" maxlength="4000" dir="auto" placeholder="${HL('ماذا فعلت؟ ماذا توقعت؟ ماذا حدث؟', 'What did you do? What did you expect? What happened?')}"></textarea></label>
    <label class="row hp-chk"><input type="checkbox" id="tk-l" checked> <span>${HL('أرفق سجلات البرنامج (تساعد الفريق على حل المشكلة أسرع)', 'Attach the app’s logs (helps the team fix it faster)')}</span></label>
    <div class="row" style="margin-top:16px"><span class="err grow" id="tk-e"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="tk-go">${HL('إرسال', 'Send')}</button></div>`, { small: true });
  $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
  $('#tk-k', m.el).onchange = (e) => { $('#tk-l', m.el).checked = ['bug', 'recording'].includes(e.target.value); };
  $('#tk-go', m.el).onclick = async () => {
    const subject = $('#tk-s', m.el).value.trim(), body = $('#tk-b', m.el).value.trim(), err = $('#tk-e', m.el);
    if (!subject || !body) { err.textContent = HL('اكتب العنوان والتفاصيل', 'Write a title and the details'); return; }
    if (TT_LINK.test(subject + ' ' + body)) { err.textContent = ttErr('no links'); return; }
    const b = $('#tk-go', m.el); b.disabled = true; b.textContent = HL('جاري الإرسال…', 'Sending…');
    try {
      const info = helpInfo(); info.version = await call('sys:version').catch(() => '');
      const r = await call('cm:api', 'POST', '/api/s/tickets', { kind: $('#tk-k', m.el).value, subject, body, info });
      if ($('#tk-l', m.el).checked) await helpUploadLogs(r.id).catch(() => {});
      m.close(); flash(HL(`وصلت تذكرتك (#${r.id}). سنرد عليك قريبًا.`, `Ticket sent (#${r.id}). We’ll reply soon.`), 4500);
      helpMine(r.id); // the new ticket opens on the My tickets page
    } catch (e) {
      if (/one open/.test(e.message)) { m.close(); flash(ttErr(e.message), 5000); MT.sel = null; return helpMine(); }
      err.textContent = ttErr(e.message); b.disabled = false; b.textContent = HL('إرسال', 'Send');
    }
  };
}

async function helpSendLogs() {
  if (!CM.me) return cmSignInModal();
  const m = modal(`<h3>${HL('إرسال السجلات', 'Send logs')}</h3><p class="hint">${HL('تصل السجلات لفريق Qumrh فقط. لا تحتوي على كلمات مرور أو مفاتيح.', 'Logs reach the Qumrh Team only. They contain no passwords or keys.')}</p>
    <label class="cm-fl"><span>${HL('ماذا حدث؟ (اختياري)', 'What happened? (optional)')}</span><textarea id="lg-b" rows="3" maxlength="2000" dir="auto"></textarea></label>
    <div class="row" style="margin-top:16px"><span class="err grow" id="lg-e"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="lg-go">${HL('أرسل', 'Send')}</button></div>`, { small: true });
  $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
  $('#lg-go', m.el).onclick = async () => {
    const b = $('#lg-go', m.el); b.disabled = true; b.textContent = HL('جاري الإرسال…', 'Sending…');
    try {
      const info = helpInfo(); info.version = await call('sys:version').catch(() => '');
      const r = await call('cm:api', 'POST', '/api/s/tickets', { kind: 'logs', subject: HL('سجلات من البرنامج', 'Logs from the app'), body: $('#lg-b', m.el).value.trim(), info });
      await helpUploadLogs(r.id);
      m.el.querySelector('h3').textContent = HL('وصلت السجلات', 'Logs sent');
      m.el.querySelector('.hint').innerHTML = HL(`رقم المرجع: <b class="num">#${esc(r.id)}</b> — أعطه للفريق إن طلبه.`, `Reference: <b class="num">#${esc(r.id)}</b> — give it to the team if they ask.`);
      $('#lg-b', m.el).closest('label').remove(); b.remove();
    } catch (e) { $('#lg-e', m.el).textContent = friendly(e.message); b.disabled = false; b.textContent = HL('أرسل', 'Send'); }
  };
}

async function helpRepair() {
  const m = modal(`<h3>${HL('وضع الإصلاح', 'Repair mode')}</h3><p class="hint">${HL('سيتوقف التسجيل لحظة ثم يبدأ من جديد، وتُحذف الملفات المؤقتة. لقطاتك وإعداداتك آمنة.', 'Recording stops for a moment and starts fresh; temporary files are cleared. Your clips and settings are safe.')}</p>
    <div class="row" style="margin-top:16px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="rp-go2">${HL('ابدأ', 'Start')}</button></div>`, { small: true });
  $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
  $('#rp-go2', m.el).onclick = async () => {
    const b = $('#rp-go2', m.el); b.disabled = true; b.textContent = HL('جاري الإصلاح…', 'Repairing…');
    try { S.status = await call('sys:repair'); m.close(); flash(HL('تم. التسجيل بدأ من جديد.', 'Done. Recording started fresh.'), 3500); if (typeof renderStatus === 'function') renderStatus(); }
    catch (e) { m.close(); flash(friendly(e.message), 3500, { kind: 'err' }); }
  };
}

// "My tickets": a page of its own — your tickets on one side, the conversation with the team on the other
const MT = { sel: null, list: [] };
async function helpMine(sel) {
  if (!CM.me) return cmSignInModal();
  if (sel) MT.sel = sel;
  S.helpPage = 'tickets';
  if (S.view !== 'help') { S._keepHelp = true; go('help'); S._keepHelp = false; return; }
  helpMinePage();
}
function helpTicket(id) { return helpMine(id); }
async function helpMinePage() {
  const root = $('#view-help'); if (!root) return;
  const back = `<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>`;
  root.innerHTML = `<div class="mt">
    <div class="mt-top"><button class="btn sm ghost mt-back" id="mt-back">${back}<span>${HL('المساعدة', 'Help')}</span></button>
      <div class="mt-h"><h1>${HL('تذاكري', 'My tickets')}</h1><p>${HL('محادثاتك مع فريق Qumrh. يصلك إشعار عند كل رد.', 'Your conversations with the Qumrh Team. You get a notification for every reply.')}</p></div>
      <span class="grow"></span><button class="btn brass" id="mt-new">+ ${HL('تذكرة جديدة', 'New ticket')}</button></div>
    <div class="tk-page mt-page"><aside class="tk-side-list"><div class="tk-search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/></svg><input id="mt-q" placeholder="${HL('ابحث في تذاكرك', 'Search your tickets')}" dir="auto"></div>
      <div class="tk-list" id="mt-list"><div class="cm-load sm"><div class="spin"></div></div></div></aside>
      <section class="tk-pane" id="mt-pane"></section></div></div>`;
  root.classList.add('wide');
  $('#mt-back').onclick = () => { S.helpPage = null; MT.sel = null; root.classList.remove('wide'); renderHelp(); };
  $('#mt-new').onclick = () => helpNewTicket();
  $('#mt-q').oninput = (e) => { const v = e.target.value.trim().toLowerCase(); $$('#mt-list .tk-item').forEach((x) => (x.hidden = !!v && !x.dataset.q.includes(v))); };
  $('#main').scrollTop = 0; ttFit();
  await helpMineList();
  if (!MT.sel && MT.list.length) MT.sel = (MT.list.find((x) => x.status !== 'closed') || MT.list[0]).id;
  helpMineList(true); helpMinePane();
}
async function helpMineList(paintOnly) {
  const host = $('#mt-list'); if (!host) return;
  if (!paintOnly) {
    if (!MT.list.length) host.innerHTML = `<div class="cm-load sm"><div class="spin"></div></div>`;
    try { MT.list = (await call('cm:api', 'GET', '/api/s/tickets')).tickets; } catch (e) { if (!MT.list.length) host.innerHTML = `<p class="hint">${esc(friendly(e.message))}</p>`; return; }
    if (!host.isConnected) return;
  }
  const ST = HELP_ST(), K = { ...Object.fromEntries(HELP_KINDS()), email: HL('بريد', 'E-mail') };
  const html = MT.list.map((x) => `<button class="tk-item mt-item ${MT.sel === x.id ? 'on' : ''}" data-mt="${x.id}" data-q="${esc((x.subject + ' ' + x.id).toLowerCase())}">
      <i class="mt-dot st-${x.status}"></i><div class="tk-ib"><div class="tk-it"><b dir="auto">${esc(x.subject)}</b><em>${helpDate(x.updated)}</em></div>
      <p dir="auto">${x.last ? (x.answered ? `<span class="mt-who">${HL('الفريق:', 'Team:')}</span> ` : '') + esc(String(x.last).slice(0, 110)) : '&nbsp;'}</p>
      <div class="tk-im mt-im"><span class="mt-st st-${x.status}">${ST[x.status]}</span><span class="mt-k">${esc(K[x.kind] || '')}</span><span class="num mt-n">#${esc(x.id)}</span></div></div></button>`).join('')
    || `<div class="tk-none">${HELP_IC.ticket}<b>${HL('لا توجد تذاكر بعد', 'No tickets yet')}</b><span>${HL('عندك مشكلة أو فكرة؟ افتح تذكرة ويرد عليك الفريق هنا.', 'A problem or an idea? Open a ticket and the team replies here.')}</span></div>`;
  if (host.innerHTML !== html) host.innerHTML = html;
  if (!paintOnly) for (const x of MT.list.slice(0, 6)) if (!MT.cache[x.id]) call('cm:api', 'GET', `/api/s/tickets/${x.id}`).then((r) => (MT.cache[x.id] = r)).catch(() => {}); // open at once later
  $$('[data-mt]', host).forEach((b) => (b.onclick = () => { if (MT.sel === b.dataset.mt) return; MT.sel = b.dataset.mt; $$('.tk-item', host).forEach((y) => y.classList.toggle('on', y === b)); helpMinePane(); }));
}
// one ticket: shown at once from what was loaded before, then brought up to date quietly (no reload, no spinner)
MT.cache = MT.cache || {};
const mtThreadHtml = (r) => ttThread(r.messages, { mine: (x) => !x.staff, you: HL('أنت', 'You'), team: HL('فريق Qumrh', 'Qumrh Team'), today: HL('اليوم', 'Today') })
  + (r.ticket.status === 'open' && !r.messages.some((x) => x.staff && x.user && x.user.handle) ? `<div class="tt-note">${HL('وصلت تذكرتك للفريق، وسيصلك إشعار عند الرد.', 'Your ticket reached the team. You’ll get a notification when they reply.')}</div>` : '');
async function helpMinePane() {
  const host = $('#mt-pane'); if (!host) return;
  if (!MT.sel) { host.innerHTML = `<div class="tk-none">${HELP_IC.ticket}<b>${HL('اختر تذكرة', 'Pick a ticket')}</b><span>${HL('تظهر المحادثة مع فريق Qumrh هنا.', 'Your conversation with the Qumrh Team shows here.')}</span></div>`; return; }
  const id = MT.sel, kept = MT.cache[id];
  if (kept) mtDraw(host, kept); else host.innerHTML = `<div class="tt"><div class="cm-load"><div class="spin"></div></div></div>`;
  let r; try { r = await call('cm:api', 'GET', `/api/s/tickets/${id}`); } catch (e) { if (!kept && MT.sel === id) $('.tt', host).innerHTML = `<p class="hint" style="padding:20px">${esc(friendly(e.message))}</p>`; return; }
  MT.cache[id] = r;
  if (MT.sel === id && host.isConnected) mtDraw(host, r);
}
function mtDraw(host, r) {
  const tk = r.ticket, ST = HELP_ST(), K = { ...Object.fromEntries(HELP_KINDS()), email: HL('بريد', 'E-mail') }, open = tk.status !== 'closed', id = tk.id;
  const tt = $('.tt', host);
  // the same ticket is already on screen: only the conversation and the status change (what you are typing stays)
  if (tt && tt.dataset.id === id && tt.dataset.open === String(open)) {
    const tags = $('.tt-tags', tt); if (tags) tags.innerHTML = `<span class="ad-tag st-${tk.status}">${ST[tk.status]}</span>${K[tk.kind] ? `<span class="ad-tag">${esc(K[tk.kind])}</span>` : ''}`;
    ttPaint($('#mt-chat', host), mtThreadHtml(r));
    return;
  }
  host.innerHTML = `<div class="tt" data-id="${esc(id)}" data-open="${open}">
    <header class="tt-head"><div class="tt-ttl"><div class="tt-tags"><span class="ad-tag st-${tk.status}">${ST[tk.status]}</span>${K[tk.kind] ? `<span class="ad-tag">${esc(K[tk.kind])}</span>` : ''}</div>
        <h3 dir="auto">${esc(tk.subject)}</h3><p class="tt-sub"><span class="num">#${esc(tk.id)}</span> · ${helpDate(tk.created)}</p></div>
      <div class="tt-acts">${open ? `<button class="btn sm ghost" id="mt-close">✓ ${HL('حُلّت المشكلة', 'Solved')}</button>` : ''}</div></header>
    <div class="tt-body solo"><div class="tt-thread" id="mt-chat"></div></div>
    ${open ? ttCompHtml({ id: 'mt-f', taId: 'mt-t', ph: HL('اكتب رسالة للفريق… يمكنك إرفاق صورة', 'Write to the team… you can attach a picture'), left: `<span>${HL('الصور فقط، بلا روابط', 'Pictures only, no links')}</span>` })
      : `<div class="tt-closed"><span>${HL('هذه التذكرة مغلقة.', 'This ticket is closed.')}</span><button class="btn sm" id="mt-new2">${HL('افتح تذكرة جديدة', 'Open a new ticket')}</button></div>`}</div>`;
  ttPaint($('#mt-chat', host), mtThreadHtml(r), true);
  if ($('#mt-new2', host)) $('#mt-new2', host).onclick = () => helpNewTicket();
  if ($('#mt-close', host)) $('#mt-close', host).onclick = async () => {
    await call('cm:api', 'POST', `/api/s/tickets/${id}`, { close: true }).catch(() => {});
    r.ticket = { ...r.ticket, status: 'closed' }; const it = MT.list.find((x) => x.id === id); if (it) it.status = 'closed';
    mtDraw(host, r); helpMineList(true); helpMineList();
  };
  const f = $('#mt-f', host);
  if (f) ttComposer(f, {
    noLinks: true, picPath: `/api/s/tickets/${id}/image`,
    send: (body) => call('cm:api', 'POST', `/api/s/tickets/${id}/messages`, { body }),
    // your message appears at once; it is taken back if it could not be sent
    local: (x) => {
      const msg = { id: 'tmp' + Date.now(), body: x.body, img: x.img, created: Date.now(), staff: false, user: CM.me || {} };
      const cur = MT.cache[id] || r; cur.messages = [...cur.messages, ...(x.img ? [{ ...msg, body: '' }] : []), ...(x.body ? [{ ...msg, img: '' }] : [])];
      if (cur.ticket.status === 'answered') cur.ticket.status = 'open';
      MT.cache[id] = cur; mtDraw(host, cur);
      const it = MT.list.find((y) => y.id === id); if (it) { it.last = x.body || '📷'; it.answered = false; it.updated = Date.now(); it.status = cur.ticket.status; helpMineList(true); }
      return () => { cur.messages = cur.messages.filter((m) => m.created !== msg.created); mtDraw(host, cur); };
    },
    after: () => { helpMinePane(); helpMineList(); },
  });
}
