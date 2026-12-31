// 1.5.2: activating the account. A code by e-mail, or linking Google / Discord, or a ready message sent from one's own e-mail
// (that way needs no code and has no daily limit). The server says who still has to do it (me.activate); recording never waits for it.
'use strict';

let actOpen = null, actAsked = false;
/** once each time the window opens, after anything else that is open */
async function actCheck() {
  if (actAsked || !CM.me || !CM.me.activate) return; actAsked = true;
  // after the first setup and the tour too: the way has to be clear for two seconds (one hands over to the other)
  for (let i = 0, clear = 0; i < 3600 && clear < 2; i++) { await new Promise((r) => setTimeout(r, 1000)); clear = document.hidden || document.querySelector('#modal-root .modal-bg, #gate, #welcome, #tour') ? 0 : clear + 1; }
  if (CM.me && CM.me.activate) actShow();
}
function actShow() {
  if (actOpen || !CM.me) return;
  const m = actOpen = modal('<div class="act-w"><div class="gt-mailic"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg></div><h3 id="ac-h"></h3><p class="act-s" id="ac-p"></p><div id="ac-b"></div></div>', { onClose: () => { stop(); if (CM.signing) { call('cm:cancelSignIn'); CM.signing = false; } actOpen = null; } });
  m.el.classList.add('act-m'); m.el.setAttribute('role', 'dialog'); m.el.setAttribute('aria-labelledby', 'ac-h');
  const box = $('#ac-b', m.el), st = {}; let tick = 0, poll = 0;
  function stop() { clearInterval(tick); clearInterval(poll); poll = 0; }
  const head = (h, p) => { stop(); $('#ac-h', m.el).textContent = t(h); $('#ac-p', m.el).innerHTML = p; };
  const say = (x) => { const e = $('#ac-e', box); if (!e) return; const s = String((x && x.message) || x); e.textContent = /too many/.test(s) ? t('g_e_many') : gateErr(x); };
  const lang = () => (S.settings.language === 'en' ? 'en' : 'ar');
  const api = (method, p, body) => call('cm:api', method, '/api/s/me/mail' + p, body);
  const full = (x) => /mail full/.test(String((x && x.message) || x));
  const done = async (me) => {
    if (actOpen !== m) return; if (me && me.id) CM.me = me; m.close(); await cmLoadMe().catch(() => {}); flash(t('ac_ok'), 4000);
    if (S.view === 'account' && typeof renderAccount === 'function') renderAccount();
  };
  const watch = (ms) => { clearInterval(poll); poll = setInterval(async () => { if (document.hidden && !st.out) return; try { const r = await api('GET', ''); if (!r.need) done(); } catch {} }, ms); };
  const links = () => `<div class="gt-or"><span>${t('ac_or')}</span></div><div class="act-l"><button class="cm-sso g" data-l="google">${ICO.google}<span>Google</span></button><button class="cm-sso d" data-l="discord">${ICO.discord}<span>Discord</span></button></div>`;
  const bindLinks = () => $$('[data-l]', box).forEach((b) => (b.onclick = async () => {
    if (CM.signing) call('cm:cancelSignIn'); CM.signing = true; $$('[data-l]', box).forEach((x) => x.classList.toggle('wait', x === b)); $('#ac-e', box).textContent = cmT('gate_wait');
    try { const me = await call('cm:link', b.dataset.l); CM.signing = false; done(me); }
    catch (x) { if (/CANCELLED/.test(x.message)) return; CM.signing = false; $$('[data-l]', box).forEach((y) => y.classList.remove('wait')); const e = $('#ac-e', box); if (e) e.textContent = t('ac_link_no'); }
  }));
  const first = () => {
    if (!st.codes) return self(false, true);
    head('ac_h', t('ac_s'));
    box.innerHTML = `<form class="gt-form" id="ac-f" novalidate><label><span>${t('g_mail')}</span><input id="ac-m" type="email" maxlength="254" dir="ltr" spellcheck="false" placeholder="name@example.com" value="${esc(st.mail || st.email || '')}"></label>
      <p class="gt-err" id="ac-e" role="alert"></p><button class="btn brass gt-go" type="submit">${t('ac_send')}</button></form>${links()}<button class="gt-link act-alt" id="ac-self">${t('ac_self')}</button>`;
    $('#ac-f', box).onsubmit = async (e) => {
      e.preventDefault(); const v = $('#ac-m', box).value.trim(), go = $('.gt-go', box); if (go.disabled) return; st.mail = v; $('#ac-e', box).textContent = '';
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)) { $('#ac-e', box).textContent = t('g_e_mail'); return; }
      go.disabled = true; go.classList.add('wait');
      try { const r = await api('POST', '', { email: v, lang: lang() }); if (r.already) return done(r.me); st.sentTo = v; code(r.wait); }
      catch (x) { if (full(x)) return self(true); say(x); } finally { go.disabled = false; go.classList.remove('wait'); }
    };
    $('#ac-self', box).onclick = () => self(false); bindLinks(); $('#ac-m', box).focus();
  };
  const code = (wait) => {
    head('ac_h', t('ac_c').replace('{e}', `<b dir="ltr">${esc(st.sentTo || '')}</b>`));
    box.innerHTML = `<form class="gt-form" id="ac-c"><div class="gt-code" dir="ltr">${Array.from({ length: 6 }, (_, i) => `<input inputmode="numeric" maxlength="1" data-c="${i}" aria-label="${i + 1}">`).join('')}</div>
      <p class="gt-err" id="ac-e" role="alert"></p><button class="btn brass gt-go" type="submit">${t('g_v_go')}</button></form>
      <div class="gt-vrow"><button class="gt-link" id="ac-re"></button><button class="gt-link" id="ac-ch">${t('ac_ch')}</button></div><em class="gt-hint act-sp">${t('g_v_spam')}</em><button class="gt-link act-alt" id="ac-self">${t('ac_self')}</button>`;
    const bx = $$('[data-c]', box), val = () => bx.map((b) => b.value).join(''), f = $('#ac-c', box), re = $('#ac-re', box); let busy = false;
    const west = (s) => s.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632).replace(/\D/g, '');
    bx.forEach((b, i) => {
      b.oninput = () => { b.value = west(b.value).slice(-1); if (b.value && bx[i + 1]) bx[i + 1].focus(); if (val().length === 6) f.requestSubmit(); };
      b.onkeydown = (e) => { if (e.key === 'Backspace' && !b.value && bx[i - 1]) { bx[i - 1].focus(); bx[i - 1].value = ''; } };
      b.onpaste = (e) => { const d = west(e.clipboardData.getData('text') || '').slice(0, 6); if (!d) return; e.preventDefault(); [...d].forEach((c, k) => { bx[k].value = c; }); (bx[d.length] || bx[5]).focus(); if (d.length === 6) f.requestSubmit(); };
    });
    const count = (n) => { clearInterval(tick); const end = Date.now() + n * 1000, draw = () => { const k = Math.ceil((end - Date.now()) / 1000); re.disabled = k > 0; re.textContent = k > 0 ? t('ac_wait').replace('{n}', k) : t('g_v_resend'); if (k <= 0) clearInterval(tick); }; draw(); tick = setInterval(draw, 1000); };
    count(wait || 0); watch(6000); // the button in the mail activates too
    f.onsubmit = async (e) => {
      e.preventDefault(); if (busy) return; const c = val(); if (c.length !== 6) { $('#ac-e', box).textContent = t('g_e_code'); return; }
      busy = true; const go = $('.gt-go', box); go.disabled = true; go.classList.add('wait'); $('#ac-e', box).textContent = '';
      try { const r = await api('POST', '/confirm', { code: c }); done(r.me); } catch (x) { say(x); bx.forEach((b) => (b.value = '')); bx[0].focus(); } finally { busy = false; go.disabled = false; go.classList.remove('wait'); }
    };
    re.onclick = async () => { if (!st.mail) return first(); re.disabled = true; $('#ac-e', box).textContent = ''; try { const r = await api('POST', '', { email: st.mail, lang: lang() }); count(r.wait || 55); } catch (x) { if (full(x)) return self(true); say(x); re.disabled = false; } };
    $('#ac-ch', box).onclick = first; $('#ac-self', box).onclick = () => self(false); bx[0].focus();
  };
  const self = async (isFull, only) => {
    head('ac_sh', t(isFull ? 'ac_full' : 'ac_ss'));
    box.innerHTML = `<div class="act-o"><button class="btn brass" data-o="g" disabled>Gmail</button><button class="btn" data-o="o" disabled>Outlook</button><button class="btn" data-o="m" disabled>${t('ac_app')}</button></div><p class="act-wt" hidden><i></i>${t('ac_w8')}</p><p class="gt-err" id="ac-e" role="alert"></p>${only ? links() : `<button class="gt-link act-alt" id="ac-bk">${t('g_v_back')}</button>`}`;
    if (only) bindLinks(); else $('#ac-bk', box).onclick = () => { st.out = false; first(); };
    try {
      const r = await api('POST', '/self', { lang: lang() }); if (r.already) return done(r.me); if (!$('[data-o]', box)) return; const q = encodeURIComponent;
      const to = { g: `https://mail.google.com/mail/?view=cm&fs=1&to=${q(r.to)}&su=${q(r.subject)}&body=${q(r.body)}`, o: `https://outlook.live.com/mail/0/deeplink/compose?to=${q(r.to)}&subject=${q(r.subject)}&body=${q(r.body)}`, m: `mailto:${r.to}?subject=${q(r.subject)}&body=${q(r.body)}` };
      $$('[data-o]', box).forEach((b) => { b.disabled = false; b.onclick = () => { call('sys:open', to[b.dataset.o]); st.out = true; $('.act-wt', box).hidden = false; watch(5000); }; });
    } catch (x) { say(x); }
  };
  head('ac_h', t('ac_s')); box.innerHTML = '<div class="cm-load sm"><div class="spin"></div></div>';
  api('GET', '').then((r) => { if (actOpen !== m) return; if (!r.need) return done(); Object.assign(st, r); if (st.codes && st.sentTo) code(st.wait); else first(); }).catch((x) => { if (actOpen === m) { box.innerHTML = '<p class="gt-err" id="ac-e"></p>'; say(x); } });
}
