// Qumrh 1.4.4 — direct messages: talk to your friends inside Qumrh.
// The list of chats on one side, the open chat on the other. You choose who may write to you: everyone, only people
// you follow, or nobody. Blocking someone also stops their messages.
const DM = { chats: [], open: null, msgs: [], can: true, why: '', q: '', listTm: 0, threadTm: 0, unread: 0, sending: false, re: null };
const DM_RX = ['❤️', '😂', '😮', '😢', '🔥', '👍'];
const dmShort = (b) => (/^https?:\/\/\S+\/p\/\w+$/.test(b) ? DL('🎬 مقطع', '🎬 A clip') : b);
const DL = (ar, en) => (S.settings.language === 'en' ? en : ar);
const DMI = {
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4 3.5V16h0A2 2 0 0 1 4 14z"/><path d="M8.5 9h7M8.5 12h4"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12 2-12 2z"/></svg>',
  dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5.5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="18.5" r="1.7"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3 5 6v5.5c0 4.2 2.9 7.6 7 9.5 4.1-1.9 7-5.3 7-9.5V6z"/><path d="M12 8v5M12 16v.5"/></svg>',
  smile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c.9 1.3 2 2 3.500 2s2.600-.7 3.500-2M9 9.600v.4M15 9.600v.4"/></svg>',
  reply: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9.500 6 4 11.500 9.500 17M4.500 11.500H14a6 6 0 0 1 6 6V19"/></svg>',
  bin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.200 11v5M13.800 11v5"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
};
const dmApi = (method, path, body) => call('cm:api', method, path, body);
const dmTime = (t) => { const d = new Date(t), now = new Date(); const same = d.toDateString() === now.toDateString(); return same ? d.toLocaleTimeString(DL('ar-EG-u-nu-latn', 'en-GB'), { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString(DL('ar-EG-u-nu-latn', 'en-GB'), { day: 'numeric', month: 'short' }); };
const WHY = () => ({ blocked: DL('لا يمكنك مراسلة هذا الحساب.', 'You can’t message this account.'), closed: DL('أغلق هذا اللاعب رسائله.', 'This player has turned messages off.'), followers: DL('هذا اللاعب يستقبل الرسائل ممن يتابعهم فقط.', 'This player only gets messages from people they follow.') });

// ---- the top-bar button + unread count ----
function dmButton() {
  let b = $('#tb-dm');
  const bell = $('#tb-bell'); if (!bell) return;
  if (!b) { b = document.createElement('button'); b.id = 'tb-dm'; b.className = 'tb-bell tb-dm'; b.type = 'button'; b.innerHTML = DMI.chat + '<i hidden></i>'; bell.parentNode.insertBefore(b, bell); b.onclick = () => go('messages'); }
  b.hidden = !(typeof CM !== 'undefined' && CM.me);
  b.title = DL('الرسائل', 'Messages');
  dmBadge(DM.unread);
}
function dmBadge(n) { DM.unread = n || 0; const i = $('#tb-dm i'); if (!i) return; i.hidden = !DM.unread; i.textContent = DM.unread > 99 ? '99+' : String(DM.unread); }
function dmCount() { if (typeof CM === 'undefined' || !CM.me || document.hidden) return; dmApi('GET', '/api/s/dm/count').then((r) => { if (r.unread > DM.unread && S.view !== 'messages' && typeof sfxNote === 'function') sfxNote(); dmBadge(r.unread); }).catch(() => {}); }
setInterval(() => { dmButton(); dmCount(); }, 45000);
window.addEventListener('focus', () => { dmButton(); dmCount(); });
// 1.5.0: said by the server the moment it happens
window.smrh.on('live', (m) => {
  if (m.t === 'dm') { dmCount(); if (S.view === 'messages' && !document.hidden) { dmLoadList(); if (DM.open) dmPull(); } }
  if (m.t === 'n' && typeof cmNotesNow === 'function') cmNotesNow();
});
setTimeout(() => { dmButton(); dmCount(); }, 4000);

// ---- the page ----
async function renderMessages() {
  const root = $('#view-messages'); if (!root) return;
  if (typeof CM === 'undefined' || !CM.me) { root.innerHTML = `<div class="dm-empty-all"><div class="dm-big">${DMI.chat}</div><h3>${DL('سجّل الدخول لتراسل أصدقاءك', 'Sign in to message your friends')}</h3></div>`; return; }
  root.innerHTML = `<div class="dm">
    <aside class="dm-side">
      <button class="dm-new" id="dm-new" type="button">${DMI.plus}<span>${DL('محادثة جديدة', 'New chat')}</span></button>
      <label class="dm-find">${DMI.search}<input id="dm-q" placeholder="${DL('ابحث في المحادثات…', 'Find a conversation…')}" value="${esc(DM.q)}" dir="auto"></label>
      <div class="dm-list" id="dm-list"><div class="dm-ph"><div class="spin"></div></div></div>
      <button class="dm-who" id="dm-who" type="button">${DMI.shield}<span>${DL('من يستطيع مراسلتي', 'Who can message me')}</span></button>
    </aside>
    <section class="dm-main" id="dm-main"></section>
  </div>`;
  $('#dm-new').onclick = dmNew;
  $('#dm-who').onclick = dmWho;
  $('#dm-q').oninput = (e) => { DM.q = e.target.value; dmDrawList(); };
  dmDrawMain();
  await dmLoadList();
  if (DM.open) dmOpen(DM.open.handle, true); else if (DM.chats.length) dmOpen(DM.chats[0].user.handle, true);
  dmTimers();
}
function dmTimers() {
  clearInterval(DM.listTm); clearInterval(DM.threadTm);
  DM.listTm = setInterval(() => { if (S.view !== 'messages') { clearInterval(DM.listTm); clearInterval(DM.threadTm); return; } if (!document.hidden) dmLoadList(); }, 10000);
  DM.threadTm = setInterval(() => { if (S.view === 'messages' && !document.hidden && DM.open) dmPull(); }, 3000);
}
async function dmLoadList() {
  try { const r = await dmApi('GET', '/api/s/dm'); DM.chats = r.chats || []; } catch { if (!DM.chats.length && $('#dm-list')) $('#dm-list').innerHTML = `<p class="dm-none">${DL('تعذّر تحميل الرسائل.', 'Couldn’t load messages.')}</p>`; return; }
  dmBadge(DM.chats.reduce((a, c) => a + (DM.open && c.user.handle === DM.open.handle ? 0 : c.unread), 0));
  dmDrawList();
}
function dmDrawList() {
  const el = $('#dm-list'); if (!el) return;
  const q = DM.q.trim().toLowerCase();
  const l = DM.chats.filter((c) => !q || (c.user.name || '').toLowerCase().includes(q) || c.user.handle.toLowerCase().includes(q));
  if (!l.length) { el.innerHTML = `<p class="dm-none">${q ? DL('لا توجد نتائج.', 'No results.') : DL('لا توجد محادثات بعد. ابدأ واحدة مع صديق.', 'No chats yet. Start one with a friend.')}</p>`; return; }
  el.innerHTML = l.map((c) => `<button type="button" class="dm-row ${DM.open && DM.open.handle === c.user.handle ? 'on' : ''} ${c.unread ? 'new' : ''}" data-dm="${esc(c.user.handle)}">
    ${avatarHtml(c.user, 40)}<span class="dm-rt"><b>${nameHtml(c.user)}</b><small dir="auto">${c.last.mine ? DL('أنت: ', 'You: ') : ''}${esc(dmShort(c.last.body))}</small></span>
    <span class="dm-rm"><em>${dmTime(c.last.created)}</em>${c.unread ? `<i>${c.unread > 9 ? '9+' : c.unread}</i>` : ''}</span></button>`).join('');
  $$('[data-dm]', el).forEach((b) => (b.onclick = () => dmOpen(b.dataset.dm)));
}
function dmDrawMain() {
  const el = $('#dm-main'); if (!el) return;
  if (!DM.open) { el.innerHTML = `<div class="dm-empty"><div class="dm-big">${DMI.chat}</div><h3>${DL('رسائلك', 'Your messages')}</h3><p>${DL('اختر محادثة، أو ابدأ محادثة جديدة مع صديق.', 'Pick a chat, or start a new one with a friend.')}</p><button class="btn brass" id="dm-new2">${DMI.plus} ${DL('محادثة جديدة', 'New chat')}</button></div>`; $('#dm-new2').onclick = dmNew; return; }
  const u = DM.open.user || { handle: DM.open.handle, name: DM.open.handle };
  let warn = true; try { warn = localStorage.getItem('dmWarn') !== '0'; } catch {}
  el.innerHTML = `<header class="dm-head"><button class="dm-who2" data-prof="${esc(u.handle)}">${avatarHtml(u, 34)}<span><b>${nameHtml(u)}</b><small dir="ltr">@${esc(u.handle)}</small></span></button><span class="grow"></span><button class="dm-ic" id="dm-more" title="${DL('المزيد', 'More')}">${DMI.dots}</button></header>
    ${warn ? `<div class="dm-warn">${DMI.shield}<span>${DL('احذر من الاحتيال: فريق Qumrh لن يطلب كلمة مرورك أبدًا. لا تشارك بياناتك ولا تفتح روابط لا تعرفها.', 'Beware of scams: the Qumrh team will never ask for your password. Don’t share personal info or open links you don’t recognise.')}</span><button class="dm-ic sm" id="dm-warn-x" aria-label="✕">${DMI.x}</button></div>` : ''}
    <div class="dm-msgs" id="dm-msgs"><div class="dm-ph"><div class="spin"></div></div></div>
    <form class="dm-compose" id="dm-form">${DM.can ? `<input id="dm-in" maxlength="1000" autocomplete="off" dir="auto" placeholder="${DL('اكتب رسالة…', 'Write a message…')}"><button class="dm-send" type="submit" aria-label="${DL('إرسال', 'Send')}">${DMI.send}</button>` : `<p class="dm-cant">${esc(WHY()[DM.why] || '')}</p>`}</form>`;
  $('[data-prof]', el).onclick = () => { if (typeof cmProfile === 'function') { go('home'); cmProfile(u.handle); } };
  if ($('#dm-warn-x')) $('#dm-warn-x').onclick = () => { try { localStorage.setItem('dmWarn', '0'); } catch {} $('.dm-warn').remove(); };
  $('#dm-more').onclick = (e) => dmMenu(e.currentTarget, u);
  $('#dm-form').onsubmit = (e) => { e.preventDefault(); dmSend(); };
  dmDrawMsgs(true);
  const i = $('#dm-in'); if (i) setTimeout(() => i.focus(), 30);
}
function dmDrawMsgs(toEnd) {
  const el = $('#dm-msgs'); if (!el) return;
  const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  if (!DM.msgs.length) { el.innerHTML = `<p class="dm-start">${DL('قل مرحبًا 👋', 'Say hi 👋')}</p>`; return; }
  let html = '', lastDay = '';
  for (let k = 0; k < DM.msgs.length; k++) {
    const m = DM.msgs[k], day = new Date(m.created).toDateString();
    if (day !== lastDay) { lastDay = day; html += `<div class="dm-day"><span>${new Date(m.created).toLocaleDateString(DL('ar-EG-u-nu-latn', 'en-GB'), { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>`; }
    const nx = DM.msgs[k + 1], tail = !nx || nx.mine !== m.mine || nx.created - m.created > 5 * 60e3;
    const q = m.re ? `<button type="button" class="dm-q" ${m.re.gone ? 'disabled' : `data-q="${esc(m.re.id)}"`}><b>${m.re.gone ? '' : m.re.mine ? DL('أنت', 'You') : esc((DM.open && DM.open.user && DM.open.user.name) || '')}</b><span dir="auto">${m.re.gone ? DL('رسالة محذوفة', 'Deleted message') : esc(dmShort(m.re.body || ''))}</span></button>` : '';
    const rx = m.my || m.his ? `<button type="button" class="dm-rx" data-rx="${esc(m.id)}">${m.his && m.his !== m.my ? m.his : ''}${m.my || ''}${m.my && m.his && m.my === m.his ? '<i>2</i>' : ''}</button>` : '';
    html += `<div class="dm-b ${m.mine ? 'me' : 'them'} ${tail || rx ? 'tail' : ''} ${m.pending ? 'pend' : ''}" data-m="${esc(m.id)}">${m.pending ? '' : `<span class="dm-do"><button type="button" data-do="rx" title="${DL('تفاعل', 'React')}">${DMI.smile}</button><button type="button" data-do="re" title="${DL('رد', 'Reply')}">${DMI.reply}</button>${m.mine ? `<button type="button" data-do="del" title="${DL('حذف', 'Delete')}">${DMI.bin}</button>` : ''}</span>`}<div class="dm-bb">${q}<p dir="auto">${esc(m.body)}</p></div>${rx}${tail ? `<time>${dmTime(m.created)}${m.mine && m.seen ? ' · ' + DL('شوهدت', 'Seen') : ''}</time>` : ''}</div>`;
  }
  el.innerHTML = html;
  $$('[data-m]', el).forEach((b) => (b.onclick = (e) => {
    const m = DM.msgs.find((x) => x.id === b.dataset.m), d = e.target.closest('[data-do]'), q = e.target.closest('[data-q]'); if (!m) return;
    if (q) { const t = el.querySelector(`[data-m="${CSS.escape(q.dataset.q)}"]`); if (t) { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); t.classList.add('hit'); setTimeout(() => t.classList.remove('hit'), 1300); } return; }
    if (e.target.closest('[data-rx]')) return dmPickRx(e.target.closest('[data-rx]'), m);
    if (!d) return;
    if (d.dataset.do === 'rx') dmPickRx(d, m);
    if (d.dataset.do === 're') { DM.re = m; dmDrawRe(); const i = $('#dm-in'); if (i) i.focus(); }
    if (d.dataset.do === 'del') dmTakeBack(m);
  }));
  if (toEnd || near) el.scrollTop = el.scrollHeight;
}
/** The strip over the box: which message is being answered. */
function dmDrawRe() {
  const f = $('#dm-form'); if (!f) return; const old = $('.dm-re'); if (old) old.remove(); if (!DM.re) return;
  const d = document.createElement('div'); d.className = 'dm-re';
  d.innerHTML = `${DMI.reply}<span><b>${DM.re.mine ? DL('رد على رسالتك', 'Replying to yourself') : DL('رد على ', 'Replying to ') + esc((DM.open && DM.open.user && DM.open.user.name) || '')}</b><small dir="auto">${esc(dmShort(DM.re.body))}</small></span><button type="button" class="dm-ic" aria-label="${DL('إلغاء', 'Cancel')}">${DMI.x}</button>`;
  f.parentNode.insertBefore(d, f); $('button', d).onclick = () => { DM.re = null; dmDrawRe(); };
}
function dmPickRx(anchor, m) {
  document.querySelectorAll('.dm-pop').forEach((p) => p.remove());
  const pop = document.createElement('div'); pop.className = 'dm-pop dm-rxs'; pop.innerHTML = DM_RX.map((e) => `<button type="button" class="${m.my === e ? 'on' : ''}">${e}</button>`).join('');
  document.body.appendChild(pop); const r = anchor.getBoundingClientRect(); pop.style.top = Math.max(8, r.top - pop.offsetHeight - 6) + 'px'; pop.style.left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, r.left + r.width / 2 - pop.offsetWidth / 2)) + 'px';
  const close = (e) => { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('pointerdown', close, true); } }; setTimeout(() => document.addEventListener('pointerdown', close, true), 0);
  $$('button', pop).forEach((b, i) => (b.onclick = async () => {
    pop.remove(); document.removeEventListener('pointerdown', close, true);
    const was = m.my || '', e = was === DM_RX[i] ? '' : DM_RX[i], h = DM.open && DM.open.handle; if (!h) return;
    m.my = e; dmDrawMsgs(false); DM.touch = Date.now();
    try { await dmApi('POST', `/api/s/dm/${encodeURIComponent(h)}/${m.id}`, { react: e }); } catch { m.my = was; dmDrawMsgs(false); flash(DL('لم يصل التفاعل', 'The reaction wasn’t sent'), 3000); }
  }));
}
async function dmTakeBack(m) {
  const h = DM.open && DM.open.handle; if (!h || !confirm(DL('حذف هذه الرسالة عندك وعند الطرف الآخر؟', 'Delete this message for both of you?'))) return;
  try { DM.touch = Date.now(); await dmApi('DELETE', `/api/s/dm/${encodeURIComponent(h)}/${m.id}`); DM.msgs = DM.msgs.filter((x) => x !== m).map((x) => (x.re && x.re.id === m.id ? { ...x, re: { id: m.id, gone: true } } : x)); if (DM.re === m) { DM.re = null; dmDrawRe(); } dmDrawMsgs(false); dmLoadList(); } catch { flash(DL('تعذّر الحذف', 'Couldn’t delete'), 3000); }
}
async function dmOpen(handle, quiet) {
  if (S.view !== 'messages') { DM.open = { handle }; go('messages'); return; }
  DM.open = { handle, user: (DM.chats.find((c) => c.user.handle === handle) || {}).user }; DM.msgs = []; DM.can = true; DM.why = ''; DM.re = null;
  dmDrawList(); dmDrawMain();
  try {
    const r = await dmApi('GET', '/api/s/dm/' + encodeURIComponent(handle));
    if (!DM.open || DM.open.handle !== handle) return;
    DM.open.user = r.user; DM.msgs = r.msgs || []; const was = DM.can; DM.can = r.can; DM.why = r.why;
    if (was !== DM.can || !quiet) dmDrawMain(); else dmDrawMsgs(true);
    const c = DM.chats.find((x) => x.user.handle === handle); if (c && c.unread) { c.unread = 0; dmDrawList(); dmBadge(DM.chats.reduce((a, x) => a + x.unread, 0)); }
  } catch (e) { const el = $('#dm-msgs'); if (el) el.innerHTML = `<p class="dm-none">${esc(typeof friendly === 'function' ? friendly(e.message) : e.message)}</p>`; }
}
async function dmPull() {
  const h = DM.open && DM.open.handle; if (!h || DM.sending) return;
  try {
    const at = Date.now(), r = await dmApi('GET', '/api/s/dm/' + encodeURIComponent(h));
    if (!DM.open || DM.open.handle !== h || (DM.touch || 0) >= at || $('.dm-rxs')) return; // something was changed here meanwhile: the next look has it
    const sig = (l) => l.map((m) => m.id + (m.seen ? 1 : 0) + (m.my || '') + '/' + (m.his || '') + (m.re && m.re.gone ? 'x' : '')).join(',');
    if (sig(r.msgs || []) !== sig(DM.msgs.filter((m) => !m.pending))) { DM.msgs = r.msgs || []; dmDrawMsgs(false); }
    if (r.can !== DM.can) { DM.can = r.can; DM.why = r.why; dmDrawMain(); }
  } catch {}
}
async function dmSend() {
  const i = $('#dm-in'); if (!i) return; const body = i.value.trim(); if (!body || !DM.open) return;
  const h = DM.open.handle, tmp = { id: 'tmp' + Date.now(), body, created: Date.now(), mine: true, pending: true }, re = DM.re; if (re) tmp.re = { id: re.id, body: re.body, mine: re.mine };
  DM.re = null; dmDrawRe(); i.value = ''; DM.msgs.push(tmp); dmDrawMsgs(true); DM.sending = true;
  try {
    const r = await dmApi('POST', '/api/s/dm/' + encodeURIComponent(h), { body, ...(re ? { re: re.id } : {}) });
    const k = DM.msgs.indexOf(tmp); if (k >= 0) DM.msgs[k] = r.msg; dmDrawMsgs(true);
    dmLoadList();
  } catch (e) {
    DM.msgs = DM.msgs.filter((m) => m !== tmp); dmDrawMsgs(true); i.value = body; if (re) { DM.re = re; dmDrawRe(); }
    const k = String(e.message); flash(WHY()[(k.match(/blocked|closed|followers/) || [])[0]] || (/slow/.test(k) ? DL('أبطئ قليلًا', 'Slow down a little') : DL('لم تُرسل الرسالة', 'The message wasn’t sent')), 3500);
    if (/blocked|closed|followers/.test(k)) dmOpen(h, true);
  } finally { DM.sending = false; }
}
function dmMenu(anchor, u) {
  document.querySelectorAll('.dm-pop').forEach((p) => p.remove());
  const pop = document.createElement('div'); pop.className = 'dm-pop';
  pop.innerHTML = `<button data-a="prof">${DL('عرض الملف الشخصي', 'View profile')}</button><button data-a="who">${DL('من يستطيع مراسلتي', 'Who can message me')}</button><button data-a="del" class="red">${DL('حذف المحادثة', 'Delete chat')}</button>`;
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect(); pop.style.top = r.bottom + 6 + 'px'; pop.style.left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, r.right - pop.offsetWidth)) + 'px';
  const close = (e) => { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('pointerdown', close, true); } };
  setTimeout(() => document.addEventListener('pointerdown', close, true), 0);
  pop.onclick = async (e) => {
    const a = e.target.closest('[data-a]'); if (!a) return; pop.remove();
    if (a.dataset.a === 'prof' && typeof cmProfile === 'function') { go('home'); cmProfile(u.handle); }
    if (a.dataset.a === 'who') dmWho();
    if (a.dataset.a === 'del') {
      if (!confirm(DL('حذف هذه المحادثة من عندك؟ ستبقى عند الطرف الآخر.', 'Delete this chat for you? It stays for the other person.'))) return;
      try { await dmApi('DELETE', '/api/s/dm/' + encodeURIComponent(u.handle)); DM.open = null; DM.msgs = []; await dmLoadList(); dmDrawMain(); } catch { flash(DL('تعذّر الحذف', 'Couldn’t delete'), 3000); }
    }
  };
}
async function dmWho() {
  let mode = 'all'; try { mode = (await dmApi('GET', '/api/s/dm/settings')).mode; } catch {}
  const opts = [['all', DL('الجميع', 'Everyone'), DL('أي لاعب يستطيع مراسلتك', 'Any player can message you')], ['followers', DL('من أتابعهم فقط', 'Only people I follow'), DL('ومن راسلتهم من قبل', 'and people you already wrote to')], ['none', DL('لا أحد', 'Nobody'), DL('الرسائل مغلقة', 'Messages are off')]];
  const m = modal(`<h3>${DL('من يستطيع مراسلتي', 'Who can message me')}</h3><div class="dm-opts">${opts.map(([k, a, b]) => `<label class="dm-opt"><input type="radio" name="dmw" value="${k}" ${k === mode ? 'checked' : ''}><span><b>${a}</b><small>${b}</small></span></label>`).join('')}</div><div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn brass" id="dmw-ok">${DL('حفظ', 'Save')}</button></div>`);
  $('#dmw-ok', m.el).onclick = async () => {
    const v = ($('input[name=dmw]:checked', m.el) || {}).value || 'all';
    try { await dmApi('POST', '/api/s/dm/settings', { mode: v }); flash(DL('تم الحفظ', 'Saved'), 2000); m.close(); } catch { flash(DL('تعذّر الحفظ', 'Couldn’t save'), 3000); }
  };
}
async function dmNew() {
  const m = modal(`<h3>${DL('محادثة جديدة', 'New chat')}</h3><label class="dm-find big">${DMI.search}<input id="dmn-q" placeholder="${DL('ابحث عن لاعب…', 'Search for a player…')}" dir="auto"></label><div class="dm-pick" id="dmn-l"><div class="dm-ph"><div class="spin"></div></div></div>`);
  m.el.classList.add('dm-newm');
  const el = $('#dmn-l', m.el), q = $('#dmn-q', m.el);
  const draw = (users, head) => { const l = users.filter((u) => !u.isMe && !(CM.me && u.id === CM.me.id)); el.innerHTML = (head ? `<div class="dm-ph-h">${head}</div>` : '') + (l.length ? l.map((u) => `<button class="dm-row" data-h="${esc(u.handle)}">${avatarHtml(u, 38)}<span class="dm-rt"><b>${nameHtml(u)}</b><small dir="ltr">@${esc(u.handle)}</small></span></button>`).join('') : `<p class="dm-none">${DL('لا يوجد أحد هنا.', 'No one here.')}</p>`); $$('[data-h]', el).forEach((b) => (b.onclick = () => { m.close(); dmOpen(b.dataset.h); })); };
  try { const r = await dmApi('GET', `/api/s/u/${encodeURIComponent(CM.me.handle)}/following`); draw(r.users || [], DL('من تتابعهم', 'People you follow')); } catch { draw([], ''); }
  let seq = 0, tm = 0;
  q.oninput = () => { clearTimeout(tm); tm = setTimeout(async () => { const v = q.value.trim(), my = ++seq; if (!v) return; try { const r = await dmApi('GET', '/api/s/search?q=' + encodeURIComponent(v)); if (my === seq) draw(r.users || [], ''); } catch {} }, 220); };
  setTimeout(() => q.focus(), 30);
}
/** From a profile: write to this player. */
function dmTo(handle) { DM.open = { handle }; go('messages'); }
