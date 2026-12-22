// Qumrh 1.4.7 — the keys pressed, on the video: keyboard and mouse, or the controller. The presses are kept with the clip while
// playing (Settings → Capture, off until it is turned on; src/inputs.js). The same drawing is used on the player and in the
// saved video, one picture for each moment something changes.
/* global S, $, $$, esc, LL, call, flash, t, saveSettings */
const EdKeys = {
  // where each key sits, in key sizes: name → [x, y, width, label]
  FULL: { w: 9.2, h: 5, k: { 1: [1.5, 0, 1], 2: [2.5, 0, 1], 3: [3.5, 0, 1], 4: [4.5, 0, 1], 5: [5.5, 0, 1], Tab: [0, 1, 1.5], Q: [1.5, 1, 1], W: [2.5, 1, 1], E: [3.5, 1, 1], R: [4.5, 1, 1], A: [1.5, 2, 1], S: [2.5, 2, 1], D: [3.5, 2, 1], F: [4.5, 2, 1], G: [5.5, 2, 1],
    Shift: [0, 3, 1.5], Z: [1.5, 3, 1], X: [2.5, 3, 1], C: [3.5, 3, 1], V: [4.5, 3, 1], Ctrl: [0, 4, 1.5], Alt: [1.5, 4, 1], Space: [2.5, 4, 4] }, m: [7, 1.2] },
  BASIC: { w: 6.7, h: 4, k: { Q: [0, 0, 1], W: [1, 0, 1], E: [2, 0, 1], R: [3, 0, 1], A: [0, 1, 1], S: [1, 1, 1], D: [2, 1, 1], F: [3, 1, 1], Shift: [0, 2, 2], C: [2, 2, 1], V: [3, 2, 1], Ctrl: [0, 3, 1.5], Space: [1.5, 3, 2.5] }, m: [4.5, 0.5] },
  PAD: { w: 8, h: 4.8 },
  COLORS: ['#ffc93c', '#ff5b3a', '#3dd68c', '#4aa8ff', '#c26bff', '#ffffff'],
  reset(ed) {
    let p = {}; try { p = JSON.parse(localStorage.getItem('edkeys') || '{}'); } catch {}
    ed.kb = { on: true, set: 'basic', look: 'dark', color: '#ffc93c', size: 1, op: 1, x: 0.02, y: 0.97, only: false, ...p }; ed.keys = null; ed._kst = null; this._c = new Map();
  },
  keep(ed) { try { localStorage.setItem('edkeys', JSON.stringify(ed.kb)); } catch {} ed._kst = null; this._c = new Map(); this.frame(ed, true); },
  async load(ed, clip) { if (!clip || !clip.keys) return; const ev = await call('lib:keys', clip.name).catch(() => null); if (ed.clip !== clip) return; ed.keys = ev && ev.length ? ev : null; this.draw(ed); this.frame(ed, true); },
  isPad: (ed) => { let p = 0, k = 0; for (const [, n, v] of ed.keys || []) if (v) (/^[ps][A-Z]/.test(n) ? p++ : k++); return p > k; },
  /** what is held from when to when: [{ s, e, on: [names] }] in seconds of the clip. A very quick tap stays lit long enough to be seen. */
  states(ed) {
    if (ed._kst) return ed._kst; const pad = this.isPad(ed), ok = pad ? (n) => /^[ps][A-Z]/.test(n) : (n) => (ed.kb.set === 'full' ? this.FULL : this.BASIC).k[n] || /^M[LRM45]$/.test(n);
    const down = new Map(), span = [], END = (ed.info && ed.info.duration || 0) || 1e6;
    for (const [ms, n, v] of ed.keys || []) { if (!ok(n)) continue; const x = ms / 1000, d = down.get(n); if (d) { span.push([d[0], Math.max(x, v ? 0 : d[0] + 0.09), d[1]]); down.delete(n); } if (v) down.set(n, [x, /^s[LR]$/.test(n) ? n + v : n]); }
    for (const [, d] of down) span.push([d[0], END, d[1]]);
    const pts = [...new Set([0, ...span.flatMap((q) => [q[0], q[1]]), END])].sort((a, b) => a - b), out = []; span.sort((a, b) => a[0] - b[0]);
    let i = 0, live = [];
    for (let p = 0; p < pts.length - 1; p++) { const a = pts[p], b = pts[p + 1]; while (i < span.length && span[i][0] <= a + 1e-6) live.push(span[i++]); live = live.filter((q) => q[1] > a + 1e-6); if (b - a < 0.004) continue; const on = [...new Set(live.map((q) => q[2]))].sort(), l = out[out.length - 1]; if (l && l.on.join() === on.join()) l.e = b; else out.push({ s: l ? l.e : a, e: b, on }); }
    return (ed._kst = out);
  },
  dims(ed) { return this.isPad(ed) ? this.PAD : ed.kb.set === 'full' ? this.FULL : this.BASIC; },
  /** the picture of one moment; u = the size of a key in pixels */
  pic(ed, on, u) {
    const st = ed.kb, D = this.dims(ed), pad = this.isPad(ed), g0 = 0.12, c = document.createElement('canvas'); c.width = Math.ceil((D.w + g0) * u); c.height = Math.ceil((D.h + g0) * u);
    const g = c.getContext('2d'), has = new Set(on), L = { dark: { f: 'rgba(12,13,17,.72)', s: 'rgba(255,255,255,.28)', t: '#fff' }, light: { f: 'rgba(255,255,255,.86)', s: 'rgba(0,0,0,.2)', t: '#15171c' }, line: { f: 'rgba(0,0,0,.16)', s: '#fff', t: '#fff' } }[st.look] || {}, dark = /^#(fff|ffc|3dd)/i.test(st.color);
    g.globalAlpha = st.op; g.translate(g0 / 2 * u, g0 / 2 * u); g.lineWidth = Math.max(1, u * 0.045); g.textAlign = 'center'; g.textBaseline = 'middle';
    const paint = (lit) => { g.fillStyle = lit ? st.color : L.f; g.fill(); g.strokeStyle = lit ? st.color : L.s; g.stroke(); }, ink = (lit) => (lit ? (dark ? '#15171c' : '#fff') : L.t);
    const text = (s, x, y, sz, lit) => { g.font = `700 ${sz * u}px "QF Plex", system-ui, sans-serif`; if (st.look === 'line' && !lit) { g.lineWidth = u * 0.08; g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeText(s, x * u, y * u); g.lineWidth = Math.max(1, u * 0.045); } g.fillStyle = ink(lit); g.fillText(s, x * u, y * u); };
    const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x * u, y * u, w * u, h * u, Array.isArray(r) ? r.map((q) => q * u) : r * u); }, show = (lit) => lit || !st.only;
    if (!pad) {
      const NM = { Space: '', Shift: 'Shift', Ctrl: 'Ctrl', Tab: 'Tab', Alt: 'Alt' };
      for (const [n, [x, y, w]] of Object.entries(D.k)) {
        const lit = has.has(n); if (!show(lit)) continue; rr(x + 0.05, y + 0.05, w - 0.1, 0.9, 0.18); paint(lit);
        if (n === 'Space') { g.beginPath(); g.moveTo((x + w * 0.36) * u, (y + 0.44) * u); g.lineTo((x + w * 0.36) * u, (y + 0.6) * u); g.lineTo((x + w * 0.64) * u, (y + 0.6) * u); g.lineTo((x + w * 0.64) * u, (y + 0.44) * u); g.strokeStyle = ink(lit); g.lineWidth = u * 0.06; g.stroke(); g.lineWidth = Math.max(1, u * 0.045); } else text(NM[n] || n, x + w / 2, y + 0.53, NM[n] ? 0.32 : 0.46, lit);
      }
      const [mx, my] = D.m, W = 2.1, H = 3, bt = 1.25; // the mouse
      const L1 = has.has('ML'), R1 = has.has('MR'), M1 = has.has('MM'), sd = has.has('M4') || has.has('M5');
      if (show(L1)) { rr(mx, my, W / 2 - 0.03, bt, [1.0, 0.06, 0.06, 0.06]); paint(L1); } if (show(R1)) { rr(mx + W / 2 + 0.03, my, W / 2 - 0.03, bt, [0.06, 1.0, 0.06, 0.06]); paint(R1); }
      if (!st.only || sd) { rr(mx, my + bt + 0.06, W, H - bt - 0.06, [0.06, 0.06, 1, 1]); paint(false); } if (sd) { rr(mx - 0.08, my + bt + 0.2, 0.26, 0.62, 0.1); paint(true); }
      if (show(M1)) { rr(mx + W / 2 - 0.16, my + 0.32, 0.32, 0.66, 0.16); paint(M1); }
      return c;
    }
    // the controller
    const ci = (x, y, r) => { g.beginPath(); g.arc(x * u, y * u, r * u, 0, 7); };
    for (const [n, x, lb] of [['pLT', 0.5, 'LT'], ['pRT', 5.7, 'RT']]) { const lit = has.has(n); if (show(lit)) { rr(x, 0, 1.8, 0.62, [0.5, 0.5, 0.12, 0.12]); paint(lit); text(lb, x + 0.9, 0.34, 0.32, lit); } }
    for (const [n, x, lb] of [['pLB', 0.4, 'LB'], ['pRB', 5.6, 'RB']]) { const lit = has.has(n); if (show(lit)) { rr(x, 0.7, 2, 0.5, 0.18); paint(lit); text(lb, x + 1, 0.97, 0.3, lit); } }
    if (!st.only) { g.beginPath(); g.moveTo(1.2 * u, 1.35 * u); g.lineTo(6.8 * u, 1.35 * u); g.bezierCurveTo(7.8 * u, 1.35 * u, 8.3 * u, 4.75 * u, 7.1 * u, 4.75 * u); g.bezierCurveTo(6.3 * u, 4.75 * u, 6 * u, 3.95 * u, 5.4 * u, 3.95 * u); g.lineTo(2.6 * u, 3.95 * u); g.bezierCurveTo(2 * u, 3.95 * u, 1.7 * u, 4.75 * u, 0.9 * u, 4.75 * u); g.bezierCurveTo(-0.3 * u, 4.75 * u, 0.2 * u, 1.35 * u, 1.2 * u, 1.35 * u); g.closePath(); paint(false); }
    const stick = (id, b, x, y) => { const d = Number((on.find((q) => q.startsWith(id) && q.length === 3) || '').slice(2)) || 0, lit = has.has(b); if (!show(d || lit)) return; ci(x, y, 0.58); paint(false); const an = (d - 1) * Math.PI / 4; ci(x + (d ? Math.sin(an) * 0.26 : 0), y - (d ? Math.cos(an) * 0.26 : 0), 0.34); paint(!!d || lit); };
    stick('sL', 'pL3', 1.75, 2.25); stick('sR', 'pR3', 5.05, 3.2);
    for (const [n, dx, dy] of [['pU', 0, -0.36], ['pD', 0, 0.36], ['pL', -0.36, 0], ['pR', 0.36, 0]]) { const lit = has.has(n); if (show(lit)) { rr(2.95 + dx - 0.17, 3.2 + dy - 0.17, 0.34, 0.34, 0.07); paint(lit); } }
    for (const [n, dx, dy, lb] of [['pY', 0, -0.52, 'Y'], ['pA', 0, 0.52, 'A'], ['pX', -0.52, 0, 'X'], ['pB', 0.52, 0, 'B']]) { const lit = has.has(n); if (show(lit)) { ci(6.25 + dx, 2.25 + dy, 0.29); paint(lit); text(lb, 6.25 + dx, 2.27 + dy, 0.32, lit); } }
    for (const [n, x] of [['pBk', 3.4], ['pSt', 4.6]]) { const lit = has.has(n); if (show(lit)) { ci(x, 2.1, 0.17); paint(lit); } }
    return c;
  },
  /** where it sits: the part of the finished picture that the player shows (a = its place in the whole, in parts), and the shape */
  place(ed) {
    const vert = ed.vmode && ed.vmode !== 'none', inf = ed.info || {}, cr = ed.cropRect, w = (cr && cr.w ? cr.w : 1) * (inf.width || 1280), h = (cr && cr.h ? cr.h : 1) * (inf.height || 720);
    if (!vert) return { W: w, H: h, a: { x: 0, y: 0, w: 1, h: 1 } };
    if (ed.vmode === 'blur') { const bh = Math.min(1, 1080 * h / w / 1920); return { W: 1080, H: 1920, a: { x: 0, y: (1 - bh) / 2, w: 1, h: bh } }; }
    if (ed.vmode === 'cam') return { W: 1080, H: 1920, a: { x: 0, y: 640 / 1920, w: 1, h: 1280 / 1920 } };
    return { W: 1080, H: 1920, a: { x: 0, y: 0, w: 1, h: 1 } };
  },
  /** the box in parts of the area above: its size follows the picture's shorter side */
  box(ed) {
    const P = this.place(ed), D = this.dims(ed), aw = P.W * P.a.w, ah = P.H * P.a.h; let u = 0.05 * ed.kb.size * Math.min(aw, ah * 1.25); u = Math.min(u, aw * 0.98 / (D.w + 0.12), ah * 0.98 / (D.h + 0.12));
    const w = (D.w + 0.12) * u / aw, h = (D.h + 0.12) * u / ah; return { u, w, h, x: ed.kb.x * (1 - w), y: ed.kb.y * (1 - h), P };
  },
  area(ed) { // that area on the screen
    if (ed.vmode && ed.vmode !== 'none' && ed.vmode !== 'blur') { const s = ed.shownRect(), f = ed.vframe(); return { left: s.left + f.x * s.width, top: s.top + f.y * s.height, width: f.w * s.width, height: f.h * s.height }; }
    const r = ed.shownRect(); return { left: r.left, top: r.top, width: r.width, height: r.height };
  },
  frame(ed, force) {
    const st = $('#ed-stage'), v = $('#ed-video'); let c = $('#kb-live'); if (!st || !v) return;
    if (!ed.keys || !ed.kb.on) { if (c) c.style.display = 'none'; this._k = ''; return; }
    if (!c) { st.insertAdjacentHTML('beforeend', '<canvas id="kb-live" class="kb-live"></canvas>'); c = $('#kb-live'); this.move(ed, c); }
    const L = this.states(ed), x = v.currentTime; let lo = 0, hi = L.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L[m].s <= x + 0.001) lo = m; else hi = m - 1; }
    const on = (L[lo] || { on: [] }).on, A = this.area(ed), key = on.join() + '|' + [A.left, A.top, A.width, A.height].map(Math.round).join(); if (!force && key === this._k) return; this._k = key;
    const B = this.box(ed), sb = st.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, u = B.w * A.width * dpr / (this.dims(ed).w + 0.12), id = on.join() + '|' + u.toFixed(2);
    let p = this._c.get(id); if (!p) { p = this.pic(ed, on, u); if (this._c.size > 40) this._c.clear(); this._c.set(id, p); }
    if (c.width !== p.width || c.height !== p.height) { c.width = p.width; c.height = p.height; } const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(p, 0, 0);
    c.style.cssText = `display:block;left:${A.left - sb.left + B.x * A.width}px;top:${A.top - sb.top + B.y * A.height}px;width:${B.w * A.width}px;height:${B.h * A.height}px`;
  },
  /** drag it anywhere on the video */
  move(ed, c) {
    c.onmousedown = (e) => {
      if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); const A = this.area(ed), B = this.box(ed), x0 = e.clientX, y0 = e.clientY, k0 = { ...ed.kb };
      const mv = (ev) => { const cl = (q) => Math.min(1, Math.max(0, q)); if (B.w < 0.999) ed.kb.x = cl(k0.x + (ev.clientX - x0) / A.width / (1 - B.w)); if (B.h < 0.999) ed.kb.y = cl(k0.y + (ev.clientY - y0) / A.height / (1 - B.h)); for (const q of [0.02, 0.5, 0.98]) if (Math.abs(ed.kb.x - q) < 0.015) ed.kb.x = q; this.frame(ed, true); };
      const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); this.keep(ed); this.draw(ed); };
      window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
    };
    c.onclick = (e) => e.stopPropagation();
  },

  // ---------- the panel ----------
  tab: () => ['keys', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M8 14h8"/></svg>', LL('الأزرار', 'Keys')],
  draw(ed) {
    const host = $('#ed-kb'); if (!host) return; const s = ed.kb;
    if (!ed.keys) {
      const on = !!S.settings.inputKeys;
      host.innerHTML = `<div class="ol-sec"><h4>${LL('إظهار الأزرار على الفيديو', 'Show the keys on the video')}</h4><div class="ed3-card lk-card"><p class="hint" style="margin:0 0 10px">${on ? LL('هذا المقطع لا يحتوي على أزرار محفوظة. المقاطع التي تُحفظ من الآن أثناء اللعب ستظهر أزرارها هنا.', 'This clip has no keys kept with it. Clips saved from now on while you play will show theirs here.') : LL('شغّل هذا الخيار ليحفظ Qumrh أزرار اللعب مع كل مقطع جديد، ثم تظهر هنا فوق الفيديو. المقاطع القديمة لا تحتوي عليها.', 'Turn this on and Qumrh keeps the game keys with each new clip, then shows them here on the video. Older clips do not have them.')}</p>
        ${on ? '' : `<button type="button" class="btn sm brass" id="kb-turn" style="width:100%">${LL('احفظ الأزرار مع المقاطع الجديدة', 'Keep the keys with new clips')}</button>`}<p class="hint" style="margin:10px 0 0">${this.privacy()}</p></div></div>`;
      const b = $('#kb-turn', host); if (b) b.onclick = async () => { await saveSettings({ inputKeys: true }); this.draw(ed); };
      return;
    }
    const pad = this.isPad(ed), chips = (k, list) => `<div class="ol-chips">${list.map(([v, n]) => `<button type="button" class="ol-chip ${String(s[k]) === String(v) ? 'on' : ''}" data-kb="${k}" data-v="${v}">${n}</button>`).join('')}</div>`, AT = [[0.02, 0.03, '↖'], [0.5, 0.03, '↑'], [0.98, 0.03, '↗'], [0.02, 0.97, '↙'], [0.5, 0.97, '↓'], [0.98, 0.97, '↘']];
    host.innerHTML = `<div class="ol-sec"><h4>${LL('إظهار الأزرار على الفيديو', 'Show the keys on the video')}</h4><div class="ed3-card lk-card">
      <label class="lk-sw"><span>${LL('أظهرها في هذا الفيديو', 'Show them in this video')}</span><input type="checkbox" id="kb-on" ${s.on ? 'checked' : ''}><i></i></label></div>
      <div class="kb-opts ${s.on ? '' : 'off'}">
      ${pad ? '' : `<label>${LL('الأزرار', 'Keys')}</label>${chips('set', [['basic', LL('الأساسية', 'Basic')], ['full', LL('كل أزرار اللعب', 'All game keys')]])}`}
      <label>${LL('الشكل', 'Look')}</label>${chips('look', [['dark', LL('داكن', 'Dark')], ['light', LL('فاتح', 'Light')], ['line', LL('إطار فقط', 'Outline')]])}
      <label>${LL('لون الضغط', 'Pressed colour')}</label><div class="ol-colors">${this.COLORS.map((c) => `<button type="button" data-kbc="${c}" class="${s.color === c ? 'on' : ''}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>
      <label>${LL('المكان (أو اسحبها على الفيديو)', 'Place (or drag it on the video)')}</label><div class="ol-chips kb-at" dir="ltr">${AT.map(([x, y, n], i) => `<button type="button" class="ol-chip ${Math.abs(s.x - x) < 0.01 && Math.abs(s.y - y) < 0.01 ? 'on' : ''}" data-kbat="${i}">${n}</button>`).join('')}</div>
      <div class="lk-sl"><span>${LL('الحجم', 'Size')}</span><input type="range" min="50" max="200" step="1" value="${Math.round(s.size * 100)}" data-kbs="size"><em class="num" style="display:block;position:static">${Math.round(s.size * 100)}%</em></div>
      <div class="lk-sl"><span>${LL('الوضوح', 'Opacity')}</span><input type="range" min="20" max="100" step="1" value="${Math.round(s.op * 100)}" data-kbs="op"><em class="num" style="display:block;position:static">${Math.round(s.op * 100)}%</em></div>
      <label class="lk-sw"><span>${LL('أظهر المضغوط فقط', 'Show only what is pressed')}</span><input type="checkbox" id="kb-only" ${s.only ? 'checked' : ''}><i></i></label></div>
      <p class="hint">${this.privacy()}</p></div>`;
    $('#kb-on', host).onchange = (e) => { s.on = e.target.checked; $('.kb-opts', host).classList.toggle('off', !s.on); this.keep(ed); };
    $('#kb-only', host).onchange = (e) => { s.only = e.target.checked; this.keep(ed); };
    $$('[data-kb]', host).forEach((b) => (b.onclick = () => { s[b.dataset.kb] = b.dataset.v; this.keep(ed); this.draw(ed); }));
    $$('[data-kbc]', host).forEach((b) => (b.onclick = () => { s.color = b.dataset.kbc; this.keep(ed); this.draw(ed); }));
    $$('[data-kbat]', host).forEach((b) => (b.onclick = () => { [s.x, s.y] = AT[Number(b.dataset.kbat)]; this.keep(ed); this.draw(ed); }));
    $$('[data-kbs]', host).forEach((r) => (r.oninput = () => { s[r.dataset.kbs] = Number(r.value) / 100; r.nextElementSibling.textContent = r.value + '%'; this.keep(ed); }));
  },
  privacy: () => LL('تُحفظ أزرار اللعب المعروفة فقط (مثل WASD والأرقام 1-5 والماوس ويد التحكم)، أثناء اللعب فقط، وعلى جهازك فقط. إن كتبت في محادثة اللعبة فقد تظهر بعض هذه الحروف.', 'Only the usual game keys are kept (such as WASD, 1-5, the mouse and the controller), only while you play, and only on your PC. If you type in the game’s chat, some of these letters may show.'),
  forExport(ed) {
    if (!ed.keys || !ed.kb.on) return {}; const B = this.box(ed), P = B.P, k = P.W > 1920 ? 1920 / P.W : 1, imgs = [], seen = new Map(), states = [], a0 = ed.start, b0 = ed.end;
    for (const x of this.states(ed)) {
      const s = Math.max(a0, x.s), e = Math.min(b0, x.e); if (e - s < 0.004) continue; const id = x.on.join();
      if (!seen.has(id)) { seen.set(id, imgs.length); imgs.push(this.pic(ed, x.on, B.u * k).toDataURL('image/png')); } states.push({ s, e, i: seen.get(id) });
    }
    if (!imgs.length) return {};
    return { keyTrack: { imgs, states, x: P.a.x + B.x * P.a.w, y: P.a.y + B.y * P.a.h, w: B.w * P.a.w, h: B.h * P.a.h } };
  },
};
