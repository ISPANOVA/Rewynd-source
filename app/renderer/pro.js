/* global S, call, modal, flash, esc, $, $$, PRO_TIERS, PRO_COL, proMark, proTierOf, proMonths, fmtSize, fmtTime, go, cmLoadMe, CM, renderCommunity */
// Qumrh Pro: the Pro window (plans with the Store's own prices), the top-bar mark, the panel in Settings, the gem badge
// (its colour grows with how long someone has had Pro) and "My cloud".
// 1.3.11: everything redrawn — quieter, one gem mark everywhere, opens at once, and the app follows a change right away.
const PL = (ar, en) => (S.settings && S.settings.language === 'en' ? en : ar);
// [key, title, short title (chips), what it gives]
const PRO_PERKS = () => [
  ['post', PL('انشر حتى 4K', 'Post up to 4K'), PL('نشر 4K', '4K posts'), PL('انشر بدقة 1080p أو 2K أو 4K وبسرعة 60 إطارًا، بدلًا من 720p و30 إطارًا.', 'Post in 1080p, 2K or 4K at 60 fps, instead of 720p at 30.')],
  ['q', PL('صوّر بجودة أعلى', 'Record in higher quality'), PL('1440p · 120fps', '1440p · 120fps'), PL('1440p و4K، و120 إطارًا أو أكثر، وحتى 100 Mbps.', '1440p and 4K, 120 fps and more, and up to 100 Mbps.')],
  ['len', PL('آخر ساعة كاملة', 'Up to the last hour'), PL('آخر ساعة', 'Last hour'), PL('احفظ آخر 30 أو 45 أو 60 دقيقة بدلًا من 20.', 'Keep the last 30, 45 or 60 minutes instead of 20.')],
  ['cloud', PL('سحابتك: 100 جيجابايت', 'Your cloud: 100 GB'), PL('السحابة', 'Cloud'), PL('روابطك لا تُحذف، ومنشوراتك عالية الجودة محفوظة فيها.', 'Your links never expire, and your high-quality posts are kept there.')],
  ['wm', PL('بدون علامة Qumrh', 'No Qumrh watermark'), PL('بدون علامة', 'No watermark'), PL('كل فيديو ترسله أو تنشره يخرج بدون علامة.', 'Every video you send or post comes out clean.')],
  ['gif', PL('صورة وغلاف متحركان', 'Animated avatar and banner'), PL('GIF', 'GIF'), PL('استخدم صورة GIF كصورة شخصية وغلاف لملفك.', 'Use a GIF as your profile picture and banner.')],
  ['star', PL('علامة Pro بجانب اسمك', 'The Pro mark by your name'), PL('العلامة', 'The mark'), PL('شعار Qumrh، يتطور شكله ولونه كلما استمر اشتراكك، وكل تأثيرات الاسم والإطارات مفتوحة.', 'The Qumrh logo — its shape and colour grow the longer you stay, and every name effect and frame opens.')],
];
const PRO_IC = {
  post: '<svg viewBox="0 0 24 24"><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M5 14v4.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V14"/></svg>',
  wm: '<svg viewBox="0 0 24 24"><path d="M4 4l16 16M9.5 5h9a1.5 1.5 0 0 1 1.5 1.5v9M18 19H5.5A1.5 1.5 0 0 1 4 17.5V7"/></svg>',
  cloud: '<svg viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11 3.5 3.5 0 0 0 7 18z"/></svg>',
  len: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg>',
  q: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="13" rx="2"/><path d="M7 15V9l2.5 3L12 9v6M15 9h1.6a2 2 0 0 1 0 4H15V9zM15 13v2"/></svg>',
  gif: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 10H8.5a1.5 1.5 0 0 0-1.5 1.5v1A1.5 1.5 0 0 0 8.5 14H10v-2M12.5 10v4M15 14v-4h2.5M15 12h2"/></svg>',
  star: '<svg viewBox="0 0 256 256"><use href="#reel"/></svg>',
};
const PRO_WHY = { bufferSeconds: 'len', bitrate: 'q', resolution: 'q', fps: 'q', postq: 'post', post: 'post', gif: 'gif' }; // a locked thing → its perk
const LOCK = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const TICK = '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const TIER_N = { rec: ['تسجيل', 'Rec'], clip: ['لقطة', 'Clip'], replay: ['إعادة', 'Replay'], spotlight: ['سبوتلايت', 'Spotlight'], montage: ['مونتاج', 'Montage'], director: ['المخرج', 'Director'], legend: ['أسطورة', 'Legend'], timeless: ['خالد', 'Timeless'] };
const tierName = (k) => PL(...(TIER_N[k] || TIER_N.rec));
const proLife = (until) => Number(until) >= Date.UTC(9000, 0, 1);
const proDate = (t) => new Date(t).toLocaleDateString(S.settings && S.settings.language === 'en' ? 'en-GB' : 'ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
const proUntil = (s) => (proLife(s.until) ? PL('مدى الحياة', 'for life') : PL('حتى ', 'until ') + proDate(s.until || s.localUntil || Date.now()));
const monthsTxt = (m) => { const n = Math.floor(m); return n < 1 ? PL('أقل من شهر', 'under a month') : PL(n === 1 ? 'شهر' : n === 2 ? 'شهرين' : n <= 10 ? `${n} أشهر` : `${n} شهر`, `${n} month${n > 1 ? 's' : ''}`); };
const moLbl = (mo) => (mo === 0 ? PL('البداية', 'Start') : mo % 12 ? PL(`${mo} ${mo === 2 ? 'شهرين' : mo <= 10 ? 'أشهر' : 'شهر'}`, `${mo} mo`) : PL(mo === 12 ? 'سنة' : mo === 24 ? 'سنتين' : `${mo / 12} سنوات`, `${mo / 12} yr`));
/** A Pro mark clicked (on a profile, or your own): the step it is on, since when, how long to the next and every step after it. */
function proMarkOpen(tier, since, mine) {
  const i = Math.max(0, PRO_TIERS.findIndex((x) => x[0] === tier)), mo = proMonths(since), next = PRO_TIERS[i + 1];
  const pct = next && since ? Math.max(3, Math.min(100, Math.round(((mo - PRO_TIERS[i][1]) / (next[1] - PRO_TIERS[i][1])) * 100))) : 100;
  const reached = (m) => (since ? proDate(since + m * 30.44 * 864e5) : '');
  const m = modal(`<div class="pmo">
    <div class="pmo-h">${gemHtml(tier, 'xl')}<div><b>Qumrh Pro · <em style="color:${PRO_COL[tier][1]}">${tierName(tier)}</em></b><span>${since ? PL(`مشترك منذ ${proDate(since)} · ${monthsTxt(mo)}`, `Pro since ${proDate(since)} · ${monthsTxt(mo)}`) : ''}</span></div></div>
    ${next ? `<div class="trm-next"><div class="trm-bar" style="--bc:${PRO_COL[next[0]][1]}"><i style="width:${since ? pct : 3}%"></i></div><span>${since && mo < next[1] ? PL(`بقي ${monthsTxt(next[1] - mo + 0.999)} على <b style="color:${PRO_COL[next[0]][1]}">${tierName(next[0])}</b>`, `${monthsTxt(next[1] - mo + 0.999)} to <b style="color:${PRO_COL[next[0]][1]}">${tierName(next[0])}</b>`) : PL(`التالية: <b>${tierName(next[0])}</b>`, `Next: <b>${tierName(next[0])}</b>`)}</span></div>`
      : `<div class="trm-next"><span>${PL('هذا أعلى شكل للعلامة', 'This is the highest mark')}</span></div>`}
    <div class="pmo-l">${PRO_TIERS.map(([k, mm], j) => `<div class="pmo-r ${j < i ? 'got' : j === i ? 'on' : ''}" style="--tc:${PRO_COL[k][1]}">${gemHtml(k, 'lg')}<div><b>${tierName(k)}</b><span>${mm === 0 ? PL('من اليوم الأول', 'From day one') : PL(`بعد ${moLbl(mm)}`, `After ${moLbl(mm)}`)}</span></div>
      <em>${j <= i ? `<i class="trm-ok">✓</i>${j > 0 && since && since + mm * 30.44 * 864e5 <= Date.now() ? reached(mm) : ''}` : since ? PL(`بقي ${monthsTxt(mm - mo + 0.999)}`, `${monthsTxt(mm - mo + 0.999)} left`) : ''}</em></div>`).join('')}</div>
    ${!mine && !(S.pro && S.pro.active) ? `<button class="btn brass pmo-get" id="pmo-get">${PL('تعرّف على Qumrh Pro', 'Get Qumrh Pro')}</button>` : ''}</div>`);
  m.el.classList.add('pmo-modal');
  if ($('#pmo-get', m.el)) $('#pmo-get', m.el).onclick = () => { m.close(); proOpen(); };
}
const gemHtml = (tier, cls = '') => `<span class="pgem t-${tier} ${cls}">${proMark(tier)}</span>`;
const myTier = () => proTierOf({ proSince: (S.pro && S.pro.since) || 0, proTier: (S.pro && S.pro.tier) || '' });

async function proLoad(force) { try { const seen = S.pro && S.pro.lastSeen; S.pro = await call('pro:state', !!force); if (seen) S.pro.lastSeen = seen; } catch { S.pro = S.pro || { active: false }; } proChip(); return S.pro; }
/** The mark in the top bar: "✦ Pro" to get it, the gem + Pro once you have it. Opens at once. */
function proChip() {
  let b = $('#tb-pro');
  if (!b) { const me = $('#tb-me'); if (!me) return; b = document.createElement('button'); b.id = 'tb-pro'; b.type = 'button'; me.parentNode.insertBefore(b, me); b.onclick = () => proOpen(); }
  const on = !!(S.pro && S.pro.active);
  b.className = 'tb-pro' + (on ? ' on' : '');
  b.innerHTML = on ? `${gemHtml(myTier())}<span>Pro</span>` : `<svg class="tbp-sp" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10l4 5-9 11L3 9z"/></svg><span>${PL('احصل على Pro', 'Get Pro')}</span>`; // 1.4.1: says what it does when Pro is off
  b.title = on ? `Qumrh Pro · ${tierName(myTier())}` : PL('تعرّف على Qumrh Pro', 'Get Qumrh Pro');
}
/** The Pro window: opens at once with what is known, then fills in the Store prices. `why` = which locked thing sent you. */
function proOpen(why) {
  const s0 = S.pro || {};
  const hot = why && (PRO_WHY[why] || why);
  const m = modal(`<div class="pm">
    <div class="pm-hd">${gemHtml(s0.active ? myTier() : 'clip', 'xl')}<div><h3>Qumrh Pro</h3><p>${why ? PL('هذا الخيار جزء من Pro.', 'That option is part of Pro.') : PL('كل ما هو مجاني في Qumrh سيبقى مجانيًا، وPro يضيف إليه.', 'Everything free in Qumrh stays free. Pro adds to it.')}</p></div></div>
    <div class="pm-code" id="pm-code"></div>
    <div id="pm-st"></div>
    <div class="pm-lad" id="pm-lad"></div>
    <div class="pm-pk">${PRO_PERKS().map(([k, a, , d]) => `<div class="pm-p ${hot === k ? 'hot' : ''}"><i>${PRO_IC[k]}</i><div><b>${esc(a)}</b><span>${esc(d)}</span></div></div>`).join('')}</div>
    <div class="pm-buy" id="pro-buy"></div></div>`);
  m.el.classList.add('pro-modal');
  const box = $('#pro-buy', m.el), st = $('#pm-st', m.el);
  // the ladder: the mark at every step (months on Pro), yours lit, the next ones waiting
  const ladder = () => {
    const s = S.pro || {}, cur = s.active ? myTier() : '', ci = PRO_TIERS.findIndex((x) => x[0] === cur);
    $('#pm-lad', m.el).innerHTML = `<b>${PL('علامتك تتطور معك', 'Your mark grows with you')}</b><div>${PRO_TIERS.map(([k, mo], i) => `<span class="${i === ci ? 'on' : i < ci ? 'got' : ''}" title="${esc(tierName(k))}">${gemHtml(k)}<em>${mo === 0 ? PL('البداية', 'Start') : mo % 12 ? PL(`${mo} ${mo === 2 ? 'شهرين' : mo <= 10 ? 'أشهر' : 'شهر'}`, `${mo} mo`) : PL(mo === 12 ? 'سنة' : mo === 24 ? 'سنتين' : `${mo / 12} سنوات`, `${mo / 12} yr`)}</em></span>`).join('')}</div>`;
  };
  $('#pm-lad', m.el).onclick = () => { const s = S.pro || {}; if (s.active) proMarkOpen(myTier(), s.since || 0, true); };
  const status = () => {
    ladder();
    const s = S.pro || {};
    if (!s.active) { st.innerHTML = ''; return; }
    const tier = myTier(), mo = proMonths(s.since), next = PRO_TIERS.find((x) => x[1] > mo);
    st.innerHTML = `<div class="pm-st t-${tier}">${gemHtml(tier, 'lg')}<div class="grow"><b>${PL('أنت مشترك', 'You have Pro')} · <em>${tierName(tier)}</em></b>
      <span>${s.since ? PL(`من ${proDate(s.since)} (${monthsTxt(mo)})`, `Since ${proDate(s.since)} (${monthsTxt(mo)})`) + ' · ' : ''}${s.src === 'gift' ? PL('هدية ', 'A gift ') : ''}${proUntil(s)}</span>
      ${next && !s.tier ? `<div class="pm-nx"><i style="width:${Math.min(100, Math.max(4, ((mo - (PRO_TIERS[PRO_TIERS.indexOf(next) - 1] || [0, 0])[1]) / (next[1] - (PRO_TIERS[PRO_TIERS.indexOf(next) - 1] || [0, 0])[1])) * 100)).toFixed(0)}%"></i></div><small>${PL(`ستصبح علامتك ${tierName(next[0])} بعد ${monthsTxt(next[1] - mo + 0.999)}`, `Your mark turns ${tierName(next[0])} in ${monthsTxt(next[1] - mo + 0.999)}`)}</small>` : ''}</div></div>`;
  };
  const paint = async () => {
    status();
    const s = S.pro || {};
    const slot = $('#pm-code', m.el); // 1.4.1: "Have a Pro code?" sits at the top, always in sight (only when Pro is off and not blocked)
    if (slot) { if (s.active || s.off) slot.innerHTML = ''; else if (!slot.firstChild) proCodeRow(slot, paint); }
    if (s.active) {
      box.innerHTML = `<div class="row"><span class="grow"></span>${s.src === 'store' || s.local ? `<button class="btn ghost" id="pro-manage">${PL('إدارة الاشتراك', 'Manage subscription')}</button>` : ''}<button class="btn" id="pro-cloud">${PRO_IC.cloud} ${PL('سحابتي', 'My cloud')}</button></div>`;
      if ($('#pro-manage', box)) $('#pro-manage', box).onclick = () => call('pro:manage');
      $('#pro-cloud', box).onclick = () => { m.close(); cloudOpen(); };
      return;
    }
    if (s.off) { box.innerHTML = `<p class="hint">${PL('Pro متوقف على حسابك. إذا كان هذا خطأ فتواصل مع الدعم.', 'Pro is switched off for your account. If that is a mistake, contact support.')}</p>`; return; }
    if (!s.store) { // the version from the website: Pro is bought in the Microsoft Store version
      box.innerHTML = `<p class="hint">${s.storeId ? PL('Pro يُشترى من Qumrh على Microsoft Store (الدفع عبر مايكروسوفت). حمّله من هناك، وستبقى لقطاتك وإعداداتك كما هي.', 'Pro is bought in Qumrh from the Microsoft Store (Microsoft handles the payment). Get it there — your clips and settings stay as they are.')
        : PL('سيتوفر الاشتراك من Microsoft Store قريبًا جدًا.', 'Subscriptions open on the Microsoft Store very soon.')}</p>
        ${s.storeId ? `<div class="row"><span class="grow"></span><button class="btn brass" id="pro-store">${PL('افتح Microsoft Store', 'Open Microsoft Store')}</button></div>` : ''}`;
      if ($('#pro-store', box)) $('#pro-store', box).onclick = () => { m.close(); if (typeof moveOpen === 'function') moveOpen('pro'); else call('pro:storePage'); };
      return;
    }
    box.innerHTML = '<div class="spin sm"></div>';
    const pr = await call('pro:products').catch(() => ({}));
    const list = (pr && pr.products) || [], pick = (id) => list.find((x) => String(x.id).toUpperCase() === String(id || '').toUpperCase());
    const mo = pick(pr.month), yr = pick(pr.year);
    if (!mo && !yr) { box.innerHTML = `<p class="hint">${PL('الاشتراك قيد التجهيز في المتجر، قريبًا جدًا.', 'Subscriptions are still being set up in the Store — very soon.')}</p>`; return; }
    const card = (x, k) => (x ? `<button class="pro-plan ${k === 'year' ? 'best' : ''}" data-plan="${k}">${k === 'year' ? `<em>${PL('الأوفر', 'Best value')}</em>` : ''}<b>${k === 'year' ? PL('سنوي', 'Yearly') : PL('شهري', 'Monthly')}</b><span class="num">${esc(x.price || '')}</span>${/trial/.test(x.period || '') ? `<small>${PL('يبدأ بفترة تجريبية مجانية', 'Starts with a free trial')}</small>` : ''}</button>` : '');
    box.innerHTML = `<div class="pro-plans">${card(mo, 'month')}${card(yr, 'year')}</div><p class="hint pro-fine">${PL('الدفع والإلغاء عبر Microsoft Store، ويمكنك الإلغاء في أي وقت من حساب مايكروسوفت.', 'Payment and cancelling are handled by the Microsoft Store. Cancel any time from your Microsoft account.')}</p>`;
    $$('[data-plan]', box).forEach((b) => (b.onclick = async () => {
      $$('[data-plan]', box).forEach((x) => (x.disabled = true));
      const r = await call('pro:buy', b.dataset.plan).catch((e) => ({ error: e.message }));
      if (r && (r.status === 'Succeeded' || r.status === 'AlreadyPurchased')) { S.pro = { ...S.pro, ...(r.state || {}) }; await proLoad(true); proChanged(true); flash(PL('أهلًا بك في Qumrh Pro ✨', 'Welcome to Qumrh Pro ✨'), 3000); paint(); return; }
      if (r && r.status !== 'NotPurchased') flash(PL('لم تكتمل عملية الشراء', 'The purchase did not go through') + (r.error ? ' — ' + r.error : ''), 3500, { kind: 'err' });
      $$('[data-plan]', box).forEach((x) => (x.disabled = false));
    }));
  };
  paint();
  const onState = () => { if (!m.el.isConnected) return document.removeEventListener('pro-state', onState); paint(); };
  document.addEventListener('pro-state', onState);
  // the latest state behind (the window is already open)
  proLoad(true).then(() => { if (m.el.isConnected) paint(); }).catch(() => {});
}
const gb = (b) => (!b ? '0 MB' : b / 1073741824 >= 1 ? (b / 1073741824).toFixed(b / 1073741824 >= 10 ? 0 : 1) + ' GB' : Math.max(0.1, b / 1048576).toFixed(1) + ' MB');

/** My cloud: what is in it, how the space is counted, add a clip, copy a link, delete. */
async function cloudOpen() {
  const m = modal(`<div class="cl-w"><div class="cl-hd"><i>${PRO_IC.cloud}</i><div><h3>${PL('سحابتي', 'My cloud')}</h3><p>${PL('لقطاتك محفوظة على الإنترنت بجودتها الأصلية حتى تحذفها أنت.', 'Your clips kept online in their original quality, until you delete them.')}</p></div></div><div id="cl-b"><div class="spin"></div></div></div>`);
  m.el.classList.add('cl-modal');
  const box = $('#cl-b', m.el);
  const how = `<details class="cl-how"><summary>${PL('كيف تُحسب المساحة؟', 'How is the space counted?')}</summary><ul>
    <li>${PL('أي لقطة تنشئ لها «رابطًا» وأنت مشترك في Pro تُرفع هنا بجودتها الأصلية، وتُحسب بحجم ملفها تمامًا.', 'Any clip you make a link for while on Pro goes up here in its original quality and counts by its file size.')}</li>
    <li>${PL('أي لقطة تنشرها بدقة أعلى من 720p تُحفظ هنا أيضًا، وتُحسب بحجم النسخة المنشورة.', 'Any clip you post above 720p is kept here too, counted by the size of the posted copy.')}</li>
    <li>${PL('المنشورات بدقة 720p والصور لا تُحسب.', 'Posts in 720p and pictures do not count.')}</li>
    <li>${PL('عندما تحذف شيئًا تعود مساحته فورًا. وإذا انتهى Pro تبقى اللقطات 30 يومًا قبل حذفها.', 'Delete something and its space comes back at once. If Pro ends, clips stay 30 more days before they go.')}</li></ul></details>`;
  const paint = async () => {
    if (!(S.pro && S.pro.active)) {
      box.innerHTML = `${how}<div class="cl-lock">${gemHtml('clip', 'lg')}<div><b>${PL('السحابة جزء من Pro', 'The cloud is part of Pro')}</b><span>${PL('100 جيجابايت لك وحدك: روابط لا تُحذف، ومنشورات حتى 4K.', '100 GB of your own: links that never expire, and posts up to 4K.')}</span></div><button class="btn brass" id="cl-pro">${PL('تعرّف على Pro', 'See Pro')}</button></div>`;
      $('#cl-pro', box).onclick = () => { m.close(); proOpen('cloud'); };
      $('.cl-how', box).open = true; return;
    }
    let r; try { r = await call('cloud:list'); } catch (e) { box.innerHTML = `<p class="hint">${/sign in|401/i.test(e.message) ? PL('سجّل الدخول أولًا.', 'Sign in first.') : esc(e.message)}</p>`; return; }
    const pt = r.parts || { links: r.usedBytes, posts: 0, linksN: r.clips.length, postsN: 0 }, q = r.quotaBytes || 1;
    const pa = Math.min(100, (pt.links / q) * 100), pb = Math.min(100 - pa, (pt.posts / q) * 100);
    box.innerHTML = `<div class="cl-use"><div class="cl-n"><b class="num">${gb(r.usedBytes)}</b><span>${PL('من', 'of')} ${gb(q)}</span><span class="grow"></span><em class="num">${gb(Math.max(0, q - r.usedBytes))} ${PL('متاح', 'free')}</em></div>
        <div class="cl-bar"><i class="a" style="width:${pa.toFixed(2)}%"></i><i class="b" style="width:${pb.toFixed(2)}%"></i></div>
        <div class="cl-lg"><span><i class="a"></i>${PL('روابط', 'Links')} · ${pt.linksN || 0} · ${gb(pt.links)}</span><span><i class="b"></i>${PL('منشورات عالية الجودة', 'High-quality posts')} · ${pt.postsN || 0} · ${gb(pt.posts)}</span></div></div>
      ${how}
      <div class="cl-bar2"><b>${PL('الروابط', 'Links')}</b><span class="grow"></span><button class="btn sm brass" id="cl-add">${PL('ارفع لقطة', 'Upload a clip')}</button></div>
      <div id="cl-pick" hidden></div>
      ${r.clips.length ? `<div class="cl-list">${r.clips.map((c) => `<div class="cl-it" data-id="${esc(c.id)}"><img src="${esc(c.thumb)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><div><b dir="auto">${esc(c.title || 'Clip')}</b><span class="num">${gb(c.size || 0)} · ${new Date(c.created).toLocaleDateString(PL('ar-EG-u-nu-latn', 'en-GB'))}${c.views ? ` · ${c.views} ${PL('مشاهدة', 'views')}` : ''}</span></div><button class="btn sm ghost" data-cp="${esc(c.url)}">${PL('انسخ الرابط', 'Copy link')}</button><button class="btn sm ghost danger" data-del="${esc(c.id)}">${PL('احذف', 'Delete')}</button></div>`).join('')}</div>`
        : `<p class="hint cl-empty">${PL('لا توجد روابط بعد. اضغط «ارفع لقطة» أو أنشئ «رابطًا» لأي لقطة من المكتبة.', 'No links yet. Press “Upload a clip”, or make a “Link” for any clip in your library.')}</p>`}`;
    $$('[data-cp]', box).forEach((b) => (b.onclick = () => { call('share:copyText', b.dataset.cp); flash(PL('تم النسخ', 'Copied'), 1500); }));
    $$('[data-del]', box).forEach((b) => (b.onclick = async () => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = PL('هل أنت متأكد؟', 'Sure?'); setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = PL('احذف', 'Delete'); } }, 3000); return; }
      b.disabled = true; try { await call('cloud:delete', b.dataset.del); paint(); } catch (e) { flash(esc(e.message), 3000, { kind: 'err' }); b.disabled = false; }
    }));
    // upload: pick one of the latest clips of the library
    $('#cl-add', box).onclick = () => {
      const pk = $('#cl-pick', box); pk.hidden = !pk.hidden; if (pk.hidden) return;
      const vids = (S.clips || []).filter((c) => c.type === 'video').slice(0, 24);
      pk.innerHTML = vids.length ? `<div class="cl-pk">${vids.map((c) => `<button type="button" class="cl-pc" data-f="${esc(c.file)}"><img src="${esc(c.thumb || '')}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span dir="auto">${esc(c.name.replace(/\.mp4$/i, ''))}</span><em class="num">${typeof fmtSize === 'function' ? fmtSize(c.size || 0) : ''}${typeof fmtTime === 'function' && c.duration ? ' · ' + fmtTime(c.duration) : ''}</em></button>`).join('')}</div>` : `<p class="hint">${PL('المكتبة فارغة.', 'Your library is empty.')}</p>`;
      $$('[data-f]', pk).forEach((b) => (b.onclick = async () => {
        const c = (S.clips || []).find((x) => x.file === b.dataset.f); if (!c) return;
        $$('[data-f]', pk).forEach((x) => (x.disabled = true)); b.classList.add('up'); b.insertAdjacentHTML('beforeend', '<i class="cl-pr"><u></u></i>');
        const off = window.smrh.on('progress', ({ kind, stage, p }) => { if (kind === 'link' && stage === 'upload') { const u = $('.cl-pr u', b); if (u) u.style.width = Math.round((p || 0) * 100) + '%'; } });
        try { const res = await call('share:upload', c.file, c.name.replace(/\.mp4$/i, '')); if (res && res.url) { call('share:copyText', res.url); flash(PL('رُفعت ونُسخ الرابط ✓', 'Uploaded — link copied ✓'), 2500); } paint(); }
        catch (e) { flash(/cloud full/.test(e.message) ? PL('السحابة ممتلئة: احذف شيئًا أولًا', 'Your cloud is full: delete something first') : esc(e.message), 3500, { kind: 'err' }); paint(); }
        finally { off(); }
      }));
    };
  };
  paint();
}
// "Have a code?": a Pro code from Qumrh (a giveaway, a creator) turns Pro on for its length (or for life), for any signed-in account
function proCodeRow(box, paint) {
  const w = document.createElement('div'); w.className = 'pro-code';
  // 1.4.4: one slim row, all of it clickable
  w.innerHTML = `<button class="lnk" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/></svg><span>${PL('لديك كود Pro؟', 'Have a Pro code?')}</span><i>›</i></button><div class="pro-code-f" hidden><input maxlength="32" dir="auto" spellcheck="false" autocomplete="off" placeholder="${PL('اكتب الكود', 'Enter the code')}"><button class="btn sm brass" type="button">${PL('فعّل', 'Redeem')}</button></div><span class="pro-code-m"></span>`;
  box.appendChild(w);
  const f = $('.pro-code-f', w), inp = $('input', w), btn = $('.btn', w), msg = $('.pro-code-m', w);
  $('.lnk', w).onclick = () => { f.hidden = false; $('.lnk', w).hidden = true; inp.focus(); };
  const ERR = { 'bad code': PL('هذا الكود غير صحيح', 'That code is not valid'), 'code expired': PL('انتهت صلاحية هذا الكود', 'That code has expired'), 'code used up': PL('استُخدم هذا الكود بالكامل', 'That code has been used up'),
    'already used': PL('استخدمت هذا الكود من قبل', 'You already used this code'), 'pro blocked': PL('Pro متوقف على حسابك', 'Pro is switched off for your account'), 'store subscription active': PL('لديك اشتراك فعّال من المتجر', 'You already have a Store subscription'), 'sign in': PL('سجّل الدخول أولًا', 'Sign in first') };
  const run = async () => {
    const v = inp.value.trim(); if (!v) { inp.focus(); return; }
    btn.disabled = true; msg.textContent = '';
    try { const r = await call('pro:redeem', v); S.pro = { ...(S.pro || {}), ...(r.state || {}) }; proChip(); proChanged(true); flash(r.life || proLife(r.until) ? PL('تم! فُعّل Qumrh Pro مدى الحياة ✨', 'Done! Qumrh Pro is on for life ✨') : PL(`تم! فُعّل Qumrh Pro حتى ${proDate(r.until)} ✨`, `Done! Qumrh Pro is on until ${proDate(r.until)} ✨`), 3500); paint(); }
    catch (e) { const k = Object.keys(ERR).find((x) => String(e.message).includes(x)) || (/401|not signed|need/i.test(e.message) ? 'sign in' : ''); msg.textContent = k ? ERR[k] : esc(e.message); btn.disabled = false; }
  };
  btn.onclick = run; inp.onkeydown = (e) => { if (e.key === 'Enter') run(); };
}
const ownProfileOpen = () => S.view === 'home' && CM.view === 'profile' && !!CM.me && !!CM.profile && !!CM.profile.user && CM.profile.user.id === CM.me.id && typeof cmProfile === 'function' && !document.querySelector('#modal-root .modal-bg');
/** Pro just turned on or off: the account (frames, effects, GIFs, the gem) and every open page follow right away. */
async function proChanged(on) {
  if (typeof cmLoadMe === 'function' && typeof CM !== 'undefined' && CM.me) { try { await cmLoadMe(); } catch {} }
  if (ownProfileOpen()) { cmProfile(CM.me.handle); return; }
  if (S.view === 'settings' && typeof renderSettings === 'function') renderSettings().then(() => { if (typeof oneSection === 'function') oneSection(); }).catch(() => {}); // the 🔒 marks follow
  else if (S.view === 'home' && typeof renderCommunity === 'function') renderCommunity();
  else if (S.view === 'library' && typeof renderLibrary === 'function') renderLibrary();
  void on;
}
// 1.5.0: something else about the account changed on the server (its role, permissions, name, picture, level): shown without a restart
let acctT = null;
window.smrh.on('account', () => { clearTimeout(acctT); acctT = setTimeout(async () => {
  if (!CM.me) return; const look = (m) => JSON.stringify([m.name, m.handle, m.avatar, m.banner, m.frame, m.nfx, m.verified, m.role, m.lv]), had = look(CM.me), was = JSON.stringify([CM.me.role, CM.me.perms, CM.me.staff]); await cmLoadMe().catch(() => {}); if (!CM.me) return;
  if (JSON.stringify([CM.me.role, CM.me.perms, CM.me.staff]) !== was && S.view === 'admin' && !CM.me.staff) go('home'); // no longer in the team: the panel closes
  const shown = CM.profile && CM.profile.user; // (another reload may have brought the news already: what is on the page decides)
  for (let i = 0; i < 300 && document.querySelector('#modal-root .modal-bg'); i++) await new Promise((r) => setTimeout(r, 400)); // a window is open over it: when it closes
  if (CM.me && ownProfileOpen() && (look(CM.me) !== had || shown.name !== CM.me.name || shown.handle !== CM.me.handle || (shown.nfx || '') !== (CM.me.nfx || '') || (shown.frame || '') !== (CM.me.frame || ''))) cmProfile(CM.me.handle);
}, 300); });
window.smrh.on('pro', (st) => {
  const was = !!(S.pro && S.pro.active); S.pro = { ...(S.pro || {}), ...st }; proChip();
  // the owner gave or took Pro (or a code / the Store did): say so right away, and everything follows
  if (S.pro.lastSeen !== undefined && was !== !!S.pro.active) flash(S.pro.active ? PL('Qumrh Pro فُعّل على حسابك ✨', 'Qumrh Pro is on for your account ✨') : PL('Qumrh Pro أُوقف على حسابك', 'Qumrh Pro is off for your account'), 3500);
  S.pro.lastSeen = Date.now();
  if (was !== !!S.pro.active) proChanged(!!S.pro.active);
  document.dispatchEvent(new CustomEvent('pro-state')); // an open Pro window shows the new state at once (buy / code when it was taken away)
});

// the gem's own little card on hover: which colour, since when, and what comes next
{
  let card = null, tm = null;
  const hide = () => { clearTimeout(tm); if (card) { card.remove(); card = null; } };
  document.addEventListener('mouseover', (e) => {
    const g = e.target.closest && e.target.closest('.pgem[data-pro-tier]'); if (!g) return;
    clearTimeout(tm); tm = setTimeout(() => {
      hide();
      const tier = g.dataset.proTier, since = Number(g.dataset.proSince) || 0, mo = proMonths(since), i = PRO_TIERS.findIndex((x) => x[0] === tier), next = PRO_TIERS[i + 1];
      card = document.createElement('div'); card.className = `pgem-card t-${tier}`;
      card.innerHTML = `${gemHtml(tier, 'xl')}<div><b>Qumrh Pro · <em>${tierName(tier)}</em></b>${since ? `<span>${PL(`مشترك منذ ${proDate(since)}`, `Pro since ${proDate(since)}`)}</span><span>${monthsTxt(mo)}</span>` : ''}${next && since && mo < next[1] ? `<small>${PL(`${tierName(next[0])} بعد ${monthsTxt(next[1] - mo + 0.999)}`, `${tierName(next[0])} in ${monthsTxt(next[1] - mo + 0.999)}`)}</small>` : ''}</div>`;
      document.body.appendChild(card);
      const r = g.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight;
      const left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)), top = r.top - h - 10 > 8 ? r.top - h - 10 : r.bottom + 10;
      Object.assign(card.style, { left: left + 'px', top: top + 'px' });
    }, 180);
  });
  document.addEventListener('mouseout', (e) => { const g = e.target.closest && e.target.closest('.pgem[data-pro-tier]'); if (g && !g.contains(e.relatedTarget)) hide(); });
  document.addEventListener('scroll', hide, true);
  document.addEventListener('click', (e) => {
    const g = e.target.closest && e.target.closest('.pgem[data-pro-tier]'); if (!g) return;
    e.preventDefault(); e.stopPropagation(); hide();
    const mine = !!(CM.me && g.closest('.pf') && CM.profile && CM.profile.user && CM.profile.user.id === CM.me.id);
    proMarkOpen(g.dataset.proTier, Number(g.dataset.proSince) || 0, mine);
  }, true);
}
setTimeout(() => proLoad(false), 2500);
