// Qumrh 1.4.7 — the editor's sound board. Every sound here is made by this file from plain waves and noise: no recordings and
// nothing taken from anywhere, so they are free to use in any video. The editor plays them and library.js writes the very
// same samples into the saved video (one source for both).
(function (root) {
  const LM = typeof require === 'function' && typeof module !== 'undefined' ? require('./lookmath') : root.LookMath;
  const TAU = Math.PI * 2, sin = Math.sin, exp = Math.exp, min = Math.min, max = Math.max, cl = (x, a = 0, b = 1) => min(b, max(a, x));
  const rng = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 * 2 - 1; };

  // ---- tools: each works on a buffer of samples ----
  function kit(sr) {
    const K = {
      sr, buf: (d) => new Float32Array(Math.ceil(d * sr)),
      make(d, f) { const b = K.buf(d); for (let i = 0; i < b.length; i++) b[i] = f(i / sr, i); return b; },
      /** a tone whose pitch moves: hz(t) → frequency, shape: sine / square / saw / tri */
      tone(d, hz, amp, shape = 'sine') { const b = K.buf(d); let p = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; p += hz(t) / sr; const x = p - Math.floor(p); b[i] = amp(t) * (shape === 'square' ? (x < 0.5 ? 1 : -1) : shape === 'saw' ? 2 * x - 1 : shape === 'tri' ? 4 * Math.abs(x - 0.5) - 1 : sin(TAU * x)); } return b; },
      noise(d, amp, seed = 7) { const r = rng(seed); return K.make(d, (t) => r() * amp(t)); },
      /** a two-pole filter whose frequency can move: kind low / high / band */
      filt(b, kind, hz, q = 0.8) { const o = new Float32Array(b.length), f = typeof hz === 'function' ? hz : () => hz; let ic1 = 0, ic2 = 0; for (let i = 0; i < b.length; i++) { const g = Math.tan(Math.PI * cl(f(i / sr), 20, sr * 0.45) / sr), k = 1 / q, a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2, v3 = b[i] - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3; ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2; o[i] = kind === 'low' ? v2 : kind === 'band' ? v1 * k : b[i] - k * v1 - v2; } return o; },
      /** put sounds on top of each other: [buffer, at (s), volume] */
      mix(d, ...parts) { const o = K.buf(d); for (const [b, at = 0, v = 1] of parts) { const s = Math.round(at * sr); for (let i = 0; i < b.length && i + s < o.length; i++) if (i + s >= 0) o[i + s] += b[i] * v; } return o; },
      /** a room behind the sound (four combs and two all-passes) */
      room(b, wet = 0.25, len = 0.7, d = 0) {
        const n = Math.ceil(b.length + d * sr), src = new Float32Array(n), w = new Float32Array(n); src.set(b);
        for (const ms of [29.7, 37.1, 41.1, 43.7]) { const D = Math.round(ms * sr / 1000), g = Math.pow(0.001, ms / 1000 / len), y = new Float32Array(n); let lp = 0; for (let i = 0; i < n; i++) { const f = i >= D ? y[i - D] : 0; lp += (f - lp) * 0.55; y[i] = src[i] + lp * g; w[i] += y[i] / 4; } }
        for (const ms of [5, 1.7]) { const D = Math.round(ms * sr / 1000), g = 0.7, x = Float32Array.from(w); for (let i = 0; i < n; i++) { const xd = i >= D ? x[i - D] : 0, yd = i >= D ? w[i - D] : 0; w[i] = -g * x[i] + xd + g * yd; } }
        for (let i = 0; i < n; i++) w[i] = src[i] * (1 - wet * 0.5) + w[i] * wet; return w;
      },
      drive(b, k) { const o = new Float32Array(b.length), n = Math.tanh(k); for (let i = 0; i < b.length; i++) o[i] = Math.tanh(b[i] * k) / n; return o; },
      rev(b) { return Float32Array.from(b).reverse(); },
    };
    // instruments used by more than one sound
    K.kick = (f0 = 50, f1 = 180, dk = 7, d = 0.6) => K.tone(d, (t) => f0 + f1 * exp(-28 * t), (t) => exp(-dk * t));
    K.snare = (d = 0.3) => K.mix(d, [K.filt(K.noise(d, (t) => exp(-17 * t), 11), 'high', 1400), 0, 0.8], [K.tone(d, (t) => 185 + 120 * exp(-40 * t), (t) => exp(-22 * t)), 0, 0.7]);
    K.cymbal = (d = 1.4, seed = 5) => K.mix(d, [K.filt(K.noise(d, (t) => exp(-3.4 * t), seed), 'high', 6200), 0, 0.7], [K.make(d, (t) => [3217, 4031, 5377, 6121, 7411].reduce((n, f) => n + Math.sign(sin(TAU * f * t)), 0) / 5 * exp(-5 * t) * 0.25), 0, 1]);
    K.brass = (d, hz, amp) => K.filt(K.mix(d, [K.tone(d, hz, amp, 'saw'), 0, 0.6], [K.tone(d, (t) => hz(t) * 1.004, amp, 'saw'), 0, 0.4]), 'low', (t) => 500 + 2600 * cl(t * 9) * (0.55 + 0.45 * amp(t)), 0.9);
    K.pluck = (hz, d = 0.6, dk = 6) => K.mix(d, [K.tone(d, () => hz, (t) => exp(-dk * t) * min(1, t * 400))], [K.tone(d, () => hz * 2, (t) => exp(-dk * 1.7 * t) * 0.4 * min(1, t * 400))], [K.tone(d, () => hz * 3, (t) => exp(-dk * 2.6 * t) * 0.2 * min(1, t * 400))]);
    K.beep = (hz, d, shape = 'square', v = 1) => K.tone(d, () => hz, (t) => v * min(1, t * 300) * min(1, (d - t) * 120), shape);
    K.metal = (d, base, dk, seed = 3) => { const r = rng(seed), fs = Array.from({ length: 9 }, (_, i) => base * (1 + i * 0.73 + r() * 0.2)); return K.make(d, (t) => fs.reduce((n, f, i) => n + sin(TAU * f * t) * exp(-dk * (1 + i * 0.35) * t), 0) / 6); };
    return K;
  }

  // ---- the board: k = key · c = group · n = [Arabic, English] · i = icon · f = how it is made · v = loudness (peak) ----
  const B = [
    // funny
    { k: 'boomdeep', c: 'fun', n: ['بوم عميق', 'Deep boom'], i: '🗿', v: 0.95, f: (K) => K.room(K.mix(1.2, [K.kick(38, 95, 3.4, 1.2), 0, 1], [K.filt(K.noise(0.12, (t) => exp(-40 * t), 2), 'low', 900), 0, 0.7]), 0.6, 1.7, 1) },
    { k: 'badum', c: 'fun', n: ['با دُم تس', 'Ba dum tss'], i: '🥁', v: 0.85, f: (K) => K.room(K.mix(2.1, [K.snare(), 0, 0.8], [K.kick(70, 90, 11, 0.4), 0.17, 1], [K.kick(70, 90, 11, 0.4), 0.34, 0.9], [K.cymbal(1.5), 0.62, 0.8], [K.kick(50, 90, 9, 0.4), 0.62, 0.7]), 0.16, 0.5) },
    { k: 'trombone', c: 'fun', n: ['بوق حزين', 'Sad trombone'], i: '🎺', v: 0.7, f: (K) => { const p = [[293.7, 0.32], [277.2, 0.32], [261.6, 0.32], [246.9, 1.1]], out = []; let at = 0; p.forEach(([h, d], j) => { out.push([K.brass(d, (t) => h * (1 + (j === 3 ? 0.028 * sin(TAU * 5.6 * t) * cl(t * 3) - 0.03 * t : 0)), (t) => min(1, t * 28) * min(1, (d - t) * 14)), at, 1]); at += d; }); return K.room(K.mix(2.2, ...out), 0.22, 0.7); } },
    { k: 'scratch', c: 'fun', n: ['خدش أسطوانة', 'Record scratch'], i: '💿', v: 0.8, f: (K) => { const mv = (t) => (t < 0.16 ? sin(Math.PI * t / 0.16) : t < 0.5 ? sin(Math.PI * (t - 0.16) / 0.34) * 0.8 : 0), n = K.noise(0.6, () => 1, 9), a = K.filt(n, 'band', (t) => 500 + 4200 * mv(t), 2.2), b = K.tone(0.6, (t) => 180 + 900 * mv(t), (t) => mv(t) * 0.5, 'saw'); return K.mix(0.6, [K.make(0.6, (t, i) => a[i] * mv(t) * 1.6)], [K.filt(b, 'band', 1300, 1.2), 0, 0.8]); } },
    { k: 'crickets', c: 'fun', n: ['صراصير (صمت محرج)', 'Crickets'], i: '🦗', v: 0.5, f: (K) => K.make(2.6, (t) => { const c = t % 0.66, on = c < 0.36 ? max(0, sin(TAU * 21 * c)) ** 2 : 0, c2 = (t + 0.31) % 0.83, on2 = c2 < 0.3 ? max(0, sin(TAU * 24 * c2)) ** 2 : 0; return (sin(TAU * 4550 * t) * on + 0.5 * sin(TAU * 5120 * t) * on2) * min(1, t * 6) * min(1, (2.6 - t) * 3); }) },
    { k: 'boing', c: 'fun', n: ['زنبرك', 'Boing'], i: '🌀', v: 0.8, f: (K) => K.mix(0.95, [K.tone(0.95, (t) => 150 + 190 * exp(-3 * t) * (1 + 0.42 * sin(TAU * (17 + 9 * t) * t)), (t) => exp(-3.6 * t) * min(1, t * 200), 'tri'), 0, 1], [K.tone(0.95, (t) => 300 + 380 * exp(-3 * t) * (1 + 0.42 * sin(TAU * (17 + 9 * t) * t)), (t) => 0.3 * exp(-5 * t)), 0, 1]) },
    { k: 'slideup', c: 'fun', n: ['صافرة لأعلى', 'Slide whistle up'], i: '📈', v: 0.6, f: (K) => K.mix(0.7, [K.tone(0.7, (t) => 520 * Math.pow(3.4, t / 0.7) * (1 + 0.012 * sin(TAU * 7 * t)), (t) => min(1, t * 25) * min(1, (0.7 - t) * 16))], [K.filt(K.noise(0.7, (t) => 0.12 * min(1, t * 25) * min(1, (0.7 - t) * 16), 4), 'high', 3000)]) },
    { k: 'slidedown', c: 'fun', n: ['صافرة لأسفل', 'Slide whistle down'], i: '📉', v: 0.6, f: (K) => K.mix(0.85, [K.tone(0.85, (t) => 1750 * Math.pow(0.25, t / 0.85) * (1 + 0.012 * sin(TAU * 7 * t)), (t) => min(1, t * 25) * min(1, (0.85 - t) * 12))], [K.filt(K.noise(0.85, (t) => 0.1 * min(1, t * 25) * min(1, (0.85 - t) * 12), 4), 'high', 3000)]) },
    { k: 'squeak', c: 'fun', n: ['لعبة مطاط', 'Squeaky toy'], i: '🐤', v: 0.6, f: (K) => K.mix(0.5, [K.tone(0.18, (t) => 900 + 900 * sin(Math.PI * t / 0.18), (t) => sin(Math.PI * t / 0.18), 'tri'), 0, 1], [K.tone(0.24, (t) => 1500 - 500 * t / 0.24, (t) => sin(Math.PI * t / 0.24) * 0.8, 'tri'), 0.21, 1]) },
    { k: 'boo', c: 'fun', n: ['استهجان الجمهور', 'Crowd boo'], i: '👎', v: 0.7, f: (K) => { const o = []; for (let j = 0; j < 13; j++) { const r = rng(40 + j), h = 118 + 85 * Math.abs(r()), d = 1.5 + 0.4 * Math.abs(r()), v = K.tone(d, (t) => h * (1.06 - 0.1 * t / d) * (1 + 0.012 * sin(TAU * (4 + j * 0.3) * t)), (t) => min(1, t * 5) * min(1, (d - t) * 4), 'saw'); o.push([K.mix(d, [K.filt(v, 'band', 330, 3), 0, 1], [K.filt(v, 'band', 760, 4), 0, 0.45]), 0.22 * Math.abs(r()), 0.5]); } return K.room(K.mix(2.3, ...o), 0.4, 1.1); } },
    // reactions
    { k: 'applause', c: 'react', n: ['تصفيق', 'Applause'], i: '👏', v: 0.75, f: (K) => { const o = K.buf(2.6), r = rng(77), claps = [0, 1, 2, 3, 4].map((s) => K.filt(K.noise(0.05, (t) => exp(-95 * t), 60 + s), 'band', 900 + s * 330, 1.3)); for (let j = 0; j < 460; j++) { const at = 2.45 * Math.abs(r()), v = 0.25 + 0.5 * Math.abs(r()), b = claps[Math.floor(Math.abs(r()) * 4.99)], s = Math.round(at * K.sr), e = min(1, at * 5) * min(1, (2.6 - at) * 1.6); for (let i = 0; i < b.length && i + s < o.length; i++) o[i + s] += b[i] * v * e; } return K.room(o, 0.3, 0.7); } },
    { k: 'cheer', c: 'react', n: ['هتاف جمهور', 'Crowd cheer'], i: '🎉', v: 0.75, f: (K) => { const n = K.noise(2.6, (t) => (min(1, t * 4) * min(1, (2.6 - t) * 1.3)), 21), o = [[K.filt(n, 'band', (t) => 900 + 260 * sin(TAU * 0.6 * t), 0.9), 0, 1.1], [K.filt(n, 'band', 2100, 1.5), 0, 0.5]]; for (let j = 0; j < 9; j++) { const r = rng(90 + j), h = 420 + 420 * Math.abs(r()), d = 1.2 + Math.abs(r()), v = K.tone(d, (t) => h * (1 + 0.16 * sin(Math.PI * t / d)) * (1 + 0.02 * sin(TAU * 6 * t)), (t) => sin(Math.PI * t / d), 'saw'); o.push([K.filt(v, 'band', 1150 + 300 * r(), 3), 0.1 + 0.7 * Math.abs(r()), 0.16]); } return K.room(K.mix(2.6, ...o), 0.35, 1); } },
    { k: 'gasp', c: 'react', n: ['شهقة مفاجأة', 'Gasp'], i: '😮', v: 0.65, f: (K) => { const e = (t) => sin(Math.PI * cl(t / 0.55) ** 1.6) ** 1.3, n = K.noise(0.55, e, 31); return K.room(K.mix(0.7, [K.filt(n, 'band', (t) => 700 + 1500 * t / 0.55, 2.4), 0, 1.2], [K.filt(n, 'band', (t) => 2300 + 900 * t / 0.55, 3), 0, 0.7]), 0.14, 0.4); } },
    { k: 'correct', c: 'react', n: ['إجابة صحيحة', 'Correct'], i: '✅', v: 0.6, f: (K) => K.room(K.mix(0.9, [K.pluck(1046.5, 0.5, 7), 0, 0.8], [K.pluck(1568, 0.8, 5), 0.11, 1]), 0.14, 0.5) },
    { k: 'wrong', c: 'react', n: ['إجابة خاطئة', 'Wrong'], i: '❌', v: 0.6, f: (K) => { const e = (d) => (t) => min(1, t * 200) * min(1, (d - t) * 60), n = (d) => K.filt(K.mix(d, [K.tone(d, () => 146, e(d), 'square'), 0, 0.5], [K.tone(d, () => 155, e(d), 'square'), 0, 0.5]), 'low', 2100); return K.mix(0.75, [n(0.2), 0, 1], [n(0.45), 0.27, 1]); } },
    { k: 'suspense', c: 'react', n: ['تشويق', 'Suspense'], i: '😱', v: 0.8, f: (K) => { const s = (d) => (t) => min(1, t * 60) * exp(-1.1 * t) * min(1, (d - t) * 5), h = [73.4, 110, 155.6, 207.7]; return K.room(K.mix(2, [K.kick(45, 70, 4, 0.9), 0, 0.9], ...h.map((f) => [K.brass(1.9, () => f, s(1.9)), 0, 0.5])), 0.45, 1.5, 0.6); } },
    { k: 'heartbeat', c: 'react', n: ['نبض قلب', 'Heartbeat'], i: '❤️', v: 0.95, f: (K) => { const a = K.kick(48, 60, 16, 0.35), b = K.kick(42, 50, 18, 0.3); return K.filt(K.mix(2.6, [a, 0, 1], [b, 0.24, 0.75], [a, 0.86, 1], [b, 1.1, 0.75], [a, 1.72, 1], [b, 1.96, 0.75]), 'low', 420); } },
    // action
    { k: 'explosion', c: 'act', n: ['انفجار كبير', 'Explosion'], i: '💥', v: 0.95, f: (K) => K.room(K.drive(K.mix(2, [K.filt(K.noise(2, (t) => exp(-2.6 * t), 13), 'low', (t) => 140 + 5200 * exp(-6 * t)), 0, 1.4], [K.kick(34, 120, 3, 1.4), 0, 1]), 2.2), 0.3, 1.3, 0.6) },
    { k: 'gunshot', c: 'act', n: ['طلقة', 'Gunshot'], i: '🔫', v: 0.9, f: (K) => K.room(K.drive(K.mix(0.5, [K.filt(K.noise(0.5, (t) => exp(-26 * t), 17), 'low', (t) => 900 + 9000 * exp(-30 * t)), 0, 1.3], [K.kick(60, 220, 20, 0.3), 0, 0.9]), 2.6), 0.28, 0.8, 0.5) },
    { k: 'sniper', c: 'act', n: ['قناصة', 'Sniper'], i: '🎯', v: 0.95, f: (K) => K.room(K.drive(K.mix(1.7, [K.filt(K.noise(0.7, (t) => exp(-11 * t), 19), 'low', (t) => 500 + 9500 * exp(-18 * t)), 0, 1.4], [K.kick(45, 240, 9, 0.7), 0, 1], [K.filt(K.noise(0.05, (t) => exp(-120 * t), 23), 'band', 2600, 3), 0.95, 0.5], [K.filt(K.noise(0.05, (t) => exp(-120 * t), 24), 'band', 1900, 3), 1.16, 0.5]), 2.2), 0.5, 1.8, 0.9) },
    { k: 'reload', c: 'act', n: ['تلقيم السلاح', 'Reload'], i: '🔧', v: 0.7, f: (K) => { const c = (s, h, dk = 90) => K.mix(0.12, [K.filt(K.noise(0.12, (t) => exp(-dk * t), s), 'band', h, 2.4), 0, 1.4], [K.metal(0.12, h * 0.7, 60, s), 0, 0.4]); return K.mix(0.85, [c(3, 1700), 0, 0.8], [c(4, 2500, 60), 0.09, 0.6], [c(5, 1300), 0.45, 1], [c(6, 2900, 70), 0.55, 0.9]); } },
    { k: 'hitmark', c: 'act', n: ['إصابة هدف', 'Hit marker'], i: '✖️', v: 0.75, f: (K) => K.mix(0.14, [K.filt(K.noise(0.03, (t) => exp(-160 * t), 8), 'band', 3600, 2), 0, 1.3], [K.beep(2350, 0.035, 'tri'), 0, 0.6], [K.filt(K.noise(0.03, (t) => exp(-160 * t), 9), 'band', 3000, 2), 0.055, 1.1]) },
    { k: 'headshot', c: 'act', n: ['هيدشوت', 'Headshot'], i: '💀', v: 0.8, f: (K) => K.room(K.mix(0.9, [K.filt(K.noise(0.06, (t) => exp(-70 * t), 8), 'low', 1800), 0, 1.2], [K.metal(0.9, 1420, 5.5, 12), 0.01, 1], [K.pluck(2637, 0.7, 6), 0.01, 0.35]), 0.16, 0.6) },
    { k: 'punch', c: 'act', n: ['لكمة', 'Punch'], i: '👊', v: 0.95, f: (K) => K.drive(K.mix(0.35, [K.filt(K.noise(0.09, (t) => exp(-45 * t), 14), 'low', 1500), 0, 1.4], [K.kick(58, 170, 17, 0.35), 0, 1]), 2.4) },
    { k: 'sword', c: 'act', n: ['سيف', 'Sword'], i: '⚔️', v: 0.7, f: (K) => K.room(K.mix(1.3, [K.filt(K.noise(0.22, (t) => sin(Math.PI * t / 0.22) ** 2, 15), 'band', (t) => 2500 + 5200 * t / 0.22, 1.6), 0, 0.9], [K.metal(1.1, 2100, 4.2, 16), 0.16, 0.9]), 0.2, 0.7) },
    { k: 'alarm', c: 'act', n: ['إنذار', 'Alarm'], i: '🚨', v: 0.6, f: (K) => K.filt(K.tone(2, (t) => 640 + 330 * Math.abs((t * 1.5) % 2 - 1), (t) => min(1, t * 60) * min(1, (2 - t) * 12), 'saw'), 'low', 2900) },
    { k: 'shield', c: 'act', n: ['درع', 'Shield up'], i: '🛡️', v: 0.6, f: (K) => K.room(K.mix(0.9, [K.tone(0.8, (t) => 220 + 660 * (1 - exp(-5 * t)), (t) => min(1, t * 30) * exp(-3 * t)), 0, 0.8], [K.tone(0.8, (t) => 330 + 990 * (1 - exp(-5 * t)), (t) => 0.6 * min(1, t * 30) * exp(-3.4 * t)), 0, 0.8], [K.filt(K.noise(0.8, (t) => 0.4 * exp(-5 * t), 27), 'high', 5000), 0, 0.7]), 0.3, 0.8, 0.2) },
    // games
    { k: 'levelup', c: 'game', n: ['مستوى جديد', 'Level up'], i: '⭐', v: 0.6, f: (K) => K.room(K.mix(1.5, ...[523.3, 659.3, 784, 1046.5, 1318.5].map((h, j) => [K.pluck(h, j === 4 ? 0.9 : 0.4, j === 4 ? 4 : 7), j * 0.085, 0.8])), 0.2, 0.7) },
    { k: 'powerup', c: 'game', n: ['قوة إضافية', 'Power up'], i: '🍄', v: 0.5, f: (K) => K.mix(0.75, ...[392, 523, 659, 784, 1047, 1319, 1568].map((h, j) => [K.beep(h, 0.085), j * 0.075, 0.7])) },
    { k: 'gameover', c: 'game', n: ['انتهت اللعبة', 'Game over'], i: '🕹️', v: 0.5, f: (K) => K.mix(1.7, ...[[523, 0, 0.2], [392, 0.24, 0.2], [330, 0.48, 0.2], [440, 0.76, 0.14], [494, 0.92, 0.14], [440, 1.08, 0.14], [392, 1.24, 0.42]].map(([h, at, d]) => [K.beep(h, d), at, 0.7])) },
    { k: 'jump', c: 'game', n: ['قفزة', 'Jump'], i: '🦘', v: 0.5, f: (K) => K.tone(0.24, (t) => 260 + 620 * (t / 0.24) ** 0.7, (t) => min(1, t * 200) * min(1, (0.24 - t) * 14), 'square') },
    { k: 'hurt', c: 'game', n: ['خسارة نقطة', 'Hurt'], i: '💔', v: 0.55, f: (K) => K.mix(0.36, [K.tone(0.36, (t) => 420 * exp(-5 * t) + 60, (t) => exp(-6 * t), 'square'), 0, 0.7], [K.filt(K.noise(0.2, (t) => exp(-16 * t), 6), 'low', 2400), 0, 0.6]) },
    { k: 'countdown', c: 'game', n: ['عد تنازلي 3-2-1', 'Countdown 3-2-1'], i: '⏱️', v: 0.55, f: (K) => K.mix(3.7, [K.beep(660, 0.16, 'tri'), 0, 0.8], [K.beep(660, 0.16, 'tri'), 1, 0.8], [K.beep(660, 0.16, 'tri'), 2, 0.8], [K.beep(1320, 0.6, 'tri'), 3, 1]) },
    { k: 'trophy', c: 'game', n: ['إنجاز', 'Achievement'], i: '🏆', v: 0.65, f: (K) => K.room(K.mix(1.7, [K.pluck(880, 0.5, 6), 0, 0.7], [K.pluck(1108.7, 0.5, 6), 0.09, 0.7], [K.pluck(1318.5, 1.3, 3), 0.18, 0.8], [K.pluck(1760, 1.3, 3), 0.18, 0.6], [K.filt(K.noise(0.9, (t) => 0.3 * exp(-4 * t), 28), 'high', 7000), 0.18, 0.5]), 0.3, 1, 0.3) },
    // moving on
    { k: 'swish', c: 'move', n: ['حركة سريعة', 'Fast swish'], i: '💨', v: 0.7, f: (K) => K.filt(K.noise(0.28, (t) => sin(Math.PI * t / 0.28) ** 2, 33), 'band', (t) => 900 + 5200 * sin(Math.PI * t / 0.28), 1.1) },
    { k: 'whooshbig', c: 'move', n: ['هواء قوي', 'Big whoosh'], i: '🌪️', v: 0.85, f: (K) => { const e = (t) => (t < 0.7 ? (t / 0.7) ** 2.4 : exp(-6 * (t - 0.7))); return K.room(K.mix(1.3, [K.filt(K.noise(1.3, e, 34), 'band', (t) => 260 + 2900 * e(t), 0.8), 0, 1.3], [K.filt(K.noise(1.3, e, 35), 'low', 240), 0, 1]), 0.2, 0.7); } },
    { k: 'impact', c: 'move', n: ['صدمة سينمائية', 'Cinematic hit'], i: '🎬', v: 0.95, f: (K) => K.room(K.mix(1.6, [K.kick(36, 130, 2.6, 1.6), 0, 1], [K.filt(K.noise(0.5, (t) => exp(-10 * t), 36), 'low', 1600), 0, 0.9], [K.metal(1.4, 210, 3, 37), 0, 0.35]), 0.55, 2, 1.1) },
    { k: 'reverse', c: 'move', n: ['سحب للخلف', 'Reverse pull'], i: '⏪', v: 0.75, f: (K) => K.rev(K.room(K.mix(1.2, [K.cymbal(1.2, 38), 0, 0.9], [K.kick(50, 80, 4, 1), 0, 0.5]), 0.3, 0.9)) },
    { k: 'tape', c: 'move', n: ['إرجاع شريط', 'Tape rewind'], i: '📼', v: 0.6, f: (K) => { const g = (t) => min(1, t * 12) * min(1, (1.1 - t) * 14); return K.mix(1.25, [K.filt(K.tone(1.1, (t) => 700 + 1700 * cl(t * 1.6) + 160 * sin(TAU * 23 * t), (t) => g(t) * (0.6 + 0.4 * Math.sign(sin(TAU * 31 * t))), 'saw'), 'band', (t) => 1500 + 1700 * cl(t * 1.6), 1.1), 0, 1], [K.filt(K.noise(1.1, g, 39), 'high', 4200), 0, 0.3], [K.filt(K.noise(0.06, (t) => exp(-80 * t), 41), 'band', 1200, 1.5), 1.12, 1.3]); } },
    { k: 'glitchy', c: 'move', n: ['تشويش رقمي', 'Glitch'], i: '📺', v: 0.6, f: (K) => { const r = rng(42), st = Array.from({ length: 14 }, () => [120 + 2600 * Math.abs(r()), Math.abs(r()) > 0.3 ? 1 : 0, r() > 0]), n = rng(43); return K.make(0.6, (t) => { const s = st[Math.floor(t / 0.6 * 14)] || st[13]; return s[1] * (s[2] ? Math.sign(sin(TAU * s[0] * t)) * 0.6 : n() * 0.7) * min(1, (0.6 - t) * 40); }); } },
    { k: 'shutter', c: 'move', n: ['كاميرا', 'Camera shutter'], i: '📸', v: 0.8, f: (K) => { const c = (s, h) => K.filt(K.noise(0.06, (t) => exp(-85 * t), s), 'band', h, 1.6); return K.mix(0.3, [c(44, 2800), 0, 1.2], [c(45, 1700), 0.045, 0.9], [c(46, 3300), 0.13, 1]); } },
    { k: 'typing', c: 'move', n: ['كتابة', 'Typing'], i: '⌨️', v: 0.6, f: (K) => { const r = rng(47), o = []; for (let j = 0, at = 0; j < 13; j++) { o.push([K.filt(K.noise(0.04, (t) => exp(-130 * t), 50 + j), 'band', 1900 + 900 * r(), 1.8), at, 0.7 + 0.3 * r()]); at += 0.075 + 0.045 * Math.abs(r()); } return K.mix(1.6, ...o); } },
  ];
  // the 19 sounds the editor already had keep their keys (old drafts and habits stay good)
  const OLD = { boom: ['act', 'انفجار', 'Boom', '💣'], whoosh: ['move', 'هواء', 'Whoosh', '💨'], ding: ['react', 'رنّة', 'Ding', '🔔'], horn: ['fun', 'بوق', 'Horn', '📯'], pop: ['fun', 'فرقعة', 'Pop', '🫧'], laser: ['act', 'ليزر', 'Laser', '🔦'], riser: ['move', 'تصاعد', 'Riser', '📈'], drop: ['move', 'هبوط', 'Drop', '⬇️'], coin: ['game', 'عملة', 'Coin', '🪙'], click: ['move', 'نقرة', 'Click', '🖱️'], bell: ['react', 'جرس', 'Bell', '🛎️'], kick: ['move', 'طبلة', 'Kick', '🥁'], fail: ['fun', 'فشل', 'Fail', '😵'], doum: ['arab', 'دُم (طبلة)', 'Doum', '🥁'], tek: ['arab', 'تَك (طبلة)', 'Tek', '🪘'], darbuka: ['arab', 'إيقاع دربكة', 'Darbuka beat', '🪘'], oud: ['arab', 'نغمة عود', 'Oud pluck', '🪕'], mizmar: ['arab', 'مزمار', 'Mizmar', '🎶'], trill: ['arab', 'زغرودة', 'Trill', '🎊'] };
  for (const [k, [c, ar, en, i]] of Object.entries(OLD)) {
    const S0 = LM.SFX[k]; if (!S0) continue;
    B.push({ k, c, n: [ar, en], i, old: true, f: (K) => { let b = k === 'whoosh' ? K.noise(S0.d, (t) => 0.55 * sin(Math.PI * t / 0.7) ** 2, 3) : K.make(S0.d, S0.js); if (S0.hp) b = K.filt(b, 'high', S0.hp, 0.707); if (S0.lp) b = K.filt(b, 'low', S0.lp, 0.707); return b; } });
  }
  const BY = Object.fromEntries(B.map((x) => [x.k, x])), GROUPS = { fun: ['مضحك', 'Funny'], react: ['ردود فعل', 'Reactions'], act: ['أكشن', 'Action'], game: ['ألعاب', 'Games'], move: ['انتقالات', 'Transitions'], arab: ['عربي', 'Arabic'] };
  const lens = new Map();
  /** the samples of a sound (mono), always the same ones */
  function pcm(k, sr = 48000) {
    const s = BY[k]; if (!s) return null;
    let b = s.f(kit(sr)), pk = 0; for (let i = 0; i < b.length; i++) { if (!Number.isFinite(b[i])) b[i] = 0; pk = max(pk, Math.abs(b[i])); }
    const g = s.old ? 1 : (s.v || 0.8) / (pk || 1), f = Math.round(sr * 0.004); // no click at the very end
    let end = b.length; while (end > f * 2 && Math.abs(b[end - 1]) * g < 0.0008) end--; b = b.slice(0, end);
    for (let i = 0; i < b.length; i++) b[i] = cl(b[i] * g * min(1, (b.length - i) / f), -1, 1);
    lens.set(k, b.length / sr); return b;
  }
  const dur = (k) => { if (!lens.has(k)) pcm(k); return lens.get(k) || 0; };
  /** a 16-bit WAV of a sound (for the saved video) */
  function wav(k, sr = 48000) {
    const b = pcm(k, sr); if (!b) return null; const o = Buffer.alloc(44 + b.length * 2);
    o.write('RIFF', 0); o.writeUInt32LE(36 + b.length * 2, 4); o.write('WAVEfmt ', 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(1, 22); o.writeUInt32LE(sr, 24); o.writeUInt32LE(sr * 2, 28); o.writeUInt16LE(2, 32); o.writeUInt16LE(16, 34); o.write('data', 36); o.writeUInt32LE(b.length * 2, 40);
    for (let i = 0; i < b.length; i++) o.writeInt16LE(Math.round(b[i] * 32767), 44 + i * 2); return o;
  }
  root.QSounds = { LIST: B, BY, GROUPS, pcm, dur, wav };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.QSounds;
})(typeof window !== 'undefined' ? window : globalThis);
