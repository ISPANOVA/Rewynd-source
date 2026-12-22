// Qumrh 1.4.7 — the editor's sound board: over 60 ready sounds (made by sounds.js, free to use in any video), by group or by
// name. Listen, click to add at the playhead, or drag one onto the video or straight to its place on the timeline. Each sound
// is a block on its own lane: move it, set its volume, copy it, delete it.
/* global S, $, $$, esc, LL, fmtTime, QSounds, EdLayers, EdFx, ED_ICONS, fxPlay, fxStop, icon */
const EdSnd = {
  g: 'all', q: '',
  name(k) { const s = QSounds.BY[k]; return s ? LL(...s.n) : k; },
  /** every sound on the timeline has an id and a volume (older ones and templates come without) */
  fix(ed) { for (const x of ed.fx.sfx) { if (!x.id) x.id = ++EdLayers.uid; if (x.vol == null) x.vol = 0.8; } return ed.fx.sfx; },
  add(ed, kind, at) {
    if (!QSounds.BY[kind]) return null; const D = ed.end0(), v = $('#ed-video');
    const x = { id: ++EdLayers.uid, kind, vol: 0.8, at: +Math.min(Math.max(0, at == null ? (v && v.currentTime) || 0 : at), Math.max(0, D - 0.05)).toFixed(3) };
    ed.fx.sfx.push(x); fxPlay(kind, x.vol); ed.lsel = { k: 'sn', id: x.id }; EdFx.draw(ed); EdLayers.drawAll(ed); return x;
  },
  del(ed, id) { ed.fx.sfx = ed.fx.sfx.filter((x) => x.id !== id); if (ed.lsel && ed.lsel.k === 'sn' && ed.lsel.id === id) ed.lsel = null; fxStop(); EdFx.draw(ed); EdLayers.drawAll(ed); },

  // ---------- the panel ----------
  html(ed) {
    return `<div class="ol-sec sb"><h4>${LL('لوحة الأصوات', 'Sound board')}</h4>
      <div class="sb-sel" id="sb-sel"></div>
      <input type="search" id="sb-q" class="sb-q" placeholder="${LL('ابحث عن صوت…', 'Find a sound…')}" value="${esc(this.q)}" dir="auto">
      <div class="sb-g">${[['all', [`الكل · ${QSounds.LIST.length}`, `All · ${QSounds.LIST.length}`]], ...Object.entries(QSounds.GROUPS)].map(([k, n]) => `<button type="button" class="ol-chip ${this.g === k ? 'on' : ''}" data-sbg="${k}">${LL(...n)}</button>`).join('')}</div>
      <div class="vx-sfx sb-list" id="sb-list"></div>
      <div class="hint" style="margin:8px 0 0">${LL('اسحب الصوت إلى الفيديو أو إلى مكانه على الخط الزمني، أو اضغط عليه ليُضاف عند المؤشر. كل الأصوات من صنع Qumrh ومسموح باستخدامها في أي فيديو.', 'Drag a sound onto the video or to its place on the timeline, or click it to add it at the playhead. Every sound is made by Qumrh and free to use in any video.')}</div></div>`;
  },
  bind(ed, host) {
    this.list(ed); this.side(ed);
    const q = $('#sb-q', host); if (q) q.oninput = () => { this.q = q.value; this.list(ed); };
    $$('[data-sbg]', host).forEach((b) => (b.onclick = () => { this.g = b.dataset.sbg; $$('[data-sbg]', host).forEach((x) => x.classList.toggle('on', x === b)); this.list(ed); }));
    this.drops(ed);
  },
  list(ed) {
    const host = $('#sb-list'); if (!host) return;
    const nz = (x) => String(x).toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي'), q = nz(this.q).trim();
    const L = QSounds.LIST.filter((s) => (q ? nz(s.n[0]).includes(q) || nz(s.n[1]).includes(q) || nz(LL(...QSounds.GROUPS[s.c])).includes(q) : this.g === 'all' || s.c === this.g));
    host.innerHTML = L.map((s) => `<button type="button" draggable="true" data-sfx="${s.k}" title="${esc(LL(...s.n))}"><i>${s.i}</i><span>${esc(LL(...s.n))}</span><em data-sfxp="${s.k}" title="${LL('استمع', 'Listen')}">▶</em></button>`).join('') || `<div class="hint" style="grid-column:1/-1">${LL('لا يوجد صوت بهذا الاسم.', 'No sound with that name.')}</div>`;
    $$('[data-sfx]', host).forEach((b) => {
      const k = b.dataset.sfx;
      b.onclick = (e) => { if (e.target.closest('[data-sfxp]')) { fxStop(); fxPlay(k, 0.8); } else this.add(ed, k); };
      b.oncontextmenu = (e) => { e.preventDefault(); fxStop(); fxPlay(k, 0.8); };
      b.ondragstart = (e) => { this.dragK = k; e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', LL(...QSounds.BY[k].n)); document.body.classList.add('sb-drag'); this.lane(ed); };
      b.ondragend = () => { this.dragK = null; document.body.classList.remove('sb-drag'); const g = $('#sb-ghost'); if (g) g.remove(); this.lane(ed); };
    });
  },
  /** the sound picked on the timeline: its volume, its time, a copy, delete */
  side(ed) {
    const host = $('#sb-sel'); if (!host) return;
    const x = EdLayers.sel(ed, 'sn'); if (!x) { host.innerHTML = ''; return; }
    const pc = Math.round(x.vol * 100);
    const ib = (k, ic, n) => `<button type="button" class="sb-ib" ${k} title="${n}" aria-label="${n}">${ic}</button>`;
    host.innerHTML = `<div class="sb-card"><div class="sb-r"><b dir="auto">${QSounds.BY[x.kind].i} ${esc(this.name(x.kind))}</b><button type="button" class="num fx-at" data-sbgo dir="ltr">${fmtTime(x.at)}<small>.${Math.floor((x.at % 1) * 10)}</small></button></div>
      <div class="sb-r"><input type="range" min="0" max="200" step="1" value="${pc}" id="sb-vol" title="${LL('مستوى الصوت', 'Volume')}" aria-label="${LL('مستوى الصوت', 'Volume')}"><em class="num" id="sb-voll">${pc}%</em>
      ${ib('data-sbplay', '▶', LL('استمع', 'Listen'))}${ib('data-sbhere', '⇥', LL('انقله إلى المؤشر', 'Move to the playhead'))}${ib('data-sbdup', '⧉', LL('نسخة أخرى', 'Another copy'))}${ib('data-sbx', '✕', LL('حذف', 'Delete'))}</div></div>`;
    const vol = $('#sb-vol', host); vol.oninput = () => { x.vol = Number(vol.value) / 100; $('#sb-voll', host).textContent = vol.value + '%'; this.lane(ed); }; vol.onchange = () => { fxStop(); fxPlay(x.kind, x.vol); };
    $('[data-sbx]', host).onclick = () => this.del(ed, x.id);
    $('[data-sbgo]', host).onclick = () => { const v = $('#ed-video'); if (v) v.currentTime = Math.max(0, x.at - 0.5); };
    $('[data-sbplay]', host).onclick = () => { fxStop(); fxPlay(x.kind, x.vol); };
    $('[data-sbhere]', host).onclick = () => { const v = $('#ed-video'); x.at = +((v && v.currentTime) || 0).toFixed(3); EdFx.draw(ed); EdLayers.drawAll(ed); };
    $('[data-sbdup]', host).onclick = () => { const n = this.add(ed, x.kind, x.at + Math.max(0.3, QSounds.dur(x.kind))); if (n) { n.vol = x.vol; EdLayers.drawAll(ed); } };
  },

  // ---------- its lane ----------
  laneHtml() { return `<div class="lane xl sn hidden" data-xl="sn"><div class="lh"><span class="ico">${ED_ICONS.mix}</span><div class="names"><b>${LL('الأصوات', 'Sounds')}</b><span>${LL('من لوحة الأصوات', 'from the sound board')}</span></div></div><div class="lb"><div class="xblocks" id="ed-xsn"></div><div class="ph2"></div></div></div>`; },
  lane(ed) {
    const host = $('#ed-xsn'); if (!host || !ed.fx) return;
    const L = this.fix(ed), lane = host.closest('.lane'); lane.classList.toggle('hidden', !L.length && !this.dragK);
    const pc = (x) => (ed.pcx ? ed.pcx(x) : (x / ed.end0() * 100).toFixed(3) + '%'), K = ed.dk ? ed.dk() : ed.end0(), out = (x) => ed.goneSegs && ed.goneSegs().some((g) => x > g.a && x < g.b);
    const rows = [], sel = EdLayers.sel(ed, 'sn');
    host.innerHTML = [...L].sort((a, b) => a.at - b.at).map((x) => {
      const d = QSounds.dur(x.kind), m = ed.mx ? ed.mx(x.at) : x.at; let r = rows.findIndex((e) => e <= m + 0.001); if (r < 0) { r = rows.length; rows.push(0); } rows[r] = m + d;
      return `<div class="xb sn ${x === sel ? 'sel' : ''} ${out(x.at) ? 'gone' : ''}" data-sn="${x.id}" title="${esc(this.name(x.kind))} · ${fmtTime(x.at)} · ${Math.round(x.vol * 100)}%" style="left:${pc(x.at)};width:${(Math.min(d, Math.max(0.05, K - m)) / K * 100).toFixed(3)}%;top:calc(${Math.min(3, r)} * var(--rh));--v:${Math.min(1, x.vol).toFixed(2)}"><b>${QSounds.BY[x.kind].i}</b><span dir="auto">${esc(this.name(x.kind))}</span></div>`;
    }).join('');
    lane.style.setProperty('--rows', Math.max(1, Math.min(4, rows.length)));
    $$('.xb', host).forEach((b) => (b.onmousedown = (e) => this.drag(ed, e, b)));
    host.onmousedown = (e) => { if (e.target === host) { const v = $('#ed-video'); if (v) v.currentTime = this.timeAt(ed, e.clientX); EdLayers.select(ed, null, null); } };
  },
  timeAt(ed, cx) { const r = $('#ed-tl').getBoundingClientRect(), f = Math.min(1, Math.max(0, (cx - r.left) / r.width)); return ed.ix ? ed.ix(f * ed.dk()) : f * ed.end0(); },
  drag(ed, e, b) {
    if (e.button !== 0) return; e.preventDefault(); e.stopPropagation();
    const x = ed.fx.sfx.find((q) => q.id === Number(b.dataset.sn)); if (!x) return;
    if (EdLayers.sel(ed, 'sn') !== x) EdLayers.select(ed, 'sn', x.id);
    const v = $('#ed-video'), W = $('#ed-tl').getBoundingClientRect().width, x0 = e.clientX, m0 = ed.mx ? ed.mx(x.at) : x.at; let moved = false;
    const mv = (ev) => {
      if (!moved && Math.abs(ev.clientX - x0) < 3) return; moved = true;
      let m = Math.max(0, Math.min(ed.dk() - 0.05, m0 + (ev.clientX - x0) / W * ed.dk())); const tol = 7 / W * ed.dk(), ph = this._ph == null ? (this._ph = v ? ed.mx(v.currentTime) : -1) : this._ph; // sticks to the playhead
      if (Math.abs(m - ph) < tol) m = ph;
      x.at = +ed.ix(m).toFixed(3); this.lane(ed);
    };
    const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); this._ph = null; if (moved) { EdFx.draw(ed); this.side(ed); } else { fxStop(); fxPlay(x.kind, x.vol); } };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
  },
  /** a sound dragged from the board: on the timeline it lands under the mouse, on the video it lands at the playhead */
  drops(ed) {
    const tw = $('#ed-tlw'), st = $('#ed-viewbox'); if (!tw || tw._sb) return; tw._sb = true;
    const ghost = (cx) => { let g = $('#sb-ghost'); const h = $('#ed-xsn'); if (!h) return; if (!g) { g = document.createElement('i'); g.id = 'sb-ghost'; } if (g.parentElement !== h) h.appendChild(g); const r = $('#ed-tl').getBoundingClientRect(), f = Math.min(1, Math.max(0, (cx - r.left) / r.width)), d = QSounds.dur(this.dragK) / ed.dk(); g.style.left = (f * 100).toFixed(3) + '%'; g.style.width = (Math.min(1 - f, d) * 100).toFixed(3) + '%'; };
    tw.addEventListener('dragover', (e) => { if (!this.dragK) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; ghost(e.clientX); });
    tw.addEventListener('drop', (e) => { if (!this.dragK) return; e.preventDefault(); const k = this.dragK; this.dragK = null; this.add(ed, k, this.timeAt(ed, e.clientX)); });
    st.addEventListener('dragover', (e) => { if (!this.dragK) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; st.classList.add('sb-over'); });
    st.addEventListener('dragleave', () => st.classList.remove('sb-over'));
    st.addEventListener('drop', (e) => { st.classList.remove('sb-over'); if (!this.dragK) return; e.preventDefault(); const k = this.dragK; this.dragK = null; this.add(ed, k); });
  },
};
