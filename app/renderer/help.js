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
// the memory each part of Qumrh is using (updates every few seconds while the Help page is open)
const MET_NAMES = () => ({ window: HL('نافذة Qumrh', 'Qumrh window'), core: HL('قلب التطبيق', 'App core'), gpu: HL('رسم الواجهة', 'Interface drawing'), service: HL('خدمات', 'Services'), notices: HL('الإشعارات فوق اللعبة', 'In-game notices'), overlay: HL('القائمة فوق اللعبة', 'In-game menu'), replay: HL('الإعادة فوق اللعبة', 'In-game replay'), other: HL('أخرى', 'Other'),
  'qumrh-record': HL('محرك التسجيل', 'Recording engine'), 'qumrh-audio': HL('مساعد الصوت', 'Sound helper'), 'qumrh-voice': HL('أمر «ريويند» بالصوت', '"Rewind" voice command'), ffmpeg: HL('تجهيز الفيديو', 'Video processing'), 'whisper-cli': HL('الترجمة', 'Captions'), 'whisper-server': HL('الترجمة', 'Captions') });
async function helpMetrics() {
  const box = $('#hp-met'); if (!box || !box.isConnected) return;
  let m; try { m = await call('sys:metrics'); if (!m || !m.parts) throw new Error('none'); } catch { box.innerHTML = `<p class="hint">${HL('غير متاح الآن', 'Not available right now')}</p>`; return; }
  const N = MET_NAMES(), agg = new Map();
  for (const p of m.parts) agg.set(p.k, (agg.get(p.k) || 0) + p.mb);
  const rows = [...agg].sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...rows.map((r) => r[1]));
  box.innerHTML = `<div class="met-top"><div><b class="num">${m.total} MB</b><span>${HL('الذاكرة المستخدمة', 'Memory in use')}</span></div><div><b class="num">${m.cpu}%</b><span>${HL('المعالج (الواجهة)', 'Processor (interface)')}</span></div></div>
    <div class="met-rows">${rows.map(([k, mb]) => `<div class="met-r"><span>${esc(N[k] || k)}</span><i><em style="width:${(mb / mx * 100).toFixed(1)}%"></em></i><b class="num">${mb} MB</b></div>`).join('')}</div>
    <p class="hint" style="margin:8px 0 0">${HL('إغلاق النافذة (يبقى Qumrh يسجّل بجانب الساعة) يوفّر ذاكرة «نافذة Qumrh» كلها.', 'Closing the window (Qumrh keeps recording beside the clock) frees all of the "Qumrh window" memory.')}</p>`;
  clearTimeout(helpMetrics._t); helpMetrics._t = setTimeout(() => { if (S.view === 'help') helpMetrics(); }, 4000);
}
// what changed, newest first
const HELP_NEWS = () => [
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
        <div class="hp-card big hl"><i>${HELP_IC.ticket}</i><div><b>${HL('افتح تذكرة دعم', 'Open a support ticket')}</b><span>${HL('فريق Qumrh يقرأ كل تذكرة ويرد عليك هنا', 'The Qumrh Team reads every ticket and replies here')}</span></div><button class="btn brass" id="hp-new">${HL('افتح تذكرة', 'Open a ticket')}</button></div>
      </div></section>
    <section class="hp-sec"><h2>${HL('أصلحها بنفسك', 'Self help')}</h2>
      <div class="hp-row2">
        <div class="hp-card wide"><i>${HELP_IC.repair}</i><div><b>${HL('وضع الإصلاح', 'Repair mode')}</b><span>${HL('يعيد تشغيل التسجيل من البداية ويحذف الملفات المؤقتة. لقطاتك وإعداداتك لن تتأثر.', 'Restarts recording from scratch and clears temporary files. Your clips and settings stay safe.')}</span></div><button class="btn sm ghost" id="hp-fix">${HL('ابدأ الإصلاح', 'Start repair')}</button></div>
        <div class="hp-card wide"><i>${HELP_IC.logs}</i><div><b>${HL('أرسل السجلات', 'Send logs')}</b><span>${HL('إذا طلب منك الفريق ذلك، أرسل سجلات البرنامج ليعرف سبب المشكلة.', 'When the team asks, send the app’s logs so they can find the cause.')}</span></div><button class="btn sm ghost" id="hp-logs">${HL('أرسل السجلات', 'Send logs')}</button></div>
      </div></section>
    <section class="hp-sec"><h2>${HL('استهلاك Qumrh الآن', 'What Qumrh is using now')}</h2>
      <div class="hp-card wide hp-met" id="hp-met"><div class="cm-load sm"><div class="spin"></div></div></div></section>
    <section class="hp-sec" id="hp-faq-sec"><h2>${HL('الأسئلة الشائعة', 'Frequently asked questions')}</h2>
      <div class="hp-faq">${HELP_FAQ().map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></section>
  </div>`;
  $('#hp-news').onclick = helpNews;
  $('#hp-faq').onclick = () => { const f = $('#hp-faq-sec'); f.scrollIntoView({ behavior: 'smooth', block: 'start' }); const d = $('details', f); if (d) d.open = true; };
  $('#hp-new').onclick = () => helpNewTicket();
  $('#hp-logs').onclick = helpSendLogs;
  $('#hp-fix').onclick = helpRepair;
  $('#hp-mine').onclick = helpMine;
  helpMetrics();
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
    const b = $('#tk-go', m.el); b.disabled = true; b.textContent = HL('جارٍ الإرسال…', 'Sending…');
    try {
      const info = helpInfo(); info.version = await call('sys:version').catch(() => '');
      const r = await call('cm:api', 'POST', '/api/s/tickets', { kind: $('#tk-k', m.el).value, subject, body, info });
      if ($('#tk-l', m.el).checked) await helpUploadLogs(r.id).catch(() => {});
      m.close(); flash(HL(`وصلت تذكرتك (#${r.id}). سنرد عليك قريبًا.`, `Ticket sent (#${r.id}). We’ll reply soon.`), 4500);
      if (S.view === 'help') renderHelp();
    } catch (e) { err.textContent = friendly(e.message); b.disabled = false; b.textContent = HL('إرسال', 'Send'); }
  };
}

async function helpSendLogs() {
  if (!CM.me) return cmSignInModal();
  const m = modal(`<h3>${HL('إرسال السجلات', 'Send logs')}</h3><p class="hint">${HL('تصل السجلات لفريق Qumrh فقط. لا تحتوي على كلمات مرور أو مفاتيح.', 'Logs reach the Qumrh Team only. They contain no passwords or keys.')}</p>
    <label class="cm-fl"><span>${HL('ماذا حدث؟ (اختياري)', 'What happened? (optional)')}</span><textarea id="lg-b" rows="3" maxlength="2000" dir="auto"></textarea></label>
    <div class="row" style="margin-top:16px"><span class="err grow" id="lg-e"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="lg-go">${HL('أرسل', 'Send')}</button></div>`, { small: true });
  $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
  $('#lg-go', m.el).onclick = async () => {
    const b = $('#lg-go', m.el); b.disabled = true; b.textContent = HL('جارٍ الإرسال…', 'Sending…');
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
    const b = $('#rp-go2', m.el); b.disabled = true; b.textContent = HL('جارٍ الإصلاح…', 'Repairing…');
    try { S.status = await call('sys:repair'); m.close(); flash(HL('تم. التسجيل بدأ من جديد.', 'Done. Recording started fresh.'), 3500); if (typeof renderStatus === 'function') renderStatus(); }
    catch (e) { m.close(); flash(friendly(e.message), 3500, { kind: 'err' }); }
  };
}

async function helpMine() {
  if (!CM.me) return cmSignInModal();
  const m = modal(`<div class="hp-mine"><div class="cm-load"><div class="spin"></div></div></div>`, { small: true });
  try {
    const r = await call('cm:api', 'GET', '/api/s/tickets'), ST = HELP_ST();
    $('.hp-mine', m.el).innerHTML = `<h3>${HL('تذاكري', 'My tickets')}</h3>${r.tickets.length ? `<div class="hp-tl">${r.tickets.map((x) => `<button class="hp-tk st-${x.status}" data-mt="${x.id}"><b dir="auto">${esc(x.subject)}</b><span>${ST[x.status]} · ${helpDate(x.updated)} · #${esc(x.id)}</span></button>`).join('')}</div>` : `<p class="hint">${HL('لا توجد تذاكر بعد.', 'No tickets yet.')}</p>`}
      <div class="row" style="margin-top:14px"><button class="btn sm ghost" id="mt-new">${HL('تذكرة جديدة', 'New ticket')}</button><span class="grow"></span><button class="btn" data-close>${HL('إغلاق', 'Close')}</button></div>`;
    $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
    $('#mt-new', m.el).onclick = () => { m.close(); helpNewTicket(); };
    $$('[data-mt]', m.el).forEach((x) => (x.onclick = () => { m.close(); helpTicket(x.dataset.mt); }));
  } catch (e) { $('.hp-mine', m.el).innerHTML = `<p class="hint">${esc(friendly(e.message))}</p>`; }
}

// one ticket: the conversation with the team
async function helpTicket(id) {
  if (!CM.me) return cmSignInModal();
  const m = modal(`<div class="tk-view"><div class="cm-load"><div class="spin"></div></div></div>`, { paper: false });
  m.el.classList.add('ad-modal');
  const load = async () => {
    const r = await call('cm:api', 'GET', `/api/s/tickets/${id}`), tk = r.ticket, ST = HELP_ST();
    $('.tk-view', m.el).innerHTML = `<header class="tk-h"><div><span class="ad-tag st-${tk.status}">${ST[tk.status]}</span><h3 dir="auto">${esc(tk.subject)}</h3><p class="hint">#${esc(tk.id)} · ${helpDate(tk.created)}</p></div></header>
      <div class="tk-chat solo" id="tk-chat">${r.messages.map((x) => `<div class="tk-msg ${x.staff ? 'staff' : 'me'}">${avatarHtml(x.staff ? x.user : CM.me, 30)}<div><b>${x.staff ? `${esc(x.user.name || 'Qumrh')} · ${HL('فريق Qumrh', 'Qumrh Team')}` : HL('أنت', 'You')}</b><p dir="auto">${esc(x.body)}</p><em>${helpDate(x.created)}</em></div></div>`).join('')}</div>
      ${tk.status !== 'closed' ? `<form class="tk-reply" id="mt-f"><textarea id="mt-t" rows="2" maxlength="4000" dir="auto" placeholder="${HL('اكتب ردك…', 'Write a reply…')}"></textarea><div class="row"><button type="button" class="btn sm ghost" id="mt-close">${HL('حُلّت المشكلة، أغلقها', 'Solved, close it')}</button><span class="grow"></span><button class="btn brass" type="submit">${HL('إرسال', 'Send')}</button></div></form>` : `<p class="hint" style="text-align:center">${HL('هذه التذكرة مغلقة. افتح تذكرة جديدة إن احتجت.', 'This ticket is closed. Open a new one if you need.')}</p>`}`;
    $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
    const ch = $('#tk-chat', m.el); ch.scrollTop = ch.scrollHeight;
    if ($('#mt-close', m.el)) $('#mt-close', m.el).onclick = async () => { await call('cm:api', 'POST', `/api/s/tickets/${id}`, { close: true }); load(); };
    if ($('#mt-f', m.el)) $('#mt-f', m.el).onsubmit = async (e) => {
      e.preventDefault(); const body = $('#mt-t', m.el).value.trim(); if (!body) return;
      try { await call('cm:api', 'POST', `/api/s/tickets/${id}/messages`, { body }); load(); } catch (er) { flash(friendly(er.message), 3500, { kind: 'err' }); }
    };
  };
  load().catch((e) => { $('.tk-view', m.el).innerHTML = `<p class="hint">${esc(friendly(e.message))}</p>`; });
}
