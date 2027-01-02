/* The first screen, alive: you drive, and one press takes time back and keeps the jump.
   live → freeze → rewind (the same seconds, backwards) → replay (cinema cameras) → kept → live */
import { world, height, JUMP } from './world.js';
const V = 92, TAU = Math.PI * 2, clamp = (a, b, x) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, sm = (a, b, x) => { x = clamp(0, 1, (x - a) / (b - a)); return x * x * (3 - 2 * x) };
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const auto = t => Math.sin(t * .62) * 3.1 + Math.sin(t * .27 + 1) * 1.6;      // where it drives when nobody is driving
const jumpOf = t => Math.floor((t - JUMP.at) / JUMP.every) * JUMP.every + JUMP.at; // the moment the last ramp began
export const pace = k => k < .12 ? .64 : k < .34 ? mix(.64, .4, sm(.12, .34, k)) : k < 1.46 ? .4 : k < 1.64 ? mix(.4, .74, sm(1.46, 1.64, k)) : mix(.74, 1, sm(1.9, 3, k)); // the speed of the replay: slow over the water
const slope = s => (height(s + 1.2) - height(s - 1.2)) / 2.4;

export async function night(root, on = {}) {
  const cv = root.querySelector('canvas'), moonEl = root.querySelector('#moon');
  const hand = matchMedia('(pointer:coarse)').matches;
  const [w, bin] = await Promise.all([world(cv, { ms: hand ? 2 : 4 }), fetch('/w/racer.bin?v=1').then(r => { if (!r.ok) throw new Error('racer'); return r.arrayBuffer() })]); if (!w) return null; w.loadShip(bin);
  cv.addEventListener('webglcontextlost', () => on.weak && on.weak());
  // ---- the last sixteen seconds of driving
  const HZ = 60, N = HZ * 16, X = new Float32Array(N), Rl = new Float32Array(N); let T = JUMP.at + JUMP.every - 4.6, x = auto(T), vx = 0, roll = 0;
  const put = (t) => { const i = ((Math.round(t * HZ) % N) + N) % N; X[i] = x; Rl[i] = roll };
  for (let t = T - 15.5; t <= T; t += 1 / HZ) { x = auto(t); roll = -Math.cos(t * .62) * .13; put(t) }
  const at = (t) => { const f = t * HZ, a = Math.floor(f), k = f - a, i = ((a % N) + N) % N, j = (i + 1) % N; return { x: mix(X[i], X[j], k), roll: mix(Rl[i], Rl[j], k) } };
  const path = s => ({ x: at(s / V).x });
  // ---- steering
  let aim = null, lastAim = 0, keys = 0, lean = 0;
  const pt = (e) => { const r = root.getBoundingClientRect(); aim = clamp(-1, 1, ((e.clientX - r.left) / r.width) * 2 - 1); lastAim = performance.now(); if (!api.driven && mode === 'live') { api.driven = true; on.drive && on.drive() } };
  root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) pt(e) }, { passive: true }); root.addEventListener('pointerdown', pt, { passive: true });
  addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k && vis && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && !(document.activeElement && document.activeElement.closest && document.activeElement.closest('[role=tablist],[role=slider]'))) { keys = k; lastAim = performance.now() } }); addEventListener('keyup', (e) => { if (/Arrow(Left|Right)/.test(e.key)) keys = 0 });
  // ---- where the page wants the moon
  let box = { x: 0, y: 0, r: .4 }, vis = true, scroll = 0, W = 1, H = 1, q = 1, qMax = 1;
  const layout = () => { const r = root.getBoundingClientRect(), m = moonEl.getBoundingClientRect(), c = cv.getBoundingClientRect(); W = c.width || r.width; H = c.height || r.height; box = { x: ((m.left + m.width / 2 - c.left) / W) * 2 - 1, y: 1 - ((m.top + m.height / 2 - c.top) / H) * 2, r: m.height / H }; fit() };
  const fit = () => { const d = Math.min(devicePixelRatio || 1, hand ? 2 : 1.5), lim = Math.sqrt((hand ? 1.1e6 : 2.3e6) / (W * H)); qMax = Math.min(d, lim); w.size(W * qMax * q, H * qMax * q) };
  // ---- the cameras
  const chase = (t, d, p) => {                                                  // behind the racer; p = how far the page has been scrolled
    const s = V * t, y0 = height(s - V * .1), g = sm(0, 1, p), cy = 3.05 + y0 * .78, lx = d.x * .72, up = mix(0, 11, g * g);
    const tall = H > W, fov = (tall ? 74 : 58) * Math.PI / 180, hz = root.__hz ?? .53;                       // the horizon sits where the layout wants it
    const look = Math.tan(fov / 2) * (2 * (hz + g * g * 1.1) - 1);
    return { cam: { p: [lx, cy + up * .2, tall ? 10.5 : 9.2], t: [lx * .9, cy + up * .2 + look * 30, -20.8], fov, back: -40 }, z: -Math.pow(g, 2.2) * 60, moon: [mix(box.x, 0, g), mix(box.y, .1, g), mix(box.r, 4.2, Math.pow(g, 1.9))] };
  };
  const cine = (t, tj, d) => {
    const s = V * t, y = height(s), k = t - tj, asp = W / H, tall = asp < 1;
    if (k < .24) {                                                                // low, in front of it, as it takes the ramp
      const a = sm(-1, .24, k), z = mix(-17, -7.4, a), gy = height(s - z); return { cam: { p: [d.x + mix(6.2, 3.3, a), Math.max(gy + .55, y + mix(.45, .2, a)), z], t: [d.x + mix(.3, -.1, a), y + 1.2, .6], fov: tall ? .95 : .74, back: -260, roll: mix(.05, -.07, a), city: .8 }, moon: [mix(-.2, -.04, a), .2, tall ? mix(.36, .46, a) : mix(.66, .8, a)], side: 0, z: 0 };
    }
    if (k < 1.62) {                                                               // beside it, over the water, the moon behind
      const a = (k - .24) / 1.38, px = d.x + mix(18.5, 14.8, a); return { cam: { p: [px, 2.4 + y * .5, mix(-4.2, 3.2, a)], t: [d.x, y * .86 + .55, mix(-2.9, .9, a)], fov: tall ? .95 : .7, back: -420, side: 1, roll: mix(.04, -.03, a), city: .58 }, moon: [mix(.2, -.16, a) / (tall ? .8 : 1), .2, tall ? .5 : .76], side: 1, z: 0 };
    }
    // behind it, from the ground, until it lands: the camera ends exactly where yours begins, so you have it back without a jump
    const a = sm(1.62, 2.95, k), b = sm(1.62, 2.6, k), e = chase(t, d, 0), L = (u, v, q) => u.map((x, i) => mix(x, v[i], q));
    return { cam: { p: L([d.x * .8 + 3.2, 1.1, 13], e.cam.p, a), t: L([d.x * .86, y * .92 + 1.1, 0], e.cam.t, b), fov: mix(tall ? 1.15 : .86, e.cam.fov, a), back: -60, roll: mix(.07, 0, a) }, moon: L([.02, .34, tall ? .45 : .62], e.moon, a), side: 0, z: 0 };
  };
  // ---- time
  let mode = 'live', tm = 0, from = 0, to = 0, dur = 1, tj = 0, slide = 0, hover = 0, hov = 0, vhs = 0, flash = 0, rec = null, tried = false, way = [], last = 0, raf = 0, ms = 16, slow = 0, seen = 0, rate = on.calm ? .34 : 1;
  let calm = !!on.calm, woke = false;
  const api = {
    driven: false, calm(v) { calm = v; if (!v) woke = true }, get mode() { return mode }, get T() { return T }, at, w, layout,
    scroll(p) { scroll = p }, hover(v) { hover = v },
    press() { if (mode !== 'live') return false; woke = true; mode = 'freeze'; tm = 0; flash = .35; on.press && on.press(); return true },
    show(v) { if (v === vis) return; vis = v; if (!v) cut(); if (v) { last = 0; raf = raf || requestAnimationFrame(frame) } },
    still(t, o = {}) { const d = o.d || at(t); render(t, d, o.cine ? cine(t, o.jump ?? jumpOf(t), d) : chase(t, d, o.p || 0), o) },
    step(dt, n = 1) { while (n--) tick(dt); paint() },
  };
  // you left in the middle of it: it ends there, and the half-made video is dropped
  const cut = () => { if (mode === 'live') return; if (mode !== 'replay') tj = jumpOf(T - JUMP.up - 1.1); T = tj + 3; const d = at(T); x = d.x; roll = d.roll; vx = 0; rate = 1; vhs = flash = 0; mode = 'live'; tm = 0; const c = rec; rec = null; if (c) { try { c.stop() } catch (e) {} } on.kept && on.kept(cv) };
  const begin = () => {                                                         // the replay can be kept as a real video file
    if (!on.clip || hand || !cv.captureStream || !window.MediaRecorder) return;
    const mime = ['video/mp4;codecs=avc1.4D401F', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)); if (!mime || q < .7) return;
    try { const st = cv.captureStream(30), r = new MediaRecorder(st, { mimeType: mime, videoBitsPerSecond: 7e6 }), parts = []; r.ondataavailable = e => e.data.size && parts.push(e.data); r.onstop = () => { st.getTracks().forEach(t => t.stop()); if (r.ok && parts.length) on.clip(new Blob(parts, { type: mime.split(';')[0] })) }; r.start(); rec = r } catch (e) { rec = null }
  };
  const tick = (dt) => {
    slide = (mode === 'rewind' || mode === 'freeze') ? slide + dt * 2.6 : hov > .02 ? slide + dt * .8 * hov : (slide % 1 < .02 || slide === 0) ? 0 : Math.min(Math.ceil(slide), slide + dt * 1.2); hov += ((hover ? 1 : 0) - hov) * Math.min(1, dt * 8);
    vhs += (((mode === 'rewind') ? 1 : mode === 'freeze' ? .5 : 0) - vhs) * Math.min(1, dt * 11); flash *= Math.exp(-dt * 9); tm += dt;
    if (mode === 'live') {
      const go = calm && !woke ? .34 : 1; rate += (go - rate) * Math.min(1, dt * 3); const step = dt * rate; T += step;
      const idle = performance.now() - lastAim > (hand ? 2600 : 5200) && !keys, goal = keys ? clamp(-8.2, 8.2, x + keys * 9) : idle || aim == null ? auto(T) : aim * 8.2;
      const px = x; x += (goal - x) * (1 - Math.exp(-step * (idle ? 1.6 : 3.6))); vx += ((x - px) / Math.max(.001, step) - vx) * Math.min(1, step * 9); roll += (clamp(-.5, .5, -vx * .030) - roll) * Math.min(1, step * 9);
      for (let t = T - step; t <= T + 1e-4; t += 1 / HZ) put(t); put(T);
    } else if (mode === 'freeze') { if (tm > .2) { mode = 'rewind'; tm = 0; from = T; tj = jumpOf(T - JUMP.up - 1.1); to = tj - 1; dur = clamp(1.15, 2.1, (from - to) / 4.6); on.rewind && on.rewind(from - to, dur) } }
    else if (mode === 'rewind') { const k = Math.min(1, tm / dur); T = from + (to - from) * ease(k); on.time && on.time(from - T); if (k >= 1) { mode = 'replay'; tm = 0; flash = .9; way.length = 0; tried = false; on.replay && on.replay() } }
    else if (mode === 'replay') {
      const k = T - tj, r = pace(k); T += dt * r;
      on.play && on.play(clamp(0, 1, (T - to) / (tj + 3 - to)));
      if (!tried && tm > .26) { tried = true; begin() } if (tried) way.push([tm, w.draw.px]);
      if (T >= tj + 3) { if (on.track) { const b0 = way[0][0], e = way[way.length - 1][0] - b0 || 1, out = []; for (let i = 0, j = 0; i < 32; i++) { const q = b0 + i / 31 * e; while (j < way.length - 1 && way[j][0] < q) j++; out.push(+(way[j][1] ?? .5).toFixed(3)) } on.track(out) } const d = at(T); x = d.x; roll = d.roll; vx = 0; rate = 1; mode = 'live'; tm = 0; const c = rec; rec = null; if (c) { c.ok = true; try { c.stop() } catch (e) {} } on.kept && on.kept(cv) }
    }
  };
  const render = (t, d, c, o = {}) => {
    const s = V * t, side = c.cam.side, live = !o.cine, p = o.p ?? scroll;
    w.draw({ s, x: d.x, z: c.z || 0, roll: d.roll + (side ? .16 : 0), pitch: Math.atan(slope(s)) * .8, yaw: -d.roll * .25 }, c.cam, [...c.moon, o.slide ?? slide], {
      trail: side ? 34 : 5, tw: side ? .085 : .045, tr: side ? 1 : .85, glow: side ? .6 : .6, gs: 1.15, rings: side || (o.cine && c.cam.back === -260) ? 0 : 1, len: o.vhs || vhs > .2 ? 2.4 : side ? 1.5 : 1, vhs: o.vhs ?? vhs, flash: o.flash ?? flash, time: o.time ?? performance.now() / 1000 % 1000, melt: sm(.25, .95, p), rain: 1,
    }, path);
  };
  const paint = () => { const d = mode === 'live' ? { x, roll } : at(T); render(T, d, mode === 'replay' ? cine(T, tj, d) : chase(T, d, scroll), { cine: mode === 'replay' }) };
  // ---- it gives way before it ever stutters
  // A screen that only shows 30 pictures a second (battery saver) is not a slow card: if a much smaller picture does not help, the sharp one comes back.
  let floor = 21.5, was = 0;
  const govern = (dt) => {
    if (dt > .25) return; ms += (dt * 1000 - ms) * .06; if (++seen < 50 || document.hidden) return;
    if (ms > floor && q > .5) { if (!was) was = ms; q = Math.max(.5, q * .8); seen = 0; fit() }
    else if (was && q <= .5) { if (ms > was * .86) { q = 1; floor = ms * 1.3; fit() } was = 0; seen = 0 }
    else if (ms > 45 && q <= .5) { if (++slow > 90) { on.weak && on.weak(); slow = -1e9 } } else { slow = Math.max(0, slow - 1); if (ms <= floor) was = 0 }
  };
  const frame = (t) => { raf = 0; if (!vis || document.hidden) { last = 0; return } const dt = last ? Math.min(.05, (t - last) / 1000) : 1 / 60; if (last) govern((t - last) / 1000); last = t; tick(dt); paint(); on.frame && on.frame(cv, T, mode); raf = requestAnimationFrame(frame) };
  document.addEventListener('visibilitychange', () => { if (document.hidden) cut(); if (!document.hidden && vis && !raf) { last = 0; raf = requestAnimationFrame(frame) } });
  layout(); new ResizeObserver(layout).observe(root); document.fonts && document.fonts.ready.then(layout);
  api.start = () => { if (!raf) raf = requestAnimationFrame(frame) };
  return api;
}
