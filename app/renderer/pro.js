/* global S, call, modal, flash, esc, $, $$ */
// Qumrh 1.3.8 — Qumrh Pro: the Pro window (plans with the Store's own prices), the top-bar mark, and "My cloud"
const PL = (ar, en) => (S.settings && S.settings.language === 'en' ? en : ar);
const PRO_PERKS = () => [
  ['wm', PL('من غير علامة Qumrh', 'No Qumrh watermark'), PL('كل فيديو تبعته أو تنشره يطلع نضيف.', 'Every video you send or post comes out clean.')],
  ['cloud', PL('سحابتك الخاصة', 'Your own cloud'), PL('اللينكات ما بتتمسحش بعد 7 أيام: لقطاتك تفضل محفوظة بجودتها الأصلية لحد ما تمسحها انت.', 'Links never expire after 7 days: your clips stay, in full quality, until you delete them.')],
  ['q', PL('جودة أعلى', 'Higher quality'), PL('تصوير 1440p و4K (المجاني لحد 1080p)، وبيانات لحد 100 Mbps بدل 60.', 'Record in 1440p and 4K (free goes up to 1080p), and up to 100 Mbps instead of 60.')],
  ['len', PL('آخر ساعة كاملة', 'Up to the last hour'), PL('احفظ آخر 30 أو 45 أو 60 دقيقة بدل 20.', 'Keep the last 30, 45 or 60 minutes instead of 20.')],
  ['star', PL('مميزات في المجتمع', 'Community perks'), PL('علامة PRO جنب اسمك، وكل تأثيرات الاسم وكل إطارات الصورة مفتوحة.', 'A PRO mark next to your name, and every name effect and avatar frame unlocked.')],
];
const PRO_IC = {
  wm: '<svg viewBox="0 0 24 24"><path d="M4 4l16 16M9.5 5h9a1.5 1.5 0 0 1 1.5 1.5v9M18 19H5.5A1.5 1.5 0 0 1 4 17.5V7"/></svg>',
  cloud: '<svg viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11 3.5 3.5 0 0 0 7 18z"/><path d="m9.5 13.5 2.5-2.5 2.5 2.5M12 11v5"/></svg>',
  len: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg>',
  q: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="13" rx="2"/><path d="M7 15V9l2.5 3L12 9v6M15 9h1.6a2 2 0 0 1 0 4H15V9zM15 13v2"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"/></svg>',
};
const PRO_WHY = { bufferSeconds: 'len', bitrate: 'q', resolution: 'q' }; // a locked setting → the perk it belongs to
/** 1.3.9 the Pro panel at the top of Settings: every perk, open (✓) or locked (🔒), each opens the Pro window */
function proStrip() {
  const el = $('#pro-strip'); if (!el) return;
  const s = S.pro || {}, on = !!s.active;
  const lock = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const tick = '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  el.className = 'pro-strip' + (on ? ' on' : '');
  el.innerHTML = `<div class="ps-hd"><span class="pro-logo">PRO</span><div class="ps-t"><b>Qumrh Pro</b><span>${on ? PL(`مفعّل${s.until ? ' لحد ' + proDate(s.until) : ''} — كل المميزات دي مفتوحة ليك.`, `On${s.until ? ' until ' + proDate(s.until) : ''} — all of these are yours.`)
      : s.off ? PL('Pro متوقف على حسابك.', 'Pro is switched off for your account.') : PL('انت على النسخة المجانية. المميزات المقفولة 🔒 بتتفتح مع Pro.', 'You are on the free version. The locked 🔒 extras open with Pro.')}</span></div>
    <button class="btn sm ${on ? 'ghost' : 'brass'}" id="ps-go">${on ? PL('تفاصيل اشتراكي', 'My subscription') : PL('افتح Pro', 'Get Pro')}</button></div>
    <div class="ps-grid">${PRO_PERKS().map(([k, a, b]) => `<button type="button" class="ps-p ${on ? 'open' : ''}" data-pk="${k}" title="${esc(b)}"><i>${PRO_IC[k]}</i><span><b>${a}</b><em>${esc(b)}</em></span><u>${on ? tick : lock}</u></button>`).join('')}</div>`;
  $('#ps-go', el).onclick = () => proOpen();
  $$('[data-pk]', el).forEach((b) => (b.onclick = () => (on && b.dataset.pk === 'cloud' && typeof cloudOpen === 'function' ? cloudOpen() : proOpen(on ? undefined : b.dataset.pk))));
}
async function proLoad(force) { try { const seen = S.pro && S.pro.lastSeen; S.pro = await call('pro:state', !!force); if (seen) S.pro.lastSeen = seen; } catch { S.pro = S.pro || { active: false }; } proChip(); return S.pro; }
function proChip() {
  let b = $('#tb-pro');
  if (!b) { const me = $('#tb-me'); if (!me) return; b = document.createElement('button'); b.id = 'tb-pro'; b.type = 'button'; b.className = 'tb-pro'; me.parentNode.insertBefore(b, me); b.onclick = () => proOpen(); }
  const on = S.pro && S.pro.active;
  proStrip();
  b.classList.toggle('on', !!on); b.textContent = on ? 'PRO' : PL('جرّب Pro', 'Get Pro'); b.title = 'Qumrh Pro';
}
const proDate = (t) => new Date(t).toLocaleDateString(S.settings && S.settings.language === 'en' ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
/** The Pro window. `why` says which locked thing sent the player here (shown first). */
async function proOpen(why) {
  await proLoad(true);
  const m = modal(`<div class="pro-w"><div class="pro-hd"><span class="pro-logo">PRO</span><div><h3>Qumrh Pro</h3><p>${why ? PL('الاختيار ده من مميزات Pro.', 'That option is part of Pro.') : PL('كل اللي في Qumrh ببلاش هيفضل ببلاش. Pro بيزوّد عليه.', 'Everything free in Qumrh stays free. Pro adds to it.')}</p></div></div>
    <ul class="pro-perks">${PRO_PERKS().map(([k, a, b]) => `<li class="${why && (PRO_WHY[why] || why) === k ? 'hot' : ''}"><i>${PRO_IC[k]}</i><div><b>${a}</b><span>${b}</span></div></li>`).join('')}</ul>
    <div class="pro-buy" id="pro-buy"><div class="spin"></div></div></div>`);
  m.el.classList.add('pro-modal');
  const box = $('#pro-buy', m.el);
  const paint = async () => {
    const s = S.pro || {};
    if (s.active) {
      box.innerHTML = `<div class="pro-on"><b>✓ ${PL('انت مشترك في Pro', 'You have Pro')}</b><span>${s.src === 'gift' ? PL('هدية لحد', 'A gift until') : PL('لحد', 'Until')} ${proDate(s.until || s.localUntil || Date.now())}${s.local && !s.until ? ' · ' + PL('اعمل تسجيل دخول عشان السحابة والعلامة', 'Sign in for the cloud and the mark') : ''}</span></div>
        <div class="row"><span class="grow"></span>${s.src === 'store' || s.local ? `<button class="btn ghost" id="pro-manage">${PL('إدارة الاشتراك', 'Manage subscription')}</button>` : ''}<button class="btn" id="pro-cloud">${PL('سحابتي', 'My cloud')}</button></div>`;
      if ($('#pro-manage', box)) $('#pro-manage', box).onclick = () => call('pro:manage');
      $('#pro-cloud', box).onclick = () => { m.close(); cloudOpen(); };
      return;
    }
    if (s.off) { box.innerHTML = `<p class="hint">${PL('Pro متوقف على حسابك. لو ده غلط كلّم الدعم.', 'Pro is switched off for your account. If that is a mistake, contact support.')}</p>`; return; }
    if (!s.store) { // the version from the website: Pro is bought in the Microsoft Store version
      box.innerHTML = `<p class="hint">${s.storeId ? PL('Pro بيتشترى من Qumrh على Microsoft Store (الدفع من خلال مايكروسوفت). نزّله من هناك، ولقطاتك وإعداداتك هتفضل زي ما هي.', 'Pro is bought in Qumrh from the Microsoft Store (Microsoft handles the payment). Get it there — your clips and settings stay as they are.')
        : PL('Pro جاي قريب على Microsoft Store.', 'Pro is coming soon on the Microsoft Store.')}</p>
        <div class="row"><span class="grow"></span>${s.storeId ? `<button class="btn brass" id="pro-store">${PL('افتح Microsoft Store', 'Open Microsoft Store')}</button>` : ''}</div>`;
      if ($('#pro-store', box)) $('#pro-store', box).onclick = () => { m.close(); if (typeof moveOpen === 'function') moveOpen('pro'); else call('pro:storePage'); };
      proCodeRow(box, paint);
      return;
    }
    const pr = await call('pro:products').catch(() => ({}));
    const list = (pr && pr.products) || [], pick = (id) => list.find((x) => String(x.id).toUpperCase() === String(id || '').toUpperCase());
    const mo = pick(pr.month), yr = pick(pr.year);
    if (!mo && !yr) { box.innerHTML = `<p class="hint">${PL('الاشتراك لسه بيتجهز في المتجر، قريب جدًا.', 'Subscriptions are still being set up in the Store — very soon.')}</p>`; proCodeRow(box, paint); return; }
    const card = (x, k) => x ? `<button class="pro-plan ${k === 'year' ? 'best' : ''}" data-plan="${k}">${k === 'year' ? `<em>${PL('الأوفر', 'Best value')}</em>` : ''}<b>${k === 'year' ? PL('سنوي', 'Yearly') : PL('شهري', 'Monthly')}</b><span class="num">${esc(x.price || '')}</span>${/trial/.test(x.period || '') ? `<small>${PL('بتجربة ببلاش الأول', 'Starts with a free trial')}</small>` : ''}</button>` : '';
    box.innerHTML = `<div class="pro-plans">${card(mo, 'month')}${card(yr, 'year')}</div><p class="hint pro-fine">${PL('الدفع والإلغاء من Microsoft Store. تقدر تلغي في أي وقت من حساب مايكروسوفت.', 'Payment and cancelling are handled by the Microsoft Store. Cancel any time from your Microsoft account.')}</p>`;
    proCodeRow(box, paint);
    $$('[data-plan]', box).forEach((b) => (b.onclick = async () => {
      $$('[data-plan]', box).forEach((x) => (x.disabled = true));
      const r = await call('pro:buy', b.dataset.plan).catch((e) => ({ error: e.message }));
      if (r && (r.status === 'Succeeded' || r.status === 'AlreadyPurchased')) { S.pro = { ...S.pro, ...(r.state || {}) }; await proLoad(true); flash(PL('أهلًا بيك في Qumrh Pro ✨', 'Welcome to Qumrh Pro ✨'), 3000); paint(); return; }
      if (r && r.status !== 'NotPurchased') flash(PL('الشراء ماكملش', 'The purchase did not go through') + (r.error ? ' — ' + r.error : ''), 3500, { kind: 'err' });
      $$('[data-plan]', box).forEach((x) => (x.disabled = false));
    }));
  };
  paint();
}
const gb = (b) => (b / 1073741824 >= 1 ? (b / 1073741824).toFixed(1) + ' GB' : Math.max(0.1, b / 1048576).toFixed(1) + ' MB');
/** My cloud: the clips kept in the Pro cloud, the space they take, copy a link, delete. */
async function cloudOpen() {
  const m = modal(`<div class="cl-w"><h3>${PL('سحابتي', 'My cloud')}</h3><div id="cl-b"><div class="spin"></div></div></div>`); m.el.classList.add('cl-modal');
  const box = $('#cl-b', m.el);
  const paint = async () => {
    let r; try { r = await call('cloud:list'); } catch (e) { box.innerHTML = `<p class="hint">${/sign in/i.test(e.message) ? PL('اعمل تسجيل دخول الأول.', 'Sign in first.') : esc(e.message)}</p>`; return; }
    const pct = Math.min(100, (r.usedBytes / r.quotaBytes) * 100);
    box.innerHTML = `<div class="cl-use"><div class="cl-bar"><i style="width:${pct.toFixed(1)}%"></i></div><span class="num">${gb(r.usedBytes)} / ${gb(r.quotaBytes)}</span></div>
      ${!r.pro ? `<p class="hint">${PL('اشتراك Pro خلص: اللقطات دي هتفضل 30 يوم وبعدين تتمسح. جدّد عشان تفضل.', 'Your Pro ended: these clips stay 30 more days, then they are deleted. Renew to keep them.')}</p>` : ''}
      ${r.clips.length ? `<div class="cl-list">${r.clips.map((c) => `<div class="cl-it" data-id="${esc(c.id)}"><img src="${esc(c.thumb)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><div><b dir="auto">${esc(c.title || c.id)}</b><span>${gb(c.size)} · ${proDate(c.created)} · ${c.views || 0} ${PL('مشاهدة', 'views')}</span></div><button class="btn ghost sm" data-cp="${esc(c.url)}">${PL('انسخ اللينك', 'Copy link')}</button><button class="btn ghost sm danger" data-del="${esc(c.id)}">${PL('امسح', 'Delete')}</button></div>`).join('')}</div>`
      : `<p class="hint">${PL('لسه مفيش حاجة هنا. أي لقطة تعملّها «لينك مشاهدة» وانت Pro بتتحفظ هنا للأبد.', 'Nothing here yet. Any clip you make a watch link for while on Pro is kept here for good.')}</p>`}`;
    $$('[data-cp]', box).forEach((b) => (b.onclick = () => { call('share:copyText', b.dataset.cp); flash(PL('اتنسخ', 'Copied'), 1500); }));
    $$('[data-del]', box).forEach((b) => (b.onclick = async () => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = PL('متأكد؟', 'Sure?'); setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = PL('امسح', 'Delete'); } }, 3000); return; }
      b.disabled = true; try { await call('cloud:delete', b.dataset.del); paint(); } catch (e) { flash(esc(e.message), 3000, { kind: 'err' }); b.disabled = false; }
    }));
  };
  paint();
}
// 1.3.9 "Have a code?": a Pro code from Qumrh (a giveaway, a creator) turns Pro on for its days, for any signed-in account
function proCodeRow(box, paint) {
  const w = document.createElement('div'); w.className = 'pro-code';
  w.innerHTML = `<button class="lnk" type="button">${PL('معاك كود Pro؟', 'Have a Pro code?')}</button><div class="pro-code-f" hidden><input maxlength="32" dir="ltr" spellcheck="false" autocomplete="off" placeholder="QXXXX-XXXX"><button class="btn sm brass" type="button">${PL('فعّل', 'Redeem')}</button></div><span class="pro-code-m"></span>`;
  box.appendChild(w);
  const f = $('.pro-code-f', w), inp = $('input', w), go = $('.btn', w), msg = $('.pro-code-m', w);
  $('.lnk', w).onclick = () => { f.hidden = false; $('.lnk', w).hidden = true; inp.focus(); };
  const ERR = { 'bad code': PL('الكود ده مش صحيح', 'That code is not valid'), 'code expired': PL('الكود ده انتهى', 'That code has expired'), 'code used up': PL('الكود ده اتستخدم بالكامل', 'That code has been used up'),
    'already used': PL('انت استخدمت الكود ده قبل كده', 'You already used this code'), 'pro blocked': PL('Pro متوقف على حسابك', 'Pro is switched off for your account'), 'store subscription active': PL('عندك اشتراك شغال من المتجر', 'You already have a Store subscription'), 'sign in': PL('اعمل تسجيل دخول الأول', 'Sign in first') };
  const run = async () => {
    const v = inp.value.trim(); if (v.length < 6) { inp.focus(); return; }
    go.disabled = true; msg.textContent = '';
    try { const r = await call('pro:redeem', v); S.pro = { ...(S.pro || {}), ...(r.state || {}) }; proChip(); flash(PL(`تمام! Qumrh Pro اتفعّل لحد ${proDate(r.until)} ✨`, `Done! Qumrh Pro is on until ${proDate(r.until)} ✨`), 3500); paint(); }
    catch (e) { const k = Object.keys(ERR).find((x) => String(e.message).includes(x)) || (/401|not signed|need/i.test(e.message) ? 'sign in' : ''); msg.textContent = k ? ERR[k] : esc(e.message); go.disabled = false; }
  };
  go.onclick = run; inp.onkeydown = (e) => { if (e.key === 'Enter') run(); };
}
window.smrh.on('pro', (st) => {
  const was = !!(S.pro && S.pro.active); S.pro = { ...(S.pro || {}), ...st }; proChip();
  // the owner gave or took Pro (or a code / the Store did): say so right away
  if (S.pro.lastSeen !== undefined && was !== !!S.pro.active) flash(S.pro.active ? PL('Qumrh Pro اتفعّل على حسابك ✨', 'Qumrh Pro is on for your account ✨') : PL('Qumrh Pro اتوقف على حسابك', 'Qumrh Pro is off for your account'), 3500);
  S.pro.lastSeen = Date.now();
  if (was !== !!S.pro.active && S.view === 'settings' && typeof renderSettings === 'function') renderSettings().then(() => { if (typeof oneSection === 'function') oneSection(); }).catch(() => {}); // the 🔒 marks follow
});
setTimeout(() => proLoad(false), 2500);
