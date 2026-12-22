// Qumrh's interface sounds, made on the spot (no sound files): the tape-rewind sound of the sign-in screen,
// and the small logo turn (with a short whir) after saving an edit or posting a clip.
// They follow the "Interface sounds" switch in Settings.
'use strict';
let SFX_AC = null;
function sfxOn() { return !(window.S && S.settings && S.settings.uiSounds === false); }
function sfxCtx() {
  try { if (!SFX_AC) SFX_AC = new AudioContext({ latencyHint: 'interactive' }); if (SFX_AC.state === 'suspended') SFX_AC.resume(); } catch { return null; }
  clearTimeout(sfxCtx._t); sfxCtx._t = setTimeout(() => { if (SFX_AC) SFX_AC.suspend().catch(() => {}); }, 4000); // the audio output sleeps when nothing plays
  return SFX_AC;
}
function sfxNoise(c, len) {
  const n = Math.max(1, Math.floor(c.sampleRate * len)), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = b; return s;
}
/** A tape running backwards: a whir that climbs, tape hiss that chatters, then the "clunk" of the stop. */
function sfxRewind(len = 1.05, vol = 0.5) {
  if (!sfxOn()) return; const c = sfxCtx(); if (!c) return;
  const t0 = c.currentTime + 0.01, t1 = t0 + len;
  const out = c.createGain(); out.gain.value = vol;
  const comp = c.createDynamicsCompressor(); out.connect(comp); comp.connect(c.destination);
  // the motor whir: two detuned saws through a band filter, pitch climbing as the tape speeds up
  const whir = c.createGain(), bp = c.createBiquadFilter();
  bp.type = 'bandpass'; bp.Q.value = 2.2; bp.frequency.setValueAtTime(700, t0); bp.frequency.exponentialRampToValueAtTime(2600, t1);
  whir.gain.setValueAtTime(0.0001, t0); whir.gain.exponentialRampToValueAtTime(0.32, t0 + 0.08); whir.gain.setValueAtTime(0.32, t1 - 0.12); whir.gain.exponentialRampToValueAtTime(0.0001, t1);
  for (const det of [0, 9]) {
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(180 + det, t0); o.frequency.exponentialRampToValueAtTime(820 + det * 4, t1);
    o.connect(bp); o.start(t0); o.stop(t1 + 0.02);
  }
  bp.connect(whir); whir.connect(out);
  // tape hiss with a fast flutter (the chatter of tape going past the heads)
  const hiss = sfxNoise(c, len), hf = c.createBiquadFilter(), hg = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  hf.type = 'highpass'; hf.frequency.value = 2400;
  hg.gain.setValueAtTime(0.0001, t0); hg.gain.exponentialRampToValueAtTime(0.18, t0 + 0.06); hg.gain.setValueAtTime(0.18, t1 - 0.1); hg.gain.exponentialRampToValueAtTime(0.0001, t1);
  lfo.type = 'square'; lfo.frequency.setValueAtTime(14, t0); lfo.frequency.exponentialRampToValueAtTime(42, t1); lg.gain.value = 0.09;
  lfo.connect(lg); lg.connect(hg.gain);
  hiss.connect(hf); hf.connect(hg); hg.connect(out); hiss.start(t0); lfo.start(t0); lfo.stop(t1); hiss.stop(t1);
  // the stop: a low thump and a click
  const th = c.createOscillator(), tg = c.createGain();
  th.type = 'sine'; th.frequency.setValueAtTime(140, t1); th.frequency.exponentialRampToValueAtTime(55, t1 + 0.12);
  tg.gain.setValueAtTime(0.0001, t1); tg.gain.exponentialRampToValueAtTime(0.55, t1 + 0.006); tg.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.16);
  th.connect(tg); tg.connect(out); th.start(t1); th.stop(t1 + 0.2);
  const ck = sfxNoise(c, 0.03), cf = c.createBiquadFilter(), cg = c.createGain();
  cf.type = 'bandpass'; cf.frequency.value = 1800; cg.gain.setValueAtTime(0.35, t1); cg.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.03);
  ck.connect(cf); cf.connect(cg); cg.connect(out); ck.start(t1);
}
/** Grabbing the arrows: a soft mechanical click. */
function sfxGrab() {
  if (!sfxOn()) return; const c = sfxCtx(); if (!c) return;
  const t0 = c.currentTime + 0.005, s = sfxNoise(c, 0.025), f = c.createBiquadFilter(), g = c.createGain();
  f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 1.5; g.gain.setValueAtTime(0.22, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.025);
  s.connect(f); f.connect(g); g.connect(c.destination); s.start(t0);
}
/** The logo at the top turns back once (a small rewind), with a short quiet whir. */
function rwSpin() {
  const el = document.querySelector('.brand svg'); if (!el) return;
  el.classList.remove('rw-spin'); void el.getBoundingClientRect(); el.classList.add('rw-spin');
  clearTimeout(rwSpin._t); rwSpin._t = setTimeout(() => el.classList.remove('rw-spin'), 1000);
  if (!document.documentElement.classList.contains('rm')) sfxRewind(0.38, 0.22);
}
window.sfxRewind = sfxRewind; window.sfxGrab = sfxGrab; window.rwSpin = rwSpin;

/** A new notification: two soft, calm notes (same family as the capture sounds), quiet. */
function sfxNote() {
  if (!sfxOn()) return; const c = sfxCtx(); if (!c) return;
  const t = c.currentTime + 0.01, out = c.createGain(), lp = c.createBiquadFilter();
  out.gain.value = 0.7; lp.type = 'lowpass'; lp.frequency.value = 4000; out.connect(lp); lp.connect(c.destination);
  const note = (f, at, len, vol) => [[1, 1, 0], [1, 0.3, 5], [2, 0.08, 0]].forEach(([m, k, cents]) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f * m; o.detune.value = cents;
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol * k, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); g.connect(out); o.start(at); o.stop(at + len + 0.05);
  });
  note(880, t, 0.4, 0.1); note(1318.5, t + 0.1, 0.55, 0.085); // A5 → E6
}
/** An achievement: a short rising arpeggio (C6 E6 G6 C7), bright but soft. */
function sfxAch() {
  if (!sfxOn()) return; const c = sfxCtx(); if (!c) return;
  const t = c.currentTime + 0.02, out = c.createGain(); out.gain.value = 0.6; out.connect(c.destination);
  [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
    const o = c.createOscillator(), g = c.createGain(), at = t + i * 0.085; o.type = i === 3 ? 'triangle' : 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.12, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + (i === 3 ? 0.9 : 0.35));
    o.connect(g); g.connect(out); o.start(at); o.stop(at + 1);
  });
}
window.sfxAch = sfxAch;
