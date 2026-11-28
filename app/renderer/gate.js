// Qumrh needs an account: until the person signs in (Google, Discord, or a username and password),
// this screen covers the whole app. Nothing records before that (main.js checks the same thing).
'use strict';

const GT = { tab: 'in', busy: false, lit: false };

function gateErr(e) {
  const m = String((e && e.message) || e || '');
  if (/^handle taken/.test(m)) return t('g_e_taken');
  if (/^handle/.test(m)) return t('g_e_handle');
  if (/^password/.test(m)) return t('g_e_pass');
  if (/^bad words/.test(m)) return t('g_e_words');
  if (/^too many/.test(m)) return t('g_e_many');
  if (/^wrong/.test(m)) return t('g_e_wrong');
  if (/^banned/.test(m)) return t('g_e_banned');
  if (/ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN|network|socket/i.test(m)) return t('g_e_net');
  return friendly(m);
}

// The way in: Qumrh's logo starts switched off. Grab its two arrows, pull them back like a slingshot and let go:
// they fly back in (a rewind), the logo spins backwards and lights up, and its light falls on the sign-in card.
// Pulling again later switches the card between "sign in" and "create account".
const GT_ARROWS = 'M76 128 L126 95 L126 161 Z M126 128 L176 95 L176 161 Z';
const GT_BODY = 'M232 128 V232 H128 A104 104 0 1 1 232 128 Z ' + GT_ARROWS;
function showGate(redraw) {
  if (!S.settings) { setTimeout(() => showGate(redraw), 200); return; }
  let g = $('#gate');
  if (g && !redraw && !g.classList.contains('out')) return; // already showing: keep what was typed
  if (g && g.classList.contains('out')) { gateStop(g); g.remove(); g = null; }
  if (!g) { g = document.createElement('div'); g.id = 'gate'; document.body.appendChild(g); }
  gateStop(g);
  const reg = GT.tab === 'up', ar = S.settings.language === 'ar', other = ar ? 'English' : 'العربية';
  const ghosts = [0, 1, 2].map((i) => `<path class="gh" style="--k:${i}" d="${GT_ARROWS}"/>`).join('');
  const wasIn = g.classList.contains('in'); g.className = [wasIn ? 'in' : '', GT.lit ? 'lit still' : ''].join(' ').trim();
  g.innerHTML = `
    <div class="gt-bar"><span class="gt-brand"><svg><use href="#reel"/></svg>Qumrh</span><span class="grow"></span>
      <button class="gt-lang" id="gt-lang">${other}</button>
      <div class="win"><button data-win="min" title="—"><svg viewBox="0 0 12 12"><path d="M2 6h8" stroke="currentColor" stroke-width="1.2"/></svg></button>
      <button class="close" data-win="close" title="×"><svg viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.2"/></svg></button></div></div>
    <div class="gt-light" aria-hidden="true"><i class="glow"></i><i class="beam"></i></div>
    <canvas class="gt-dust" aria-hidden="true"></canvas>
    <div class="gt-scene" dir="ltr">
      <div class="gt-cardwrap">
      <div class="gt-card ${redraw === 'swap' ? 'swap' : ''}" dir="${ar ? 'rtl' : 'ltr'}" ${GT.lit ? '' : 'inert'}>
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
        <label><span>${t('g_pass')}</span><span class="gt-pw"><input id="gt-pass" type="password" maxlength="128" dir="ltr"><button type="button" id="gt-eye" tabindex="-1"><svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></span></label>
        ${reg ? `<em class="gt-hint">${t('g_pass_d')}</em>` : ''}
        <p class="gt-err" id="gt-err"></p>
        <button class="btn brass gt-go" id="gt-go" type="submit">${t(reg ? 'g_go_up' : 'g_go_in')}</button>
      </form>
      <p class="cm-agree gt-agree">${t('cm_agree').replace('{t}', `<a data-url="/terms">${t('cm_terms')}</a>`).replace('{p}', `<a data-url="/privacy">${t('cm_privacy')}</a>`)}</p>
      </div></div>
      <div class="gt-stage">
        <div class="gt-mark" id="gt-mark">
          <i class="gt-ring"></i>
          <svg viewBox="0 0 256 256" class="gt-svg" id="gt-svg">
            <defs><linearGradient id="gt-gr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8a5c"/><stop offset=".55" stop-color="#ff5b3a"/><stop offset="1" stop-color="#d93a1c"/></linearGradient></defs>
            <g class="gt-spin"><path class="gt-body" d="${GT_BODY}" fill-rule="evenodd"/><path class="gt-socket" d="${GT_ARROWS}"/></g>
            <g class="gt-band"><line x1="176" y1="95" x2="176" y2="95"/><line x1="176" y1="161" x2="176" y2="161"/></g>
            <g class="gt-ghosts">${ghosts}</g>
            <g class="gt-arrows" id="gt-arrows" tabindex="0" role="button" aria-label="${t('g_pull_aria')}"><rect x="60" y="80" width="140" height="96" fill="transparent"/><path d="${GT_ARROWS}"/></g>
          </svg>
        </div>
        <div class="gt-tc num" id="gt-tc" dir="ltr"><b>◀◀</b> <span>00:00</span></div>
        <p class="gt-pull" id="gt-pull">${GT.lit ? t(reg ? 'g_pull_in' : 'g_pull_up') : t('g_pull')}<i class="gt-chev" aria-hidden="true"><b>›</b><b>›</b><b>›</b></i></p>
        ${GT.lit ? '' : `<button class="gt-skip" id="gt-skip">${t('g_pull_skip')}</button>`}
      </div>
    </div>`;
  requestAnimationFrame(() => g.classList.add('in'));
  cmSsoButtons($('#gt-sso', g), gateDone);
  $('#gt-lang', g).onclick = async () => { await saveSettings({ language: S.settings.language === 'ar' ? 'en' : 'ar' }, true); applyLang(); showGate(true); };
  $$('[data-tab]', g).forEach((b) => (b.onclick = () => { if (GT.tab === b.dataset.tab) return; GT.tab = b.dataset.tab; showGate('swap'); setTimeout(() => $('#gt-user') && $('#gt-user').focus(), 30); }));
  $('#gt-eye', g).onclick = () => { const p = $('#gt-pass', g); p.type = p.type === 'password' ? 'text' : 'password'; };
  $$('[data-url]', g).forEach((x) => (x.onclick = async () => call('sys:open', (await call('cm:cloud')) + x.dataset.url + '?lang=' + S.settings.language)));
  $('#gt-user', g).oninput = (e) => { if (reg) e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''); };
  if ($('#gt-skip', g)) $('#gt-skip', g).onclick = () => gateLight(g, true);
  gatePull(g);
  gateDust(g);
  $('#gt-form', g).onsubmit = async (e) => {
    e.preventDefault(); if (GT.busy) return;
    const err = $('#gt-err', g), go = $('#gt-go', g);
    const handle = $('#gt-user', g).value.trim().replace(/^@/, ''), password = $('#gt-pass', g).value;
    err.textContent = '';
    if (reg && !/^[a-z0-9_.]{3,20}$/.test(handle)) { err.textContent = t('g_e_handle'); return; }
    if (!handle || !password) { err.textContent = t('g_e_fill'); return; }
    if (reg && password.length < 8) { err.textContent = t('g_e_pass'); return; }
    GT.busy = true; go.disabled = true; go.classList.add('wait');
    try {
      CM.me = await call('cm:local', reg ? 'register' : 'login', reg ? { handle, password, name: $('#gt-name', g).value.trim() } : { handle, password });
      await gateDone(true);
    } catch (x) { err.textContent = gateErr(x); g.querySelector('.gt-card').classList.remove('shake'); void g.offsetWidth; g.querySelector('.gt-card').classList.add('shake'); }
    finally { GT.busy = false; go.disabled = false; go.classList.remove('wait'); }
  };
}

/** Grab the arrows and pull them back (to the right); let go past the mark and they fly home. */
function gatePull(g) {
  const svg = $('#gt-svg', g), arr = $('#gt-arrows', g), bands = $$('.gt-band line', g), ghosts = $$('.gh', g), tc = $('#gt-tc span', g);
  const MAX = 150, NEED = 0.5; // in logo units (the logo is 256 wide)
  let x0 = 0, k = 1, raw = 0, d = 0, on = false;
  const set = (dx) => {
    d = dx; arr.style.transform = `translateX(${dx}px)`;
    bands.forEach((l) => { l.setAttribute('x2', 176 + dx); });
    ghosts.forEach((gh, i) => { gh.style.transform = `translateX(${dx * (0.25 + i * 0.25)}px)`; gh.style.opacity = dx > 4 ? 0.12 + i * 0.07 : 0; });
    g.style.setProperty('--pull', (dx / MAX).toFixed(3));
    if (tc) tc.textContent = '-00:' + String(Math.round((dx / MAX) * 30)).padStart(2, '0');
  };
  const start = (e) => {
    if (e.button !== undefined && e.button !== 0) return; e.preventDefault();
    on = true; x0 = e.clientX; k = 256 / svg.getBoundingClientRect().width; raw = 0;
    arr.setPointerCapture && arr.setPointerCapture(e.pointerId);
    g.classList.add('pulling'); g.classList.remove('snap', 'nudge');
  };
  const move = (e) => {
    if (!on) return;
    raw = Math.max(0, (e.clientX - x0) * k);
    set(MAX * (1 - Math.exp(-raw / MAX))); // harder to pull the further it goes
    g.classList.toggle('armed', d >= MAX * NEED);
  };
  const end = () => {
    if (!on) return; on = false; g.classList.remove('pulling', 'armed');
    if (d >= MAX * NEED) fire(); else { g.classList.add('snap'); set(0); if (d < 6) { g.classList.remove('nudge'); void g.offsetWidth; g.classList.add('nudge'); } }
  };
  // let go: the arrows shoot home, then the logo turns back (rewinds) and lights up
  const fire = () => {
    g.classList.add('snap', 'fire'); set(0);
    setTimeout(() => { g.classList.remove('fire'); if (!GT.lit) gateLight(g); else { GT.tab = GT.tab === 'up' ? 'in' : 'up'; gateSpin(g); setTimeout(() => showGate('swap'), 380); } }, 170);
  };
  arr.addEventListener('pointerdown', start);
  arr.addEventListener('pointermove', move);
  arr.addEventListener('pointerup', end);
  arr.addEventListener('pointercancel', end);
  arr.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault();
    g.classList.remove('snap'); g.classList.add('pulling'); set(MAX * 0.8);
    setTimeout(() => { g.classList.remove('pulling'); fire(); }, 260);
  });
}
function gateSpin(g) { const m = $('#gt-mark', g); if (!m) return; m.classList.remove('rw'); void m.offsetWidth; m.classList.add('rw'); }
function gateLight(g, quick) {
  if (GT.lit) return; GT.lit = true;
  gateSpin(g);
  const tc = $('#gt-tc span', g);
  if (tc && !quick) { let n = 30; const iv = setInterval(() => { n = Math.max(0, n - 3); tc.textContent = (n ? '-00:' : '00:') + String(n).padStart(2, '0'); if (!n) clearInterval(iv); }, 28); }
  setTimeout(() => {
    g.classList.add('lit');
    const c = $('.gt-card', g); if (c) c.removeAttribute('inert');
    const p = $('#gt-pull', g); if (p) p.firstChild.textContent = t(GT.tab === 'up' ? 'g_pull_in' : 'g_pull_up');
    $('#gt-skip', g)?.remove();
    setTimeout(() => $('#gt-user', g)?.focus(), 700);
  }, quick ? 0 : 420);
}
/** dust floating in the light (like a lamp in a dark room) */
function gateDust(g) {
  const cv = $('.gt-dust', g); if (!cv) return;
  const ctx = cv.getContext('2d'), dpr = window.devicePixelRatio || 1, P = [];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, lx = 0, ly = 0;
  const size = () => {
    W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
    const m = $('#gt-mark', g); if (m) { const r = m.getBoundingClientRect(); lx = (r.left + r.width * 0.3) * dpr; ly = (r.top + r.height / 2) * dpr; g.style.setProperty('--lx', (r.left + r.width * 0.3) + 'px'); g.style.setProperty('--ly', (r.top + r.height / 2) + 'px'); }
  };
  size();
  for (let i = 0; i < 70; i++) P.push({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.8, vx: (Math.random() - 0.5) * 0.00012, vy: -0.00004 - Math.random() * 0.0001, p: Math.random() * 6.28 });
  const tick = () => {
    if (!g.isConnected || g.classList.contains('out')) return;
    ctx.clearRect(0, 0, W, H);
    const lit = GT.lit ? 1 : 0;
    if (lit) for (const q of P) {
      if (!still) { q.x += q.vx; q.y += q.vy; q.p += 0.02; if (q.y < -0.02) { q.y = 1.02; q.x = Math.random(); } if (q.x < -0.02 || q.x > 1.02) q.x = Math.random(); }
      const x = q.x * W, y = q.y * H, dx = lx - x;
      if (dx < 0) continue; // only in front of the light
      const spread = 40 * dpr + dx * 0.42, a = Math.max(0, 1 - Math.abs(y - ly) / spread) * Math.max(0, 1 - dx / (W * 0.95));
      if (a < 0.02) continue;
      ctx.globalAlpha = a * (0.45 + 0.35 * Math.sin(q.p)); ctx.fillStyle = '#ffd9c8';
      ctx.beginPath(); ctx.arc(x, y, q.r * dpr, 0, 6.29); ctx.fill();
    }
    g._raf = requestAnimationFrame(tick);
  };
  g._onsize = size; addEventListener('resize', size);
  setTimeout(size, 60); setTimeout(size, 900);
  g._raf = requestAnimationFrame(tick);
}
function gateStop(g) { if (!g) return; cancelAnimationFrame(g._raf); if (g._onsize) removeEventListener('resize', g._onsize); }

async function gateDone(local) {
  const g = $('#gate');
  await cmLoadMe().catch(() => {});
  if (!CM.me) return;
  if (local) flash(t('cm_welcome').replace('{n}', CM.me.name));
  if (g) { g.classList.add('out'); setTimeout(() => { gateStop(g); g.remove(); }, 450); }
  GT.lit = false;
  S.status = await call('cm:ready').catch(() => S.status); renderStatus();
  if (S.view === 'home' && typeof renderCommunity === 'function') renderCommunity();
}

async function gateCheck() {
  if (!S.settings) { setTimeout(gateCheck, 150); return; }
  if (!(await call('cm:signedIn').catch(() => true))) showGate();
}
window.smrh.on('need-signin', () => showGate());
gateCheck();
