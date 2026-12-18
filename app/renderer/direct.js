/* global S, call, modal, flash, esc, $, $$, t, icon */
// Qumrh 1.3.7 — upload a clip straight to YouTube or TikTok from the share window
const DIR_N = { yt: 'YouTube', tiktok: 'TikTok' };
function dirSectionHtml(c) {
  if (c.type !== 'video') return '';
  return `<h3 class="caps" style="color:var(--oxblood);margin:16px 0 8px">${icon('i-up')} ${t('dr_title')}</h3>
    <div class="dr-row">${[['yt', 'i-yt', 'YouTube'], ['tiktok', 'i-tt', 'TikTok']].map(([k, ic, n]) => `<button class="btn dr-b ${k === 'yt' ? 'yt' : 'tt'} soon" data-dir="${k}" disabled title="${t('dr_soon_t')}">${icon(ic)} ${n}<em id="dr-${k}-n"></em><span class="dr-soon">🔒 ${t('dr_soon_b')}</span></button>`).join('')}</div>`;
}
async function dirBind(el, c, closeShare) {
  if (!$('[data-dir]', el)) return;
  let st = null; try { st = await call('up:state'); } catch {}
  // locked with "Soon" until the upload is switched on at qumrh.com; then the button opens by itself
  for (const k of ['yt', 'tiktok']) {
    const b = $(`[data-dir="${k}"]`, el); if (!b || !st || !st.on[k]) continue;
    b.disabled = false; b.classList.remove('soon'); b.removeAttribute('title'); const sb = $('.dr-soon', b); if (sb) sb.remove();
    const n = $(`#dr-${k}-n`, el); if (n && st.links[k]) n.textContent = '· ' + st.links[k].name;
  }
  $$('[data-dir]', el).forEach((b) => (b.onclick = () => { closeShare(); dirOpen(c, b.dataset.dir); }));
}
async function dirOpen(c, kind) {
  let st; try { st = await call('up:state'); } catch (e) { return flash(String(e.message || e), 3000, { kind: 'err' }); }
  if (!st.on[kind]) return flash(t('dr_soon').replace('{n}', DIR_N[kind]), 4000);
  const m = modal(`<div class="dr" id="dr"></div>`);
  m.el.classList.add('dr-modal');
  const box = $('#dr', m.el);
  const title0 = c.name.replace(/\.mp4$/i, '').replace(/ \d{4}-\d\d-\d\d.*$/, '') || c.game || 'Qumrh';
  const head = `<div class="dr-h"><span class="dr-ic ${kind}">${icon(kind === 'yt' ? 'i-yt' : 'i-tt')}</span><div><b>${t('dr_to').replace('{n}', DIR_N[kind])}</b><span>${esc(c.name)}</span></div></div>`;
  const connectView = () => {
    box.innerHTML = `${head}<p class="hint">${t('dr_connect_d').replace('{n}', DIR_N[kind])}</p><div class="row" style="margin-top:14px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="dr-con">${t('dr_connect').replace('{n}', DIR_N[kind])}</button></div>`;
    $('#dr-con', box).onclick = async () => {
      box.innerHTML = `${head}<div class="dr-wait"><div class="spin"></div><p>${t('dr_waiting').replace('{n}', DIR_N[kind])}</p><button class="btn ghost sm" id="dr-stop">${t('cancel')}</button></div>`;
      $('#dr-stop', box).onclick = () => { call('up:cancelConnect').catch(() => {}); connectView(); };
      try { st.links = await call('up:connect', kind); formView(); } catch (e) { if (!/CANCELLED/.test(e.message)) flash(/TIMEOUT/.test(e.message) ? t('dr_timeout') : t('dr_refused'), 4000, { kind: 'err' }); if (box.isConnected) connectView(); }
    };
  };
  const formView = () => {
    const who = st.links[kind] ? st.links[kind].name : '';
    box.innerHTML = `${head}<div class="dr-acct">${t('dr_as')} <b dir="auto">${esc(who)}</b><button class="btn ghost sm" id="dr-out">${t('dr_out')}</button></div>
      ${kind === 'yt' ? `<label class="dr-f"><span>${t('dr_ttl')}</span><input id="dr-t" maxlength="100" dir="auto" value="${esc(title0)}"></label>
        <label class="dr-f"><span>${t('dr_desc')}</span><textarea id="dr-d" rows="3" maxlength="4900" dir="auto">${esc(c.game && c.game !== title0 ? c.game + '\n' : '')}${esc(t('dr_made'))}</textarea></label>
        <div class="dr-f"><span>${t('dr_priv')}</span><div class="seg" id="dr-p">${['public', 'unlisted', 'private'].map((k) => `<button data-p="${k}" class="${k === 'unlisted' ? 'on' : ''}">${t('dr_p_' + k)}</button>`).join('')}</div></div>`
      : `<p class="hint">${t('dr_tt_d')}</p>`}
      <div class="progress hidden" id="dr-pr"><div></div></div><div class="hint" id="dr-st"></div>
      <div class="row" style="margin-top:14px"><span class="grow"></span><button class="btn ghost" id="dr-x">${t('cancel')}</button><button class="btn brass" id="dr-go">${icon('i-up')} ${t('dr_send')}</button></div>`;
    let priv = 'unlisted';
    $$('[data-p]', box).forEach((b) => (b.onclick = () => { priv = b.dataset.p; $$('[data-p]', box).forEach((x) => x.classList.toggle('on', x === b)); }));
    $('#dr-out', box).onclick = async () => { st.links = await call('up:disconnect', kind); connectView(); };
    let busy = false;
    $('#dr-x', box).onclick = () => { if (busy) call('up:cancel').catch(() => {}); m.close(); };
    $('#dr-go', box).onclick = async () => {
      busy = true; $('#dr-go', box).disabled = true;
      const pr = $('#dr-pr', box), stt = $('#dr-st', box); pr.classList.remove('hidden');
      const off = window.smrh.on('progress', (x) => { if (x.kind !== 'direct' || !box.isConnected) return; pr.firstElementChild.style.width = Math.round(x.p * 100) + '%'; stt.textContent = (x.stage === 'prepare' ? t('dr_prep') : t('dr_up')) + ' ' + Math.round(x.p * 100) + '%'; });
      try {
        const opts = kind === 'yt' ? { title: $('#dr-t', box).value.trim() || title0, description: $('#dr-d', box).value, privacy: priv, tags: ['Qumrh', ...(c.game ? [c.game] : []), ...(c.tags || [])] } : {};
        const r = await call('up:send', kind, c.file, opts);
        off(); busy = false;
        if (!box.isConnected) return;
        box.innerHTML = `${head}<div class="dr-done"><i>✓</i><b>${kind === 'yt' ? t('dr_yt_done') : t('dr_tt_done')}</b>${kind === 'yt' ? `<p class="hint">${r.privacy && r.privacy !== priv ? t('dr_forced_priv') : ''}</p><div class="linkbox"><input readonly value="${esc(r.url)}"><button class="btn" id="dr-cp">${icon('i-copy')} ${t('copy')}</button><button class="btn" id="dr-op">↗</button></div>` : `<p class="hint">${t('dr_tt_next')}</p>`}</div>
          <div class="row" style="margin-top:14px"><span class="grow"></span><button class="btn" data-close>${t('dr_ok')}</button></div>`;
        if (r.url) { $('#dr-cp', box).onclick = () => { call('share:copyText', r.url); flash(t('copied')); }; $('#dr-op', box).onclick = () => call('sys:open', r.url); }
      } catch (e) {
        off(); busy = false; const msg = String(e.message || e);
        if (/CANCELLED/.test(msg)) return;
        if (/NOT_CONNECTED/.test(msg)) { st.links[kind] = null; flash(t('dr_reconnect'), 3500, { kind: 'err' }); return box.isConnected && connectView(); }
        flash(/QUOTA/.test(msg) ? t('dr_quota') : /NO_CHANNEL/.test(msg) ? t('dr_nochan') : t('dr_fail') + ' — ' + msg.slice(0, 120), 5000, { kind: 'err' });
        if (box.isConnected) { $('#dr-go', box).disabled = false; pr.classList.add('hidden'); stt.textContent = ''; }
      }
    };
  };
  if (st.links[kind]) formView(); else connectView();
}
