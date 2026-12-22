// Qumrh 1.4.4 — the editor's right-hand panels: General (position), Audio (volume, fades, clean-up), Color, Filters, Effects,
// Animation. The preview uses exactly the maths of the export (lookmath.js, shared with library.js): one colour matrix and one
// tone curve drawn with an SVG filter in sRGB, then contrast, blur, pixels, colour split and glow; vignette, grain and bars
// drawn over the picture; zoom / move / turn / flip as the player's own position.
/* global LookMath */
const LK_FILTERS = LookMath.FILTERS;
const LK_FNAME = { normal: ['عادي', 'Normal'], grayscale: ['رمادي', 'Grayscale'], sepia: ['قديم', 'Sepia'], invert: ['معكوس', 'Invert'], warm: ['دافئ', 'Warm'], cold: ['بارد', 'Cold'], vibrant: ['حيوي', 'Vibrant'], dramatic: ['درامي', 'Dramatic'], bright: ['مشرق', 'Bright'], faded: ['باهت', 'Faded'], noir: ['نوار', 'Noir'], bluehour: ['الساعة الزرقاء', 'Blue hour'], golden: ['ذهبي', 'Golden'], matrix: ['ماتريكس', 'Matrix'], vintage: ['عتيق', 'Vintage'], cyber: ['سايبر', 'Cyber'], teal: ['فيروزي وبرتقالي', 'Teal & orange'], pastel: ['باستيل', 'Pastel'], sunset: ['غروب', 'Sunset'], frost: ['صقيع', 'Frost'], bronze: ['برونزي', 'Bronze'], punchy: ['قوي', 'Punchy'] };
const LL = (ar, en) => (S.settings.language === 'en' ? en : ar);
const lkSvgVals = (m) => `${m[0][0]} ${m[0][1]} ${m[0][2]} 0 0 ${m[1][0]} ${m[1][1]} ${m[1][2]} 0 0 ${m[2][0]} ${m[2][1]} ${m[2][2]} 0 0 0 0 0 1 0`;
const LK_DEF = () => ({
  r: 1, g: 1, b: 1, bri: 1, con: 1, sat: 1, hue: 0, exp: 0, temp: 0, tint: 0, hi: 0, sh: 0, fade: 0, gam: 1, filter: 'normal', fint: 1,
  fx: { blur: 0, vig: 0, sharp: 0, grain: 0, pix: 0, rgb: 0, glow: 0, bars: 0 }, tf: { z: 1, x: 0, y: 0, rot: 0, fh: false, fv: false },
  ain: 'none', aout: 'none', adur: 0.6, adur2: 0.6, vol: 1, afin: 0, afout: 0, au: { nr: 0, voice: false, bass: 0, treble: 0, echo: 0, norm: false, voicefx: '' },
});
// sliders shown in % (stored as 0..1 or as a factor)
const LK_PCT = new Set(['vol', 'fint', 'tf.z', 'tf.x', 'tf.y', 'au.nr', 'au.echo', 'fx.blur', 'fx.vig', 'fx.sharp', 'fx.grain', 'fx.pix', 'fx.rgb', 'fx.glow', 'fx.bars']);
const LK_ICONS = {
  color: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5 6h14M5 12h14M5 18h14"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="8" cy="18" r="2" fill="currentColor"/></svg>',
  filt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="9" cy="10" r="5"/><circle cx="15" cy="10" r="5"/><circle cx="12" cy="15" r="5"/></svg>',
  vfx: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z"/><path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>',
  anim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M13 5l6 7-6 7"/><path d="M5 9h6M3 13h8M6 17h5"/></svg>',
};
const lkGet = (L, k) => (k.includes('.') ? (L[k.split('.')[0]] || {})[k.split('.')[1]] : L[k]);
const lkSet = (L, k, v) => { if (k.includes('.')) { const [a, b] = k.split('.'); L[a] = L[a] || {}; L[a][b] = v; } else L[k] = v; };

const EdLook = {
  reset(ed) { ed.look = LK_DEF(); },
  tabs() { return [['color', LK_ICONS.color, LL('الألوان', 'Color')], ['filt', LK_ICONS.filt, LL('الفلاتر', 'Filters')], ['vfx', LK_ICONS.vfx, LL('المؤثرات', 'Effects')], ['anim', LK_ICONS.anim, LL('الحركة', 'Animation')]]; },
  /** what goes to the export (null when nothing was changed) */
  out(ed) { const L = ed.look; if (!L) return null; return JSON.stringify(L) === JSON.stringify(LK_DEF()) ? null : JSON.parse(JSON.stringify(L)); },
  slider(k, label, min, max, step, val, unit = '') { return `<div class="lk-sl"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-elk="${k}"><input class="lk-num" type="number" min="${min}" max="${max}" step="${step}" value="${val}" data-elkn="${k}">${unit ? `<em>${unit}</em>` : ''}</div>`; },
  sl(L, k, label, min, max, step, unit = '') { const v = lkGet(L, k); return this.slider(k, label, min, max, step, LK_PCT.has(k) ? Math.round(v * 100) : v, unit || (LK_PCT.has(k) ? '%' : '')); },
  tog(L, k, label) { return `<label class="lk-sw"><span>${label}</span><input type="checkbox" data-lkc="${k}" ${lkGet(L, k) ? 'checked' : ''}><i></i></label>`; },
  card(title, body, reset) { return `<div class="ed3-card lk-card"><h4>${title}${reset ? `<button type="button" class="lk-r1" data-lkr="${reset}" title="${LL('إعادة', 'Reset')}">↺</button>` : ''}</h4>${body}</div>`; },
  /** General: where the picture sits (zoom, move, turn, flip) */
  genHtml(ed) {
    const L = ed.look || LK_DEF();
    return this.card(LL('مكان الصورة', 'Position'), `${this.sl(L, 'tf.z', LL('التكبير', 'Zoom'), 20, 300, 1)}${this.sl(L, 'tf.x', LL('يمين / يسار', 'Move X'), -100, 100, 1)}${this.sl(L, 'tf.y', LL('أعلى / أسفل', 'Move Y'), -100, 100, 1)}${this.sl(L, 'tf.rot', LL('الدوران', 'Rotate'), -180, 180, 1, '°')}
      <div class="lk-row2">${this.tog(L, 'tf.fh', LL('قلب أفقي', 'Flip ↔'))}${this.tog(L, 'tf.fv', LL('قلب رأسي', 'Flip ↕'))}</div>
      <div class="lk-quick">${[[0, LL('0°', '0°')], [90, '90°'], [180, '180°'], [-90, '-90°']].map(([a, n]) => `<button type="button" data-lkrot="${a}">${n}</button>`).join('')}</div>`, 'tf')
      + this.card(LL('حركة الكاميرا', 'Camera motion'), `<div class="ol-chips"><button type="button" class="ol-chip kf-add" data-tkfadd>◆ ${LL('أضف نقطة هنا', 'Add a key here')}</button>${(L.tf.kf || []).length ? `<button type="button" class="ol-chip" data-tkfclr>${LL('امسح الحركة', 'Clear motion')}</button>` : ''}</div>
        ${(L.tf.kf || []).length ? `<div class="kf-list">${L.tf.kf.map((k, i) => `<span class="kf-chip"><button type="button" data-tkfgo="${i}" class="num" dir="ltr">◆ ${fmtTime(k.t)}<small>.${String(Math.floor((k.t % 1) * 10))}</small></button><button type="button" data-tkfdel="${i}">✕</button></span>`).join('')}</div>` : ''}
        <p class="hint lk-hint">${LL('مثال: نقطة عند البداية بتكبير 100%، ثم اذهب لوقت آخر واجعل التكبير 180% وحرّك المكان: الصورة تقترب بسلاسة. (أثناء الحركة يكون التكبير 100% أو أكثر)', 'Example: a key at the start at 100% zoom, then go to another moment, set 180% and move it: the picture glides in. (Zoom is 100% or more while it moves.)')}</p>`);
  },
  audioHtml(ed) {
    const L = ed.look || LK_DEF();
    return this.card(LL('الصوت', 'Audio'), `${this.sl(L, 'vol', LL('مستوى الصوت', 'Volume'), 0, 200, 1)}${this.sl(L, 'afin', LL('ظهور تدريجي', 'Fade in'), 0, 5, 0.1, 's')}${this.sl(L, 'afout', LL('اختفاء تدريجي', 'Fade out'), 0, 5, 0.1, 's')}`)
      + this.card(LL('تغيير الصوت', 'Voice changer'), `<div class="ol-chips">${[['', LL('بدون', 'None')], ['deep', LL('صوت عميق', 'Deep')], ['high', LL('صوت رفيع', 'High')], ['robot', LL('روبوت', 'Robot')], ['radio', LL('لاسلكي', 'Radio')], ['cave', LL('كهف', 'Cave')], ['alien', LL('فضائي', 'Alien')]].map(([k, n]) => `<button type="button" class="ol-chip ${(L.au.voicefx || '') === k ? 'on' : ''}" data-lkv="${k}">${n}</button>`).join('')}</div>
        <p class="hint lk-hint">${LL('يتغيّر صوت الميكروفون فقط إذا كان مسجّلًا في مسار منفصل، وإلا يتغيّر الصوت كله. تسمعه في الفيديو المحفوظ.', 'Only the microphone changes when it was recorded on its own track, otherwise the whole sound. You hear it in the saved video.')}</p>`)
      + this.card(LL('تحسين الصوت', 'Enhance'), `${this.sl(L, 'au.nr', LL('إزالة الضوضاء', 'Noise reduction'), 0, 100, 1)}${this.tog(L, 'au.voice', LL('توضيح الصوت البشري', 'Voice boost'))}${this.sl(L, 'au.bass', LL('الجهير (باس)', 'Bass'), -12, 12, 0.5, 'dB')}${this.sl(L, 'au.treble', LL('الحدّة (تريبل)', 'Treble'), -12, 12, 0.5, 'dB')}${this.sl(L, 'au.echo', LL('صدى', 'Echo'), 0, 100, 1)}${this.tog(L, 'au.norm', LL('توحيد مستوى الصوت', 'Even out loudness'))}
        <p class="hint lk-hint">${LL('التحسين يظهر في الفيديو المحفوظ.', 'You hear the clean-up in the saved video.')}</p>`, 'au');
  },
  panes(ed) {
    const L = ed.look || LK_DEF(), side = ed.lkSide || 'in';
    const tile = (k, on, html, name) => `<button type="button" class="lk-tile ${on ? 'on' : ''}" data-lkt="${k}"><span class="lk-th">${html}</span><b>${name}</b></button>`;
    const an = [['none', LL('بدون', 'None')], ['fade', side === 'in' ? LL('من الأسود', 'From black') : LL('إلى الأسود', 'To black')], ['white', side === 'in' ? LL('من الأبيض', 'From white') : LL('إلى الأبيض', 'To white')], ['zoom', side === 'in' ? LL('تكبير للداخل', 'Zoom in') : LL('تكبير للخارج', 'Zoom out')], ['blur', side === 'in' ? LL('من الضبابية', 'Unblur') : LL('إلى الضبابية', 'Blur out')]];
    return `
      <div class="ed2-pane ${ed.tab === 'color' ? '' : 'hidden'}" data-pane="color">
        ${this.card(LL('الإضاءة', 'Light'), `${this.sl(L, 'exp', LL('التعريض', 'Exposure'), -2, 2, 0.05, 'EV')}${this.sl(L, 'bri', LL('السطوع', 'Brightness'), 0, 2, 0.01)}${this.sl(L, 'con', LL('التباين', 'Contrast'), 0, 2, 0.01)}${this.sl(L, 'hi', LL('الإضاءات العالية', 'Highlights'), -100, 100, 1)}${this.sl(L, 'sh', LL('الظلال', 'Shadows'), -100, 100, 1)}${this.sl(L, 'gam', LL('جاما', 'Gamma'), 0.3, 2.5, 0.01)}${this.sl(L, 'fade', LL('بهتان الأسود', 'Fade'), 0, 100, 1)}`)}
        ${this.card(LL('اللون', 'Color'), `${this.sl(L, 'temp', LL('الحرارة', 'Temperature'), -100, 100, 1)}${this.sl(L, 'tint', LL('الصبغة', 'Tint'), -100, 100, 1)}${this.sl(L, 'sat', LL('التشبّع', 'Saturation'), 0, 3, 0.01)}${this.sl(L, 'hue', LL('درجة اللون', 'Hue'), -180, 180, 1, '°')}`)}
        ${this.card(LL('القنوات', 'Channels'), `${this.sl(L, 'r', LL('الأحمر', 'Red'), 0, 2, 0.01)}${this.sl(L, 'g', LL('الأخضر', 'Green'), 0, 2, 0.01)}${this.sl(L, 'b', LL('الأزرق', 'Blue'), 0, 2, 0.01)}`)}
        <button class="btn sm ghost lk-reset" data-lkr="color">${LL('إعادة الألوان', 'Reset colors')}</button>
      </div>
      <div class="ed2-pane ${ed.tab === 'filt' ? '' : 'hidden'}" data-pane="filt">
        <div class="ed3-card lk-card ${L.filter === 'normal' ? 'lk-dim' : ''}" id="lk-fint">${this.sl(L, 'fint', LL('قوة الفلتر', 'Strength'), 0, 100, 1)}</div>
        <div class="lk-grid" id="lk-fgrid">${Object.keys(LK_FILTERS).map((k) => tile('f:' + k, L.filter === k, `<i class="lk-shot" data-lkf="${k}"></i>`, LL(...LK_FNAME[k]))).join('')}</div>
      </div>
      <div class="ed2-pane ${ed.tab === 'vfx' ? '' : 'hidden'}" data-pane="vfx">
        ${this.card(LL('الوضوح', 'Detail'), `${this.sl(L, 'fx.blur', LL('ضبابية', 'Blur'), 0, 100, 1)}${this.sl(L, 'fx.sharp', LL('حدّة', 'Sharpen'), 0, 100, 1)}${this.sl(L, 'fx.pix', LL('بكسلة', 'Pixelate'), 0, 100, 1)}`)}
        ${this.card(LL('الضوء واللون', 'Light & colour'), `${this.sl(L, 'fx.glow', LL('توهّج', 'Glow'), 0, 100, 1)}${this.sl(L, 'fx.rgb', LL('انفصال الألوان', 'RGB split'), 0, 100, 1)}`)}
        ${this.card(LL('إطار السينما', 'Film look'), `${this.sl(L, 'fx.vig', LL('إطار داكن', 'Vignette'), 0, 100, 1)}${this.sl(L, 'fx.grain', LL('حبيبات فيلم', 'Film grain'), 0, 100, 1)}${this.sl(L, 'fx.bars', LL('أشرطة سينمائية', 'Cinema bars'), 0, 100, 1)}`)}
        <button class="btn sm ghost lk-reset" data-lkr="vfx">${LL('إزالة المؤثرات', 'Clear effects')}</button>
      </div>
      <div class="ed2-pane ${ed.tab === 'anim' ? '' : 'hidden'}" data-pane="anim">
        <div class="lk-seg3" role="tablist"><button type="button" class="${side === 'in' ? 'on' : ''}" data-lks="in">${LL('بداية الفيديو', 'In')}</button><button type="button" class="${side === 'out' ? 'on' : ''}" data-lks="out">${LL('نهاية الفيديو', 'Out')}</button></div>
        <div class="lk-grid an" id="lk-agrid">${an.map(([k, n]) => tile('a:' + k, (side === 'out' ? L.aout : L.ain) === k, `<i class="lk-an an-${k} ${side === 'out' ? 'out' : ''}"></i>`, n)).join('')}</div>
        ${this.card('', side === 'out' ? this.sl(L, 'adur2', LL('المدة', 'Duration'), 0.2, 3, 0.1, 's') : this.sl(L, 'adur', LL('المدة', 'Duration'), 0.2, 3, 0.1, 's'))}
        <p class="hint lk-hint">${LL('لحركة النصوص والعناصر: اخترها من لوحة النص أو العناصر.', 'For text and element animation, pick it in the Text or Elements panel.')}</p>
      </div>`;
  },
  bind(ed) {
    const L = ed.look || (ed.look = LK_DEF());
    const conv = (k, v) => (LK_PCT.has(k) ? Number(v) / 100 : Number(v));
    const tkf = (k) => /^tf\.[zxy]$/.test(k) && L.tf.kf && L.tf.kf.length;
    $$('[data-elk]').forEach((r) => (r.oninput = () => { if (tkf(r.dataset.elk)) this.tfSync(L); lkSet(L, r.dataset.elk, conv(r.dataset.elk, r.value)); if (tkf(r.dataset.elk)) this.tfKey(L); const n = $(`[data-elkn="${r.dataset.elk}"]`); if (n) n.value = r.value; this.apply(ed); }));
    $$('[data-elkn]').forEach((n) => (n.onchange = () => { const k = n.dataset.elkn, r = $(`[data-elk="${k}"]`); const v = Math.min(Number(n.max), Math.max(Number(n.min), Number(n.value) || 0)); n.value = v; if (r) r.value = v; lkSet(L, k, conv(k, v)); this.apply(ed); }));
    $$('[data-lkc]').forEach((c) => (c.onchange = () => { lkSet(L, c.dataset.lkc, c.checked); this.apply(ed); }));
    $$('[data-lkrot]').forEach((b) => (b.onclick = () => { L.tf.rot = Number(b.dataset.lkrot); this.refresh(ed); }));
    $$('[data-lkv]').forEach((b) => (b.onclick = () => { L.au.voicefx = b.dataset.lkv; $$('[data-lkv]').forEach((x) => x.classList.toggle('on', x === b)); }));
    const ta = $('[data-tkfadd]'); if (ta) ta.onclick = () => { this.tfSync(L); this.tfKey(L); this.refresh(ed); };
    const tc = $('[data-tkfclr]'); if (tc) tc.onclick = () => { this.tfSync(L); delete L.tf.kf; this.refresh(ed); };
    $$('[data-tkfgo]').forEach((b) => (b.onclick = () => { const k = L.tf.kf[Number(b.dataset.tkfgo)], v = $('#ed-video'); if (k && v) { v.pause(); v.currentTime = k.t; setTimeout(() => this.refresh(ed), 80); } }));
    $$('[data-tkfdel]').forEach((b) => (b.onclick = () => { L.tf.kf.splice(Number(b.dataset.tkfdel), 1); if (!L.tf.kf.length) delete L.tf.kf; this.refresh(ed); }));
    $$('[data-lkr]').forEach((b) => (b.onclick = () => {
      const d = LK_DEF(), w = b.dataset.lkr;
      if (w === 'color') ['r', 'g', 'b', 'bri', 'con', 'sat', 'hue', 'exp', 'temp', 'tint', 'hi', 'sh', 'fade', 'gam'].forEach((k) => (L[k] = d[k]));
      else if (w === 'vfx') L.fx = d.fx; else if (w === 'tf') L.tf = d.tf; else if (w === 'au') L.au = d.au;
      this.refresh(ed);
    }));
    $$('[data-lks]').forEach((b) => (b.onclick = () => { ed.lkSide = b.dataset.lks; this.refresh(ed); }));
    $$('[data-lkt]').forEach((b) => (b.onclick = () => {
      const [kind, k] = b.dataset.lkt.split(':');
      if (kind === 'f') { L.filter = k; if (k !== 'normal' && L.fint < 0.05) L.fint = 1; const fi = $('#lk-fint'); if (fi) fi.classList.toggle('lk-dim', k === 'normal'); } else if ((ed.lkSide || 'in') === 'out') L.aout = k; else L.ain = k;
      $$(`[data-lkt^="${kind}:"]`).forEach((x) => x.classList.toggle('on', x === b)); this.apply(ed);
      if (kind === 'a' && k !== 'none') { const v = $('#ed-video'); if (v) { v.currentTime = (ed.lkSide === 'out') ? Math.max(ed.start, ed.end - (L.adur2 || 0.6) - 0.6) : ed.start; v.play().catch(() => {}); } }
    }));
    const ft = $('[data-tab="filt"]'); if (ft && !ft._lk) { ft._lk = 1; ft.addEventListener('click', () => setTimeout(() => this.shots(ed), 50)); }
    this.ensureDom(); this.apply(ed); this.shots(ed); this.loop(ed);
  },
  /** the camera's keys: zoom (1× and more while it moves), place */
  tfAt(L, t) { const K = L.tf.kf; const z = Math.max(1, LookMath.kfAt(K, t, 'z', 1)), lim = z - 1; return { z, x: Math.max(-lim, Math.min(lim, LookMath.kfAt(K, t, 'x', 0))), y: Math.max(-lim, Math.min(lim, LookMath.kfAt(K, t, 'y', 0))) }; },
  tfSync(L) { if (!L.tf.kf || !L.tf.kf.length) return; const v = $('#ed-video'), p = this.tfAt(L, v ? v.currentTime : 0); L.tf.z = p.z; L.tf.x = p.x; L.tf.y = p.y; },
  tfKey(L) {
    const v = $('#ed-video'), t = v ? +v.currentTime.toFixed(3) : 0; L.tf.kf = L.tf.kf || [];
    const k = { t, z: Math.max(1, L.tf.z || 1), x: L.tf.x || 0, y: L.tf.y || 0 }, i = L.tf.kf.findIndex((q) => Math.abs(q.t - t) < 0.06);
    if (i >= 0) L.tf.kf[i] = k; else L.tf.kf.push(k); L.tf.kf.sort((a, b) => a.t - b.t);
  },
  /** redraw the panels in place (keeps the rest of the editor as it is) */
  refresh(ed) {
    if (ed.look && ed.look.tf) this.tfSync(ed.look);
    const tmp = document.createElement('div'); tmp.innerHTML = this.panes(ed);
    $$('[data-pane="color"], [data-pane="filt"], [data-pane="vfx"], [data-pane="anim"]').forEach((h) => { const n = tmp.querySelector(`[data-pane="${h.dataset.pane}"]`); if (n) h.replaceWith(n); });
    const swap = (sel, html) => { const host = $(sel); if (!host) return; host.innerHTML = html; };
    swap('#lk-gen', this.genHtml(ed)); swap('#lk-audio', this.audioHtml(ed));
    this.bind(ed);
  },
  ensureDom() {
    const st = $('#ed-stage'); if (!st || $('#lk-svg', st)) return;
    st.insertAdjacentHTML('afterbegin', `<svg id="lk-svg" width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="edlk" color-interpolation-filters="sRGB"></filter><filter id="edlk2" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"></filter><filter id="edlk3" color-interpolation-filters="sRGB"></filter></svg>`);
    const v = $('#ed-video', st); if (v) v.insertAdjacentHTML('afterend', '<div class="lk-vig" id="lk-vig"></div><div class="lk-grain" id="lk-grain"></div><div class="lk-bars" id="lk-bars"><i></i><i></i></div><canvas class="lk-trc" id="lk-trc"></canvas><div class="lk-fade" id="lk-fade"></div><div class="lk-flash" id="lk-flash"></div>');
  },
  /** colour split as SVG (red one way, blue the other) — the same as ffmpeg rgbashift */
  rgbSvg(inp, d, res) {
    return `<feColorMatrix in="${inp}" type="matrix" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="${res}r"/><feOffset in="${res}r" dx="${-d}" result="${res}ro"/>
      <feColorMatrix in="${inp}" type="matrix" values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0" result="${res}g"/>
      <feColorMatrix in="${inp}" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" result="${res}b"/><feOffset in="${res}b" dx="${d}" result="${res}bo"/>
      <feComposite in="${res}ro" in2="${res}g" operator="arithmetic" k2="1" k3="1" result="${res}rg"/><feComposite in="${res}rg" in2="${res}bo" operator="arithmetic" k2="1" k3="1" result="${res}"/>`;
  },
  apply(ed) {
    const L = ed.look; const v = $('#ed-video'); if (!v || !L) return;
    const { m, con } = LookMath.matrix(L), id = LookMath.isId(m), cv = LookMath.curveActive(L);
    const f1 = $('#edlk');
    if (f1) f1.innerHTML = (id ? '' : `<feColorMatrix type="matrix" values="${lkSvgVals(m)}"/>`) + (cv ? (() => { const tv = LookMath.curvePts(L, 17).map(([, y]) => y.toFixed(4)).join(' '); return `<feComponentTransfer><feFuncR type="table" tableValues="${tv}"/><feFuncG type="table" tableValues="${tv}"/><feFuncB type="table" tableValues="${tv}"/></feComponentTransfer>`; })() : '');
    const vh = v.offsetHeight || 400, vw = v.offsetWidth || 700, H = (ed.info && ed.info.height) || 1080, px = vh / H, x = L.fx;
    // pixels, colour split and glow (in the player's own pixels)
    let f2 = '', last = 'SourceGraphic';
    if (x.pix > 0.01) { const n = Math.max(2, Math.round((2 + x.pix * 38) * H / 1080 * px)), h = Math.floor(n / 2); f2 += `<feFlood x="${h}" y="${h}" width="1" height="1"/><feComposite width="${n}" height="${n}"/><feTile result="pt"/><feComposite in="SourceGraphic" in2="pt" operator="in"/><feMorphology operator="dilate" radius="${h}" result="px"/>`; last = 'px'; }
    if (x.rgb > 0.01) { const d = Math.max(1, Math.round(x.rgb * 14 * H / 1080)) * px; f2 += this.rgbSvg(last, d.toFixed(2), 'rgb'); last = 'rgb'; }
    if (x.glow > 0.01) { const k = Math.min(1, x.glow); f2 += `<feGaussianBlur in="${last}" stdDeviation="${(0.02 * vh).toFixed(2)}" result="gb"/><feComposite in="${last}" in2="gb" operator="arithmetic" k1="${-k}" k2="1" k3="${k}" k4="0"/>`; }
    const fe2 = $('#edlk2'); if (fe2) fe2.innerHTML = f2;
    const f = [];
    if (!id || cv) f.push('url(#edlk)');
    if (Math.abs(con - 1) > 0.005) f.push(`contrast(${con.toFixed(3)})`);
    if (x.blur > 0.01) f.push(`blur(${(x.blur * 0.008 * vh).toFixed(2)}px)`);
    if (x.sharp > 0.01) f.push(`contrast(${(1 + x.sharp * 0.06).toFixed(3)})`);
    if (f2) f.push('url(#edlk2)');
    const tf = L.tf || {};
    this._base = { filter: f.join(' '), tx: (tf.x || 0) * vw / 2, ty: (tf.y || 0) * vh / 2, rot: tf.rot || 0, sx: (tf.fh || x.mirror ? -1 : 1) * (tf.z || 1), sy: (tf.fv ? -1 : 1) * (tf.z || 1), vh };
    const vg = $('#lk-vig'); if (vg) vg.style.opacity = String(Math.min(1, x.vig * 1.1));
    const gr = $('#lk-grain'); if (gr) gr.style.opacity = String(x.grain * 0.45);
    const bars = $('#lk-bars'); if (bars) bars.style.setProperty('--bh', (x.bars * 15).toFixed(2) + '%');
    this.frame(ed, true);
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
        const k = el.dataset.lkf, { m, con, neg } = LookMath.matrix({ filter: k });
        svgs.push(`<filter id="lkp-${k}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${lkSvgVals(m)}"/></filter>`);
        el.style.backgroundImage = `url("${url}")`;
        el.style.filter = `url(#lkp-${k})${Math.abs(con - 1) > 0.005 ? ` contrast(${con})` : ''}${neg ? ` invert(${neg})` : ''}`;
      });
      let s = $('#lk-psvg'); if (!s) { s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.id = 'lk-psvg'; s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.style.position = 'absolute'; document.body.appendChild(s); }
      s.innerHTML = svgs.join('');
    };
    if (v.readyState >= 2) draw(); else v.addEventListener('loadeddata', draw, { once: true });
  },
  /** the moving parts of the preview, every frame: the clip's way in / out, the short effects, the joins, the music */
  frame(ed, force) {
    const v = $('#ed-video'), L = ed.look, b = this._base; if (!v || !L || !b) return;
    const t = v.currentTime, T0 = ed.start || 0, T1 = ed.end || v.duration || 0, din = Math.max(0.15, Number(L.adur) || 0.6), dout = Math.max(0.15, Number(L.adur2) || 0.6);
    const pin = L.ain !== 'none' && t - T0 < din ? 1 - Math.max(0, t - T0) / din : 0, pout = L.aout !== 'none' && t > T1 - dout ? Math.min(1, (t - (T1 - dout)) / dout) : 0;
    let fadeA = 0, fadeC = '#000', zk = 1, blurK = 0;
    if (pin > 0) { if (L.ain === 'fade' || L.ain === 'white') { fadeA = pin; fadeC = L.ain === 'white' ? '#fff' : '#000'; } if (L.ain === 'zoom') zk += 0.3 * pin * pin; if (L.ain === 'blur') blurK = Math.max(blurK, pin); }
    if (pout > 0) { if ((L.aout === 'fade' || L.aout === 'white') && pout > fadeA) { fadeA = pout; fadeC = L.aout === 'white' ? '#fff' : '#000'; } if (L.aout === 'zoom') zk += 0.3 * pout * pout; if (L.aout === 'blur') blurK = Math.max(blurK, pout); }
    // short effects at their time (VFX panel)
    const extra = []; let jx = 0, jy = 0, flash = 0, shZ = 0, glitch = 0;
    for (const x of ed.tfx || []) {
      if (t < x.from || t > x.to) continue;
      const k = Math.max(0.1, Math.min(1, Number(x.k) || 0.6));
      if (x.kind === 'bw') extra.push('grayscale(1)');
      else if (x.kind === 'invert') extra.push('invert(1)');
      else if (x.kind === 'blur') extra.push(`blur(${(k * 0.02 * b.vh).toFixed(1)}px)`);
      else if (x.kind === 'flash') flash = Math.max(flash, k * (1 - (t - x.from) / Math.max(0.05, x.to - x.from)));
      else if (x.kind === 'shake') { shZ = Math.max(shZ, 0.08 * k); const w = v.offsetWidth || 700; jx += w * 0.03 * k * Math.sin(t * 57); jy += b.vh * 0.03 * k * Math.cos(t * 43); }
      else if (x.kind === 'glitch') glitch = Math.max(glitch, k);
    }
    if (glitch) { const H = (ed.info && ed.info.height) || 1080, d = Math.max(2, Math.round(glitch * 18 * H / 1080)) * b.vh / H; const f3 = $('#edlk3'); if (f3) f3.innerHTML = this.rgbSvg('SourceGraphic', (-d).toFixed(2), 'g'); extra.push('url(#edlk3)'); }
    if (blurK > 0) extra.push(`blur(${(blurK * 0.03 * b.vh).toFixed(1)}px)`);
    const filter = [b.filter, ...extra].filter(Boolean).join(' ');
    let bsx = b.sx, bsy = b.sy, btx = b.tx, bty = b.ty;
    if (L.tf && L.tf.kf && L.tf.kf.length) { const p = this.tfAt(L, t), fx = Math.sign(b.sx) || 1, fy = Math.sign(b.sy) || 1; bsx = fx * p.z; bsy = fy * p.z; btx = p.x * (v.offsetWidth || 700) / 2; bty = p.y * b.vh / 2; }
    const z = zk * (1 + shZ), scale = `${(bsx * z).toFixed(4)} ${(bsy * z).toFixed(4)}`, tr = `${(btx + jx).toFixed(1)}px ${(bty + jy).toFixed(1)}px`, rot = `${b.rot}deg`;
    if (force || v.style.filter !== filter) v.style.filter = filter;
    if (v.style.scale !== scale) v.style.scale = scale === '1.0000 1.0000' ? '' : scale;
    if (v.style.translate !== tr) v.style.translate = tr === '0.0px 0.0px' ? '' : tr;
    if (v.style.rotate !== rot) v.style.rotate = b.rot ? rot : '';
    const fd = $('#lk-fade'); if (fd) { fd.style.background = fadeC; fd.style.opacity = fadeA.toFixed(3); }
    const fl = $('#lk-flash'); if (fl) fl.style.opacity = Math.min(1, flash * 0.85).toFixed(3);
    if (typeof EdVfx !== 'undefined') EdVfx.frame(ed, v);
    if (typeof EdCaps !== 'undefined') EdCaps.frame(ed, false);
    if (typeof EdKeys !== 'undefined' && ed.keys) EdKeys.frame(ed, false);
  },
  loop(ed) {
    cancelAnimationFrame(this.raf);
    const step = () => { if (!$('#ed-video') || S.view !== 'editor' || !ed.look) { if (typeof EdVfx !== 'undefined') EdVfx.stopMusic(); return; } this.frame(ed, false); this.raf = requestAnimationFrame(step); };
    this.raf = requestAnimationFrame(step);
  },
};
