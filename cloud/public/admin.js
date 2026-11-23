const $ = (id) => document.getElementById(id);
const K = 'smrh_admin';
const GATE = 'hegazi.creator@gmail.com';
let KEY = localStorage.getItem(K) || sessionStorage.getItem(K) || '';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = async (path, method = 'GET', body) => {
  const r = await fetch('/api/admin/' + path, { method, headers: { 'x-admin-key': KEY, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || r.status);
  return j;
};
const sapi = async (path, method = 'GET', body) => {
  const r = await fetch('/api/s/admin/' + path, { method, headers: { 'x-admin-key': KEY, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || r.status);
  return j;
};
const VB = '<svg class="vb" aria-label="موثّق"><use href="#vb"/></svg>';
const dur = (s) => { s = Math.round(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const mb = (b) => b > 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : (b / 1048576).toFixed(1) + ' MB';
const say = (id, t, bad) => { const m = $(id); m.textContent = t; m.classList.toggle('err', !!bad); };

/* small yes/no dialog instead of confirm() */
const ask = (t) => new Promise((res) => {
  $('dlg-t').textContent = t; $('dlg').hidden = false; $('dlg-y').focus();
  const done = (v) => { $('dlg').hidden = true; $('dlg-y').onclick = $('dlg-n').onclick = $('dlg').onclick = null; document.onkeydown = null; res(v); };
  $('dlg-y').onclick = () => done(true); $('dlg-n').onclick = () => done(false);
  $('dlg').onclick = (e) => { if (e.target === $('dlg')) done(false); };
  document.onkeydown = (e) => { if (e.key === 'Escape') done(false); };
});

/* hidden gate: nothing shows until the owner types the page password anywhere */
const gate = $('gate');
function unlock() {
  document.body.classList.remove('locked'); gate.blur(); gate.value = '';
  $('login').hidden = false; setTimeout(() => $('pw').focus(), 60);
}
function lockedFocus() { if (document.body.classList.contains('locked')) gate.focus({ preventScroll: true }); }
gate.addEventListener('input', () => {
  const v = gate.value.toLowerCase().replace(/\s/g, '');
  if (v.endsWith(GATE)) unlock();
  else if (v.length > 200) gate.value = v.slice(-GATE.length);
});
document.addEventListener('pointerdown', lockedFocus);
window.addEventListener('focus', lockedFocus);

/* login */
$('eye').onclick = () => { const p = $('pw'); const show = p.type === 'password'; p.type = show ? 'text' : 'password'; $('eye').classList.toggle('on', show); p.focus(); };
async function login(fromStore) {
  const go = $('pw-go'); go.disabled = true;
  try {
    await api('login');
    if (!fromStore) {
      localStorage.removeItem(K); sessionStorage.removeItem(K);
      ($('remember').checked ? localStorage : sessionStorage).setItem(K, KEY);
    }
    document.body.classList.remove('locked');
    $('login').hidden = true; $('dash').hidden = false; $('logout').hidden = false;
    load(); loadStats().catch(() => {}); loadReports().catch(() => {}); loadUsers().catch(() => {}); loadBans().catch(() => {}); loadPosts().catch(() => {});
  } catch (e) {
    localStorage.removeItem(K); sessionStorage.removeItem(K);
    if (fromStore) { KEY = ''; return lockedFocus(); }
    say('pw-msg', 'كلمة المرور غير صحيحة', true);
    const c = document.querySelector('.card'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
    $('pw').select();
  } finally { go.disabled = false; }
}
$('pw-go').onclick = () => { KEY = $('pw').value; if (KEY) login(false); };
$('pw').onkeydown = (e) => { if (e.key === 'Enter') $('pw-go').click(); };
$('logout').onclick = () => { localStorage.removeItem(K); sessionStorage.removeItem(K); location.reload(); };

/* dashboard */
async function load() {
  const s = await api('stats');
  $('st-ver').textContent = s.update ? s.update.version : '—';
  $('st-clips').textContent = s.clips; $('st-size').textContent = mb(s.bytes); $('st-views').textContent = s.views;
  $('st-r2').textContent = s.r2 ? 'التخزين: Cloudflare R2 — مجاني حتى 10 GB' : 'التخزين: مضيف خارجي مجاني (R2 غير مفعّل)';
  if (s.update) { $('u-ver').value = s.update.version; $('u-url').value = s.update.url; $('u-ar').value = s.update.notes.ar; $('u-en').value = s.update.notes.en; $('u-mand').checked = s.update.mandatory; }
  $('s-dl').value = s.site.downloadUrl || '';
  const l = s.limits; $('l-ttl').value = l.ttlDays; $('l-max').value = l.maxMB; $('l-cap').value = l.capGB; $('l-ip').value = l.perIpDay; $('l-up').checked = l.uploads;
  const clips = await api('clips');
  $('clips').innerHTML = clips.map((c) => `<tr><td><a href="/v/${esc(c.id)}" target="_blank" rel="noopener">${esc(c.title || c.id)}</a></td><td dir="ltr">${c.hosted ? mb(c.size) : '<span class="pill">خارجي</span>'}</td><td>${c.views}</td>
    <td>${new Date(c.expires).toLocaleDateString('ar-EG')}</td><td><button class="ghost danger" data-del="${esc(c.id)}">حذف</button></td></tr>`).join('') || '<tr><td class="empty" colspan="5">لا توجد روابط حاليًا</td></tr>';
  document.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => { if (await ask('حذف هذا الرابط؟')) { await api('clip/' + b.dataset.del, 'DELETE'); load(); } }));
  const h = await api('history');
  $('hist').innerHTML = h.map((u) => `<tr><td dir="ltr" style="text-align:start">${esc(u.version)}</td><td><span class="pill${u.mandatory ? ' hot' : ''}">${u.mandatory ? 'إجباري' : 'اختياري'}</span></td><td>${new Date(u.date).toLocaleString('ar-EG')}</td></tr>`).join('') || '<tr><td class="empty" colspan="3">لا يوجد سجل بعد</td></tr>';
}

$('u-go').onclick = async () => {
  try {
    await api('update', 'POST', { version: $('u-ver').value.trim(), url: $('u-url').value.trim(), notes_ar: $('u-ar').value, notes_en: $('u-en').value, mandatory: $('u-mand').checked });
    say('u-msg', '✓ نُشر التحديث، وستعرضه البرامج عند التشغيل أو خلال 6 ساعات.'); load();
  } catch (e) { say('u-msg', '✕ ' + e.message, true); }
};
$('u-clear').onclick = async () => { if (await ask('إلغاء التحديث المنشور؟')) { await api('update', 'DELETE'); say('u-msg', 'أُلغي التحديث المنشور.'); load(); } };
$('s-go').onclick = async () => { try { await api('site', 'POST', { downloadUrl: $('s-dl').value.trim() }); say('s-msg', '✓ حُفظ'); } catch (e) { say('s-msg', '✕ ' + e.message, true); } };
$('l-go').onclick = async () => {
  try { await api('limits', 'POST', { ttlDays: +$('l-ttl').value, maxMB: +$('l-max').value, capGB: +$('l-cap').value, perIpDay: +$('l-ip').value, uploads: $('l-up').checked });
    say('l-msg', '✓ حُفظت الحدود'); load(); } catch (e) { say('l-msg', '✕ ' + e.message, true); }
};
$('l-clean').onclick = async () => { const r = await api('cleanup', 'POST'); say('l-msg', `حُذف ${r.removed}`); load(); };

/* accounts */
let USERS = [], uq = '', ut;
const PROV = { google: 'Google', discord: 'Discord' };
const ROLE = { dev: 'المطوّر', team: 'فريق Rewynd' };
async function loadUsers() {
  const r = await sapi('users' + (uq ? '?q=' + encodeURIComponent(uq) : ''));
  USERS = r.users; const t = r.totals;
  $('u-n').textContent = t.users; $('u-p').textContent = t.posts; $('u-s').textContent = mb(t.bytes); $('u-c').textContent = mb(t.capBytes);
  $('users').innerHTML = USERS.map((u) => `<div class="u ${u.banned ? 'is-banned' : ''}">
    <img src="${esc(u.avatar || '/icon.png')}" alt="" loading="lazy">
    <div class="who"><b><bdi>${esc(u.name)}</bdi>${u.verified ? VB : ''}${u.role ? ` <span class="pill role">${ROLE[u.role] || esc(u.role)}</span>` : ''}${u.banned ? ' <span class="pill ban">محظور</span>' : ''}</b><span dir="ltr" style="text-align:start">@${esc(u.handle)}<span class="prov">${PROV[u.provider] || esc(u.provider)}</span></span></div>
    <div class="meta"><span dir="ltr" style="text-align:start">${esc(u.email || '—')}</span><span>انضم ${new Date(u.created).toLocaleDateString('ar-EG')}</span></div>
    <div class="nums"><span class="pill">${u.posts} فيديو</span><span class="pill" dir="ltr">${mb(u.bytes)}</span><span class="pill">${u.followers} متابع</span></div>
    <div class="acts"><button class="ghost" data-uv="${u.id}">الفيديوهات</button><button class="ghost" data-ue="${u.id}">تعديل</button><button class="ghost" data-uo="${u.id}" title="إنهاء كل جلسات الحساب">خروج</button>${u.banned ? `<button class="ghost" data-uub="${u.id}">إلغاء الحظر</button>` : `<button class="ghost danger" data-ub="${u.id}">حظر</button>`}<button class="ghost danger" data-ud="${u.id}">حذف</button></div>
  </div>`).join('') || '<div class="empty">لا توجد حسابات</div>';
  const by = (id) => USERS.find((u) => u.id === id);
  document.querySelectorAll('[data-ue]').forEach((b) => (b.onclick = () => editUser(by(b.dataset.ue))));
  document.querySelectorAll('[data-uv]').forEach((b) => (b.onclick = () => userVideos(by(b.dataset.uv))));
  document.querySelectorAll('[data-uo]').forEach((b) => (b.onclick = async () => { const u = by(b.dataset.uo); if (await ask(`تسجيل خروج @${u.handle} من كل الأجهزة؟`)) { await sapi(`users/${u.id}/signout`, 'POST'); b.textContent = '✓'; } }));
  document.querySelectorAll('[data-ub]').forEach((b) => (b.onclick = () => banUser(by(b.dataset.ub))));
  document.querySelectorAll('[data-uub]').forEach((b) => (b.onclick = async () => { const u = by(b.dataset.uub); if (await ask(`إلغاء حظر @${u.handle}؟`)) { await sapi(`users/${u.id}/ban`, 'DELETE'); loadUsers(); loadBans(); } }));
  document.querySelectorAll('[data-ud]').forEach((b) => (b.onclick = async () => { const u = by(b.dataset.ud); if (await ask(`حذف حساب @${u.handle} نهائيًا مع كل فيديوهاته وتعليقاته؟ لا يمكن التراجع.`)) { await sapi('users/' + u.id, 'DELETE'); loadUsers(); loadPosts(); } }));
}
$('u-q').oninput = () => { clearTimeout(ut); ut = setTimeout(() => { uq = $('u-q').value.trim(); loadUsers(); }, 250); };

let EU = null;
function editUser(u) {
  EU = u; $('e-av').src = u.avatar || '/icon.png'; $('e-title').innerHTML = esc(u.name) + (u.verified ? ' ' + VB : ''); $('e-sub').textContent = '@' + u.handle + ' · ' + (PROV[u.provider] || u.provider);
  $('e-handle').value = u.handle; $('e-name').value = u.name; $('e-email').value = u.email; $('e-bio').value = ''; $('e-ver').checked = u.verified; $('e-role').value = u.role || ''; say('e-msg', '');
  $('e-bio').placeholder = 'اتركها فارغة لعدم التغيير'; $('ued').hidden = false; $('e-handle').focus();
}
const closeEd = () => { $('ued').hidden = true; EU = null; };
$('e-cancel').onclick = closeEd;
$('ued').onclick = (e) => { if (e.target === $('ued')) closeEd(); };
$('e-save').onclick = async () => {
  const b = { handle: $('e-handle').value.trim().toLowerCase(), name: $('e-name').value.trim(), email: $('e-email').value.trim(), verified: $('e-ver').checked, role: $('e-role').value };
  if ($('e-bio').value.trim()) b.bio = $('e-bio').value.trim();
  if (b.handle.length < 3) return say('e-msg', '✕ اسم المستخدم 3 أحرف على الأقل', true);
  try { await sapi('users/' + EU.id, 'PATCH', b); closeEd(); loadUsers(); loadPosts(); } catch (e) { say('e-msg', '✕ ' + e.message, true); }
};
const clear = (k) => async () => { if (await ask(k === 'avatar' ? 'حذف صورة الحساب؟' : 'حذف الغلاف؟')) { await sapi('users/' + EU.id, 'PATCH', { [k]: '' }); say('e-msg', '✓ حُذف'); loadUsers(); } };
$('e-av0').onclick = clear('avatar'); $('e-bn0').onclick = clear('banner');

const vcard = (p, showUser) => `<div class="vc" data-pid="${p.id}">
  <div class="th" style="background-image:url('${esc(p.thumb || '')}')" data-play="${esc(p.video)}"><i>${dur(p.dur)}</i></div>
  <div class="bd"><b title="${esc(p.title)}">${esc(p.title || 'بدون عنوان')}</b>
  <span>${showUser ? `<bdi dir="ltr">@${esc(p.user.handle)}</bdi>${p.user.verified ? ' ' + VB : ''} · ` : ''}${esc(p.game || '—')}</span>
  <span>${p.views} مشاهدة · ${p.likes} إعجاب · ${p.comments} تعليق · <bdi dir="ltr">${mb(p.size || 0)}</bdi></span>
  <div class="row"><a class="ghost" href="/p/${p.id}" target="_blank" rel="noopener">فتح</a><button class="ghost" data-pe="${p.id}">تعديل العنوان</button><button class="ghost danger" data-pd="${p.id}">حذف</button></div></div></div>`;
function wire(root, reload) {
  root.querySelectorAll('[data-play]').forEach((t) => (t.onclick = () => { t.innerHTML = `<video src="${t.dataset.play}" controls autoplay></video>`; t.onclick = null; }));
  root.querySelectorAll('[data-pd]').forEach((b) => (b.onclick = async () => { if (await ask('حذف هذا الفيديو نهائيًا؟')) { await sapi('posts/' + b.dataset.pd, 'DELETE'); reload(); loadUsers(); } }));
  root.querySelectorAll('[data-pe]').forEach((b) => (b.onclick = async () => {
    const card = b.closest('.vc'), cur = card.querySelector('b').textContent;
    const t = prompt('العنوان الجديد', cur); if (t === null) return;
    await sapi('posts/' + b.dataset.pe, 'PATCH', { title: t.trim() }); reload();
  }));
}
async function loadPosts() { const r = await sapi('posts'); const el = $('allposts'); el.innerHTML = r.posts.map((p) => vcard(p, true)).join('') || '<p class="note">لا توجد فيديوهات منشورة</p>'; wire(el, loadPosts); }
async function userVideos(u) {
  $('v-title').innerHTML = `فيديوهات <bdi dir="ltr">@${esc(u.handle)}</bdi>`; $('uvid').hidden = false;
  const show = async () => { const r = await sapi(`users/${u.id}/posts`); const el = $('v-list'); el.innerHTML = r.posts.map((p) => vcard(p, false)).join('') || '<p class="note">لا توجد فيديوهات لهذا الحساب</p>'; wire(el, () => { show(); loadPosts(); }); };
  $('v-list').innerHTML = '<p class="note">جارٍ التحميل…</p>'; show();
}
const closeV = () => { $('uvid').hidden = true; $('v-list').innerHTML = ''; };
$('v-close').onclick = closeV; $('uvid').onclick = (e) => { if (e.target === $('uvid')) closeV(); };

/* ban */
let BU = null;
function banUser(u) { BU = u; $('b-title').innerHTML = `حظر <bdi dir="ltr">@${esc(u.handle)}</bdi>`; $('b-reason').value = ''; $('b-purge').checked = false; say('b-msg', ''); $('uban').hidden = false; $('b-reason').focus(); }
const closeBan = () => { $('uban').hidden = true; BU = null; };
$('b-cancel').onclick = closeBan; $('uban').onclick = (e) => { if (e.target === $('uban')) closeBan(); };
$('b-go').onclick = async () => {
  try { await sapi(`users/${BU.id}/ban`, 'POST', { reason: $('b-reason').value.trim(), purge: $('b-purge').checked }); closeBan(); loadUsers(); loadPosts(); loadBans(); loadStats(); }
  catch (e) { say('b-msg', '✕ ' + e.message, true); }
};
async function loadBans() {
  const r = await sapi('bans'); $('bans-panel').hidden = !r.bans.length;
  $('bans').innerHTML = r.bans.map((b) => `<tr><td dir="ltr" style="text-align:start">${b.handle ? '@' + esc(b.handle) : '<span class="pill">حساب محذوف</span>'}${b.email ? `<br><small style="color:var(--muted)">${esc(b.email)}</small>` : ''}</td><td>${PROV[b.provider] || esc(b.provider)}</td><td>${esc(b.reason || '—')}</td><td>${new Date(b.created).toLocaleDateString('ar-EG')}</td><td><button class="ghost" data-unban="${esc(b.provider)}/${esc(b.pid)}">إلغاء الحظر</button></td></tr>`).join('');
  document.querySelectorAll('[data-unban]').forEach((b) => (b.onclick = async () => { if (await ask('إلغاء هذا الحظر؟')) { await sapi('bans/' + b.dataset.unban, 'DELETE'); loadBans(); loadUsers(); } }));
}

/* reports */
let RST = 'open';
const KIND = { post: 'فيديو', comment: 'تعليق', user: 'حساب' };
async function loadReports() {
  const r = await sapi('reports?status=' + RST);
  const el = $('reports');
  el.innerHTML = r.reports.map((x) => `<div class="rp">
    <div class="th" ${x.thumb ? `style="background-image:url('${esc(x.thumb)}')" data-rv="${esc(x.video)}"` : ''}>${x.thumb ? '' : esc(KIND[x.kind])}</div>
    <div class="bd"><b>${esc(KIND[x.kind])}${x.owner && x.owner.handle ? ` من <bdi dir="ltr">@${esc(x.owner.handle)}</bdi>` : ''}${x.count > 1 ? ` <span class="pill hot">${x.count} بلاغات</span>` : ''}${x.gone ? ' <span class="pill">حُذف</span>' : ''}</b>
      ${x.kind === 'comment' && x.comment ? `<q dir="auto">${esc(x.comment)}</q>` : ''}${x.postTitle ? `<span>الفيديو: ${esc(x.postTitle)}</span>` : ''}
      <em>السبب: ${esc(x.reason || '—')} · من <bdi dir="ltr">@${esc(x.by || '?')}</bdi> · ${new Date(x.created).toLocaleString('ar-EG')}</em></div>
    <div class="acts">${x.status === 'open' ? `${x.kind !== 'user' && !x.gone ? `<button class="ghost danger" data-rr="${x.id}">حذف ${esc(KIND[x.kind])}</button>` : ''}${x.owner && x.owner.id ? `<button class="ghost danger" data-rb="${x.owner.id}">حظر صاحبه</button>` : ''}<button class="ghost" data-rd="${x.id}">تجاهل</button>` : ''}${x.post ? `<a class="ghost" href="/p/${esc(x.post)}" target="_blank" rel="noopener">فتح</a>` : ''}</div>
  </div>`).join('') || `<div class="empty">${RST === 'open' ? 'لا توجد بلاغات مفتوحة' : 'لا توجد بلاغات مغلقة'}</div>`;
  el.querySelectorAll('[data-rv]').forEach((t) => (t.onclick = () => { t.innerHTML = `<video src="${t.dataset.rv}" controls autoplay></video>`; t.onclick = null; }));
  el.querySelectorAll('[data-rr]').forEach((b) => (b.onclick = async () => { if (await ask('حذف هذا المحتوى نهائيًا؟')) { await sapi('reports/' + b.dataset.rr, 'POST', { action: 'remove' }); loadReports(); loadStats(); loadPosts(); } }));
  el.querySelectorAll('[data-rd]').forEach((b) => (b.onclick = async () => { await sapi('reports/' + b.dataset.rd, 'POST', { action: 'dismiss' }); loadReports(); loadStats(); }));
  el.querySelectorAll('[data-rb]').forEach((b) => (b.onclick = async () => { let u = USERS.find((x) => x.id === b.dataset.rb); if (!u) { const r2 = await sapi('users?q=' + encodeURIComponent(b.dataset.rb)); u = r2.users[0]; } if (u) banUser(u); }));
}
document.querySelectorAll('[data-rst]').forEach((b) => (b.onclick = () => { RST = b.dataset.rst; document.querySelectorAll('[data-rst]').forEach((x) => x.classList.toggle('on', x === b)); loadReports(); }));

/* community numbers */
async function loadStats() {
  const s = await sapi('stats'), t = s.totals;
  $('cs-tot').innerHTML = `<span><b>${t.users}</b> حساب</span><span><b>${t.signins7}</b> نشط هذا الأسبوع</span><span><b>${t.posts}</b> فيديو</span><span><b>${t.views}</b> مشاهدة</span><span><b>${t.likes}</b> إعجاب</span><span><b>${t.comments}</b> تعليق</span><span><b dir="ltr">${mb(t.bytes)}</b> / <i dir="ltr">${mb(t.capBytes)}</i></span>${t.banned ? `<span><b>${t.banned}</b> محظور</span>` : ''}`;
  const day = (i) => new Date(s.start + i * 864e5).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
  const bars = (a) => { const mx = Math.max(1, ...a); return a.map((n, i) => `<i data-n="${n}" data-t="${day(i)}: ${n}" style="height:${Math.max(2, (n / mx) * 100)}%"></i>`).join(''); };
  $('ch-users').innerHTML = bars(s.newUsers); $('ch-posts').innerHTML = bars(s.newPosts);
  $('cs-games').innerHTML = s.games.map((g) => `<li>${esc(g.game)} <span>· ${g.n} فيديو · ${g.v} مشاهدة</span></li>`).join('') || '<li><span>لا يوجد بعد</span></li>';
  $('cs-heavy').innerHTML = s.heavy.map((u) => `<li><bdi dir="ltr">@${esc(u.handle)}</bdi> <span>· ${u.posts} فيديو · <bdi dir="ltr">${mb(u.bytes)}</bdi></span></li>`).join('') || '<li><span>لا يوجد بعد</span></li>';
  $('rep-n').hidden = !t.openReports; $('rep-n').textContent = t.openReports;
}

if (KEY) login(true); else lockedFocus();
