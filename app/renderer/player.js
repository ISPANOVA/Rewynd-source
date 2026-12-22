// Qumrh's one video player: the same controls everywhere — the library, community posts, and the editor in full screen.
const LLP = (ar, en) => (document.documentElement.lang === 'en' ? en : ar);
/* global S, call, t */
const QP_SV = {
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg>',
  vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="m17 10 4 4M21 10l-4 4"/></svg>',
  full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  exit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  back5: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/><text x="12" y="15.5" text-anchor="middle" font-size="7" font-weight="700" fill="currentColor" stroke="none" font-family="sans-serif">5</text></svg>',
  fwd5: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.4-5.7L20 8.5"/><path d="M20 4v4.5h-4.5"/><text x="12" y="15.5" text-anchor="middle" font-size="7" font-weight="700" fill="currentColor" stroke="none" font-family="sans-serif">5</text></svg>',
  fprev: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="2.4" height="14" rx="1"/><path d="M19 6.2v11.6a.9.9 0 0 1-1.4.8L9.6 12.8a.9.9 0 0 1 0-1.6l8-5.8a.9.9 0 0 1 1.4.8z"/></svg>',
  fnext: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="16.6" y="5" width="2.4" height="14" rx="1"/><path d="M5 6.2v11.6a.9.9 0 0 0 1.4.8l8-5.8a.9.9 0 0 0 0-1.6l-8-5.8A.9.9 0 0 0 5 6.2z"/></svg>',
};
const qpFmt = (s, ms) => { s = Math.max(0, s || 0); const m = Math.floor(s / 60), r = s % 60; return `${m}:${String(Math.floor(r)).padStart(2, '0')}${ms ? '.' + String(Math.floor((r % 1) * 100)).padStart(2, '0') : ''}`; };
const QP_RATES = [1, 1.5, 2, 0.25, 0.5];

/**
 * Put Qumrh's controls on a <video>.
 * opts: frame (element that holds the video and goes full screen; made if missing), keys (keyboard shortcuts),
 *       click (click the picture to play/pause; default on), frames (frame-step buttons, with fps), gaps() -> [[a,b]] seconds shown as cut out,
 *       onlyFullscreen (controls show only in full screen), file (to fall back to a browser-friendly copy)
 */
function qPlayer(video, opts = {}) {
  let fr = opts.frame;
  if (!fr) { fr = document.createElement('div'); fr.className = 'cv-frame'; video.replaceWith(fr); fr.appendChild(video); }
  fr.classList.add('qp'); if (opts.onlyFullscreen) fr.classList.add('qp-fsonly');
  if (!opts.onlyFullscreen) video.classList.add('cv-v'); video.removeAttribute('controls'); video.playsInline = true;
  let vol = Number((S.settings && S.settings.playerVol) ?? 1), muted = false, hideT = 0;
  const fps = opts.fps || 60;
  const ui = document.createElement('div'); ui.className = 'qp-ui';
  ui.innerHTML = `<div class="cv-big-play" data-qp="bp">${QP_SV.play}</div>
    <div class="cv-ctl">
      <div class="cv-bar" data-qp-bar><div class="cv-buf"></div><div class="qp-gaps"></div><div class="cv-fill"></div><div class="cv-knob"></div><div class="cv-tip num"></div></div>
      <div class="cv-row" dir="ltr">
        <button class="cv-b" data-qp="pp" aria-label="${LLP('تشغيل / إيقاف', 'Play / pause')}">${QP_SV.pause}</button>
        ${opts.frames ? `<button class="cv-b sm" data-qp="fp" title="-1 frame">${QP_SV.fprev}</button><button class="cv-b sm" data-qp="fn" title="+1 frame">${QP_SV.fnext}</button>` : ''}
        <button class="cv-b sm" data-qp="b5" title="-5s">${QP_SV.back5}</button><button class="cv-b sm" data-qp="f5" title="+5s">${QP_SV.fwd5}</button>
        <span class="cv-time num" data-qp-time>0:00 / 0:00</span>
        <span class="grow"></span>
        ${opts.noAudio ? '' : `<button class="cv-b sm" data-qp="mute" aria-label="${LLP('كتم الصوت', 'Mute')}">${QP_SV.vol}</button><input type="range" class="cv-vol" min="0" max="1" step="0.02" value="${vol}">`}
        <button class="cv-b sm cv-rate" data-qp="rate">${video.playbackRate || 1}×</button>
        <button class="cv-b sm" data-qp="fs" aria-label="${LLP('ملء الشاشة', 'Full screen')}">${QP_SV.full}</button>
      </div>
    </div>`;
  fr.appendChild(ui);
  const q = (s) => ui.querySelector(s), bar = q('[data-qp-bar]');
  const isFs = () => document.fullscreenElement === fr;
  const paint = () => {
    const d = video.duration || 0, p = d ? video.currentTime / d : 0;
    q('.cv-fill').style.width = (p * 100) + '%'; q('.cv-knob').style.left = (p * 100) + '%';
    q('[data-qp-time]').textContent = `${qpFmt(video.currentTime, opts.frames)} / ${qpFmt(d)}`;
    try { const b = video.buffered; q('.cv-buf').style.width = b.length && d ? (b.end(b.length - 1) / d * 100) + '%' : '0'; } catch {}
  };
  const drawGaps = () => {
    const d = video.duration || 0, g = q('.qp-gaps'); if (!g) return;
    g.innerHTML = d && opts.gaps ? opts.gaps().map(([a, b]) => `<i style="left:${a / d * 100}%;width:${(b - a) / d * 100}%"></i>`).join('') : '';
  };
  const setPP = () => { q('[data-qp="pp"]').innerHTML = video.paused ? QP_SV.play : QP_SV.pause; fr.classList.toggle('paused', video.paused); if (video.paused) fr.classList.remove('idle'); };
  const setMute = () => { if (opts.noAudio) return; video.muted = muted; q('[data-qp="mute"]').innerHTML = muted || vol === 0 ? QP_SV.mute : QP_SV.vol; };
  const setFsIcon = () => { q('[data-qp="fs"]').innerHTML = isFs() ? QP_SV.exit : QP_SV.full; fr.classList.toggle('qp-isfs', isFs()); };
  const toggle = () => (video.paused ? video.play().catch(() => {}) : video.pause());
  const seek = (s) => { video.currentTime = Math.min(video.duration || 0, Math.max(0, s)); paint(); };
  const fs = () => (isFs() ? document.exitFullscreen() : fr.requestFullscreen().catch(() => {}));
  const on = (el, ev, f, o) => { el.addEventListener(ev, f, o); return () => el.removeEventListener(ev, f, o); };
  const offs = [
    on(video, 'timeupdate', paint), on(video, 'loadedmetadata', () => { paint(); drawGaps(); }), on(video, 'progress', paint),
    on(video, 'play', setPP), on(video, 'pause', setPP), on(video, 'ended', setPP), on(video, 'seeked', paint),
    on(document, 'fullscreenchange', () => { setFsIcon(); wake(); drawGaps(); }),
  ];
  if (opts.click !== false) { offs.push(on(video, 'click', toggle)); offs.push(on(video, 'dblclick', fs)); }
  if (!opts.noAudio) { video.volume = Math.min(1, vol); setMute(); }
  const at = (e) => { const r = bar.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
  bar.onmousemove = (e) => { const p = at(e), tip = q('.cv-tip'); tip.textContent = qpFmt(p * (video.duration || 0)); tip.style.left = (p * 100) + '%'; };
  bar.onmousedown = (e) => {
    if (e.button !== 0) return; e.preventDefault(); e.stopPropagation();
    const was = !video.paused; video.pause(); bar.classList.add('drag');
    const mv = (ev) => seek(at(ev) * (video.duration || 0));
    const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); bar.classList.remove('drag'); if (was) video.play().catch(() => {}); };
    mv(e); addEventListener('mousemove', mv); addEventListener('mouseup', up);
  };
  if (!opts.noAudio) q('.cv-vol').oninput = (e) => { vol = Number(e.target.value); video.volume = vol; muted = vol === 0; setMute(); if (S.settings) S.settings.playerVol = vol; };
  ui.onclick = (e) => {
    const a = e.target.closest('[data-qp]')?.dataset.qp; if (!a) return; e.stopPropagation();
    if (a === 'pp' || a === 'bp') toggle();
    else if (a === 'b5') seek(video.currentTime - 5); else if (a === 'f5') seek(video.currentTime + 5);
    else if (a === 'fp') { video.pause(); seek(video.currentTime - 1 / fps); } else if (a === 'fn') { video.pause(); seek(video.currentTime + 1 / fps); }
    else if (a === 'mute') { muted = !muted; if (!muted && vol === 0) { vol = 1; q('.cv-vol').value = 1; video.volume = 1; } setMute(); }
    else if (a === 'rate') { const r = QP_RATES[(QP_RATES.indexOf(video.playbackRate) + 1) % QP_RATES.length] || 1; video.playbackRate = r; q('[data-qp="rate"]').textContent = r + '×'; if (opts.onRate) opts.onRate(r); }
    else if (a === 'fs') fs();
  };
  // the controls hide while it plays and the mouse is still
  const wake = () => { fr.classList.remove('idle'); clearTimeout(hideT); hideT = setTimeout(() => { if (!video.paused && !bar.classList.contains('drag')) fr.classList.add('idle'); }, 2200); };
  offs.push(on(fr, 'mousemove', wake)); offs.push(on(fr, 'mouseenter', drawGaps));
  const key = (e) => {
    if (!fr.isConnected) return destroy();
    if (!opts.keys && !isFs()) return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return;
    if (opts.keys === 'fs' && !isFs()) return;
    const k = e.key;
    if (k === 'Escape' && isFs()) { e.preventDefault(); e.stopImmediatePropagation(); document.exitFullscreen().catch(() => {}); return; }
    if (k === ' ' || k === 'k' || k === 'K') { e.preventDefault(); e.stopImmediatePropagation(); toggle(); }
    else if (k === 'ArrowRight' && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); e.shiftKey || opts.frames ? (video.pause(), seek(video.currentTime + (e.shiftKey ? 5 : 1 / fps))) : seek(video.currentTime + 5); }
    else if (k === 'ArrowLeft' && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); e.shiftKey || opts.frames ? (video.pause(), seek(video.currentTime - (e.shiftKey ? 5 : 1 / fps))) : seek(video.currentTime - 5); }
    else if (k === 'f' || k === 'F') { e.stopImmediatePropagation(); fs(); }
    else if ((k === 'm' || k === 'M') && !opts.noAudio) { e.stopImmediatePropagation(); muted = !muted; setMute(); }
  };
  offs.push(on(window, 'keydown', key, true));
  // a clip this PC can't show directly is played from a browser-friendly copy (made once)
  if (opts.file) {
    const proxy = async () => { if (video._px) return; video._px = true; const u = await call('lib:proxy', opts.file).catch(() => ''); if (u && video.isConnected) { const ct = video.currentTime, pl = !video.paused; video.src = u; video.currentTime = ct; if (pl) video.play().catch(() => {}); } };
    offs.push(on(video, 'error', proxy));
    setTimeout(() => { if (video.isConnected && video.readyState >= 1 && !video.videoWidth) proxy(); }, 2500);
  }
  // long clips carry on where you stopped watching (kept on this PC only)
  const rkey = opts.onlyFullscreen ? '' : String(opts.resumeKey || opts.file || video.currentSrc || video.src || '').replace(/[?#].*$/, '');
  const rAll = () => { try { return JSON.parse(localStorage.getItem('qp-pos') || '{}'); } catch { return {}; } };
  let lastSave = 0;
  const rSave = (force) => {
    if (!rkey) return; const d = video.duration || 0, ts = Date.now(); if (!force && ts - lastSave < 2000) return; lastSave = ts;
    const all = rAll();
    if (d >= 60 && video.currentTime > 10 && video.currentTime < d - 8) all[rkey] = [Math.round(video.currentTime * 10) / 10, Math.round(d), ts]; else delete all[rkey];
    const ks = Object.keys(all); if (ks.length > 300) ks.sort((x, y) => all[x][2] - all[y][2]).slice(0, ks.length - 300).forEach((k) => delete all[k]);
    try { localStorage.setItem('qp-pos', JSON.stringify(all)); } catch {}
  };
  if (rkey) {
    offs.push(on(video, 'timeupdate', () => rSave(false)), on(video, 'pause', () => rSave(true)), on(video, 'ended', () => rSave(true)));
    const offer = () => {
      const p = rAll()[rkey], d = video.duration || 0; if (!p || d < 60 || p[0] < 10 || p[0] > d - 8 || video.currentTime > 3) return;
      seek(p[0]);
      const chip = document.createElement('div'); chip.className = 'qp-resume';
      chip.innerHTML = `<span>${(typeof t === 'function' ? t('qp_resumed') : 'Resumed from {t}').replace('{t}', `<b class="num">${qpFmt(p[0])}</b>`)}</span><button type="button">${typeof t === 'function' ? t('qp_restart') : 'Start over'}</button>`;
      fr.appendChild(chip); requestAnimationFrame(() => chip.classList.add('on'));
      chip.querySelector('button').onclick = (e) => { e.stopPropagation(); seek(0); chip.classList.remove('on'); setTimeout(() => chip.remove(), 300); };
      setTimeout(() => { chip.classList.remove('on'); setTimeout(() => chip.remove(), 300); }, 7000);
    };
    if (video.readyState >= 1) offer(); else offs.push(on(video, 'loadedmetadata', offer));
  }
  function destroy() { rSave(true); offs.forEach((f) => f()); clearTimeout(hideT); ui.remove(); }
  setPP(); setFsIcon(); paint(); wake();
  return { frame: fr, toggle, seek, fs, paint, drawGaps, destroy, toggleMute: () => { muted = !muted; setMute(); } };
}
