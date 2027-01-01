// Qumrh control panel: everything for the owner; a limited panel for the Qumrh Team (clips, reports, tickets).
// The server checks every request too.
// Community numbers, reports, accounts, posted clips, bans, app updates and share links — all in one place.
const AD = { tab: 'overview', rst: 'open', q: '', users: [], busy: false };
const A = (ar, en) => (S.settings.language === 'en' ? en : ar);
const adApi = (method, path, body) => call('cm:api', method, path, body);
// the same question asked twice at once is asked only once; answers to look-ups are kept for a short time,
// so going back to a page shows it at once (it refreshes behind)
const AD_INFL = new Map(), AD_KEEP = new Map();
const sapi = (path, method = 'GET', body) => {
  if (method !== 'GET') return adApi(method, '/api/s/admin/' + path, body);
  if (AD_INFL.has(path)) return AD_INFL.get(path);
  const p = adApi('GET', '/api/s/admin/' + path).then((r) => { AD_KEEP.set(path, { t: Date.now(), r }); return r; }).finally(() => AD_INFL.delete(path));
  AD_INFL.set(path, p); return p;
};
const sapiKept = (path, ms = 60e3) => { const k = AD_KEEP.get(path); return k && Date.now() - k.t < ms ? k.r : null; };
const oapi = (path, method = 'GET', body) => adApi(method, '/api/admin/' + path, body);
const adDate = (ms, withTime) => new Date(ms).toLocaleString(S.settings.language === 'en' ? 'en-GB' : 'ar-EG-u-nu-latn', new Date(ms).getFullYear() <= 0 ? { day: 'numeric', month: 'short', year: 'numeric', era: 'short' } : withTime ? { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' });
const PROV_N = { google: 'Google', discord: 'Discord' };
const ROLE_N = () => ({ dev: A('المطوّر', 'Developer'), team: A('فريق Qumrh', 'Qumrh team') });
const KIND_N = () => ({ post: A('فيديو', 'Clip'), comment: A('تعليق', 'Comment'), user: A('حساب', 'Account') });
const ICA = {
  levels: '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/><path d="m12 6.5.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2z"/></svg>',
  overview: '<svg viewBox="0 0 24 24"><path d="M4 19V10M10 19V5M16 19v-7M22 19H2"/></svg>',
  reports: '<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
  users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/></svg>',
  clips: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m10 9.5 4.5 2.5-4.5 2.5z"/></svg>',
  bans: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/></svg>',
  updates: '<svg viewBox="0 0 24 24"><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>',
  community: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h10M4 18h7"/><circle cx="18" cy="16" r="3"/><path d="M18 11v2M18 19v2M22.3 13.5l-1.7 1M15.4 17.5l-1.7 1M22.3 18.5l-1.7-1M15.4 14.5l-1.7-1"/></svg>',
  tickets: '<svg viewBox="0 0 24 24"><path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v1a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-1a2 2 0 0 1 0-4 2 2 0 0 1 0-4V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2z"/><path d="M14 5v14" stroke-dasharray="2 2.5"/></svg>',
  links: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  crashes: '<svg viewBox="0 0 24 24"><path d="M12 3 2.5 20h19z"/><path d="M12 10v4.5M12 17.2v.3"/></svg>',
  logs: '<svg viewBox="0 0 24 24"><path d="M8 4h11v16H8zM5 7v13M8 9h8M8 13h8M8 17h5"/></svg>',
  verify: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.4 1.8 3-.2.9 2.9 2.4 1.8-1 2.8 1 2.8-2.4 1.8-.9 2.9-3-.2L12 21.5l-2.4-1.8-3 .2-.9-2.9-2.4-1.8 1-2.8-1-2.8 2.4-1.8.9-2.9 3 .2z"/><path d="m8.5 12 2.4 2.4 4.6-4.8"/></svg>',
  key: '<svg viewBox="0 0 24 24"><circle cx="8" cy="14" r="4"/><path d="m11 11 9-9M17 5l2 2M15 7l2 2"/></svg>',
  pro: '<svg viewBox="0 0 24 24"><path d="M3 8l4.5 3.5L12 5l4.5 6.5L21 8l-2 11H5z"/><path d="M5 19h14"/></svg>',
};
const adOwner = () => !!(CM.me && CM.me.owner);
const adStaff = () => !!(CM.me && (CM.me.owner || CM.me.staff === 'team'));
// what this account may do (the owner gave it account by account; the server checks every request too)
const adCan = (k) => !!(CM.me && (CM.me.owner || (CM.me.perms || []).includes(k)));
const USER_PERMS = ['edit_users', 'change_handles', 'verify_users', 'ban_users', 'delete_users', 'signout_users'];
const TAB_PERM = { verify: 'verify_users', overview: 'view_stats', tickets: 'manage_tickets', reports: 'manage_reports', clips: 'manage_posts', bans: 'ban_users', logs: 'view_logs', community: 'manage_settings' };
const tabOk = (k) => adOwner() || (k === 'users' ? USER_PERMS.some(adCan) : TAB_PERM[k] ? adCan(TAB_PERM[k]) : false);
const TABS = () => ALL_TABS().filter(([k]) => tabOk(k));
const ALL_TABS = () => [['overview', A('نظرة عامة', 'Overview')], ['tickets', A('التذاكر', 'Tickets')], ['reports', A('البلاغات', 'Reports')], ['users', A('الحسابات', 'Accounts')], ['levels', A('المستويات والإنجازات', 'Levels & achievements')], ['pro', 'Qumrh Pro'], ['verify', A('طلبات التوثيق', 'Verification')], ['clips', A('الفيديوهات', 'Clips')], ['bans', A('المحظورون', 'Bans')], ['logs', A('السجل', 'Logs')], ['crashes', A('الأعطال', 'Crashes')], ['community', A('الإعلانات والإشراف', 'Announce & moderation')], ['updates', A('التحديثات', 'Updates')], ['links', A('روابط المشاركة', 'Share links')]];

// the rail item: the owner and the Qumrh Team
function adRail() {
  const n = $('#nav-admin'); if (!n) return;
  n.hidden = !adStaff();
  if (n.hidden && S.view === 'admin') go('home');
}

// the panel's pages in a few labelled groups (only the ones this person may open)
function adNavGroups() {
  const all = TABS(), by = (keys) => all.filter(([k]) => keys.includes(k));
  return [['', by(['overview'])], [A('الدعم', 'Support'), by(['tickets'])], [A('الإشراف', 'Moderation'), by(['reports', 'verify', 'clips', 'bans'])],
    [A('المجتمع', 'Community'), by(['users', 'levels', 'pro', 'community'])], [A('النظام', 'System'), by(['logs', 'crashes', 'updates', 'links'])],
    ['', all.filter(([k]) => !['overview', 'tickets', 'reports', 'verify', 'clips', 'bans', 'users', 'levels', 'pro', 'community', 'logs', 'crashes', 'updates', 'links'].includes(k))]].filter(([, t]) => t.length);
}
async function renderAdmin() {
  const root = $('#view-admin');
  if (!adStaff()) { root.innerHTML = ''; return go('home'); }
  if (!TABS().some(([k]) => k === AD.tab)) AD.tab = (TABS()[0] || ['overview'])[0];
  root.innerHTML = `
    <div class="ad">
      <aside class="ad-side">
        <div class="ad-who">${avatarHtml(CM.me, 40)}<div><b>${nameHtml(CM.me)}</b><span>${adOwner() ? A('لوحة التحكم', 'Control panel') : A('لوحة الإدارة', 'Staff panel')}</span></div></div>
        <nav class="ad-nav">${adNavGroups().map(([g, tabs]) => `${g ? `<div class="ad-ng">${g}</div>` : ''}${tabs.map(([k, l]) => `<button class="${AD.tab === k ? 'on' : ''}" data-adt="${k}" title="${esc(l)}">${ICA[k]}<span>${l}</span>${k === 'reports' ? '<i id="ad-rn" hidden></i>' : k === 'tickets' ? '<i id="ad-tn" hidden></i>' : k === 'verify' ? '<i id="ad-vn" hidden></i>' : ''}</button>`).join('')}`).join('')}</nav>
      </aside>
      <section class="ad-main" id="ad-main"><div class="cm-load"><div class="spin"></div></div></section>
    </div>`;
  $$('[data-adt]', root).forEach((b) => (b.onclick = () => { AD.tab = b.dataset.adt; $$('[data-adt]', root).forEach((x) => x.classList.toggle('on', x === b)); adShow(); }));
  adShow();
  if (adCan('view_stats')) sapi('stats').then((s) => adBadge(s.totals.openReports)).catch(() => {});
  if (adCan('verify_users')) sapi('verify').then((r) => { const b = $('#ad-vn'); if (b) { b.hidden = !r.list.length; b.textContent = r.list.length; } }).catch(() => {});
  if (adCan('manage_tickets')) sapi('tickets?status=open').then((r) => { const b = $('#ad-tn'); if (b) { b.hidden = !r.counts.open; b.textContent = r.counts.open; } }).catch(() => {});
}
function adBadge(n) { const b = $('#ad-rn'); if (b) { b.hidden = !n; b.textContent = n; } }
function adHead(title, sub, right = '') { return `<header class="ad-h"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${right}</header>`; }
async function adShow() {
  const main = $('#ad-main'); if (!main) return;
  // tickets get the whole width: the panel's menu folds to icons
  const ad = $('.ad'); if (ad) ad.classList.toggle('ad-wide', AD.tab === 'tickets');
  const vw = $('#view-admin'); if (vw) vw.classList.toggle('wide', AD.tab === 'tickets');
  // every page draws into a box of its own: if you pick another page before this one has loaded,
  // the late answer lands in a box that is no longer shown (it never covers the page you picked)
  const el = document.createElement('div'); el.className = 'ad-box'; el.innerHTML = `<div class="cm-load"><div class="spin"></div></div>`;
  main.replaceChildren(el);
  for (let n = main.parentElement; n; n = n.parentElement) if (n.scrollTop) n.scrollTop = 0; // a new page starts at its top
  try { await ({ overview: adOverview, tickets: adTickets, reports: adReports, users: adUsers, levels: adLevels, pro: adPro, clips: adClips, bans: adBans, community: adCommunity, updates: adUpdates, links: adLinks, logs: adAuditLog, crashes: adCrashes, verify: adVerify })[AD.tab](el); }
  catch (e) { if (!el.isConnected) return; el.innerHTML = `<div class="cm-empty"><h3>${A('تعذّر التحميل', 'Could not load')}</h3><p>${esc(friendly(e.message))}</p><button class="btn" id="ad-retry">${t('retry') || 'Retry'}</button></div>`; $('#ad-retry').onclick = adShow; }
  if (el.isConnected) pop(el);
}

// ---------- overview ----------
async function adOverview(el) {
  const [s, o] = await Promise.all([sapiKept('stats') || sapi('stats'), AD.ostats && Date.now() - AD.ostats.t < 60e3 ? AD.ostats.r : oapi('stats').then((r) => ((AD.ostats = { t: Date.now(), r }), r)).catch(() => null)]);
  if (!el.isConnected) return;
  const t0 = s.totals; adBadge(t0.openReports);
  const dayAt = (st) => (i) => new Date(st + i * 864e5).toLocaleDateString(S.settings.language === 'en' ? 'en-GB' : 'ar-EG-u-nu-latn', { day: 'numeric', month: 'short' });
  const chart = (a, label, st = s.start, total) => { const day = dayAt(st), mx = Math.max(1, ...a), sum = total ?? a.reduce((x, y) => x + y, 0);
    return `<div class="ad-card ad-chart"><div class="ad-ch-h"><span>${label}</span><b class="num">${nfmt(sum)}</b></div><div class="ad-bars">${a.map((n, i) => `<i style="--h:${Math.max(3, (n / mx) * 100)}%" class="${n ? '' : 'z'}"><em>${day(i)} · ${n}</em></i>`).join('')}</div><div class="ad-ch-f"><span>${day(0)}</span><span>${day(13)}</span></div></div>`; };
  const pct = Math.min(100, (t0.bytes / t0.capBytes) * 100);
  const kpi = (k, v, sub) => `<div class="ad-card ad-kpi"><span>${k}</span><b class="num">${v}</b>${sub ? `<em>${sub}</em>` : ''}</div>`;
  el.innerHTML = adHead(A('نظرة عامة', 'Overview'), A('المجتمع في آخر 14 يومًا', 'The community over the last 14 days')) + `
    <div class="ad-kpis">
      ${kpi(A('الحسابات', 'Accounts'), nfmt(t0.users), t0.banned ? `${t0.banned} ${A('محظور', 'banned')}` : '')}
      ${kpi(A('نشطون اليوم', 'Active today'), nfmt(s.activeToday ?? 0), `${nfmt(s.active7 ?? t0.signins7)} ${A('هذا الأسبوع', 'this week')} · ${nfmt(s.active30 ?? 0)} ${A('هذا الشهر', 'this month')}`)}
      ${kpi(A('رُفع اليوم', 'Posted today'), nfmt(s.postsToday ?? 0), `${nfmt(s.usersToday ?? 0)} ${A('حساب جديد اليوم', 'new accounts today')}`)}
      ${kpi(A('تذاكر مفتوحة', 'Open tickets'), nfmt(s.openTickets ?? 0), t0.openReports ? `${t0.openReports} ${A('بلاغ مفتوح', 'open reports')}` : '')}
      ${kpi(A('الفيديوهات', 'Clips'), nfmt(t0.posts), `${nfmt(t0.views)} ${A('مشاهدة', 'views')}`)}
      ${kpi(A('التفاعل', 'Engagement'), nfmt(t0.likes + t0.comments), `${nfmt(t0.likes)} ${A('إعجاب', 'likes')} · ${nfmt(t0.comments)} ${A('تعليق', 'comments')}`)}
    </div>
    <div class="ad-grid3 ad-charts">${s.dailyActive ? chart(s.dailyActive, A('لاعبون نشطون يوميًا', 'Daily active players'), s.dailyStart, s.active7) : ''}${chart(s.newPosts, A('فيديوهات منشورة يوميًا', 'Clips posted per day'))}${chart(s.newUsers, A('حسابات جديدة', 'New accounts'))}</div>
    <div class="ad-grid3">
      <div class="ad-card"><h3>${A('المساحة', 'Storage')}</h3><div class="ad-meter"><i style="width:${pct}%" class="${pct > 85 ? 'hot' : ''}"></i></div>
        <p class="ad-mt"><b class="num">${fmtSize(t0.bytes)}</b> ${A('من', 'of')} <span class="num">${fmtSize(t0.capBytes)}</span></p>
        <p class="ad-note">${A('عند الامتلاء تُحذف الفيديوهات الأقدم والأقل مشاهدة تلقائيًا.', 'When full, the oldest, least-watched clips are removed automatically.')}</p>
        ${o ? `<p class="ad-note">${A('روابط المشاركة', 'Share links')}: <b class="num">${o.clips}</b> · <span class="num">${fmtSize(o.bytes)}</span></p>` : ''}</div>
      <div class="ad-card"><h3>${A('أكثر الألعاب تسجيلًا', 'Most recorded games')}</h3><ol class="ad-rank ad-games">${(s.games2 || s.games).map((g) => `<li>${g.art && typeof gameArt === 'function' ? gameArt(g.art, 'gi') : ''}<div class="gx"><b dir="auto">${esc(g.game)}</b><span class="num">${g.n} ${A('فيديو', 'clips')}${g.players != null ? ` · ${g.players} ${A('لاعب', 'players')}` : ''}${g.wk ? ` · +${g.wk} ${A('هذا الأسبوع', 'this week')}` : ''}</span></div></li>`).join('') || `<li class="mt">${A('لا يوجد بعد', 'Nothing yet')}</li>`}</ol></div>
      <div class="ad-card"><h3>${A('أكثر استهلاكًا للمساحة', 'Using the most space')}</h3><ol class="ad-rank">${s.heavy.map((u) => `<li><b><bdi>@${esc(u.handle)}</bdi></b><span class="num">${u.posts} · ${fmtSize(u.bytes)}</span></li>`).join('') || `<li class="mt">${A('لا يوجد بعد', 'Nothing yet')}</li>`}</ol></div>
    </div>`;
}

// ---------- reports ----------
async function adReports(el) {
  const r = await sapi('reports?status=' + AD.rst), K = KIND_N();
  el.innerHTML = adHead(A('البلاغات', 'Reports'), A('«حذف» يزيل المحتوى ويغلق كل البلاغات عنه، و«تجاهل» يغلقها فقط.', '“Remove” deletes the content and closes every report about it; “Dismiss” only closes them.'),
    `<div class="cm-tabs"><button class="${AD.rst === 'open' ? 'on' : ''}" data-rst="open">${A('مفتوحة', 'Open')}</button><button class="${AD.rst === 'done' ? 'on' : ''}" data-rst="done">${A('مغلقة', 'Closed')}</button></div>`)
    + `<div class="ad-list">${r.reports.map((x) => `<div class="ad-card ad-rep">
      <div class="ad-rth" ${x.thumb ? `style="background-image:url('${esc(x.thumb)}')" data-vid="${esc(x.video)}"` : ''}>${x.thumb ? '<span class="hf-pl">' + ICO.play + '</span>' : `<span class="ad-kind">${K[x.kind]}</span>`}</div>
      <div class="ad-rb"><div class="ad-rt"><span class="ad-tag k-${x.kind}">${K[x.kind]}</span>${x.owner && x.owner.handle ? `<b data-adprof="${esc(x.owner.handle)}"><bdi>@${esc(x.owner.handle)}</bdi></b>` : ''}${x.count > 1 ? `<span class="ad-tag hot">${x.count} ${A('بلاغات', 'reports')}</span>` : ''}${x.gone ? `<span class="ad-tag">${A('محذوف', 'Removed')}</span>` : ''}</div>
        ${x.kind === 'comment' && x.comment ? `<q dir="auto">${esc(x.comment)}</q>` : ''}${x.postTitle ? `<p dir="auto">${esc(x.postTitle)}</p>` : ''}
        <em>${esc(x.reason || '—')} · ${A('من', 'by')} <bdi>@${esc(x.by || '?')}</bdi> · ${adDate(x.created, true)}</em></div>
      <div class="ad-acts">${x.status === 'open' ? `${x.kind !== 'user' && !x.gone ? `<button class="btn sm red" data-rr="${x.id}">${A('حذف', 'Remove')}</button>` : ''}${x.owner && x.owner.id && adOwner() ? `<button class="btn sm ghost danger-t" data-rb="${x.owner.id}">${A('حظر صاحبه', 'Ban owner')}</button>` : ''}<button class="btn sm ghost" data-rd="${x.id}">${A('تجاهل', 'Dismiss')}</button>` : ''}</div>
    </div>`).join('') || adEmpty(ICA.reports, AD.rst === 'open' ? A('لا توجد بلاغات مفتوحة', 'No open reports') : A('لا توجد بلاغات مغلقة', 'No closed reports'))}</div>`;
  $$('[data-rst]', el).forEach((b) => (b.onclick = () => { AD.rst = b.dataset.rst; adShow(); }));
  adBindVid(el);
  $$('[data-adprof]', el).forEach((b) => (b.onclick = () => cmProfile(b.dataset.adprof)));
  $$('[data-rr]', el).forEach((b) => (b.onclick = async () => { if (!(await adConfirm(A('حذف هذا المحتوى نهائيًا؟', 'Delete this content for good?')))) return; await sapi('reports/' + b.dataset.rr, 'POST', { action: 'remove' }); flash(A('حُذف', 'Removed')); adShow(); }));
  $$('[data-rd]', el).forEach((b) => (b.onclick = async () => { await sapi('reports/' + b.dataset.rd, 'POST', { action: 'dismiss' }); adShow(); }));
  $$('[data-rb]', el).forEach((b) => (b.onclick = async () => { const r2 = await sapi('users?q=' + encodeURIComponent(b.dataset.rb)); if (r2.users[0]) adBan(r2.users[0], adShow); }));
  sapi('stats').then((s) => adBadge(s.totals.openReports)).catch(() => {});
}
const adEmpty = (ic, txt) => `<div class="ad-empty"><span>${ic}</span><p>${txt}</p></div>`;
function adBindVid(el) { $$('[data-vid]', el).forEach((t) => (t.onclick = () => { if (!t.dataset.vid) return; t.innerHTML = `<video src="${esc(t.dataset.vid)}" controls autoplay></video>`; t.onclick = null; })); }
function adConfirm(q, yes) {
  return new Promise((res) => {
    const m = modal(`<div class="cm-confirm"><p>${esc(q)}</p><div class="row"><span class="grow"></span><button class="btn ghost" data-n>${t('cancel')}</button><button class="btn red" data-y>${yes || A('تأكيد', 'Confirm')}</button></div></div>`, { small: true, onClose: () => res(false) });
    $('[data-n]', m.el).onclick = () => m.close(); $('[data-y]', m.el).onclick = () => { res(true); m.close(); };
  });
}

// ---------- accounts ----------
async function adUsers(el) {
  el.innerHTML = adHead(A('الحسابات', 'Accounts'), A('الدخول بحساب Google أو Discord فقط، فلا توجد كلمات مرور. «إنهاء الجلسات» يخرج الحساب من كل الأجهزة.', 'Sign-in is with Google or Discord only, so there are no passwords. “Sign out everywhere” ends all of an account’s sessions.'),
    `<div class="ad-hr">${adOwner() ? `<button class="btn ghost sm" id="ad-teamperm">${ICA.key || ''}${A('صلاحيات رتبة Qumrh Team', 'Qumrh Team rank permissions')}</button>` : ''}<div class="hf-search ad-q"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/></svg><input id="ad-q" placeholder="${A('اسم، اسم مستخدم، بريد…', 'Name, username, email…')}" value="${esc(AD.q)}"></div></div>`)
    + `<div class="ad-card ad-table" id="ad-users"><div class="cm-load sm"><div class="spin"></div></div></div>`;
  let tm; $('#ad-q', el).oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { AD.q = e.target.value.trim(); adUserList(); }, 250); };
  const tp = $('#ad-teamperm', el); if (tp) tp.onclick = () => adPerms(null);
  await adUserList();
}
async function adUserList() {
  const box = $('#ad-users'); if (!box) return;
  const r = await sapi('users' + (AD.q ? '?q=' + encodeURIComponent(AD.q) : '')); AD.users = r.users; const RN = ROLE_N();
  box.innerHTML = (r.users.length ? `<div class="ad-th ad-uth"><span></span><span>${A('الحساب', 'Account')}</span><span>${A('البريد والانضمام', 'E-mail & joined')}</span><span>${A('النشاط', 'Activity')}</span><span></span></div>` : '') + r.users.map((u) => `<div class="ad-row ${u.banned ? 'banned' : ''}">
    <span data-adprof="${esc(u.handle)}">${avatarHtml(u, 40)}</span>
    <div class="ad-u"><b>${nameHtml(u)}</b><span><bdi>@${esc(u.handle)}</bdi> · ${PROV_N[u.provider] || esc(u.provider)}${u.banned ? ` · <i class="ad-tag ban">${A('محظور', 'Banned')}</i>` : ''}</span></div>
    <div class="ad-u2"><span dir="ltr">${esc(u.email || '—')}</span><span>${A('انضم', 'Joined')} ${adDate(u.created)}</span></div>
    <div class="ad-nums"><span><b class="num">${u.posts}</b>${A('فيديو', 'clips')}</span><span><b class="num">${nfmt(u.followers)}</b>${A('متابع', 'followers')}</span><span><b class="num">${fmtSize(u.bytes)}</b></span></div>
    <div class="ad-acts">${u.owner && !adOwner() ? `<span class="ad-tag own">${A('المالك', 'Owner')}</span>` : `${['edit_users', 'change_handles', 'verify_users'].some(adCan) || adOwner() ? `<button class="btn sm" data-ue="${u.id}">${A('تعديل', 'Edit')}</button>` : ''}${adOwner() && !u.owner ? `<button class="btn sm ghost" data-up="${u.id}" title="${A('الصلاحيات', 'Permissions')}">${ICA.key}${(u.perms || []).length ? `<i class="ad-pn">${u.perms.length}</i>` : ''}</button>` : adOwner() && u.owner ? '<span class="ad-kph" aria-hidden="true"></span>' : ''}<button class="btn sm ghost ad-more" data-um="${u.id}" title="${A('المزيد', 'More')}">⋯</button>`}</div>
  </div>`).join('') || adEmpty(ICA.users, A('لا توجد حسابات', 'No accounts'));
  const by = (id) => AD.users.find((u) => u.id === id);
  $$('[data-adprof]', box).forEach((b) => (b.onclick = () => cmProfile(b.dataset.adprof)));
  $$('[data-ue]', box).forEach((b) => (b.onclick = () => adEdit(by(b.dataset.ue))));
  $$('[data-up]', box).forEach((b) => (b.onclick = () => adPerms(by(b.dataset.up))));
  $$('[data-um]', box).forEach((b) => (b.onclick = (e) => adMenu(e.currentTarget, by(b.dataset.um))));
}
function adMenu(anchor, u) {
  $('#ad-menu')?.remove();
  const m = document.createElement('div'); m.id = 'ad-menu'; m.className = 'ad-menu';
  const own = u.owner && !adOwner();
  m.innerHTML = `${adCan('manage_posts') ? `<button data-a="clips">${ICA.clips}${A('فيديوهاته', 'Their clips')}</button>` : ''}<button data-a="prof">${ICA.users}${A('فتح الملف الشخصي', 'Open profile')}</button>${adOwner() ? `<button data-a="pro"><span class="pgem t-clip" style="margin-inline-end:8px">${PRO_GEM}</span>${A('Qumrh Pro هدية', 'Gift Qumrh Pro')}</button>` : ''}${adOwner() ? `<button data-a="lv">${ICA.levels}${A('المستوى والإنجازات', 'Level & achievements')}</button>` : ''}${adOwner() && u.id !== CM.me.id ? `<button data-a="rcode">${ICA.links}${A('كود استرجاع لمرة واحدة', 'One-time recovery code')}</button>` : ''}${adCan('signout_users') && !own ? `<button data-a="out">${ICA.links}${A('إنهاء الجلسات', 'Sign out everywhere')}</button>` : ''}
    ${own ? '' : `<hr>${adCan('ban_users') ? (u.banned ? `<button data-a="unban">${ICA.bans}${A('إلغاء الحظر', 'Unban')}</button>` : `<button class="dg" data-a="ban">${ICA.bans}${A('حظر', 'Ban')}</button>`) : ''}${adCan('delete_users') ? `<button class="dg" data-a="del">${'<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>'}${A('حذف الحساب', 'Delete account')}</button>` : ''}`}`;
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect(); m.style.top = Math.min(innerHeight - m.offsetHeight - 10, r.bottom + 6) + 'px'; m.style.left = Math.max(10, Math.min(innerWidth - m.offsetWidth - 10, r.right - m.offsetWidth)) + 'px';
  const close = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('pointerdown', close, true); } };
  setTimeout(() => document.addEventListener('pointerdown', close, true), 0);
  $$('[data-a]', m).forEach((b) => (b.onclick = async () => {
    m.remove(); const a = b.dataset.a;
    if (a === 'clips') return adUserClips(u);
    if (a === 'pro') return adGiftPro(u);
    if (a === 'lv') return adBadges(u);
    if (a === 'prof') return cmProfile(u.handle);
    if (a === 'out') { if (await adConfirm(A(`إخراج @${u.handle} من كل الأجهزة؟`, `Sign @${u.handle} out everywhere?`))) { await sapi(`users/${u.id}/signout`, 'POST'); flash(A('تم', 'Done')); } return; }
    if (a === 'rcode') { if (await adConfirm(A(`إنشاء كود استرجاع لحساب @${u.handle}؟ من معه الكود يستطيع تغيير كلمة المرور والدخول. أرسله لصاحب الحساب فقط بعد أن تتأكد منه. يعمل لمدة يوم.`, `Make a recovery code for @${u.handle}? Whoever has it can set a new password and get in. Send it only to the account’s owner, once you are sure who it is. It works for a day.`))) { const r = await sapi(`users/${u.id}/reset`, 'POST'); call('share:copyText', r.code); flash(A(`نُسخ الكود: ${r.code}`, `Copied: ${r.code}`), 9000); } return; }
    if (a === 'ban') return adBan(u, adUserList);
    if (a === 'unban') { await sapi(`users/${u.id}/ban`, 'DELETE'); flash(A('أُلغي الحظر', 'Unbanned')); return adUserList(); }
    if (a === 'del') { if (await adConfirm(A(`حذف حساب @${u.handle} نهائيًا مع كل فيديوهاته وتعليقاته؟`, `Delete @${u.handle} with all their clips and comments?`), A('حذف', 'Delete'))) { await sapi('users/' + u.id, 'DELETE'); flash(A('حُذف الحساب', 'Account deleted')); adUserList(); } }
  }));
}
// 1.3.9: the owner gives Qumrh Pro for any time, or switches it off for anyone (even a Store subscriber) — the player's app
// hears it within seconds
async function adGiftPro(u, after) {
  let cur = {}; try { cur = await sapi(`users/${u.id}/pro`); } catch {}
  const when = (t) => new Date(t).toLocaleDateString(S.settings && S.settings.language === 'en' ? 'en-GB' : 'ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
  const SRC = { store: A('اشتراك من المتجر', 'Store subscription'), play: A('اشتراك من Google Play', 'Google Play subscription'), apple: A('اشتراك من App Store', 'App Store subscription'), gift: A('هدية', 'gift'), code: A('كود', 'code') };
  const m = modal(`<div class="adp-gift"><h3>Qumrh Pro · @${esc(u.handle)}</h3>
    <p class="hint">${cur.off ? A('Pro متوقف على هذا الحساب (يدويًا).', 'Pro is switched off for this account (by you).') : cur.active ? A(`لديه Pro حتى ${when(cur.until)}`, `Has Pro until ${when(cur.until)}`) + (SRC[cur.src] ? ` · ${SRC[cur.src]}` : '') : A('ليس مشتركًا في Pro الآن.', 'Not Pro right now.')}</p>
    <div class="adp-lbl">${A('أضف', 'Add')}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap">${[1, 7, 30, 90, 365].map((d) => `<button class="btn sm" data-d="${d}">+${d} ${A(d === 1 ? 'يوم' : 'يوم', d === 1 ? 'day' : 'days')}</button>`).join('')}<button class="btn sm brass" id="gp-life">${A('مدى الحياة', 'For life')}</button></div>
    <div class="adp-lbl">${A('أو مدة يدوية', 'Or your own length')}</div>
    <div class="row" style="gap:6px"><input class="adp-in" id="gp-n" type="number" min="1" max="3650" value="14"><select class="adp-in" id="gp-u"><option value="1">${A('يوم', 'days')}</option><option value="0.0416667">${A('ساعة', 'hours')}</option><option value="30">${A('شهر', 'months')}</option></select><button class="btn sm brass" id="gp-go">${A('فعّل', 'Give')}</button></div>
    <div class="row" style="margin-top:16px;gap:8px;flex-wrap:wrap">${cur.off ? `<button class="btn ghost" id="gp-rm">${A('ألغِ المنع', 'Lift the block')}</button>` : cur.active ? `<button class="btn ghost danger" id="gp-rm">${A('أزل Pro', 'Remove Pro')}</button>` : ''}${cur.off ? '' : `<button class="btn ghost danger" id="gp-off">${A('امنعه من Pro', 'Block Pro')}</button>`}<span class="grow"></span><button class="btn ghost" data-close>${A('إغلاق', 'Close')}</button></div>
    <p class="hint" style="margin-top:8px">${A('«أزل Pro» يعيده حسابًا مجانيًا عاديًا: يستطيع أن يشترك من المتجر أو يستخدم كودًا. «امنعه من Pro» يزيله فورًا حتى لو كان لديه اشتراك من المتجر، ولا يعود بكود ولا من المتجر حتى تمنحه Pro مرة أخرى بنفسك.', '“Remove Pro” makes it a normal free account again: they can subscribe in the Store or use a code. “Block Pro” takes it away at once even from a Store subscriber, and neither a code nor the Store brings it back until you give Pro again yourself.')}</p></div>`, { small: true });
  const done = (r) => { m.close(); flash(r.active ? (r.until >= Date.UTC(9000, 0, 1) ? A('تم: Pro مدى الحياة', 'Done: Pro for life') : A(`تم: Pro حتى ${when(r.until)}`, `Done: Pro until ${when(r.until)}`)) : A('أُوقف Pro على الحساب', 'Pro switched off'), 3000); if (after) after(); };
  const fail = (e) => flash(friendly(e.message), 3000, { kind: 'err' });
  $$('[data-d]', m.el).forEach((b) => (b.onclick = () => sapi(`users/${u.id}/pro`, 'POST', { days: Number(b.dataset.d) }).then(done, fail)));
  $('#gp-life', m.el).onclick = () => sapi(`users/${u.id}/pro`, 'POST', { life: true }).then(done, fail);
  $('#gp-go', m.el).onclick = () => { const d = Number($('#gp-n', m.el).value) * Number($('#gp-u', m.el).value); if (!(d > 0)) return; sapi(`users/${u.id}/pro`, 'POST', { days: Math.round(d * 1000) / 1000 }).then(done, fail); };
  if ($('#gp-rm', m.el)) $('#gp-rm', m.el).onclick = async () => { if (cur.off || await adConfirm(A(`إزالة Pro من @${u.handle} الآن؟ يعود حسابًا مجانيًا ويستطيع الاشتراك أو استخدام كود.`, `Remove Pro from @${u.handle} now? They become a free account and can subscribe or use a code.`), A('أزل', 'Remove'))) sapi(`users/${u.id}/pro`, 'POST', { remove: true }).then((r) => { m.close(); flash(cur.off ? A('أُلغي المنع', 'Block lifted') : A('أُزيل Pro', 'Pro removed'), 3000); if (after) after(); }, fail); };
  if ($('#gp-off', m.el)) $('#gp-off', m.el).onclick = async () => { if (await adConfirm(A(`إيقاف Pro على @${u.handle} الآن؟`, `Switch Pro off for @${u.handle} now?`), A('إيقاف', 'Switch off'))) sapi(`users/${u.id}/pro`, 'POST', { off: true }).then(done, fail); };
}

// ---------- Qumrh Pro (owner): who has it, give / take it, and codes ----------
async function adPro(el) {
  el.innerHTML = adHead('Qumrh Pro', A('امنح Pro لأي حساب أو أوقفه في أي وقت، وأنشئ أكوادًا بالمدة التي تحددها. يصل أي تغيير إلى تطبيق الشخص خلال ثوانٍ.', 'Give Pro to any account or switch it off at any time, and make codes for any length. Every change reaches the player\'s app within seconds.'))
    + `<div class="adp-stats" id="adp-st"></div>
    <div class="adp-grid">
      <section class="ad-card"><h3>${A('إنشاء أكواد', 'Make codes')}</h3>
        <div class="adp-form">
          <label><span>${A('مدة Pro', 'Pro length')}</span><div class="row" style="gap:6px"><input class="adp-in" id="pc-n" type="number" min="1" value="30"><select class="adp-in" id="pc-u"><option value="1">${A('يوم', 'days')}</option><option value="0.0416667">${A('ساعة', 'hours')}</option><option value="30">${A('شهر', 'months')}</option><option value="365">${A('سنة', 'years')}</option><option value="life">${A('مدى الحياة', 'Lifetime')}</option></select></div></label>
          <label><span>${A('عدد مرات تفعيل كل كود', 'Uses per code')}</span><input class="adp-in" id="pc-uses" type="number" min="0" value="1"><em>${A('0 = بلا حد', '0 = no limit')}</em></label>
          <label><span>${A('عدد الأكواد', 'How many codes')}</span><input class="adp-in" id="pc-c" type="number" min="1" max="200" value="1"></label>
          <label><span>${A('صالح حتى (اختياري)', 'Usable until (optional)')}</span><input class="adp-in" id="pc-exp" type="date"></label>
          <label><span>${A('كود من اختيارك (اختياري)', 'Your own code (optional)')}</span><input class="adp-in mono" id="pc-code" maxlength="32" placeholder="QUMRH2026" dir="auto"><em>${A('أي شيء تريده، حتى حرف واحد (لكود واحد)', 'Anything you like, even one letter (one code)')}</em></label>
          <label><span>${A('ملاحظة (لك فقط)', 'Note (only for you)')}</span><input class="adp-in" id="pc-note" maxlength="80" placeholder="${A('مثلًا: مسابقة ديسكورد', 'e.g. Discord giveaway')}"></label>
        </div>
        <div class="row"><span class="grow"></span><button class="btn brass" id="pc-make">${A('إنشاء الأكواد', 'Make codes')}</button></div>
        <div id="pc-made"></div></section>
      <div class="adp-col">
      <section class="ad-card"><h3>${A('منح Pro لحساب أو إيقافه', 'Give or switch off Pro for an account')}</h3>
        <div class="hf-search ad-q"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/></svg><input id="adp-q" placeholder="${A('اسم، اسم مستخدم، بريد…', 'Name, username, email…')}"></div>
        <div id="adp-users" class="adp-users"><p class="hint">${A('ابحث عن الحساب.', 'Search for the account.')}</p></div></section>
      <section class="ad-card"><h3>${A('إطار «من الأوائل» للمشتركين الجدد', 'The «Early one» frame for new members')}</h3>
        <p class="hint">${A('كل من يشترك في Pro لأول مرة (أو يعود بعد توقف اشتراكه) يحصل على إطار «من الأوائل» ويبقى معه دائمًا، حتى لو انتهى Pro. أوقفها عندما تريد أن تبقى الميزة لمن اشتركوا في هذه الفترة فقط.', 'Anyone who starts Pro (or comes back after it stopped) gets the «Early one» frame and keeps it for good, even if Pro ends. Switch it off when you want it to stay with those who joined so far.')}</p>
        <label class="adp-sw"><input type="checkbox" id="adp-early"><span>${A('امنحه للمشتركين الجدد', 'Give it to new members')}</span></label></section>
      </div>
    </div>
    <section class="ad-card ad-table" style="margin-top:14px"><h3 style="padding:0 0 6px">${A('الأكواد', 'Codes')}</h3><div id="pc-list"><div class="cm-load sm"><div class="spin"></div></div></div></section>`;
  const days = (n, u) => Math.round(Number(n) * Number(u) * 1000) / 1000;
  const dur = (d) => d < 0 ? A('مدى الحياة', 'Lifetime') : d < 1 ? `${Math.round(d * 24)} ${A('ساعة', 'h')}` : `${Math.round(d * 10) / 10} ${A('يوم', 'days')}`;
  const paintList = async () => {
    const box = $('#pc-list'); if (!box) return;
    let r; try { r = await sapi('pro/codes'); } catch (e) { box.innerHTML = `<p class="hint">${esc(e.message)}</p>`; return; }
    $('#adp-st').innerHTML = [[A('مشتركو Pro الآن', 'Pro right now'), r.pro.all], [A('من المتجر', 'From the Store'), r.pro.store], [A('هدايا', 'Gifts'), r.pro.gift], [A('بأكواد', 'By codes'), r.pro.code]].map(([l, n]) => `<div class="ad-card adp-st"><b class="num">${n}</b><span>${l}</span></div>`).join('');
    box.innerHTML = r.codes.length ? `<div class="adp-tr adp-th"><span>${A('الكود', 'Code')}</span><span>${A('المدة', 'Length')}</span><span>${A('التفعيلات', 'Used')}</span><span>${A('آخر استخدام', 'Last used')}</span><span>${A('صالح حتى', 'Until')}</span><span>${A('ملاحظة', 'Note')}</span><span></span></div>` + r.codes.map((c) => {
      const left = !c.active ? A('متوقف', 'Off') : c.expires && c.expires < Date.now() ? A('انتهى', 'Expired') : c.uses > 0 && c.used >= c.uses ? A('انتهت', 'Used up') : '';
      return `<div class="adp-tr ${left ? 'dead' : ''}"><span class="mono adp-code" dir="ltr">${esc(c.code)}</span><span>${dur(c.days)}</span><span class="num">${c.used} / ${c.uses > 0 ? c.uses : '∞'}</span><span>${c.last ? adDate(c.last, true) : '—'}</span><span>${c.expires ? adDate(c.expires) : '—'}</span><span dir="auto">${esc(c.note || '')}${left ? ` <i class="ad-tag">${left}</i>` : ''}</span>
        <span class="adp-acts"><button class="btn sm ghost" data-cc="${esc(c.code)}">${A('انسخ', 'Copy')}</button>${c.used ? `<button class="btn sm ghost" data-cw="${esc(c.code)}">${A('من استخدمه', 'Who used it')}</button>` : ''}${c.active ? `<button class="btn sm ghost danger" data-cx="${esc(c.code)}">${A('أوقفه', 'Switch off')}</button>` : ''}</span></div>`;
    }).join('') : adEmpty(ICA.pro, A('لا توجد أكواد بعد', 'No codes yet'));
    $$('[data-cc]', box).forEach((b) => (b.onclick = () => { call('share:copyText', b.dataset.cc); flash(A('تم النسخ', 'Copied'), 1500); }));
    $$('[data-cx]', box).forEach((b) => (b.onclick = async () => { if (await adConfirm(A(`توقّف الكود ${b.dataset.cx}؟ من فعّلوه من قبل يبقون في Pro.`, `Switch off ${b.dataset.cx}? People who already used it keep their Pro.`), A('أوقفه', 'Switch off'))) { await sapi('pro/codes/' + encodeURIComponent(b.dataset.cx), 'DELETE'); paintList(); } }));
    $$('[data-cw]', box).forEach((b) => (b.onclick = async () => {
      const w = await sapi('pro/codes/' + encodeURIComponent(b.dataset.cw)).catch(() => ({ users: [] }));
      // 1.3.11: who used it, exactly when, and one click to their profile
      const mm = modal(`<div class="adp-wh"><h3 dir="auto" class="mono">${esc(b.dataset.cw)}</h3><p class="hint">${A(`${w.users.length} حساب استخدموا هذا الكود`, `${w.users.length} account(s) used this code`)}</p><div class="adp-who">${w.users.map((u) => `<button type="button" class="adp-u adp-ul" data-hd="${esc(u.handle || '')}">${avatarHtml(u, 36)}<div><b>${u.handle ? nameHtml({ ...u, pro: false }) : esc('?')}</b><span><bdi>@${esc(u.handle || A('حساب محذوف', 'deleted account'))}</bdi></span></div><span class="grow"></span><span class="adp-when"><b>${adDate(u.created, true)}</b><em>${typeof ago === 'function' ? ago(u.created) : ''}</em></span><i class="adp-go">›</i></button>`).join('') || `<p class="hint">—</p>`}</div><div class="row"><span class="grow"></span><button class="btn ghost" data-close>${A('إغلاق', 'Close')}</button></div></div>`);
      $$('[data-hd]', mm.el).forEach((x) => (x.onclick = () => { if (!x.dataset.hd) return; mm.close(); go('home'); setTimeout(() => cmProfile(x.dataset.hd), 200); }));
    }));
  };
  $('#pc-make').onclick = async (e) => {
    const b = e.currentTarget, exp = $('#pc-exp').value ? new Date($('#pc-exp').value + 'T23:59:59').getTime() : 0;
    const body = { days: $('#pc-u').value === 'life' ? -1 : days($('#pc-n').value, $('#pc-u').value), uses: Number($('#pc-uses').value), count: Number($('#pc-c').value) || 1, expires: exp, note: $('#pc-note').value.trim(), code: $('#pc-code').value.trim() };
    if (!(body.days > 0) && body.days !== -1) return flash(A('اكتب المدة', 'Enter the length'), 2000, { kind: 'err' });
    b.disabled = true;
    try {
      const r = await sapi('pro/codes', 'POST', body);
      $('#pc-made').innerHTML = `<div class="adp-made"><div class="adp-made-h"><b>${A(`تم إنشاء ${r.codes.length} كود`, `${r.codes.length} code(s) made`)}</b><button class="btn sm" id="pc-all">${A('انسخها كلها', 'Copy all')}</button></div><pre dir="ltr">${r.codes.map(esc).join('\n')}</pre></div>`;
      $('#pc-all').onclick = () => { call('share:copyText', r.codes.join('\n')); flash(A('تم النسخ', 'Copied'), 1500); };
      $('#pc-code').value = ''; paintList();
    } catch (er) { flash(/code exists/.test(er.message) ? A('هذا الكود موجود من قبل', 'That code already exists') : /bad code/.test(er.message) ? A('يجب أن يتكوّن الكود من 6 حروف أو أرقام على الأقل، ولكود واحد فقط', 'A code needs at least 6 letters/numbers, and only for one code') : friendly(er.message), 3000, { kind: 'err' }); }
    b.disabled = false;
  };
  let tm; $('#adp-q').oninput = (e) => { clearTimeout(tm); const q = e.target.value.trim(); tm = setTimeout(async () => {
    const box = $('#adp-users'); if (!box) return; if (!q) { box.innerHTML = ''; return; }
    const r = await sapi('users?q=' + encodeURIComponent(q)).catch(() => ({ users: [] }));
    box.innerHTML = r.users.slice(0, 8).map((u) => `<div class="adp-u">${avatarHtml(u, 34)}<div><b>${nameHtml(u)}</b><span><bdi>@${esc(u.handle)}</bdi></span></div><span class="grow"></span><button class="btn sm" data-gp="${u.id}">Pro…</button></div>`).join('') || `<p class="hint">${A('لا يوجد حساب بهذا الاسم', 'No account matches')}</p>`;
    $$('[data-gp]', box).forEach((b) => (b.onclick = () => adGiftPro(r.users.find((x) => x.id === b.dataset.gp), paintList)));
  }, 250); };
  paintList();
  // the «Early one» switch
  sapi('pro/early').then((r) => { const c = $('#adp-early'); if (!c) return; c.checked = !!r.on; c.onchange = () => sapi('pro/early', 'POST', { on: c.checked }).then((x) => flash(x.on ? A('سيحصل المشتركون الجدد على الإطار', 'New members get the frame') : A('توقف الإطار للمشتركين الجدد', 'The frame stopped for new members'), 2500)).catch((e) => flash(friendly(e.message), 3000, { kind: 'err' })); }).catch(() => {});
}
// ---------- 1.3.11 levels & achievements (owner): your own in one click, and anyone's level, achievements and trophies ----------
async function adLevels(el) {
  el.innerHTML = adHead(A('المستويات والإنجازات', 'Levels & achievements'), A('غيّر مستوى أي حساب، وامنحه أي إنجاز أو تروفي أو أزله منه. ما تزيله لا يعود تلقائيًا بعد ذلك.', 'Change any account’s level, and give or take away any achievement or trophy. What you take away does not come back by itself.'))
    + `<section class="ad-card adl-me" id="adl-me"><div class="cm-load sm"><div class="spin"></div></div></section>
    <section class="ad-card"><h3>${A('أي حساب', 'Any account')}</h3>
      <div class="hf-search ad-q"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/></svg><input id="adl-q" placeholder="${A('اسم، اسم مستخدم، بريد…', 'Name, username, email…')}"></div>
      <div id="adl-users" class="adp-users adl-users"></div></section>`;
  const me = CM.me || {};
  const paintMe = async () => {
    const box = $('#adl-me'); if (!box) return;
    let r; try { r = await sapi(`users/${me.id}/badges`); } catch (e) { box.innerHTML = `<p class="hint">${esc(friendly(e.message))}</p>`; return; }
    const ga = r.ach.filter((x) => x.got).length + r.seasons.filter((x) => x.got).length, gt = r.trophies.filter((x) => x.got).length;
    box.innerHTML = `<div class="adl-mh">${avatarHtml(me, 52)}<div class="adl-mt"><b>${nameHtml(me)}</b><span>${A('حسابك', 'Your account')}</span></div>
      <div class="adl-sum"><span>${lvBadge(r.level.level, 40)}<em>${A('المستوى', 'Level')} <b class="num">${r.level.level}</b></em></span>
        <span>${gemHtml(r.proTier || 'rec', 'lg')}<em>${r.proTier ? tierName(r.proTier) : A('حسب المدة', 'By time')}</em></span>
        <span>${achMedal('first_post', 'gold', 40, !ga)}<em class="num">${ga} / ${r.ach.length + r.seasons.length}</em></span>
        <span>${trophyIcon(500, 40, !gt)}<em class="num">${gt} / ${r.trophies.length}</em></span></div></div>
      <div class="adl-acts"><button class="btn brass" id="adl-max">${ICA.levels}${A('امنحني الحد الأقصى في كل شيء', 'Max everything for me')}</button><button class="btn ghost" id="adl-ed">${A('تعديل مفصّل', 'Edit in detail')}</button>
        ${r.level.level !== r.realLv || r.proTier ? `<span class="grow"></span><button class="btn ghost sm" id="adl-real">${A(`العودة إلى مستواك الحقيقي (${r.realLv})`, `Back to your real level (${r.realLv})`)}</button>` : ''}</div>
      <p class="hint">${A('«الحد الأقصى»: مستوى 999، وكل الإنجازات والتروفيهات، وعلامة Pro «خالد». يبقى مستواك الحقيقي محفوظًا ويمكنك العودة إليه.', '“Max”: level 999, every achievement and trophy, and the «Timeless» Pro mark. Your real level is kept and you can go back to it.')}</p>`;
    $('#adl-max', box).onclick = async (e) => { e.currentTarget.disabled = true; try { await sapi(`users/${me.id}/badges`, 'POST', { max: true }); flash(A('تم، لديك الحد الأقصى في كل شيء', 'Done — you have the top of everything'), 3000); adMeChanged(); paintMe(); } catch (er) { flash(friendly(er.message), 3000, { kind: 'err' }); } };
    $('#adl-ed', box).onclick = () => adBadges(me, paintMe);
    if ($('#adl-real', box)) $('#adl-real', box).onclick = async () => { try { await sapi(`users/${me.id}/badges`, 'POST', { lv: r.realLv, proTier: '' }); flash(A('عدت إلى مستواك الحقيقي', 'Back to your real level'), 2500); adMeChanged(); paintMe(); } catch (er) { flash(friendly(er.message), 3000, { kind: 'err' }); } };
  };
  paintMe();
  let tm; $('#adl-q', el).oninput = (e) => { clearTimeout(tm); const q = e.target.value.trim(); tm = setTimeout(async () => {
    const box = $('#adl-users'); if (!box) return; if (!q) { box.innerHTML = ''; return; }
    const r = await sapi('users?q=' + encodeURIComponent(q)).catch(() => ({ users: [] }));
    box.innerHTML = r.users.slice(0, 10).map((u) => `<button type="button" class="adp-u adp-ul" data-lu="${u.id}">${avatarHtml(u, 36)}<div><b>${nameHtml(u)}</b><span><bdi>@${esc(u.handle)}</bdi></span></div><span class="grow"></span><span class="adl-go">${A('تعديل', 'Edit')} ›</span></button>`).join('') || `<p class="hint">${A('لا يوجد حساب بهذا الاسم', 'No account matches')}</p>`;
    $$('[data-lu]', box).forEach((b) => (b.onclick = () => adBadges(r.users.find((x) => x.id === b.dataset.lu))));
  }, 250); };
}
// after the owner changes their own badges: reload who they are so the profile and the top bar follow at once
function adMeChanged() { if (typeof cmLoadMe === 'function') cmLoadMe().catch(() => {}); if (typeof proLoad === 'function') proLoad(true).catch(() => {}); }
/** One account's level, achievements and trophies: click to give or take away, then save. */
async function adBadges(u, after) {
  let r; try { r = await sapi(`users/${u.id}/badges`); } catch (e) { return flash(friendly(e.message), 3000, { kind: 'err' }); }
  const A2 = new Set([...r.ach, ...r.seasons].filter((x) => x.got).map((x) => x.id)), T2 = new Set(r.trophies.filter((x) => x.got).map((x) => x.level));
  const tile = (key, kind, icon, name, on) => `<button type="button" class="adl-t ${on ? 'on' : ''}" data-${kind}="${esc(String(key))}" title="${esc(name)}">${icon}<span>${esc(name)}</span><i>✓</i></button>`;
  const m = modal(`<div class="adl-m"><div class="adl-mh">${avatarHtml(u, 44)}<div class="adl-mt"><b>${nameHtml(u)}</b><span><bdi>@${esc(u.handle)}</bdi></span></div><span class="grow"></span><span id="adl-lvb">${lvBadge(r.level.level, 44)}</span></div>
    <div class="adl-row"><label><span>${A('المستوى', 'Level')}</span><div class="row" style="gap:6px"><input class="adp-in" id="adl-lv" type="number" min="1" max="999" value="${r.level.level}"><button class="btn sm ghost" data-step="-1">−1</button><button class="btn sm ghost" data-step="1">+1</button><button class="btn sm ghost" data-step="10">+10</button><button class="btn sm ghost" data-step="999">999</button></div>
      <em>${r.own ? A(`مستواك الحقيقي ${r.realLv} يبقى محفوظًا`, `Your real level ${r.realLv} stays kept`) : A(`تبدأ النقاط من بداية المستوى (${nfmt(r.level.xp)} نقطة الآن)`, `Points start at the beginning of the level (${nfmt(r.level.xp)} now)`)}</em></label>
      ${r.own ? `<label><span>${A('علامة Pro', 'Pro mark')}</span><select class="adp-in" id="adl-tier"><option value="">${A('حسب مدة الاشتراك', 'By time on Pro')}</option>${r.tiers.map((k) => `<option value="${k}" ${r.proTier === k ? 'selected' : ''}>${tierName(k)}</option>`).join('')}</select></label>` : ''}</div>
    <div class="adl-hd"><b>${A('الإنجازات', 'Achievements')} <span class="num" id="adl-an"></span></b><span class="grow"></span><button class="btn sm ghost" data-all="a">${A('الكل', 'All')}</button><button class="btn sm ghost" data-none="a">${A('لا شيء', 'None')}</button></div>
    <div class="adl-g">${r.ach.map((x) => tile(x.id, 'a', achMedal(x.id, x.tier, 40), achName(x.id), x.got)).join('')}${r.seasons.map((x) => tile(x.id, 'a', achMedal(x.id, 'legend', 40), achName(x.id), x.got)).join('')}</div>
    <div class="adl-hd"><b>${A('التروفيهات', 'Trophies')} <span class="num" id="adl-tn"></span></b><span class="hint">${A(`${r.clips} لقطة منشورة`, `${r.clips} clips posted`)}</span><span class="grow"></span><button class="btn sm ghost" data-all="t">${A('الكل', 'All')}</button><button class="btn sm ghost" data-none="t">${A('لا شيء', 'None')}</button></div>
    <div class="adl-g tr">${r.trophies.map((x) => tile(x.level, 't', trophyIcon(x.level, 40), trophyName(x.level), x.got)).join('')}</div>
    <div class="row adl-f"><button class="btn ghost" id="adl-mx">${A('الحد الأقصى في كل شيء', 'Max everything')}</button><span class="grow"></span><button class="btn ghost" data-close>${A('إلغاء', 'Cancel')}</button><button class="btn brass" id="adl-save">${A('احفظ', 'Save')}</button></div></div>`);
  m.el.classList.add('adl-modal');
  const paint = () => {
    $$('[data-a]', m.el).forEach((b) => b.classList.toggle('on', A2.has(b.dataset.a))); $$('[data-t]', m.el).forEach((b) => b.classList.toggle('on', T2.has(Number(b.dataset.t))));
    $('#adl-an', m.el).textContent = `${A2.size} / ${r.ach.length + r.seasons.length}`; $('#adl-tn', m.el).textContent = `${T2.size} / ${r.trophies.length}`;
    const v = Math.max(1, Math.min(999, Math.floor(Number($('#adl-lv', m.el).value) || 1))); $('#adl-lvb', m.el).innerHTML = lvBadge(v, 44);
  };
  $$('[data-a]', m.el).forEach((b) => (b.onclick = () => { const k = b.dataset.a; if (A2.has(k)) A2.delete(k); else A2.add(k); paint(); }));
  $$('[data-t]', m.el).forEach((b) => (b.onclick = () => { const k = Number(b.dataset.t); if (T2.has(k)) T2.delete(k); else T2.add(k); paint(); }));
  $$('[data-all]', m.el).forEach((b) => (b.onclick = () => { if (b.dataset.all === 'a') [...r.ach, ...r.seasons].forEach((x) => A2.add(x.id)); else r.trophies.forEach((x) => T2.add(x.level)); paint(); }));
  $$('[data-none]', m.el).forEach((b) => (b.onclick = () => { if (b.dataset.none === 'a') A2.clear(); else T2.clear(); paint(); }));
  $$('[data-step]', m.el).forEach((b) => (b.onclick = () => { const i = $('#adl-lv', m.el), d = Number(b.dataset.step); i.value = d === 999 ? 999 : Math.max(1, Math.min(999, (Number(i.value) || 1) + d)); paint(); }));
  $('#adl-lv', m.el).oninput = paint;
  $('#adl-mx', m.el).onclick = () => { [...r.ach, ...r.seasons].forEach((x) => A2.add(x.id)); r.trophies.forEach((x) => T2.add(x.level)); $('#adl-lv', m.el).value = 999; if ($('#adl-tier', m.el)) $('#adl-tier', m.el).value = 'timeless'; paint(); };
  $('#adl-save', m.el).onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true;
    const body = { lv: Math.max(1, Math.min(999, Math.floor(Number($('#adl-lv', m.el).value) || 1))), ach: [...A2], tr: [...T2] };
    if ($('#adl-tier', m.el)) body.proTier = $('#adl-tier', m.el).value;
    try { await sapi(`users/${u.id}/badges`, 'POST', body); m.close(); flash(A(`تم الحفظ — @${u.handle}`, `Saved — @${u.handle}`), 2500); if (r.own) adMeChanged(); if (after) after(); }
    catch (er) { b.disabled = false; flash(friendly(er.message), 3000, { kind: 'err' }); }
  };
  paint();
}
function adEdit(u) {
  const RN = ROLE_N(), d = new Date(u.created), iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const m = modal(`<div class="ad-ed">
    <div class="ad-ed-h">${avatarHtml(u, 52)}<div><b>${nameHtml(u)}</b><span><bdi>@${esc(u.handle)}</bdi> · ${PROV_N[u.provider] || esc(u.provider)}</span></div></div>
    <div class="ad-form">
      <label class="cm-fl" ${adCan('change_handles') ? '' : 'hidden'}><span>${A('اسم المستخدم', 'Username')}</span><div class="cm-at"><b>@</b><input id="ae-h" maxlength="30" value="${esc(u.handle)}" dir="auto"></div><em class="cm-hint">${A('أي شيء تريده: عربي، إنجليزي، حرف واحد أو رقم.', 'Anything you like: Arabic, English, one letter or a number.')}</em></label>
      <label class="cm-fl" ${adCan('edit_users') ? '' : 'hidden'}><span>${A('الاسم الظاهر', 'Display name')}</span><input id="ae-n" maxlength="40" value="${esc(u.name)}" dir="auto"></label>
      <label class="cm-fl" ${adCan('edit_users') && adCan('view_emails') ? '' : 'hidden'}><span>${A('البريد الإلكتروني', 'Email')}</span><input id="ae-e" maxlength="120" value="${esc(u.email)}" dir="ltr"></label>
      <label class="cm-fl" ${adCan('edit_users') ? '' : 'hidden'}><span>${A('تاريخ الانضمام', 'Joined on')}</span>${dateFields(u.created, 'ae-dt')}</label>
      <label class="cm-fl wide" ${adCan('edit_users') ? '' : 'hidden'}><span>${A('النبذة', 'Bio')}</span><input id="ae-b" maxlength="160" placeholder="${A('اتركها فارغة لعدم التغيير', 'Leave empty to keep it')}" dir="auto"></label>
    </div>
    <div class="ad-sw">
      <label class="ad-opt" ${adCan('verify_users') ? '' : 'hidden'}><input type="checkbox" id="ae-v" ${u.verified ? 'checked' : ''}><span><svg class="vb"><use href="#vb"/></svg>${A('حساب موثّق', 'Verified')}</span></label>
      <label class="ad-opt" ${adOwner() ? '' : 'hidden'}><span>${A('الشارة', 'Badge')}</span><select id="ae-r"><option value="">${A('بدون', 'None')}</option><option value="dev" ${u.role === 'dev' ? 'selected' : ''}>${RN.dev}</option><option value="team" ${u.role === 'team' ? 'selected' : ''}>${RN.team}</option></select></label>
    </div>
    ${adOwner() ? `<div class="cm-fl ad-frs"><span>${t('ad_frames')}</span><em class="cm-hint">${t('ad_frames_d')}</em><div class="ad-fr-l">${Object.keys(FRAMES).map((k) => `<label class="ad-fr ${(u.frames || []).includes(k) ? 'on' : ''}"><input type="checkbox" data-afr="${k}" ${(u.frames || []).includes(k) ? 'checked' : ''}>${avatarHtml({ ...u, frame: k }, 34)}<span>${t('fr_' + k)}</span></label>`).join('')}</div></div>` : ''}
    <div class="row ad-ed-f">${adCan('edit_users') ? `<button class="btn sm ghost" id="ae-av">${A('حذف الصورة', 'Remove picture')}</button><button class="btn sm ghost" id="ae-bn">${A('حذف الغلاف', 'Remove cover')}</button>` : ''}<span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="ae-go">${A('حفظ', 'Save')}</button></div>
  </div>`);
  m.el.classList.add('ad-modal');
  $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
  $$('[data-afr]', m.el).forEach((x) => (x.onchange = () => x.closest('.ad-fr').classList.toggle('on', x.checked)));
  const clear = (k) => async () => { await sapi('users/' + u.id, 'PATCH', { [k]: '' }); flash(A('حُذف', 'Removed')); };
  if ($('#ae-av', m.el)) { $('#ae-av', m.el).onclick = clear('avatar'); $('#ae-bn', m.el).onclick = clear('banner'); }
  $('#ae-go', m.el).onclick = async () => {
    const b = {};
    if (adCan('change_handles')) b.handle = $('#ae-h', m.el).value.trim();
    if (adCan('edit_users')) b.name = $('#ae-n', m.el).value.trim();
    if (adCan('edit_users') && adCan('view_emails')) b.email = $('#ae-e', m.el).value.trim();
    if (adCan('verify_users')) b.verified = $('#ae-v', m.el).checked;
    if (adOwner()) { b.role = $('#ae-r', m.el).value; b.frames = $$('[data-afr]', m.el).filter((x) => x.checked).map((x) => x.dataset.afr); }
    if (!adCan('edit_users')) $('#ae-b', m.el).value = '';
    if (adCan('edit_users')) { const dv = readDateFields(m.el, 'ae-dt'); if (dv === null) { flash(A('التاريخ غير صحيح', 'That date isn’t valid'), 3000); return; } const o = new Date(u.created); if (dv !== undefined && new Date(dv).toDateString() !== o.toDateString()) b.created = dv; }
    if ($('#ae-b', m.el).value.trim()) b.bio = $('#ae-b', m.el).value.trim();
    if (adCan('change_handles') && !b.handle) return flash(A('اكتب اسم مستخدم', 'Type a username'));
    try { await sapi('users/' + u.id, 'PATCH', b); m.close(); flash(A('حُفظ', 'Saved')); if (u.id === CM.me.id) await cmLoadMe(); adUserList(); }
    catch (e) { flash(/taken/.test(e.message) ? cmT('handle_taken') : friendly(e.message), 3500); }
  };
}
// ---------- permissions (owner only): like a server's roles, but account by account, apart from the badge ----------
const PERM_N = () => ({
  view_stats: [A('مشاهدة الإحصائيات', 'See the numbers'), A('صفحة نظرة عامة', 'The Overview page')],
  manage_reports: [A('إدارة البلاغات', 'Handle reports'), A('يحذف أو يتجاهل ما أُبلغ عنه', 'Remove or dismiss what was reported')],
  manage_posts: [A('إدارة الفيديوهات', 'Manage clips'), A('يعدّل ويحذف فيديوهات الناس', 'Edit and remove people’s clips')],
  manage_tickets: [A('الرد على التذاكر', 'Answer tickets'), A('التذاكر والردود الجاهزة', 'Tickets and saved replies')],
  edit_users: [A('تعديل الحسابات', 'Edit accounts'), A('الاسم والنبذة والصورة والتاريخ', 'Name, bio, picture and date')],
  change_handles: [A('تغيير أسماء المستخدمين', 'Change usernames'), A('يغيّر اسم المستخدم لأي حساب', 'Change any account’s username')],
  verify_users: [A('التوثيق', 'Verify accounts'), A('يضع العلامة الزرقاء أو يزيلها', 'Give or remove the blue check')],
  ban_users: [A('الحظر', 'Ban'), A('يحظر ويلغي الحظر', 'Ban and unban')],
  delete_users: [A('حذف الحسابات', 'Delete accounts'), A('حذف نهائي مع كل محتواه', 'For good, with everything in it')],
  signout_users: [A('إنهاء الجلسات', 'Sign people out'), A('يخرج حسابًا من كل الأجهزة', 'Sign an account out everywhere')],
  view_emails: [A('رؤية الإيميلات', 'See e-mails'), A('بريد الحسابات وأصحاب التذاكر', 'E-mails of accounts and ticket owners')],
  manage_settings: [A('الإعلانات والإشراف', 'Announcements & moderation'), A('فلتر الكلمات والإعلانات', 'The word filter and announcements')],
  view_logs: [A('مشاهدة السجل', 'See the logs'), A('كل ما حدث: دخول، تسجيل، تعديلات', 'Everything that happened: sign-ins, sign-ups, changes')],
  handle_anytime: [A('تغيير اسم مستخدمه في أي وقت', 'Change own username any time'), A('بدون انتظار 14 يومًا', 'Without the 14-day wait')],
  handle_any: [A('اسم مستخدم بأي حروف', 'Any username'), A('عربي، حرف واحد، أرقام…', 'Arabic, one letter, numbers…')],
  no_daily_limit: [A('نشر بلا حد يومي', 'No daily post limit'), A('أكثر من 15 فيديو في اليوم', 'More than 15 clips a day')],
  long_clips: [A('فيديوهات أطول', 'Longer clips'), A('ينشر حتى 3 دقائق', 'Post up to 3 minutes')],
  delete_comments: [A('حذف التعليقات', 'Delete comments'), A('يحذف أي تعليق من صفحة المقطع نفسها', 'Remove any comment right from the clip page')],
});
// u = an account, or null for the Qumrh Team rank itself (what every team member gets)
async function adPerms(u) {
  const [all, cur] = await Promise.all([sapi('perms'), sapi(u ? `users/${u.id}/perms` : 'role/team/perms')]);
  const N = PERM_N(), on = new Set(cur.perms || []), fromRole = new Set(u ? cur.rolePerms || [] : []);
  const row = (p) => {
    const locked = fromRole.has(p.key);
    return `<label class="pm-row ${locked ? 'role' : ''}"><span><b>${N[p.key] ? N[p.key][0] : p.key}</b><em>${locked ? `<i class="pm-from">${A('من رتبة Qumrh Team', 'From the Qumrh Team rank')}</i>` : N[p.key] ? N[p.key][1] : ''}</em></span><span class="tt-check"><input type="checkbox" data-pk="${p.key}" ${on.has(p.key) || locked ? 'checked' : ''} ${locked ? 'disabled' : ''}><i></i></span></label>`;
  };
  const head = u
    ? `<div class="ad-ed-h">${avatarHtml(u, 48)}<div><b>${nameHtml(u)}</b><span><bdi>@${esc(u.handle)}</bdi> · ${A('الصلاحيات', 'Permissions')}</span></div></div>`
    : `<div class="ad-ed-h"><span class="pm-rank">${ICA.key || ''}</span><div><b>${A('رتبة Qumrh Team', 'Qumrh Team rank')}</b><span>${A('صلاحيات الرتبة', 'Rank permissions')}</span></div></div>`;
  const hint = u
    ? (cur.team ? A('المعلَّم برتبة Qumrh Team يأخذه تلقائيًا من الرتبة. فعّل هنا ما تريد إضافته له وحده.', 'Ticked “From the Qumrh Team rank” comes with the rank on its own. Turn on here anything extra for this account only.')
      : A('أنت وحدك تتحكم في الصلاحيات. منفصلة عن الشارة، ولا يستطيع أحد تعديل حسابك أبدًا.', 'Only you control permissions. They are apart from the badge, and nobody can ever change your account.'))
    : A('كل من يحمل رتبة Qumrh Team يأخذ هذه الصلاحيات تلقائيًا. ويمكنك إضافة صلاحيات زيادة لكل شخص وحده من زر المفتاح بجانبه.', 'Everyone with the Qumrh Team rank gets these on its own. You can still add extras for one person from the key button next to them.');
  const m = modal(`<div class="pm">${head}
    <p class="hint">${hint}</p>
    <h4>${A('في لوحة الإدارة', 'In the staff panel')}</h4><div class="pm-list">${all.perms.filter((p) => p.kind === 'panel').map(row).join('')}</div>
    <h4>${A('في المجتمع', 'In the community')}</h4><div class="pm-list">${all.perms.filter((p) => p.kind === 'mod').map(row).join('')}</div>
    <h4>${u ? A('لحسابه هو', 'For their own account') : A('لحساباتهم', 'For their own accounts')}</h4><div class="pm-list">${all.perms.filter((p) => p.kind === 'self').map(row).join('')}</div>
    <div class="row" style="margin-top:16px"><button class="btn sm ghost" id="pm-none">${A('إزالة الكل', 'Remove all')}</button><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="pm-go">${A('حفظ', 'Save')}</button></div></div>`);
  m.el.classList.add('ad-modal');
  $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
  $('#pm-none', m.el).onclick = () => $$('[data-pk]', m.el).forEach((x) => { if (!x.disabled) x.checked = false; });
  $('#pm-go', m.el).onclick = async () => {
    const perms = $$('[data-pk]', m.el).filter((x) => x.checked && !x.disabled).map((x) => x.dataset.pk);
    try { await sapi(u ? `users/${u.id}/perms` : 'role/team/perms', 'PUT', { perms }); m.close(); flash(A('حُفظت الصلاحيات', 'Permissions saved')); AD_KEEP.clear(); adUserList(); } catch (e) { flash(friendly(e.message), 3500); }
  };
}

// ---------- verification requests: accept (blue check) or refuse; the person gets a notification either way ----------
async function adVerify(el) {
  const r = await sapi('verify');
  const b = $('#ad-vn'); if (b) { b.hidden = !r.list.length; b.textContent = r.list.length; }
  el.innerHTML = adHead(A('طلبات التوثيق', 'Verification requests'), A('من طلب العلامة الزرقاء. القبول يوثّق الحساب فورًا ويصله إشعار، والرفض يسمح له بالطلب مرة أخرى بعد أسبوع.', 'People asking for the blue check. Accepting verifies the account right away and notifies them; refusing lets them ask again a week later.'))
    + (r.list.length ? `<div class="vq">${r.list.map((x) => `<div class="vq-r" data-vu="${x.uid}">${avatarHtml(x.user, 44)}<div class="vq-t"><b>${nameHtml(x.user)}</b><span><bdi dir="ltr">@${esc(x.user.handle)}</bdi> · ${A('مقاطع', 'clips')} ${nfmt(x.posts)} · ${A('متابعون', 'followers')} ${nfmt(x.followers)} · ${adDate(x.created)}</span>${x.note ? `<q dir="auto">${esc(x.note)}</q>` : ''}</div>
        <button class="btn sm ghost" data-vp="${esc(x.user.handle)}">${A('الملف', 'Profile')}</button><button class="btn sm red" data-vno>${A('رفض', 'Refuse')}</button><button class="btn sm brass" data-vok>${A('توثيق', 'Verify')}</button></div>`).join('')}</div>`
      : `<div class="ad-empty">${ICA.verify}<p>${A('لا توجد طلبات الآن', 'No requests right now')}</p></div>`);
  $$('[data-vp]', el).forEach((x) => (x.onclick = () => { go('home'); setTimeout(() => cmProfile(x.dataset.vp), 200); }));
  $$('[data-vu]', el).forEach((row) => ['vok', 'vno'].forEach((k) => { const btn = $(`[data-${k}]`, row); btn.onclick = async () => {
    $$('button', row).forEach((x) => (x.disabled = true));
    try { await sapi(`verify/${row.dataset.vu}`, 'POST', { ok: k === 'vok' }); flash(k === 'vok' ? A('تم التوثيق', 'Verified') : A('تم الرفض', 'Refused'), 2000); row.remove(); const bn = $('#ad-vn'); if (bn) { const n = Math.max(0, Number(bn.textContent) - 1); bn.textContent = n; bn.hidden = !n; } if (!$('.vq-r', el)) adVerify(el); }
    catch (e) { flash(friendly(e.message), 3000); $$('button', row).forEach((x) => (x.disabled = false)); }
  }; }));
}

// ---------- the log ----------
const LOG_N = () => ({ 'verify.ask': A('طلب توثيق', 'Asked for verification'), 'admin.comment.delete': A('حذف تعليق (إشراف)', 'Deleted a comment (moderation)'), login: A('دخول', 'Signed in'), activate: A('تفعيل الحساب', 'Activated the account'), 'login.fail': A('محاولة دخول فاشلة', 'Failed sign-in'), signup: A('حساب جديد', 'New account'), post: A('نشر فيديو', 'Posted a clip'), handle: A('غيّر اسم المستخدم', 'Changed username'),
  'account.delete': A('حذف حسابه', 'Deleted own account'), 'admin.post': A('إجراء من اللوحة', 'Panel action'), 'admin.patch': A('تعديل من اللوحة', 'Panel edit'), 'admin.put': A('تعديل من اللوحة', 'Panel change'), 'admin.delete': A('حذف من اللوحة', 'Panel removal') });
// 1.3.7: crash reports players agreed to send — the same problem grouped, with how many people hit it
async function adCrashes(el) {
  const K = { phone: A('تطبيق الهاتف', 'Phone app'), crash: A('توقف البرنامج', 'App stopped'), engine: A('محرك التسجيل', 'Recording engine'), save: A('حفظ لقطة', 'Saving a clip'), export: A('تصدير', 'Export'), renderer: A('الشاشة', 'Window'), other: A('أخرى', 'Other') };
  const r = await sapi('crashes');
  el.innerHTML = adHead(A('الأعطال', 'Crashes'), A('تقارير الأعطال التي وافق اللاعبون على إرسالها (آخر 30 يومًا)، مجمّعة حسب المشكلة. «تم الإصلاح» يخفي المشكلة من القائمة.', 'Crash reports players agreed to send (last 30 days), grouped by problem. “Fixed” hides that problem from the list.'))
    + `<div class="ad-card ad-table">${r.groups.length ? r.groups.map((g) => `<div class="ad-row cr-row"><span class="lg-sys">${ICA.crashes}</span>
      <div class="ad-u"><b><span class="lg-a">${esc(K[g.kind] || g.kind)}</span> <span class="num">×${g.n}</span> · ${A(`${g.people} شخص`, `${g.people} people`)} · v${esc(g.version || '?')}</b><span dir="ltr" class="cr-msg">${esc(String(g.msg || '').split('\n')[0].slice(0, 200))}</span></div>
      <div class="ad-u2"><span>${adDate(g.last, true)}</span><button class="btn ghost sm" data-cr-open="${esc(g.sig)}">${A('تفاصيل', 'Details')}</button><button class="btn sm" data-cr-done="${esc(g.sig)}">${A('تم الإصلاح', 'Fixed')}</button></div></div>`).join('')
      : adEmpty(ICA.crashes, A('لا توجد أعطال 🎉', 'No crashes 🎉'))}</div>`;
  const latest = (sig) => r.list.find((x) => x.sig === sig);
  $$('[data-cr-open]', el).forEach((b) => (b.onclick = async () => {
    const x = latest(b.dataset.crOpen); if (!x) return;
    try { const d = (await sapi('crashes/' + x.id)).crash; let info = {}; try { info = JSON.parse(d.info || '{}'); } catch {}
      modal(`<div class="crp"><h3>${esc(K[d.kind] || d.kind)} · v${esc(d.version)}</h3><p class="hint">${adDate(d.created, true)}${d.ip ? ` · <span dir="ltr">${esc(d.ip)}</span>` : ''}</p>
        <pre class="cr-pre" dir="ltr">${esc(d.msg)}\n\n${esc(Object.entries(info).map(([k, v]) => `${k}: ${v}`).join('\n'))}</pre><h4>Log</h4><pre class="cr-pre" dir="ltr">${esc(d.log || '')}</pre>
        <div class="row"><span class="grow"></span><button class="btn" data-close>${A('إغلاق', 'Close')}</button></div></div>`).el.classList.add('crp-modal');
    } catch (e) { flash(friendly(e.message), 3000, { kind: 'err' }); }
  }));
  $$('[data-cr-done]', el).forEach((b) => (b.onclick = async () => { const x = latest(b.dataset.crDone); if (!x) return; await sapi('crashes/' + x.id, 'POST', { status: 'done' }).catch(() => {}); adCrashes(el); }));
}
async function adAuditLog(el) {
  AD.lq = AD.lq || ''; AD.la = AD.la || '';
  const F = [['', A('الكل', 'All')], ['login', A('الدخول', 'Sign-ins')], ['signup', A('حسابات جديدة', 'New accounts')], ['admin', A('اللوحة', 'Panel')], ['post', A('النشر', 'Posts')]];
  el.innerHTML = adHead(A('السجل', 'Logs'), A('كل ما حدث في Qumrh: الدخول والتسجيل والنشر وكل تعديل من اللوحة. يظهر لك ولمن أعطيته صلاحية «مشاهدة السجل».', 'Everything that happened: sign-ins, sign-ups, posts and every change made from the panel. Shown to you and to accounts allowed to see the logs.'),
    `<div class="hf-search ad-q"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/></svg><input id="lg-q" placeholder="${A('اسم مستخدم، كلمة، IP…', 'Username, word, IP…')}" value="${esc(AD.lq)}"></div>`)
    + `<div class="cm-tabs lg-f">${F.map(([k, l]) => `<button class="${AD.la === k ? 'on' : ''}" data-la="${k}">${l}</button>`).join('')}</div><div class="ad-card ad-table" id="lg-list"><div class="cm-load sm"><div class="spin"></div></div></div>`;
  let tm; $('#lg-q', el).oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { AD.lq = e.target.value.trim(); draw(); }, 300); };
  $$('[data-la]', el).forEach((b) => (b.onclick = () => { AD.la = b.dataset.la; $$('[data-la]', el).forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
  const N = LOG_N();
  const rowHtml = (x) => `<div class="ad-row lg-row ${/fail/.test(x.action) ? 'warn' : ''}">
    ${x.actor ? avatarHtml(x.actor, 34) : `<span class="lg-sys">${ICA.logs}</span>`}
    <div class="ad-u"><b>${x.actor ? `<bdi>@${esc(x.actor.handle || x.actor.id)}</bdi>` : A('زائر', 'Visitor')} <span class="lg-a">${esc(N[x.action] || x.action)}</span></b><span>${x.targetHandle && x.target !== (x.actor && x.actor.id) ? `→ <bdi>@${esc(x.targetHandle)}</bdi> · ` : ''}<bdi>${esc(x.detail ? (/^admin/.test(x.action) ? x.target + ' ' + x.detail : x.detail) : x.target || '')}</bdi></span></div>
    <div class="ad-u2"><span>${adDate(x.at, true)}</span>${x.ip ? `<span dir="ltr" class="lg-ip">${esc(x.ip)}</span>` : ''}</div></div>`;
  async function draw(more) {
    const box = $('#lg-list'); if (!box) return;
    const before = more && AD.logs && AD.logs.length ? AD.logs[AD.logs.length - 1].at : '';
    const r = await sapi(`logs?q=${encodeURIComponent(AD.lq)}&action=${encodeURIComponent(AD.la)}${before ? '&before=' + before : ''}`);
    AD.logs = more ? [...(AD.logs || []), ...r.logs] : r.logs;
    box.innerHTML = AD.logs.length ? AD.logs.map(rowHtml).join('') + (r.logs.length >= 150 ? `<button class="btn ghost sm lg-more" id="lg-more">${A('أقدم', 'Older')}</button>` : '') : adEmpty(ICA.logs, A('لا شيء هنا بعد', 'Nothing here yet'));
    const mb = $('#lg-more'); if (mb) mb.onclick = () => draw(true);
  }
  await draw();
}

function adBan(u, after) {
  const m = modal(`<h3>${A('حظر', 'Ban')} <bdi>@${esc(u.handle)}</bdi></h3><p class="hint">${A('يخرج فورًا من كل أجهزته، وتُحذف كل فيديوهاته من Qumrh نهائيًا ولا تعود حتى لو أُلغي الحظر. ولن يستطيع الدخول مرة أخرى بنفس Google أو Discord أو البريد. ملفاته على جهازه لا تُمس.', 'They are signed out of every device at once and all their videos are deleted from Qumrh for good, even if you unban later. They can’t sign in again with the same Google, Discord or email. Files on their own PC are not touched.')}</p>
    <label class="cm-fl"><span>${A('السبب (يظهر له عند محاولة الدخول)', 'Reason (shown when they try to sign in)')}</span><input id="bn-r" maxlength="200" dir="auto"></label>
    <label class="ad-opt" style="margin-top:12px"><input type="checkbox" id="bn-p"><span>${A('احذف أيضًا تعليقاته وحسابه نفسه', 'Also delete their comments and the account itself')}</span></label>
    <div class="row" style="margin-top:16px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn red" id="bn-go">${A('حظر', 'Ban')}</button></div>`, { small: true });
  $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
  $('#bn-go', m.el).onclick = async () => { try { await sapi(`users/${u.id}/ban`, 'POST', { reason: $('#bn-r', m.el).value.trim(), purge: $('#bn-p', m.el).checked }); m.close(); flash(A('تم الحظر', 'Banned')); after && after(); } catch (e) { flash(friendly(e.message)); } };
}
async function adUserClips(u) {
  const m = modal(`<div class="ad-uc"><h3>${A('فيديوهات', 'Clips by')} <bdi>@${esc(u.handle)}</bdi></h3><div class="ad-vgrid" id="uc-g"><div class="cm-load sm"><div class="spin"></div></div></div></div>`, { paper: false });
  m.el.classList.add('ad-modal', 'wide');
  const load = async () => { const r = await sapi(`users/${u.id}/posts`); $('#uc-g', m.el).innerHTML = r.posts.map((p) => adClipCard(p, false)).join('') || adEmpty(ICA.clips, A('لا توجد فيديوهات', 'No clips')); adBindClips(m.el, load); };
  load();
}

// ---------- clips ----------
const adClipCard = (p, who) => `<div class="ad-clip" data-cid="${p.id}">
  <div class="ad-cth" style="background-image:url('${esc(p.thumb || '')}')" data-vid="${esc(p.video)}"><span class="hf-pl">${ICO.play}</span>${p.dur ? `<span class="cm-dur num">${fmtTime(p.dur)}</span>` : ''}</div>
  <div class="ad-cb"><b dir="auto" title="${esc(p.title)}">${esc(p.title || '—')}</b>
    <span>${who ? `<bdi>@${esc(p.user.handle)}</bdi> · ` : ''}${esc(p.game || '—')}</span>
    <span class="num">${nfmt(p.views)} ${A('مشاهدة', 'views')} · ${nfmt(p.likes)} ♥ · ${nfmt(p.comments)} 💬 · ${fmtSize(p.size || 0)}</span>
    <div class="row"><button class="btn sm ghost" data-ce="${p.id}">${A('تعديل', 'Edit')}</button><button class="btn sm ghost" data-co="${p.id}">${A('فتح', 'Open')}</button><span class="grow"></span><button class="btn sm ghost danger-t" data-cd="${p.id}">${A('حذف', 'Delete')}</button></div></div></div>`;
function adBindClips(root, reload) {
  adBindVid(root);
  $$('[data-co]', root).forEach((b) => (b.onclick = () => cmOpenPost(b.dataset.co)));
  $$('[data-cd]', root).forEach((b) => (b.onclick = async () => { if (!(await adConfirm(A('حذف هذا الفيديو نهائيًا؟', 'Delete this clip for good?'), A('حذف', 'Delete')))) return; await sapi('posts/' + b.dataset.cd, 'DELETE'); flash(A('حُذف', 'Deleted')); reload(); }));
  $$('[data-ce]', root).forEach((b) => (b.onclick = () => {
    const card = b.closest('.ad-clip'), title = $('.ad-cb b', card).textContent, game = ($('.ad-cb span', card).textContent.split(' · ').pop() || '').replace(/^—$/, '');
    const m = modal(`<h3>${A('تعديل الفيديو', 'Edit clip')}</h3><label class="cm-fl"><span>${cmT('f_title')}</span><input id="ce-t" maxlength="120" value="${esc(title)}" dir="auto"></label><label class="cm-fl"><span>${cmT('f_game')}</span><input id="ce-g" maxlength="60" value="${esc(game)}" dir="auto"></label>
      <div class="row" style="margin-top:16px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="ce-go">${A('حفظ', 'Save')}</button></div>`, { small: true });
    $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
    $('#ce-go', m.el).onclick = async () => { await sapi('posts/' + b.dataset.ce, 'PATCH', { title: $('#ce-t', m.el).value.trim(), game: $('#ce-g', m.el).value.trim() }); m.close(); reload(); };
  }));
}
async function adClips(el) {
  const r = await sapi('posts');
  el.innerHTML = adHead(A('الفيديوهات', 'Clips'), A('أحدث 200 فيديو من كل الحسابات', 'The latest 200 clips from every account')) + `<div class="ad-vgrid">${r.posts.map((p) => adClipCard(p, true)).join('') || adEmpty(ICA.clips, A('لا توجد فيديوهات منشورة', 'No posted clips'))}</div>`;
  adBindClips(el, adShow);
}

// ---------- bans ----------
async function adBans(el) {
  const r = await sapi('bans');
  el.innerHTML = adHead(A('المحظورون', 'Banned'), A('يشمل الحسابات المحظورة التي حُذفت.', 'Includes banned accounts that were deleted.'))
    + `<div class="ad-card ad-table">${r.bans.map((b) => `<div class="ad-row"><div class="ad-u"><b>${b.handle ? `<bdi>@${esc(b.handle)}</bdi>` : A('حساب محذوف', 'Deleted account')}</b><span>${PROV_N[b.provider] || esc(b.provider)}${b.email ? ` · <bdi dir="ltr">${esc(b.email)}</bdi>` : ''}</span></div>
      <div class="ad-u2"><span>${esc(b.reason || '—')}</span><span>${adDate(b.created)}</span></div><div class="ad-acts"><button class="btn sm ghost" data-ub="${esc(b.provider)}/${esc(b.pid)}">${A('إلغاء الحظر', 'Unban')}</button></div></div>`).join('') || adEmpty(ICA.bans, A('لا يوجد محظورون', 'Nobody is banned'))}</div>`;
  $$('[data-ub]', el).forEach((b) => (b.onclick = async () => { await sapi('bans/' + b.dataset.ub, 'DELETE'); flash(A('أُلغي الحظر', 'Unbanned')); adShow(); }));
}

// ---------- app updates ----------
async function adUpdates(el) {
  const [s, h] = await Promise.all([oapi('stats'), oapi('history')]); const u = s.update || {};
  el.innerHTML = adHead(A('التحديثات', 'Updates'), A('ارفع ملف التثبيت (يرفعه PUSH-UPDATE إلى qumrh.com/dl) والصق رابطه هنا. يحدّث البرنامج نفسه لدى الجميع.', 'Upload the installer (PUSH-UPDATE puts it on qumrh.com/dl) and paste its link here. Qumrh updates itself for everyone.')) + `
    <div class="ad-card"><div class="ad-form">
      <label class="cm-fl"><span>${A('رقم الإصدار', 'Version')}</span><input id="up-v" dir="ltr" placeholder="1.1.9" value="${esc(u.version || '')}"></label>
      <label class="cm-fl"><span>${A('رابط ملف التحديث', 'Installer link')}</span><input id="up-u" dir="ltr" placeholder="https://qumrh.com/dl/Qumrh-Setup-1.3.11.exe" value="${esc(u.url || '')}"></label>
      <label class="cm-fl"><span>${A('رابط التحديث الصغير (اختياري)', 'Small update link (optional)')}</span><input id="up-p" dir="ltr" placeholder="https://qumrh.com/dl/Qumrh-Patch.zip" value="${esc(u.patch || '')}"><em class="cm-hint">${A('ملف Qumrh-Patch من مجلد dist. من لديه آخر إصدار كامل يحمّل هذا الملف الصغير بدل البرنامج كله.', 'The Qumrh-Patch file from the dist folder. People on the latest full version download only this small file instead of the whole app.')}</em></label>
      <label class="cm-fl"><span>${A('ما الجديد (عربي)', 'What’s new (Arabic)')}</span><textarea id="up-ar" rows="4" dir="rtl">${esc((u.notes || {}).ar || '')}</textarea></label>
      <label class="cm-fl"><span>${A('ما الجديد (إنجليزي)', 'What’s new (English)')}</span><textarea id="up-en" rows="4" dir="ltr">${esc((u.notes || {}).en || '')}</textarea></label>
    </div>
    <label class="ad-opt" style="margin-top:14px"><input type="checkbox" id="up-m" ${u.mandatory ? 'checked' : ''}><span>${A('تحديث إجباري — لا يُستخدم البرنامج قبل التحديث', 'Required — the app can’t be used until it updates')}</span></label>
    <div class="row" style="margin-top:16px"><button class="btn brass" id="up-go">${A('نشر التحديث', 'Publish update')}</button>${u.version ? `<button class="btn ghost" id="up-x">${A('إلغاء التحديث المنشور', 'Withdraw update')}</button>` : ''}</div></div>
    <div class="ad-card"><h3>${A('نقل الجميع إلى متجر مايكروسوفت', 'Move everyone to the Microsoft Store')}</h3><p class="ad-note">${A('عند التفعيل: تُقفل نسخة الموقع (يتوقف التسجيل والاختصارات) ولا تُفتح إلا بعد أن يحمّل الشخص Qumrh من المتجر، ثم تزيل نفسها تلقائيًا. النسخ الأقدم تتلقى آخر تحديث للموقع أولًا (يجب أن يكون إجباريًا) ثم تُقفل. نسختك أنت لا تُقفل.', 'When on: the website version locks (recording and shortcuts stop) and only opens again as the Store version, then removes itself. Older copies first take the last website update (make it required), then lock. Your own copy never locks.')}</p>
      <label class="ad-check"><input type="checkbox" id="up-sm"> <span>${A('أقفل نسخة الموقع وانقل المستخدمين إلى المتجر', 'Lock the website version and move them to the Store')}</span></label><div class="hint" id="up-sm-st"></div></div>
    <div class="ad-card"><h3>${A('رابط التحميل في الموقع', 'Website download link')}</h3><p class="ad-note">${A('اتركه فارغًا ليستخدم زر «تحميل» رابط آخر تحديث.', 'Leave empty to use the latest update’s link.')}</p>
      <div class="row"><input id="up-dl" dir="ltr" class="ad-in" placeholder="https://" value="${esc((s.site || {}).downloadUrl || '')}"><button class="btn" id="up-dlgo">${A('حفظ', 'Save')}</button></div></div>
    <div class="ad-card ad-table"><h3 class="ad-th">${A('سجل التحديثات', 'Update history')}</h3>${h.map((x) => `<div class="ad-row"><div class="ad-u"><b class="num" dir="ltr">${esc(x.version)}</b><span>${adDate(new Date(x.date).getTime(), true)}</span></div><div class="ad-acts"><span class="ad-tag ${x.mandatory ? 'hot' : ''}">${x.mandatory ? A('إجباري', 'Required') : A('اختياري', 'Optional')}</span></div></div>`).join('') || adEmpty(ICA.updates, A('لا يوجد سجل بعد', 'No history yet'))}</div>`;
  $('#up-go', el).onclick = async () => {
    try { await oapi('update', 'POST', { version: $('#up-v', el).value.trim(), url: $('#up-u', el).value.trim(), patch: $('#up-p', el).value.trim(), notes_ar: $('#up-ar', el).value, notes_en: $('#up-en', el).value, mandatory: $('#up-m', el).checked }); flash(A('نُشر التحديث', 'Update published'), 3000); adShow(); }
    catch (e) { flash(friendly(e.message), 4000); }
  };
  if ($('#up-x', el)) $('#up-x', el).onclick = async () => { if (await adConfirm(A('إلغاء التحديث المنشور؟', 'Withdraw the published update?'))) { await oapi('update', 'DELETE'); adShow(); } };
  sapi('store/move').then((r) => { const c = $('#up-sm', el); if (!c) return; c.checked = !!r.on; $('#up-sm-st', el).textContent = r.live ? A('Qumrh متاح على المتجر ✓', 'Qumrh is live on the Store ✓') : A('Qumrh غير ظاهر على المتجر بعد', 'Qumrh is not on the Store yet');
    c.onchange = async () => { try { await sapi('store/move', 'POST', { on: c.checked }); flash(c.checked ? A('ستُقفل نسخة الموقع لدى الجميع', 'The website version will lock for everyone') : A('أُلغي القفل', 'Lock switched off'), 3000); } catch (e) { c.checked = !c.checked; flash(friendly(e.message), 3000, { kind: 'err' }); } }; }).catch(() => {});
  $('#up-dlgo', el).onclick = async () => { await oapi('site', 'POST', { downloadUrl: $('#up-dl', el).value.trim() }); flash(A('حُفظ', 'Saved')); };
}

// ---------- share links ----------
async function adLinks(el) {
  const [s, clips] = await Promise.all([oapi('stats'), oapi('clips')]); const l = s.limits;
  el.innerHTML = adHead(A('روابط المشاركة', 'Share links'), A('الروابط المؤقتة التي يرسلها اللاعبون لأصدقائهم، وحدودها على الخطة المجانية.', 'The temporary links players send their friends, and their free-plan limits.')) + `
    <div class="ad-kpis">${[[A('روابط نشطة', 'Active links'), s.clips], [A('المساحة', 'Storage'), fmtSize(s.bytes)], [A('المشاهدات', 'Views'), nfmt(s.views)]].map(([k, v]) => `<div class="ad-card ad-kpi"><span>${k}</span><b class="num">${v}</b></div>`).join('')}</div>
    <div class="ad-card"><h3>${A('الحدود', 'Limits')}</h3><div class="ad-form f4">
      <label class="cm-fl"><span>${A('بقاء الرابط (أيام)', 'Link lifetime (days)')}</span><input type="number" id="l-ttl" min="1" max="30" value="${l.ttlDays}"></label>
      <label class="cm-fl"><span>${A('أقصى حجم (MB)', 'Max size (MB)')}</span><input type="number" id="l-max" min="5" max="95" value="${l.maxMB}"></label>
      <label class="cm-fl"><span>${A('أقصى مساحة (GB)', 'Total cap (GB)')}</span><input type="number" id="l-cap" min="1" max="9.5" step="0.5" value="${l.capGB}"></label>
      <label class="cm-fl"><span>${A('رفع لكل مستخدم يوميًا', 'Uploads per user per day')}</span><input type="number" id="l-ip" min="1" max="500" value="${l.perIpDay}"></label>
    </div><label class="ad-opt" style="margin-top:12px"><input type="checkbox" id="l-up" ${l.uploads ? 'checked' : ''}><span>${A('السماح بالرفع على خادم Qumrh', 'Allow uploads to the Qumrh server')}</span></label>
    <div class="row" style="margin-top:14px"><button class="btn brass" id="l-go">${A('حفظ الحدود', 'Save limits')}</button><button class="btn ghost" id="l-clean">${A('حذف المنتهي الآن', 'Remove expired now')}</button></div></div>
    <div class="ad-card ad-table"><h3 class="ad-th">${A('الروابط الحالية', 'Current links')}</h3>${clips.map((c) => `<div class="ad-row"><div class="ad-u"><b dir="auto">${esc(c.title || c.id)}</b><span>${c.hosted ? fmtSize(c.size) : A('مضيف خارجي', 'External host')} · ${nfmt(c.views)} ${A('مشاهدة', 'views')} · ${A('ينتهي', 'expires')} ${adDate(c.expires)}</span></div><div class="ad-acts"><button class="btn sm ghost" data-lo="${esc(c.id)}">${A('فتح', 'Open')}</button><button class="btn sm ghost danger-t" data-ld="${esc(c.id)}">${A('حذف', 'Delete')}</button></div></div>`).join('') || adEmpty(ICA.links, A('لا توجد روابط حاليًا', 'No links right now'))}</div>`;
  $('#l-go', el).onclick = async () => { try { await oapi('limits', 'POST', { ttlDays: +$('#l-ttl', el).value, maxMB: +$('#l-max', el).value, capGB: +$('#l-cap', el).value, perIpDay: +$('#l-ip', el).value, uploads: $('#l-up', el).checked }); flash(A('حُفظت الحدود', 'Limits saved')); } catch (e) { flash(friendly(e.message)); } };
  $('#l-clean', el).onclick = async () => { const r = await oapi('cleanup', 'POST'); flash(A(`حُذف ${r.removed}`, `Removed ${r.removed}`)); adShow(); };
  $$('[data-lo]', el).forEach((b) => (b.onclick = async () => call('sys:open', (await call('cm:cloud')) + '/v/' + b.dataset.lo)));
  $$('[data-ld]', el).forEach((b) => (b.onclick = async () => { if (await adConfirm(A('حذف هذا الرابط؟', 'Delete this link?'), A('حذف', 'Delete'))) { await oapi('clip/' + b.dataset.ld, 'DELETE'); adShow(); } }));
}

// ---------- announcement + comment filter ----------
async function adCommunity(el) {
  const st = await sapi('settings'), a = st.announce;
  const KN = { info: A('معلومة', 'Info'), update: A('تحديث', 'Update'), event: A('مسابقة أو حدث', 'Event'), warn: A('تنبيه', 'Warning') };
  el.innerHTML = adHead(A('الإعلانات والإشراف', 'Announcements & moderation'), A('رسالة تظهر أعلى البرنامج عند كل المستخدمين، وفلتر الكلام السيئ في التعليقات.', 'A message shown at the top of Qumrh for everyone, and the bad-word filter for comments.')) + `
    <div class="ad-card"><h3>${A('إعلان للجميع', 'Announcement for everyone')}</h3>
      ${a ? `<div class="ann k-${a.kind} preview"><span class="ann-ic"></span><p dir="auto">${esc(a.text)}</p><span class="ad-tag">${A('منشور الآن', 'Live now')}</span></div>` : ''}
      <div class="ad-form">
        <label class="cm-fl wide"><span>${A('النص', 'Text')}</span><textarea id="an-t" rows="3" maxlength="400" dir="auto" placeholder="${A('مثال: مسابقة أفضل لقطة هذا الأسبوع!', 'e.g. Best clip of the week contest!')}">${esc(a ? a.text : '')}</textarea></label>
        <label class="cm-fl"><span>${A('النوع', 'Type')}</span><select id="an-k" class="ad-in">${Object.entries(KN).map(([k, v]) => `<option value="${k}" ${a && a.kind === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="cm-fl"><span>${A('رابط (اختياري)', 'Link (optional)')}</span><input id="an-l" dir="ltr" placeholder="https://" value="${esc(a ? a.link : '')}"></label>
      </div>
      <div class="row" style="margin-top:14px"><button class="btn brass" id="an-go">${a ? A('تحديث الإعلان', 'Update') : A('نشر الإعلان', 'Publish')}</button>${a ? `<button class="btn ghost" id="an-x">${A('إزالة الإعلان', 'Remove')}</button>` : ''}<span class="ad-note" style="margin:0">${A('يظهر حتى يغلقه كل مستخدم بنفسه.', 'Stays until each person closes it.')}</span></div></div>
    <div class="ad-card"><h3>${A('التعليقات', 'Comments')}</h3>
      <label class="ad-opt"><input type="checkbox" id="mf-on" ${st.filter ? 'checked' : ''}><span>${A('إخفاء الكلام السيئ تلقائيًا (عربي وإنجليزي) في التعليقات وعناوين الفيديوهات', 'Hide bad words automatically (Arabic and English) in comments and clip titles')}</span></label>
      <div class="ad-form" style="margin-top:6px"><label class="cm-fl"><span>${A('أقصى عدد تعليقات للشخص في الدقيقة', 'Most comments per person per minute')}</span><input type="number" id="mf-n" min="1" max="60" value="${st.perMinute}"></label></div>
      <div class="row" style="margin-top:14px"><button class="btn brass" id="mf-go">${A('حفظ', 'Save')}</button></div></div>
    ${adOwner() && st.activation ? `<div class="ad-card"><h3>${A('تفعيل الحسابات', 'Account activation')}</h3>
      <p class="ad-note" style="margin:0 0 12px">${A('كل حساب بكلمة مرور يؤكد بريده قبل النشر والتعليق. حسابات Google وDiscord مفعّلة دائمًا.', 'Every password account confirms its e-mail before posting or commenting. Google and Discord accounts are always active.')}</p>
      <div class="ad-form"><label class="cm-fl"><span>${A('من يحتاج التفعيل', 'Who has to activate')}</span><select id="ac-md" class="ad-in" style="flex:none">${[['off', A('لا أحد', 'Nobody')], ['me', A('حسابي فقط (تجربة)', 'Only my account (trial)')], ['all', A('كل الحسابات', 'Every account')]].map(([k, v]) => `<option value="${k}" ${st.activation === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
      <p class="ad-note" style="margin:10px 0 0">${st.mailOn ? A('إرسال الرموز شغّال.', 'Sending codes is on.') : A('مفتاح البريد غير موجود: التفعيل من بريد المستخدم فقط.', 'No mail key yet: people can only activate from their own e-mail.')}</p></div>` : ''}`;
  $('#an-go', el).onclick = async () => {
    const text = $('#an-t', el).value.trim(); if (!text) return flash(A('اكتب نص الإعلان', 'Type the announcement'));
    const link = $('#an-l', el).value.trim(); if (link && !/^https:\/\//.test(link)) return flash(A('الرابط يجب أن يبدأ بـ https://', 'The link must start with https://'));
    await sapi('settings', 'POST', { announce: { text, kind: $('#an-k', el).value, link } }); flash(A('نُشر الإعلان', 'Announcement published')); saveSettings({ annSeen: '' }, true); setTimeout(cmAnnounce, 300); adShow();
  };
  if ($('#an-x', el)) $('#an-x', el).onclick = async () => { await sapi('settings', 'POST', { announce: null }); $('#ann')?.remove(); flash(A('أُزيل الإعلان', 'Removed')); adShow(); };
  if ($('#ac-md', el)) $('#ac-md', el).onchange = async (e) => { const v = e.target.value; try { await sapi('settings', 'POST', { activation: v }); flash(A('تم الحفظ', 'Saved')); adMeChanged(); } catch (x) { e.target.value = st.activation; flash(friendly(x.message), 3500, { kind: 'err' }); } };
  $('#mf-go', el).onclick = async () => { await sapi('settings', 'POST', { filter: $('#mf-on', el).checked, perMinute: +$('#mf-n', el).value }); flash(A('حُفظ', 'Saved')); };
}


// ---------- tickets: help requests and logs from players (owner and Qumrh Team) ----------
const TK_KIND = () => ({ bug: A('مشكلة', 'Problem'), recording: A('التسجيل', 'Recording'), account: A('الحساب', 'Account'), community: A('المجتمع', 'Community'), idea: A('اقتراح', 'Idea'), logs: A('سجلات', 'Logs'), copyright: A('حقوق نشر', 'Copyright'), email: A('بريد', 'E-mail'), other: A('أخرى', 'Other') });
const TK_ST = () => ({ open: A('مفتوحة', 'Open'), answered: A('تم الرد', 'Answered'), closed: A('مغلقة', 'Closed') });
async function adTickets(el) {
  AD.tst = AD.tst || 'open';
  const ST = TK_ST();
  el.innerHTML = adHead(A('التذاكر', 'Tickets'), A('طلبات المساعدة من التطبيق ورسائل support@qumrh.com. الرد يصل للاعب في الإشعارات، ولمن راسلنا بالبريد على صفحة تذكرته.', 'Help requests from the app and mail to support@qumrh.com. A reply reaches players in their notifications, and e-mail senders on their ticket page.'))
    + `<div class="tk-page"><aside class="tk-side-list"><div class="cm-tabs tk-tabs">${['open', 'answered', 'closed'].map((k) => `<button class="${AD.tst === k ? 'on' : ''}" data-tst="${k}">${ST[k]} <span class="num" data-tsc="${k}">·</span></button>`).join('')}</div>
      <div class="tk-search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/></svg><input id="tk-q" placeholder="${A('ابحث بالعنوان أو اللاعب أو الرقم', 'Search by subject, player or number')}" dir="auto"></div>
      <div class="tk-list" id="tk-list"><div class="cm-load sm"><div class="spin"></div></div></div></aside>
      <section class="tk-pane" id="tk-pane"></section></div>`;
  $$('[data-tst]', el).forEach((x) => (x.onclick = () => { AD.tst = x.dataset.tst; $$('[data-tst]', el).forEach((y) => y.classList.toggle('on', y === x)); adTkList(); }));
  $('#tk-q', el).oninput = () => adTkFilter();
  requestAnimationFrame(ttFit);
  await adTkList(); adTkPane();
  for (const st of ['open', 'answered', 'closed']) if (st !== AD.tst && !sapiKept('tickets?status=' + st)) sapi('tickets?status=' + st).catch(() => {}); // the other tabs open at once
}
let AD_TK = [];
async function adTkList() {
  const host = $('#tk-list'); if (!host) return;
  const key = 'tickets?status=' + AD.tst, kept = sapiKept(key, 5 * 60e3);
  if (kept) adTkDraw(host, kept); else host.innerHTML = `<div class="cm-load sm"><div class="spin"></div></div>`;
  const st = AD.tst, r = await sapi(key);
  if (st !== AD.tst || !host.isConnected) return; // another tab was picked meanwhile
  adTkDraw(host, r);
}
function adTkDraw(host, r) {
  const K = TK_KIND();
  const b = $('#ad-tn'); if (b) { b.hidden = !r.counts.open; b.textContent = r.counts.open; }
  for (const k of ['open', 'answered', 'closed']) { const c = $(`[data-tsc="${k}"]`); if (c) c.textContent = r.counts[k] || 0; }
  AD_TK = r.tickets;
  host.innerHTML = r.tickets.map((x) => `<button class="tk-item ${AD.tkSel === x.id ? 'on' : ''}" data-tk="${x.id}" data-q="${esc((x.subject + ' ' + (x.user.handle || '') + ' ' + (x.user.name || '') + ' ' + (x.email || '') + ' ' + x.id).toLowerCase())}">
      ${avatarHtml(x.user, 36)}<div class="tk-ib"><div class="tk-it"><b dir="auto">${esc(x.subject)}</b><em>${adDate(x.updated, true)}</em></div>
      <p dir="auto">${esc(String(x.last || '').slice(0, 110))}</p>
      <div class="tk-im"><span class="ad-tag k-${x.kind === 'logs' ? 'user' : 'post'}">${K[x.kind] || x.kind}</span>${x.logs ? `<span class="ad-tag">${A('سجلات', 'Logs')}</span>` : ''}<bdi>${x.user.handle ? '@' + esc(x.user.handle) : esc(x.email || '?')}</bdi></div></div></button>`).join('')
    || adEmpty(ICA.tickets, A('لا توجد تذاكر هنا', 'No tickets here'));
  for (const x of r.tickets.slice(0, 8)) if (!sapiKept('tickets/' + x.id, 10 * 60e3)) sapi('tickets/' + x.id).catch(() => {}); // the first tickets open at once
  $$('[data-tk]', host).forEach((x) => (x.onclick = () => { if (AD.tkSel === x.dataset.tk) return; AD.tkSel = x.dataset.tk; $$('.tk-item', host).forEach((y) => y.classList.toggle('on', y === x)); adTkPane(); }));
  adTkFilter();
}
function adTkFilter() { const q = ($('#tk-q') || {}).value; const v = String(q || '').trim().toLowerCase(); $$('#tk-list .tk-item').forEach((x) => (x.hidden = !!v && !x.dataset.q.includes(v))); }
function adTkPane() {
  const host = $('#tk-pane'); if (!host) return;
  if (!AD.tkSel) { host.innerHTML = `<div class="tk-none">${ICA.tickets}<b>${A('اختر تذكرة من القائمة', 'Pick a ticket from the list')}</b><span>${A('تظهر المحادثة هنا مع معلومات جهاز اللاعب والردود الجاهزة.', 'The conversation shows here, with the player’s PC details and ready replies.')}</span></div>`; return; }
  adTicket(AD.tkSel, host);
}
async function adTicket(id, host) {
  // on the tickets page it opens beside the list (host); elsewhere in a window of its own
  let m = null, R;
  if (host) { R = host; if (!sapiKept('tickets/' + id, 10 * 60e3)) R.innerHTML = `<div class="tt"><div class="cm-load"><div class="spin"></div></div></div>`; }
  else { m = modal(`<div class="tt tt-modal"><div class="cm-load"><div class="spin"></div></div></div>`, { paper: false }); R = m.el; R.classList.add('ad-modal', 'wide'); }
  const relist = () => { if (AD.tab !== 'tickets') return; if ($('#tk-list')) adTkList(); else adShow(); };
  const thread = (r) => ttThread(r.messages, { mine: (x) => !!x.staff, team: A('فريق Qumrh', 'Qumrh Team'), today: A('اليوم', 'Today') });
  // shown at once from what was loaded before, then brought up to date quietly; once the ticket is on screen only the
  // conversation and the status are redrawn (no reload, the reply box keeps what you typed)
  const draw = (r) => {
    if (host && AD.tkSel !== id) return;
    const tk = r.ticket, u = tk.user || {}, K = TK_KIND(), ST = TK_ST(), info = tk.info || {};
    const tt = $('.tt', R);
    if (tt && tt.dataset.id === id && tt.dataset.st === tk.status) { ttPaint($('#tk-chat', R), thread(r)); return; }
    if (tt && tt.dataset.id === id) { // the status changed: header buttons and tags only
      tt.dataset.st = tk.status; $('.tt-tags', tt).innerHTML = `<span class="ad-tag">${K[tk.kind] || tk.kind}</span><span class="ad-tag st-${tk.status}">${ST[tk.status]}</span>`;
      const sb = $('[data-tks]', tt); if (sb) { sb.dataset.tks = tk.status !== 'closed' ? 'closed' : 'open'; sb.textContent = tk.status !== 'closed' ? A('إغلاق التذكرة', 'Close ticket') : A('إعادة فتحها', 'Reopen'); }
      ttPaint($('#tk-chat', R), thread(r)); return;
    }
    const rows = [['Qumrh', info.version], [A('اللغة', 'Language'), info.lang === 'en' ? 'English' : info.lang === 'ar' ? 'العربية' : ''], [A('ويندوز', 'Windows'), info.os], [A('كارت الشاشة', 'Graphics'), info.gpu], [A('التسجيل', 'Recording'), info.mode], [A('الترميز', 'Encoder'), info.encoder]].filter(([, v]) => v);
    const html = `<div class="tt${m ? ' tt-modal' : ''}" data-id="${esc(id)}" data-st="${tk.status}">
      <header class="tt-head"><div class="tt-ttl"><div class="tt-tags"><span class="ad-tag">${K[tk.kind] || tk.kind}</span><span class="ad-tag st-${tk.status}">${ST[tk.status]}</span></div>
          <h3 dir="auto">${esc(tk.subject)}</h3><p class="tt-sub"><span class="num">#${esc(tk.id)}</span> · ${adDate(tk.created, true)}${info.version ? ` · Qumrh ${esc(info.version)}` : ''}</p></div>
        <button class="tt-who" type="button" data-tkprof="${esc(u.handle || '')}">${avatarHtml(u, 34)}<span><b dir="auto">${esc(u.name || u.handle || '')}</b><em><bdi>${u.handle ? '@' + esc(u.handle) : esc(u.email || '')}</bdi></em></span></button>
        <div class="tt-acts">${tk.logs ? `<button class="btn sm ghost" id="tk-logs">${A('السجلات', 'Logs')}</button>` : ''}
          ${tk.status !== 'closed' ? `<button class="btn sm ghost" data-tks="closed">${A('إغلاق التذكرة', 'Close ticket')}</button>` : `<button class="btn sm ghost" data-tks="open">${A('إعادة فتحها', 'Reopen')}</button>`}
          ${m ? `<button class="btn sm ghost" data-close>✕</button>` : ''}</div></header>
      <div class="tt-body">
        <div class="tt-thread" id="tk-chat"></div>
        <aside class="tt-side">
          <div class="tt-user" data-tkprof="${esc(u.handle || '')}">${avatarHtml(u, 72)}<b dir="auto">${nameHtml(u)}</b><span><bdi>${u.handle ? '@' + esc(u.handle) : esc(u.email || '')}</bdi></span>
            ${u.created ? `<em>${A('عضو منذ', 'Member since')} ${adDate(u.created)}</em>` : ''}${u.handle ? `<button class="btn sm ghost" type="button">${A('الملف الشخصي', 'Profile')}</button>` : ''}</div>
          ${tk.mail ? `<div class="tt-card"><h4>${A('وصلت بالبريد', 'Came by e-mail')}</h4><p class="hint" dir="ltr" style="word-break:break-all">${esc(tk.mail.email || '')}</p><p class="hint">${tk.mail.sent ? A('ردك يُرسل لبريده، ويظهر أيضًا على صفحة متابعة تذكرته.', 'Your answer is e-mailed to them and also shows on their ticket page.') : A('ردك يظهر للمرسل على صفحة متابعة تذكرته (الرابط وصله في أول رد تلقائي)، ويمكنه الرد منها.', 'Your answer shows on the sender’s ticket page (the link was in the first automatic answer), and they can reply there.')}</p></div>` : ''}
          ${rows.length ? `<div class="tt-card"><h4>${A('جهاز اللاعب', 'Player’s PC')}</h4><dl class="tt-info">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd dir="auto" title="${esc(v)}">${esc(v)}</dd></div>`).join('')}</dl></div>` : ''}
          <div class="tt-card"><h4>${A('السجلات', 'Logs')}</h4>${tk.logs ? `<button class="btn sm" id="tk-logs2">${A('عرض السجلات', 'View logs')}</button>` : `<p class="hint">${A('لم تُرسل سجلات مع هذه التذكرة.', 'No logs were sent with this ticket.')}</p>`}</div>
        </aside>
      </div>
      ${ttCompHtml({ id: 'tk-f', taId: 'tk-t', ph: tk.mail ? A('اكتب ردك… يصل للمرسل كفريق دعم Qumrh', 'Write your reply… it reaches the sender from Qumrh Support') : A('اكتب ردك… يصل للاعب في الإشعارات', 'Write your reply… it reaches the player in their notifications'),
        top: `<div class="tt-can" id="tk-can"><span>${A('ردود جاهزة', 'Ready replies')}</span><i class="spin"></i></div>`,
        left: `<label class="tt-check"><input type="checkbox" id="tk-cl"><i></i><span>${A('أغلق التذكرة بعد الرد', 'Close the ticket after replying')}</span></label>` })}</div>`;
    if (tt) tt.outerHTML = html; else R.innerHTML = html;
    ttPaint($('#tk-chat', R), thread(r), true);
    $$('[data-close]', R).forEach((x) => (x.onclick = () => (m ? m.close() : (AD.tkSel = null, adTkPane()))));
    $$('[data-tkprof]', R).forEach((pr) => { if (pr.dataset.tkprof) pr.onclick = () => { if (m) m.close(); cmProfile(pr.dataset.tkprof); }; });
    for (const b of [$('#tk-logs', R), $('#tk-logs2', R)]) if (b) b.onclick = () => adLogs(id);
    adCanned(R, u, tk, r.messages);
    $$('[data-tks]', R).forEach((x) => (x.onclick = async () => { const st = x.dataset.tks; cur().ticket.status = st; draw(cur()); await sapi(`tickets/${id}/reply`, 'POST', { status: st }).catch(() => {}); load(); relist(); }));
    ttComposer($('#tk-f', R), {
      picPath: `/api/s/admin/tickets/${id}/image`,
      send: (body) => sapi(`tickets/${id}/reply`, 'POST', { body, status: $('#tk-cl', R).checked ? 'closed' : 'answered' }),
      local: (x) => {
        const c = cur(), msg = { id: 'tmp' + Date.now(), created: Date.now(), staff: true, user: { ...(CM.me || {}) } };
        c.messages = [...c.messages, ...(x.img ? [{ ...msg, body: '', img: x.img }] : []), ...(x.body ? [{ ...msg, body: x.body, img: '' }] : [])];
        c.ticket.status = $('#tk-cl', R).checked ? 'closed' : 'answered'; draw(c);
        return () => { c.messages = c.messages.filter((y) => y.created !== msg.created); draw(c); };
      },
      after: async () => { if ($('#tk-cl', R).checked) await sapi(`tickets/${id}/reply`, 'POST', { status: 'closed' }).catch(() => {}); load(); relist(); },
    });
  };
  let last = sapiKept('tickets/' + id, 10 * 60e3);
  const cur = () => last;
  const load = async () => { const r = await sapi('tickets/' + id); last = r; draw(r); };
  if (last) draw(last);
  load().catch((e) => { if (!last) R.innerHTML = `<div class="tt"><p class="hint" style="padding:20px">${esc(friendly(e.message))}</p></div>`; });
}
// ready-made replies, in Arabic and English: one click puts the answer (with the player's name) in the box,
// in the player's language (from their app, else from what they wrote); the team can switch it and edit the list
let AD_CANNED = null;
async function adCanned(root, u, tk, msgs) {
  const host = $('#tk-can', root); if (!host) return;
  try { if (!AD_CANNED) AD_CANNED = (await sapi('canned')).replies || []; } catch { host.remove(); return; }
  const info = (tk && tk.info) || {}, said = [tk && tk.subject, ...(msgs || []).filter((x) => !x.staff).map((x) => x.body)].join(' ');
  let lang = info.lang === 'en' || info.lang === 'ar' ? info.lang : /[؀-ۿ]/.test(said) ? 'ar' : 'en';
  const pick = (c) => (lang === 'en' ? { title: c.title_en || c.title, body: c.body_en || c.body } : { title: c.title || c.title_en, body: c.body || c.body_en });
  const fill = (txt) => String(txt).replace(/\{name\}/g, u.name || u.handle || '');
  const draw = () => {
    host.innerHTML = `<span>${A('ردود جاهزة', 'Ready replies')}</span><span class="tk-lang"><button type="button" data-cl="ar" class="${lang === 'ar' ? 'on' : ''}">ع</button><button type="button" data-cl="en" class="${lang === 'en' ? 'on' : ''}">EN</button></span>`
      + AD_CANNED.map((c, i) => { const x = pick(c); return x.title && x.body ? `<button type="button" class="tt-chip" data-can="${i}" title="${esc(x.body.slice(0, 160))}" dir="auto">${esc(x.title)}</button>` : ''; }).join('')
      + `<button type="button" class="tt-chip ed" id="tk-canedit">✎ ${A('تعديل القائمة', 'Edit list')}</button>`;
    $$('[data-cl]', host).forEach((b) => (b.onclick = () => { lang = b.dataset.cl; draw(); }));
    $$('[data-can]', host).forEach((b) => (b.onclick = () => { const ta = $('#tk-t', root), add = fill(pick(AD_CANNED[Number(b.dataset.can)]).body); ta.value = ta.value.trim() ? ta.value.trim() + '\n\n' + add : add; ta.dir = lang === 'ar' ? 'rtl' : 'ltr'; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); ta.dispatchEvent(new Event('input')); ta.scrollTop = ta.scrollHeight; }));
    $('#tk-canedit', host).onclick = () => adCannedEdit(() => adCanned(root, u, tk, msgs));
    host.onwheel = (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { host.scrollLeft += (document.dir === 'rtl' ? -1 : 1) * e.deltaY; e.preventDefault(); } };
  };
  draw();
}
function adCannedEdit(after) {
  let list = (AD_CANNED || []).map((x) => ({ ...x }));
  const m = modal(`<h2>${A('الردود الجاهزة', 'Ready replies')}</h2><p class="hint">${A('تظهر لكل فريق Qumrh عند الرد على التذاكر، بالعربية والإنجليزية. اكتب {name} ليُستبدل باسم اللاعب.', 'Shown to the whole Qumrh Team when answering tickets, in Arabic and English. Write {name} to put in the player’s name.')}</p><div class="can-list" id="can-l"></div>
    <div class="row" style="margin-top:12px"><button class="btn sm" id="can-add">+ ${A('رد جديد', 'New reply')}</button><span class="grow"></span><button class="btn brass" id="can-save">${A('حفظ', 'Save')}</button></div>`);
  m.el.classList.add('ad-modal', 'wide');
  const draw = () => {
    $('#can-l', m.el).innerHTML = list.map((c, i) => `<div class="can-it"><div class="can-2">
        <div class="can-l" dir="rtl"><span class="can-tag">عربي</span><input type="text" data-cf="title" data-i="${i}" value="${esc(c.title || '')}" maxlength="40" placeholder="العنوان"><textarea data-cf="body" data-i="${i}" rows="4" maxlength="2000">${esc(c.body || '')}</textarea></div>
        <div class="can-l" dir="ltr"><span class="can-tag">English</span><input type="text" data-cf="title_en" data-i="${i}" value="${esc(c.title_en || '')}" maxlength="40" placeholder="Title"><textarea data-cf="body_en" data-i="${i}" rows="4" maxlength="2000">${esc(c.body_en || '')}</textarea></div>
      </div><div class="row"><span class="grow"></span><button class="btn sm ghost" data-cdel="${i}">✕ ${A('حذف', 'Delete')}</button></div></div>`).join('') || `<p class="hint">${A('لا توجد ردود بعد.', 'No replies yet.')}</p>`;
    $$('[data-cf]', m.el).forEach((x) => (x.oninput = () => (list[Number(x.dataset.i)][x.dataset.cf] = x.value)));
    $$('[data-cdel]', m.el).forEach((x) => (x.onclick = () => { list.splice(Number(x.dataset.cdel), 1); draw(); }));
  };
  draw();
  $('#can-add', m.el).onclick = () => { list.push({ id: '', title: '', body: '', title_en: '', body_en: '' }); draw(); const ins = $$('[data-cf="title"]', m.el); ins[ins.length - 1]?.focus(); };
  $('#can-save', m.el).onclick = async (e) => {
    e.target.disabled = true;
    try { AD_CANNED = (await sapi('canned', 'PUT', { replies: list })).replies; flash(A('حُفظت الردود', 'Replies saved')); m.close(); after && after(); }
    catch (er) { flash(friendly(er.message), 3500, { kind: 'err' }); e.target.disabled = false; }
  };
}
async function adLogs(id) {
  const m = modal(`<div class="tk-logs"><div class="cm-load"><div class="spin"></div></div></div>`, { paper: false });
  m.el.classList.add('ad-modal', 'wide');
  try {
    const txt = await call('cm:apiText', 'GET', `/api/s/admin/tickets/${id}/logs`);
    const url = URL.createObjectURL(new Blob([txt], { type: 'text/plain' }));
    $('.tk-logs', m.el).innerHTML = `<header class="tk-h"><h3>${A('السجلات', 'Logs')} · #${esc(id)}</h3><span class="grow"></span><a class="btn sm" href="${url}" download="qumrh-logs-${esc(id)}.txt">${A('حفظ كملف', 'Save as file')}</a></header>
      <pre dir="ltr">${esc(txt.length > 400000 ? '…' + txt.slice(-400000) : txt)}</pre>`;
    $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
    const pre = $('pre', m.el); pre.scrollTop = pre.scrollHeight;
  } catch (e) { $('.tk-logs', m.el).innerHTML = `<p class="hint">${esc(friendly(e.message))}</p>`; }
}
