/* Qumrh 1.4.4 — the editor's picture and sound maths, shared by the preview (renderer) and the export (src/library.js),
   so what you see in the editor is exactly what is saved. */
(function (root) {
  const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const GRAY = [[0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722]];
  const FILTERS = {
    normal: {}, grayscale: { m: GRAY }, sepia: { m: [[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]] }, invert: { neg: 1 },
    warm: { m: [[1.12, 0, 0], [0, 1.02, 0], [0, 0, 0.86]] }, cold: { m: [[0.88, 0, 0], [0, 1, 0], [0, 0, 1.14]] }, vibrant: { sat: 1.45, con: 1.08 },
    dramatic: { sat: 0.85, con: 1.35, bri: 0.92 }, bright: { bri: 1.18, con: 0.95 }, faded: { sat: 0.7, con: 0.85, bri: 1.05 }, noir: { m: GRAY, con: 1.4 },
    bluehour: { m: [[0.85, 0, 0], [0, 0.95, 0], [0, 0, 1.15]], sat: 1.1 }, golden: { m: [[1.15, 0.05, 0], [0.04, 1.05, 0], [0, 0, 0.8]], sat: 1.1 }, matrix: { m: [[0.6, 0.2, 0], [0.2, 1.15, 0.1], [0.1, 0.2, 0.6]], con: 1.1 },
    vintage: { m: [[0.9, 0.1, 0.05], [0.05, 0.85, 0.1], [0.05, 0.1, 0.7]], sat: 0.8, con: 0.9 }, cyber: { m: [[1.1, 0, 0.15], [0, 0.85, 0.1], [0.1, 0.05, 1.25]], sat: 1.25, con: 1.1 },
    teal: { m: [[1.12, 0.04, -0.05], [0, 1, 0.03], [-0.08, 0.05, 1.1]], sat: 1.15, con: 1.12 }, pastel: { m: [[1, 0.05, 0.05], [0.05, 1, 0.05], [0.05, 0.05, 1]], sat: 0.65, bri: 1.1, con: 0.85 },
    sunset: { m: [[1.2, 0.08, 0], [0.05, 0.95, 0], [0, 0, 0.75]], sat: 1.2 }, frost: { m: [[0.9, 0.05, 0.05], [0.05, 1.02, 0.08], [0.05, 0.1, 1.2]], sat: 0.75, bri: 1.06 },
    bronze: { m: [[0.25, 0.75, 0.08], [0.21, 0.7, 0.07], [0.18, 0.6, 0.06]], con: 1.1 }, punchy: { sat: 1.3, con: 1.25 },
  };
  const num = (v, d) => (v == null || v === '' || !Number.isFinite(Number(v)) ? d : Number(v));
  const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  /** one 3×3 colour matrix: channels × exposure × white balance × filter × saturation × hue × brightness; then contrast */
  function matrix(L) {
    const f = FILTERS[L.filter] || {}, k = Math.max(0, Math.min(1, num(L.fint, 1)));
    const lerp = (a, b) => a + (b - a) * k;
    const sat = num(L.sat, 1) * lerp(1, f.sat || 1), hue = num(L.hue, 0) * Math.PI / 180, bri = num(L.bri, 1) * lerp(1, f.bri || 1);
    const Sm = [[0.213 + 0.787 * sat, 0.715 - 0.715 * sat, 0.072 - 0.072 * sat], [0.213 - 0.213 * sat, 0.715 + 0.285 * sat, 0.072 - 0.072 * sat], [0.213 - 0.213 * sat, 0.715 - 0.715 * sat, 0.072 + 0.928 * sat]];
    const c = Math.cos(hue), s = Math.sin(hue);
    const H = [[0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928], [0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283], [0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072]];
    const Fm = f.m || I3, F = Fm.map((r, i) => r.map((x, j) => lerp(I3[i][j], x)));
    const ex = Math.pow(2, num(L.exp, 0)), tp = num(L.temp, 0) / 100, ti = num(L.tint, 0) / 100;
    const C = [[num(L.r, 1) * ex * (1 + 0.2 * tp) * (1 + 0.05 * ti), 0, 0], [0, num(L.g, 1) * ex * (1 - 0.12 * ti), 0], [0, 0, num(L.b, 1) * ex * (1 - 0.2 * tp) * (1 + 0.05 * ti)]];
    return { m: mul(C, mul(F, mul(Sm, H))).map((r) => r.map((x) => x * bri)), con: num(L.con, 1) * lerp(1, f.con || 1), neg: f.neg ? k : 0 };
  }
  const isId = (m) => m.every((r, i) => r.every((v, j) => Math.abs(v - (i === j ? 1 : 0)) < 0.002));
  /** the tone curve (same on the three channels): gamma, shadows, highlights, faded blacks, then a part-invert */
  function curve(L, x) {
    const g = Math.max(0.2, num(L.gam, 1)); let p = Math.pow(Math.max(0, x), 1 / g);
    const sh = num(L.sh, 0) / 100, hi = num(L.hi, 0) / 100, fd = num(L.fade, 0) / 100 * 0.3, n = matrix(L).neg;
    p = p + sh * 1.2 * p * (1 - p) * (1 - p) + hi * 1.2 * p * p * (1 - p);
    p = fd + (1 - fd) * p;
    p = Math.min(1, Math.max(0, p));
    return n ? n + (1 - 2 * n) * p : p;
  }
  function curveActive(L) { return Math.abs(num(L.gam, 1) - 1) > 0.005 || Math.abs(num(L.sh, 0)) > 0.5 || Math.abs(num(L.hi, 0)) > 0.5 || num(L.fade, 0) > 0.5 || matrix(L).neg > 0.001; }
  function curvePts(L, n = 11) { const out = []; for (let i = 0; i < n; i++) { const x = i / (n - 1); out.push([x, curve(L, x)]); } return out; }

  // sound effects made here (no recordings from anywhere). js: the same sound sample by sample for the preview
  const SFX = {
    boom: { d: 1.4, e: '0.95*sin(2*PI*(42+110*exp(-14*t))*t)*exp(-3.2*t)', js: (t) => 0.95 * Math.sin(2 * Math.PI * (42 + 110 * Math.exp(-14 * t)) * t) * Math.exp(-3.2 * t) },
    whoosh: { d: 0.7, e: '(random(0)*2-1)*0.55*sin(PI*t/0.7)*sin(PI*t/0.7)', f: ',highpass=f=500,lowpass=f=4500', hp: 500, lp: 4500, js: (t) => (Math.random() * 2 - 1) * 0.55 * Math.sin(Math.PI * t / 0.7) ** 2 },
    ding: { d: 1.6, e: '0.42*sin(2*PI*1568*t)*exp(-4*t)+0.22*sin(2*PI*3136*t)*exp(-6.5*t)+0.12*sin(2*PI*2349*t)*exp(-5*t)', js: (t) => 0.42 * Math.sin(2 * Math.PI * 1568 * t) * Math.exp(-4 * t) + 0.22 * Math.sin(2 * Math.PI * 3136 * t) * Math.exp(-6.5 * t) + 0.12 * Math.sin(2 * Math.PI * 2349 * t) * Math.exp(-5 * t) },
    horn: { d: 1.0, e: '0.2*(sgn(sin(2*PI*415*t))+sgn(sin(2*PI*419*t))+sgn(sin(2*PI*523*t)))*lt(t,0.85)*min(1,t*40)', f: ',lowpass=f=3200', lp: 3200, js: (t) => 0.2 * (Math.sign(Math.sin(2 * Math.PI * 415 * t)) + Math.sign(Math.sin(2 * Math.PI * 419 * t)) + Math.sign(Math.sin(2 * Math.PI * 523 * t))) * (t < 0.85 ? 1 : 0) * Math.min(1, t * 40) },
    pop: { d: 0.25, e: '0.8*sin(2*PI*(600+900*exp(-30*t))*t)*exp(-22*t)', js: (t) => 0.8 * Math.sin(2 * Math.PI * (600 + 900 * Math.exp(-30 * t)) * t) * Math.exp(-22 * t) },
    laser: { d: 0.5, e: '0.45*sin(2*PI*(300+1500*exp(-7*t))*t)*exp(-4*t)', js: (t) => 0.45 * Math.sin(2 * Math.PI * (300 + 1500 * Math.exp(-7 * t)) * t) * Math.exp(-4 * t) },
    riser: { d: 2.0, e: '0.32*sin(2*PI*(150*t+180*t*t))*(t/2)*min(1,(2-t)*20)', js: (t) => 0.32 * Math.sin(2 * Math.PI * (150 * t + 180 * t * t)) * (t / 2) * Math.min(1, (2 - t) * 20) },
    drop: { d: 1.2, e: '0.9*sin(2*PI*(60+300*exp(-5*t))*t)*exp(-1.8*t)', js: (t) => 0.9 * Math.sin(2 * Math.PI * (60 + 300 * Math.exp(-5 * t)) * t) * Math.exp(-1.8 * t) },
    coin: { d: 0.6, e: '0.35*sin(2*PI*988*t)*lt(t,0.08)+0.35*sin(2*PI*1319*t)*gte(t,0.08)*exp(-6*(t-0.08))', js: (t) => (t < 0.08 ? 0.35 * Math.sin(2 * Math.PI * 988 * t) : 0.35 * Math.sin(2 * Math.PI * 1319 * t) * Math.exp(-6 * (t - 0.08))) },
    click: { d: 0.1, e: '0.8*sin(2*PI*2200*t)*exp(-80*t)', js: (t) => 0.8 * Math.sin(2 * Math.PI * 2200 * t) * Math.exp(-80 * t) },
    bell: { d: 2.2, e: '0.35*sin(2*PI*880*t)*exp(-2.2*t)+0.2*sin(2*PI*2217*t)*exp(-3*t)+0.12*sin(2*PI*1320*t)*exp(-2.6*t)', js: (t) => 0.35 * Math.sin(2 * Math.PI * 880 * t) * Math.exp(-2.2 * t) + 0.2 * Math.sin(2 * Math.PI * 2217 * t) * Math.exp(-3 * t) + 0.12 * Math.sin(2 * Math.PI * 1320 * t) * Math.exp(-2.6 * t) },
    kick: { d: 0.5, e: '0.95*sin(2*PI*(50+130*exp(-25*t))*t)*exp(-7*t)', js: (t) => 0.95 * Math.sin(2 * Math.PI * (50 + 130 * Math.exp(-25 * t)) * t) * Math.exp(-7 * t) },
    fail: { d: 1.6, e: '0.3*(sin(2*PI*(311-18*floor(t*2.5))*t)+0.5*sin(4*PI*(311-18*floor(t*2.5))*t))*exp(-0.8*t)', f: ',lowpass=f=2500', lp: 2500, js: (t) => { const f = 311 - 18 * Math.floor(t * 2.5); return 0.3 * (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(4 * Math.PI * f * t)) * Math.exp(-0.8 * t); } },
    // Arabic-style sounds, made here from plain waves (no recordings)
    doum: { d: 0.6, e: '0.9*sin(2*PI*(70+60*exp(-18*t))*t)*exp(-6*t)', js: (t) => 0.9 * Math.sin(2 * Math.PI * (70 + 60 * Math.exp(-18 * t)) * t) * Math.exp(-6 * t) },
    tek: { d: 0.25, e: '0.6*sin(2*PI*820*t)*exp(-38*t)+0.3*sin(2*PI*1630*t)*exp(-45*t)', js: (t) => 0.6 * Math.sin(2 * Math.PI * 820 * t) * Math.exp(-38 * t) + 0.3 * Math.sin(2 * Math.PI * 1630 * t) * Math.exp(-45 * t) },
    darbuka: { d: 1.2, e: '0.85*sin(2*PI*(70+60*exp(-18*t))*t)*exp(-6*t)+0.5*sin(2*PI*820*(t-0.3))*exp(-38*(t-0.3))*gte(t,0.3)+0.5*sin(2*PI*820*(t-0.45))*exp(-38*(t-0.45))*gte(t,0.45)+0.75*sin(2*PI*(70+60*exp(-18*(t-0.6)))*(t-0.6))*exp(-6*(t-0.6))*gte(t,0.6)',
      js: (t) => { const D = (x) => (x < 0 ? 0 : Math.sin(2 * Math.PI * (70 + 60 * Math.exp(-18 * x)) * x) * Math.exp(-6 * x)), K = (x) => (x < 0 ? 0 : Math.sin(2 * Math.PI * 820 * x) * Math.exp(-38 * x)); return 0.85 * D(t) + 0.5 * K(t - 0.3) + 0.5 * K(t - 0.45) + 0.75 * D(t - 0.6); } },
    oud: { d: 1.6, e: '0.4*(sin(2*PI*196*t)+0.5*sin(2*PI*392*t)*exp(-2*t)+0.3*sin(2*PI*588*t)*exp(-4*t)+0.15*sin(2*PI*784*t)*exp(-6*t))*exp(-2.6*t)*min(1,t*300)',
      js: (t) => 0.4 * (Math.sin(2 * Math.PI * 196 * t) + 0.5 * Math.sin(2 * Math.PI * 392 * t) * Math.exp(-2 * t) + 0.3 * Math.sin(2 * Math.PI * 588 * t) * Math.exp(-4 * t) + 0.15 * Math.sin(2 * Math.PI * 784 * t) * Math.exp(-6 * t)) * Math.exp(-2.6 * t) * Math.min(1, t * 300) },
    mizmar: { d: 1.6, e: '0.22*(sgn(sin(2*PI*(293.7+(311.1-293.7)*gte(t,0.4)+(370-311.1)*gte(t,0.8)+(392-370)*gte(t,1.2))*t+0.6*sin(2*PI*6*t)))+0.6*sin(2*PI*2*(293.7+(311.1-293.7)*gte(t,0.4)+(370-311.1)*gte(t,0.8)+(392-370)*gte(t,1.2))*t))*min(1,t*30)*min(1,(1.6-t)*10)',
      f: ',lowpass=f=2800', lp: 2800, js: (t) => { const f = 293.7 + (311.1 - 293.7) * (t >= 0.4) + (370 - 311.1) * (t >= 0.8) + (392 - 370) * (t >= 1.2); return 0.22 * (Math.sign(Math.sin(2 * Math.PI * f * t + 0.6 * Math.sin(2 * Math.PI * 6 * t))) + 0.6 * Math.sin(2 * Math.PI * 2 * f * t)) * Math.min(1, t * 30) * Math.min(1, (1.6 - t) * 10); } },
    trill: { d: 1.8, e: '0.3*sin(2*PI*1150*t+25*sin(2*PI*14*t))*min(1,t*12)*min(1,(1.8-t)*6)', js: (t) => 0.3 * Math.sin(2 * Math.PI * 1150 * t + 25 * Math.sin(2 * Math.PI * 14 * t)) * Math.min(1, t * 12) * Math.min(1, (1.8 - t) * 6) },
  };
  /** a value of a keyframed item at time t (eased between keyframes) — the export builds the same curve (library.js kfExpr) */
  const ease = (p) => p * p * (3 - 2 * p);
  function kfAt(list, t, key, def) {
    if (!list || !list.length) return def;
    if (t <= list[0].t) return list[0][key] ?? def;
    for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i]; if (t <= b.t) { const p = (t - a.t) / Math.max(1e-6, b.t - a.t); return (a[key] ?? def) + ((b[key] ?? def) - (a[key] ?? def)) * ease(p); } }
    return list[list.length - 1][key] ?? def;
  }
  // animated captions, word by word (the editor's preview draws the same with HTML, the export writes an .ass file)
  // font: one of the fonts shipped with the app. colours #RRGGBB. act: the word being said. past / next: the others.
  const CAPS = {
    classic: { font: 'IBM Plex Sans Arabic', col: '#ffffff', ol: '#000000', olw: 3 },
    yellow: { font: 'IBM Plex Sans Arabic', col: '#ffffff', ol: '#000000', olw: 3, act: { col: '#ffd400' } },
    pop: { font: 'IBM Plex Sans Arabic', col: '#ffffff', ol: '#000000', olw: 3, act: { col: '#39ff6a', k: 1.22 } },
    karaoke: { font: 'IBM Plex Sans Arabic', col: '#ffffff', ol: '#000000', olw: 3, act: { col: '#ffd400' }, next: '#b4b4b4' },
    one: { font: 'IBM Plex Sans Arabic', col: '#ffffff', ol: '#000000', olw: 4, one: true, size: 1.45, act: { pop: true } },
    box: { font: 'IBM Plex Sans Arabic', col: '#ffffff', ol: '#000000', olw: 3, act: { box: '#ff3b6b' } },
    neon: { font: 'IBM Plex Sans Arabic', col: '#d9f6ff', ol: '#3bd1ff', olw: 2, glow: 1, act: { col: '#ffffff', k: 1.12 } },
    gold: { font: 'Amiri', col: '#ffd27a', ol: '#3a2600', olw: 3, size: 1.6, act: { col: '#ffffff' } },
    clean: { font: 'IBM Plex Sans Arabic', col: '#ffffff', ol: '#000000', olw: 0, shadow: 1, act: { col: '#ffd400' } },
  };
  // joins between kept parts (ffmpeg xfade names)
  const TRANS = ['none', 'fade', 'fadeblack', 'fadewhite', 'dissolve', 'slideleft', 'slideright', 'slideup', 'wipeleft', 'circleopen', 'radial', 'zoomin', 'pixelize', 'hblur'];
  root.LookMath = { FILTERS, matrix, isId, curve, curveActive, curvePts, SFX, TRANS, num, kfAt, CAPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.LookMath;
})(typeof window !== 'undefined' ? window : globalThis);
