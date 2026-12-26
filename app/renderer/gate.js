// Qumrh needs an account: until the person signs in (Google, Discord, or a username and password),
// this screen covers the whole app. Nothing records before that (main.js checks the same thing).
'use strict';

const GT = { tab: 'in', busy: false, lit: false };

function gateErr(e) {
  const m = String((e && e.message) || e || '');
  if (/^handle taken/.test(m)) return t('g_e_taken');
  if (/^email taken/.test(m)) return t('g_e_mail_taken');
  if (/^email/.test(m)) return t('g_e_mail');
  if (/^code expired/.test(m)) return t('g_e_code_old');
  if (/^code/.test(m)) return t('g_e_code');
  if (/^mail/.test(m)) return t('g_e_send');
  if (/^handle/.test(m)) return t('g_e_handle');
  if (/^password/.test(m)) return t('g_e_pass');
  if (/^bad words/.test(m)) return t('g_e_words');
  if (/^too many/.test(m)) return t('g_e_many');
  if (/^wrong/.test(m)) return t('g_e_wrong');
  if (/^banned/.test(m)) return t('g_e_banned');
  if (/ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN|network|socket/i.test(m)) return t('g_e_net');
  return friendly(m);
}

// The way in: Qumrh's logo sits in the middle of a dark screen. Grab its two arrows, pull them back and let go:
// the arrows snap home and the screen rewinds like a tape (◀◀ REWIND, timecode running back, tracking lines),
// the sign-in card plays back into place, and the logo settles beside it. Pulling again rewinds between
// "sign in" and "create account".
const GT_ARROWS = 'M76 128 L126 95 L126 161 Z M126 128 L176 95 L176 161 Z';
const GT_BODY = 'M232 128 V232 H128 A104 104 0 1 1 232 128 Z ' + GT_ARROWS;
const gtStill = () => document.documentElement.classList.contains('rm'); // the app's own motion setting (it keeps animations even when Windows turns its own off)
function showGate(redraw) {
  if (!S.settings) { setTimeout(() => showGate(redraw), 200); return; }
  let g = $('#gate');
  if (g && !redraw && !g.classList.contains('out')) return; // already showing: keep what was typed
  if (g && g.classList.contains('out')) { g.remove(); g = null; }
  if (!g) { g = document.createElement('div'); g.id = 'gate'; document.body.appendChild(g); }
  const ar = S.settings.language === 'ar', other = ar ? 'English' : 'العربية';
  const wasIn = g.classList.contains('in'); g.className = [wasIn ? 'in' : '', GT.lit ? 'lit still' : ''].join(' ').trim();
  const ticks = Array.from({ length: 60 }, (_, i) => { const a = i * 6 * Math.PI / 180, r1 = i % 5 ? 141 : 134, r2 = 148; return `<line class="${i % 5 ? '' : 'm'}" x1="${(150 + r1 * Math.sin(a)).toFixed(1)}" y1="${(150 - r1 * Math.cos(a)).toFixed(1)}" x2="${(150 + r2 * Math.sin(a)).toFixed(1)}" y2="${(150 - r2 * Math.cos(a)).toFixed(1)}"/>`; }).join('');
  g.innerHTML = `
    <div class="gt-bar"><span class="gt-brand"><svg><use href="#reel"/></svg>Qumrh</span><span class="grow"></span>
      <button class="gt-lang" id="gt-lang">${other}</button>
      <div class="win"><button data-win="min" title="—"><svg viewBox="0 0 12 12"><path d="M2 6h8" stroke="currentColor" stroke-width="1.2"/></svg></button>
      <button class="close" data-win="close" title="×"><svg viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.2"/></svg></button></div></div>
    <div class="gt-scene" dir="ltr">
      <div class="gt-cardwrap"><div class="gt-card" dir="${ar ? 'rtl' : 'ltr'}" ${GT.lit ? '' : 'inert'}></div></div>
      <div class="gt-stage">
        <div class="gt-mark" id="gt-mark">
          <svg viewBox="0 0 300 300" class="gt-dial" aria-hidden="true"><g class="gt-dial-r">${ticks}</g></svg>
          <svg viewBox="0 0 256 256" class="gt-svg" id="gt-svg">
            <defs><linearGradient id="gt-gr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffdd7a"/><stop offset=".55" stop-color="#ffc93c"/><stop offset="1" stop-color="#e6a412"/></linearGradient></defs>
            <g class="gt-spin"><path class="gt-body" d="${GT_BODY}" fill-rule="evenodd"/><path class="gt-socket" d="${GT_ARROWS}"/></g>
            <g class="gt-arrows" id="gt-arrows" tabindex="0" role="button" aria-label="${t('g_pull_aria')}"><rect x="60" y="80" width="150" height="96" fill="transparent"/><path d="${GT_ARROWS}"/></g>
          </svg>
        </div>
        <div class="gt-tc num" id="gt-tc" dir="ltr">00:00:00</div>
        <p class="gt-pull" id="gt-pull"><span dir="auto">${GT.lit ? t(GT.tab === 'up' ? 'g_pull_in' : 'g_pull_up') : t('g_pull')}</span><i class="gt-chev" aria-hidden="true"><b>›</b><b>›</b><b>›</b></i></p>
        ${GT.lit ? '' : `<button class="gt-skip" id="gt-skip">${t('g_pull_skip')}</button>`}
      </div>
    </div>
    <div class="gt-vhs" aria-hidden="true"><div class="osd"><b>◀◀</b> <span>REWIND</span></div><div class="tc2 num" id="gt-tc2">00:00:00</div><i class="band"></i><i class="band b2"></i>
      <div class="streaks">${Array.from({ length: 16 }, () => `<i style="top:${(Math.random() * 100).toFixed(1)}%;--w:${(20 + Math.random() * 50).toFixed(0)}vw;--d:${(0.18 + Math.random() * 0.3).toFixed(2)}s;--l:${(Math.random() * 0.4).toFixed(2)}s"></i>`).join('')}</div></div>`;
  requestAnimationFrame(() => g.classList.add('in'));
  gateCard(g);
  $('#gt-lang', g).onclick = async () => { await saveSettings({ language: S.settings.language === 'ar' ? 'en' : 'ar' }, true); applyLang(); showGate(true); };
  if ($('#gt-skip', g)) $('#gt-skip', g).onclick = () => gateRewind(g, true);
  gatePull(g);
}

/** The card's content (sign in or create account); swapping only redraws this, never the whole screen. */
function gateCard(g) {
  const card = $('.gt-card', g); if (!card) return;
  if (GT.verify) return gateVerify(g, card);
  if (GT.forgot) return gateForgot(g, card);
  const reg = GT.tab === 'up';
  if (GT.mailOn === undefined) { GT.mailOn = null; call('cm:api', 'GET', '/api/s/mailon').then((r) => { GT.mailOn = !!r.on; if (GT.tab === 'up' && GT.mailOn && !$('#gt-mail', g)) gateCard(g); }).catch(() => { GT.mailOn = false; }); }
  card.innerHTML = `
      <h1>${t(reg ? 'g_h_up' : 'g_h_in')}</h1>
      <p class="gt-sub">${t('g_sub')}</p>
      <div class="cm-gate-btns gt-sso" id="gt-sso"></div>
      <p class="gt-st" data-sso-st></p>
      <div class="gt-or"><span>${t('g_or')}</span></div>
      <div class="gt-tabs"><button data-tab="in" class="${reg ? '' : 'on'}">${t('g_tab_in')}</button><button data-tab="up" class="${reg ? 'on' : ''}">${t('g_tab_up')}</button><i></i></div>
      <form class="gt-form" id="gt-form" autocomplete="off">
        ${reg ? `<label><span>${t('g_name')}</span><input id="gt-name" maxlength="40" dir="auto" placeholder="${t('g_name_ph')}"></label>` : ''}
        <label><span>${t('g_user')}</span><input id="gt-user" maxlength="21" dir="ltr" spellcheck="false" placeholder="${reg ? 'player_one' : ''}"></label>
        ${reg ? `<em class="gt-hint">${t('g_user_d')}</em>` : ''}
        ${reg && GT.mailOn ? `<label><span>${t('g_mail')}</span><input id="gt-mail" type="email" maxlength="254" dir="ltr" spellcheck="false" placeholder="name@example.com"></label><em class="gt-hint">${t('g_mail_d')}</em>` : ''}
        <label><span>${t('g_pass')}</span><span class="gt-pw"><input id="gt-pass" type="password" maxlength="128" dir="ltr"><button type="button" id="gt-eye" tabindex="-1"><svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></span></label>
        ${reg ? `<em class="gt-hint">${t('g_pass_d')}</em>
        <label><span>${t('g_inv')}</span><input id="gt-inv" maxlength="12" dir="ltr" spellcheck="false" style="text-transform:uppercase" value="${esc(GT.invite || '')}"></label><em class="gt-hint">${t('g_inv_d')}</em>` : ''}
        <p class="gt-err" id="gt-err"></p>
        <button class="btn brass gt-go" id="gt-go" type="submit">${t(reg ? 'g_go_up' : 'g_go_in')}</button>
        ${reg ? '' : `<button type="button" class="gt-link" id="gt-forgot">${t('g_pw_forgot')}</button>`}
      </form>
      <p class="cm-agree gt-agree">${t('cm_agree').replace('{t}', `<a data-url="/terms">${t('cm_terms')}</a>`).replace('{p}', `<a data-url="/privacy">${t('cm_privacy')}</a>`)}</p>`;
  [...card.children].forEach((el, i) => el.style.setProperty('--i', i)); // the pieces come in one after another, top to bottom
  if (GT.note && !reg) $('#gt-err', card).textContent = GT.note;
  cmSsoButtons($('#gt-sso', card), gateDone);
  if ($('#gt-inv', card)) $('#gt-inv', card).oninput = (e) => { GT.invite = e.target.value.trim().toUpperCase(); }; // kept for whichever way the account is made (also with Google or Discord)
  if ($('#gt-forgot', card)) $('#gt-forgot', card).onclick = () => { GT.forgot = { handle: $('#gt-user', card).value.trim() }; gateSwapTo(g, () => gateCard(g)); };
  $$('[data-tab]', card).forEach((b) => (b.onclick = () => { if (GT.tab !== b.dataset.tab) gateSwap(g, b.dataset.tab); }));
  $('#gt-eye', card).onclick = () => { const p = $('#gt-pass', card); p.type = p.type === 'password' ? 'text' : 'password'; };
  $$('[data-url]', card).forEach((x) => (x.onclick = async () => call('sys:open', (await call('cm:cloud')) + x.dataset.url + '?lang=' + S.settings.language)));
  $('#gt-user', card).oninput = (e) => { if (reg) e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''); };
  $('#gt-form', card).onsubmit = async (e) => {
    e.preventDefault(); if (GT.busy) return;
    const err = $('#gt-err', card), go = $('#gt-go', card);
    const handle = $('#gt-user', card).value.trim().replace(/^@/, ''), password = $('#gt-pass', card).value;
    err.textContent = '';
    if (reg && !/^[a-z0-9_.]{3,20}$/.test(handle)) { err.textContent = t('g_e_handle'); return; }
    if (!handle || !password) { err.textContent = t('g_e_fill'); return; }
    if (reg && password.length < 8) { err.textContent = t('g_e_pass'); return; }
    const email = reg && $('#gt-mail', card) ? $('#gt-mail', card).value.trim() : '';
    if (reg && $('#gt-mail', card) && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) { err.textContent = t('g_e_mail'); return; }
    GT.busy = true; go.disabled = true; go.classList.add('wait');
    try {
      const r = await call('cm:local', reg ? 'register' : 'login', reg ? { handle, password, email, name: $('#gt-name', card).value.trim() } : { handle, password });
      if (r && r.verify) { GT.verify = { handle: r.handle || handle, email: r.email, sentAt: Date.now(), mailError: r.mailError }; GT.busy = false; return gateSwapTo(g, () => gateCard(g)); }
      CM.me = r;
      await gateDone(true); recoveryShow(r && r.recovery);
    } catch (x) { err.textContent = gateErr(x); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
    finally { GT.busy = false; go.disabled = false; go.classList.remove('wait'); }
  };
}

/** "Confirm your e-mail": six boxes for the code we sent, send it again, or go back. */
function gateVerify(g, card) {
  const v = GT.verify;
  card.innerHTML = `
    <div class="gt-mailic"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg></div>
    <h1>${t('g_v_h')}</h1>
    <p class="gt-sub">${t('g_v_sub').replace('{e}', `<b dir="ltr">${esc(v.email || '')}</b>`)}</p>
    <form class="gt-form gt-vf" id="gt-vf" autocomplete="one-time-code">
      <div class="gt-code" dir="ltr">${Array.from({ length: 6 }, (_, i) => `<input inputmode="numeric" maxlength="1" data-c="${i}" aria-label="${i + 1}">`).join('')}</div>
      <p class="gt-err" id="gt-err">${v.mailError ? t('g_e_send') : ''}</p>
      <button class="btn brass gt-go" id="gt-go" type="submit">${t('g_v_go')}</button>
      <div class="gt-vrow"><button type="button" class="gt-link" id="gt-resend"></button><button type="button" class="gt-link" id="gt-vback">${t('g_v_back')}</button></div>
      <em class="gt-hint" style="text-align:center">${t('g_v_spam')}</em>
    </form>`;
  [...card.children].forEach((el, i) => el.style.setProperty('--i', i));
  const boxes = $$('[data-c]', card), err = $('#gt-err', card), rs = $('#gt-resend', card);
  const code = () => boxes.map((b) => b.value).join('');
  boxes.forEach((b, i) => {
    b.oninput = () => { b.value = b.value.replace(/\D/g, '').slice(-1); if (b.value && boxes[i + 1]) boxes[i + 1].focus(); if (code().length === 6) $('#gt-vf', card).requestSubmit(); };
    b.onkeydown = (e) => { if (e.key === 'Backspace' && !b.value && boxes[i - 1]) { boxes[i - 1].focus(); boxes[i - 1].value = ''; } };
    b.onpaste = (e) => { const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (!d) return; e.preventDefault(); d.split('').forEach((c, k) => { if (boxes[k]) boxes[k].value = c; }); (boxes[d.length] || boxes[5]).focus(); if (d.length === 6) $('#gt-vf', card).requestSubmit(); };
  });
  setTimeout(() => boxes[0].focus({ preventScroll: true }), 350);
  let tick = 0;
  const timer = () => { clearInterval(tick); const left = () => Math.max(0, 55 - Math.round((Date.now() - (v.sentAt || 0)) / 1000));
    const draw = () => { const n = left(); rs.disabled = n > 0; rs.textContent = n > 0 ? t('g_v_wait').replace('{n}', n) : t('g_v_resend'); if (!n) clearInterval(tick); };
    draw(); tick = setInterval(() => { if (!rs.isConnected) return clearInterval(tick); draw(); }, 1000); };
  timer();
  rs.onclick = async () => {
    rs.disabled = true; err.textContent = '';
    try { const r = await call('cm:local', 'resend', { handle: v.handle }); v.sentAt = Date.now() - (r.wait ? (55 - r.wait) * 1000 : 0); flash(t('g_v_sent')); timer(); }
    catch (x) { if (/^already/.test(x.message)) { GT.verify = null; GT.tab = 'in'; return gateCard(g); } err.textContent = gateErr(x); rs.disabled = false; }
  };
  $('#gt-vback', card).onclick = () => { GT.verify = null; gateSwapTo(g, () => gateCard(g)); };
  $('#gt-vf', card).onsubmit = async (e) => {
    e.preventDefault(); if (GT.busy) return; const c = code(); if (c.length !== 6) { err.textContent = t('g_e_code'); return; }
    const go = $('#gt-go', card); GT.busy = true; go.disabled = true; go.classList.add('wait'); err.textContent = '';
    try { CM.me = await call('cm:local', 'verify', { handle: v.handle, code: c }); GT.verify = null; const rc = CM.me && CM.me.recovery; await gateDone(true); recoveryShow(rc); }
    catch (x) { err.textContent = gateErr(x); boxes.forEach((b) => (b.value = '')); boxes[0].focus(); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
    finally { GT.busy = false; go.disabled = false; go.classList.remove('wait'); }
  };
}
/** A lost password: the username, the recovery code (or the one sent by e-mail) and a new password. */
function gateForgot(g, card) {
  card.innerHTML = `
    <h1>${t('g_f_h')}</h1>
    <p class="gt-sub">${t('g_f_sub')}${GT.mailOn ? ' ' + t('g_f_mail') : ''}</p>
    <form class="gt-form" id="gt-ff" autocomplete="off">
      <label><span>${t('g_user')}</span><input id="gf-u" maxlength="60" dir="ltr" spellcheck="false" value="${esc(GT.forgot.handle || '')}"></label>
      <label><span>${t('g_f_code')}</span><input id="gf-c" maxlength="20" dir="ltr" spellcheck="false" placeholder="XXXX-XXXX-XXXX"></label>
      <label><span>${t('g_pw_new')}</span><input id="gf-p" type="password" maxlength="128" dir="ltr"></label>
      <em class="gt-hint">${t('g_pass_d')}</em>
      <p class="gt-err" id="gt-err"></p>
      <button class="btn brass gt-go" id="gt-go" type="submit">${t('g_f_go')}</button>
      <div class="gt-vrow">${GT.mailOn ? `<button type="button" class="gt-link" id="gf-send">${t('g_f_send')}</button>` : '<span></span>'}<button type="button" class="gt-link" id="gf-back">${t('g_back')}</button></div>
      <em class="gt-hint">${t('g_f_help')}</em>
    </form>`;
  [...card.children].forEach((el, i) => el.style.setProperty('--i', i));
  const err = $('#gt-err', card);
  $('#gf-back', card).onclick = () => { GT.forgot = null; gateSwapTo(g, () => gateCard(g)); };
  if ($('#gf-send', card)) $('#gf-send', card).onclick = async (e) => {
    const handle = $('#gf-u', card).value.trim().replace(/^@/, ''); if (!handle) { err.textContent = t('g_e_fill'); return; }
    e.target.disabled = true; err.textContent = '';
    try { await call('cm:local', 'forgot', { handle }); flash(t('g_f_sent'), 5000); } catch (x) { err.textContent = gateErr(x); } finally { setTimeout(() => { e.target.disabled = false; }, 20000); }
  };
  $('#gt-ff', card).onsubmit = async (e) => {
    e.preventDefault(); if (GT.busy) return;
    const handle = $('#gf-u', card).value.trim().replace(/^@/, ''), code = $('#gf-c', card).value.trim(), password = $('#gf-p', card).value, go = $('#gt-go', card);
    if (!handle || !code || !password) { err.textContent = t('g_e_fill'); return; }
    if (password.length < 8) { err.textContent = t('g_e_pass'); return; }
    GT.busy = true; go.disabled = true; go.classList.add('wait'); err.textContent = '';
    try { CM.me = await call('cm:local', 'reset', { handle, code, password }); const rc = CM.me.recovery; GT.forgot = null; await gateDone(true); recoveryShow(rc); }
    catch (x) { err.textContent = /^code/.test(x.message) ? t('g_f_bad') : gateErr(x); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
    finally { GT.busy = false; go.disabled = false; go.classList.remove('wait'); }
  };
}
/** The code that gets an account back, shown once: after making the account, a new password, or asking for a new one. */
function recoveryShow(code) {
  if (!code) return;
  const m = modal(`<h3>${t('g_r_h')}</h3><p class="hint">${t('g_r_d')}</p><div class="rc-code num" dir="ltr">${esc(code)}</div>
    <div class="row" style="margin-top:16px"><button class="btn ghost" id="rc-cp">${t('g_r_copy')}</button><span class="grow"></span><button class="btn brass" id="rc-ok">${t('g_r_ok')}</button></div>`, { small: true, locked: true });
  Object.assign(m.el.parentElement.style, { zIndex: 260, webkitAppRegion: 'no-drag' }); // over the first setup of a new account
  $('#rc-cp', m.el).onclick = () => { call('share:copyText', code); flash(t('copied')); };
  $('#rc-ok', m.el).onclick = m.close;
}

/** The same tape glitch as switching tabs, around any change of the card's content. */
function gateSwapTo(g, draw) {
  const card = $('.gt-card', g); if (!card) return draw();
  if (gtStill()) return draw();
  if (window.sfxRewind) sfxRewind(0.42, 0.4);
  const mark = $('#gt-mark', g); if (mark) { mark.classList.remove('rw2'); void mark.offsetWidth; mark.classList.add('rw2'); }
  card.classList.add('glitch');
  setTimeout(() => { draw(); card.classList.remove('glitch'); card.classList.add('glitch2'); setTimeout(() => card.classList.remove('glitch2'), 420); }, 230);
}

/** Grab the arrows and pull them back (to the right): the dial around the logo winds back with them. */
function gatePull(g) {
  const svg = $('#gt-svg', g), arr = $('#gt-arrows', g), tc = $('#gt-tc', g);
  const MAX = 130, NEED = 0.55; // logo units (the logo is 256 wide)
  let x0 = 0, k = 1, d = 0, on = false;
  const set = (dx) => {
    d = dx; const p = dx / MAX;
    arr.style.transform = `translateX(${dx.toFixed(1)}px) scaleX(${(1 + p * 0.12).toFixed(3)})`;
    g.style.setProperty('--pull', p.toFixed(3));
    if (tc && !GT.lit) tc.textContent = '-00:00:' + String(Math.round(p * 59)).padStart(2, '0');
  };
  const start = (e) => {
    if ((e.button !== undefined && e.button !== 0) || g.classList.contains('rewinding')) return; e.preventDefault();
    on = true; x0 = e.clientX; k = 256 / svg.getBoundingClientRect().width;
    arr.setPointerCapture && arr.setPointerCapture(e.pointerId);
    g.classList.add('pulling'); g.classList.remove('snap', 'home', 'nudge'); if (window.sfxGrab) sfxGrab();
  };
  const move = (e) => {
    if (!on) return;
    const raw = Math.max(0, (e.clientX - x0) * k);
    set(MAX * (1 - Math.exp(-raw / MAX))); // harder to pull the further it goes
    g.classList.toggle('armed', d >= MAX * NEED);
  };
  const end = () => {
    if (!on) return; on = false; g.classList.remove('pulling', 'armed');
    if (d >= MAX * NEED) return fire();
    g.classList.add('snap'); set(0); if (!GT.lit && tc) tc.textContent = '00:00:00';
    if (d < 6) { g.classList.remove('nudge'); void g.offsetWidth; g.classList.add('nudge'); }
  };
  // let go: the arrows snap home (with a little kick), then time runs back
  const fire = () => {
    g.style.setProperty('--kick', d.toFixed(1) + 'px'); g.classList.add('home'); set(0);
    setTimeout(() => { g.classList.remove('home'); if (!GT.lit) gateRewind(g); else gateSwap(g, GT.tab === 'up' ? 'in' : 'up'); }, 140);
  };
  arr.addEventListener('pointerdown', start);
  arr.addEventListener('pointermove', move);
  arr.addEventListener('pointerup', end);
  arr.addEventListener('pointercancel', end);
  arr.addEventListener('keydown', (e) => {
    if ((e.key !== 'Enter' && e.key !== ' ') || g.classList.contains('rewinding')) return; e.preventDefault();
    g.classList.remove('snap'); g.classList.add('pulling'); set(MAX * 0.85);
    setTimeout(() => { g.classList.remove('pulling'); fire(); }, 260);
  });
}

/** Time runs back: tape rewind on screen, then the card plays back into place and the logo settles beside it. */
function gateRewind(g, quick) {
  if (GT.lit || g.classList.contains('rewinding')) return;
  const tc = $('#gt-tc', g), tc2 = $('#gt-tc2', g), osd = $('.gt-vhs .osd', g);
  const done = () => {
    GT.lit = true;
    const c = $('.gt-card', g); if (c) c.removeAttribute('inert');
    g.classList.add('lit', 'asm');
    const p = $('#gt-pull span', g); if (p) p.textContent = t(GT.tab === 'up' ? 'g_pull_in' : 'g_pull_up');
    $('#gt-skip', g)?.remove();
    if (tc) tc.textContent = '00:00:00';
    setTimeout(() => { g.classList.remove('rewinding'); g.classList.add('play'); if (osd) osd.innerHTML = '<b>▶</b> <span>PLAY</span>'; }, quick ? 0 : 520);
    setTimeout(() => { g.classList.remove('play', 'asm'); }, quick ? 900 : 1700);
    setTimeout(() => $('#gt-user', g)?.focus({ preventScroll: true }), quick ? 300 : 1100);
  };
  if (quick || gtStill()) return done();
  g.classList.add('rewinding'); if (window.sfxRewind) sfxRewind(1.05, 0.5);
  const mark = $('#gt-mark', g); mark.classList.remove('rw'); void mark.offsetWidth; mark.classList.add('rw');
  // the timecode runs back, fast at first and slowing down to zero
  const from = 3600 * 0 + 60 * (12 + Math.floor(Math.random() * 40)) + Math.floor(Math.random() * 60), t0 = performance.now(), T = 1100;
  const fmt = (s) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60].map((x) => String(x).padStart(2, '0')).join(':');
  const run = (now) => { const p = Math.min(1, (now - t0) / T), left = from * Math.pow(1 - p, 2.2); if (tc2) tc2.textContent = fmt(left); if (tc) tc.textContent = fmt(left); if (p < 1 && g.isConnected) requestAnimationFrame(run); };
  requestAnimationFrame(run);
  setTimeout(done, 820);
}

/** Signed in: the card goes, the logo comes back to the middle, says hello, rewinds once more, then opens into the app. */
function gateEnter(g) {
  return new Promise((res) => {
    const name = (CM.me && (CM.me.name || CM.me.handle)) || '';
    const p = $('#gt-pull span', g); if (p) p.textContent = t('g_welcome').replace('{n}', name);
    $('.gt-chev', g)?.remove(); $('#gt-skip', g)?.remove();
    const osd = $('.gt-vhs .osd', g);
    if (gtStill()) { g.classList.add('enter'); setTimeout(res, 700); return; }
    g.classList.remove('asm', 'play'); g.classList.add('enter');
    setTimeout(() => {
      if (osd) osd.innerHTML = '<b>◀◀</b> <span>REWIND</span>';
      g.classList.add('rewinding'); if (window.sfxRewind) sfxRewind(0.9, 0.45);
      const mark = $('#gt-mark', g); if (mark) { mark.classList.remove('rw'); void mark.offsetWidth; mark.classList.add('rw'); }
    }, 650);
    setTimeout(() => { g.classList.remove('rewinding'); g.classList.add('play', 'zoom'); if (osd) osd.innerHTML = '<b>▶</b> <span>PLAY</span>'; }, 1650);
    setTimeout(res, 2150);
  });
}

/** Between "sign in" and "create account": a short rewind of the card (tracking lines, colour split), new content mid-way. */
function gateSwap(g, tab) {
  const card = $('.gt-card', g); if (!card || card.classList.contains('glitch')) return;
  GT.tab = tab;
  const mark = $('#gt-mark', g); if (mark) { mark.classList.remove('rw2'); void mark.offsetWidth; mark.classList.add('rw2'); }
  if (gtStill()) { gateCard(g); } else {
    if (window.sfxRewind) sfxRewind(0.42, 0.4);
    card.classList.add('glitch');
    setTimeout(() => { gateCard(g); card.classList.remove('glitch'); card.classList.add('glitch2'); setTimeout(() => card.classList.remove('glitch2'), 420); }, 230);
  }
  const p = $('#gt-pull span', g); if (p) p.textContent = t(tab === 'up' ? 'g_pull_in' : 'g_pull_up');
  setTimeout(() => $('#gt-user', g)?.focus({ preventScroll: true }), 300);
}

const invErr = (m) => (/no such/.test(m) ? AL('هذا الكود غير موجود', 'That code doesn’t exist') : /own/.test(m) ? AL('هذا كودك أنت', 'That’s your own code') : /already|too late/.test(m) ? AL('لا يمكن استخدام كود دعوة لهذا الحساب.', 'This account can’t use an invite code.') : friendly(m));
/** A friend's invite code: the one typed on the card is used now; a new account made with Google or Discord is asked once. */
async function gateInvite() {
  const code = GT.invite, me = CM.me; GT.invite = ''; if (!me) return;
  const use = async (c) => { const r = await call('cm:api', 'POST', '/api/s/me/invite', { code: c }); flash(t('g_inv_ok').replace('{n}', (r.from && r.from.name) || ''), 5000); cmLoadMe().catch(() => {}); };
  if (code) { try { await use(code); } catch (e) { flash(invErr(e.message), 4500, { kind: 'err' }); } return; }
  const k = 'invAsked:' + me.id; if (!me.created || Date.now() - me.created > 3600e3 || localStorage.getItem(k)) return; localStorage.setItem(k, '1');
  try { if (!(await call('cm:api', 'GET', '/api/s/me/invite')).canEnter) return; } catch { return; }
  for (let i = 0; i < 600 && document.querySelector('#modal-root .modal-bg'); i++) await new Promise((r) => setTimeout(r, 1000)); // after the first setup
  if (!CM.me || CM.me.id !== me.id) return;
  const m = modal(`<h3>${t('g_inv_h')}</h3><p class="hint">${t('g_inv_q')}</p><input id="gi-c" maxlength="12" dir="ltr" spellcheck="false" style="text-transform:uppercase;width:100%"><p class="gt-err" id="gi-e"></p><div class="row" style="margin-top:14px"><span class="grow"></span><button class="btn ghost" data-close>${t('g_inv_no')}</button><button class="btn brass" id="gi-ok">${t('g_inv_use')}</button></div>`, { small: true });
  $('#gi-ok', m.el).onclick = async () => { const c = $('#gi-c', m.el).value.trim().toUpperCase(); if (!c) return m.close(); try { await use(c); m.close(); } catch (e) { $('#gi-e', m.el).textContent = invErr(e.message); } };
  $('#gi-c', m.el).focus();
}
async function gateDone(local) {
  const g = $('#gate'); GT.verify = null;
  await cmLoadMe().catch(() => {});
  if (!CM.me) return;
  if (g && !g.classList.contains('out')) await gateEnter(g);
  else if (local) flash(t('cm_welcome').replace('{n}', CM.me.name));
  if (g) { g.classList.add('out'); setTimeout(() => g.remove(), 650); }
  GT.lit = false; GT.note = ''; setTimeout(gateInvite, 1200);
  S.status = await call('cm:ready').catch(() => S.status); renderStatus();
  if (S.view === 'home' && typeof renderCommunity === 'function') renderCommunity();
  if (S.settings && S.settings.firstRun && typeof showWelcome === 'function') setTimeout(showWelcome, 700); // a new account: the first setup
}

async function gateCheck() {
  if (!S.settings) { setTimeout(gateCheck, 150); return; }
  if (!(await call('cm:signedIn').catch(() => true))) showGate();
}
window.smrh.on('need-signin', () => showGate());
// 1.5.0: the server ended the sign-in while Qumrh was open: everything open is closed, and the way in says why
window.smrh.on('signed-out', (why) => {
  const banned = !!(why && why.banned); CM.me = null; CM.pending = false; GT.verify = null; GT.forgot = null; GT.tab = 'in'; GT.lit = true;
  GT.note = banned ? t('g_e_banned') + (why.reason ? ` (${why.reason})` : '') : t('g_out');
  document.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch {} });
  $$('#modal-root .modal-bg').forEach((x) => x.remove()); document.querySelectorAll('.dm-pop').forEach((x) => x.remove());
  if (typeof cmTb === 'function') cmTb(); showGate(true);
});
gateCheck();
