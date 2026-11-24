// Rewynd needs an account: until the person signs in (Google, Discord, or a username and password),
// this screen covers the whole app. Nothing records before that (main.js checks the same thing).
'use strict';

const GT = { tab: 'in', busy: false };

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

function showGate(redraw) {
  if (!S.settings) { setTimeout(() => showGate(redraw), 200); return; }
  let g = $('#gate');
  if (g && !redraw && !g.classList.contains('out')) return; // already showing: keep what was typed
  if (g && g.classList.contains('out')) { g.remove(); g = null; }
  if (!g) { g = document.createElement('div'); g.id = 'gate'; document.body.appendChild(g); }
  const reg = GT.tab === 'up', other = S.settings.language === 'ar' ? 'English' : 'العربية';
  g.innerHTML = `
    <div class="gt-bar"><span class="gt-brand"><svg><use href="#reel"/></svg>Rewynd</span><span class="grow"></span>
      <button class="gt-lang" id="gt-lang">${other}</button>
      <div class="win"><button data-win="min" title="—"><svg viewBox="0 0 12 12"><path d="M2 6h8" stroke="currentColor" stroke-width="1.2"/></svg></button>
      <button class="close" data-win="close" title="×"><svg viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.2"/></svg></button></div></div>
    <div class="gt-art" aria-hidden="true"><i style="--i:0"></i><i style="--i:1"></i><i style="--i:2"></i><i style="--i:3"></i><i style="--i:4"></i><i style="--i:5"></i></div>
    <div class="gt-card">
      <div class="gt-logo"><svg><use href="#reel"/></svg></div>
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
    </div>`;
  requestAnimationFrame(() => g.classList.add('in'));
  cmSsoButtons($('#gt-sso', g), gateDone);
  $('#gt-lang', g).onclick = async () => { await saveSettings({ language: S.settings.language === 'ar' ? 'en' : 'ar' }, true); applyLang(); showGate(true); };
  $$('[data-tab]', g).forEach((b) => (b.onclick = () => { if (GT.tab === b.dataset.tab) return; GT.tab = b.dataset.tab; showGate(true); setTimeout(() => $('#gt-user') && $('#gt-user').focus(), 30); }));
  $('#gt-eye', g).onclick = () => { const p = $('#gt-pass', g); p.type = p.type === 'password' ? 'text' : 'password'; };
  $$('[data-url]', g).forEach((x) => (x.onclick = async () => call('sys:open', (await call('cm:cloud')) + x.dataset.url + '?lang=' + S.settings.language)));
  $('#gt-user', g).oninput = (e) => { if (reg) e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''); };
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

async function gateDone(local) {
  const g = $('#gate');
  await cmLoadMe().catch(() => {});
  if (!CM.me) return;
  if (local) flash(t('cm_welcome').replace('{n}', CM.me.name));
  if (g) { g.classList.add('out'); setTimeout(() => g.remove(), 450); }
  S.status = await call('cm:ready').catch(() => S.status); renderStatus();
  if (S.view === 'home' && typeof renderCommunity === 'function') renderCommunity();
}

async function gateCheck() {
  if (!S.settings) { setTimeout(gateCheck, 150); return; }
  if (!(await call('cm:signedIn').catch(() => true))) showGate();
}
window.smrh.on('need-signin', () => showGate());
gateCheck();
