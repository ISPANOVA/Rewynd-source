// Three quick tools: vertical clips for TikTok / Reels / Shorts, "my Discord channels", and bringing in clips from other apps.
const X = (k) => t('x_' + k);

// ================= my Discord channels =================
function dcList() {
  const s = S.settings; let l = Array.isArray(s.discordChannels) ? s.discordChannels : null;
  // only the very old single webhook moves into the list (once); an emptied list stays empty
  if (!l && s.discordWebhook) { l = [{ id: 'c' + Date.now().toString(36), name: 'Discord', url: s.discordWebhook }]; saveSettings({ discordChannels: l }, true); }
  return l || [];
}
// your channels follow your account: added on the PC, they appear on the laptop (and a channel removed on one PC
// is removed everywhere). The server keeps the list; each PC remembers what it saw there last time to tell
// "removed here" from "added elsewhere".
let dcBusy = null;
function dcSync() {
  if (dcBusy) return dcBusy;
  dcBusy = (async () => {
    if (!(await call('cm:signedIn').catch(() => false))) return;
    const r = await call('cm:api', 'GET', '/api/s/me/hooks');
    const loc = dcList(), srv = (r && r.hooks) || [], prev = new Set(S.settings.discordSynced || []);
    const L = new Set(loc.map((x) => x.url));
    const out = srv.filter((h) => !(prev.has(h.url) && !L.has(h.url)));            // removed on this PC: gone from the account
    for (const h of loc) if (!out.some((x) => x.url === h.url) && !(prev.has(h.url) && !srv.some((x) => x.url === h.url))) out.push(h); // added here; not if another PC removed it
    const same = (a, b) => a.length === b.length && a.every((x, i) => x.url === b[i].url && x.name === b[i].name && (x.server || '') === (b[i].server || ''));
    if (!same(out, srv)) await call('cm:api', 'PUT', '/api/s/me/hooks', { hooks: out });
    await saveSettings({ discordChannels: out, discordWebhook: out[0] ? out[0].url : '', discordSynced: out.map((x) => x.url) }, true);
  })().catch(() => {}).finally(() => { dcBusy = null; });
  return dcBusy;
}
setTimeout(() => dcSync(), 9000); // a little after start, once the account is there

function dcManage(after) {
  const save = async (l) => { await saveSettings({ discordChannels: l, discordWebhook: l[0] ? l[0].url : '' }, true); };
  // Discord does not give apps the names of the server and the channel behind a webhook: the person writes them once
  // (the server's name is filled in by itself when its widget is public)
  const nameForm = (c, isNew) => `<div class="dc-nf" data-nf="${c.id}">
      <label><span>${X('dc_srv')}</span><input type="text" data-f="server" dir="auto" maxlength="60" value="${esc(c.server || '')}" placeholder="${X('dc_srv_ph')}"></label>
      <label><span>${X('dc_ch')}</span><div class="dc-hash"><i>#</i><input type="text" data-f="name" dir="auto" maxlength="60" value="${esc(isNew ? '' : (c.name || ''))}" placeholder="general"></div></label>
      <div class="dc-nf-a"><button class="btn sm ghost" data-nfx>${t('cancel')}</button><button class="btn sm brass" data-nfok>${t('save')}</button></div>
      <p class="hint">${X('dc_names_d')}</p></div>`;
  let editing = null, pending = null; // the row being renamed / the webhook just checked and waiting for its names
  const draw = () => {
    const l = dcList();
    const rows = l.map((c) => editing === c.id ? nameForm(c, false) : `<div class="dc-row"><span class="dc-ic">${icon('i-discord')}</span><div><b>#${esc(c.name)}</b><span>${esc(c.server || X('dc_srv_none'))}</span></div>
      <button class="btn sm ghost" data-dtest="${c.id}">${X('dc_test')}</button><button class="btn sm ghost" data-dren="${c.id}" title="${X('dc_rename')}">${icon('i-pen')}</button><button class="btn sm ghost danger-t" data-ddel="${c.id}" title="${t('delete')}">${icon('i-trash')}</button></div>`).join('');
    m.el.querySelector('.dc-l').innerHTML = (pending ? nameForm(pending, true) : '') + (rows || (pending ? '' : `<p class="nt-empty">${X('dc_none')}</p>`));
    $$('[data-ddel]', m.el).forEach((b) => (b.onclick = async () => {
      const c = dcList().find((x) => x.id === b.dataset.ddel); if (!c) return;
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.classList.add('sure'); b.innerHTML = X('dc_sure'); setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.classList.remove('sure'); b.innerHTML = icon('i-trash'); } }, 3000); return; }
      await save(dcList().filter((x) => x.id !== c.id)); draw(); dcSync().then(() => { if (m.el.isConnected) draw(); }); flash(X('dc_removed').replace('{n}', c.name));
    }));
    $$('[data-dren]', m.el).forEach((b) => (b.onclick = () => { editing = b.dataset.dren; draw(); }));
    $$('[data-dtest]', m.el).forEach((b) => (b.onclick = async () => { const c = dcList().find((x) => x.id === b.dataset.dtest); b.disabled = true; try { await call('share:hookInfo', c.url); flash(X('dc_ok')); } catch { flash(X('dc_bad'), 3500); } b.disabled = false; }));
    $$('[data-nf]', m.el).forEach((f) => {
      const id = f.dataset.nf, val = (k) => $(`[data-f="${k}"]`, f).value.trim();
      $('[data-nfx]', f).onclick = () => { editing = null; pending = null; draw(); };
      $('[data-nfok]', f).onclick = async () => {
        if (pending && pending.id === id) {
          const c = { id, url: pending.url, name: val('name') || pending.name, server: val('server') };
          await save([...dcList().filter((x) => x.url !== c.url), c]); pending = null; draw(); dcSync(); flash(X('dc_added').replace('{n}', c.name));
          if (after) { m.close(); after(); }
        } else { await save(dcList().map((x) => (x.id === id ? { ...x, name: val('name') || x.name, server: val('server') } : x))); editing = null; draw(); dcSync(); }
      };
      $('[data-f="name"]', f).focus();
    });
  };
  const m = modal(`<div class="dc-m"><div class="dc-hero">${icon('i-discord')}<div><h3>${X('dc_h')}</h3><p class="hint">${X('dc_d')}</p></div></div>
    <div class="dc-l"></div>
    <div class="dc-add"><input type="url" id="dc-url" dir="ltr" placeholder="https://discord.com/api/webhooks/..."><button class="btn brass" id="dc-go">${X('dc_add')}</button></div>
    <details class="dc-how"><summary>${X('dc_how_t')}</summary><ol><li>${X('dc_how1')}</li><li>${X('dc_how2')}</li><li>${X('dc_how3')}</li></ol></details></div>`);
  m.el.classList.add('dc-modal');
  draw(); dcSync().then(() => { if (m.el.isConnected && !editing && !pending) draw(); });
  $('#dc-go', m.el).onclick = async () => {
    const url = $('#dc-url', m.el).value.trim(), b = $('#dc-go', m.el); if (!url) return;
    b.disabled = true;
    try {
      const info = await call('share:hookInfo', url);
      pending = { id: 'c' + Date.now().toString(36), url, name: info.name, server: info.server || '' };
      $('#dc-url', m.el).value = ''; editing = null; draw();
    } catch { flash(X('dc_bad'), 4000); }
    b.disabled = false;
  };
}
async function dcSend(c, chosen) {
  if (!dcList().length) await dcSync(); // a new PC: the channels from your account first
  const l = dcList();
  if (!l.length) return dcManage(() => dcSend(c));
  if (!chosen && l.length > 1) {
    const m = modal(`<h3>${X('dc_pick')}</h3><div class="dc-l">${l.map((x) => `<button class="dc-row pick" data-dc="${x.id}"><span class="dc-ic">${icon('i-discord')}</span><div><b>#${esc(x.name)}</b><span>${esc(x.server || '')}</span></div></button>`).join('')}</div>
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
  const st = { px: 0.5, layout: cam ? 'cam' : 'blur', caps: !!wh.cli, lang: S.settings.language === 'en' ? 'en' : 'ar', len: dur > 60 ? 60 : 0, from: 0 };
  const LAY = [['cam', X('v_cam'), X('v_cam_d')], ['blur', X('v_blur'), X('v_blur_d')], ['center', X('v_center'), X('v_center_d')]];
  const m = modal(`<div class="vx">
    <div class="vx-prev"><div class="vx-phone" id="vx-ph"><div class="vx-bg" style="background-image:url('${esc(c.thumbUrl || '')}')"></div><div class="vx-cam"></div><div class="vx-game" style="background-image:url('${esc(c.thumbUrl || '')}')"></div><div class="vx-cap">${X('v_cap_sample')}</div><div class="vx-drag" id="vx-drag">⇆ ${X('v_drag')}</div></div></div>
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
    ph.className = 'vx-phone l-' + st.layout + (st.caps ? ' caps' : '') + (st.layout !== 'blur' ? ' movable' : '');
    $('.vx-game', m.el).style.backgroundPosition = st.layout === 'blur' ? '' : `${(st.px * 100).toFixed(2)}% center`;
    $$('[data-lay]', m.el).forEach((b) => b.classList.toggle('on', b.dataset.lay === st.layout));
    const r = $('.vx-range', m.el); if (r) { r.hidden = !st.len; const inp = $('#vx-from', m.el); inp.max = Math.max(0, Math.floor(dur - (st.len || dur))); st.from = Math.min(st.from, +inp.max); inp.value = st.from; $('#vx-t', m.el).textContent = fmtTime(st.from) + ' – ' + fmtTime(st.from + (st.len || dur)); }
  };
  paint();
  $$('[data-lay]', m.el).forEach((b) => (b.onclick = () => { st.layout = b.dataset.lay; paint(); }));
  // 1.3.8: the part of the picture that shows is not stuck in the middle: drag it right / left in the phone
  let thumbAR = 16 / 9; if (c.thumbUrl) { const im = new Image(); im.onload = () => { if (im.naturalWidth) thumbAR = im.naturalWidth / im.naturalHeight; }; im.src = c.thumbUrl; }
  const game = $('.vx-game', m.el);
  game.onpointerdown = (e) => {
    if (st.layout === 'blur') return; e.preventDefault(); game.setPointerCapture(e.pointerId); ph.classList.add('dragging');
    const r = game.getBoundingClientRect(), free = Math.max(1, r.height * thumbAR - r.width), x0 = e.clientX, p0 = st.px;
    game.onpointermove = (ev) => { st.px = Math.min(1, Math.max(0, p0 - (ev.clientX - x0) / free)); game.style.backgroundPosition = `${(st.px * 100).toFixed(2)}% center`; };
    game.onpointerup = () => { game.onpointermove = null; ph.classList.remove('dragging'); };
  };
  game.ondblclick = () => { st.px = 0.5; paint(); };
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
      const out = await call('lib:export', c.file, { start, end, volumes: null, vertical: { mode: st.layout, facecam: c.facecam, px: st.layout === 'blur' ? undefined : st.px }, game: c.game, captions, out: c.file.replace(/\.mp4$/i, ' (vertical).mp4') });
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
  const row = (a, ic, label, cls = '') => `<button class="cv-act ${cls}" data-cv="${a}">${icon(ic)}<span>${label}</span></button>`;
  const big = (a, ic, label) => `<button class="cv-big" data-cv="${a}"><i>${icon(ic)}</i><span>${label}</span></button>`;
  const when = (ms) => new Date(ms).toLocaleString(S.settings.language === 'en' ? 'en-GB' : 'ar-EG-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const draw = () => {
    const x = vids[i]; if (!x) return close();
    v.innerHTML = `<div class="cv-stage">
        <div class="cv-frame" id="cv-frame">
          <video id="cv-v" src="${esc(x.url)}" poster="${esc(x.thumbUrl || '')}" autoplay playsinline></video>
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
  let player = null;
  function bindPlayer() {
    if (player) player.destroy();
    player = qPlayer($('#cv-v', v), { frame: $('#cv-frame', v), keys: true, file: vids[i].file });
  }
  const stop = () => { if (player) { player.destroy(); player = null; } const vv = $('#cv-v', v); if (vv) { vv.pause(); vv.removeAttribute('src'); vv.load(); } };
  function close() { stop(); v.classList.add('out'); setTimeout(() => v.remove(), 180); removeEventListener('keydown', key); }
  const step = (k) => { stop(); i = (i + k + vids.length) % vids.length; draw(); };
  const key = (e) => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return;
    if (e.key === 'Escape' && !$('.modal-bg') && !document.fullscreenElement) close();
    else if (e.key === 'ArrowRight' && e.altKey) step(document.dir === 'rtl' ? -1 : 1);
    else if (e.key === 'ArrowLeft' && e.altKey) step(document.dir === 'rtl' ? 1 : -1);
  };
  v.onclick = (e) => {
    const a = e.target.closest('[data-cv]')?.dataset.cv, x = vids[i], vid = $('#cv-v', v);
    if (!a) { if (e.target === v) close(); return; }
    if (a === 'x') return close();
    if (a === 'prev') return step(-1); if (a === 'next') return step(1);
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
async function livePreview(kind, key, label, given) {
  let stream = given || null, small = [];
  if (!stream) {
    // Windows gives one picture of a screen or window at a time: while a smaller one was open, this one came out just as small
    // (480×270 on the whole screen). The small ones close first and come back afterwards.
    small = [...document.querySelectorAll('video')].filter((v) => v.srcObject).map((v) => ({ el: v.parentElement, k: [...LIVE].find(([, x]) => x.stream === v.srcObject)?.[0] })).filter((x) => x.k);
    if (small.length) { liveStop(); await new Promise((r) => setTimeout(r, 160)); }
    const id = await call('sys:sourceId', kind, key).catch(() => '');
    if (!id) { flash(t('lp_none'), 3000, { kind: 'err' }); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: id, maxWidth: Math.max(1920, liveMax(kind).w), maxHeight: Math.max(1080, liveMax(kind).h), maxFrameRate: Math.max(30, Math.min(60, Number(S.settings.fps) || 60)) } } });
    } catch { flash(t('lp_none'), 3000, { kind: 'err' }); return; }
  }
  // a capture card's stream is shared with the small preview: raise it to 1080p at 60 while full screen, then back to 720p at 30
  const track = given && given.getVideoTracks()[0];
  if (track) await track.applyConstraints({ width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 60 } }).catch(() => {});
  const o = document.createElement('div'); o.className = 'lp';
  o.innerHTML = `<video autoplay muted playsinline></video><div class="lp-bar"><span class="lp-dot"></span><b dir="auto">${esc(label || '')}</b><span class="lp-q num"></span><span class="lp-hint">${t('lp_hint')}</span></div>`;
  const vid = o.querySelector('video'); vid.srcObject = stream;
  // what you see, honestly: the real size and frame rate of the picture
  const qs = () => { const q = stream.getVideoTracks()[0]?.getSettings() || {}; const el = o.querySelector('.lp-q'); if (el) el.textContent = `${q.width || vid.videoWidth || '?'}×${q.height || vid.videoHeight || '?'} · ${Math.round(q.frameRate || 0)} fps`; };
  vid.onloadedmetadata = qs; setTimeout(qs, 800);
  const close = () => { if (!given) { stream.getTracks().forEach((x) => x.stop()); setTimeout(() => small.forEach((x) => { const i = x.k.indexOf('|'); if (x.el && x.el.isConnected) { x.el.innerHTML = ''; liveInto(x.el, x.k.slice(0, i), x.k.slice(i + 1)); } }), 160); } else if (track && track.readyState === 'live') track.applyConstraints({ width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }).catch(() => {}); o.classList.add('out'); setTimeout(() => o.remove(), 180); removeEventListener('keydown', key2, true); };
  const key2 = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  o.oncontextmenu = (e) => { e.preventDefault(); close(); };
  o.ondblclick = () => (document.fullscreenElement ? document.exitFullscreen() : o.requestFullscreen().catch(() => {}));
  // the notice on top shows for a moment, then gets out of the way (it comes back for a moment when the mouse moves)
  let qt = 0; const quiet = () => { o.classList.remove('quiet'); clearTimeout(qt); qt = setTimeout(() => o.classList.add('quiet'), 2600); };
  o.onmousemove = quiet; quiet();
  addEventListener('keydown', key2, true);
  document.body.appendChild(o);
}
