/* global S, call, modal, flash, esc, $, $$, t, renderLibrary, refreshClips */
// Qumrh 1.3.7 — collections ("Best of FC", "Funny") and tags (#clutch) to sort clips without moving any file
const COL_COLORS = ['#ffc93c', '#ff5b3a', '#3fd18b', '#38bdf8', '#b98aff', '#ff4d8d', '#f97316', '#a3e635'];
function orgTags() { // every tag used, most used first
  const m = new Map();
  for (const c of S.clips || []) for (const x of c.tags || []) { const k = x.toLowerCase(); const e = m.get(k) || { tag: x, n: 0 }; e.n++; m.set(k, e); }
  return [...m.values()].sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag));
}
function orgChipsHtml() {
  const cols = S.cols || [], tags = orgTags();
  const n = (id) => S.clips.filter((c) => (c.cols || []).includes(id)).length;
  const act = S.filter.startsWith('col:') && cols.find((c) => 'col:' + c.id === S.filter);
  return `<div class="chips org-chips">
      <span class="org-lbl">${t('org_cols')}</span>
      ${cols.map((c) => `<span class="chip col-chip ${S.filter === 'col:' + c.id ? 'active' : ''}" data-f="col:${esc(c.id)}" style="--cc:${c.color}"><i class="col-dot"></i>${esc(c.name)}<em class="num">${n(c.id)}</em></span>`).join('')}
      <button class="chip org-new" id="org-new" type="button">+ ${t('org_new')}</button>
      ${tags.length ? `<i class="chip-sep"></i><span class="org-lbl">${t('org_tags')}</span>${tags.slice(0, 16).map((x) => `<span class="chip tag-chip ${S.filter.toLowerCase() === 'tag:' + x.tag.toLowerCase() ? 'active' : ''}" data-f="tag:${esc(x.tag)}">#${esc(x.tag)}<em class="num">${x.n}</em></span>`).join('')}` : ''}
    </div>
    ${act ? `<div class="org-colbar" style="--cc:${act.color}"><i class="col-dot"></i><b>${esc(act.name)}</b><span class="grow"></span><button class="btn sm ghost" id="org-ren">${t('rename')}</button><button class="btn sm ghost danger" id="org-del">${t('org_del')}</button></div>` : ''}`;
}
function orgCardHtml(c) {
  const cols = (c.cols || []).map((id) => (S.cols || []).find((x) => x.id === id)).filter(Boolean);
  return (cols.length ? `<span class="col-dots" title="${esc(cols.map((x) => x.name).join(' · '))}">${cols.slice(0, 4).map((x) => `<i style="background:${x.color}"></i>`).join('')}</span>` : '')
    + ((c.tags || []).length ? `<div class="ctags">${c.tags.slice(0, 4).map((x) => `<span data-tagf="${esc(x)}">#${esc(x)}</span>`).join('')}${c.tags.length > 4 ? `<span class="more">+${c.tags.length - 4}</span>` : ''}</div>` : '');
}
async function orgSaveCols(list) { S.cols = await call('lib:colsSave', list); return S.cols; }
function orgNameDialog(title, value, cb) {
  const m = modal(`<div class="org-nd"><h3>${esc(title)}</h3><input id="org-nm" maxlength="40" value="${esc(value || '')}" placeholder="${t('org_name_ph')}" dir="auto"><div class="row" style="margin-top:14px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="org-ok">${t('org_save')}</button></div></div>`, { small: true });
  const i = $('#org-nm', m.el); setTimeout(() => { i.focus(); i.select(); }, 30);
  const ok = async () => { const v = i.value.trim(); if (!v) return i.focus(); m.close(); await cb(v); };
  $('#org-ok', m.el).onclick = ok; i.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
}
async function orgNew(after) {
  orgNameDialog(t('org_new'), '', async (name) => {
    const id = Math.random().toString(36).slice(2, 10);
    await orgSaveCols([...(S.cols || []), { id, name, color: COL_COLORS[(S.cols || []).length % COL_COLORS.length] }]);
    if (after) after(id); else renderLibrary();
  });
}
function orgBind(root) {
  if ($('#org-new', root)) $('#org-new', root).onclick = () => orgNew();
  if ($('#org-ren', root)) $('#org-ren', root).onclick = () => { const c = S.cols.find((x) => 'col:' + x.id === S.filter); if (c) orgNameDialog(t('rename'), c.name, async (name) => { await orgSaveCols(S.cols.map((x) => (x.id === c.id ? { ...x, name } : x))); renderLibrary(); }); };
  if ($('#org-del', root)) $('#org-del', root).onclick = async () => {
    const c = S.cols.find((x) => 'col:' + x.id === S.filter); if (!c) return;
    const m = modal(`<div><h3>${t('org_del_q').replace('{n}', esc(c.name))}</h3><p class="hint">${t('org_del_d')}</p><div class="row" style="margin-top:14px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn danger" id="org-yes">${t('org_del')}</button></div></div>`, { small: true });
    $('#org-yes', m.el).onclick = async () => { m.close(); await orgSaveCols(S.cols.filter((x) => x.id !== c.id)); S.filter = 'all'; await refreshClips(true); renderLibrary(); };
  };
}
/** The organize window for one clip or many: tick collections, add / remove tags. */
function orgOpen(clips) {
  if (!clips.length) return;
  const names = clips.map((c) => c.name), many = clips.length > 1;
  const inAll = (id) => clips.every((c) => (c.cols || []).includes(id)), inSome = (id) => clips.some((c) => (c.cols || []).includes(id));
  let tags = many ? [] : [...(clips[0].tags || [])];
  const common = many ? orgTags().filter((x) => clips.every((c) => (c.tags || []).some((y) => y.toLowerCase() === x.tag.toLowerCase()))).map((x) => x.tag) : [];
  const removed = new Set();
  const colState = new Map((S.cols || []).map((c) => [c.id, inAll(c.id) ? 1 : inSome(c.id) ? 0.5 : 0]));
  const m = modal(`<div class="org"><h3>${many ? t('org_title_n').replace('{n}', clips.length) : t('org_title')}</h3>
    <h4>${t('org_cols')}</h4><div class="org-cols" id="org-cols"></div>
    <h4>${t('org_tags')}</h4><div class="org-tagbox" id="org-tb"><span id="org-tl"></span><input id="org-ti" placeholder="${t('org_tag_ph')}" maxlength="30" dir="auto" autocomplete="off"></div>
    <div class="org-sug" id="org-sug"></div>
    <div class="row" style="margin-top:16px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="org-go">${t('org_save')}</button></div></div>`);
  m.el.classList.add('org-modal');
  const paintCols = () => {
    $('#org-cols', m.el).innerHTML = (S.cols || []).map((c) => { const v = colState.get(c.id) || 0; return `<button class="org-col ${v === 1 ? 'on' : v ? 'half' : ''}" data-c="${esc(c.id)}" style="--cc:${c.color}"><i class="col-dot"></i>${esc(c.name)}<b>${v === 1 ? '✓' : v ? '–' : ''}</b></button>`; }).join('')
      + `<button class="org-col add" id="org-cn">+ ${t('org_new')}</button>`;
    $$('[data-c]', m.el).forEach((b) => (b.onclick = () => { colState.set(b.dataset.c, colState.get(b.dataset.c) === 1 ? 0 : 1); paintCols(); }));
    $('#org-cn', m.el).onclick = () => orgNew((id) => { colState.set(id, 1); paintCols(); });
  };
  const ti = $('#org-ti', m.el);
  const paintTags = () => {
    const shown = many ? [...common.filter((x) => !removed.has(x.toLowerCase())), ...tags] : tags;
    $('#org-tl', m.el).innerHTML = shown.map((x) => `<span class="org-tag">#${esc(x)}<button data-rt="${esc(x)}" title="${t('del')}">×</button></span>`).join('');
    $$('[data-rt]', m.el).forEach((b) => (b.onclick = () => { const k = b.dataset.rt.toLowerCase(); tags = tags.filter((x) => x.toLowerCase() !== k); if (many) removed.add(k); paintTags(); }));
    const have = new Set(shown.map((x) => x.toLowerCase())), q = ti.value.trim().replace(/^#/, '').toLowerCase();
    $('#org-sug', m.el).innerHTML = orgTags().filter((x) => !have.has(x.tag.toLowerCase()) && (!q || x.tag.toLowerCase().includes(q))).slice(0, 10).map((x) => `<button data-st="${esc(x.tag)}">#${esc(x.tag)}</button>`).join('');
    $$('[data-st]', m.el).forEach((b) => (b.onclick = () => { add(b.dataset.st); ti.focus(); }));
  };
  const add = (v) => { v = String(v || '').replace(/^#+/, '').trim().replace(/[\s,#]+/g, '_').slice(0, 30); if (!v) return; if (![...tags, ...common].some((x) => x.toLowerCase() === v.toLowerCase()) || removed.has(v.toLowerCase())) { removed.delete(v.toLowerCase()); if (!tags.some((x) => x.toLowerCase() === v.toLowerCase())) tags.push(v); } ti.value = ''; paintTags(); };
  ti.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ',' || e.key === ' ') { e.preventDefault(); add(ti.value); } else if (e.key === 'Backspace' && !ti.value && tags.length) { tags.pop(); paintTags(); } };
  ti.oninput = paintTags;
  $('#org-tb', m.el).onclick = () => ti.focus();
  paintCols(); paintTags(); setTimeout(() => ti.focus(), 30);
  $('#org-go', m.el).onclick = async () => {
    if (ti.value.trim()) add(ti.value);
    try {
      if (many) {
        if (tags.length) await call('lib:meta', names, { addTags: tags });
        if (removed.size) await call('lib:meta', names, { removeTags: [...removed] });
        for (const [id, v] of colState) { if (v === 1 && !inAll(id)) await call('lib:meta', names, { addCol: id }); else if (v === 0 && inSome(id)) await call('lib:meta', names, { removeCol: id }); }
      } else await call('lib:meta', names, { tags, cols: [...colState].filter(([, v]) => v === 1).map(([id]) => id) });
      m.close(); flash(t('org_done'), 1600); await refreshClips(true);
    } catch (e) { flash(String(e.message || e), 3000, { kind: 'err' }); }
  };
}
