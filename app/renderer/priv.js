// Qumrh 1.4.7 — a private account: only the people you let in see your clips. The switch and the waiting requests in
// Settings → Account, the answer buttons in the notifications, and the lock on someone else's private profile.
const PVL = (ar, en) => (S.settings && S.settings.language === 'en' ? en : ar);
const PV_LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const pvAsked = () => PVL('تم الطلب', 'Requested');
// one look for every follow button: Follow / Requested / Following
const pvFollowText = (u) => (u.followed ? cmT('following') : u.requested ? pvAsked() : cmT('follow'));
const pvFollowOn = (u) => !!(u.followed || u.requested);

function pvSetting(me) {
  return `<div class="setting"><div class="txt"><b>${PVL('حساب خاص', 'Private account')}</b><span>${PVL('لا يرى لقطاتك إلا من توافق على متابعته لك. متابعوك الحاليون يبقون كما هم، ويستطيع فريق Qumrh رؤية اللقطات للإشراف فقط.', 'Only people you approve as followers see your clips. The followers you have now stay, and the Qumrh team can still see clips, for moderation only.')}</span></div>${sw('ac-priv', me.private)}</div>
    <div class="setting" id="ac-rq-row" ${me.private ? '' : 'hidden'}><div class="txt"><b>${PVL('طلبات المتابعة', 'Follow requests')}</b><span id="ac-rq-n">${pvCount(me.requests)}</span></div><button class="btn" id="ac-rq">${PVL('عرض الطلبات', 'See requests')}</button></div>
    ${[['hideFollowing', PVL('إخفاء من أتابعهم', 'Hide who I follow'), PVL('لا يرى أحد غيرك قائمة من تتابعهم ولا عددهم.', 'Nobody but you sees the list or the number.')],
      ['hideReposts', PVL('إخفاء إعادات النشر', 'Hide my reposts'), PVL('تختفي من ملفك عند الآخرين.', 'Other people don’t see them on your profile.')],
      ['hideAch', PVL('إخفاء إنجازاتي', 'Hide my achievements'), PVL('تختفي الميداليات والتروفيهات من ملفك عند الآخرين.', 'Other people don’t see your medals and trophies.')]].map(([k, h, d]) => `<div class="setting"><div class="txt"><b>${h}</b><span>${d}</span></div>${sw('ac-' + k, me[k])}</div>`).join('')}`;
}
const pvCount = (n) => (!n ? PVL('لا توجد طلبات الآن', 'No requests right now') : n === 1 ? PVL('طلب واحد بانتظارك', '1 request is waiting') : n === 2 ? PVL('طلبان بانتظارك', '2 requests are waiting') : PVL(`${n} ${n <= 10 ? 'طلبات' : 'طلبًا'} بانتظارك`, `${n} requests are waiting`));
function pvBind() {
  const c = $('#ac-priv'); if (!c) return;
  for (const k of ['hideFollowing', 'hideReposts', 'hideAch']) { // 1.4.11: what other people may see on the profile
    const h = $('#ac-' + k); if (!h) continue;
    h.onchange = async () => { const on = h.checked; h.disabled = true; try { CM.me = (await call('cm:api', 'PATCH', '/api/s/me', { [k]: on })).me; } catch (e) { h.checked = !on; flash(friendly(e.message), 3500, { kind: 'err' }); } h.disabled = false; };
  }
  c.onchange = async () => {
    const on = c.checked; c.disabled = true;
    try {
      const r = await call('cm:api', 'PATCH', '/api/s/me', { private: on }); CM.me = r.me; c.checked = !!r.me.private;
      $('#ac-rq-row').hidden = !r.me.private; $('#ac-rq-n').textContent = pvCount(r.me.requests);
      flash(r.me.private ? PVL('حسابك خاص الآن', 'Your account is private now') : PVL('حسابك عام الآن، ومن كان ينتظر أصبح يتابعك', 'Your account is public now, and everyone who was waiting follows you'), 3500);
    } catch (e) { c.checked = !on; flash(friendly(e.message), 3500, { kind: 'err' }); }
    c.disabled = false;
  };
  $('#ac-rq').onclick = () => pvRequests(() => { if ($('#ac-rq-n')) $('#ac-rq-n').textContent = pvCount(CM.me && CM.me.requests); });
}
// answer one request; resolves true when it was still waiting
async function pvAnswer(id, yes) {
  const r = await call('cm:api', yes ? 'POST' : 'DELETE', `/api/s/me/requests/${id}`); if (CM.me) CM.me.requests = r.requests;
  if (!r.done) flash(PVL('أُلغي هذا الطلب بالفعل', 'This request was already withdrawn'), 2500);
  return r.done;
}
async function pvRequests(after) {
  const m = modal(`<h3>${PVL('طلبات المتابعة', 'Follow requests')}</h3><div class="cm-fl-list" id="rq-l"><div class="cm-load sm"><div class="spin"></div></div></div>`, { small: true }); m.el.classList.add('cm-flm');
  const el = $('#rq-l', m.el), none = () => { el.innerHTML = `<p class="nt-empty">${PVL('لا توجد طلبات الآن', 'No requests right now')}</p>`; };
  let r; try { r = await call('cm:api', 'GET', '/api/s/me/requests'); } catch (e) { el.innerHTML = `<p class="nt-empty">${esc(friendly(e.message))}</p>`; return; }
  if (!r.list.length) return none();
  el.innerHTML = r.list.map((x) => `<div class="cm-sg" data-prof="${esc(x.user.handle)}">${avatarHtml(x.user, 40)}<div><b>${nameHtml(x.user)}</b><span><bdi dir="ltr">@${esc(x.user.handle)}</bdi></span></div>${pvButtons(x.user.id)}</div>`).join('');
  $$('[data-prof]', el).forEach((x) => (x.onclick = (e) => { if (e.target.closest('button')) return; m.close(); cmProfile(x.dataset.prof); }));
  pvBindButtons(el, (b) => { b.closest('.cm-sg').remove(); if (!$('.cm-sg', el)) none(); after && after(); });
}
const pvButtons = (id) => `<span class="pv-ans"><button type="button" class="btn sm brass" data-rqy="${esc(id)}">${PVL('قبول', 'Accept')}</button><button type="button" class="btn sm" data-rqn="${esc(id)}">${PVL('رفض', 'Decline')}</button></span>`;
function pvBindButtons(root, done) {
  $$('[data-rqy],[data-rqn]', root).forEach((b) => (b.onclick = async (e) => {
    e.stopPropagation(); const id = b.dataset.rqy || b.dataset.rqn, box = b.closest('.pv-ans'); $$('button', box).forEach((x) => { x.disabled = true; });
    try { await pvAnswer(id, !!b.dataset.rqy); done(b, !!b.dataset.rqy); } catch (er) { $$('button', box).forEach((x) => { x.disabled = false; }); flash(friendly(er.message), 3500, { kind: 'err' }); }
  }));
}
// someone else's private profile, before they let you in
const pvLocked = (u) => `<div class="cm-empty wide pv-lock"><div class="cm-empty-ic">${PV_LOCK}</div><h3>${PVL('هذا الحساب خاص', 'This account is private')}</h3><p>${u.requested ? PVL('أرسلت طلب متابعة. سترى اللقطات عندما يوافق.', 'Your request was sent. You’ll see the clips once they accept.') : PVL('تابعه لترى لقطاته بعد أن يوافق.', 'Follow to see their clips once they accept.')}</p></div>`;
