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
    load();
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

if (KEY) login(true); else lockedFocus();
