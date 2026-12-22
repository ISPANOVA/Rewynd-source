// Persistent notice page: loaded once, then main calls window.rwShow(...) -> appears instantly.
// Each save type has its own sound (picked in Settings): Qumrh's own (default) / chime / pop / shutter / beep / coin / off.
let ac = null, hideT = null;
function audio() { try { if (!ac) ac = new AudioContext({ latencyHint: 'interactive' }); if (ac.state === 'suspended') ac.resume(); clearTimeout(audio._t); audio._t = setTimeout(() => { if (ac) ac.suspend().catch(() => {}); }, 5000); } catch {} return ac; } // the audio output sleeps when no notice is playing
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
// soft, modern notes: a warm sine with a light shimmer, slow-ish attack, a short airy tail (no clicks, no buzz)
function calm(c) {
  const g = c.createGain(), lp = c.createBiquadFilter(), comp = c.createDynamicsCompressor(), d = c.createDelay(0.4), fb = c.createGain(), wet = c.createGain();
  g.gain.value = 0.85; lp.type = 'lowpass'; lp.frequency.value = 4200; lp.Q.value = 0.4; comp.threshold.value = -18; comp.ratio.value = 2.5;
  d.delayTime.value = 0.12; fb.gain.value = 0.16; wet.gain.value = 0.12;
  g.connect(lp); lp.connect(comp); comp.connect(c.destination); lp.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(comp);
  return g;
}
function soft(c, f, at, len, vol, out) {
  [[1, 1, 0], [1, 0.35, 4], [2, 0.1, 0]].forEach(([m, k, cents]) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f * m; o.detune.value = cents;
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol * k, at + 0.018); g.gain.exponentialRampToValueAtTime(0.0001, at + len * (m > 1 ? 0.5 : 1));
    o.connect(g); g.connect(out); o.start(at); o.stop(at + len + 0.05);
  });
}
function tick(c, at, vol, out) { // a tiny, muffled tap (like a soft key)
  const n = Math.floor(c.sampleRate * 0.02), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 2400; g.gain.value = vol;
  s.buffer = b; s.connect(f); f.connect(g); g.connect(out); s.start(at);
}
const SOUNDS = {
  // a clip saved: two calm notes going up a fifth (E5 → B5), soft and short
  qumrh: (c, t) => { const o = calm(c); soft(c, 659.3, t, 0.42, 0.13, o); soft(c, 987.8, t + 0.085, 0.6, 0.11, o); },
  // a screenshot: a soft tap and one light note
  qumrh_shot: (c, t) => { const o = calm(c); tick(c, t, 0.3, o); soft(c, 1174.7, t + 0.012, 0.4, 0.15, o); },
  // recording on / off: two low, gentle notes (G4 → D5)
  qumrh_rec: (c, t) => { const o = calm(c); soft(c, 392, t, 0.38, 0.13, o); soft(c, 587.3, t + 0.11, 0.5, 0.11, o); },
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
