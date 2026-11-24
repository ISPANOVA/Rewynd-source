// Three quick tools: vertical clips for TikTok / Reels / Shorts, "my Discord channels", and bringing in clips from other apps.
const X = (k) => t('x_' + k);

// ================= my Discord channels =================
function dcList() {
  const s = S.settings; let l = Array.isArray(s.discordChannels) ? s.discordChannels : [];
  if (!l.length && s.discordWebhook) { l = [{ id: 'c' + Date.now().toString(36), name: 'Discord', url: s.discordWebhook }]; saveSettings({ discordChannels: l }, true); }
  return l;
}
function dcManage(after) {
  const draw = () => {
    const l = dcList();
    m.el.querySelector('.dc-l').innerHTML = l.map((c) => `<div class="dc-row"><span class="dc-ic">${icon('i-discord')}</span><div><b>#${esc(c.name)}</b><span>${esc(c.server || X('dc_channel'))}</span></div>
      <button class="btn sm ghost" data-dtest="${c.id}">${X('dc_test')}</button><button class="btn sm ghost danger-t" data-ddel="${c.id}">${icon('i-trash')}</button></div>`).join('') || `<p class="nt-empty">${X('dc_none')}</p>`;
    $$('[data-ddel]', m.el).forEach((b) => (b.onclick = async () => { await saveSettings({ discordChannels: dcList().filter((x) => x.id !== b.dataset.ddel) }, true); draw(); }));
    $$('[data-dtest]', m.el).forEach((b) => (b.onclick = async () => { const c = dcList().find((x) => x.id === b.dataset.dtest); b.disabled = true; try { await call('share:hookInfo', c.url); flash(X('dc_ok')); } catch { flash(X('dc_bad'), 3500); } b.disabled = false; }));
  };
  const m = modal(`<div class="dc-m"><div class="dc-hero">${icon('i-discord')}<div><h3>${X('dc_h')}</h3><p class="hint">${X('dc_d')}</p></div></div>
    <div class="dc-l"></div>
    <div class="dc-add"><input type="url" id="dc-url" dir="ltr" placeholder="https://discord.com/api/webhooks/..."><button class="btn brass" id="dc-go">${X('dc_add')}</button></div>
    <details class="dc-how"><summary>${X('dc_how_t')}</summary><ol><li>${X('dc_how1')}</li><li>${X('dc_how2')}</li><li>${X('dc_how3')}</li></ol></details></div>`);
  m.el.classList.add('dc-modal');
  draw();
  $('#dc-go', m.el).onclick = async () => {
    const url = $('#dc-url', m.el).value.trim(), b = $('#dc-go', m.el); if (!url) return;
    b.disabled = true;
    try {
      const info = await call('share:hookInfo', url);
      const l = dcList().filter((x) => x.url !== url);
      l.push({ id: 'c' + Date.now().toString(36), name: info.name, url, server: '' });
      await saveSettings({ discordChannels: l, discordWebhook: l[0].url }, true);
      $('#dc-url', m.el).value = ''; draw(); flash(X('dc_added').replace('{n}', info.name));
      if (after) { m.close(); after(); }
    } catch { flash(X('dc_bad'), 4000); }
    b.disabled = false;
  };
}
async function dcSend(c, chosen) {
  const l = dcList();
  if (!l.length) return dcManage(() => dcSend(c));
  if (!chosen && l.length > 1) {
    const m = modal(`<h3>${X('dc_pick')}</h3><div class="dc-l">${l.map((x) => `<button class="dc-row pick" data-dc="${x.id}"><span class="dc-ic">${icon('i-discord')}</span><div><b>#${esc(x.name)}</b></div></button>`).join('')}</div>
      <label class="cm-fl"><span>${X('dc_msg')}</span><input id="dc-msg" dir="auto" maxlength="300"></label>`, { small: true });
    $$('[data-dc]', m.el).forEach((b) => (b.onclick = () => { const ch = l.find((x) => x.id === b.dataset.dc); const msg = $('#dc-msg', m.el).value; m.close(); dcSend(c, { ...ch, msg }); }));
    return;
  }
  const ch = chosen || l[0];
  const msg = (ch.msg && ch.msg.trim()) || `🎮 ${c.game || ''} · ${c.name.replace(/\.(mp4|png)$/i, '').replace(/ \d{4}-\d\d-\d\d.*$/, '')}`.trim();
  flash(X('dc_sending').replace('{n}', ch.name), 60000);
  try { const r = await call('share:discord', c.file, msg, ch.url); flash(X(r && r.mode === 'link' ? 'dc_sent_link' : 'dc_sent').replace('{n}', ch.name), 3500); }
  catch (e) { flash(/NO_WEBHOOK|40[14]/.test(e.message) ? X('dc_bad') : /CANCELLED/.test(e.message) ? t('upload_cancelled') : t('error') + ': ' + e.message, 4500); }
}

// ================= vertical for TikTok / Reels / Shorts =================
async function vertExport(c) {
  if (!c || c.type !== 'video') return;
  const wh = await call('lib:whisper').catch(() => ({ cli: false }));
  const dur = c.duration || 0, cam = !!(c.facecam && c.facecam.corner);
  const st = { layout: cam ? 'cam' : 'blur', caps: !!wh.cli, lang: S.settings.language === 'en' ? 'en' : 'ar', len: dur > 60 ? 60 : 0, from: 0 };
  const LAY = [['cam', X('v_cam'), X('v_cam_d')], ['blur', X('v_blur'), X('v_blur_d')], ['center', X('v_center'), X('v_center_d')]];
  const m = modal(`<div class="vx">
    <div class="vx-prev"><div class="vx-phone" id="vx-ph"><div class="vx-bg" style="background-image:url('${esc(c.thumbUrl || '')}')"></div><div class="vx-cam"></div><div class="vx-game" style="background-image:url('${esc(c.thumbUrl || '')}')"></div><div class="vx-cap">${X('v_cap_sample')}</div></div></div>
    <div class="vx-side">
      <h3>${X('v_h')}</h3><p class="hint">${X('v_d')}</p>
      <div class="vx-sec"><span>${X('v_layout')}</span><div class="vx-lay">${LAY.map(([k, n, d]) => `<button class="vx-o ${st.layout === k ? 'on' : ''}" data-lay="${k}" ${k === 'cam' && !cam ? 'disabled title="' + esc(X('v_cam_none')) + '"' : ''}><i class="vx-ic l-${k}"><b></b><u></u></i><span><b>${n}</b><em>${d}</em></span></button>`).join('')}</div></div>
      <div class="vx-sec"><label class="vx-sw"><input type="checkbox" id="vx-caps" ${st.caps ? 'checked' : ''} ${wh.cli ? '' : 'disabled'}><span><b>${X('v_caps')}</b><em>${wh.cli ? (wh.model ? X('v_caps_d') : X('v_caps_dl')) : X('v_caps_none')}</em></span></label>
        <div class="seg vx-lang" ${st.caps ? '' : 'hidden'}>${[['ar', 'عربي'], ['en', 'English'], ['auto', X('v_auto')]].map(([k, n]) => `<button class="${st.lang === k ? 'on' : ''}" data-lang="${k}">${n}</button>`).join('')}</div></div>
      ${dur > 15 ? `<div class="vx-sec"><span>${X('v_len')}</span><div class="seg">${[15, 30, 60, 0].filter((x) => !x || x < dur).map((x) => `<button class="${st.len === x ? 'on' : ''}" data-len="${x}">${x ? x + 's' : X('v_full')}</button>`).join('')}</div>
        <div class="vx-range" ${st.len ? '' : 'hidden'}><input type="range" id="vx-from" min="0" max="${Math.max(0, Math.floor(dur - (st.len || dur)))}" value="0"><span class="num" id="vx-t"></span></div></div>` : ''}
      <div class="vx-prog hidden" id="vx-pr"><div class="bar"><div></div></div><span id="vx-st"></span></div>
      <div class="row" style="margin-top:auto;padding-top:16px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="vx-go">${icon('i-vert')} ${X('v_make')}</button></div>
    </div></div>`, { paper: false });
  m.el.classList.add('vx-modal');
  const ph = $('#vx-ph', m.el);
  const paint = () => {
    ph.className = 'vx-phone l-' + st.layout + (st.caps ? ' caps' : '');
    $$('[data-lay]', m.el).forEach((b) => b.classList.toggle('on', b.dataset.lay === st.layout));
    const r = $('.vx-range', m.el); if (r) { r.hidden = !st.len; const inp = $('#vx-from', m.el); inp.max = Math.max(0, Math.floor(dur - (st.len || dur))); st.from = Math.min(st.from, +inp.max); inp.value = st.from; $('#vx-t', m.el).textContent = fmtTime(st.from) + ' – ' + fmtTime(st.from + (st.len || dur)); }
  };
  paint();
  $$('[data-lay]', m.el).forEach((b) => (b.onclick = () => { st.layout = b.dataset.lay; paint(); }));
  $('#vx-caps', m.el).onchange = (e) => { st.caps = e.target.checked; $('.vx-lang', m.el).hidden = !st.caps; paint(); };
  $$('[data-lang]', m.el).forEach((b) => (b.onclick = () => { st.lang = b.dataset.lang; $$('[data-lang]', m.el).forEach((x) => x.classList.toggle('on', x === b)); }));
  $$('[data-len]', m.el).forEach((b) => (b.onclick = () => { st.len = +b.dataset.len; $$('[data-len]', m.el).forEach((x) => x.classList.toggle('on', x === b)); paint(); }));
  if ($('#vx-from', m.el)) $('#vx-from', m.el).oninput = (e) => { st.from = +e.target.value; paint(); };
  $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
  const pr = $('#vx-pr', m.el), bar = () => pr.firstElementChild.firstElementChild, say = (x) => ($('#vx-st', m.el).textContent = x);
  $('#vx-go', m.el).onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true; pr.classList.remove('hidden');
    const start = st.len ? st.from : 0, end = st.len ? Math.min(dur, st.from + st.len) : dur;
    let phase = 'cap';
    const off = window.smrh.on('progress', ({ kind, p }) => { if (kind === 'captions' && phase === 'cap') bar().style.width = (p * 40).toFixed(1) + '%'; if (kind === 'export' && phase === 'exp') bar().style.width = (40 + p * 60).toFixed(1) + '%'; });
    try {
      let captions = [];
      if (st.caps) { say(X('v_st_caps')); captions = await call('lib:captions', c.file, { start, end, lang: st.lang }); }
      phase = 'exp'; say(X('v_st_make'));
      const out = await call('lib:export', c.file, { start, end, volumes: null, vertical: { mode: st.layout, facecam: c.facecam }, captions, out: c.file.replace(/\.mp4$/i, ' (vertical).mp4') });
      off(); m.close(); await refreshClips(true); vertDone(out);
    } catch (er) { off(); b.disabled = false; say(t('error') + ': ' + friendly(er.message)); }
  };
}
function vertDone(file) {
  const url = 'file:///' + file.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/').replace(/^file:\/\/\/([A-Za-z])%3A/, 'file:///$1:') + '?v=' + Date.now();
  const m = modal(`<div class="vx-done"><div class="vx-dv"><video src="${url}" controls autoplay muted loop playsinline></video></div>
    <div class="vx-dside"><span class="dn-ok">${icon('i-check')}</span><h3>${X('v_done')}</h3><p class="hint">${X('v_done_d')}</p>
      <div class="vx-nets">${[['tiktok', 'i-tt', 'TikTok'], ['instagram', 'i-ig', 'Reels'], ['youtube', 'i-yt', 'Shorts']].map(([k, i, n]) => `<button class="btn" data-vnet="${k}">${icon(i)}${n}</button>`).join('')}</div>
      <div class="row wrap" style="margin-top:10px"><button class="btn" id="vd-copy">${icon('i-copy')} ${t('copy_file')}</button><button class="btn" id="vd-dc">${icon('i-discord')} ${X('dc_send')}</button><button class="btn" id="vd-rev">${icon('i-folder')} ${t('reveal')}</button></div></div></div>`, { paper: false });
  m.el.classList.add('vx-modal', 'done');
  const clip = () => S.clips.find((x) => x.file === file) || { file, name: file.split(/[\\/]/).pop(), type: 'video', game: '' };
  $$('[data-vnet]', m.el).forEach((b) => (b.onclick = async () => { await call('share:copyFile', file); flash(X('v_paste'), 5000); call('share:social', b.dataset.vnet, '', ''); }));
  $('#vd-copy', m.el).onclick = async () => { await call('share:copyFile', file); flash(t('file_copied')); };
  $('#vd-dc', m.el).onclick = () => dcSend(clip());
  $('#vd-rev', m.el).onclick = () => call('lib:reveal', file);
}

// ================= bring in clips from other apps =================
async function importFlow(auto, pre) {
  let r = pre;
  if (!r) { flash(X('im_scanning'), 2500); try { r = await call('lib:importScan'); } catch { r = { total: 0, groups: [] }; } }
  if (auto && !r.total) return;
  const m = modal(`<div class="im"><div class="im-hero"><span>${icon('i-dl')}</span><div><h3>${r.total ? X('im_found').replace('{n}', r.total) : X('im_none')}</h3><p class="hint">${r.total ? X('im_d').replace('{s}', fmtSize(r.size)) : X('im_none_d')}</p></div></div>
    ${r.total ? `<div class="im-tools"><label class="ad-opt"><input type="checkbox" id="im-all" checked><span>${X('im_all')}</span></label><span class="grow"></span><span class="hint" id="im-sum"></span></div>
    <div class="im-l">${r.groups.map((g, i) => `<label class="im-g"><input type="checkbox" data-gi="${i}" checked><span class="im-gi">${icon('i-pad')}</span><div><b dir="auto">${esc(g.game === 'Imported' ? X('im_other') : g.game)}</b><span class="num">${g.files.length} ${X('im_clips')} · ${fmtSize(g.size)}</span></div></label>`).join('')}</div>
    <p class="hint" style="margin:10px 0 0">${X('im_copy_d')}</p>` : ''}
    <div class="vx-prog hidden" id="im-pr"><div class="bar"><div></div></div><span id="im-st"></span></div>
    <div class="row" style="margin-top:16px"><button class="btn ghost" id="im-pick">${icon('i-folder')} ${X('im_pick')}</button><span class="grow"></span><button class="btn ghost" data-close>${auto ? X('im_later') : t('cancel')}</button>${r.total ? `<button class="btn brass" id="im-go">${X('im_go')}</button>` : ''}</div></div>`);
  m.el.classList.add('im-modal');
  $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
  $('#im-pick', m.el).onclick = async () => { const r2 = await call('lib:importPick').catch(() => null); if (!r2) return; m.close(); importFlow(false, r2); };
  if (!r.total) return;
  const sel = () => $$('[data-gi]', m.el).filter((x) => x.checked).map((x) => r.groups[+x.dataset.gi]);
  const sum = () => { const g = sel(); const n = g.reduce((a, x) => a + x.files.length, 0); $('#im-sum', m.el).textContent = `${n} ${X('im_clips')} · ${fmtSize(g.reduce((a, x) => a + x.size, 0))}`; $('#im-go', m.el).disabled = !n; $('#im-all', m.el).checked = g.length === r.groups.length; };
  $$('[data-gi]', m.el).forEach((x) => (x.onchange = sum));
  $('#im-all', m.el).onchange = (e) => { $$('[data-gi]', m.el).forEach((x) => (x.checked = e.target.checked)); sum(); };
  sum();
  $('#im-go', m.el).onclick = async (e) => {
    e.currentTarget.disabled = true; const pr = $('#im-pr', m.el); pr.classList.remove('hidden');
    const items = sel().flatMap((g) => g.files.map((f) => ({ file: f, game: g.game })));
    $('#im-st', m.el).textContent = X('im_working');
    const off = window.smrh.on('progress', ({ kind, p }) => { if (kind === 'import') { pr.firstElementChild.firstElementChild.style.width = (p * 100).toFixed(1) + '%'; $('#im-st', m.el).textContent = `${Math.round(p * items.length)} / ${items.length}`; } });
    try { const n = await call('lib:import', items); off(); m.close(); await refreshClips(true); flash(X('im_done').replace('{n}', n), 4500); if (S.view !== 'library') go('library'); }
    catch (er) { off(); flash(t('error') + ': ' + friendly(er.message), 4000); }
  };
}
// first start: offer once to bring in old clips
setTimeout(async () => {
  try {
    if (!S.settings || S.settings.importAsked || S.settings.firstRun) return;
    await saveSettings({ importAsked: true }, true);
    const r = await call('lib:importScan'); if (r && r.total) importFlow(true, r);
  } catch {}
}, 6000);

// ---------- a clip opens in our own player, with its details and everything you can do with it on the side ----------
function viewClip(c) {
  const vids = S.clips.filter((x) => x.type === 'video'); let i = Math.max(0, vids.findIndex((x) => x.file === c.file));
  const old = $('.cv'); if (old) old.remove();
  const v = document.createElement('div'); v.className = 'cv';
  const SV = { play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>', pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg>',
    vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>', mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="m17 9 5 6M22 9l-5 6"/></svg>',
    full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>', back5: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 4 12l7 7M20 5l-7 7 7 7"/></svg>', fwd5: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m13 5 7 7-7 7M4 5l7 7-7 7"/></svg>' };
  const row = (a, ic, label, cls = '') => `<button class="cv-act ${cls}" data-cv="${a}">${icon(ic)}<span>${label}</span></button>`;
  const big = (a, ic, label) => `<button class="cv-big" data-cv="${a}"><i>${icon(ic)}</i><span>${label}</span></button>`;
  const when = (ms) => new Date(ms).toLocaleString(S.settings.language === 'en' ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  let hideT = 0, vol = Number(S.settings.playerVol ?? 1), muted = false;
  const draw = () => {
    const x = vids[i]; if (!x) return close();
    v.innerHTML = `<div class="cv-stage">
        <div class="cv-frame" id="cv-frame">
          <video class="cv-v" id="cv-v" src="${esc(x.url)}" poster="${esc(x.thumbUrl || '')}" autoplay playsinline></video>
          <div class="cv-big-play" id="cv-bp">${SV.play}</div>
          <div class="cv-ctl" id="cv-ctl">
            <div class="cv-bar" id="cv-bar"><div class="cv-buf" id="cv-buf"></div><div class="cv-fill" id="cv-fill"></div><div class="cv-knob" id="cv-knob"></div><div class="cv-tip num" id="cv-tip"></div></div>
            <div class="cv-row" dir="ltr">
              <button class="cv-b" data-cv="pp" id="cv-pp">${SV.pause}</button>
              <button class="cv-b sm" data-cv="b5" title="-5s">${SV.back5}</button><button class="cv-b sm" data-cv="f5" title="+5s">${SV.fwd5}</button>
              <span class="cv-time num" id="cv-time">0:00 / 0:00</span>
              <span class="grow"></span>
              <button class="cv-b sm" data-cv="mute" id="cv-mute">${SV.vol}</button><input type="range" class="cv-vol" id="cv-vol" min="0" max="1" step="0.02" value="${vol}">
              <button class="cv-b sm cv-rate" data-cv="rate" id="cv-rate">1×</button>
              <button class="cv-b sm" data-cv="fs">${SV.full}</button>
            </div>
          </div>
        </div>
        ${vids.length > 1 ? '<button class="cv-nav prev" data-cv="prev">‹</button><button class="cv-nav next" data-cv="next">›</button>' : ''}
      </div>
      <aside class="cv-side">
        <div class="cv-head"><span class="cv-count num">${i + 1} / ${vids.length}</span><span class="grow"></span><button class="cv-x" data-cv="x" title="${t('cancel')}">✕</button></div>
        <h3 class="cv-title" dir="auto" title="${esc(x.name)}">${esc(x.name.replace(/\.mp4$/i, ''))}</h3>
        <dl class="cv-info">
          <div><dt>${t('cv_game')}</dt><dd dir="auto">${esc(x.game || '—')}</dd></div>
          <div><dt>${t('cv_len')}</dt><dd class="num">${x.duration ? fmtTime(x.duration) : '—'}</dd></div>
          <div><dt>${t('cv_size')}</dt><dd class="num">${fmtSize(x.size)}</dd></div>
          <div><dt>${t('cv_date')}</dt><dd>${when(x.created)}</dd></div>
        </dl>
        <button class="btn brass cv-edit" data-cv="edit">${icon('i-edit')} ${t('cv_edit')}</button>
        <div class="cv-grid">${big('share', 'i-share', t('share'))}${big('post', 'i-up', t('cv_post'))}${big('vert', 'i-vert', t('cv_vert'))}${big('dc', 'i-discord', 'Discord')}</div>
        <div class="cv-list">
          ${row('fav', 'i-star', x.favorite ? t('fav_off_btn') : t('fav'), x.favorite ? 'on' : '')}
          ${row('ren', 'i-edit', t('rename'))}
          ${row('reveal', 'i-folder', t('reveal'))}
          ${row('del', 'i-trash', t('del'), 'danger')}
        </div>
        <p class="cv-keys">${t('cv_keys')}</p>
      </aside>`;
    bindPlayer();
  };
  const fmt = (s) => { s = Math.max(0, s || 0); const m = Math.floor(s / 60); return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
  function bindPlayer() {
    const vid = $('#cv-v', v), bar = $('#cv-bar', v), fr = $('#cv-frame', v);
    vid.volume = vol; vid.muted = muted;
    const paint = () => {
      const d = vid.duration || 0, p = d ? vid.currentTime / d : 0;
      $('#cv-fill', v).style.width = (p * 100) + '%'; $('#cv-knob', v).style.left = (p * 100) + '%';
      $('#cv-time', v).textContent = `${fmt(vid.currentTime)} / ${fmt(d)}`;
      try { const b = vid.buffered; $('#cv-buf', v).style.width = b.length && d ? (b.end(b.length - 1) / d * 100) + '%' : '0'; } catch {}
    };
    const setPP = () => { $('#cv-pp', v).innerHTML = vid.paused ? SV.play : SV.pause; fr.classList.toggle('paused', vid.paused); };
    vid.ontimeupdate = paint; vid.onloadedmetadata = paint; vid.onprogress = paint; vid.onplay = setPP; vid.onpause = setPP; vid.onended = setPP;
    vid.onclick = () => (vid.paused ? vid.play() : vid.pause());
    vid.ondblclick = () => toggleFs();
    $('#cv-bp', v).onclick = () => vid.play();
    const at = (e) => { const r = bar.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
    bar.onmousemove = (e) => { const p = at(e), tip = $('#cv-tip', v); tip.textContent = fmt(p * (vid.duration || 0)); tip.style.left = (p * 100) + '%'; };
    bar.onmousedown = (e) => {
      e.preventDefault(); const was = !vid.paused; vid.pause(); bar.classList.add('drag');
      const mv = (ev) => { vid.currentTime = at(ev) * (vid.duration || 0); paint(); };
      const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); bar.classList.remove('drag'); if (was) vid.play(); };
      mv(e); window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
    };
    $('#cv-vol', v).oninput = (e) => { vol = Number(e.target.value); vid.volume = vol; vid.muted = muted = vol === 0; $('#cv-mute', v).innerHTML = muted ? SV.mute : SV.vol; S.settings.playerVol = vol; };
    $('#cv-mute', v).innerHTML = muted ? SV.mute : SV.vol;
    // the controls hide while it plays and the mouse is still
    const wake = () => { fr.classList.remove('idle'); clearTimeout(hideT); hideT = setTimeout(() => { if (!vid.paused) fr.classList.add('idle'); }, 2200); };
    fr.onmousemove = wake; wake(); setPP();
    // a clip this PC can't show directly is played from a browser-friendly copy (made once)
    const file = vids[i].file;
    const proxy = async () => { if (vid._px) return; vid._px = true; const u = await call('lib:proxy', file).catch(() => ''); if (u && vid.isConnected) { const ct = vid.currentTime; vid.src = u; vid.currentTime = ct; vid.play().catch(() => {}); } };
    vid.onerror = proxy;
    setTimeout(() => { if (vid.isConnected && vid.readyState >= 1 && !vid.videoWidth) proxy(); }, 2500);
  }
  const toggleFs = () => { const fr = $('#cv-frame', v); if (document.fullscreenElement) document.exitFullscreen(); else fr.requestFullscreen().catch(() => {}); };
  const stop = () => { const vv = $('#cv-v', v); if (vv) { vv.pause(); vv.removeAttribute('src'); vv.load(); } };
  function close() { stop(); clearTimeout(hideT); v.classList.add('out'); setTimeout(() => v.remove(), 180); removeEventListener('keydown', key); }
  const step = (k) => { stop(); i = (i + k + vids.length) % vids.length; draw(); };
  const key = (e) => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return;
    const vid = $('#cv-v', v); if (!vid) return;
    if (e.key === 'Escape' && !$('.modal-bg') && !document.fullscreenElement) close();
    else if (e.key === ' ' || e.key === 'k' || e.key === 'K') { e.preventDefault(); vid.paused ? vid.play() : vid.pause(); }
    else if (e.key === 'ArrowRight' && !e.altKey) vid.currentTime = Math.min(vid.duration || 0, vid.currentTime + 5);
    else if (e.key === 'ArrowLeft' && !e.altKey) vid.currentTime = Math.max(0, vid.currentTime - 5);
    else if (e.key === 'ArrowRight' && e.altKey) step(document.dir === 'rtl' ? -1 : 1);
    else if (e.key === 'ArrowLeft' && e.altKey) step(document.dir === 'rtl' ? 1 : -1);
    else if (e.key === 'f' || e.key === 'F') toggleFs();
    else if (e.key === 'm' || e.key === 'M') { muted = !muted; vid.muted = muted; $('#cv-mute', v).innerHTML = muted ? SV.mute : SV.vol; }
  };
  const RATES = [1, 1.5, 2, 0.5, 0.25];
  v.onclick = (e) => {
    const a = e.target.closest('[data-cv]')?.dataset.cv, x = vids[i], vid = $('#cv-v', v);
    if (!a) { if (e.target === v) close(); return; }
    if (a === 'x') return close();
    if (a === 'prev') return step(-1); if (a === 'next') return step(1);
    if (a === 'pp') return vid.paused ? vid.play() : vid.pause();
    if (a === 'b5') { vid.currentTime = Math.max(0, vid.currentTime - 5); return; }
    if (a === 'f5') { vid.currentTime = Math.min(vid.duration || 0, vid.currentTime + 5); return; }
    if (a === 'mute') { muted = !muted; vid.muted = muted; $('#cv-mute', v).innerHTML = muted ? SV.mute : SV.vol; return; }
    if (a === 'rate') { const r = RATES[(RATES.indexOf(vid.playbackRate) + 1) % RATES.length]; vid.playbackRate = r; $('#cv-rate', v).textContent = r + '×'; return; }
    if (a === 'fs') return toggleFs();
    if (a === 'edit') { close(); return Editor.open(x); }
    if (a === 'share') return openShare(x);
    if (a === 'post') return cmPublish(x);
    if (a === 'vert') return vertExport(x);
    if (a === 'dc') return dcSend(x);
    if (a === 'reveal') return call('lib:reveal', x.file);
    if (a === 'ren') { close(); return renameClip(x); }
    if (a === 'fav') { return call('lib:favorite', x.name, !x.favorite).then(refreshClips).then(() => { const y = S.clips.find((z) => z.file === x.file); if (y) vids[i] = y; draw(); flash(y && y.favorite ? t('fav_on') : t('fav_off')); }); }
    if (a === 'del') { close(); const el = $(`.clip[data-file="${CSS.escape(x.file)}"]`); return askDelete(x, el || document.createElement('div')); }
  };
  addEventListener('keydown', key); draw(); document.body.appendChild(v);
}

// ---------- live preview: the screen or window being recorded, big and sharp; right-click (or Esc) closes it ----------
async function livePreview(kind, key, label) {
  const id = await call('sys:sourceId', kind, key).catch(() => '');
  if (!id) { flash(t('lp_none'), 3000, { kind: 'err' }); return; }
  let stream = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: id, maxWidth: Math.round(screen.width * devicePixelRatio), maxHeight: Math.round(screen.height * devicePixelRatio), maxFrameRate: 30 } } });
  } catch { flash(t('lp_none'), 3000, { kind: 'err' }); return; }
  const o = document.createElement('div'); o.className = 'lp';
  o.innerHTML = `<video autoplay muted playsinline></video><div class="lp-bar"><span class="lp-dot"></span><b dir="auto">${esc(label || '')}</b><span class="lp-hint">${t('lp_hint')}</span></div>`;
  const vid = o.querySelector('video'); vid.srcObject = stream;
  const close = () => { stream.getTracks().forEach((x) => x.stop()); o.classList.add('out'); setTimeout(() => o.remove(), 180); removeEventListener('keydown', key2); };
  const key2 = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  o.oncontextmenu = (e) => { e.preventDefault(); close(); };
  o.ondblclick = () => (document.fullscreenElement ? document.exitFullscreen() : o.requestFullscreen().catch(() => {}));
  addEventListener('keydown', key2, true);
  document.body.appendChild(o);
}
