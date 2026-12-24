// Qumrh 1.4.7 — Help → "PC usage": what Qumrh takes from the processor, the memory and the drive right now, while playing (the
// window minimised) and while a clip is being saved. One button copies it all as one picture to send to the support team.
/* global $, $$, esc, LL, call, modal, flash, S, icon */
const PU = {
  x: null, m: null,
  mb: (v) => (v >= 1024 ? (v / 1024).toFixed(1) + ' GB' : Math.round(v || 0) + ' MB'),
  pc: (v) => (v < 10 ? (Math.round((v || 0) * 10) / 10).toString() : Math.round(v).toString()) + '%',
  io: (v) => ((v || 0) < 10 ? (Math.round((v || 0) * 10) / 10).toString() : Math.round(v).toString()) + ' MB/s',
  /** green: nothing to feel · yellow: some · red: a lot */
  lv(k, v) { const L = { cpu: [8, 20], mb: [700, 1500], io: [20, 60], busy: [40, 85] }[k]; return v >= L[1] ? 'bad' : v >= L[0] ? 'mid' : 'ok'; },
  parts: () => [['rec', LL('التسجيل والحفظ', 'Recording and saving')], ['win', LL('نافذة Qumrh', 'Qumrh’s window')], ['core', LL('البرنامج في الخلفية', 'The app in the background')], ['help', LL('الاختصارات والصوت', 'Shortcuts and voice')]],
  async open() {
    if (this.m) return; let r; try { r = await call('usage:on'); } catch { r = null; }
    if (!r || !r.st) { flash(LL('تعذّر القياس على هذا الجهاز.', 'Measuring is not possible on this PC.'), 3500); return; }
    this.x = r; const off = window.smrh.on('usage', (d) => { this.x.st = d; this.draw(); });
    this.m = modal(`<button class="close-x" data-close aria-label="${LL('إغلاق', 'Close')}">✕</button><div class="pu"><h2>${LL('استهلاك الجهاز', 'PC usage')}</h2><p class="hint">${LL('ما يستهلكه Qumrh الآن. لمعرفة الاستهلاك أثناء اللعب: اضغط «صغّر النافذة والعب»، العب بضع دقائق، ثم ارجع إلى هنا.', 'What Qumrh uses right now. To see what it uses while you play: press “Minimise and play”, play for a few minutes, then come back here.')}</p>
      <div id="pu-b"></div>
      <div class="pu-f"><button class="btn brass" id="pu-copy">${icon('i-copy')} ${LL('انسخ كصورة', 'Copy as a picture')}</button><button class="btn" id="pu-min">${LL('صغّر النافذة والعب', 'Minimise and play')}</button><button class="btn ghost" id="pu-zero">${LL('ابدأ القياس من جديد', 'Start measuring again')}</button><span class="hint grow">${LL('القياس يعمل فقط وهذه الصفحة مفتوحة.', 'Measuring runs only while this page is open.')}</span></div></div>`,
      { locked: true, onClose: () => { off(); this.m = null; call('usage:off').catch(() => {}); } });
    $('#pu-copy', this.m.el).onclick = async () => { try { await call('usage:copy', this.picture().toDataURL('image/png')); flash(LL('نُسخت الصورة. الصقها في أي محادثة بـ Ctrl+V.', 'Picture copied. Paste it in any chat with Ctrl+V.'), 3500); } catch (e) { flash(t('error') + ': ' + e.message, 3500); } };
    $('#pu-min', this.m.el).onclick = () => window.smrh.win('min');
    $('#pu-zero', this.m.el).onclick = async () => { await call('usage:off'); const q = await call('usage:on'); if (q && q.st) { this.x = q; this.draw(); } };
    this.draw();
  },
  card: (e) => (/nvenc/i.test(e) ? 'NVIDIA' : /amf|amd/i.test(e) ? 'AMD' : /qsv|intel/i.test(e) ? 'Intel' : /x264/i.test(e) ? 'CPU' : 'auto') + (/av1/i.test(e) ? ' AV1' : /hevc/i.test(e) ? ' HEVC' : ' H.264'),
  drive: (d) => `${LL('القرص', 'Drive')} ${d.l.split('').join('، ').replace(/، /g, LL('، ', ', '))}${d.kind ? ' · ' + (d.kind === 'ssd' ? 'SSD' : LL('قرص دوّار HDD', 'hard disk (HDD)')) : ''}`,
  time: (s) => (s < 60 ? s + LL(' ثانية', ' s') : Math.floor(s / 60) + LL(' د ', ' min ') + (s % 60) + LL(' ث', ' s')),
  /** the three states next to each other: [name, numbers, what it means when it was not measured yet] */
  cols() { const st = this.x.st; return [[LL('الآن', 'Now'), st.now ? { n: 1, ...st.now } : { n: 0 }, ''], [LL('أثناء اللعب (النافذة مصغّرة)', 'While playing (window minimised)'), st.back || { n: 0 }, LL('صغّر النافذة لتُقاس', 'Minimise the window to measure it')], [LL('أثناء حفظ لقطة', 'While saving a clip'), st.save || { n: 0 }, LL('احفظ لقطة لتُقاس', 'Save a clip to measure it')]]; },
  draw() {
    const host = this.m && $('#pu-b', this.m.el); if (!host) return; const st = this.x.st;
    if (!st || !st.now) { host.innerHTML = `<div class="pu-w"><div class="spin-lg"></div><span>${LL('جاري القياس…', 'Measuring…')}</span></div>`; return; }
    const K = [['cpu', LL('المعالج', 'Processor'), this.pc], ['mb', LL('الذاكرة', 'Memory'), this.mb], ['io', LL('قراءة وكتابة القرص', 'Drive reading and writing'), this.io]];
    host.innerHTML = `<div class="pu-g">${this.cols().map(([n, v, none], i) => `<div class="pu-c ${i ? '' : 'now'}"><h4>${n}</h4>${v.n ? K.map(([k, l, f]) => `<div class="pu-n ${this.lv(k, v[k])}"><span>${l}</span><b class="num" dir="ltr">${f(v[k])}</b>${i ? `<em>${LL('الأعلى', 'highest')} <i class="num" dir="ltr">${f(v[k + 'X'])}</i></em>` : ''}</div>`).join('') : `<p>${none}</p>`}</div>`).join('')}</div>
      <div class="pu-t">${this.parts().map(([k, n]) => { const g = st.now.parts[k]; return `<div><span>${n}</span><b class="num" dir="ltr">${this.pc(g.cpu)}</b><b class="num" dir="ltr">${this.mb(g.mb)}</b><b class="num" dir="ltr">${k === 'rec' || k === 'help' ? this.io(g.io) : '—'}</b></div>`; }).join('')}</div>
      <div class="pu-d">${st.now.disks.map((d) => `<div><span>${this.drive(d)}</span><i class="${this.lv('busy', d.busy)}"><u style="width:${Math.max(1, d.busy).toFixed(0)}%"></u></i><b class="num" dir="ltr">${this.pc(d.busy)}</b><em>${LL('انشغال القرص من كل البرامج', 'how busy it is, all programs')} · <span class="num" dir="ltr">${this.io((d.r + d.w) / 1e6)}</span></em></div>`).join('') || `<div class="hint">${LL('هذا الجهاز لا يعطي انشغال القرص.', 'This PC does not tell how busy the drive is.')}</div>`}</div>
      <div class="pu-s hint">${LL('مدة القياس', 'Measured for')} ${this.time(st.secs)} · ${LL('الجهاز كله', 'The whole PC')}: ${LL('المعالج', 'processor')} <span class="num" dir="ltr">${this.pc(st.now.pc.cpu)}</span> · ${LL('الذاكرة', 'memory')} <span class="num" dir="ltr">${this.mb(st.now.pc.mb)} / ${this.mb(st.now.pc.all)}</span></div>`;
  },
  /** everything in one picture (drawn, not a photo of the screen: nothing else of the PC is in it) */
  picture() {
    const x = this.x, st = x.st, now = st.now, ar = S.settings.language !== 'en', W = 1200, H = 760, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), P = 44, F = (n, w = 600) => { g.font = `${w} ${n}px "QF Plex", "IBM Plex Sans Arabic", system-ui, sans-serif`; }, COL = { ok: '#3dd68c', mid: '#ffc93c', bad: '#ff5b5b' };
    g.fillStyle = '#0d0e12'; g.fillRect(0, 0, W, H); g.direction = ar ? 'rtl' : 'ltr';
    // text from the start side (right in Arabic) at a distance from that side; numbers always left to right
    const T = (s, dx, y, col = '#fff', end = false) => { g.fillStyle = col; g.textAlign = (ar !== end) ? 'right' : 'left'; g.fillText(s, ar ? W - dx : dx, y); }, NUM = (s, dx, y, col, end) => { g.direction = 'ltr'; T(s, dx, y, col, end); g.direction = ar ? 'rtl' : 'ltr'; };
    const box = (dx, y, w, h, col = '#16181f') => { g.fillStyle = col; g.beginPath(); g.roundRect(ar ? W - dx - w : dx, y, w, h, 18); g.fill(); };
    F(34, 700); T(LL('استهلاك Qumrh للجهاز', 'Qumrh — PC usage'), P, 66); F(18, 500);
    const when = new Date(), two = (n) => String(n).padStart(2, '0'); NUM(`Qumrh ${x.version} · ${when.getFullYear()}-${two(when.getMonth() + 1)}-${two(when.getDate())} ${two(when.getHours())}:${two(when.getMinutes())}`, W - P, 62, '#9aa0ae', true);
    const cw = (W - P * 2 - 32) / 3, K = [['cpu', LL('المعالج', 'Processor'), this.pc], ['mb', LL('الذاكرة', 'Memory'), this.mb], ['io', LL('القرص', 'Drive'), this.io]];
    this.cols().forEach(([n, v], i) => {
      const dx = P + i * (cw + 16); box(dx, 92, cw, 262); F(17, 600); T(n, dx + 22, 126, '#c9cdd8');
      if (!v.n) { F(17, 500); T(LL('لم يُقَس', 'not measured'), dx + 22, 220, '#7d8392'); return; }
      K.forEach(([k, l, f], j) => { const y = 178 + j * 66; F(16, 500); T(l, dx + 22, y, '#9aa0ae'); F(28, 700); NUM(f(v[k]), dx + cw - 22, y + 2, COL[this.lv(k, v[k])], true); if (i) { F(13, 500); T(LL('الأعلى', 'highest'), dx + 22, y + 22, '#7d8392'); NUM(f(v[k + 'X']), dx + cw - 22, y + 23, '#9aa0ae', true); } });
    });
    box(P, 372, W - P * 2, 178); F(16, 500);
    this.parts().forEach(([k, n], j) => { const y = 408 + j * 37, q = now.parts[k]; T(n, P + 22, y, '#c9cdd8'); NUM(this.pc(q.cpu), 660, y, '#fff', true); NUM(this.mb(q.mb), 860, y, '#fff', true); NUM(k === 'rec' || k === 'help' ? this.io(q.io) : '-', W - P - 22, y, '#fff', true); });
    let y = 592; F(17, 600);
    now.disks.slice(0, 2).forEach((d) => { const v = this.lv('busy', d.busy), bw = 420, bx = 420; T(this.drive(d), P, y, '#fff'); g.fillStyle = '#23262f'; g.beginPath(); g.roundRect(ar ? W - bx - bw : bx, y - 14, bw, 14, 7); g.fill(); const fw = Math.max(8, bw * d.busy / 100); g.fillStyle = COL[v]; g.beginPath(); g.roundRect(ar ? W - bx - fw : bx, y - 14, fw, 14, 7); g.fill(); NUM(`${this.pc(d.busy)}  ·  ${this.io((d.r + d.w) / 1e6)}`, W - P, y, COL[v], true); y += 34; });
    F(16, 500); y = Math.max(y + 6, 664);
    const iso = (q) => '\u2066' + q + '\u2069';
    T(`${LL('الجهاز كله', 'The whole PC')}: ${LL('المعالج', 'processor')} ${iso(this.pc(now.pc.cpu))} · ${LL('الذاكرة', 'memory')} ${iso(this.mb(now.pc.mb) + ' / ' + this.mb(now.pc.all))} · ${LL('مدة القياس', 'measured for')} ${this.time(st.secs)}`, P, y, '#c9cdd8');
    NUM(`${x.pc.os} · ${x.pc.cpu} · ${x.pc.cores} threads · ${x.pc.ram} GB`, ar ? W - P : P, y + 30, '#9aa0ae', ar); NUM(`${this.card(x.encoder)} · ${x.mode} · ${x.resolution} · ${x.fps} fps · replay ${x.minutes} min · ${x.running ? 'recording' : 'not recording'}`, ar ? W - P : P, y + 56, '#9aa0ae', ar);
    return c;
  },
};
