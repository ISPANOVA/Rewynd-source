/* global S, call, modal, flash, esc, $, $$, CM, cmProfile, cmOpenPost, friendly, nfmt, cmTb */
// Qumrh 1.3.7 — achievements (with how rare each one is), weekly challenges, seasons, the profile showcase and name effects
const AL = (ar, en) => (S.settings && S.settings.language === 'en' ? en : ar);
const ACH_TIER = { bronze: ['#d08a4e', 'برونزي', 'Bronze'], silver: ['#c3ccd8', 'فضي', 'Silver'], gold: ['#ffc93c', 'ذهبي', 'Gold'], legend: ['#b06bff', 'أسطوري', 'Legend'] };
// name, what it asks for (n = how many), and the picture on the medal
const ACH_META = {
  first_post: ['أول منشور', 'First post', 'انشر أول لقطة لك', 'Post your first clip', 'film'],
  posts_10: ['صانع محتوى', 'Creator', 'انشر {n} لقطات', 'Post {n} clips', 'film'],
  posts_50: ['آلة اللقطات', 'Clip machine', 'انشر {n} لقطة', 'Post {n} clips', 'film'],
  posts_200: ['أسطورة الأرشيف', 'Archive legend', 'انشر {n} لقطة', 'Post {n} clips', 'crown'],
  likes_100: ['محبوب', 'Loved', 'اجمع {n} إعجاب على لقطاتك', 'Get {n} likes on your clips', 'heart'],
  likes_1000: ['نجم المجتمع', 'Community star', 'اجمع {n} إعجاب على لقطاتك', 'Get {n} likes on your clips', 'heart'],
  views_1000: ['مشاهَد', 'Getting seen', '{n} مشاهدة على لقطاتك', '{n} views on your clips', 'eye'],
  views_10000: ['رائج', 'Trending', '{n} مشاهدة على لقطاتك', '{n} views on your clips', 'eye'],
  games_5: ['متعدد المواهب', 'All-rounder', 'لقطات من {n} ألعاب مختلفة', 'Clips from {n} different games', 'pad'],
  fans_10: ['أول جمهور', 'First fans', '{n} متابعين', '{n} followers', 'people'],
  fans_100: ['مؤثر', 'Influencer', '{n} متابع', '{n} followers', 'people'],
  talk_25: ['اجتماعي', 'Social', 'اكتب {n} تعليق', 'Write {n} comments', 'chat'],
  montage: ['المخرج', 'Director', 'أنشئ أول مونتاج', 'Make your first montage', 'stack'],
  vertical: ['تيك توكر', 'Shorts maker', 'أنشئ أول فيديو طولي', 'Make your first vertical video', 'phone'],
  editor: ['المونتير', 'Editor', 'عدّل لقطة واحفظها', 'Edit and save a clip', 'cut'],
  streak_7: ['أسبوع ناري', 'Week on fire', 'العب {n} أيام متتالية', 'Play {n} days in a row', 'flame'],
  streak_30: ['مثابر', 'No days off', 'العب {n} يومًا متتاليًا', 'Play {n} days in a row', 'flame'],
  invite_1: ['أحضر صديقه', 'Brought a friend', 'ادعُ صديقًا ينشئ حسابًا بكودك', 'Invite a friend who signs up with your code', 'gift'],
  invite_10: ['قائد المجموعة', 'Squad leader', 'ادعُ {n} أصدقاء', 'Invite {n} friends', 'gift'],
  invited: ['انضم بدعوة', 'Invited', 'انضم بكود دعوة من صديقك', 'Join with a friend’s invite code', 'gift'],
};
const CHAL_META = {
  post3: ['انشر {n} لقطات هذا الأسبوع', 'Post {n} clips this week'], likes20: ['اجمع {n} إعجابًا هذا الأسبوع', 'Get {n} likes this week'], comment5: ['اكتب {n} تعليقات', 'Write {n} comments'],
  react10: ['تفاعل مع {n} لقطات للآخرين', 'React to {n} clips'], tag1: ['انشر لقطة فيها #هاشتاج', 'Post a clip with a #hashtag'], play3: ['العب في {n} أيام هذا الأسبوع', 'Play on {n} days this week'],
  edit1: ['عدّل لقطة في المحرر', 'Edit a clip in the editor'], views100: ['{n} مشاهدة هذا الأسبوع', '{n} views this week'],
};
const GLYPH = {
  film: '<rect x="22" y="23" width="20" height="17" rx="2.5" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M29 28v7l6-3.5z" fill="#fff"/>',
  crown: '<path d="M21 39h22l2-14-7 5-6-8-6 8-7-5z" fill="#fff"/>',
  heart: '<path d="M32 41s-10-6-10-12.3A5.2 5.2 0 0 1 32 26a5.2 5.2 0 0 1 10 2.7C42 35 32 41 32 41z" fill="#fff"/>',
  eye: '<path d="M20 32s4.5-8 12-8 12 8 12 8-4.5 8-12 8-12-8-12-8z" fill="none" stroke="#fff" stroke-width="2.6"/><circle cx="32" cy="32" r="3.6" fill="#fff"/>',
  pad: '<path d="M25 26h14a6 6 0 0 1 6 6v1.5a4 4 0 0 1-7.2 2.4L36 34h-8l-1.8 1.9A4 4 0 0 1 19 33.5V32a6 6 0 0 1 6-6z" fill="#fff"/>',
  people: '<circle cx="28" cy="28" r="4.2" fill="#fff"/><path d="M20.5 41c.8-4.3 3.8-7 7.5-7s6.7 2.7 7.5 7z" fill="#fff"/><circle cx="37.5" cy="27" r="3.4" fill="#fff" opacity=".75"/><path d="M36 33.3c3.6.2 6.4 2.9 7.2 6.7h-5.3" fill="#fff" opacity=".75"/>',
  chat: '<path d="M21 25h22v13H30l-5.5 4.5V38H21z" fill="#fff"/>',
  stack: '<rect x="21" y="29" width="18" height="12" rx="2" fill="#fff"/><path d="M24 25.5h18v12" fill="none" stroke="#fff" stroke-width="2.4" opacity=".8"/>',
  phone: '<rect x="26" y="21" width="12" height="22" rx="2.8" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M30.5 39h3" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>',
  cut: '<circle cx="25" cy="25" r="3.6" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="25" cy="39" r="3.6" fill="none" stroke="#fff" stroke-width="2.4"/><path d="M42 23 28 34M34.5 33.5 42 41" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>',
  flame: '<path d="M32 20c1 5 7 7.5 7 14a7 7 0 0 1-14 0c0-3 1.4-5 3-6.4.3 2.4 1.4 3.7 2.8 4.1C30.4 28 31 24.5 32 20z" fill="#fff"/>',
  gift: '<rect x="21" y="29" width="22" height="13" rx="2" fill="#fff"/><rect x="19.5" y="24.5" width="25" height="5.5" rx="1.5" fill="#fff"/><path d="M32 24.5V42" stroke="rgba(0,0,0,.35)" stroke-width="2.6"/><path d="M32 24.5c-2-4.5-8-5-8-1.5 0 2 4 1.5 8 1.5zm0 0c2-4.5 8-5 8-1.5 0 2-4 1.5-8 1.5z" fill="#fff"/>',
  star: '<path d="m32 21 3.2 6.6 7.2 1-5.2 5.1 1.2 7.2L32 37.5l-6.4 3.4 1.2-7.2-5.2-5.1 7.2-1z" fill="#fff"/>',
};
const achIsSeason = (id) => /^s\d{4}q\d$/.test(id);
const achSeasonN = (id) => (Number(id.slice(1, 5)) - 2026) * 4 + Number(id.slice(6)) - 3;
const achName = (id) => (achIsSeason(id) ? AL(`الموسم ${achSeasonN(id)}`, `Season ${achSeasonN(id)}`) : ACH_META[id] ? AL(ACH_META[id][0], ACH_META[id][1]) : id);
const achDesc = (id, n) => (achIsSeason(id) ? AL('أكمل 6 تحديات أسبوعية في الموسم', 'Finish 6 weekly challenges in the season') : ACH_META[id] ? AL(ACH_META[id][2], ACH_META[id][3]).replace('{n}', nfmt(n || 0)) : '');
const ACH_TIERS = { first_post: 'bronze', posts_10: 'silver', posts_50: 'gold', posts_200: 'legend', likes_100: 'silver', likes_1000: 'gold', views_1000: 'silver', views_10000: 'gold', games_5: 'silver', fans_10: 'bronze', fans_100: 'gold', talk_25: 'bronze', montage: 'bronze', vertical: 'bronze', editor: 'bronze', streak_7: 'gold', streak_30: 'legend', invite_1: 'silver', invite_10: 'legend', invited: 'bronze' };
const achTier = (id, tier) => (achIsSeason(id) ? 'legend' : tier || ACH_TIERS[id] || 'bronze');
/** The medal: a round ring in the tier's metal, a dark face and the picture in the tier's colour (grey while locked). */
let AGN = 0;
function achMedal(id, tier, size = 56, locked = false) {
  tier = achTier(id, tier); const c = locked ? '#4a4a54' : ACH_TIER[tier][0], g = 'ag' + ++AGN;
  const glyph = GLYPH[achIsSeason(id) ? 'star' : (ACH_META[id] || [])[4] || 'star'].replace(/#fff/g, locked ? '#77777f' : `url(#${g}f)`);
  return `<svg class="ach-md t-${tier} ${locked ? 'lk' : ''}" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><defs>
    <linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${locked ? 0.25 : 0.9}"/><stop offset=".4" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".45"/></linearGradient>
    <linearGradient id="${g}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>
    <circle cx="32" cy="32" r="28.5" fill="url(#${g})"/>${tier === 'legend' && !locked ? '<circle class="ach-orb" cx="32" cy="32" r="28.5" fill="none" stroke="#38c8ff" stroke-opacity=".7" stroke-width="1.5" stroke-dasharray="3 5"/>' : ''}
    <circle cx="32" cy="32" r="22" fill="#131317"/><circle cx="32" cy="32" r="22" fill="none" stroke="${c}" stroke-opacity=".35" stroke-width="1.2"/>
    <g transform="translate(32 32) scale(1.08) translate(-32 -32)">${glyph}</g></svg>`;
}
const achRare = (r) => (r > 0 ? AL(`${r}% من اللاعبين يملكونه`, `${r}% of players have this`) : AL('لم يحصل عليه أحد بعد', 'Nobody has it yet'));
const achWhen = (at) => (at ? new Date(at).toLocaleDateString(AL('ar-EG-u-nu-latn', 'en-GB'), { day: 'numeric', month: 'short', year: 'numeric' }) : '');

// ---------- the achievements tab of a profile ----------
async function achInto(grid, u) {
  if (!grid) return;
  grid.classList.add('ach-grid-host');
  grid.innerHTML = `<div class="cm-load sm"><div class="spin"></div></div>`;
  let a = u.ach || { list: [], seasons: [] };
  if (u.isMe) { try { a = await call('cm:api', 'GET', '/api/s/me/ach'); achRemember(a); } catch (e) { grid.innerHTML = `<div class="cm-empty wide"><h3>${esc(friendly(e.message))}</h3></div>`; return; } }
  const got = a.list.filter((x) => x.got).length + (a.seasons || []).length, all = a.list.length;
  const ends = (t) => { const d = Math.max(0, Math.ceil((t - Date.now()) / 864e5)); return AL(d <= 1 ? 'ينتهي اليوم' : `بقي ${d} ${d <= 10 ? 'أيام' : 'يومًا'}`, d <= 1 ? 'Ends today' : `${d} days left`); };
  const card = (x) => `<div class="ach-c ${x.got ? 'got' : 'lk'} t-${achTier(x.id, x.tier)}">${achMedal(x.id, x.tier, 58, !x.got)}
      <div class="ach-tx"><b>${esc(achName(x.id))}</b><span>${esc(achDesc(x.id, x.need))}</span>
      ${x.got ? `<em class="ach-r">${achRare(x.rare)}</em><i class="ach-at">${achWhen(x.at)}</i>` : u.isMe && x.need ? `<div class="ach-pb"><i style="width:${Math.max(3, Math.round((x.have / x.need) * 100))}%"></i></div><em class="num">${nfmt(x.have)} / ${nfmt(x.need)}</em>` : `<em class="ach-r">${achRare(x.rare)}</em>`}</div>
      <span class="ach-tier">${AL(ACH_TIER[achTier(x.id, x.tier)][1], ACH_TIER[achTier(x.id, x.tier)][2])}</span></div>`;
  const list = u.isMe ? [...a.list].sort((p, q) => (q.got - p.got) || ((q.have || 0) / (q.need || 1) - (p.have || 0) / (p.need || 1))) : a.list;
  grid.innerHTML = `<div class="ach-wrap">
    ${u.isMe && a.week ? `<div class="ach-top">
      <section class="ach-week"><header><b>${AL('تحديات الأسبوع', 'Weekly challenges')}</b><span>${ends(a.week.ends)}</span></header>
        ${a.week.list.map((c) => `<div class="ach-ch ${c.done ? 'done' : ''}"><i class="ach-ck">${c.done ? '✓' : ''}</i><div><b>${esc(AL(CHAL_META[c.id][0], CHAL_META[c.id][1]).replace('{n}', c.need))}</b><div class="ach-pb"><i style="width:${Math.max(3, Math.round((c.have / c.need) * 100))}%"></i></div></div><em class="num">+${c.xp} XP</em></div>`).join('')}
      </section>
      <section class="ach-season ${a.season.got ? 'got' : ''}">${achMedal(a.season.id, 'legend', 74, !a.season.got)}<div><b>${AL(`الموسم ${a.season.n}`, `Season ${a.season.n}`)}</b>
        <span>${a.season.got ? AL('حصلت على شارة هذا الموسم', 'You earned this season’s badge') : AL(`أكمل ${a.season.need} تحديات أسبوعية قبل نهاية الموسم لتحصل على شارته`, `Finish ${a.season.need} weekly challenges before the season ends for its badge`)}</span>
        <div class="ach-pb"><i style="width:${Math.max(3, Math.round((Math.min(a.season.done, a.season.need) / a.season.need) * 100))}%"></i></div><em class="num">${Math.min(a.season.done, a.season.need)} / ${a.season.need} · ${ends(a.season.ends)}</em></div></section>
    </div>` : ''}
    ${u.isMe ? '<div id="ach-inv"></div>' : ''}
    <header class="ach-h"><b>${AL('الإنجازات', 'Achievements')}</b><span class="num">${got} / ${all + (a.seasons || []).length}</span>${u.isMe ? `<button class="btn sm" id="ach-sc">${AL('اختر ما يظهر في ملفك', 'Pick your showcase')}</button>` : ''}</header>
    ${(a.seasons || []).length ? `<div class="ach-seasons">${a.seasons.map((x) => `<div class="ach-sb">${achMedal(x.id, 'legend', 40)}<span>${esc(achName(x.id))}</span></div>`).join('')}</div>` : ''}
    <div class="ach-list">${list.map(card).join('') || `<div class="cm-empty wide"><h3>${AL('لا توجد إنجازات بعد', 'No achievements yet')}</h3></div>`}</div></div>`;
  if ($('#ach-sc', grid)) $('#ach-sc', grid).onclick = () => achShowcaseEdit(u, a);
  if ($('#ach-inv', grid)) achInvite($('#ach-inv', grid));
}

// ---------- invite a friend: your code and link; a new account can enter a friend's code in its first week ----------
async function achInvite(box) {
  let r; try { r = await call('cm:api', 'GET', '/api/s/me/invite'); } catch (e) { box.remove(); return; }
  const paint = () => {
    box.className = 'inv-card';
    box.innerHTML = `<div class="inv-ic">${achMedal('invite_1', 'silver', 54)}</div>
      <div class="inv-main"><b>${AL('ادعُ صديقك', 'Invite a friend')}</b>
        <span>${r.proDays ? AL(`أرسل له الرابط. عندما ينشئ حسابًا ويدخل كودك، يحصل كل منكما على <b>أسبوع مجاني من Qumrh Pro</b> و${r.xp} نقطة وشارة.`, `Send them the link. When they sign up and enter your code, you both get <b>a free week of Qumrh Pro</b>, ${r.xp} points and a badge.`) : AL(`أرسل له الرابط. عندما ينشئ حسابًا ويدخل كودك، يحصل كل منكما على ${r.xp} نقطة وشارة.`, `Send them the link. When they sign up and enter your code, you both get ${r.xp} points and a badge.`)}${r.proMax ? `<small class="inv-max">${AL(`(أسبوع Pro لك عن كل صديق، حتى ${r.proMax} أصدقاء)`, `(a Pro week for you for each friend, up to ${r.proMax})`)}</small>` : ''}</span>
        <div class="inv-row"><code class="inv-code" dir="ltr">${esc(r.code)}</code><input class="inv-link" dir="ltr" readonly value="${esc(r.link)}"><button class="btn sm brass" id="inv-copy">${AL('انسخ الرابط', 'Copy link')}</button></div>
        <em class="inv-n">${r.count ? AL(`دعوت <b class="num">${nfmt(r.count)}</b> ${r.count === 1 ? 'صديقًا' : 'أصدقاء'}`, `You invited <b class="num">${nfmt(r.count)}</b> ${r.count === 1 ? 'friend' : 'friends'}`) : AL('لم تدعُ أحدًا بعد', 'You haven’t invited anyone yet')}${r.invitedBy ? ` · ${AL('انضممت بدعوة من', 'You were invited by')} <b dir="auto">${esc(r.invitedBy.name)}</b>` : ''}</em>
        ${r.canEnter ? `<div class="inv-enter"><span>${AL('دعاك صديق؟ أدخل كوده:', 'A friend invited you? Enter their code:')}</span><input id="inv-in" dir="ltr" maxlength="12" placeholder="ABC123" autocomplete="off" spellcheck="false"><button class="btn sm" id="inv-go">${AL('تأكيد', 'Confirm')}</button></div>` : ''}
      </div>`;
    $('#inv-copy', box).onclick = async () => { await call('share:copyText', r.link).catch(() => {}); flash(AL('نُسخ الرابط، أرسله إلى صديقك', 'Link copied — send it to your friend'), 2200); };
    const inp = $('#inv-in', box);
    if (inp) {
      inp.oninput = () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
      const go = async () => {
        const code = inp.value.trim(); if (code.length < 4) return inp.focus();
        $('#inv-go', box).disabled = true;
        try {
          const x = await call('cm:api', 'POST', '/api/s/me/invite', { code });
          flash(x.proDays ? AL(`تم! حصلت أنت و${x.from.name} على أسبوع Pro و${x.xp} نقطة`, `Done! You and ${x.from.name} got a Pro week and ${x.xp} points`) : AL(`تم! حصلت أنت و${x.from.name} على ${x.xp} نقطة`, `Done! You and ${x.from.name} got ${x.xp} points`), 3500);
          if (x.proDays && typeof proLoad === 'function') proLoad(true).then(() => { if (typeof renderStatus === 'function') renderStatus(); });
          r = await call('cm:api', 'GET', '/api/s/me/invite'); paint(); if (typeof achPoll === 'function') achPoll();
        } catch (e) {
          const m = String(e.message || '');
          flash(/no such/.test(m) ? AL('هذا الكود غير موجود', 'That code doesn’t exist') : /own/.test(m) ? AL('هذا كودك أنت 🙂', 'That’s your own code 🙂') : /late/.test(m) ? AL('يمكن إدخال الكود في الأسبوع الأول من الحساب فقط', 'Codes can only be entered in an account’s first week') : /already/.test(m) ? AL('أدخلت كودًا من قبل', 'You already entered a code') : friendly(m), 3500, { kind: 'err' });
          $('#inv-go', box).disabled = false;
        }
      };
      $('#inv-go', box).onclick = go; inp.onkeydown = (ev) => { if (ev.key === 'Enter') go(); };
    }
  };
  paint();
}

// ---------- showcase: three medals and a clip at the top of the profile ----------
// nothing picked for the showcase yet (your own profile shows a small ✦ button instead of an empty box)
const achShowcaseEmpty = (u) => { const sc = u.ach && u.ach.showcase; return !sc || (!(sc.ach || []).length && !sc.post); };
function achShowcaseHtml(u) {
  const sc = u.ach && u.ach.showcase; if (!sc) return '';
  const meds = (sc.ach || []).map((id) => { const x = (u.ach.list || []).find((y) => y.id === id) || (u.ach.seasons || []).find((y) => y.id === id) || { id }; return `<button class="pf2-medal" data-ach="${esc(id)}" title="${esc(achName(id))} · ${esc(achRare(x.rare || 0))}">${achMedal(id, x.tier, 46)}<span>${esc(achName(id))}</span></button>`; }).join('');
  const post = sc.post;
  if (!meds && !post) return '';
  return `<div class="pf2-show">${meds ? `<div class="pf2-medals">${meds}</div>` : ''}${post ? `<button class="pf2-feat" data-open="${post.id}">${post.thumb ? `<img src="${esc(post.thumb)}" alt="" loading="lazy">` : ''}<span class="pf2-feat-l">★ ${AL('لقطة مميزة', 'Featured clip')}</span><b dir="auto">${esc(post.title || '')}</b></button>` : ''}${u.isMe ? `<button class="pf2-show-ed" id="pf-scedit" title="${AL('تعديل', 'Edit')}">✎</button>` : ''}</div>`;
}
async function achShowcaseEdit(u, a) {
  if (!a || !a.week) { try { a = await call('cm:api', 'GET', '/api/s/me/ach'); } catch (e) { return flash(friendly(e.message), 3500, { kind: 'err' }); } }
  const earned = [...a.list.filter((x) => x.got), ...(a.seasons || []).map((x) => ({ ...x, tier: 'legend' }))];
  let pick = [...(a.showcase && a.showcase.ach) || []], post = (a.showcase && a.showcase.post) || '', fx = a.nfx || '';
  const posts = (CM.profile && CM.profile.posts) || [];
  const FX = [['', AL('عادي', 'Plain')], ['glow', AL('توهج', 'Glow')], ['gradient', AL('متدرج', 'Gradient')], ['rainbow', AL('قوس قزح متحرك', 'Animated rainbow')], ...(CM.me && CM.me.role === 'dev' ? [['dev', AL('ذهبي المطوّر', 'Developer gold')]] : [])];
  const m = modal(`<div class="acs"><h3>${AL('واجهة ملفك', 'Your profile showcase')}</h3><p class="hint">${AL('اختر حتى 3 إنجازات ولقطة مميزة تظهر لكل من يفتح ملفك.', 'Pick up to 3 achievements and a featured clip everyone sees on your profile.')}</p>
    <h4>${AL('الإنجازات', 'Achievements')} <span class="num" id="acs-n"></span></h4>
    <div class="acs-meds">${earned.map((x) => `<button class="acs-m" data-a="${esc(x.id)}">${achMedal(x.id, x.tier, 46)}<span>${esc(achName(x.id))}</span></button>`).join('') || `<p class="hint">${AL('لا توجد إنجازات بعد، العب وانشر وستبدأ في جمعها.', 'No achievements yet — play and post to start collecting.')}</p>`}</div>
    <h4>${AL('لقطة مميزة', 'Featured clip')}</h4>
    <div class="acs-posts"><button class="acs-p none" data-p="">${AL('بدون', 'None')}</button>${posts.map((p) => `<button class="acs-p" data-p="${p.id}">${p.thumb ? `<img src="${esc(p.thumb)}" alt="" loading="lazy">` : ''}<b dir="auto">${esc(p.title || '')}</b></button>`).join('')}</div>
    <h4>${AL('تأثير الاسم', 'Name effect')}</h4>
    <div class="acs-fx">${FX.map(([k, l]) => { const open = !k || k === 'dev' || (a.nfxOpen || []).includes(k); return `<button class="acs-f ${open ? '' : 'lk'}" data-fx="${k}" ${open ? '' : 'disabled'}><b class="${k === 'dev' ? 'nm-dev' : 'nfx-' + k}" dir="auto">${esc((CM.me && CM.me.name) || 'Qumrh')}</b><span>${open ? l : AL(`مستوى ${a.nfxNeed[k]}`, `Level ${a.nfxNeed[k]}`)}</span></button>`; }).join('')}</div>
    <div class="row" style="margin-top:16px"><span class="grow"></span><button class="btn ghost" data-close>${AL('إلغاء', 'Cancel')}</button><button class="btn brass" id="acs-save">${AL('حفظ', 'Save')}</button></div></div>`);
  m.el.classList.add('acs-modal');
  const paint = () => {
    $$('[data-a]', m.el).forEach((b) => b.classList.toggle('on', pick.includes(b.dataset.a)));
    $$('[data-p]', m.el).forEach((b) => b.classList.toggle('on', b.dataset.p === post));
    $$('[data-fx]', m.el).forEach((b) => b.classList.toggle('on', b.dataset.fx === fx));
    $('#acs-n', m.el).textContent = `${pick.length}/3`;
  };
  $$('[data-a]', m.el).forEach((b) => (b.onclick = () => { const k = b.dataset.a; if (pick.includes(k)) pick = pick.filter((x) => x !== k); else if (pick.length < 3) pick.push(k); else flash(AL('3 فقط', 'Three at most'), 1500); paint(); }));
  $$('[data-p]', m.el).forEach((b) => (b.onclick = () => { post = b.dataset.p; paint(); }));
  $$('[data-fx]', m.el).forEach((b) => (b.onclick = () => { fx = b.dataset.fx; paint(); }));
  paint();
  $('#acs-save', m.el).onclick = async () => {
    try {
      await call('cm:api', 'PUT', '/api/s/me/showcase', { ach: pick, post });
      if (fx !== (a.nfx || '')) await call('cm:api', 'PUT', '/api/s/me/nfx', { fx });
      if (CM.me) CM.me.nfx = fx; m.close(); flash(AL('تم الحفظ', 'Saved')); if (typeof cmTb === 'function') cmTb(); cmProfile(u.handle);
    } catch (e) { flash(friendly(e.message), 3500, { kind: 'err' }); }
  };
}
function achBindProfile(root, u) {
  $$('[data-ach]', root).forEach((b) => (b.onclick = () => { const tab = $('[data-ptab="ach"]', root); if (tab) tab.click(); }));
  if ($('#pf-scedit', root)) $('#pf-scedit', root).onclick = () => achShowcaseEdit(u);
  $$('.pf2-feat[data-open]', root).forEach((b) => (b.onclick = () => cmOpenPost(b.dataset.open)));
}

// ---------- the moment an achievement or a challenge is earned: a short celebration ----------
const achKey = () => 'qumrh-ach-seen-' + ((CM.me && CM.me.id) || '');
function achRemember(a) { try { const seen = new Set(JSON.parse(localStorage.getItem(achKey()) || '[]')); for (const id of achEarnedIds(a)) seen.add(id); localStorage.setItem(achKey(), JSON.stringify([...seen])); } catch {} }
const achEarnedIds = (a) => [...a.list.filter((x) => x.got).map((x) => x.id), ...(a.seasons || []).map((x) => x.id), ...((a.week && a.week.list) || []).filter((c) => c.done).map((c) => `chal:${c.id}:${a.week.ends}`)];
let achQueue = [], achShowing = false;
function achCelebrate(items) {
  achQueue.push(...items); if (achShowing) return;
  const next = () => {
    const it = achQueue.shift(); if (!it) { achShowing = false; return; }
    achShowing = true;
    const el = document.createElement('div'); el.className = 'ach-pop';
    const conf = Array.from({ length: 26 }, (_, i) => `<i style="--x:${Math.round(Math.cos(i * 0.73) * (120 + (i % 5) * 34))}px;--y:${Math.round(Math.sin(i * 0.73) * (90 + (i % 4) * 30)) - 40}px;--r:${(i * 47) % 360}deg;--d:${(i % 6) * 40}ms;background:${['#ffc93c', '#ff5b3a', '#7fa8ff', '#3fd18b', '#b98aff', '#fff'][i % 6]}"></i>`).join('');
    el.innerHTML = it.chal
      ? `<div class="ach-pop-c"><div class="ach-conf">${conf}</div><div class="ach-pop-md chal">✓</div><em>${AL('اكتمل تحدي الأسبوع', 'Weekly challenge done')}</em><b>${esc(AL(CHAL_META[it.chal][0], CHAL_META[it.chal][1]).replace('{n}', it.need || ''))}</b><span class="num">+${it.xp || 0} XP</span></div>`
      : `<div class="ach-pop-c t-${achTier(it.id, it.tier)}"><div class="ach-conf">${conf}</div><div class="ach-pop-md">${achMedal(it.id, it.tier, 120)}</div><em>${AL('إنجاز جديد!', 'Achievement unlocked!')}</em><b>${esc(achName(it.id))}</b><span>${esc(achDesc(it.id, it.need))}</span>${it.rare !== undefined ? `<i class="ach-pop-r">${achRare(it.rare)}</i>` : ''}</div>`;
    document.body.appendChild(el);
    try { if (window.sfxAch) window.sfxAch(); } catch {}
    const close = () => { el.classList.add('out'); setTimeout(() => { el.remove(); next(); }, 380); };
    el.onclick = close; setTimeout(close, 4200);
  };
  next();
}
// checked a little after start, every few minutes, and when the PC reports something new (a montage, a game played…)
async function achPoll() {
  if (!CM.me) return;
  let a; try { a = await call('cm:api', 'GET', '/api/s/me/ach'); } catch { return; }
  let seen; try { seen = JSON.parse(localStorage.getItem(achKey()) || 'null'); } catch { seen = null; }
  if (!seen) { achRemember(a); return; } // first time on this PC: what is already earned is not news
  const s = new Set(seen), items = [];
  for (const x of a.list) if (x.got && !s.has(x.id)) items.push(x);
  for (const x of a.seasons || []) if (!s.has(x.id)) items.push({ ...x, tier: 'legend' });
  for (const c of (a.week && a.week.list) || []) if (c.done && !s.has(`chal:${c.id}:${a.week.ends}`)) items.push({ chal: c.id, need: c.need, xp: c.xp });
  achRemember(a);
  if (items.length) achCelebrate(items.slice(0, 4));
}
setTimeout(achPoll, 25000); setInterval(achPoll, 5 * 60e3);
window.smrh.on('ach-fresh', () => setTimeout(achPoll, 1500));
