// Qumrh 1.4.4 — the editor's Color, Filters, Effects and Animation panels, and the clip's own volume and sound fades.
// The preview uses exactly the maths of the export (library.js lookMatrix): one colour matrix drawn with an SVG filter
// in sRGB, then contrast, then invert; blur / vignette / grain / mirror on top; the fades drawn over the picture.
const LK_FILTERS = {
  normal: {}, grayscale: { m: 'gray' }, sepia: { m: [[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]] }, invert: { neg: 1 },
  warm: { m: [[1.12, 0, 0], [0, 1.02, 0], [0, 0, 0.86]] }, cold: { m: [[0.88, 0, 0], [0, 1, 0], [0, 0, 1.14]] }, vibrant: { sat: 1.45, con: 1.08 },
  dramatic: { sat: 0.85, con: 1.35, bri: 0.92 }, bright: { bri: 1.18, con: 0.95 }, faded: { sat: 0.7, con: 0.85, bri: 1.05 }, noir: { m: 'gray', con: 1.4 },
  bluehour: { m: [[0.85, 0, 0], [0, 0.95, 0], [0, 0, 1.15]], sat: 1.1 }, golden: { m: [[1.15, 0.05, 0], [0.04, 1.05, 0], [0, 0, 0.8]], sat: 1.1 }, matrix: { m: [[0.6, 0.2, 0], [0.2, 1.15, 0.1], [0.1, 0.2, 0.6]], con: 1.1 },
};
const LK_FNAME = { normal: ['عادي', 'Normal'], grayscale: ['رمادي', 'Grayscale'], sepia: ['قديم', 'Sepia'], invert: ['معكوس', 'Invert'], warm: ['دافئ', 'Warm'], cold: ['بارد', 'Cold'], vibrant: ['حيوي', 'Vibrant'], dramatic: ['درامي', 'Dramatic'], bright: ['مشرق', 'Bright'], faded: ['باهت', 'Faded'], noir: ['نوار', 'Noir'], bluehour: ['الساعة الزرقاء', 'Blue hour'], golden: ['ذهبي', 'Golden'], matrix: ['ماتريكس', 'Matrix'] };
const LL = (ar, en) => (S.settings.language === 'en' ? en : ar);
function lkMatrix(L) {
  const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const f = LK_FILTERS[L.filter] || {};
  const sat = (Number(L.sat) || 1) * (f.sat || 1), hue = (Number(L.hue) || 0) * Math.PI / 180, bri = (L.bri == null ? 1 : Number(L.bri)) * (f.bri || 1);
  const Sm = [[0.213 + 0.787 * sat, 0.715 - 0.715 * sat, 0.072 - 0.072 * sat], [0.213 - 0.213 * sat, 0.715 + 0.285 * sat, 0.072 - 0.072 * sat], [0.213 - 0.213 * sat, 0.715 - 0.715 * sat, 0.072 + 0.928 * sat]];
  const c = Math.cos(hue), s = Math.sin(hue);
  const H = [[0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928], [0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283], [0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072]];
  const F = f.m === 'gray' ? [[0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722]] : f.m || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const C = [[L.r == null ? 1 : Number(L.r), 0, 0], [0, L.g == null ? 1 : Number(L.g), 0], [0, 0, L.b == null ? 1 : Number(L.b)]];
  return { m: mul(C, mul(F, mul(Sm, H))).map((r) => r.map((x) => x * bri)), con: (L.con == null ? 1 : Number(L.con)) * (f.con || 1), neg: !!f.neg };
}
const lkSvgVals = (m) => `${m[0][0]} ${m[0][1]} ${m[0][2]} 0 0 ${m[1][0]} ${m[1][1]} ${m[1][2]} 0 0 ${m[2][0]} ${m[2][1]} ${m[2][2]} 0 0 0 0 0 1 0`;
const LK_DEF = () => ({ r: 1, g: 1, b: 1, bri: 1, con: 1, sat: 1, hue: 0, filter: 'normal', fx: { blur: 0, vig: 0, sharp: 0, grain: 0, mirror: false }, ain: 'none', aout: 'none', adur: 0.6, vol: 1, afin: 0, afout: 0 });
const LK_ICONS = {
  color: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5 6h14M5 12h14M5 18h14"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="8" cy="18" r="2" fill="currentColor"/></svg>',
  filt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="9" cy="10" r="5"/><circle cx="15" cy="10" r="5"/><circle cx="12" cy="15" r="5"/></svg>',
  vfx: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z"/><path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>',
  anim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M13 5l6 7-6 7"/><path d="M5 9h6M3 13h8M6 17h5"/></svg>',
};
const EdLook = {
  reset(ed) { ed.look = LK_DEF(); },
  tabs() { return [['color', LK_ICONS.color, LL('الألوان', 'Color')], ['filt', LK_ICONS.filt, LL('الفلاتر', 'Filters')], ['vfx', LK_ICONS.vfx, LL('المؤثرات', 'Effects')], ['anim', LK_ICONS.anim, LL('الحركة', 'Animation')]]; },
  /** what goes to the export (null when nothing was changed) */
  out(ed) { const L = ed.look; if (!L) return null; const d = LK_DEF(); return JSON.stringify(L) === JSON.stringify(d) ? null : JSON.parse(JSON.stringify(L)); },
  slider(k, label, min, max, step, val, unit = '') { return `<div class="lk-sl"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-elk="${k}"><input class="lk-num" type="number" min="${min}" max="${max}" step="${step}" value="${val}" data-elkn="${k}">${unit ? `<em>${unit}</em>` : ''}</div>`; },
  audioHtml(ed) {
    const L = ed.look || LK_DEF();
    return `<div class="ed3-card lk-card"><h4>${LL('الصوت', 'Audio')}</h4>${this.slider('vol', LL('مستوى الصوت', 'Volume'), 0, 200, 1, Math.round(L.vol * 100), '%')}${this.slider('afin', LL('ظهور تدريجي', 'Fade in'), 0, 5, 0.1, L.afin, 's')}${this.slider('afout', LL('اختفاء تدريجي', 'Fade out'), 0, 5, 0.1, L.afout, 's')}</div>`;
  },
  panes(ed) {
    const L = ed.look || LK_DEF(), x = L.fx;
    const tile = (k, on, html, name) => `<button type="button" class="lk-tile ${on ? 'on' : ''}" data-lkt="${k}"><span class="lk-th">${html}</span><b>${name}</b></button>`;
    const fx = [['blur', LL('ضبابية', 'Blur')], ['vig', LL('إطار داكن', 'Vignette')], ['sharp', LL('حدّة', 'Sharpen')], ['grain', LL('حبيبات فيلم', 'Film grain')]];
    const an = (side) => [['none', LL('بدون', 'None')], ['fade', side === 'in' ? LL('ظهور من الأسود', 'Fade from black') : LL('اختفاء إلى الأسود', 'Fade to black')], ['white', side === 'in' ? LL('ظهور من الأبيض', 'Flash in') : LL('اختفاء إلى الأبيض', 'Flash out')]];
    return `
      <div class="ed2-pane ${ed.tab === 'color' ? '' : 'hidden'}" data-pane="color">
        <div class="ed3-card lk-card"><h4>${LL('القنوات', 'Channels')}</h4>${this.slider('r', LL('الأحمر', 'Red'), 0, 2, 0.01, L.r)}${this.slider('g', LL('الأخضر', 'Green'), 0, 2, 0.01, L.g)}${this.slider('b', LL('الأزرق', 'Blue'), 0, 2, 0.01, L.b)}</div>
        <div class="ed3-card lk-card"><h4>${LL('اللون', 'Color')}</h4>${this.slider('sat', LL('التشبّع', 'Saturation'), 0, 3, 0.01, L.sat)}${this.slider('hue', LL('درجة اللون', 'Hue'), -180, 180, 1, L.hue, '°')}${this.slider('bri', LL('السطوع', 'Brightness'), 0, 2, 0.01, L.bri)}${this.slider('con', LL('التباين', 'Contrast'), 0, 2, 0.01, L.con)}</div>
        <button class="btn sm ghost lk-reset" data-lkr="color">${LL('إعادة الألوان', 'Reset colors')}</button>
      </div>
      <div class="ed2-pane ${ed.tab === 'filt' ? '' : 'hidden'}" data-pane="filt">
        <div class="lk-grid" id="lk-fgrid">${Object.keys(LK_FILTERS).map((k) => tile('f:' + k, L.filter === k, `<i class="lk-shot" data-lkf="${k}"></i>`, LL(...LK_FNAME[k]))).join('')}</div>
      </div>
      <div class="ed2-pane ${ed.tab === 'vfx' ? '' : 'hidden'}" data-pane="vfx">
        <div class="ed3-card lk-card"><h4>${LL('المؤثرات', 'Effects')}</h4>${fx.map(([k, n]) => this.slider('fx.' + k, n, 0, 100, 1, Math.round(x[k] * 100), '%')).join('')}
          <label class="lk-sw"><span>${LL('عكس الصورة (مرآة)', 'Mirror')}</span><input type="checkbox" data-lkc="fx.mirror" ${x.mirror ? 'checked' : ''}><i></i></label></div>
        <button class="btn sm ghost lk-reset" data-lkr="vfx">${LL('إزالة المؤثرات', 'Clear effects')}</button>
      </div>
      <div class="ed2-pane ${ed.tab === 'anim' ? '' : 'hidden'}" data-pane="anim">
        <div class="lk-seg3" role="tablist"><button type="button" class="${(ed.lkSide || 'in') === 'in' ? 'on' : ''}" data-lks="in">${LL('بداية', 'In')}</button><button type="button" class="${ed.lkSide === 'out' ? 'on' : ''}" data-lks="out">${LL('نهاية', 'Out')}</button></div>
        <div class="lk-grid an" id="lk-agrid">${an(ed.lkSide || 'in').map(([k, n]) => tile('a:' + k, (ed.lkSide === 'out' ? L.aout : L.ain) === k, `<i class="lk-an an-${k} ${ed.lkSide === 'out' ? 'out' : ''}"></i>`, n)).join('')}</div>
        <div class="ed3-card lk-card">${this.slider('adur', LL('المدة', 'Duration'), 0.2, 2, 0.1, L.adur, 's')}</div>
      </div>`;
  },
  bind(ed) {
    const L = ed.look || (ed.look = LK_DEF());
    const setK = (k, v) => { if (k.startsWith('fx.')) L.fx[k.slice(3)] = v; else L[k] = v; };
    const conv = (k, v) => (k === 'vol' || k.startsWith('fx.') ? Number(v) / 100 : Number(v));
    $$('[data-elk]').forEach((r) => (r.oninput = () => { setK(r.dataset.elk, conv(r.dataset.elk, r.value)); const n = $(`[data-elkn="${r.dataset.elk}"]`); if (n) n.value = r.value; this.apply(ed); }));
    $$('[data-elkn]').forEach((n) => (n.onchange = () => { const k = n.dataset.elkn, r = $(`[data-elk="${k}"]`); const v = Math.min(Number(n.max), Math.max(Number(n.min), Number(n.value) || 0)); n.value = v; if (r) r.value = v; setK(k, conv(k, v)); this.apply(ed); }));
    $$('[data-lkc]').forEach((c) => (c.onchange = () => { setK(c.dataset.lkc, c.checked); this.apply(ed); }));
    $$('[data-lkr]').forEach((b) => (b.onclick = () => { const d = LK_DEF(); if (b.dataset.lkr === 'color') ['r', 'g', 'b', 'bri', 'con', 'sat', 'hue'].forEach((k) => (L[k] = d[k])); else L.fx = d.fx; this.refresh(ed); }));
    $$('[data-lks]').forEach((b) => (b.onclick = () => { ed.lkSide = b.dataset.lks; this.refresh(ed); }));
    $$('[data-lkt]').forEach((b) => (b.onclick = () => {
      const [kind, k] = b.dataset.lkt.split(':');
      if (kind === 'f') L.filter = k; else if ((ed.lkSide || 'in') === 'out') L.aout = k; else L.ain = k;
      $$(`[data-lkt^="${kind}:"]`).forEach((x) => x.classList.toggle('on', x === b)); this.apply(ed);
      if (kind === 'a' && k !== 'none') { const v = $('#ed-video'); if (v) { v.currentTime = (ed.lkSide === 'out') ? Math.max(ed.start, ed.end - (L.adur || 0.6) - 0.6) : ed.start; v.play().catch(() => {}); } }
    }));
    const ft = $('[data-tab="filt"]'); if (ft) ft.addEventListener('click', () => setTimeout(() => this.shots(ed), 50));
    this.ensureDom(); this.apply(ed); this.shots(ed); this.loop(ed);
  },
  /** redraw the four panes in place (keeps the rest of the editor as it is) */
  refresh(ed) {
    const host = $$('[data-pane="color"], [data-pane="filt"], [data-pane="vfx"], [data-pane="anim"]'); if (!host.length) return;
    const tmp = document.createElement('div'); tmp.innerHTML = this.panes(ed);
    host.forEach((h) => { const n = tmp.querySelector(`[data-pane="${h.dataset.pane}"]`); if (n) h.replaceWith(n); });
    const au = $('.lk-card [data-elk="vol"]'); if (au) { const c = au.closest('.lk-card'); const t2 = document.createElement('div'); t2.innerHTML = this.audioHtml(ed); c.replaceWith(t2.firstElementChild); }
    this.bind(ed);
  },
  ensureDom() {
    const st = $('#ed-stage'); if (!st || $('#lk-svg', st)) return;
    st.insertAdjacentHTML('afterbegin', `<svg id="lk-svg" width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="edlk" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0"/></filter></svg>`);
    const v = $('#ed-video', st); if (v) v.insertAdjacentHTML('afterend', '<div class="lk-vig" id="lk-vig"></div><div class="lk-grain" id="lk-grain"></div><div class="lk-fade" id="lk-fade"></div>');
  },
  apply(ed) {
    const L = ed.look; const v = $('#ed-video'); if (!v || !L) return;
    const { m, con, neg } = lkMatrix(L);
    const fm = $('#edlk feColorMatrix'); if (fm) fm.setAttribute('values', lkSvgVals(m));
    const id = m.every((r, i) => r.every((x, j) => Math.abs(x - (i === j ? 1 : 0)) < 0.002));
    const h = v.getBoundingClientRect().height || 400;
    const f = [];
    if (!id) f.push('url(#edlk)');
    if (Math.abs(con - 1) > 0.005) f.push(`contrast(${con.toFixed(3)})`);
    if (neg) f.push('invert(1)');
    if (L.fx.blur > 0.01) f.push(`blur(${(L.fx.blur * 0.008 * h).toFixed(2)}px)`);
    if (L.fx.sharp > 0.01) f.push(`contrast(${(1 + L.fx.sharp * 0.06).toFixed(3)})`);
    v.style.filter = f.join(' ');
    v.style.scale = L.fx.mirror ? '-1 1' : '';
    const vg = $('#lk-vig'); if (vg) vg.style.opacity = String(Math.min(1, L.fx.vig * 1.1));
    const gr = $('#lk-grain'); if (gr) gr.style.opacity = String(L.fx.grain * 0.45);
  },
  /** small pictures of the current frame in each filter, like a phone's photo filters */
  shots(ed) {
    const v = $('#ed-video'); const cells = $$('.lk-shot'); if (!v || !cells.length) return;
    const draw = () => {
      let url = '';
      try { const c = document.createElement('canvas'); c.width = 160; c.height = 90; c.getContext('2d').drawImage(v, 0, 0, 160, 90); url = c.toDataURL('image/jpeg', 0.7); } catch {}
      if (!url && ed.clip && ed.clip.thumbUrl) url = ed.clip.thumbUrl; // the picture can't be read from the player: the clip's own thumbnail
      if (!url) return;
      const svgs = []; cells.forEach((el) => {
        const k = el.dataset.lkf, { m, con, neg } = lkMatrix({ filter: k });
        svgs.push(`<filter id="lkp-${k}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${lkSvgVals(m)}"/></filter>`);
        el.style.backgroundImage = `url("${url}")`;
        el.style.filter = `url(#lkp-${k})${Math.abs(con - 1) > 0.005 ? ` contrast(${con})` : ''}${neg ? ' invert(1)' : ''}`;
      });
      let s = $('#lk-psvg'); if (!s) { s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.id = 'lk-psvg'; s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.style.position = 'absolute'; document.body.appendChild(s); }
      s.innerHTML = svgs.join('');
    };
    if (v.readyState >= 2) draw(); else v.addEventListener('loadeddata', draw, { once: true });
  },
  /** the fades drawn over the picture while it plays */
  loop(ed) {
    cancelAnimationFrame(this.raf);
    const step = () => {
      const v = $('#ed-video'), f = $('#lk-fade'), L = ed.look;
      if (!v || !f || S.view !== 'editor' || !L) return;
      const d = Math.max(0.15, Number(L.adur) || 0.6), t = v.currentTime - (ed.start || 0), T = (ed.end || v.duration || 0) - (ed.start || 0);
      let a = 0, col = '#000';
      if (L.ain !== 'none' && t < d) { a = 1 - Math.max(0, t) / d; col = L.ain === 'white' ? '#fff' : '#000'; }
      if (L.aout !== 'none' && t > T - d) { const b = Math.min(1, (t - (T - d)) / d); if (b > a) { a = b; col = L.aout === 'white' ? '#fff' : '#000'; } }
      f.style.background = col; f.style.opacity = a.toFixed(3);
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  },
};
