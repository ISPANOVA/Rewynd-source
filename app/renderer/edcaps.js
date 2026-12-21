// Qumrh 1.4.4 — animated captions, word by word: ready looks, where they sit, their size; a live preview on the player that
// lights up each word as it is said. The export draws the same looks (lookmath.js CAPS → library.js writeAss).
/* global LookMath, LL */
const CAP_NAME = { classic: ['كلاسيكي', 'Classic'], yellow: ['كلمة صفراء', 'Yellow word'], pop: ['قفزة', 'Pop'], karaoke: ['كاريوكي', 'Karaoke'], one: ['كلمة كلمة', 'One word'], box: ['صندوق', 'Box'], neon: ['نيون', 'Neon'], gold: ['ذهبي عربي', 'Arabic gold'], clean: ['بسيط', 'Clean'] };
const CAP_FONT = { 'IBM Plex Sans Arabic': '"QF Plex", sans-serif', Amiri: '"QF Amiri", serif' };
/** the words of a caption with their times (shared out by length when the text was changed by hand) — as library.js capWords */
function capWords(c) {
  const ws = Array.isArray(c.words) ? c.words.filter((w) => w && String(w.w || '').trim()) : [];
  if (ws.length && ws.map((w) => String(w.w).trim()).join(' ') === String(c.text || '').trim().split(/\s+/).join(' ')) return ws.map((w) => ({ w: String(w.w).trim(), s: Number(w.s), e: Number(w.e) }));
  const parts = String(c.text || '').trim().split(/\s+/).filter(Boolean), tot = parts.reduce((n, w) => n + w.length + 1, 0) || 1, out = [];
  let t = c.start; for (const w of parts) { const d = (c.end - c.start) * (w.length + 1) / tot; out.push({ w, s: t, e: t + d }); t += d; }
  return out;
}
const EdCaps = {
  reset(ed) { ed.capSt = { style: 'yellow', pos: 'bottom', size: 1, upper: false }; ed.capTr = false; },
  /** the output's shape (height ÷ width) and whether it is the vertical version */
  shape(ed) {
    const vert = !!(ed.vmode && ed.vmode !== 'none'), inf = ed.info || {}, cr = ed.cropRect;
    const w = (cr && cr.w ? cr.w : 1) * (inf.width || 16), h = (cr && cr.h ? cr.h : 1) * (inf.height || 9);
    return { vert, ar: vert ? 16 / 9 : h / w };
  },
  /** one moment of a caption as a picture: a band as wide as the video (BW px), the lit word i (scale k for the pop-in) */
  draw(st, ws, i, k, BW, sh) {
    const S0 = LookMath.CAPS[st.style] || LookMath.CAPS.classic, A = S0.act || {}, HO = BW * sh.ar;
    const fs = HO * (sh.vert ? 0.042 : 0.062) * (S0.size || 1) * (st.size || 1), bh = Math.ceil(fs * 2.3);
    const c = document.createElement('canvas'); c.width = Math.ceil(BW); c.height = bh;
    const x = c.getContext('2d'), font = `700 ${fs}px ${CAP_FONT[S0.font] || '"QF Plex", sans-serif'}`; x.font = font;
    const up = (w) => (st.upper ? w.toUpperCase() : w);
    const list = S0.one ? [{ w: up(ws[i].w), on: true }] : ws.map((w, j) => ({ w: up(w.w), on: j === i, next: j > i }));
    const sp = x.measureText(' ').width, sc = (o) => (o.on ? (S0.one ? k : (A.k || 1)) : 1);
    list.forEach((o) => { o.wd = x.measureText(o.w).width * sc(o); });
    const tot = list.reduce((n, o) => n + o.wd, 0) + sp * (list.length - 1);
    const rtl = /[\u0600-\u06FF]/.test(list.map((o) => o.w).join(' ')), y = bh / 2, ol = (S0.olw || 0) * fs / 40 * 2;
    let cx = rtl ? (BW + tot) / 2 : (BW - tot) / 2;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    for (const o of list) {
      const w = o.wd, mid = rtl ? cx - w / 2 : cx + w / 2, f = sc(o);
      x.save(); x.translate(mid, y); x.scale(f, f); x.font = font;
      if (o.on && A.box) { const bw = w / f + fs * 0.36, hh = fs * 1.25; x.fillStyle = A.box; x.beginPath(); x.roundRect(-bw / 2, -hh / 2, bw, hh, fs * 0.2); x.fill(); }
      if (S0.glow) { x.shadowColor = S0.ol; x.shadowBlur = fs * 0.35; }
      else if (S0.shadow) { x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = fs * 0.12; x.shadowOffsetY = fs * 0.05; }
      if (ol > 0 && !(o.on && A.box)) { x.lineWidth = ol; x.strokeStyle = S0.ol; x.strokeText(o.w, 0, fs * 0.04); }
      x.fillStyle = o.on && A.col ? A.col : o.next && S0.next ? S0.next : S0.col;
      x.fillText(o.w, 0, fs * 0.04);
      x.restore();
      cx += rtl ? -(w + sp) : w + sp;
    }
    return c;
  },
  /** every moment of the captions: a line of a few words (never wraps), one state per lit word */
  states(ed) {
    const st = ed.capSt, S0 = LookMath.CAPS[st.style] || LookMath.CAPS.classic, sh = this.shape(ed);
    const maxCh = Math.max(8, Math.floor((sh.vert ? 17 : 34) / (st.size || 1) / (S0.size || 1))), out = [];
    for (const c of ed.caps || []) {
      const all = capWords(c), chunks = []; let cur = [];
      for (const w of all) { const len = cur.reduce((n, q) => n + q.w.length + 1, 0); if (cur.length && len + w.w.length > maxCh) { chunks.push(cur); cur = []; } cur.push(w); }
      if (cur.length) chunks.push(cur);
      chunks.forEach((ch, n) => {
        const cs = n === 0 ? c.start : ch[0].s, ce = n < chunks.length - 1 ? chunks[n + 1][0].s : c.end;
        ch.forEach((w, i) => {
          const s0 = i === 0 ? cs : w.s, e0 = i < ch.length - 1 ? ch[i + 1].s : ce; if (e0 - s0 < 0.02) return;
          if (S0.one && S0.act && S0.act.pop && e0 - s0 > 0.12) { out.push({ s: s0, e: s0 + 0.06, ws: ch, i, k: 0.75 }); out.push({ s: s0 + 0.06, e: e0, ws: ch, i, k: 1 }); }
          else out.push({ s: s0, e: e0, ws: ch, i, k: 1 });
        });
      });
    }
    return out;
  },
  /** where the band sits (part of the height, from the top) */
  bandY(ed, bh, HO) { const p = ed.capSt.pos, vert = this.shape(ed).vert; return p === 'top' ? HO * 0.04 : p === 'mid' ? (HO - bh) / 2 : HO * (1 - (vert ? 0.16 : 0.08)) - bh; },
  paneHtml(ed, inf) {
    const st = ed.capSt, ar = S.settings.language !== 'en';
    return `<h3>${t('ed_caps')}</h3>
      <div class="item"><select id="ed-clang">${['auto', 'ar', 'en'].map((l) => `<option value="${l}" ${ed.capLang === l ? 'selected' : ''}>${t('lang_' + l)}</option>`).join('')}</select>
        ${inf.tracks.length > 1 ? `<select id="ed-ctrack" title="${t('track_src')}">${inf.tracks.map((n, i) => `<option value="${i}" ${/^Micro(phone)?$/i.test(n) ? 'selected' : ''}>${esc(trName(n))}</option>`).join('')}</select>` : ''}
        <button class="btn sm brass" id="ed-cgo">${t('caps_make')}</button></div>
      <label class="lk-sw" style="margin-top:8px"><span>${LL('اكتب الترجمة بالإنجليزية (مهما كانت لغة الكلام)', 'Write the captions in English (whatever is spoken)')}</span><input type="checkbox" id="cap-tr" ${ed.capTr ? 'checked' : ''}><i></i></label>
      <div class="progress hidden" id="ed-cprog"><div></div></div><div class="hint" id="ed-cmsg"></div>
      <div class="ol-sec"><h4>${LL('شكل الترجمة', 'Caption style')}</h4><div class="cap-grid">${Object.keys(LookMath.CAPS).map((k) => `<button type="button" class="cap-t ${st.style === k ? 'on' : ''}" data-capst="${k}"><span class="cap-pv" data-cappv="${k}"></span><b>${LL(...CAP_NAME[k])}</b></button>`).join('')}</div></div>
      <div class="ed3-card lk-card" style="margin-top:10px">
        <div class="ol-chips">${[['top', LL('أعلى', 'Top')], ['mid', LL('الوسط', 'Middle')], ['bottom', LL('أسفل', 'Bottom')]].map(([k, n]) => `<button type="button" class="ol-chip ${st.pos === k ? 'on' : ''}" data-cappos="${k}">${n}</button>`).join('')}</div>
        <div class="lk-sl"><span>${LL('الحجم', 'Size')}</span><input type="range" min="50" max="200" step="1" value="${Math.round(st.size * 100)}" id="cap-size"><em class="num" style="display:block;position:static">${Math.round(st.size * 100)}%</em></div>
        <label class="lk-sw"><span>${LL('أحرف إنجليزية كبيرة', 'Uppercase')}</span><input type="checkbox" id="cap-up" ${st.upper ? 'checked' : ''}><i></i></label>
      </div>
      <div class="cues" id="ed-cues"></div>
      <label class="row ${ed.caps.length ? '' : 'hidden'}" id="ed-cburnl" style="font-size:14px;margin-top:6px"><input type="checkbox" id="ed-cburn" ${ed.burnCaps ? 'checked' : ''}> ${t('caps_burn')}</label>
      <p class="hint">${ar ? 'كل كلمة تضيء لحظة نطقها. عدّل أي سطر من القائمة.' : 'Each word lights up as it is said. Edit any line in the list.'}</p>`;
  },
  bind(ed) {
    const pane = $('[data-pane="caps"]'); if (!pane) return;
    const st = ed.capSt;
    $$('[data-capst]', pane).forEach((b) => (b.onclick = () => { st.style = b.dataset.capst; $$('[data-capst]', pane).forEach((x) => x.classList.toggle('on', x === b)); this.frame(ed, true); }));
    $$('[data-cappos]', pane).forEach((b) => (b.onclick = () => { st.pos = b.dataset.cappos; $$('[data-cappos]', pane).forEach((x) => x.classList.toggle('on', x === b)); this.frame(ed, true); }));
    const sz = $('#cap-size', pane); if (sz) sz.oninput = () => { st.size = Number(sz.value) / 100; sz.nextElementSibling.textContent = sz.value + '%'; this.frame(ed, true); };
    const up = $('#cap-up', pane); if (up) up.onchange = () => { st.upper = up.checked; this.frame(ed, true); };
    const tr = $('#cap-tr', pane); if (tr) tr.onchange = () => { ed.capTr = tr.checked; };
    // little samples of each look
    const ws = (S.settings.language === 'en' ? 'GG well played' : 'يا سلام عليك').split(' ').map((w) => ({ w }));
    (typeof EL_FONTS_READY !== 'undefined' ? EL_FONTS_READY : Promise.resolve()).then(() => $$('[data-cappv]', pane).forEach((el) => {
      const c = this.draw({ style: el.dataset.cappv, size: 1 }, ws, 1, 1, 150, { vert: false, ar: 1.7 }); el.innerHTML = ''; c.style.maxWidth = '100%'; el.appendChild(c);
    }));
    const st0 = $('#ed-stage'); if (st0 && !$('#cap-live', st0)) st0.insertAdjacentHTML('beforeend', '<canvas class="cap-live" id="cap-live"></canvas>');
    this.frame(ed, true);
  },
  /** the caption on the player now, its word lit — drawn exactly as it will be saved */
  frame(ed, force) {
    const box = $('#cap-live'), v = $('#ed-video'); if (!box || !v) return;
    const t0 = v.currentTime, on = ed.burnCaps && (ed.caps || []).length ? (this._st && !force ? this._st : (this._st = this.states(ed))).find((x) => t0 >= x.s && t0 < x.e) : null;
    if (force) this._st = ed.burnCaps ? this.states(ed) : null;
    if (!on) { if (box.style.display !== 'none') box.style.display = 'none'; this._k = ''; return; }
    const r = ed.videoRect(), sb = $('#ed-stage').getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    const key = [on.s, on.i, on.k, r.width, ed.capSt.style, ed.capSt.pos, ed.capSt.size, ed.capSt.upper].join('|');
    if (!force && key === this._k) return; this._k = key;
    const sh = this.shape(ed), c = this.draw(ed.capSt, on.ws, on.i, on.k, r.width * dpr, sh), bh = c.height / dpr, HO = r.width * sh.ar;
    if (box.width !== c.width || box.height !== c.height) { box.width = c.width; box.height = c.height; }
    const g = box.getContext('2d'); g.clearRect(0, 0, box.width, box.height); g.drawImage(c, 0, 0);
    box.style.cssText = `display:block;left:${r.left - sb.left}px;top:${r.top - sb.top + this.bandY(ed, bh, HO) * (r.height / HO)}px;width:${r.width}px;height:${bh * (r.height / HO)}px`;
  },
  forExport(ed) {
    if (!ed.burnCaps || !(ed.caps || []).length) return {};
    const sh = this.shape(ed), BW = sh.vert ? 1080 : Math.min(1920, Math.max(640, (ed.info && ed.info.width) || 1280)), HO = BW * sh.ar;
    const imgs = [], seen = new Map(), states = [];
    let bh = 0;
    for (const x of this.states(ed)) {
      const key = x.ws.map((w) => w.w).join(' ') + '|' + x.i + '|' + x.k;
      if (!seen.has(key)) { const c = this.draw(ed.capSt, x.ws, x.i, x.k, BW, sh); bh = c.height; seen.set(key, imgs.length); imgs.push(c.toDataURL('image/png')); }
      states.push({ s: x.s, e: x.e, i: seen.get(key) });
    }
    if (!imgs.length) return {};
    return { capTrack: { imgs, states, h: bh / BW, y: this.bandY(ed, bh, HO) / HO } };
  },
};
