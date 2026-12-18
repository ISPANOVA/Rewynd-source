// Qumrh on the web: a clip page and a profile page, with sign-in using the same account as the app
'use strict';
const T = {
  en: { gid_copied: 'Copied:', explore: 'Explore', ex_h: 'The best clips <b>this week</b>', ex_none: 'No clips were posted this week yet. Check back soon.', ex_sub: 'The most watched and liked Qumrh clips, and what players tag them with.', ex_tags: 'Popular hashtags', ex_games: 'Games', pinned_c: 'Pinned', hashtag: 'Hashtag', tag_n: '{n} clips', tag_none: 'No clips with this hashtag yet', save: 'Save', saved: 'Saved', saved_ok: 'Saved', unsaved: 'Removed from Saved', t_clips: 'Clips', t_saved: 'Saved', no_saved: 'No saved clips yet', block: 'Block', unblock: 'Unblock', mute: 'Mute', unmute: 'Unmute', more: 'More',
    block_q: 'Block this account? They won’t see your profile or clips, and can’t comment, react or follow you.', blocked_h: 'You blocked this account', muted: 'Muted', lv: 'Level', lv_left: '{n} points to level {l}',
    get: 'Get Qumrh — free', privacy: 'Privacy', terms: 'Terms', signin: 'Sign in', signout: 'Sign out', myprof: 'My profile',
    si_h: 'Sign in to Qumrh', si_s: 'Use the same account you use in the Qumrh app.', with_dc: 'Continue with Discord', with_g: 'Continue with Google', or: 'or',
    user: 'Username', pass: 'Password', go: 'Sign in', code_h: 'Check your e-mail', code_s: 'Enter the 6-digit code we sent to', code: 'Code', confirm: 'Confirm', resend: 'Send a new code',
    no_acc: 'No account yet? Sign in with Discord or Google, or', get_app: 'get the free app', waiting: 'Finish signing in, in the window that opened…',
    e_wrong: 'Wrong username or password.', e_many: 'Too many tries. Wait a few minutes.', e_banned: 'This account is banned.', e_code: 'That code is not right.', e_exp: 'The code expired. Send a new one.', e_net: 'Could not connect. Try again.', e_popup: 'Allow pop-ups for this site, then try again.',
    like: 'Like', share: 'Copy link', copied: 'Link copied', follow: 'Follow', following: 'Following', comments: 'Comments', c_ph: 'Add a comment…', send: 'Send', reply: 'Reply', del: 'Delete', replying: 'Replying to', signin_c: 'Sign in to comment and like',
    no_c: 'No comments yet. Be the first!', views: 'views', likes: 'likes', clips: 'Clips', followers: 'Followers', following2: 'Following', likes2: 'Likes', views2: 'Views', more: 'More from', no_clips: 'No clips yet',
    link_only: 'Only people with the link can see this clip', only_fol: 'Followers only', only_me: 'Only you can see this clip',
    nf_h: 'This clip is not available', nf_u: 'This player was not found', nf_s: 'It may have been removed, or it is private.', nf_s2: 'If it is for followers only, sign in to see it.',
    promo_b: 'Clip your games with Qumrh', promo_p: 'Free for Windows. Save the last minutes with a shortcut or a word, then post them here.', dl: 'Download free',
    slow: 'Slow down a little.', dup: 'You already said that.', ago_s: 'now', ago_m: 'm', ago_h: 'h', ago_d: 'd' },
  ar: { gid_copied: 'اتنسخ:', explore: 'استكشف', ex_h: 'أفضل مقاطع <b>الأسبوع</b>', ex_none: 'لا توجد مقاطع منشورة هذا الأسبوع بعد. ارجع قريبًا.', ex_sub: 'أكثر مقاطع Qumrh مشاهدة وإعجابًا، والهاشتاجات التي يستخدمها اللاعبون.', ex_tags: 'هاشتاجات رائجة', ex_games: 'الألعاب', pinned_c: 'مثبّت', hashtag: 'هاشتاج', tag_n: '{n} مقطع', tag_none: 'لا توجد مقاطع بهذا الهاشتاج بعد', save: 'حفظ', saved: 'محفوظ', saved_ok: 'اتحفظ', unsaved: 'اتشال من المحفوظات', t_clips: 'المقاطع', t_saved: 'المحفوظات', no_saved: 'لم تحفظ مقاطع بعد', block: 'حظر', unblock: 'إلغاء الحظر', mute: 'كتم', unmute: 'إلغاء الكتم', more: 'المزيد',
    block_q: 'تحظر هذا الحساب؟ لن يرى ملفك أو مقاطعك، ولن يقدر يعلّق أو يتفاعل أو يتابعك.', blocked_h: 'حظرت هذا الحساب', muted: 'مكتوم', lv: 'المستوى', lv_left: 'باقي {n} نقطة على المستوى {l}',
    get: 'حمّل Qumrh مجانًا', privacy: 'الخصوصية', terms: 'الشروط', signin: 'تسجيل الدخول', signout: 'تسجيل الخروج', myprof: 'ملفي الشخصي',
    si_h: 'سجّل الدخول إلى Qumrh', si_s: 'استخدم الحساب نفسه الذي تستخدمه في برنامج Qumrh.', with_dc: 'المتابعة باستخدام Discord', with_g: 'المتابعة باستخدام Google', or: 'أو',
    user: 'اسم المستخدم', pass: 'كلمة المرور', go: 'دخول', code_h: 'افحص بريدك', code_s: 'اكتب الرمز المكوّن من 6 أرقام الذي أرسلناه إلى', code: 'الرمز', confirm: 'تأكيد', resend: 'إرسال رمز جديد',
    no_acc: 'ليس لديك حساب؟ ادخل بـ Discord أو Google، أو', get_app: 'حمّل البرنامج المجاني', waiting: 'أكمل تسجيل الدخول في النافذة التي فُتحت…',
    e_wrong: 'اسم المستخدم أو كلمة المرور غير صحيحة.', e_many: 'محاولات كثيرة. انتظر بضع دقائق.', e_banned: 'هذا الحساب محظور.', e_code: 'الرمز غير صحيح.', e_exp: 'انتهت صلاحية الرمز. اطلب رمزًا جديدًا.', e_net: 'تعذّر الاتصال. حاول مرة أخرى.', e_popup: 'اسمح بالنوافذ المنبثقة لهذا الموقع ثم حاول مرة أخرى.',
    like: 'إعجاب', share: 'نسخ الرابط', copied: 'تم نسخ الرابط', follow: 'متابعة', following: 'تتابعه', comments: 'التعليقات', c_ph: 'اكتب تعليقًا…', send: 'إرسال', reply: 'رد', del: 'حذف', replying: 'رد على', signin_c: 'سجّل الدخول لتعلّق وتعجب باللقطة',
    no_c: 'لا توجد تعليقات بعد. كن أول من يعلّق!', views: 'مشاهدة', likes: 'إعجاب', clips: 'اللقطات', followers: 'المتابِعون', following2: 'يتابع', likes2: 'الإعجابات', views2: 'المشاهدات', more: 'المزيد من', no_clips: 'لا توجد لقطات بعد',
    link_only: 'لا يرى هذه اللقطة إلا من معه الرابط', only_fol: 'للمتابعين فقط', only_me: 'هذه اللقطة تظهر لك أنت فقط',
    nf_h: 'هذه اللقطة غير متاحة', nf_u: 'لم نجد هذا اللاعب', nf_s: 'ربما حُذفت، أو أنها خاصة.', nf_s2: 'لو كانت للمتابعين فقط، سجّل الدخول لتراها.',
    promo_b: 'سجّل لقطات ألعابك مع Qumrh', promo_p: 'مجاني على ويندوز. احفظ آخر الدقائق باختصار أو بكلمة، ثم انشرها هنا.', dl: 'حمّل مجانًا',
    slow: 'تمهّل قليلًا.', dup: 'كتبت هذا التعليق بالفعل.', ago_s: 'الآن', ago_m: 'د', ago_h: 'س', ago_d: 'ي' },
};
let lang = (() => { try { const q = new URLSearchParams(location.search).get('lang'); if (q === 'ar' || q === 'en') return q; const s = localStorage.getItem('lang'); if (s === 'ar' || s === 'en') return s; } catch (e) {} return /^ar/i.test(navigator.language || '') ? 'ar' : 'en'; })();
const L = (k) => T[lang][k] || T.en[k] || k;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (x) => x >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : x >= 1e3 ? (x / 1e3).toFixed(1) + 'K' : String(x || 0);
const dur = (s) => { s = Math.round(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const ago = (t) => { const s = (Date.now() - t) / 1000; if (s < 60) return L('ago_s'); if (s < 3600) return Math.floor(s / 60) + L('ago_m'); if (s < 86400) return Math.floor(s / 3600) + L('ago_h'); if (s < 86400 * 30) return Math.floor(s / 86400) + L('ago_d'); return new Date(t).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }); };
const LOGO = '<svg viewBox="0 0 256 256"><path d="M232 128 V232 H128 A104 104 0 1 1 232 128 Z M76 128 L126 95 L126 161 Z M126 128 L176 95 L176 161 Z" fill="currentColor" fill-rule="evenodd"/></svg>';
const I = {
  heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.4C.9 8 3 4 6.9 4c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3C21 4 23.1 8 21.6 11.6 19.5 16.4 12 21 12 21z"/></svg>',
  save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M6.5 3.5h11a1 1 0 0 1 1 1v15.6a.6.6 0 0 1-1 .5L12 16.8l-5.5 3.8a.6.6 0 0 1-1-.5V4.5a1 1 0 0 1 1-1z"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  pad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 9h4M8 7v4M15 10h.01M18 8h.01"/><path d="M17.3 5H6.7A4 4 0 0 0 2.7 8.6L2 15a3 3 0 0 0 5.3 2l1.6-2h6.2l1.6 2A3 3 0 0 0 22 15l-.7-6.4A4 4 0 0 0 17.3 5z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.4 3.4 0 0 1 0 6.4M18.5 14.8c1.7.8 2.7 2.5 3 5.2"/></svg>',
  dc: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.3 4.4A19.7 19.7 0 0 0 15.4 3l-.6 1.3a18.3 18.3 0 0 0-5.5 0L8.6 3a19.6 19.6 0 0 0-4.9 1.5C.6 9.1-.3 13.7.1 18.2a19.8 19.8 0 0 0 6 3l1.3-2a12.8 12.8 0 0 1-2-1l.5-.4a14.1 14.1 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.7 19.7 0 0 0 6-3c.5-5.2-.8-9.8-3.6-13.8zM8 15.4c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.6 8 10.6s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z"/></svg>',
  g: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z"/></svg>',
};
const vb = (u) => u && u.verified ? '<svg class="vb" viewBox="0 0 24 24" width="17" height="17"><path fill="#1d9bf0" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34z"/><path fill="#fff" d="M10.54 16.2 6.8 12.46l1.41-1.41 2.33 2.33 5.25-5.25 1.41 1.41z"/></svg>' : '';
const rb = (u) => u && u.role === 'dev' ? '<span class="rb dev" title="Qumrh developer"><svg viewBox="0 0 24 24" width="11" height="11"><path d="m9 8-4 4 4 4M15 8l4 4-4 4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' : u && u.role === 'team' ? '<span class="rb team">Qumrh team</span>' : '';
const nm = (u) => `<bdi dir="auto" class="${u.role === 'dev' ? 'nm-dev' : ''} ${/^(glow|gradient|rainbow)$/.test(u.nfx || '') ? 'nfx-' + u.nfx : ''}">${e(u.name)}</bdi>${vb(u)}${rb(u)}${u.pro ? '<span class="rb-pro" title="Qumrh Pro">PRO</span>' : ''}`;
const FR = ['ember', 'gold', 'neon', 'rewind', 'aurora', 'royal', 'inferno', 'legend', 'staff', 'founder', 'og'];
const av = (u) => (u && FR.includes(u.frame) ? `<span class="avf fr-${u.frame}">${av0(u)}</span>` : av0(u));
const RX = { fire: '🔥', lol: '😂', wow: '😮', skull: '💀' };
const av0 = (u) => `<div class="av">${u && u.avatar ? `<img src="${e(u.avatar)}" alt="" referrerpolicy="no-referrer">` : e(((u && u.name) || '?').trim()[0] || '?').toUpperCase()}</div>`;
const LK = { youtube: 'YouTube', twitch: 'Twitch', tiktok: 'TikTok', x: 'X', instagram: 'Instagram', kick: 'Kick', discord: 'Discord' };

// ---------- the account (the same one the app uses) ----------
let token = ''; try { token = localStorage.getItem('qtok') || ''; } catch (x) {}
let me = null, after = null;
async function api(method, path, body) {
  const h = {}; if (token) h.authorization = 'Bearer ' + token; if (body) h['content-type'] = 'application/json';
  const r = await fetch(path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && token && path !== '/api/s/login') { setToken(''); me = null; drawAcct(); }
  if (!r.ok) { const er = new Error(j.error || 'HTTP ' + r.status); er.status = r.status; er.body = j; throw er; }
  return j;
}
function setToken(t) { token = t || ''; try { if (token) localStorage.setItem('qtok', token); else localStorage.removeItem('qtok'); } catch (x) {} }
const toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.tm); toast.tm = setTimeout(() => (t.hidden = true), 2600); };
function drawAcct() {
  const a = $('#acct');
  if (!me) { a.innerHTML = `<button class="ghost" id="si-b" type="button">${L('signin')}</button>`; $('#si-b').onclick = () => signIn(); return; }
  a.innerHTML = `<button class="me-b" id="me-b" type="button">${av(me)}<b dir="auto">${e(me.name || me.handle)}</b></button><div class="menu" id="me-m" hidden><a href="/u/${encodeURIComponent(me.handle)}">${L('myprof')}</a><button class="red" id="so" type="button">${L('signout')}</button></div>`;
  $('#me-b').onclick = (ev) => { ev.stopPropagation(); $('#me-m').hidden = !$('#me-m').hidden; };
  $('#so').onclick = async () => { try { await api('POST', '/api/s/signout'); } catch (x) {} setToken(''); me = null; drawAcct(); route(); };
}
document.addEventListener('click', (ev) => { const m = $('#me-m'); if (m && !ev.target.closest('#acct')) m.hidden = true; });
async function loadMe() { if (!token) return; try { me = (await api('GET', '/api/s/me')).me; } catch (x) { if (x.status === 401) { setToken(''); me = null; } } }
// signed in: run what the person was trying to do (like / follow / comment)
const needMe = (fn) => (me ? fn() : signIn(fn));

function signIn(then) {
  after = then || null;
  const d = document.createElement('div'); d.className = 'dlg';
  d.innerHTML = `<div role="dialog" aria-modal="true"><button class="x" type="button" aria-label="✕">✕</button><span class="lg">${LOGO}</span><h2>${L('si_h')}</h2><p class="sub">${L('si_s')}</p><div id="si-body"></div></div>`;
  document.body.appendChild(d);
  let poll = null, popup = null;
  const close = () => { clearInterval(poll); d.remove(); };
  $('.x', d).onclick = close; d.onclick = (ev) => { if (ev.target === d) close(); };
  document.addEventListener('keydown', function k(ev) { if (ev.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
  const done = async (j) => { setToken(j.token); me = null; await loadMe(); close(); drawAcct(); const f = after; after = null; await route(); if (f) f(); };
  const err = (x) => { const m = { wrong: 'e_wrong', 'too many': 'e_many', banned: 'e_banned', code: 'e_code', 'code expired': 'e_exp' }; $('#si-err', d).textContent = L(m[x && x.message] || 'e_net'); };
  const form = async () => {
    const pv = await api('GET', '/api/s/providers').catch(() => ({}));
    $('#si-body', d).innerHTML = `${pv.discord ? `<button class="prov dc" data-p="discord" type="button">${I.dc}${L('with_dc')}</button>` : ''}${pv.google ? `<button class="prov" data-p="google" type="button">${I.g}${L('with_g')}</button>` : ''}
      ${pv.discord || pv.google ? `<div class="or">${L('or')}</div>` : ''}
      <form id="si-f"><label class="fld"><span>${L('user')}</span><input name="h" autocomplete="username" maxlength="30" required dir="ltr"></label><label class="fld"><span>${L('pass')}</span><input name="p" type="password" autocomplete="current-password" maxlength="200" required dir="ltr"></label><button class="cta" type="submit">${L('go')}</button><p class="err" id="si-err"></p></form>
      <p class="note">${L('no_acc')} <a href="/#download">${L('get_app')}</a></p>`;
    $$('[data-p]', d).forEach((b) => (b.onclick = () => {
      const s = Array.from(crypto.getRandomValues(new Uint8Array(24)), (x) => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[x % 62]).join('') + Date.now().toString(36).replace(/[^a-z0-9]/g, '');
      popup = window.open(`/auth/${b.dataset.p}/start?s=${s}`, 'qsignin', 'width=520,height=720');
      if (!popup) { $('#si-err', d).textContent = L('e_popup'); return; }
      $('#si-err', d).textContent = ''; $('.note', d).textContent = L('waiting');
      clearInterval(poll); const t0 = Date.now();
      poll = setInterval(async () => {
        if (Date.now() - t0 > 15 * 60e3) return clearInterval(poll);
        try { const r = await fetch('/auth/poll?s=' + s).then((x) => x.json()); if (r.token) { clearInterval(poll); try { popup.close(); } catch (x) {} done(r); } else if (r.error && r.error !== 'expired') clearInterval(poll); } catch (x) {}
      }, 1500);
    }));
    $('#si-f', d).onsubmit = async (ev) => {
      ev.preventDefault(); const f = ev.target, btn = $('button', f); btn.disabled = true;
      try { const j = await api('POST', '/api/s/login', { handle: f.h.value.trim(), password: f.p.value }); if (j.verify) codeStep(j); else await done(j); }
      catch (x) { err(x.body && x.body.error === 'banned' ? { message: 'banned' } : x); } finally { btn.disabled = false; }
    };
    setTimeout(() => { const i = $('#si-f input', d); if (i) i.focus(); }, 30);
  };
  const codeStep = (j) => {
    $('h2', d).textContent = L('code_h'); $('.sub', d).textContent = `${L('code_s')} ${j.email || ''}`;
    $('#si-body', d).innerHTML = `<form id="cd-f"><label class="fld"><span>${L('code')}</span><input name="c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required dir="ltr"></label><button class="cta" type="submit">${L('confirm')}</button><p class="err" id="si-err"></p></form><p class="note"><a href="#" id="rs">${L('resend')}</a></p>`;
    $('#cd-f', d).onsubmit = async (ev) => { ev.preventDefault(); try { await done(await api('POST', '/api/s/verify', { handle: j.handle, code: ev.target.c.value })); } catch (x) { err(x); } };
    $('#rs', d).onclick = async (ev) => { ev.preventDefault(); try { await api('POST', '/api/s/verify/resend', { handle: j.handle }); } catch (x) { err(x); } };
    $('#cd-f input', d).focus();
  };
  form();
}

// ---------- pages ----------
const $m = $('#m');
const promo = () => `<div class="promo"><span class="lg" style="width:40px;height:40px;color:var(--a);flex:none">${LOGO}</span><div><b>${L('promo_b')}</b><p>${L('promo_p')}</p></div><a class="cta" href="/#download">${L('dl')}</a></div>`;
// "0:12" in a comment jumps the clip there
const tsL = (h) => h.replace(/(^|[^\d:])((?:(\d{1,2}):)?(\d{1,2}):([0-5]\d))(?![\d:])/g, (a, pre, txt, hh, mi, se) => `${pre}<a class="ts" data-ts="${(Number(hh) || 0) * 3600 + Number(mi) * 60 + Number(se)}" dir="ltr">${txt}</a>`);
const GID = { riot: 'Riot ID', steam: 'Steam', epic: 'Epic Games', psn: 'PlayStation', xbox: 'Xbox' };
// #hashtags in titles and comments open the hashtag's page
const tagL = (h) => h.replace(/(^|[^\p{L}\p{N}_&])#([\p{L}\p{N}_]{2,30})/gu, (a, pre, t) => `${pre}<a class="tagl" href="/t/${encodeURIComponent(t)}"><bdi>#${t}</bdi></a>`);
const tile = (p) => `<a class="tile" href="/p/${e(p.id)}"><div class="th">${p.thumb ? `<img src="${e(p.thumb)}" alt="" loading="lazy" onerror="this.remove()">` : ''}${p.dur ? `<span class="d">${dur(p.dur)}</span>` : ''}${p.vis && p.vis !== 'public' ? `<span class="lk">${p.vis === 'unlisted' ? I.link : p.vis === 'followers' ? I.users : I.lock}</span>` : ''}</div><b dir="auto">${e(p.title || p.game || '—')}</b><span>${n(p.views)} ${L('views')} · ${ago(p.created)}</span></a>`;
// qumrh.com/@handle is the same page as /u/handle (the short link players put in their bio)
let [, kind, rawId] = location.pathname.split('/');
if (kind && kind[0] === '@') { rawId = kind.slice(1); kind = 'u'; }
const id = (() => { try { return decodeURIComponent(rawId || ''); } catch (x) { return rawId || ''; } })();

function followBtn(uid, on, onChange) {
  return { html: `<button class="fol ${on ? 'on' : ''}" data-fol="${e(uid)}" type="button">${L(on ? 'following' : 'follow')}</button>`,
    bind(root) { const b = $(`[data-fol="${CSS.escape(uid)}"]`, root); if (!b) return; b.onclick = () => needMe(async () => {
      const now = !b.classList.contains('on');
      try { const r = await api(now ? 'POST' : 'DELETE', '/api/s/follow/' + uid); b.classList.toggle('on', !!r.followed); b.textContent = L(r.followed ? 'following' : 'follow'); onChange && onChange(r); } catch (x) { toast(L('e_net')); }
    }); } };
}

const rxBar = (p) => { const mine = new Set(p.myRx || []); return Object.entries(RX).map(([k, em]) => `<button type="button" class="rx ${mine.has(k) ? 'on' : ''}" data-rx="${k}"><i>${em}</i>${(p.rx || {})[k] ? `<span>${n(p.rx[k])}</span>` : ''}</button>`).join(''); };
async function pagePost() {
  let r;
  try { r = await api('GET', '/api/s/posts/' + encodeURIComponent(id)); } catch (x) {
    $m.innerHTML = `<div class="empty"><h2>${L('nf_h')}</h2><p>${L('nf_s')}${me ? '' : ' ' + L('nf_s2')}</p>${me ? '' : `<p><button class="cta" id="nf-si" type="button">${L('signin')}</button></p>`}</div>${promo()}`;
    const b = $('#nf-si'); if (b) b.onclick = () => signIn(); return;
  }
  const p = r.post, u = p.user, mine = me && me.id === u.id;
  const visChip = p.vis === 'unlisted' ? `<span class="chip gold">${I.link}${L('link_only')}</span>` : p.vis === 'followers' ? `<span class="chip gold">${I.users}${L('only_fol')}</span>` : p.vis === 'private' ? `<span class="chip gold">${I.lock}${L('only_me')}</span>` : '';
  const fb = followBtn(u.id, r.following);
  $m.innerHTML = `<div class="pg"><section>
      <div class="frame"><video src="${e(p.video)}" poster="${e(p.thumb)}" controls autoplay playsinline></video></div>
      <div class="ttl"><h1 dir="auto">${tagL(e(p.title || 'Clip'))}</h1></div>
      <div class="meta">${p.game ? `<span class="chip">${I.pad}<bdi>${e(p.game)}</bdi></span>` : ''}<span class="chip">${I.eye}${n(p.views)} ${L('views')}</span><span>${ago(p.created)}</span>${visChip}</div>
      <div class="acts"><button class="act like ${p.liked ? 'on' : ''}" id="lk" type="button">${I.heart}<span id="lk-n">${n(p.likes)}</span></button><span class="rxb" id="rxb">${rxBar(p)}</span><button class="act sv ${p.saved ? 'on' : ''}" id="svb" type="button">${I.save}<span>${L(p.saved ? 'saved' : 'save')}</span></button><button class="act" id="cp" type="button">${I.link}${L('share')}</button></div>
    </section>
    <aside class="side">
      <div class="card who"><a href="/u/${encodeURIComponent(u.handle)}">${av(u)}</a><a class="grow" href="/u/${encodeURIComponent(u.handle)}"><b>${nm(u)}</b><span dir="ltr">@${e(u.handle)}</span></a>${mine ? '' : fb.html}</div>
      <div class="card"><div class="cmh">${L('comments')} <span id="c-n">${n(r.comments.length)}</span></div>
        ${me ? `<div class="rto" id="rto" hidden><span></span><button type="button" id="rto-x">✕</button></div><form class="cf" id="cf">${av(me)}<input maxlength="500" placeholder="${e(L('c_ph'))}" dir="auto"><button type="submit">${L('send')}</button></form>` : `<button class="signin-c" id="si-c" type="button">${L('signin_c')}</button>`}
        <div class="cs" id="cs"></div></div>
    </aside></div>
    <div class="more" id="more"></div>${promo()}`;
  fb.bind($m);
  api('POST', `/api/s/posts/${p.id}/view`).catch(() => {});
  // like
  $('#lk').onclick = () => needMe(async () => {
    const b = $('#lk'), on = !b.classList.contains('on'); b.classList.toggle('on', on); b.classList.remove('pop'); void b.offsetWidth; if (on) b.classList.add('pop');
    try { const x = await api(on ? 'POST' : 'DELETE', `/api/s/posts/${p.id}/like`); $('#lk-n').textContent = n(x.likes); } catch (x) { b.classList.toggle('on', !on); toast(L('e_net')); }
  });
  $('#rxb').onclick = (ev) => { const b = ev.target.closest('[data-rx]'); if (!b) return; needMe(async () => { b.disabled = true; try { const x = await api('POST', `/api/s/posts/${p.id}/react`, { e: b.dataset.rx }); p.rx = x.rx; p.myRx = x.myRx; $('#rxb').innerHTML = rxBar(p); } catch (y) { toast(L('e_net')); b.disabled = false; } }); };
  $('#svb').onclick = () => needMe(async () => { const b = $('#svb'), on = !b.classList.contains('on'); b.classList.toggle('on', on); $('span', b).textContent = L(on ? 'saved' : 'save'); try { await api(on ? 'POST' : 'DELETE', `/api/s/posts/${p.id}/save`); toast(L(on ? 'saved_ok' : 'unsaved')); } catch (y) { b.classList.toggle('on', !on); toast(L('e_net')); } });
  $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(location.origin + '/p/' + p.id); toast(L('copied')); } catch (x) { prompt('', location.origin + '/p/' + p.id); } };
  // comments (replies hang under the first comment of their thread)
  let comments = r.comments.slice(), replyTo = null;
  const cHtml = (c, rp) => `<div class="c ${rp ? 'rp' : ''} ${c.pinned ? 'pin' : ''}" data-cid="${e(c.id)}">${av(c.user)}<div class="cb">${c.pinned ? `<em class="pinl">📌 ${L('pinned_c')}</em>` : ''}<div><b>${nm(c.user)}</b> <span>· ${ago(c.created)}</span></div><p dir="auto">${tsL(tagL(e(c.body)))}</p><div class="cl">${me ? `<button type="button" data-rp="${e(rp ? c.replyTo || c.id : c.id)}" data-h="${e(c.user.handle)}">${L('reply')}</button>` : ''}${c.canDelete || c.mine ? `<button type="button" data-del="${e(c.id)}">${L('del')}</button>` : ''}</div></div></div>`;
  const drawC = () => {
    const tops = comments.filter((c) => !c.replyTo).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    $('#cs').innerHTML = tops.length ? tops.map((c) => cHtml(c) + comments.filter((x) => x.replyTo === c.id).map((x) => cHtml(x, true)).join('')).join('') : `<p class="nocs">${L('no_c')}</p>`;
    $('#c-n').textContent = n(comments.length);
    $$('[data-rp]', $m).forEach((b) => (b.onclick = () => { replyTo = b.dataset.rp; const t = $('#rto'); t.hidden = false; $('span', t).textContent = `${L('replying')} @${b.dataset.h}`; $('#cf input').focus(); }));
    $$('[data-del]', $m).forEach((b) => (b.onclick = async () => { try { await api('DELETE', '/api/s/comments/' + b.dataset.del); const gone = b.dataset.del; comments = comments.filter((c) => c.id !== gone && c.replyTo !== gone); drawC(); } catch (x) { toast(L('e_net')); } }));
  };
  drawC();
  if ($('#si-c')) $('#si-c').onclick = () => signIn();
  if ($('#rto-x')) $('#rto-x').onclick = () => { replyTo = null; $('#rto').hidden = true; };
  if ($('#cf')) $('#cf').onsubmit = async (ev) => {
    ev.preventDefault(); const i = $('#cf input'), body = i.value.trim(); if (!body) return;
    const b = $('#cf button'); b.disabled = true;
    try { const x = await api('POST', `/api/s/posts/${p.id}/comments`, { body, replyTo }); if (x.comment) comments.push({ ...x.comment, mine: true, canDelete: true }); i.value = ''; replyTo = null; $('#rto').hidden = true; drawC(); const cs = $('#cs'); cs.scrollTop = cs.scrollHeight; }
    catch (x) { toast(x.message === 'slow down' ? L('slow') : x.message === 'duplicate' ? L('dup') : L('e_net')); } finally { b.disabled = false; }
  };
  // more clips from this player
  api('GET', '/api/s/u/' + encodeURIComponent(u.handle)).then((x) => {
    const more = (x.posts || []).filter((q) => q.id !== p.id).slice(0, 8);
    if (more.length) $('#more').innerHTML = `<h3>${L('more')} <bdi dir="auto">${e(u.name)}</bdi></h3><div class="grid">${more.map(tile).join('')}</div>`;
  }).catch(() => {});
}

// trophies: earned by the number of clips posted
const TR = { 1: ['أول لقطة', 'First clip', '#c98a52'], 5: ['بداية الحكاية', 'Getting started', '#b9bfc8'], 10: ['صاحب لقطات', 'Clip collector', '#ffc93c'], 25: ['عين الكاميرا', 'Camera eye', '#6fd6c8'], 50: ['صانع لحظات', 'Moment maker', '#7fa8ff'], 100: ['أسطورة الترجيع', 'Rewind legend', '#b98aff'], 250: ['ماستر Qumrh', 'Qumrh master', '#ff7a8a'], 500: ['خالد في الأرشيف', 'Hall of fame', '#ffe7a3'] };
const trN = (lv) => (TR[lv] ? TR[lv][lang === 'ar' ? 0 : 1] : String(lv));
const trIc = (lv, lk, sz = 40) => { const c = (TR[lv] || TR[1])[2], id = 'g' + lv; return `<svg class="tr ${lk ? 'lk' : ''}" viewBox="0 0 64 64" width="${sz}" height="${sz}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".28" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".62"/></linearGradient></defs><path d="M32 4 56.2 18v28L32 60 7.8 46V18z" fill="url(#${id})" stroke="rgba(255,255,255,.35)" stroke-width="2" stroke-linejoin="round"/><path d="M32 12 49.3 22v20L32 52 14.7 42V22z" fill="rgba(10,10,12,.28)"/><path d="M25 22h14v6.5a7 7 0 0 1-14 0z" fill="#fff"/><path d="M25 24.5h-3.2a3.6 3.6 0 0 0 4.4 4.8M39 24.5h3.2a3.6 3.6 0 0 1-4.4 4.8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><path d="M30.4 35h3.2v4.6h-3.2z" fill="#fff"/><rect x="26" y="39.6" width="12" height="3.6" rx="1.4" fill="#fff"/>${lv >= 100 ? '<path d="m32 6.6 1.3 2.6 2.8.4-2 2 .5 2.8L32 13l-2.6 1.4.5-2.8-2-2 2.8-.4z" fill="#fff"/>' : ''}</svg>`; };
const trW = (k) => (lang === 'ar' ? `${k} ${k === 1 ? 'لقطة' : k === 2 ? 'لقطتين' : k <= 10 ? 'لقطات' : 'لقطة'}` : `${k} clip${k === 1 ? '' : 's'}`);
// the badge next to the name: the highest trophy (on your own page, a greyed one so you can open the list)
const trBadge = (u) => { const t = u.trophies; if (!t || !t.list) return ''; const got = t.list.filter((x) => x.got), top = got[got.length - 1]; if (!top && !u.isMe) return ''; const lv = top ? top.level : t.list[0].level; return `<button class="trb" id="trb" type="button" title="${e(top ? trN(lv) : lang === 'ar' ? 'التروفيهات' : 'Trophies')}">${trIc(lv, !top, 24)}</button>`; };
function trList(u) {
  const t = u.trophies, ar = lang === 'ar', got = t.list.filter((x) => x.got), next = t.list.find((x) => !x.got), top = got[got.length - 1];
  const prev = top ? top.level : 0, pct = next ? Math.max(3, Math.round(((t.clips - prev) / (next.level - prev)) * 100)) : 100;
  const d = document.createElement('div'); d.className = 'dlg';
  d.innerHTML = `<div role="dialog" aria-modal="true" class="trm"><button class="x" type="button" aria-label="✕">✕</button>
    <div class="trm-h">${trIc(top ? top.level : t.list[0].level, !top, 72)}<div><b>${top ? e(trN(top.level)) : ar ? 'لا يوجد تروفي بعد' : 'No trophy yet'}</b><span>${ar ? `نشر ${trW(t.clips)}` : `${trW(t.clips)} posted`} · ${got.length}/${t.list.length}</span></div></div>
    ${next ? `<div class="trm-n"><div class="trm-b"><i style="width:${pct}%"></i></div><span>${ar ? `باقي ${trW(next.level - t.clips)} على <b>«${e(trN(next.level))}»</b>` : `${trW(next.level - t.clips)} left for <b>${e(trN(next.level))}</b>`}</span></div>` : `<div class="trm-n"><span>${ar ? 'جمع كل التروفيهات!' : 'Every trophy earned!'}</span></div>`}
    <div class="trm-l">${t.list.map((x) => `<div class="trm-r ${x.got ? 'got' : ''}">${trIc(x.level, !x.got, 38)}<div><b>${e(trN(x.level))}</b><span>${ar ? `انشر ${trW(x.level)}` : `Post ${trW(x.level)}`}</span></div><em>${x.got ? '<i>✓</i>' : ar ? `باقي ${trW(x.level - t.clips)}` : `${trW(x.level - t.clips)} left`}</em></div>`).join('')}</div></div>`;
  document.body.appendChild(d);
  const close = () => d.remove(); $('.x', d).onclick = close; d.onclick = (ev) => { if (ev.target === d) close(); };
  document.addEventListener('keydown', function k(ev) { if (ev.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
}
// ---------- achievements on the profile (the same medals as in the app) ----------
const ACHN = { first_post: ['أول بوست', 'First post'], posts_10: ['صانع محتوى', 'Creator'], posts_50: ['ماكينة لقطات', 'Clip machine'], posts_200: ['أسطورة الأرشيف', 'Archive legend'], likes_100: ['محبوب', 'Loved'], likes_1000: ['نجم المجتمع', 'Community star'],
  views_1000: ['متشاف', 'Getting seen'], views_10000: ['ترند', 'Trending'], games_5: ['متعدد المواهب', 'All-rounder'], fans_10: ['أول جمهور', 'First fans'], fans_100: ['مؤثر', 'Influencer'], talk_25: ['اجتماعي', 'Social'], montage: ['المخرج', 'Director'],
  vertical: ['تيك توكر', 'Shorts maker'], editor: ['المونتير', 'Editor'], streak_7: ['أسبوع نار', 'Week on fire'], streak_30: ['مدمن', 'No days off'], invite_1: ['جاب صاحبه', 'Brought a friend'], invite_10: ['قائد الشلة', 'Squad leader'], invited: ['جه بدعوة', 'Invited'] };
const TIERC = { bronze: '#d08a4e', silver: '#c3ccd8', gold: '#ffc93c', legend: '#b98aff' };
const achNm = (id) => (/^s\d{4}q\d$/.test(id) ? (lang === 'ar' ? 'الموسم ' : 'Season ') + ((Number(id.slice(1, 5)) - 2026) * 4 + Number(id.slice(6)) - 3) : (ACHN[id] || [id, id])[lang === 'ar' ? 0 : 1]);
const medal = (id, tier) => { const c = TIERC[/^s\d{4}q\d$/.test(id) ? 'legend' : tier] || TIERC.bronze; return `<svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true"><path d="M32 3 57 17.5v29L32 61 7 46.5v-29z" fill="${c}" stroke="rgba(255,255,255,.45)" stroke-width="2"/><path d="M32 11 50 21.5v21L32 53 14 42.5v-21z" fill="rgba(8,8,10,.35)"/><path d="m32 21 3.2 6.6 7.2 1-5.2 5.1 1.2 7.2L32 37.5l-6.4 3.4 1.2-7.2-5.2-5.1 7.2-1z" fill="#fff"/></svg>`; };
function showcase(u) {
  const a = u.ach; if (!a) return '';
  const all = [...(a.list || []), ...(a.seasons || [])];
  const pick = ((a.showcase && a.showcase.ach) || []).map((id) => all.find((x) => x.id === id) || { id });
  const post = a.showcase && a.showcase.post;
  const rest = all.filter((x) => !pick.some((y) => y.id === x.id)).slice(0, 12);
  if (!pick.length && !post && !all.length) return '';
  return `<div class="shc">${pick.length || post ? `<div class="shc-top">${pick.map((x) => `<div class="shc-m">${medal(x.id, x.tier)}<b>${e(achNm(x.id))}</b></div>`).join('')}${post ? `<a class="shc-f" href="/p/${e(post.id)}">${post.thumb ? `<img src="${e(post.thumb)}" alt="" loading="lazy">` : ''}<span>★ ${lang === 'ar' ? 'لقطة مميزة' : 'Featured clip'}</span><b dir="auto">${e(post.title || '')}</b></a>` : ''}</div>` : ''}
    ${rest.length ? `<div class="shc-all"><em>${lang === 'ar' ? 'الإنجازات' : 'Achievements'} <i>${n(all.length)}</i></em>${rest.map((x) => `<span title="${e(achNm(x.id))}">${medal(x.id, x.tier)}</span>`).join('')}</div>` : ''}</div>`;
}
async function pageUser() {
  let r; try { r = await api('GET', '/api/s/u/' + encodeURIComponent(id)); } catch (x) { $m.innerHTML = `<div class="empty"><h2>${L('nf_u')}</h2></div>${promo()}`; return; }
  const u = r.user;
  if (u.blockedByMe) { $m.innerHTML = `<div class="ban"></div><div class="pi">${av(u)}<div class="nm"><h1>${nm(u)}</h1><span dir="ltr">@${e(u.handle)}</span></div></div><div class="blk"><b>${L('blocked_h')}</b><button class="cta" id="unb" type="button">${L('unblock')}</button></div>${promo()}`; $('#unb').onclick = async () => { await api('DELETE', `/api/s/users/${u.id}/block`).catch(() => {}); route(); }; return; }
  const ban = u.banner ? `background-image:url('${e(u.banner)}')` : `background:radial-gradient(120% 140% at 0 0,${/^#[0-9a-f]{6}$/i.test(u.accent || '') ? u.accent : '#ffc93c'},transparent 55%),#2b2d31`;
  const fb = followBtn(u.id, u.followed, (x) => { const f = $('#st-f'); if (f) f.textContent = n(x.followers); });
  $m.innerHTML = `<div class="ban" style="${ban}"></div><div class="pi">${av(u)}<div class="nm"><h1>${nm(u)}${trBadge(u)}${u.level ? `<span class="lvc" title="${e(L('lv_left').replace('{n}', n(u.level.to - u.level.xp)).replace('{l}', u.level.level + 1))}">Lv ${u.level.level}</span>` : ''}</h1><span dir="ltr">@${e(u.handle)}</span>${u.mutedByMe ? `<span class="mtd">${L('muted')}</span>` : ''}${u.bio ? `<p dir="auto">${e(u.bio)}</p>` : ''}${Object.keys(u.gids || {}).length ? `<div class="gids">${Object.entries(u.gids).map(([k, v]) => GID[k] ? `<button type="button" class="gid" data-gid="${e(v)}" title="${GID[k]}"><small>${GID[k]}</small><span dir="ltr">${e(v)}</span></button>` : '').join('')}</div>` : ''}${Object.keys(u.links || {}).length ? `<div class="lks">${Object.entries(u.links).map(([k, v]) => (LK[k] ? `<a href="${e(v)}" target="_blank" rel="noopener nofollow">${LK[k]}</a>` : '')).join('')}</div>` : ''}</div>${u.isMe ? '' : fb.html}${me && !u.isMe ? `<span class="umw"><button class="umb" id="umb" type="button" title="${L('more')}">⋯</button><span class="um" id="um" hidden><button type="button" data-um="mute">${L(u.mutedByMe ? 'unmute' : 'mute')}</button><button type="button" class="red" data-um="block">${L('block')}</button></span></span>` : ''}</div>
    <div class="st"><div><b>${n(u.posts)}</b><span>${L('clips')}</span></div>${u.followersLabel && !u.isMe ? `<div><b class="fl-lab" dir="auto">${e(u.followersLabel)}</b><span>${L('followers')}</span></div>` : u.followers === null ? '' : `<div><b id="st-f">${n(u.followers)}</b><span>${L('followers')}</span></div>`}<div><b>${n(u.following)}</b><span>${L('following2')}</span></div><div><b>${n(u.likes)}</b><span>${L('likes2')}</span></div><div><b>${n(u.views)}</b><span>${L('views2')}</span></div></div>
    ${showcase(u)}
    ${u.isMe ? `<div class="ptabs"><button type="button" class="on" data-pt="c">${L('t_clips')}</button><button type="button" data-pt="s">${L('t_saved')}</button></div>` : ''}
    <div class="pgrid"><div class="grid" id="pgrid">${r.posts.map(tile).join('') || `<p class="empty">${L('no_clips')}</p>`}</div></div>${promo()}`;
  fb.bind($m);
  $$('[data-gid]').forEach((b) => (b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.gid); toast(L('gid_copied') + ' ' + b.dataset.gid); } catch (x) {} }));
  $$('[data-pt]').forEach((b) => (b.onclick = async () => { $$('[data-pt]').forEach((x) => x.classList.toggle('on', x === b)); const g = $('#pgrid'); if (b.dataset.pt === 'c') { g.innerHTML = r.posts.map(tile).join('') || `<p class="empty">${L('no_clips')}</p>`; return; } try { const x = await api('GET', '/api/s/me/saved'); g.innerHTML = x.posts.map(tile).join('') || `<p class="empty">${L('no_saved')}</p>`; } catch (y) { toast(L('e_net')); } }));
  if ($('#umb')) {
    $('#umb').onclick = (ev) => { ev.stopPropagation(); $('#um').hidden = !$('#um').hidden; };
    document.addEventListener('click', () => { const x = $('#um'); if (x) x.hidden = true; });
    $$('[data-um]').forEach((b) => (b.onclick = async () => {
      if (b.dataset.um === 'block' && !confirm(L('block_q'))) return;
      const k = b.dataset.um, on = k === 'block' ? true : !u.mutedByMe;
      try { await api(on ? 'POST' : 'DELETE', `/api/s/users/${u.id}/${k}`); route(); } catch (y) { toast(L('e_net')); }
    }));
  }
  const tb = $('#trb'); if (tb) tb.onclick = () => trList(u);
}

function paintChrome() {
  const root = document.documentElement; root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $$('[data-t]').forEach((x) => (x.textContent = L(x.dataset.t)));
  $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية';
  drawAcct();
}
document.addEventListener('click', (ev) => { const a = ev.target.closest('.ts[data-ts]'); if (!a) return; const v = document.querySelector('.frame video'); if (v) { v.currentTime = Number(a.dataset.ts); v.play().catch(() => {}); v.scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
async function route() { if (kind === 'u') await pageUser(); else if (kind === 'p') await pagePost(); else if (kind === 't') await pageTag(); else if (kind === 'explore') await pageExplore(); }
async function pageExplore() {
  document.title = `${L('explore')} — Qumrh`;
  $m.innerHTML = `<div class="exh"><em>${L('explore')}</em><h1>${L('ex_h')}</h1><p>${L('ex_sub')}</p><div class="ext" id="ext"></div></div><div class="pgrid"><div class="grid" id="exg"><p class="empty">…</p></div></div>${promo()}`;
  try {
    const r = await api('GET', '/api/s/explore');
    $('#ext').innerHTML = (r.tags.length ? `<span>${L('ex_tags')}</span>${r.tags.map((x) => `<a class="tagl chip" href="/t/${encodeURIComponent(x.tag)}"><bdi>#${e(x.tag)}</bdi><small>${n(x.n)}</small></a>`).join('')}` : '') + (r.games.length ? `<span>${L('ex_games')}</span>${r.games.map((x) => `<span class="chip g">${e(x.game)}<small>${n(x.n)}</small></span>`).join('')}` : '');
    $('#exg').innerHTML = r.posts.map(tile).join('') || `<p class="empty">${L('ex_none')}</p>`;
  } catch (x) { $('#exg').innerHTML = `<p class="empty">${L('e_net')}</p>`; }
}
async function pageTag() {
  let tag = ''; try { tag = decodeURIComponent(rawId || '').replace(/^#/, ''); } catch (x) {}
  document.title = `#${tag} — Qumrh`;
  $m.innerHTML = `<div class="tgh"><span>#</span><div><em>${L('hashtag')}</em><h1 dir="auto">#${e(tag)}</h1><small id="tgn"></small></div></div><div class="pgrid"><div class="grid" id="tgg"><p class="empty">…</p></div></div>${promo()}`;
  try { const r = await api('GET', '/api/s/tags/' + encodeURIComponent(tag)); if (r.total != null) $('#tgn').textContent = L('tag_n').replace('{n}', n(r.total)); $('#tgg').innerHTML = r.posts.map(tile).join('') || `<p class="empty">${L('tag_none')}</p>`; }
  catch (x) { $('#tgg').innerHTML = `<p class="empty">${L('tag_none')}</p>`; }
}
$('#lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('lang', lang); } catch (x) {} paintChrome(); route(); };
(async () => { paintChrome(); await loadMe(); drawAcct(); await route(); })();
