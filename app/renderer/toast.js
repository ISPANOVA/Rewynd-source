// Persistent notice page: loaded once, then main calls window.rwShow(...) -> appears instantly.
// Each save type has its own sound (picked in Settings): Qumrh's own (default) / chime / pop / shutter / beep / coin / off.
let ac = null, hideT = null;
function audio() { try { if (!ac) ac = new AudioContext({ latencyHint: 'interactive' }); if (ac.state === 'suspended') ac.resume(); } catch {} return ac; }
function tone(c, f, at, len, vol, type = 'triangle', slideTo = 0) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + len);
  o.connect(g); g.connect(c.destination);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.start(at); o.stop(at + len + 0.02);
}
function noise(c, at, len, vol, freq) {
  const n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.9; g.gain.value = vol;
  s.buffer = b; s.connect(f); f.connect(g); g.connect(c.destination); s.start(at);
}
// ---- Qumrh's own sounds: a tape that zips back, then a two-note bell (the "rewind" signature) ----
function master(c) {
  const g = c.createGain(), comp = c.createDynamicsCompressor(), d = c.createDelay(0.3), fb = c.createGain(), lp = c.createBiquadFilter(), wet = c.createGain();
  g.gain.value = 0.9; comp.threshold.value = -14; comp.ratio.value = 3;
  d.delayTime.value = 0.085; fb.gain.value = 0.28; lp.type = 'lowpass'; lp.frequency.value = 3200; wet.gain.value = 0.2; // a small room
  g.connect(comp); comp.connect(c.destination);
  g.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(comp);
  return g;
}
function bell(c, f, at, len, vol, out) {
  [[1, 1], [2.005, 0.42], [3.01, 0.2], [4.24, 0.08]].forEach(([m, k], i) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f * m;
    const l = len / Math.sqrt(i + 1); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol * k, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + l);
    o.connect(g); g.connect(out); o.start(at); o.stop(at + l + 0.05);
  });
}
function zip(c, at, len, vol, f0, f1, out) {
  const n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; bp.type = 'bandpass'; bp.Q.value = 5; bp.frequency.setValueAtTime(f0, at); bp.frequency.exponentialRampToValueAtTime(f1, at + len);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + len * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(bp); bp.connect(g); g.connect(out); s.start(at); s.stop(at + len + 0.02);
}
function thump(c, at, vol, out) {
  const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(60, at + 0.12);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
  o.connect(g); g.connect(out); o.start(at); o.stop(at + 0.2);
}
const SOUNDS = {
  // a clip saved: the tape zips back, a soft stop, then the bell rises a fourth (B5 → E6)
  qumrh: (c, t) => { const o = master(c); zip(c, t, 0.12, 0.32, 5200, 700, o); thump(c, t + 0.1, 0.35, o); bell(c, 987.8, t + 0.11, 0.55, 0.15, o); bell(c, 1318.5, t + 0.2, 0.8, 0.14, o); },
  // a screenshot: a quick flash going up, one bright bell with a sparkle
  qumrh_shot: (c, t) => { const o = master(c); zip(c, t, 0.07, 0.26, 900, 6400, o); bell(c, 1568, t + 0.06, 0.5, 0.14, o); bell(c, 2349.3, t + 0.1, 0.35, 0.05, o); },
  // recording on / off: the tape motor starts, two low notes
  qumrh_rec: (c, t) => { const o = master(c); zip(c, t, 0.16, 0.18, 300, 1500, o); bell(c, 392, t + 0.05, 0.4, 0.17, o); bell(c, 587.3, t + 0.17, 0.55, 0.15, o); },
  chime: (c, t) => { tone(c, 659, t, 0.22, 0.16); tone(c, 988, t + 0.09, 0.26, 0.14); },
  pop: (c, t) => tone(c, 420, t, 0.12, 0.25, 'sine', 900),
  shutter: (c, t) => { noise(c, t, 0.05, 0.9, 3200); noise(c, t + 0.07, 0.08, 0.7, 1800); },
  beep: (c, t) => { tone(c, 523, t, 0.14, 0.16, 'sine'); tone(c, 784, t + 0.13, 0.2, 0.16, 'sine'); },
  coin: (c, t) => { tone(c, 988, t, 0.08, 0.13, 'square'); tone(c, 1319, t + 0.07, 0.3, 0.12, 'square'); },
  err: (c, t) => { tone(c, 330, t, 0.2, 0.15); tone(c, 247, t + 0.1, 0.26, 0.15); },
};
function play(name) { const c = audio(); const fn = SOUNDS[name]; if (c && fn) fn(c, c.currentTime + 0.005); }
window.rwPlay = play; // the settings page uses this name list too
window.rwShow = (p) => {
  try { if (typeof applyTheme === 'function') applyTheme(p.theme); } catch {}
  const t = document.getElementById('t');
  document.documentElement.dir = p.lang === 'ar' ? 'rtl' : 'ltr';
  document.body.className = 'c-' + (p.corner || 'tr');
  t.className = 't ' + (p.kind || 'ok');
  void t.offsetWidth; t.classList.add('in');
  document.getElementById('a').textContent = p.title || '';
  const b = document.getElementById('b');
  if (p.kind === 'hint' && String(p.sub || '').includes('|')) { // shortcuts: a tidy list, keys on one side and their job on the other
    b.textContent = ''; b.className = 'b rows';
    for (const line of String(p.sub).split('\n')) {
      const [k, label] = line.split('|'); const r = document.createElement('div'); r.className = 'r';
      const kb = document.createElement('kbd'); kb.textContent = k; const sp = document.createElement('span'); sp.textContent = label;
      r.append(sp, kb); b.appendChild(r);
    }
  } else { b.className = 'b'; b.textContent = p.sub || ''; }
  document.getElementById('seal').textContent = { ok: '✓', busy: '', err: '!', rec: '●', hint: '⌨' }[p.kind] || '✓';
  if (p.snd && p.snd !== 'off') play(p.snd);
  clearTimeout(hideT);
  if (p.kind !== 'busy') hideT = setTimeout(() => t.classList.add('out'), p.kind === 'hint' ? 6900 : 2900);
};
audio(); // wake the audio device now so the first sound has no delay
