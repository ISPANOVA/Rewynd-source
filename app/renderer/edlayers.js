/* Qumrh — editor layers: text & stickers on the picture and parts at their own speed (slow motion / fast),
   each with its own lane on the timeline. What you see on the player is exactly what is saved:
   every text / sticker is drawn here (any language, emoji) and the same picture is laid on the video when saving. */
const EL_FONTS = {
  alex: { fam: '"QF Alex"', w: 800, ar: 'ألكسندريا', en: 'Alexandria' },
  plex: { fam: '"QF Plex"', w: 600, ar: 'بلكس', en: 'Plex' },
  amiri: { fam: '"QF Amiri"', w: 700, ar: 'أميري', en: 'Amiri' },
  impact: { fam: 'Impact, "QF Alex"', w: 400, ar: 'إمباكت', en: 'Impact' },
  black: { fam: '"Segoe UI Black", "Arial Black", "QF Alex"', w: 900, ar: 'عريض', en: 'Heavy' }
};
const EL_STYLES = ['outline', 'shadow', 'box', 'neon', 'grad'];
const EL_COLORS = ['#ffffff', '#ffd400', '#ff5b3a', '#ff3b6b', '#3bd1ff', '#6dff8a', '#b18cff', '#111111'];
const EL_ANIMS = ['pop', 'fade', 'slide', 'side', 'none'];
const EL_EMOJI = ['🔥', '😂', '💀', '😱', '👑', '💯', '🎯', '⚡', '😎', '🤯', '👀', '❤️', '🏆', '💥', '🙏', '🤡', '😭', '🫡', '🥶', '🐐', '🎮', '🔫', '🚗', '⭐'];
const EL_BADGES = [['GG', '#ff5b3a'], ['EZ', '#3bd1ff'], ['ACE', '#ffb000'], ['CLUTCH', '#b18cff'], ['WOW', '#ff3b6b'], ['LOL', '#23c55e'], ['NO WAY', '#ff5b3a'], ['1v5', '#ffb000'], ['أسطوري', '#ffb000'], ['يا سلام', '#ff5b3a'], ['هههه', '#23c55e'], ['بطل', '#3bd1ff']];
const EL_RATES = [0.25, 0.5, 0.75, 1.5, 2, 3];
const EL_FONTS_READY = (async () => {
  for (const [n, u, w] of [['QF Alex', 'fonts/Alexandria.ttf', '100 900'], ['QF Plex', 'fonts/IBMPlexSansArabic-SemiBold.ttf', '600'], ['QF Amiri', 'fonts/Amiri-Bold.ttf', '700']]) {
    try { const f = new FontFace(n, `url("${u}")`, { weight: w }); document.fonts.add(f); await f.load(); } catch {}
  }
})();

const elHex = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); const n = m ? parseInt(m[1], 16) : 0xffffff; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const elShade = (h, k) => { const c = elHex(h).map((x) => Math.round(k >= 0 ? x + (255 - x) * k : x * (1 + k))); return `rgb(${c.join(',')})`; };
const elInk = (h) => { const [r, g, b] = elHex(h); return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111111' : '#ffffff'; };
const elClip = (x) => Math.min(1, Math.max(0, x));

/** The picture of one text / sticker at a picture height of H pixels (its size is a part of the height). */
function elCanvas(o, H) {
  const fs = Math.max(6, (o.size || 0.08) * H), c = document.createElement('canvas'), x = c.getContext('2d');
  if (o.kind === 'emoji') {
    const f = `${fs * 1.3}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
    x.font = f; const w = Math.ceil(x.measureText(o.text).width + fs * 0.5), h = Math.ceil(fs * 1.8);
    c.width = w; c.height = h; x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = fs * 0.12; x.shadowOffsetY = fs * 0.04; x.fillText(o.text, w / 2, h / 2 + fs * 0.06);
    return c;
  }
  const F = EL_FONTS[o.font] || EL_FONTS.alex, st = o.kind === 'badge' ? 'badge' : (o.style || 'outline');
  const font = `${F.w} ${fs}px ${F.fam}`, lines = String(o.text || ' ').split('\n');
  x.font = font;
  const tw = Math.max(...lines.map((l) => x.measureText(l || ' ').width)), lh = fs * 1.22, th = lh * lines.length;
  const boxed = st === 'box' || st === 'badge', padX = boxed ? fs * 0.55 : fs * 0.3, padY = boxed ? fs * 0.3 : fs * 0.22;
  const glow = st === 'neon' ? fs * 0.55 : st === 'shadow' ? fs * 0.32 : fs * 0.14;
  const bw = tw + padX * 2, bh = th + padY * 2, w = bw + glow * 2, h = bh + glow * 2, rot = st === 'badge' ? -0.07 : 0;
  c.width = Math.ceil(Math.abs(w * Math.cos(rot)) + Math.abs(h * Math.sin(rot))); c.height = Math.ceil(Math.abs(w * Math.sin(rot)) + Math.abs(h * Math.cos(rot)));
  x.translate(c.width / 2, c.height / 2); x.rotate(rot);
  x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.direction = /[؀-ۿ]/.test(o.text || '') ? 'rtl' : 'ltr';
  const col = o.color || '#ffffff', rr = Math.min(bh / 2, fs * 0.42);
  const box = () => { x.beginPath(); x.roundRect(-bw / 2, -bh / 2, bw, bh, rr); };
  if (boxed) {
    x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = fs * 0.22; x.shadowOffsetY = fs * 0.06;
    if (st === 'badge') { const g = x.createLinearGradient(-bw / 2, -bh / 2, bw / 2, bh / 2); g.addColorStop(0, elShade(col, 0.15)); g.addColorStop(1, elShade(col, -0.35)); x.fillStyle = g; } else x.fillStyle = col;
    box(); x.fill(); x.restore();
    if (st === 'badge') { x.lineWidth = fs * 0.07; x.strokeStyle = 'rgba(255,255,255,.9)'; box(); x.stroke(); }
  }
  lines.forEach((l, i) => {
    const y = -th / 2 + lh * (i + 0.5) + fs * 0.05;
    if (st === 'outline' || st === 'badge' || st === 'grad') { x.lineWidth = fs * (st === 'badge' ? 0.12 : 0.17); x.strokeStyle = 'rgba(0,0,0,.92)'; x.strokeText(l, 0, y); }
    if (st === 'shadow') { x.shadowColor = 'rgba(0,0,0,.85)'; x.shadowBlur = fs * 0.25; x.shadowOffsetY = fs * 0.06; }
    if (st === 'neon') { x.shadowColor = col; x.shadowBlur = fs * 0.5; x.fillStyle = col; x.fillText(l, 0, y); x.fillText(l, 0, y); x.shadowBlur = fs * 0.15; }
    let fill = st === 'box' ? elInk(col) : st === 'badge' ? '#ffffff' : st === 'neon' ? elShade(col, 0.75) : col;
    if (st === 'grad') { const g = x.createLinearGradient(0, y - fs / 2, 0, y + fs / 2); g.addColorStop(0, elShade(col, 0.55)); g.addColorStop(1, elShade(col, -0.1)); fill = g; }
    x.fillStyle = fill; x.fillText(l, 0, y);
    x.shadowBlur = 0; x.shadowColor = 'transparent'; x.shadowOffsetY = 0;
  });
  return c;
}

/** How an item looks at time t (the same math the saved video uses). */
function elAnim(o, t) {
  const S = o.from, E = o.to, L = E - S, an = o.anim || 'pop', P = (d) => elClip((t - S) / d);
  const r = { op: 1, k: 1, dx: 0, dy: 0 };
  if (an === 'none') return r;
  r.op = Math.min(elClip((t - S) / Math.min(0.25, L / 3)), elClip((E - t) / Math.min(0.3, L / 3)));
  if (an === 'pop') { const p = P(0.28); r.k = 0.55 + 0.45 * (1 - Math.pow(1 - p, 3)) + 0.08 * Math.sin(Math.PI * p); }
  if (an === 'slide') r.dy = 0.06 * Math.pow(1 - P(0.4), 3);
  if (an === 'side') r.dx = 0.08 * Math.pow(1 - P(0.4), 3);
  return r;
}

const EdLayers = {
  uid: 0,
  reset(ed) { ed.ovs = []; ed.speeds = []; ed.lsel = null; },
  laneHtml() {
    return `<div class="lane xl" data-xl="ov"><div class="lh"><span class="ico">${ED_ICONS.text}</span><div class="names"><b>${t('lane_ov')}</b><span>${t('lane_ov_d')}</span></div></div><div class="lb"><div class="xblocks" id="ed-xov"></div><div class="ph2"></div></div></div>
      <div class="lane xl" data-xl="sp"><div class="lh"><span class="ico">${ED_ICONS.speed}</span><div class="names"><b>${t('lane_sp')}</b><span>${t('lane_sp_d')}</span></div></div><div class="lb"><div class="xblocks" id="ed-xsp"></div><div class="ph2"></div></div></div>`;
  },
  rateAt(ed, x) { const r = (ed.speeds || []).find((s) => x >= s.from && x < s.to); return r ? r.rate : 1; },
  sel(ed, k) { return ed.lsel && ed.lsel.k === k ? (k === 'ov' ? ed.ovs : ed.speeds).find((o) => o.id === ed.lsel.id) : null; },
  select(ed, k, id) { ed.lsel = id == null ? null : { k, id }; if (k === 'ov' && id != null && ed.tab !== 'ovl') $('[data-tab="ovl"]')?.click(); if (k === 'sp' && id != null && ed.tab !== 'fx') $('[data-tab="fx"]')?.click(); this.drawAll(ed); },
  del(ed) {
    if (!ed.lsel) return false;
    const k = ed.lsel.k; if (k === 'ov') ed.ovs = ed.ovs.filter((o) => o.id !== ed.lsel.id); else ed.speeds = ed.speeds.filter((o) => o.id !== ed.lsel.id);
    ed.lsel = null; this.drawAll(ed); return true;
  },
  drawAll(ed) { this.side(ed); this.spSide(ed); this.lanes(ed); this.paint(ed, true); },

  // ---------- adding ----------
  span(ed, len) { const v = $('#ed-video'), D = ed.end0(), a = Math.min(Math.max(0, (v && v.currentTime) || 0), Math.max(0, D - 0.5)); return [a, Math.min(D, a + len)]; },
  addOv(ed, o) {
    const [from, to] = this.span(ed, 3);
    const n = { id: ++this.uid, x: 0.5, y: o.kind === 'emoji' ? 0.5 : o.kind === 'badge' ? 0.3 : 0.85, size: o.kind === 'emoji' ? 0.12 : o.kind === 'badge' ? 0.08 : 0.075, anim: 'pop', font: 'alex', style: 'outline', color: '#ffffff', from, to, ...o };
    ed.ovs.push(n); this.select(ed, 'ov', n.id);
    if (n.kind === 'text') setTimeout(() => { const ta = $('#ol-txt'); if (ta) { ta.focus(); ta.select(); } }, 30);
  },
  addSp(ed, rate) {
    let [from, to] = this.span(ed, 2);
    const hit = ed.speeds.find((s) => from < s.to && to > s.from);
    if (hit) { from = hit.to; to = Math.min(ed.end0(), from + 2); if (to - from < 0.3 || ed.speeds.some((s) => s !== hit && from < s.to && to > s.from)) { flash(t('sp_full'), 2500); return; } }
    const n = { id: ++this.uid, from, to, rate }; ed.speeds.push(n); ed.speeds.sort((a, b) => a.from - b.from); this.select(ed, 'sp', n.id);
  },

  // ---------- side panels ----------
  side(ed) {
    const host = $('#ed-ovl-side'); if (!host) return;
    const o = this.sel(ed, 'ov'), ar = S.settings.language === 'ar';
    const chip = (attr, val, on, label, extra = '') => `<button type="button" class="ol-chip ${on ? 'on' : ''}" data-${attr}="${val}" ${extra}>${label}</button>`;
    host.innerHTML = `
      <div class="ol-add"><button class="btn sm brass" id="ol-addtxt">${ED_ICONS.text} ${t('ol_add_text')}</button></div>
      <div class="ol-sec"><h4>${t('ol_stickers')}</h4><div class="ol-emoji">${EL_EMOJI.map((e) => `<button type="button" data-emo="${e}">${e}</button>`).join('')}</div>
        <div class="ol-badges">${EL_BADGES.map(([b, c], i) => `<button type="button" data-bdg="${i}" style="--c:${c}" dir="auto">${esc(b)}</button>`).join('')}</div></div>
      ${o ? `<div class="ol-edit">
        <div class="ol-ehead"><b>${o.kind === 'text' ? t('ol_text') : t('ol_sticker')}</b><span class="grow"></span>
          <button class="btn sm ghost" id="ol-dup" title="${t('ol_dup')}">⧉</button><button class="btn sm ghost" id="ol-del" title="${t('del')} (Delete)">✕</button></div>
        ${o.kind !== 'emoji' ? `<textarea id="ol-txt" rows="2" dir="auto" placeholder="${t('text_ph')}">${esc(o.text || '')}</textarea>` : `<div class="hint" style="margin:0 0 6px">${t('ol_emoji_swap')}</div>`}
        ${o.kind === 'text' ? `<label>${t('ol_font')}</label><div class="ol-chips">${Object.entries(EL_FONTS).map(([k, f]) => chip('font', k, o.font === k, `<span style="font-family:${esc(f.fam)};font-weight:${f.w}">${ar ? f.ar : f.en}</span>`)).join('')}</div>
          <label>${t('ol_style')}</label><div class="ol-chips">${EL_STYLES.map((k) => chip('sty', k, o.style === k, t('ols_' + k))).join('')}</div>` : ''}
        ${o.kind !== 'emoji' ? `<label>${t('ol_color')}</label><div class="ol-colors">${EL_COLORS.map((c) => `<button type="button" data-col="${c}" class="${(o.color || '').toLowerCase() === c ? 'on' : ''}" style="background:${c}"></button>`).join('')}<input type="color" id="ol-colp" value="${esc(o.color || '#ffffff')}" title="${t('ol_more_colors')}"></div>` : ''}
        <label>${t('ol_size')} <span class="num" id="ol-sizev">${Math.round(o.size * 100)}</span></label><input type="range" id="ol-size" min="0.025" max="0.3" step="0.005" value="${o.size}">
        <label>${t('ol_anim')}</label><div class="ol-chips">${EL_ANIMS.map((k) => chip('anim', k, o.anim === k, t('ola_' + k))).join('')}</div>
        <label>${t('ol_time')} <span class="num" dir="ltr">${fmtTime(o.from)} → ${fmtTime(o.to)}</span></label>
        <div class="ol-chips"><button type="button" class="ol-chip" id="ol-from">${t('slow_from')}</button><button type="button" class="ol-chip" id="ol-to">${t('slow_to')}</button><button type="button" class="ol-chip" id="ol-all">${t('whole')}</button></div>
        <div class="hint">${t('ol_hint')}</div>
      </div>` : `<div class="hint" style="margin-top:10px">${t(ed.ovs.length ? 'ol_pick' : 'ol_empty')}</div>`}`;
    const re = () => { this.lanes(ed); this.paint(ed, true); };
    $('#ol-addtxt').onclick = () => this.addOv(ed, { kind: 'text', text: '' });
    $$('[data-emo]', host).forEach((b) => (b.onclick = () => { if (o && o.kind === 'emoji') { o.text = b.dataset.emo; re(); } else this.addOv(ed, { kind: 'emoji', text: b.dataset.emo }); }));
    $$('[data-bdg]', host).forEach((b) => (b.onclick = () => { const [tx, c] = EL_BADGES[Number(b.dataset.bdg)]; this.addOv(ed, { kind: 'badge', text: tx, color: c, font: /[؀-ۿ]/.test(tx) ? 'alex' : 'black', anim: 'pop' }); }));
    if (!o) return;
    $('#ol-del').onclick = () => this.del(ed);
    $('#ol-dup').onclick = () => { const n = { ...o, id: ++this.uid, y: Math.min(0.92, o.y + 0.08) }; ed.ovs.push(n); this.select(ed, 'ov', n.id); };
    const ta = $('#ol-txt'); if (ta) ta.oninput = () => { o.text = ta.value; re(); };
    $$('[data-font]', host).forEach((b) => (b.onclick = () => { o.font = b.dataset.font; this.side(ed); re(); }));
    $$('[data-sty]', host).forEach((b) => (b.onclick = () => { o.style = b.dataset.sty; this.side(ed); re(); }));
    $$('[data-anim]', host).forEach((b) => (b.onclick = () => { o.anim = b.dataset.anim; this.side(ed); const v = $('#ed-video'); if (v && v.paused) { v.currentTime = o.from; v.play(); } }));
    $$('[data-col]', host).forEach((b) => (b.onclick = () => { o.color = b.dataset.col; this.side(ed); re(); }));
    if ($('#ol-colp')) $('#ol-colp').oninput = (e) => { o.color = e.target.value; re(); };
    $('#ol-size').oninput = (e) => { o.size = Number(e.target.value); $('#ol-sizev').textContent = Math.round(o.size * 100); re(); };
    const now = () => ($('#ed-video') || {}).currentTime || 0;
    $('#ol-from').onclick = () => { o.from = Math.min(now(), o.to - 0.2); this.side(ed); re(); };
    $('#ol-to').onclick = () => { o.to = Math.max(now(), o.from + 0.2); this.side(ed); re(); };
    $('#ol-all').onclick = () => { o.from = 0; o.to = ed.end0(); this.side(ed); re(); };
  },
  spSide(ed) {
    const host = $('#ed-spd'); if (!host) return;
    const s = this.sel(ed, 'sp');
    host.innerHTML = `<div class="ol-chips">${EL_RATES.map((r) => `<button type="button" class="ol-chip ${r < 1 ? 'slow' : 'fast'}" data-spadd="${r}">${r}×</button>`).join('')}</div>
      <div class="hint" style="margin:4px 0 8px">${t('sp_hint')}</div>
      ${ed.speeds.map((x) => `<div class="sp-row ${s === x ? 'on' : ''}" data-spsel="${x.id}"><span class="num" dir="ltr">${fmtTime(x.from)} → ${fmtTime(x.to)}</span><span class="grow"></span>
        <button type="button" class="ol-chip sp-ramp ${x.ramp ? 'on' : ''}" data-spramp="${x.id}" title="${t('sp_ramp_t')}">∿ ${t('sp_ramp')}</button><select data-sprate="${x.id}">${EL_RATES.map((r) => `<option value="${r}" ${r === x.rate ? 'selected' : ''}>${r}×</option>`).join('')}</select><button class="btn sm ghost" data-spdel="${x.id}">✕</button></div>`).join('')}`;
    $$('[data-spadd]', host).forEach((b) => (b.onclick = () => this.addSp(ed, Number(b.dataset.spadd))));
    $$('[data-spsel]', host).forEach((r) => (r.onclick = (e) => { if (e.target.closest('select,button')) return; const x = ed.speeds.find((q) => q.id === Number(r.dataset.spsel)); if (x) { $('#ed-video').currentTime = x.from; this.select(ed, 'sp', x.id); } }));
    $$('[data-sprate]', host).forEach((sl) => (sl.onchange = () => { const x = ed.speeds.find((q) => q.id === Number(sl.dataset.sprate)); if (x) { x.rate = Number(sl.value); this.lanes(ed); } }));
    $$('[data-spramp]', host).forEach((b) => (b.onclick = () => { const x = ed.speeds.find((q) => q.id === Number(b.dataset.spramp)); if (x) { x.ramp = !x.ramp; this.spSide(ed); this.lanes(ed); } }));
    $$('[data-spdel]', host).forEach((b) => (b.onclick = () => { ed.speeds = ed.speeds.filter((q) => q.id !== Number(b.dataset.spdel)); if (ed.lsel && ed.lsel.id === Number(b.dataset.spdel)) ed.lsel = null; this.drawAll(ed); }));
  },

  // ---------- timeline lanes: blocks you can move and stretch ----------
  lanes(ed) {
    // positions on the joined timeline (removed parts take no room)
    const pc = (x) => (ed.pcx ? ed.pcx(x) : (x / ed.end0() * 100).toFixed(3) + '%'), wd = (a, b) => (ed.mx ? (Math.max(0, ed.mx(b) - ed.mx(a)) / ed.dk() * 100) : ((b - a) / ed.end0() * 100)).toFixed(3) + '%';
    const hov = $('#ed-xov'), hsp = $('#ed-xsp'); if (!hov || !hsp) return;
    const rows = [], rowOf = new Map();
    [...ed.ovs].sort((a, b) => a.from - b.from).forEach((o) => { let r = rows.findIndex((end) => end <= o.from + 0.001); if (r < 0) { r = rows.length; rows.push(0); } rows[r] = o.to; rowOf.set(o.id, r); });
    const nR = Math.max(1, Math.min(4, rows.length));
    hov.closest('.lane').style.setProperty('--rows', nR);
    const lab = (o) => (o.kind === 'emoji' ? o.text : esc((o.text || '').split('\n')[0] || t('ol_text')));
    hov.innerHTML = ed.ovs.map((o) => `<div class="xb xo ${o.kind} ${this.sel(ed, 'ov') === o ? 'sel' : ''}" data-xb="ov:${o.id}" style="left:${pc(o.from)};width:${wd(o.from, o.to)};top:calc(${Math.min(3, rowOf.get(o.id))} * var(--rh))"><i class="h l"></i><span dir="auto">${lab(o)}</span><i class="h r"></i></div>`).join('');
    hsp.innerHTML = ed.speeds.map((s) => `<div class="xb sp ${s.rate < 1 ? 'slow' : 'fast'} ${s.ramp ? 'ramp' : ''} ${this.sel(ed, 'sp') === s ? 'sel' : ''}" data-xb="sp:${s.id}" style="left:${pc(s.from)};width:${wd(s.from, s.to)}"><i class="h l"></i><span>${s.ramp ? '∿ ' : ''}${s.rate}×</span><i class="h r"></i></div>`).join('') + (typeof EdFx !== 'undefined' ? EdFx.marks(ed, pc) : '');
    $$('.xb', hov.parentElement.parentElement.parentElement).forEach((b) => (b.onmousedown = (e) => this.drag(ed, e, b)));
    [hov, hsp].forEach((h) => (h.onmousedown = (e) => { if (e.target === h) { const r = h.getBoundingClientRect(); $('#ed-video').currentTime = ed.ix ? ed.ix(elClip((e.clientX - r.left) / r.width) * ed.dk()) : elClip((e.clientX - r.left) / r.width) * ed.end0(); this.select(ed, null, null); } }));
  },
  drag(ed, e, b) {
    if (e.button !== 0) return; e.preventDefault(); e.stopPropagation();
    const [k, id] = b.dataset.xb.split(':'), list = k === 'ov' ? ed.ovs : ed.speeds, o = list.find((q) => q.id === Number(id)); if (!o) return;
    const wasSel = this.sel(ed, k) === o;
    if (!wasSel) this.select(ed, k, o.id);
    const host = b.parentElement, W = host.getBoundingClientRect().width, D = ed.end0(), x0 = e.clientX, a0 = o.from, b0 = o.to;
    const mode = e.target.classList.contains('l') ? 'l' : e.target.classList.contains('r') ? 'r' : 'm';
    const v = $('#ed-video'); let moved = false;
    // speed parts never overlap: they stop at their neighbours
    const lo = k === 'sp' ? Math.max(0, ...ed.speeds.filter((s) => s !== o && s.to <= a0 + 0.001).map((s) => s.to)) : 0;
    const hi = k === 'sp' ? Math.min(D, ...ed.speeds.filter((s) => s !== o && s.from >= b0 - 0.001).map((s) => s.from)) : D;
    const mv = (ev) => {
      const d = (ev.clientX - x0) / W * (ed.dk ? ed.dk() : D); if (Math.abs(ev.clientX - x0) > 2) moved = true; if (!moved) return;
      if (mode === 'm') { const len = b0 - a0, na = Math.min(hi - len, Math.max(lo, a0 + d)); o.from = na; o.to = na + len; }
      else if (mode === 'l') o.from = Math.min(o.to - 0.2, Math.max(lo, a0 + d));
      else o.to = Math.max(o.from + 0.2, Math.min(hi, b0 + d));
      if (v) { v.pause(); v.currentTime = mode === 'r' ? o.to - 0.01 : o.from; }
      this.lanes(ed); this.paint(ed, true);
    };
    const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); if (!moved && v && (v.currentTime < o.from || v.currentTime > o.to)) v.currentTime = o.from; if (k === 'sp') ed.speeds.sort((x, y) => x.from - y.from); this.side(ed); this.spSide(ed); };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
  },

  // ---------- the player: items drawn on the picture, moved with the mouse ----------
  paint(ed, force) {
    const layer = $('#ed-ovl'), v = $('#ed-video'); if (!layer || !v || !ed.info) return;
    const r = ed.videoRect(), sb = $('#ed-stage').getBoundingClientRect(), dpr = window.devicePixelRatio || 1, t0 = v.currentTime || 0;
    if (!r.width) return;
    const sel = this.sel(ed, 'ov'), seen = new Set();
    for (const o of ed.ovs) {
      const on = t0 >= o.from && t0 <= o.to;
      if (!on && o !== sel) continue;
      if (o.kind !== 'emoji' && !String(o.text || '').trim() && o !== sel) continue;
      seen.add(o.id);
      let el = layer.querySelector(`[data-ov="${o.id}"]`);
      if (!el) { el = document.createElement('div'); el.className = 'ov'; el.dataset.ov = o.id; el.innerHTML = '<canvas></canvas><i class="rz"></i>'; layer.appendChild(el); this.bindItem(ed, el); }
      const key = JSON.stringify([o.kind, o.text, o.font, o.style, o.color, o.size, Math.round(r.height * dpr)]);
      if (force || el._key !== key) {
        el._key = key; const c = elCanvas({ ...o, text: o.kind !== 'emoji' && !String(o.text || '').trim() ? t('text_ph') : o.text }, r.height * dpr), cv = el.firstChild;
        cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); cv.style.width = c.width / dpr + 'px'; cv.style.height = c.height / dpr + 'px';
      }
      const a = on ? elAnim(o, t0) : { op: 0.35, k: 1, dx: 0, dy: 0 };
      el.style.left = (r.left - sb.left + (o.x + a.dx) * r.width) + 'px'; el.style.top = (r.top - sb.top + (o.y + a.dy) * r.height) + 'px';
      el.style.opacity = a.op; el.style.transform = `translate(-50%,-50%) scale(${a.k})`;
      el.classList.toggle('sel', o === sel); el.classList.toggle('ghost', !on);
    }
    layer.querySelectorAll('.ov').forEach((el) => { if (!seen.has(Number(el.dataset.ov))) el.remove(); });
  },
  bindItem(ed, el) {
    el.onmousedown = (e) => {
      if (e.button !== 0) return; e.preventDefault(); e.stopPropagation();
      const o = ed.ovs.find((q) => q.id === Number(el.dataset.ov)); if (!o) return;
      if (this.sel(ed, 'ov') !== o) this.select(ed, 'ov', o.id);
      const r = ed.videoRect(), x0 = e.clientX, y0 = e.clientY, ox = o.x, oy = o.y, s0 = o.size, rz = e.target.classList.contains('rz');
      const cx = r.left + ox * r.width, cy = r.top + oy * r.height, d0 = Math.hypot(x0 - cx, y0 - cy) || 1;
      const guide = $('#ed-guides');
      const mv = (ev) => {
        if (rz) { o.size = Math.min(0.3, Math.max(0.025, s0 * Math.hypot(ev.clientX - cx, ev.clientY - cy) / d0)); const sv = $('#ol-size'); if (sv) { sv.value = o.size; $('#ol-sizev').textContent = Math.round(o.size * 100); } }
        else {
          let nx = elClip(ox + (ev.clientX - x0) / r.width), ny = elClip(oy + (ev.clientY - y0) / r.height);
          const snapX = Math.abs(nx - 0.5) < 0.012, snapY = Math.abs(ny - 0.5) < 0.015; if (snapX) nx = 0.5; if (snapY) ny = 0.5;
          o.x = nx; o.y = ny; if (guide) { guide.classList.toggle('vx', snapX); guide.classList.toggle('hy', snapY); }
        }
        this.paint(ed, rz);
      };
      const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); if (guide) guide.className = 'guides'; this.lanes(ed); };
      window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
    };
    el.ondblclick = (e) => { e.stopPropagation(); const ta = $('#ol-txt'); if (ta) { ta.focus(); ta.select(); } };
  },
  /** every frame while the editor is open: play speed of the part under the playhead + the items on the picture */
  tick(ed, v) {
    const want = Math.min(16, Math.max(0.0625, (ed.speed || 1) * this.rateAt(ed, v.currentTime || 0)));
    if (Math.abs(v.playbackRate - want) > 1e-3) { v.playbackRate = want; if (ed._sync) ed._sync(); }
    if (ed.ovs && (ed.ovs.length || $('#ed-ovl')?.childElementCount)) this.paint(ed, false);
  },
  bind(ed) {
    EL_FONTS_READY.then(() => { if (ed.info) this.paint(ed, true); });
    this.drawAll(ed);
    const st = $('#ed-stage'); if (st) st.addEventListener('mousedown', (e) => { if (!e.target.closest('.ov') && ed.lsel && ed.lsel.k === 'ov') this.select(ed, null, null); }, true);
  },
  /** what the saving step needs: each item drawn at the real size of the picture */
  async forExport(ed) {
    await EL_FONTS_READY;
    const H = ed.info.height || $('#ed-video').videoHeight || 1080;
    return ed.ovs.filter((o) => String(o.text || '').trim() && o.to - o.from > 0.05).map((o) => {
      const c = elCanvas(o, H);
      return { png: c.toDataURL('image/png'), w: c.width, h: c.height, x: o.x, y: o.y, start: o.from, end: o.to, anim: o.anim };
    });
  }
};
