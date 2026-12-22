/* Qumrh — editor layers: text & stickers on the picture and parts at their own speed (slow motion / fast),
   each with its own lane on the timeline. What you see on the player is exactly what is saved:
   every text / sticker is drawn here (any language, emoji) and the same picture is laid on the video when saving. */
const EL_FONTS = {
  alex: { fam: '"QF Alex"', w: 800, ar: 'ألكسندريا', en: 'Alexandria' },
  plex: { fam: '"QF Plex"', w: 600, ar: 'بلكس', en: 'Plex' },
  amiri: { fam: '"QF Amiri"', w: 700, ar: 'أميري', en: 'Amiri' },
  impact: { fam: 'Impact, "QF Alex"', w: 400, ar: 'إمباكت', en: 'Impact' },
  black: { fam: '"Segoe UI Black", "Arial Black", "QF Alex"', w: 900, ar: 'عريض', en: 'Heavy' },
  segoe: { fam: '"Segoe UI", "QF Plex"', w: 600, ar: 'سيجو', en: 'Segoe' },
  bahn: { fam: 'Bahnschrift, "QF Plex"', w: 700, ar: 'بانشريفت', en: 'Bahnschrift' },
  tahoma: { fam: 'Tahoma, "QF Plex"', w: 700, ar: 'تاهوما', en: 'Tahoma' },
  georgia: { fam: 'Georgia, "QF Amiri"', w: 700, ar: 'جورجيا', en: 'Georgia' },
  comic: { fam: '"Comic Sans MS", "QF Alex"', w: 700, ar: 'كوميك', en: 'Comic' },
  mono: { fam: 'Consolas, "Courier New", monospace', w: 700, ar: 'كونسولاس', en: 'Consolas' },
  script: { fam: '"Segoe Script", "QF Amiri"', w: 700, ar: 'خط يد', en: 'Script' },
  trebuchet: { fam: '"Trebuchet MS", "QF Plex"', w: 700, ar: 'تريبوشيه', en: 'Trebuchet' },
  verdana: { fam: 'Verdana, "QF Plex"', w: 700, ar: 'فيردانا', en: 'Verdana' },
  // Arabic fonts that come with Windows (a PC without one falls back to the app's own Arabic fonts)
  aldhabi: { fam: 'Aldhabi, "QF Amiri"', w: 400, ar: 'الذهبي', en: 'Aldhabi', arab: 1 },
  tradar: { fam: '"Traditional Arabic", "QF Amiri"', w: 700, ar: 'عربي تقليدي', en: 'Traditional Arabic', arab: 1 },
  majalla: { fam: '"Sakkal Majalla", "QF Amiri"', w: 700, ar: 'مجلة', en: 'Sakkal Majalla', arab: 1 },
  arabtype: { fam: '"Arabic Typesetting", "QF Amiri"', w: 400, ar: 'نسخ', en: 'Arabic Typesetting', arab: 1 },
  simpar: { fam: '"Simplified Arabic", "QF Plex"', w: 700, ar: 'عربي مبسّط', en: 'Simplified Arabic', arab: 1 },
  andalus: { fam: 'Andalus, "QF Plex"', w: 400, ar: 'أندلس', en: 'Andalus', arab: 1 },
};
const EL_STYLES = ['plain', 'outline', 'shadow', 'box', 'neon', 'grad'];
const EL_COLORS = ['#ffffff', '#ffd400', '#ff5b3a', '#ff3b6b', '#3bd1ff', '#6dff8a', '#b18cff', '#111111'];
const EL_ANIMS = ['pop', 'fade', 'slide', 'side', 'drop', 'zoom', 'none'];
const EL_OUTS = ['fade', 'shrink', 'down', 'none'];
const EL_EMOJI = {
  faces: ['😂', '🤣', '😭', '💀', '😱', '😎', '🤯', '😳', '🥶', '🥵', '🤡', '😈', '🫡', '🙄', '😤', '🤔', '😴', '🤬', '🥲', '😏', '👀', '🗿', '🤨', '😮'],
  game: ['🎮', '🕹️', '🏆', '🥇', '🎯', '🔫', '🗡️', '🛡️', '💣', '🧨', '🚗', '🏎️', '⚽', '🏀', '👑', '💎', '🪙', '❤️‍🔥', '🐐', '🦾', '🧠', '💪', '🙏', '👏'],
  signs: ['🔥', '💯', '⚡', '💥', '⭐', '✨', '❤️', '💔', '✅', '❌', '⚠️', '❗', '❓', '➡️', '⬅️', '⬆️', '⬇️', '🔴', '🟢', '🔵', '💬', '🔊', '🎵', '📢'],
};
const EL_BADGES = [['GG', '#ff5b3a'], ['EZ', '#3bd1ff'], ['ACE', '#ffb000'], ['CLUTCH', '#b18cff'], ['WOW', '#ff3b6b'], ['LOL', '#23c55e'], ['NO WAY', '#ff5b3a'], ['1v5', '#ffb000'], ['HEADSHOT', '#ff3b6b'], ['MVP', '#ffb000'], ['WIN', '#23c55e'], ['RIP', '#555555'], ['أسطوري', '#ffb000'], ['رائع', '#ff5b3a'], ['هههه', '#23c55e'], ['بطل', '#3bd1ff'], ['خسارة', '#555555'], ['فوز', '#23c55e']];
const EL_SHAPES = ['arrow', 'circle', 'rect', 'line', 'star', 'heart', 'check', 'cross', 'bubble', 'tri'];
const EL_SHAPE_SVG = {
  arrow: '<path d="M3 12h14M13 6l6 6-6 6"/>', circle: '<circle cx="12" cy="12" r="8"/>', rect: '<rect x="4" y="6" width="16" height="12" rx="1"/>', line: '<path d="M4 12h16"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', heart: '<path d="M12 20s-7-4.4-8.6-8.7C2.2 8 4.3 5 7.3 5c2 0 3.4 1.2 4.7 2.8C13.3 6.2 14.7 5 16.7 5c3 0 5.1 3 3.9 6.3C19 15.6 12 20 12 20z"/>',
  check: '<path d="M4 12.5l5 5L20 6.5"/>', cross: '<path d="M6 6l12 12M18 6L6 18"/>', bubble: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', tri: '<path d="M12 4l9 16H3z"/>',
};
// ready-made text looks (the person can change everything after)
const EL_PRESETS = [
  { id: 'title', font: 'black', style: 'outline', color: '#ffffff', size: 0.1, anim: 'pop', y: 0.3, ar: 'عنوان', en: 'Title' },
  { id: 'sub', font: 'plex', style: 'shadow', color: '#ffffff', size: 0.055, anim: 'fade', y: 0.85, ar: 'نص سفلي', en: 'Subtitle' },
  { id: 'game', font: 'impact', style: 'outline', color: '#ffd400', size: 0.1, anim: 'zoom', up: 1, y: 0.3, ar: 'جيمنج', en: 'Gaming' },
  { id: 'neon', font: 'alex', style: 'neon', color: '#3bd1ff', size: 0.08, anim: 'fade', y: 0.4, ar: 'نيون', en: 'Neon' },
  { id: 'box', font: 'plex', style: 'box', color: '#ffffff', size: 0.06, anim: 'slide', y: 0.75, ar: 'صندوق', en: 'Boxed' },
  { id: 'red', font: 'black', style: 'box', color: '#ff3b6b', size: 0.065, anim: 'pop', y: 0.2, ar: 'تنبيه', en: 'Alert' },
  { id: 'grad', font: 'black', style: 'grad', color: '#ff5b3a', size: 0.09, anim: 'drop', y: 0.3, ar: 'متدرج', en: 'Gradient' },
  { id: 'lower', font: 'plex', style: 'box', color: '#111111', bga: 0.7, size: 0.045, anim: 'side', align: 'l', x: 0.28, y: 0.86, ar: 'شريط اسم', en: 'Lower third' },
  { id: 'kill', font: 'impact', style: 'outline', color: '#ff3b6b', size: 0.09, anim: 'pop', up: 1, y: 0.5, ar: 'قتل', en: 'Kill' },
  { id: 'clean', font: 'alex', style: 'plain', color: '#ffffff', shb: 0.6, size: 0.07, anim: 'fade', y: 0.5, ar: 'بسيط', en: 'Clean' },
  { id: 'arab', font: 'amiri', style: 'shadow', color: '#ffd400', size: 0.08, anim: 'fade', y: 0.5, ar: 'خط عربي', en: 'Arabic' },
  { id: 'meme', font: 'impact', style: 'outline', color: '#ffffff', size: 0.085, anim: 'none', up: 1, y: 0.12, ar: 'ميم', en: 'Meme' },
  // Arabic looks
  { id: 'arRoyal', font: 'aldhabi', style: 'grad', color: '#ffc83d', size: 0.12, anim: 'zoom', y: 0.3, ar: 'عنوان فخم', en: 'Royal', sample: 'أسطوري' },
  { id: 'arTrad', font: 'tradar', style: 'shadow', color: '#ffffff', size: 0.09, anim: 'fade', y: 0.8, ar: 'تقليدي', en: 'Traditional', sample: 'لقطة العمر' },
  { id: 'arBox', font: 'majalla', style: 'box', color: '#0e7a4f', size: 0.085, anim: 'slide', y: 0.78, ar: 'صندوق عربي', en: 'Arabic box', sample: 'شاهد هذا' },
  { id: 'arNeon', font: 'alex', style: 'neon', color: '#ff3b6b', size: 0.08, anim: 'pop', y: 0.4, ar: 'نيون عربي', en: 'Arabic neon', sample: 'يا سلام' },
  { id: 'arGold', font: 'amiri', style: 'outline', color: '#ffd400', sc: '#3a2600', size: 0.1, anim: 'drop', y: 0.3, ar: 'ذهبي', en: 'Gold', sample: 'فوز' },
];
const EL_RATES = [0.25, 0.5, 0.75, 1.5, 2, 3];
const EL_FONTS_READY = (async () => {
  for (const [n, u, w] of [['QF Alex', 'fonts/Alexandria.ttf', '100 900'], ['QF Plex', 'fonts/IBMPlexSansArabic-SemiBold.ttf', '600'], ['QF Amiri', 'fonts/Amiri-Bold.ttf', '700']]) {
    try { const f = new FontFace(n, `url("${u}")`, { weight: w }); document.fonts.add(f); await f.load(); } catch {}
  }
})();

const elHex = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); const n = m ? parseInt(m[1], 16) : 0xffffff; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const elShade = (h, k) => { const c = elHex(h).map((x) => Math.round(k >= 0 ? x + (255 - x) * k : x * (1 + k))); return `rgb(${c.join(',')})`; };
const elInk = (h) => { const [r, g, b] = elHex(h); return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111111' : '#ffffff'; };
const elRgba = (h, a) => `rgba(${elHex(h).join(',')},${a})`;
const elClip = (x) => Math.min(1, Math.max(0, x));
const EL_IMG = new Map(); // pictures added as elements (data: URLs), loaded once
function elImage(src, onLoad) {
  let im = EL_IMG.get(src);
  if (!im) { im = new Image(); im.onload = () => { (im._wait || []).forEach((f) => f()); im._wait = []; }; im.src = src; EL_IMG.set(src, im); }
  if (!im.complete && onLoad) (im._wait = im._wait || []).push(onLoad);
  return im;
}

/** a canvas with the drawing turned by `rot` (radians) around its middle, faded by `op` */
function elTurn(w, h, rot, op, draw) {
  const c = document.createElement('canvas'), cw = Math.abs(w * Math.cos(rot)) + Math.abs(h * Math.sin(rot)), ch = Math.abs(w * Math.sin(rot)) + Math.abs(h * Math.cos(rot));
  c.width = Math.max(2, Math.ceil(cw)); c.height = Math.max(2, Math.ceil(ch));
  const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(rot); x.globalAlpha = op; draw(x); return c;
}
function elShape(x, o, w, h, col) {
  const lw = Math.max(1.5, (o.sw == null ? 0.08 : o.sw) * h), fill = !!o.fill && !['line', 'check', 'cross', 'arrow'].includes(o.shape);
  x.lineWidth = lw; x.lineJoin = 'round'; x.lineCap = 'round'; x.strokeStyle = col; x.fillStyle = col;
  x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = h * 0.06; x.shadowOffsetY = h * 0.02;
  const W2 = w / 2 - lw, H2 = h / 2 - lw;
  x.beginPath();
  switch (o.shape) {
    case 'circle': x.ellipse(0, 0, W2, H2, 0, 0, Math.PI * 2); break;
    case 'rect': x.roundRect(-W2, -H2, W2 * 2, H2 * 2, Math.min(W2, H2) * (o.rad || 0.1)); break;
    case 'line': x.moveTo(-W2, 0); x.lineTo(W2, 0); break;
    case 'arrow': { const hd = Math.min(W2 * 0.6, H2 * 1.1); x.moveTo(-W2, 0); x.lineTo(W2, 0); x.moveTo(W2 - hd, -hd * 0.8); x.lineTo(W2, 0); x.lineTo(W2 - hd, hd * 0.8); break; }
    case 'check': x.moveTo(-W2, 0); x.lineTo(-W2 * 0.2, H2 * 0.8); x.lineTo(W2, -H2 * 0.8); break;
    case 'cross': x.moveTo(-W2, -H2); x.lineTo(W2, H2); x.moveTo(W2, -H2); x.lineTo(-W2, H2); break;
    case 'tri': x.moveTo(0, -H2); x.lineTo(W2, H2); x.lineTo(-W2, H2); x.closePath(); break;
    case 'bubble': x.roundRect(-W2, -H2, W2 * 2, H2 * 1.5, Math.min(W2, H2) * 0.25); x.moveTo(-W2 * 0.5, H2 * 0.5); x.lineTo(-W2 * 0.7, H2); x.lineTo(-W2 * 0.15, H2 * 0.5); break;
    case 'star': for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.45 : 1, a = -Math.PI / 2 + i * Math.PI / 5; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * W2 * r, Math.sin(a) * H2 * r); } x.closePath(); break;
    case 'heart': x.moveTo(0, H2); x.bezierCurveTo(-W2 * 1.4, -H2 * 0.1, -W2 * 0.6, -H2 * 1.3, 0, -H2 * 0.45); x.bezierCurveTo(W2 * 0.6, -H2 * 1.3, W2 * 1.4, -H2 * 0.1, 0, H2); break;
    default: break;
  }
  if (fill) x.fill(); else x.stroke();
}

/** The picture of one text / sticker / shape / picture at a picture height of H pixels (its size is a part of the height). */
function elCanvas(o, H, onLoad) {
  const fs = Math.max(6, (o.size || 0.08) * H), rot = (Number(o.rot) || 0) * Math.PI / 180, op = o.op == null ? 1 : Math.max(0.05, Math.min(1, Number(o.op)));
  if (o.kind === 'emoji') {
    const f = `${fs * 1.3}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`, m = document.createElement('canvas').getContext('2d'); m.font = f;
    const w = Math.ceil(m.measureText(o.text).width + fs * 0.5), h = Math.ceil(fs * 1.8);
    return elTurn(w, h, rot, op, (x) => { x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = fs * 0.12; x.shadowOffsetY = fs * 0.04; x.fillText(o.text, 0, fs * 0.06); });
  }
  if (o.kind === 'shape') {
    const h = fs * 2, ar = Math.max(0.2, Math.min(5, Number(o.ar) || (o.shape === 'arrow' || o.shape === 'line' ? 2.2 : o.shape === 'rect' || o.shape === 'bubble' ? 1.5 : 1))), w = h * ar;
    const hh = o.shape === 'line' || o.shape === 'arrow' ? Math.max(h * 0.5, (o.sw == null ? 0.08 : o.sw) * h * 3) : h;
    return elTurn(w + h * 0.15, hh + h * 0.15, rot, op, (x) => elShape(x, o, w, hh, o.color || '#ff3b6b'));
  }
  if (o.kind === 'image') {
    const im = elImage(o.src, onLoad); if (!im.complete || !im.naturalWidth) { const c = document.createElement('canvas'); c.width = 2; c.height = 2; return c; }
    const h = fs * 2, w = h * im.naturalWidth / im.naturalHeight, rr = Math.min(w, h) / 2 * (Number(o.rad) || 0), bw = (Number(o.bw) || 0) * h;
    return elTurn(w + bw * 2, h + bw * 2, rot, op, (x) => {
      x.save(); x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, rr); x.clip(); x.drawImage(im, -w / 2, -h / 2, w, h); x.restore();
      if (bw > 0) { x.lineWidth = bw; x.strokeStyle = o.color || '#ffffff'; x.beginPath(); x.roundRect(-w / 2 - bw / 2, -h / 2 - bw / 2, w + bw, h + bw, rr + bw / 2); x.stroke(); }
    });
  }
  const F = EL_FONTS[o.font] || EL_FONTS.alex, st = o.kind === 'badge' ? 'badge' : (o.style || 'outline');
  const font = `${o.it ? 'italic ' : ''}${F.w} ${fs}px ${F.fam}`;
  const text = o.up ? String(o.text || ' ').toUpperCase() : String(o.text || ' '), lines = text.split('\n');
  const m = document.createElement('canvas').getContext('2d'); m.font = font; const ls = (Number(o.ls) || 0) * fs; try { m.letterSpacing = ls + 'px'; } catch {}
  const widths = lines.map((l) => m.measureText(l || ' ').width), tw = Math.max(...widths), lh = fs * (Number(o.lh) || 1.22), th = lh * lines.length;
  const bga = o.bga == null ? 1 : Number(o.bga), boxed = st === 'box' || st === 'badge' || (o.bga != null && bga > 0.01 && st !== 'plain');
  const padX = boxed ? fs * 0.55 : fs * 0.3, padY = boxed ? fs * 0.3 : fs * 0.22;
  const sw = o.sw != null ? Number(o.sw) : st === 'outline' || st === 'grad' ? 0.17 : st === 'badge' ? 0.12 : 0;
  const shb = o.shb != null ? Number(o.shb) : st === 'shadow' ? 1 : 0;
  const glow = Math.max(st === 'neon' ? fs * 0.55 : fs * 0.14, shb * fs * 0.35, sw * fs);
  const bw = tw + padX * 2, bh = th + padY * 2, rot2 = rot + (st === 'badge' ? -0.07 : 0);
  const al = o.align === 'l' ? -1 : o.align === 'r' ? 1 : 0;
  return elTurn(bw + glow * 2, bh + glow * 2, rot2, op, (x) => {
    x.font = font; try { x.letterSpacing = ls + 'px'; } catch {} x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.direction = /[؀-ۿ]/.test(text) ? 'rtl' : 'ltr'; x.textAlign = 'center';
    const col = o.color || '#ffffff', rr = Math.min(bh / 2, fs * (o.rad == null ? 0.42 : Number(o.rad)));
    const box = () => { x.beginPath(); x.roundRect(-bw / 2, -bh / 2, bw, bh, rr); };
    if (boxed) {
      x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = fs * 0.22; x.shadowOffsetY = fs * 0.06;
      const bc = o.bgc || col;
      if (st === 'badge') { const g = x.createLinearGradient(-bw / 2, -bh / 2, bw / 2, bh / 2); g.addColorStop(0, elShade(bc, 0.15)); g.addColorStop(1, elShade(bc, -0.35)); x.fillStyle = g; } else x.fillStyle = elRgba(bc, bga);
      box(); x.fill(); x.restore();
      if (st === 'badge') { x.lineWidth = fs * 0.07; x.strokeStyle = 'rgba(255,255,255,.9)'; box(); x.stroke(); }
    }
    lines.forEach((l, i) => {
      const y = -th / 2 + lh * (i + 0.5) + fs * 0.05, lx = al * (tw - widths[i]) / 2;
      if (sw > 0.001) { x.lineWidth = fs * sw; x.strokeStyle = o.sc || 'rgba(0,0,0,.92)'; x.strokeText(l, lx, y); }
      if (shb > 0.001) { x.shadowColor = `rgba(0,0,0,${Math.min(0.95, 0.85 * shb)})`; x.shadowBlur = fs * 0.25 * shb; x.shadowOffsetY = fs * 0.06 * shb; }
      if (st === 'neon') { x.shadowColor = col; x.shadowBlur = fs * 0.5; x.fillStyle = col; x.fillText(l, lx, y); x.fillText(l, lx, y); x.shadowBlur = fs * 0.15; }
      let fill = st === 'box' && !o.tc ? elInk(o.bgc || col) : st === 'badge' ? '#ffffff' : st === 'neon' ? elShade(col, 0.75) : (st === 'box' ? o.tc : col);
      if (st === 'grad') { const g = x.createLinearGradient(0, y - fs / 2, 0, y + fs / 2); g.addColorStop(0, elShade(col, 0.55)); g.addColorStop(1, elShade(col, -0.1)); fill = g; }
      x.fillStyle = fill; x.fillText(l, lx, y);
      x.shadowBlur = 0; x.shadowColor = 'transparent'; x.shadowOffsetY = 0;
    });
  });
}

/** How an item looks at time t (the same math the saved video uses: library.js overlayFilters). */
function elAnim(o, t) {
  const S = o.from, E = o.to, L = E - S, an = o.anim || 'pop', ao = o.aout || (an === 'none' ? 'none' : 'fade'), P = (d) => elClip((t - S) / d), Q = (d) => elClip((t - (E - d)) / d);
  const r = { op: 1, k: 1, dx: 0, dy: 0 };
  if (an !== 'none') r.op = elClip((t - S) / Math.min(0.25, L / 3));
  if (ao !== 'none') r.op = Math.min(r.op, elClip((E - t) / Math.min(0.3, L / 3)));
  if (an === 'pop') { const p = P(0.28); r.k = 0.55 + 0.45 * (1 - Math.pow(1 - p, 3)) + 0.08 * Math.sin(Math.PI * p); }
  if (an === 'zoom') r.k = 1 + 0.6 * Math.pow(1 - P(0.35), 3);
  if (an === 'slide') r.dy = 0.06 * Math.pow(1 - P(0.4), 3);
  if (an === 'drop') r.dy = -0.08 * Math.pow(1 - P(0.4), 3);
  if (an === 'side') r.dx = 0.08 * Math.pow(1 - P(0.4), 3);
  if (ao === 'shrink') r.k *= 1 - 0.5 * Math.pow(Q(0.3), 2);
  if (ao === 'down') r.dy += 0.06 * Math.pow(Q(0.35), 2);
  return r;
}

const EdLayers = {
  uid: 0,
  reset(ed) { ed.ovs = []; ed.speeds = []; ed.lsel = null; },
  laneHtml() {
    return `<div class="lane xl" data-xl="ov"><div class="lh"><span class="ico">${ED_ICONS.text}</span><div class="names"><b>${t('lane_ov')}</b><span>${t('lane_ov_d')}</span></div></div><div class="lb"><div class="xblocks" id="ed-xov"></div><div class="ph2"></div></div></div>
      <div class="lane xl" data-xl="sp"><div class="lh"><span class="ico">${ED_ICONS.speed}</span><div class="names"><b>${t('lane_sp')}</b><span>${t('lane_sp_d')}</span></div></div><div class="lb"><div class="xblocks" id="ed-xsp"></div><div class="ph2"></div></div></div>${EdSnd.laneHtml()}`;
  },
  rateAt(ed, x) { const r = (ed.speeds || []).find((s) => x >= s.from && x < s.to); return r ? r.rate : 1; },
  sel(ed, k) { return ed.lsel && ed.lsel.k === k ? (k === 'ov' ? ed.ovs : k === 'sn' ? ed.fx.sfx : ed.speeds).find((o) => o.id === ed.lsel.id) : null; },
  select(ed, k, id) { ed.lsel = id == null ? null : { k, id }; if (k === 'ov' && id != null) { const it = ed.ovs.find((q) => q.id === id), want = it && it.kind !== 'text' ? 'elm' : 'ovl'; if (ed.tab !== want) $(`[data-tab="${want}"]`)?.click(); } if (k === 'sp' && id != null && ed.tab !== 'fx') $('[data-tab="fx"]')?.click(); if (k === 'sn' && id != null && ed.tab !== 'snd') $('[data-tab="snd"]')?.click(); this.drawAll(ed); },
  del(ed) {
    if (!ed.lsel) return false;
    const k = ed.lsel.k; if (k === 'sn') { EdSnd.del(ed, ed.lsel.id); return true; } if (k === 'ov') ed.ovs = ed.ovs.filter((o) => o.id !== ed.lsel.id); else ed.speeds = ed.speeds.filter((o) => o.id !== ed.lsel.id);
    ed.lsel = null; this.drawAll(ed); return true;
  },
  drawAll(ed) { this.side(ed); this.spSide(ed); if (ed.fx) EdSnd.side(ed); this.lanes(ed); this.paint(ed, true); },

  // ---------- adding ----------
  span(ed, len) { const v = $('#ed-video'), D = ed.end0(), a = Math.min(Math.max(0, (v && v.currentTime) || 0), Math.max(0, D - 0.5)); return [a, Math.min(D, a + len)]; },
  addOv(ed, o) {
    const [from, to] = this.span(ed, 3);
    const n = { id: ++this.uid, x: 0.5, y: o.kind === 'text' ? 0.85 : o.kind === 'badge' ? 0.3 : 0.5, size: o.kind === 'emoji' ? 0.12 : o.kind === 'badge' ? 0.08 : 0.075, anim: 'pop', font: 'alex', style: 'outline', color: '#ffffff', from, to, ...o };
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
  side(ed) { const o = this.sel(ed, 'ov'); if (o) this.kfSync(o); this.textSide(ed); this.elmSide(ed); },
  // ---- generic controls for the selected item (data-op* attributes, bound once in ctlBind) ----
  ctlSl(k, label, min, max, step, val, fmt = (v) => v) { return `<div class="ol-sl"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-op="${k}"><b class="num" data-opv="${k}">${fmt(val)}</b></div>`; },
  ctlChips(k, list, cur) { return `<div class="ol-chips">${list.map(([v, lab]) => `<button type="button" class="ol-chip ${String(cur) === String(v) ? 'on' : ''}" data-opc="${k}" data-v="${v}">${lab}</button>`).join('')}</div>`; },
  ctlCol(k, cur, pal = EL_COLORS) { return `<div class="ol-colors">${pal.map((c) => `<button type="button" data-opcol="${k}" data-v="${c}" class="${(cur || '').toLowerCase() === c ? 'on' : ''}" style="background:${c}"></button>`).join('')}<input type="color" data-oppick="${k}" value="${esc(/^#[0-9a-f]{6}$/i.test(cur || '') ? cur : '#ffffff')}" title="${t('ol_more_colors')}"></div>`; },
  ctlTog(k, label, on) { return `<label class="lk-sw"><span>${label}</span><input type="checkbox" data-opt="${k}" ${on ? 'checked' : ''}><i></i></label>`; },
  ctlFmt: { pct: (v) => Math.round(v * 100) + '%', deg: (v) => Math.round(v) + '°', x: (v) => Number(v).toFixed(2) + '×' },
  ctlBind(ed, host, o) {
    const re = () => { this.lanes(ed); this.paint(ed, true); };
    const fm = { size: (v) => Math.round(v * 100), op: this.ctlFmt.pct, rot: this.ctlFmt.deg, sw: this.ctlFmt.pct, shb: this.ctlFmt.pct, bga: this.ctlFmt.pct, ls: this.ctlFmt.pct, lh: this.ctlFmt.x, ar: this.ctlFmt.x, rad: this.ctlFmt.pct, bw: this.ctlFmt.pct };
    $$('[data-op]', host).forEach((r) => (r.oninput = () => { const k = r.dataset.op; if (o.kf && o.kf.length && ['size', 'rot', 'op'].includes(k)) this.kfSync(o); o[k] = Number(r.value); if (o.kf && o.kf.length && ['size', 'rot', 'op'].includes(k)) this.kfSet(o); const b = $(`[data-opv="${k}"]`, host); if (b) b.textContent = (fm[k] || ((v) => v))(o[k]); re(); }));
    $$('[data-opc]', host).forEach((b) => (b.onclick = () => {
      const k = b.dataset.opc, v = b.dataset.v; o[k] = v === 'true' ? true : v === 'false' ? false : v; this.side(ed); re();
      if (k === 'anim' || k === 'aout') { const vd = $('#ed-video'); if (vd) { vd.currentTime = k === 'aout' ? Math.max(o.from, o.to - 0.8) : o.from; vd.play().catch(() => {}); } }
    }));
    $$('[data-opcol]', host).forEach((b) => (b.onclick = () => { o[b.dataset.opcol] = b.dataset.v; this.side(ed); re(); }));
    $$('[data-oppick]', host).forEach((p) => (p.oninput = () => { o[p.dataset.oppick] = p.value; re(); }));
    $$('[data-opt]', host).forEach((c) => (c.onchange = () => { o[c.dataset.opt] = c.checked; re(); }));
    const del = $('[data-oldel]', host); if (del) del.onclick = () => this.del(ed);
    const ka = $('[data-kfadd]', host); if (ka) ka.onclick = () => { this.kfSync(o); this.kfSet(o); this.side(ed); re(); };
    const kc = $('[data-kfclr]', host); if (kc) kc.onclick = () => { this.kfSync(o); delete o.kf; this.side(ed); re(); };
    $$('[data-kfgo]', host).forEach((b) => (b.onclick = () => { const k = o.kf[Number(b.dataset.kfgo)], v = $('#ed-video'); if (k && v) { v.pause(); v.currentTime = k.t; setTimeout(() => this.side(ed), 80); } }));
    $$('[data-kfdel]', host).forEach((b) => (b.onclick = () => { o.kf.splice(Number(b.dataset.kfdel), 1); if (!o.kf.length) delete o.kf; this.side(ed); re(); }));
    const dup = $('[data-oldup]', host); if (dup) dup.onclick = () => { const n = { ...o, id: ++this.uid, y: Math.min(0.92, o.y + 0.08) }; ed.ovs.push(n); this.select(ed, 'ov', n.id); };
    const ta = $('[data-oltxt]', host); if (ta) ta.oninput = () => { o.text = ta.value; re(); };
    const now = () => ($('#ed-video') || {}).currentTime || 0;
    const fr = $('[data-olt="from"]', host); if (fr) fr.onclick = () => { o.from = Math.min(now(), o.to - 0.2); this.side(ed); re(); };
    const to = $('[data-olt="to"]', host); if (to) to.onclick = () => { o.to = Math.max(now(), o.from + 0.2); this.side(ed); re(); };
    const al = $('[data-olt="all"]', host); if (al) al.onclick = () => { o.from = 0; o.to = ed.end0(); this.side(ed); re(); };
  },
  ctlTime(o) {
    const anims = EL_ANIMS.map((k) => [k, { pop: LL('قفزة', 'Pop'), fade: LL('ظهور', 'Fade'), slide: LL('من أسفل', 'Rise'), side: LL('من الجانب', 'Slide'), drop: LL('من أعلى', 'Drop'), zoom: LL('تكبير', 'Zoom'), none: LL('بدون', 'None') }[k]]);
    const outs = EL_OUTS.map((k) => [k, { fade: LL('اختفاء', 'Fade'), shrink: LL('تصغير', 'Shrink'), down: LL('إلى أسفل', 'Sink'), none: LL('بدون', 'None') }[k]]);
    return `<div class="ol-grp"><h5>${LL('الحركة', 'Animation')}</h5><label>${LL('عند الظهور', 'In')}</label>${this.ctlChips('anim', anims, o.anim || 'pop')}
      <label>${LL('عند الاختفاء', 'Out')}</label>${this.ctlChips('aout', outs, o.aout || ((o.anim || 'pop') === 'none' ? 'none' : 'fade'))}</div>
      <div class="ol-grp"><h5>${LL('الوقت', 'Timing')} <span class="num" dir="ltr">${fmtTime(o.from)} → ${fmtTime(o.to)}</span></h5>
      <div class="ol-chips"><button type="button" class="ol-chip" data-olt="from">${t('slow_from')}</button><button type="button" class="ol-chip" data-olt="to">${t('slow_to')}</button><button type="button" class="ol-chip" data-olt="all">${t('whole')}</button></div></div>`;
  },
  ctlHead(o, title) { return `<div class="ol-ehead"><b>${title}</b><span class="grow"></span><button class="btn sm ghost" data-oldup title="${t('ol_dup')}">⧉</button><button class="btn sm ghost" data-oldel title="${t('del')} (Delete)">✕</button></div>`; },
  ctlLook(o) { const F = this.ctlFmt; return this.ctlSl('size', LL('الحجم', 'Size'), 0.02, 0.4, 0.005, o.size || 0.08, (v) => Math.round(v * 100)) + this.ctlSl('op', LL('الشفافية', 'Opacity'), 0.05, 1, 0.01, o.op == null ? 1 : o.op, F.pct) + this.ctlSl('rot', LL('الدوران', 'Rotation'), -180, 180, 1, o.rot || 0, F.deg); },
  /** the Text panel: ready looks, then everything about the selected text */
  textSide(ed) {
    const host = $('#ed-ovl-side'); if (!host) return;
    const sel = this.sel(ed, 'ov'), o = sel && (sel.kind === 'text') ? sel : null, ar = S.settings.language === 'ar', F = this.ctlFmt;
    host.innerHTML = `
      <div class="ol-add"><button class="btn sm brass" id="ol-addtxt">${ED_ICONS.text} ${t('ol_add_text')}</button></div>
      <div class="ol-sec"><h4>${LL('أشكال جاهزة', 'Text styles')}</h4><div class="ol-pre">${EL_PRESETS.map((p) => `<button type="button" data-pre="${p.id}" title="${esc(ar ? p.ar : p.en)}"><canvas></canvas><span>${esc(ar ? p.ar : p.en)}</span></button>`).join('')}</div></div>
      ${o ? `<div class="ol-edit">${this.ctlHead(o, t('ol_text'))}
        <textarea data-oltxt rows="2" dir="auto" placeholder="${t('text_ph')}">${esc(o.text || '')}</textarea>
        <div class="ol-grp"><h5>${t('ol_font')}</h5><div class="ol-chips ol-fonts">${Object.entries(EL_FONTS).filter(([, f]) => !f.arab).map(([k, f]) => `<button type="button" class="ol-chip ${o.font === k ? 'on' : ''}" data-opc="font" data-v="${k}"><span style="font-family:${esc(f.fam)};font-weight:${f.w}">${ar ? f.ar : f.en}</span></button>`).join('')}</div>
          <label>${LL('خطوط عربية', 'Arabic fonts')}</label><div class="ol-chips ol-fonts">${Object.entries(EL_FONTS).filter(([, f]) => f.arab).map(([k, f]) => `<button type="button" class="ol-chip ${o.font === k ? 'on' : ''}" data-opc="font" data-v="${k}"><span style="font-family:${esc(f.fam)};font-weight:${f.w}">${ar ? f.ar : f.en}</span></button>`).join('')}</div>
          <div class="ol-row3">${this.ctlTogBtn('up', 'AA', LL('أحرف كبيرة', 'Uppercase'), o.up)}${this.ctlTogBtn('it', '<i>I</i>', LL('مائل', 'Italic'), o.it)}
          ${['l', 'c', 'r'].map((a) => `<button type="button" class="ol-chip ${(o.align || 'c') === a ? 'on' : ''}" data-opc="align" data-v="${a}" title="${LL('محاذاة', 'Align')}">${{ l: '⇤', c: '↔', r: '⇥' }[a]}</button>`).join('')}</div></div>
        <div class="ol-grp"><h5>${t('ol_style')}</h5>${this.ctlChips('style', EL_STYLES.map((k) => [k, k === 'plain' ? LL('عادي', 'Plain') : t('ols_' + k)]), o.style || 'outline')}</div>
        <div class="ol-grp"><h5>${t('ol_color')}</h5>${this.ctlCol('color', o.color)}</div>
        <div class="ol-grp"><h5>${LL('الشكل', 'Look')}</h5>${this.ctlLook(o)}</div>
        <div class="ol-grp"><h5>${LL('الحدود والظل', 'Outline & shadow')}</h5>
          ${this.ctlSl('sw', LL('سُمك الحدود', 'Outline'), 0, 0.4, 0.01, o.sw != null ? o.sw : (['outline', 'grad'].includes(o.style || 'outline') ? 0.17 : 0), F.pct)}
          <label>${LL('لون الحدود', 'Outline color')}</label>${this.ctlCol('sc', o.sc || '#111111', ['#111111', '#ffffff', '#ff3b6b', '#ffd400', '#3bd1ff', '#6b2cff'])}
          ${this.ctlSl('shb', LL('الظل', 'Shadow'), 0, 1, 0.01, o.shb != null ? o.shb : ((o.style || 'outline') === 'shadow' ? 1 : 0), F.pct)}</div>
        <div class="ol-grp"><h5>${LL('الخلفية', 'Background')}</h5>
          ${this.ctlSl('bga', LL('قوة الخلفية', 'Background'), 0, 1, 0.01, o.bga != null ? o.bga : ((o.style || '') === 'box' ? 1 : 0), F.pct)}
          <label>${LL('لون الخلفية', 'Background color')}</label>${this.ctlCol('bgc', o.bgc || o.color || '#111111', ['#111111', '#ffffff', '#ff5b3a', '#ff3b6b', '#ffd400', '#3bd1ff', '#23c55e'])}
          ${this.ctlSl('rad', LL('تدوير الزوايا', 'Corners'), 0, 0.6, 0.01, o.rad != null ? o.rad : 0.42, F.pct)}</div>
        ${this.ctlKf(o)}
        <div class="ol-grp"><h5>${LL('المسافات', 'Spacing')}</h5>${this.ctlSl('ls', LL('بين الحروف', 'Letters'), -0.1, 0.6, 0.01, o.ls || 0, F.pct)}${this.ctlSl('lh', LL('بين السطور', 'Lines'), 0.8, 2.2, 0.02, o.lh || 1.22, F.x)}</div>
        ${this.ctlTime(o)}
        <div class="hint">${t('ol_hint')}</div></div>` : `<div class="hint" style="margin-top:10px">${LL('اختر شكلًا جاهزًا أو أضف نصًا، ثم اسحبه على الفيديو.', 'Pick a style or add text, then drag it on the video.')}</div>`}`;
    $('#ol-addtxt').onclick = () => this.addOv(ed, { kind: 'text', text: '' });
    EL_FONTS_READY.then(() => $$('[data-pre]', host).forEach((b) => {
      const p = EL_PRESETS.find((q) => q.id === b.dataset.pre), c = elCanvas({ kind: 'text', ...p, text: p.sample || (p.id === 'arab' ? 'نص عربي' : (ar ? p.ar : p.en)), size: 0.24, anim: 'none' }, 110), cv = b.querySelector('canvas');
      cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0);
    }));
    $$('[data-pre]', host).forEach((b) => (b.onclick = () => { const p = EL_PRESETS.find((q) => q.id === b.dataset.pre); const { id, ar: _a, en: _e, sample, ...rest } = p; this.addOv(ed, { kind: 'text', text: sample || LL('نصّك هنا', 'Your text'), ...rest }); }));
    if (o) this.ctlBind(ed, host, o);
  },
  /** GIF stickers: the same search as the profile pictures (the service's own moving pictures) */
  gifs(ed, host) {
    const box = $('#ol-gifs', host), inp = $('#ol-gq', host); if (!box) return;
    const draw = (items) => { box.innerHTML = items.length ? items.map((g, i) => `<button type="button" data-gif="${i}" title="${esc(g.title || '')}"><img loading="lazy" src="${esc(g.preview)}" alt=""></button>`).join('') : `<div class="hint">${LL('لا توجد نتائج.', 'Nothing found.')}</div>`;
      $$('[data-gif]', box).forEach((b) => (b.onclick = () => { const g = items[Number(b.dataset.gif)]; this.addOv(ed, { kind: 'gif', src: g.url, gw: g.w || 1, gh: g.h || 1, text: 'GIF', size: 0.14, anim: 'pop' }); })); };
    const load = async () => {
      if (!CM.me) { box.innerHTML = `<div class="hint">${LL('سجّل الدخول لاستخدام صور GIF.', 'Sign in to use GIFs.')}</div>`; return; }
      const q = ed.gifQ || '', key = 'q:' + q; if (this._gc && this._gc[key]) return draw(this._gc[key]);
      box.innerHTML = '<div class="gp-spin"></div>';
      try { const r = await call('cm:gifs', q, 1); (this._gc = this._gc || {})[key] = (r.items || []).slice(0, 24); if ((ed.gifQ || '') === q) draw(this._gc[key]); }
      catch (e) { box.innerHTML = `<div class="hint">${/gifs off/.test(e.message) ? LL('البحث عن GIF غير متاح الآن.', 'GIF search is not available right now.') : LL('تعذّر تحميل الصور، تأكد من الاتصال.', 'Could not load GIFs. Check your connection.')}</div>`; }
    };
    let tm = null; inp.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { ed.gifQ = inp.value.trim(); load(); }, 400); };
    load();
  },
  ctlTogBtn(k, lab, title, on) { return `<button type="button" class="ol-chip ${on ? 'on' : ''}" data-opc="${k}" data-v="${on ? 'false' : 'true'}" title="${title}">${lab}</button>`; },
  /** the Elements panel: stickers, badges, shapes, pictures; then the selected one */
  elmSide(ed) {
    const host = $('#ed-elm-side'); if (!host) return;
    const sel = this.sel(ed, 'ov'), o = sel && sel.kind !== 'text' ? sel : null, cat = ed.emoCat || 'faces', F = this.ctlFmt;
    const shapeName = { arrow: LL('سهم', 'Arrow'), circle: LL('دائرة', 'Circle'), rect: LL('مربع', 'Box'), line: LL('خط', 'Line'), star: LL('نجمة', 'Star'), heart: LL('قلب', 'Heart'), check: LL('صح', 'Check'), cross: LL('خطأ', 'Cross'), bubble: LL('فقاعة كلام', 'Bubble'), tri: LL('مثلث', 'Triangle') };
    host.innerHTML = `
      <div class="ol-sec"><h4>${LL('إيموجي', 'Emoji')}</h4><div class="lk-seg3 ol-cats">${[['faces', LL('وجوه', 'Faces')], ['game', LL('ألعاب', 'Gaming')], ['signs', LL('رموز', 'Symbols')]].map(([k, n]) => `<button type="button" class="${cat === k ? 'on' : ''}" data-ecat="${k}">${n}</button>`).join('')}</div>
        <div class="ol-emoji">${EL_EMOJI[cat].map((e) => `<button type="button" data-emo="${e}">${e}</button>`).join('')}</div></div>
      <div class="ol-sec"><h4>${t('ol_stickers')}</h4><div class="ol-badges">${EL_BADGES.map(([b, c], i) => `<button type="button" data-bdg="${i}" style="--c:${c}" dir="auto">${esc(b)}</button>`).join('')}</div></div>
      <div class="ol-sec"><h4>${LL('أشكال', 'Shapes')}</h4><div class="ol-shapes">${EL_SHAPES.map((k) => `<button type="button" data-shp="${k}" title="${shapeName[k]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${EL_SHAPE_SVG[k]}</svg></button>`).join('')}</div></div>
      <div class="ol-sec"><h4>GIF</h4><label class="gp-q ol-gq">${icon('i-search')}<input id="ol-gq" type="search" autocomplete="off" placeholder="${LL('ابحث عن GIF…', 'Search GIFs…')}" value="${esc(ed.gifQ || '')}"></label><div class="ol-gifs" id="ol-gifs"></div></div>
      <div class="ol-sec"><h4>${LL('صورة', 'Picture')}</h4><button class="btn sm grow" id="ol-addimg" style="width:100%">${icon('i-folder')} ${LL('صورة من جهازك', 'Picture from your PC')}</button></div>
      ${o ? `<div class="ol-edit">${this.ctlHead(o, o.kind === 'shape' ? shapeName[o.shape] || LL('شكل', 'Shape') : o.kind === 'image' ? LL('صورة', 'Picture') : o.kind === 'gif' ? 'GIF' : t('ol_sticker'))}
        ${o.kind === 'badge' ? `<textarea data-oltxt rows="1" dir="auto">${esc(o.text || '')}</textarea><div class="ol-grp"><h5>${t('ol_color')}</h5>${this.ctlCol('color', o.color)}</div>` : ''}
        ${o.kind === 'emoji' ? `<div class="hint" style="margin:0 0 6px">${t('ol_emoji_swap')}</div>` : ''}
        ${o.kind === 'shape' ? `<div class="ol-grp"><h5>${LL('الشكل', 'Shape')}</h5>${this.ctlChips('shape', EL_SHAPES.map((k) => [k, shapeName[k]]), o.shape)}</div>
          <div class="ol-grp"><h5>${t('ol_color')}</h5>${this.ctlCol('color', o.color)}${['line', 'check', 'cross', 'arrow'].includes(o.shape) ? '' : this.ctlTog('fill', LL('ممتلئ', 'Filled'), o.fill)}</div>
          <div class="ol-grp"><h5>${LL('المقاس', 'Size')}</h5>${this.ctlSl('sw', LL('سُمك الخط', 'Line width'), 0.02, 0.3, 0.01, o.sw == null ? 0.08 : o.sw, F.pct)}${this.ctlSl('ar', LL('العرض', 'Width'), 0.3, 5, 0.05, o.ar || (o.shape === 'arrow' || o.shape === 'line' ? 2.2 : o.shape === 'rect' || o.shape === 'bubble' ? 1.5 : 1), F.x)}${o.shape === 'rect' ? this.ctlSl('rad', LL('تدوير الزوايا', 'Corners'), 0, 1, 0.01, o.rad == null ? 0.1 : o.rad, F.pct) : ''}</div>` : ''}
        ${o.kind === 'image' ? `<div class="ol-grp"><h5>${LL('الإطار', 'Frame')}</h5>${this.ctlSl('rad', LL('تدوير الزوايا', 'Corners'), 0, 1, 0.01, o.rad || 0, F.pct)}${this.ctlSl('bw', LL('سُمك الإطار', 'Border'), 0, 0.1, 0.005, o.bw || 0, F.pct)}<label>${LL('لون الإطار', 'Border color')}</label>${this.ctlCol('color', o.color || '#ffffff')}</div>` : ''}
        <div class="ol-grp"><h5>${LL('الشكل', 'Look')}</h5>${this.ctlLook(o)}</div>
        ${this.ctlKf(o)}
        ${this.ctlTime(o)}</div>` : `<div class="hint" style="margin-top:10px">${LL('اضغط أي عنصر ليظهر على الفيديو، ثم اسحبه وغيّر حجمه.', 'Tap any element to put it on the video, then drag and resize it.')}</div>`}`;
    $$('[data-ecat]', host).forEach((b) => (b.onclick = () => { ed.emoCat = b.dataset.ecat; this.elmSide(ed); }));
    $$('[data-emo]', host).forEach((b) => (b.onclick = () => { if (o && o.kind === 'emoji') { o.text = b.dataset.emo; this.lanes(ed); this.paint(ed, true); } else this.addOv(ed, { kind: 'emoji', text: b.dataset.emo }); }));
    $$('[data-bdg]', host).forEach((b) => (b.onclick = () => { const [tx, c] = EL_BADGES[Number(b.dataset.bdg)]; this.addOv(ed, { kind: 'badge', text: tx, color: c, font: /[؀-ۿ]/.test(tx) ? 'alex' : 'black', anim: 'pop' }); }));
    $$('[data-shp]', host).forEach((b) => (b.onclick = () => this.addOv(ed, { kind: 'shape', shape: b.dataset.shp, color: '#ff3b6b', size: 0.08, anim: 'pop', text: b.dataset.shp })));
    this.gifs(ed, host);
    $('#ol-addimg').onclick = async () => { try { const r = await call('ed:pickImage'); if (r && r.src) this.addOv(ed, { kind: 'image', src: r.src, text: r.name || 'image', size: 0.15, anim: 'fade' }); } catch (e) { flash(t('error') + ': ' + e.message, 3000); } };
    if (o) this.ctlBind(ed, host, o);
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
    const lab = (o) => (o.kind === 'emoji' ? o.text : o.kind === 'shape' ? '◆ ' + LL('شكل', 'Shape') : o.kind === 'image' ? '▣ ' + LL('صورة', 'Picture') : o.kind === 'gif' ? '▶ GIF' : esc((o.text || '').split('\n')[0] || t('ol_text')));
    hov.innerHTML = ed.ovs.map((o) => `<div class="xb xo ${o.kind} ${this.sel(ed, 'ov') === o ? 'sel' : ''}" data-xb="ov:${o.id}" style="left:${pc(o.from)};width:${wd(o.from, o.to)};top:calc(${Math.min(3, rowOf.get(o.id))} * var(--rh))"><i class="h l"></i><span dir="auto">${lab(o)}</span><i class="h r"></i></div>`).join('');
    hsp.innerHTML = ed.speeds.map((s) => `<div class="xb sp ${s.rate < 1 ? 'slow' : 'fast'} ${s.ramp ? 'ramp' : ''} ${this.sel(ed, 'sp') === s ? 'sel' : ''}" data-xb="sp:${s.id}" style="left:${pc(s.from)};width:${wd(s.from, s.to)}"><i class="h l"></i><span>${s.ramp ? '∿ ' : ''}${s.rate}×</span><i class="h r"></i></div>`).join('') + (typeof EdFx !== 'undefined' ? EdFx.marks(ed, pc) : '');
    $$('.xb', hov.parentElement.parentElement.parentElement).forEach((b) => (b.onmousedown = (e) => this.drag(ed, e, b)));
    if (ed.fx) EdSnd.lane(ed);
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

  // ---------- keyframes: an item moves, grows, turns and fades from key to key ----------
  props(o, t) {
    const kf = o.kf && o.kf.length ? o.kf : null, d = { x: o.x, y: o.y, size: o.size || 0.08, rot: Number(o.rot) || 0, op: o.op == null ? 1 : o.op };
    if (!kf) return d;
    const at = (k, def) => LookMath.kfAt(kf, t, k, def);
    return { x: at('x', d.x), y: at('y', d.y), size: at('size', d.size), rot: at('rot', d.rot), op: at('op', d.op) };
  },
  kfMax(o) { return Math.max(o.size || 0.08, ...(o.kf || []).map((k) => k.size || 0.08)); },
  now() { const v = $('#ed-video'); return v ? v.currentTime || 0 : 0; },
  /** the item's own values become what it shows now (so a slider or a drag starts from there) */
  kfSync(o) { if (!o.kf || !o.kf.length) return; Object.assign(o, this.props(o, this.now())); },
  /** a key at this moment with the item's values (one close by is replaced) */
  kfSet(o, t = this.now()) {
    if (!o.kf) o.kf = [];
    const v = { t: +t.toFixed(3), x: o.x, y: o.y, size: o.size || 0.08, rot: Number(o.rot) || 0, op: o.op == null ? 1 : o.op };
    const i = o.kf.findIndex((k) => Math.abs(k.t - t) < 0.06); if (i >= 0) o.kf[i] = v; else o.kf.push(v);
    o.kf.sort((a, b) => a.t - b.t);
  },
  ctlKf(o) {
    const L = o.kf || [];
    return `<div class="ol-grp"><h5>${LL('حركة عبر الزمن', 'Motion (keyframes)')}</h5>
      <div class="ol-chips"><button type="button" class="ol-chip kf-add" data-kfadd>◆ ${LL('أضف نقطة هنا', 'Add a key here')}</button>${L.length ? `<button type="button" class="ol-chip" data-kfclr>${LL('امسح الحركة', 'Clear motion')}</button>` : ''}</div>
      ${L.length ? `<div class="kf-list">${L.map((k, i) => `<span class="kf-chip"><button type="button" data-kfgo="${i}" class="num" dir="ltr">◆ ${fmtTime(k.t)}<small>.${String(Math.floor((k.t % 1) * 10))}</small></button><button type="button" data-kfdel="${i}" title="${t('del')}">✕</button></span>`).join('')}</div>` : ''}
      <p class="hint" style="margin:0">${L.length > 1 ? LL('اذهب لأي وقت ثم حرّك العنصر أو غيّر حجمه أو دورانه أو شفافيته: تُضاف نقطة وحدها ويتحرك بينها بسلاسة.', 'Go to any moment and move, resize, turn or fade the item: a key is added by itself and it glides between them.') : LL('أضف نقطة، ثم اذهب لوقت آخر وحرّك العنصر: سيتحرك من مكان لآخر.', 'Add a key, then go to another moment and move the item: it will travel between them.')}</p></div>`;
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
      if (o.kind === 'text' && !String(o.text || '').trim() && o !== sel) continue;
      seen.add(o.id);
      let el = layer.querySelector(`[data-ov="${o.id}"]`);
      if (!el) { el = document.createElement('div'); el.className = 'ov'; el.dataset.ov = o.id; el.innerHTML = o.kind === 'gif' ? '<img alt="" draggable="false"><i class="rz"></i>' : '<canvas></canvas><i class="rz"></i>'; layer.appendChild(el); this.bindItem(ed, el); }
      const kf = o.kf && o.kf.length ? o.kf : null, P = this.props(o, t0), base = kf ? this.kfMax(o) : P.size;
      const { x: _x, y: _y, from: _f, to: _t, id: _i, anim: _a, aout: _o, kf: _k, ...vis } = o, key = JSON.stringify([vis, kf ? base : 0, Math.round(r.height * dpr)]);
      if (force || el._key !== key) {
        el._key = key;
        if (o.kind === 'gif') { const im = el.firstChild; if (im.getAttribute('src') !== o.src) im.src = o.src; const h = base * r.height * 2; im.style.height = h + 'px'; im.style.width = h * (o.gw || 1) / (o.gh || 1) + 'px'; }
        else {
          const c = elCanvas({ ...o, size: base, ...(kf ? { rot: 0, op: 1 } : {}), text: o.kind === 'text' && !String(o.text || '').trim() ? t('text_ph') : o.text }, r.height * dpr, () => { el._key = ''; this.paint(ed, false); }), cv = el.firstChild;
          cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); cv.style.width = c.width / dpr + 'px'; cv.style.height = c.height / dpr + 'px';
        }
      }
      const a = on ? elAnim(o, t0) : { op: 0.35, k: 1, dx: 0, dy: 0 };
      // keyframes (or a GIF): size, turn and see-through are done here; a drawn sticker already has them in its picture
      const live = kf || o.kind === 'gif', k = a.k * (kf ? P.size / base : 1), rot = live ? P.rot : 0, op = a.op * (live ? P.op : 1);
      el.style.left = (r.left - sb.left + (P.x + a.dx) * r.width) + 'px'; el.style.top = (r.top - sb.top + (P.y + a.dy) * r.height) + 'px';
      el.style.opacity = op; el.style.transform = `translate(-50%,-50%) scale(${k})${rot ? ` rotate(${rot}deg)` : ''}`;
      el.classList.toggle('haskf', !!kf);
      el.classList.toggle('sel', o === sel); el.classList.toggle('ghost', !on);
    }
    layer.querySelectorAll('.ov').forEach((el) => { if (!seen.has(Number(el.dataset.ov))) el.remove(); });
  },
  bindItem(ed, el) {
    el.onmousedown = (e) => {
      if (e.button !== 0) return; e.preventDefault(); e.stopPropagation();
      const o = ed.ovs.find((q) => q.id === Number(el.dataset.ov)); if (!o) return;
      if (this.sel(ed, 'ov') !== o) this.select(ed, 'ov', o.id);
      this.kfSync(o);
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
        if (o.kf && o.kf.length) this.kfSet(o);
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
    for (const o of ed.ovs) if (o.kind === 'image') { const im = elImage(o.src); if (!im.complete) await new Promise((r) => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); }); }
    return ed.ovs.filter((o) => (o.kind !== 'text' || String(o.text || '').trim()) && o.to - o.from > 0.05).map((o) => {
      const kf = o.kf && o.kf.length ? o.kf.map((k) => ({ ...k })) : null, base = kf ? this.kfMax(o) : (o.size || 0.08);
      const common = { x: o.x, y: o.y, start: o.from, end: o.to, anim: o.anim, aout: o.aout || ((o.anim || 'pop') === 'none' ? 'none' : 'fade'), kf, kbase: base };
      if (o.kind === 'gif') { const ev = (n) => Math.max(2, Math.round(n / 2) * 2), h = ev(base * H * 2), w = ev(h * (o.gw || 1) / (o.gh || 1)); return { ...common, gif: o.src, w, h, rot: Number(o.rot) || 0, op: o.op == null ? 1 : o.op }; }
      const c = elCanvas({ ...o, size: base, ...(kf ? { rot: 0, op: 1 } : {}) }, H);
      return { ...common, png: c.toDataURL('image/png'), w: c.width, h: c.height };
    });
  }
};
